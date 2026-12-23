using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using Nerdbank.Streams;
using Paranext.DataProvider.JsonUtils;
using Paranext.DataProvider.Projects.SendReceive;
using StreamJsonRpc;

namespace TestParanextDataProvider.Projects.SendReceive
{
    /// <summary>
    /// The contract of the version history commands of the open-source
    /// <see cref="ParatextProjectSendReceiveService"/> stub: their registration, the calls they
    /// accept and the JSON they exchange. An application that implements the commands replaces the
    /// stubs' bodies but must keep all of this, and these tests run in both builds.
    /// </summary>
    [TestFixture]
    [ExcludeFromCodeCoverage]
    internal class ParatextProjectSendReceiveServiceStubHistoryCommandsTests : PapiTestBase
    {
        private const string GetBookWireName =
            "command:paratextBibleSendReceive.getBookUsfmAtRevision";
        private const string GetChangedWireName =
            "command:paratextBibleSendReceive.getBooksChangedSince";
        private const string GetChaptersWireName =
            "command:paratextBibleSendReceive.getBookChapterChanges";
        private const string RestoreWireName = "command:paratextBibleSendReceive.restoreBooks";
        private const string ReplaceWireName = "command:paratextBibleSendReceive.replaceBookText";
        private const string GetRevisionsWireName = "command:paratextBibleSendReceive.getRevisions";
        private const string GetRevisionsPageWireName =
            "command:paratextBibleSendReceive.getRevisionsPage";
        private const string GetVerseChangesWireName =
            "command:paratextBibleSendReceive.getVerseChanges";
        private const string GetUsfmForRevisionWireName =
            "command:paratextBibleSendReceive.getUSFMForRevision";
        private const string GetUsfmForBaseVersionWireName =
            "command:paratextBibleSendReceive.getUSFMForBaseVersion";

        // As TS SerializedVerseRef
        private static readonly object s_verseRef = new
        {
            book = "GEN",
            chapterNum = 1,
            verseNum = 1,
        };

        [SetUp]
        public async Task RegisterCommands() => await CreateSendReceiveService().InitializeAsync();

        [TestCase(GetBookWireName, "projectId", "revisionId", "bookNum")]
        [TestCase(GetChangedWireName, "projectId", "revisionId")]
        [TestCase(GetChaptersWireName, "projectId", "bookNum")]
        [TestCase(RestoreWireName, "projectId", "revisionId", "bookNums")]
        [TestCase(ReplaceWireName, "projectId", "books")]
        [TestCase(GetRevisionsPageWireName, "projectId")]
        public void Command_IsExperimental_AndDocumentsItsParameters(
            string wireName,
            params string[] requiredParams
        )
        {
            (string, bool)[] expectedParams =
            [
                .. requiredParams.Select(name => (name, true)),
                ("options", false),
            ];

            var docs = Client.GetDocumentationFor(wireName);

            Assert.That(docs, Is.Not.Null, "registered with OpenRPC documentation");
            Assert.That(docs!.Method.Experimental, Is.True, "marked experimental");
            Assert.That(
                docs.Method.Params.Select(p => (p.Name, p.Required)),
                Is.EqualTo(expectedParams),
                "documented parameters"
            );
            Assert.That(
                Client
                    .GetRequestHandler(wireName)
                    .Method.GetParameters()
                    .Select(p => (p.Name, !p.IsOptional)),
                Is.EqualTo(expectedParams),
                "parameters of the handler"
            );
        }

        // The commands that the Version history extension calls besides the six above
        [TestCase(GetRevisionsWireName, "projectId")]
        [TestCase(GetVerseChangesWireName, "projectId", "bookNum", "options")]
        [TestCase(GetUsfmForRevisionWireName, "projectId", "revisionId", "verseRef")]
        [TestCase(GetUsfmForBaseVersionWireName, "projectId", "otherRevisionId", "verseRef")]
        public void CommandWithRequiredParamsOnly_IsExperimental_AndDocumentsItsParameters(
            string wireName,
            params string[] requiredParams
        )
        {
            (string, bool)[] expectedParams = [.. requiredParams.Select(name => (name, true))];

            var docs = Client.GetDocumentationFor(wireName);

            Assert.That(docs, Is.Not.Null, "registered with OpenRPC documentation");
            Assert.That(docs!.Method.Experimental, Is.True, "marked experimental");
            Assert.That(
                docs.Method.Params.Select(p => (p.Name, p.Required)),
                Is.EqualTo(expectedParams),
                "documented parameters"
            );
            Assert.That(
                Client
                    .GetRequestHandler(wireName)
                    .Method.GetParameters()
                    .Select(p => (p.Name, !p.IsOptional)),
                Is.EqualTo(expectedParams),
                "parameters of the handler"
            );
        }

        // Every request here is one that each build refuses at once, so the real handlers can be
        // called: the stub refuses all, and an implementation refuses book 0, no revision, no
        // books and no project. A call that did not bind fails in another way.
        private static readonly (string WireName, object[] Arguments)[] s_acceptedCalls =
        [
            (GetBookWireName, ["", "", 0]),
            (GetBookWireName, ["", "", 0, new { }]),
            (GetBookWireName, ["", "", 0, new { parent = true }]),
            (GetChangedWireName, ["", ""]),
            (GetChangedWireName, ["", "", new { }]),
            (GetChangedWireName, ["", "", new { parent = true }]),
            (GetChaptersWireName, ["", 0]),
            (GetChaptersWireName, ["", 0, new { }]),
            (
                GetChaptersWireName,
                [
                    "",
                    0,
                    new
                    {
                        chapter = 1,
                        limit = 5,
                        before = "a1",
                    },
                ]
            ),
            (RestoreWireName, ["", "", Array.Empty<int>()]),
            (RestoreWireName, ["", "", Array.Empty<int>(), new { }]),
            (RestoreWireName, ["", "", Array.Empty<int>(), new { beforeRevision = true }]),
            (ReplaceWireName, ["", Array.Empty<object>()]),
            (ReplaceWireName, ["", Array.Empty<object>(), new { }]),
            (ReplaceWireName, ["", Array.Empty<object>(), new { comment = "Undid" }]),
            (GetRevisionsWireName, [""]),
            (GetRevisionsPageWireName, [""]),
            (GetRevisionsPageWireName, ["", new { }]),
            (
                GetRevisionsPageWireName,
                [
                    "",
                    new
                    {
                        filter = new
                        {
                            users = new[] { "A" },
                            bookNums = new[] { 1 },
                            text = "x",
                        },
                        offset = 0,
                        limit = 5,
                        aroundRevisionId = "a1",
                    },
                ]
            ),
            (
                GetVerseChangesWireName,
                ["", 0, new { from = new { revisionId = "a1", parent = true } }]
            ),
            (GetVerseChangesWireName, ["", 0, new { to = new { usfm = "\\id GEN" }, chapter = 1 }]),
            (GetUsfmForRevisionWireName, ["", "", s_verseRef]),
            (GetUsfmForBaseVersionWireName, ["", "", s_verseRef]),
        ];

        [TestCaseSource(nameof(s_acceptedCalls))]
        public void Command_AcceptsACall_WithAndWithoutOptions(
            (string WireName, object[] Arguments) call
        ) =>
            Assert.ThrowsAsync<RemoteInvocationException>(
                () => CallOverJsonRpcAsync(call.WireName, call.Arguments)
            );

        // Extensions tell by this error that the application does not have the command.
        [TestCaseSource(nameof(s_acceptedCalls))]
        public void Command_WithoutSendReceive_IsUnimplemented(
            (string WireName, object[] Arguments) call
        )
        {
            if (Client.InvokeRequestHandler("command:paratextBibleSendReceive.isAvailable") is true)
                Assert.Pass("This build implements the command.");

            var e = Assert.ThrowsAsync<RemoteInvocationException>(
                () => CallOverJsonRpcAsync(call.WireName, call.Arguments)
            );

            Assert.That(e!.Message, Does.StartWith("ERROR_UNIMPLEMENTED"));
        }

        // Also proves that the first of these tests can see a call that does not bind.
        [Test]
        public void Command_DoesNotAcceptACallWithoutABook() =>
            Assert.ThrowsAsync<RemoteMethodNotFoundException>(
                () => CallOverJsonRpcAsync(GetBookWireName, ["", ""])
            );

        /// <summary>The values of TS <c>RestoreBooksStatus</c>.</summary>
        private static readonly string[] s_statusesOnTheWire =
        [
            "restored",
            "partiallyRestored",
            "permissionDenied",
            "unsupportedProject",
            "busy",
            "bookNotInRevision",
            "bookUnderOtherName",
            "projectLocked",
            "historyLocked",
            "timedOut",
        ];

        [Test]
        public void RestoreBooksStatus_HasTheDeclaredValues() =>
            Assert.That(
                Enum.GetValues<RestoreBooksStatus>()
                    .Select(status => JsonSerializer.Serialize(status, WireSerializerOptions())),
                Is.EquivalentTo(s_statusesOnTheWire.Select(status => $"\"{status}\""))
            );

        [Test]
        public void RestoreBooksResult_HasTheDeclaredWireShape()
        {
            Assert.That(
                JsonSerializer.Serialize(
                    new RestoreBooksResult(RestoreBooksStatus.PartiallyRestored, [1, 2])
                    {
                        Warnings = ["check Genesis"],
                    },
                    WireSerializerOptions()
                ),
                Is.EqualTo(
                    "{\"status\":\"partiallyRestored\",\"bookNums\":[1,2],"
                        + "\"warnings\":[\"check Genesis\"]}"
                )
            );
            Assert.That(
                JsonSerializer.Serialize(
                    new RestoreBooksResult(RestoreBooksStatus.Busy, []),
                    WireSerializerOptions()
                ),
                Is.EqualTo("{\"status\":\"busy\",\"bookNums\":[],\"warnings\":[]}"),
                "lists are empty, never absent"
            );
        }

        /// <summary>The values of TS <c>ReplaceBookTextStatus</c>.</summary>
        private static readonly string[] s_replaceStatusesOnTheWire =
        [
            "replaced",
            "partlyReplaced",
            "changedSince",
            "bookMissing",
            "bookUnderOtherName",
            "permissionDenied",
            "invalidNewText",
            "unreadableBook",
            "notSaved",
            "unsupportedProject",
            "busy",
            "projectLocked",
            "historyLocked",
            "timedOut",
        ];

        [Test]
        public void ReplaceBookTextStatus_HasTheDeclaredValues() =>
            Assert.That(
                Enum.GetValues<ReplaceBookTextStatus>()
                    .Select(status => JsonSerializer.Serialize(status, WireSerializerOptions())),
                Is.EquivalentTo(s_replaceStatusesOnTheWire.Select(status => $"\"{status}\""))
            );

        [Test]
        public void ReplaceBookText_HasTheDeclaredWireShapes()
        {
            Assert.That(
                JsonSerializer.Serialize(
                    new ReplaceBookTextResult(ReplaceBookTextStatus.PartlyReplaced, [1, 2]),
                    WireSerializerOptions()
                ),
                Is.EqualTo("{\"status\":\"partlyReplaced\",\"bookNums\":[1,2],\"warnings\":[]}"),
                "lists are empty, never absent"
            );
            Assert.That(
                Read<BookTextReplacement[]>(
                    "[{\"bookNum\":1,\"expectedUsfm\":\"a\",\"newUsfm\":\"b\"},"
                        + "{\"bookNum\":2,\"expectedUsfm\":\"c\",\"remove\":true}]"
                ),
                Is.EqualTo(
                    new BookTextReplacement[] { new(1, "a", "b"), new(2, "c", Remove: true) }
                )
            );
            Assert.That(Read<ReplaceBookTextOptions>("{}").Comment, Is.Null);
        }

        [Test]
        public void BooksChangedSince_HasTheDeclaredWireShape() =>
            Assert.That(
                JsonSerializer.Serialize(
                    new BooksChangedSince([1], [2], [3], [3]),
                    WireSerializerOptions()
                ),
                Is.EqualTo("{\"changed\":[1],\"added\":[2],\"deleted\":[3],\"underOtherName\":[3]}")
            );

        [Test]
        public void Options_ReadFromTheWire_AndDefaultToFalse()
        {
            Assert.That(Read<GetBookUsfmAtRevisionOptions>("{\"parent\":true}").Parent, Is.True);
            Assert.That(Read<GetBookUsfmAtRevisionOptions>("{}").Parent, Is.False);
            Assert.That(Read<GetBooksChangedSinceOptions>("{\"parent\":true}").Parent, Is.True);
            Assert.That(Read<GetBooksChangedSinceOptions>("{}").Parent, Is.False);
            Assert.That(
                Read<RestoreBooksOptions>("{\"beforeRevision\":true}").BeforeRevision,
                Is.True
            );
            Assert.That(Read<RestoreBooksOptions>("{}").BeforeRevision, Is.False);
        }

        [Test]
        public void BookChapterChangesAndOptions_HaveTheDeclaredWireShape()
        {
            var version = new BookVersion(
                "a1",
                new DateTimeOffset(2026, 1, 2, 3, 4, 5, TimeSpan.Zero),
                "Ana",
                null,
                [1, 2],
                false,
                false,
                ["b2"]
            );
            const string json =
                "{\"id\":\"a1\",\"commitTimeStamp\":\"2026-01-02T03:04:05+00:00\","
                + "\"userName\":\"Ana\",\"chapters\":[1,2],\"isMerge\":false,"
                + "\"isUnreadable\":false,"
                + "\"listedAncestorIds\":[\"b2\"]}";

            Assert.That(
                JsonSerializer.Serialize(
                    new BookChapterChanges([version], "b2"),
                    WireSerializerOptions()
                ),
                Is.EqualTo($"{{\"versions\":[{json}],\"next\":\"b2\"}}")
            );
            Assert.That(
                JsonSerializer.Serialize(new BookChapterChanges([]), WireSerializerOptions()),
                Is.EqualTo("{\"versions\":[]}")
            );
            Assert.That(
                JsonSerializer.Deserialize<GetBookChapterChangesOptions>(
                    "{\"chapter\":3}",
                    WireSerializerOptions()
                ),
                Is.EqualTo(new GetBookChapterChangesOptions(3, 20, null))
            );
        }

        [Test]
        public void VerseChangesAnswer_HasTheDeclaredWireShape()
        {
            var token = new VerseDiffToken(VerseDiffOp.Added, "verse", "v", null, "\\v 1");
            var verse = new VerseChange(1, "1", VerseChangeKind.Changed, null, "\\v 1 In", [token]);

            Assert.That(
                JsonSerializer.Serialize(
                    new BookVerseChanges(BookChangeKind.Changed, [verse]),
                    WireSerializerOptions()
                ),
                Is.EqualTo(
                    "{\"book\":\"changed\",\"verses\":[{\"chapter\":1,\"verse\":\"1\","
                        + "\"kind\":\"changed\",\"before\":null,\"after\":\"\\\\v 1 In\","
                        + "\"tokens\":[{\"op\":\"added\",\"type\":\"verse\",\"marker\":\"v\","
                        + "\"text\":null,\"usfm\":\"\\\\v 1\"}]}]}"
                )
            );
            Assert.That(
                JsonSerializer.Serialize(BookChangeKind.Absent, WireSerializerOptions()),
                Is.EqualTo("\"absent\"")
            );
            Assert.That(
                JsonSerializer.Serialize(VerseChangeKind.Removed, WireSerializerOptions()),
                Is.EqualTo("\"removed\"")
            );
            Assert.That(
                JsonSerializer.Serialize(VerseDiffOp.Unchanged, WireSerializerOptions()),
                Is.EqualTo("\"unchanged\"")
            );
        }

        [Test]
        public void VerseChangesOptions_BindFromTheWire()
        {
            var version = Read<VersionSide>("{\"revisionId\":\"a1\",\"parent\":true}");
            Assert.That(version, Is.EqualTo(new VersionSide("a1", true, null)));
            Assert.That(Read<VersionSide>("{\"revisionId\":\"a1\"}").Parent, Is.False);
            Assert.That(
                Read<VersionSide>("{\"usfm\":\"\\\\v 1 In\"}"),
                Is.EqualTo(new VersionSide(null, false, "\\v 1 In"))
            );

            var options = Read<GetVerseChangesOptions>(
                "{\"from\":{\"revisionId\":\"a1\",\"parent\":true},\"to\":{\"revisionId\":\"a1\"},"
                    + "\"chapter\":2,\"includeUnchanged\":true}"
            );
            Assert.That(options.From, Is.EqualTo(new VersionSide("a1", true, null)));
            Assert.That(options.To, Is.EqualTo(new VersionSide("a1", false, null)));
            Assert.That(options.Chapter, Is.EqualTo(2));
            Assert.That(options.IncludeUnchanged, Is.True);

            var onlyTo = Read<GetVerseChangesOptions>("{\"to\":{\"usfm\":\"x\"}}");
            Assert.That(onlyTo.From, Is.Null);
            Assert.That(onlyTo.Chapter, Is.Null);
            Assert.That(onlyTo.IncludeUnchanged, Is.False);
        }

        [Test]
        public void RevisionsPageOptions_BindFromTheWire_WithDefaults()
        {
            var defaults = Read<GetRevisionsPageOptions>("{}");
            Assert.That(defaults.Filter, Is.Null);
            Assert.That(defaults.Offset, Is.EqualTo(0));
            Assert.That(defaults.Limit, Is.EqualTo(100));
            Assert.That(defaults.AroundRevisionId, Is.Null);

            var options = Read<GetRevisionsPageOptions>(
                "{\"filter\":{\"users\":[\"Ana\"],\"bookNums\":[1,2],"
                    + "\"fromTimestamp\":\"2026-01-01T00:00:00Z\",\"toTimestamp\":\"2026-02-01T00:00:00Z\","
                    + "\"text\":\"fix\"},\"offset\":10,\"limit\":50,\"aroundRevisionId\":\"a1\"}"
            );
            Assert.That(options.Offset, Is.EqualTo(10));
            Assert.That(options.Limit, Is.EqualTo(50));
            Assert.That(options.AroundRevisionId, Is.EqualTo("a1"));
            Assert.That(options.Filter!.Users, Is.EqualTo(new[] { "Ana" }));
            Assert.That(options.Filter.BookNums, Is.EqualTo(new[] { 1, 2 }));
            Assert.That(options.Filter.FromTimestamp, Is.EqualTo("2026-01-01T00:00:00Z"));
            Assert.That(options.Filter.ToTimestamp, Is.EqualTo("2026-02-01T00:00:00Z"));
            Assert.That(options.Filter.Text, Is.EqualTo("fix"));
        }

        private static T Read<T>(string json) =>
            JsonSerializer.Deserialize<T>(json, WireSerializerOptions())!;

        private async Task CallOverJsonRpcAsync(string wireName, object[] arguments)
        {
            (Stream serverStream, Stream clientStream) = FullDuplexStream.CreatePair();
            using var server = new JsonRpc(
                new HeaderDelimitedMessageHandler(
                    serverStream,
                    SerializationOptions.CreateJsonRpcMessageFormatter()
                )
            );
            server.AddLocalRpcMethod(wireName, Client.GetRequestHandler(wireName));
            server.StartListening();
            using var client = new JsonRpc(
                new HeaderDelimitedMessageHandler(
                    clientStream,
                    SerializationOptions.CreateJsonRpcMessageFormatter()
                )
            );
            client.StartListening();

            await client.InvokeAsync(wireName, arguments).WaitAsync(TimeSpan.FromSeconds(30));
        }
    }
}
