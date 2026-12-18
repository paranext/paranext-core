using System.Diagnostics.CodeAnalysis;
using Paranext.DataProvider.Projects;
using Paratext.Data;
using Paratext.Data.ProjectSettingsAccess;
using Paratext.Data.Users;

namespace TestParanextDataProvider.Projects
{
    [ExcludeFromCodeCoverage]
    internal class ParatextProjectDataProviderScriptureEditPermissionsTests : PapiTestBase
    {
        private const string PdpName = "scriptureEditPermissionsTestProject";

        private ScrText _scrText = null!;
        private ProjectDetails _projectDetails = null!;
        private DummyParatextProjectDataProvider _provider = null!;

        [SetUp]
        public override async Task TestSetupAsync()
        {
            await base.TestSetupAsync();

            _scrText = CreateDummyProject();
            _projectDetails = CreateProjectDetails(_scrText);
            ParatextProjects.FakeAddProject(_projectDetails, _scrText);

            _provider = new DummyParatextProjectDataProvider(
                PdpName,
                Client,
                _projectDetails,
                ParatextProjects
            );
            await _provider.RegisterDataProviderAsync();
        }

        [TearDown]
        public void TearDown()
        {
            _scrText?.Dispose();
        }

        [Test]
        public void CanUserEditScripture_ProjectRemovedFromCollection_ReturnsFalse()
        {
            // Arrange - simulate a project being deleted while the provider is still alive
            ScrTextCollection.Remove(_scrText, false);

            // Act
            bool canEdit = _provider.CanUserEditScripture();

            // Assert
            Assert.That(
                canEdit,
                Is.False,
                "Should return false when the project has been removed from the collection"
            );
        }

        [Test]
        public void CanUserEditScripture_NormalProject_ReturnsTrue()
        {
            // Act
            bool canEdit = _provider.CanUserEditScripture();

            // Assert
            Assert.That(
                canEdit,
                Is.True,
                "Default user should have a non-Observer role on a normal project and be able to edit Scripture"
            );
        }

        [Test]
        public void GetCanUserEditScripture_NormalProject_ReturnsTrue()
        {
            // Act
            bool canEdit = _provider.GetCanUserEditScripture();

            // Assert
            Assert.That(
                canEdit,
                Is.True,
                "The reactive getter must agree with CanUserEditScripture on a normal project"
            );
        }

        [Test]
        public void GetCanUserEditScripture_ObserverRole_ReturnsFalse()
        {
            // Arrange
            var observer = new ObserverScrText();
            var details = CreateProjectDetails(observer);
            ParatextProjects.FakeAddProject(details, observer);
            var observerProvider = new DummyParatextProjectDataProvider(
                "scriptureEditPermissionsObserverTestProject",
                Client,
                details,
                ParatextProjects
            );

            // Act
            bool canEdit = observerProvider.GetCanUserEditScripture();

            // Assert
            Assert.That(
                canEdit,
                Is.False,
                "An Observer-role user must not be able to edit Scripture"
            );
        }

        [Test]
        public void GetCanUserEditScripture_NonObserverRole_ReturnsTrue()
        {
            // Positive control for GetCanUserEditScripture_ObserverRole_ReturnsFalse above.
            // DummyParatextProjectDataProvider.GetCanUserEditScripture() catches any exception and
            // returns false, so a broken construction/lookup in that test could produce a false
            // "false" that looks identical to a correct Observer-role result. This test goes through
            // the exact same construction path — a fresh DummyParatextProjectDataProvider over a
            // second FakeAddProject'd project — but with a plain (non-Observer) DummyScrText instead
            // of ObserverScrText, proving the Observer test's false really is driven by the role
            // check and not by an unrelated setup failure.
            // Arrange
            var nonObserver = new DummyScrText();
            var details = CreateProjectDetails(nonObserver);
            ParatextProjects.FakeAddProject(details, nonObserver);
            var nonObserverProvider = new DummyParatextProjectDataProvider(
                "scriptureEditPermissionsNonObserverTestProject",
                Client,
                details,
                ParatextProjects
            );

            // Act
            bool canEdit = nonObserverProvider.GetCanUserEditScripture();

            // Assert
            Assert.That(
                canEdit,
                Is.True,
                "A non-Observer-role user must be able to edit Scripture"
            );
        }

        [Test]
        public void SendFullProjectUpdateEvent_AfterRegistration_FiresDataUpdateEvent()
        {
            // Arrange - drain any events already queued (e.g. from PDP registration in TestSetupAsync)
            // so the payload assertion below observes only the event this call fires.
            while (Client.SentEventCount > 0)
                _ = Client.NextSentEvent;

            // Act
            _provider.SendFullProjectUpdateEvent();

            // Assert: CanUserEditScripture subscribers (via getCanUserEditScripture) refresh off this
            // same wildcard event — no per-data-type wiring was added for the new getter. Checking
            // the payload (not just the count) proves it really is the wildcard "*" data-update scope
            // that SendFullProjectUpdateEvent sends via SendDataUpdateEvent("*", ...), not merely that
            // some event fired.
            Assert.That(
                Client.SentEventCount,
                Is.EqualTo(1),
                "Expected SendFullProjectUpdateEvent to fire exactly one data update event"
            );
            (string eventType, object? eventParameters) sentEvent = Client.NextSentEvent;
            Assert.That(
                sentEvent.eventParameters,
                Is.EqualTo("*"),
                "Expected the data update event's payload to be the wildcard '*' scope"
            );
        }

        // UserRoles.TeamMember is the role Paratext shows as Translator
        [TestCase(UserRoles.Administrator, true)]
        [TestCase(UserRoles.TeamMember, true)]
        [TestCase(UserRoles.Consultant, false)]
        [TestCase(UserRoles.Observer, false)]
        public void CanUserChangeInventoryStatus_ByRole(UserRoles role, bool expected)
        {
            var provider = CreateProviderForRole(role);

            Assert.That(provider.CanUserChangeInventoryStatus(), Is.EqualTo(expected));
        }

        [TestCase(UserRoles.Administrator, true)]
        [TestCase(UserRoles.TeamMember, true)]
        [TestCase(UserRoles.Consultant, false)]
        [TestCase(UserRoles.Observer, false)]
        public void GetCanUserChangeInventoryStatus_ByRole(UserRoles role, bool expected)
        {
            var provider = CreateProviderForRole(role);

            Assert.That(provider.GetCanUserChangeInventoryStatus(), Is.EqualTo(expected));
        }

        [Test]
        public void CanUserChangeInventoryStatus_ProjectRemovedFromCollection_ReturnsFalse()
        {
            // The default DummyScrText has no users list, which makes the user an administrator,
            // so false here comes from the missing project and not from the role
            Assert.That(_provider.CanUserChangeInventoryStatus(), Is.True);

            ScrTextCollection.Remove(_scrText, false);

            Assert.That(_provider.CanUserChangeInventoryStatus(), Is.False);
        }

        [Test]
        public void CanUserChangeInventoryStatus_PermissionsUnreadable_ReturnsFalse()
        {
            var scrText = new UnreadablePermissionsScrText();
            var details = CreateProjectDetails(scrText);
            ParatextProjects.FakeAddProject(details, scrText);
            var provider = new DummyParatextProjectDataProvider(
                "inventoryStatusPermissionUnreadableTestProject",
                Client,
                details,
                ParatextProjects
            );
            // The positive control: with no users list the user is an administrator
            Assert.That(provider.CanUserChangeInventoryStatus(), Is.True);

            // Only for the read: the test teardown reads every project's permissions too
            scrText.CanReadPermissions = false;
            bool canChangeStatus;
            try
            {
                canChangeStatus = provider.CanUserChangeInventoryStatus();
            }
            finally
            {
                scrText.CanReadPermissions = true;
            }

            Assert.That(canChangeStatus, Is.False);
        }

        private static readonly string[] s_inventoryStatusPermissionMethods =
        [
            "canUserChangeInventoryStatus",
            "getCanUserChangeInventoryStatus",
        ];

        [Test]
        public void CanUserChangeInventoryStatusReads_AreOnTheWireMarkedExperimental()
        {
            // The tests above call the reads in-process; without their registration they do not
            // exist over JSON-RPC, which is the only way an extension can reach them
            foreach (string method in s_inventoryStatusPermissionMethods)
            {
                string requestType = Client.RegisteredRequestTypes.Single(type =>
                    type.EndsWith($".{method}")
                );
                Assert.That(
                    Client.GetDocumentationFor(requestType)?.Method.Experimental,
                    Is.True,
                    method
                );
            }

            string editRequestType = Client.RegisteredRequestTypes.Single(type =>
                type.EndsWith(".canUserEditScripture")
            );
            Assert.That(
                Client.GetDocumentationFor(editRequestType)?.Method.Experimental,
                Is.Not.True
            );
        }

        private DummyParatextProjectDataProvider CreateProviderForRole(UserRoles role)
        {
            var scrText = new RoleScrText(role);
            var details = CreateProjectDetails(scrText);
            ParatextProjects.FakeAddProject(details, scrText);
            return new DummyParatextProjectDataProvider(
                $"inventoryStatusPermission{role}TestProject",
                Client,
                details,
                ParatextProjects
            );
        }

        /// <summary>
        /// Test-local ScrText whose users list gives the current user <c>role</c>. Nothing about
        /// the permission manager is overridden, so every role check reads that list.
        /// </summary>
        private sealed class RoleScrText(UserRoles role) : DummyScrText
        {
            private readonly RolePermissionManager _permissions = new(role);

            public override PermissionManager Permissions => _permissions;

            private sealed class RolePermissionManager(UserRoles role) : PermissionManager
            {
                protected override InternalProjectUserAccessData Data { get; set; } =
                    BuildData(role);

                private static InternalProjectUserAccessData BuildData(UserRoles role)
                {
                    var data = new InternalProjectUserAccessData();
                    data.Users.Add(
                        new InternalProjectUserAccess(RegistrationInfo.DefaultUser.Name, role)
                    );
                    return data;
                }
            }
        }

        /// <summary>
        /// Test-local ScrText whose permissions can be made unreadable, as when the project's users
        /// file is damaged.
        /// </summary>
        private sealed class UnreadablePermissionsScrText : DummyScrText
        {
            public bool CanReadPermissions { get; set; } = true;

            public override PermissionManager Permissions =>
                CanReadPermissions
                    ? base.Permissions
                    : throw new InvalidOperationException(
                        "The project's permissions can't be read"
                    );
        }

        /// <summary>
        /// Test-local ScrText for the Observer role. HaveRoleNotObserver is computed by the base
        /// PermissionManager from Data.Users, so populating it with an Observer-role entry for the
        /// current user is enough - no override of HaveRoleNotObserver itself is needed. Mirrors the
        /// seam in CreateBooksServiceTests.ObserverScrText.
        /// </summary>
        private sealed class ObserverScrText : DummyScrText
        {
            private readonly ObserverPermissionManager _permissions = new();

            public override PermissionManager Permissions => _permissions;

            private sealed class ObserverPermissionManager : PermissionManager
            {
                protected override InternalProjectUserAccessData Data { get; set; } = BuildData();

                public override bool AmAdministrator => false;

                private static InternalProjectUserAccessData BuildData()
                {
                    var data = new InternalProjectUserAccessData();
                    data.Users.Add(
                        new InternalProjectUserAccess(
                            RegistrationInfo.DefaultUser.Name,
                            UserRoles.Observer
                        )
                    );
                    return data;
                }
            }
        }
    }
}
