// The registration, baseline-emit and forwarding mechanics of
// SendReceiveSnapshotNotifierService<TSnapshot> are covered once, in
// SendReceiveBlockNotifierServiceTests. This suite covers only what is specific to unsynced
// changes: its wire names, its OpenRPC docs, its payload, the empty snapshot of a build without
// Send/Receive, and the forwarding of the service's UnsyncedChangesChanged event.
using System.Diagnostics.CodeAnalysis;
using Paranext.DataProvider;
using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Projects.SendReceive;

namespace TestParanextDataProvider.Projects.SendReceive
{
    /// <summary>
    /// Unit tests for <see cref="UnsyncedChangesNotifierService"/>: it forwards
    /// <see cref="ParatextProjectSendReceiveService.UnsyncedChangesChanged"/> to the PAPI as the
    /// <c>paratextBibleSendReceive.onUnsyncedChangesChanged</c> event and answers the
    /// <c>command:paratextBibleSendReceive.getUnsyncedChanges</c> pull command with
    /// <see cref="ParatextProjectSendReceiveService.GetUnsyncedChanges"/>. Uses
    /// <see cref="DummyPapiClient"/>, so no live PAPI connection is needed.
    /// </summary>
    [TestFixture]
    [ExcludeFromCodeCoverage]
    internal class UnsyncedChangesNotifierServiceTests : PapiTestBase
    {
        private const string UnsyncedChangesChangedEvent =
            "paratextBibleSendReceive.onUnsyncedChangesChanged";
        private const string GetUnsyncedChangesCommand =
            "command:paratextBibleSendReceive.getUnsyncedChanges";

        private ScriptedUnsyncedChangesService _service = null!;
        private UnsyncedChangesNotifierService _notifier = null!;

        [SetUp]
        public override async Task TestSetupAsync()
        {
            await base.TestSetupAsync();
            _service = CreateScriptedService(Client);
            _notifier = new UnsyncedChangesNotifierService(Client, _service);
            await _notifier.InitializeAsync();
            // InitializeAsync emits the current snapshot once; drain it so each test's event
            // assertions see only the transitions that test drives.
            _ = Client.NextSentEvent;
        }

        private ScriptedUnsyncedChangesService CreateScriptedService(DummyPapiClient client) =>
            new(
                client,
                new ParatextProjectDataProviderFactory(client, ParatextProjects),
                new AppInfo("test", "1.0.0", "test"),
                ParatextProjects
            );

        [Test]
        public void InitializeAsync_RegistersTheGetUnsyncedChangesCommand()
        {
            Assert.That(
                Client.IsHandlerRegistered(GetUnsyncedChangesCommand),
                Is.True,
                "InitializeAsync must register the getUnsyncedChanges command handler"
            );
        }

        [Test]
        public void InitializeAsync_RegistersGetUnsyncedChangesWithExperimentalDocs()
        {
            var docs = Client.GetDocumentationFor(GetUnsyncedChangesCommand);
            Assert.That(docs, Is.Not.Null, "command registered with OpenRPC documentation");
            Assert.That(docs!.Method.Experimental, Is.True, "command marked experimental");
        }

        [Test]
        public async Task InitializeAsync_RegistersBothWireSurfaces()
        {
            using var client = new DummyPapiClient();
            var notifier = new UnsyncedChangesNotifierService(
                client,
                CreateScriptedService(client)
            );

            await notifier.InitializeAsync();

            Assert.That(
                client.IsHandlerRegistered(GetUnsyncedChangesCommand),
                Is.True,
                "InitializeAsync must register the getUnsyncedChanges command handler"
            );
            var (requestType, requestContents) = client.NextSentRequest;
            Assert.Multiple(() =>
            {
                Assert.That(requestType, Is.EqualTo("network:registerEvent"));
                Assert.That(
                    requestContents![0],
                    Is.EqualTo(UnsyncedChangesChangedEvent),
                    "the registration must name the onUnsyncedChangesChanged event"
                );
            });
        }

        [Test]
        public async Task WithoutSendReceive_ServesTheEmptySnapshot()
        {
            using var client = new DummyPapiClient();
            var notifier = new UnsyncedChangesNotifierService(
                client,
                CreateSendReceiveService(client)
            );

            await notifier.InitializeAsync();

            var state = (UnsyncedChangesState)
                client.InvokeRequestHandler(GetUnsyncedChangesCommand)!;
            Assert.Multiple(() =>
            {
                Assert.That(state, Is.EqualTo(UnsyncedChangesState.Empty));
                Assert.That(state.IsRechecking, Is.False);
            });
        }

        [Test]
        public void Changed_ForwardsTheLiveSnapshotToThePapi()
        {
            _service.State = new UnsyncedChangesState(["A"], ["B"], true);

            _service.Raise();

            Assert.That(Client.SentEventCount, Is.EqualTo(1));
            var (eventType, payload) = Client.NextSentEvent;
            Assert.That(eventType, Is.EqualTo(UnsyncedChangesChangedEvent));
            var state = (UnsyncedChangesState)payload!;
            Assert.Multiple(() =>
            {
                Assert.That(state.ToSend, Is.EquivalentTo(new[] { "A" }));
                Assert.That(state.ToReceive, Is.EquivalentTo(new[] { "B" }));
                Assert.That(state.IsRechecking, Is.True);
            });
        }

        [Test]
        public void Command_ReturnsPresentStateNotTheLastEvent()
        {
            _service.State = new UnsyncedChangesState(["A"], []);
            _service.Raise();
            _ = Client.NextSentEvent;

            // The state moves on without a raise; the command still reports it.
            _service.State = new UnsyncedChangesState(["A"], ["C"]);

            var state = (UnsyncedChangesState)
                Client.InvokeRequestHandler(GetUnsyncedChangesCommand)!;
            Assert.That(state.ToReceive, Is.EquivalentTo(new[] { "C" }));
        }

        [Test]
        public async Task Changed_AThrowingSubscriberDoesNotStopTheForward()
        {
            using var client = new DummyPapiClient();
            var service = CreateScriptedService(client);
            // The throwing subscriber runs before the notifier's, so the event only arrives if
            // each subscriber is isolated.
            service.UnsyncedChangesChanged += () =>
                throw new InvalidOperationException("subscriber failure");
            await new UnsyncedChangesNotifierService(client, service).InitializeAsync();
            _ = client.NextSentEvent; // drop the baseline emit
            service.State = new UnsyncedChangesState(["A"], []);

            Assert.DoesNotThrow(service.Raise);
            Assert.That(client.SentEventCount, Is.EqualTo(1));
        }

        /// <summary>
        /// A Send/Receive service whose unsynced-changes snapshot a test sets directly, and which
        /// raises the change event on request — the two things an implementation that runs syncs
        /// does through the service's seam.
        /// </summary>
        private sealed class ScriptedUnsyncedChangesService(
            PapiClient client,
            ParatextProjectDataProviderFactory factory,
            AppInfo appInfo,
            LocalParatextProjects projects
        ) : ParatextProjectSendReceiveService(client, factory, appInfo, projects)
        {
            public UnsyncedChangesState State { get; set; } = UnsyncedChangesState.Empty;

            public override UnsyncedChangesState GetUnsyncedChanges() => State;

            public void Raise() => RaiseUnsyncedChangesChanged();
        }
    }
}
