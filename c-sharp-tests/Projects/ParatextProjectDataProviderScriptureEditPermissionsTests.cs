using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Services;
using Paratext.Data;
using Paratext.Data.ProjectSettingsAccess;
using Paratext.Data.Users;
using SIL.Scripture;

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
            var observer = new PermissionsScrText(UserRoles.Observer, allBooks: false);

            bool canEdit = CreateProvider(observer, "canEditObserver").GetCanUserEditScripture();

            Assert.That(
                canEdit,
                Is.False,
                "An Observer-role user must not be able to edit Scripture"
            );
        }

        [Test]
        public void GetCanUserEditScripture_NonObserverRole_ReturnsTrue()
        {
            // Positive control for the Observer test above: the getter returns false on any
            // exception, so the same construction path must be shown to return true for a
            // non-Observer role.
            var translator = new PermissionsScrText(UserRoles.TeamMember, allBooks: false);

            bool canEdit = CreateProvider(translator, "canEditTranslator")
                .GetCanUserEditScripture();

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

        [Test]
        public void GetEditableBooks_UnsharedProject_ReturnsEveryBook()
        {
            // A project with no user permissions defined is editable by its only user (PT9 rule).
            string[] books = Describe(_provider.GetEditableBooks());

            Assert.That(books, Is.EqualTo(AllBooksWhole()));
        }

        [Test]
        public void GetEditableBooks_TranslatorWithAssignedBooks_ReturnsWholeAndPartBooksInOrder()
        {
            // Arrange: MAT and GEN assigned (out of order); EXO chapters 3 and 1 only. REV is
            // assigned but not in the project, as for a deleted book being restored.
            var scrText = new PermissionsScrText(
                UserRoles.TeamMember,
                allBooks: false,
                (40, []),
                (1, []),
                (2, [3, 1]),
                (66, [])
            );
            Assert.That(scrText.BookPresent(66), Is.False, "REV must be absent for this test");

            // Act
            string[] books = Describe(
                CreateProvider(scrText, "editableBooksTranslator").GetEditableBooks()
            );

            // Assert
            Assert.That(books, Is.EqualTo(new[] { "1", "2:1,3", "40", "66" }));
        }

        [Test]
        public void GetEditableBooks_TranslatorWithAllBooks_ReturnsEveryBook()
        {
            var scrText = new PermissionsScrText(UserRoles.TeamMember, allBooks: true);

            string[] books = Describe(
                CreateProvider(scrText, "editableBooksAllBooks").GetEditableBooks()
            );

            Assert.That(books, Is.EqualTo(AllBooksWhole()));
        }

        [Test]
        public void GetEditableBooks_AdministratorWithAssignedBooks_ReturnsOnlyThoseBooks()
        {
            // ParatextData's CanEdit gives an administrator no books beyond the assigned ones.
            var scrText = new PermissionsScrText(
                UserRoles.Administrator,
                allBooks: false,
                (40, []),
                (1, [])
            );

            string[] books = Describe(
                CreateProvider(scrText, "editableBooksAdminAssigned").GetEditableBooks()
            );

            Assert.That(books, Is.EqualTo(new[] { "1", "40" }));
        }

        [Test]
        public void GetEditableBooks_AdministratorWithNoBooksAssigned_ReturnsNoBooks()
        {
            var scrText = new PermissionsScrText(UserRoles.Administrator, allBooks: false);

            string[] books = Describe(
                CreateProvider(scrText, "editableBooksAdminNone").GetEditableBooks()
            );

            Assert.That(books, Is.Empty);
        }

        [Test]
        public void GetEditableBooks_AdministratorWithAllBooks_ReturnsEveryBook()
        {
            var scrText = new PermissionsScrText(UserRoles.Administrator, allBooks: true);

            string[] books = Describe(
                CreateProvider(scrText, "editableBooksAdminAll").GetEditableBooks()
            );

            Assert.That(books, Is.EqualTo(AllBooksWhole()));
        }

        [Test]
        public void GetEditableBooks_TranslatorWithEveryChapterAssignedOneByOne_CountsAsWholeBook()
        {
            // The real permission manager treats a book whose every chapter is assigned as the
            // whole book, so no chapter list is reported (OBA has a single chapter; RUT has four).
            var scrText = new PermissionsScrText(
                UserRoles.TeamMember,
                allBooks: false,
                (8, [1, 2, 3, 4]),
                (31, [1])
            );

            string[] books = Describe(
                CreateProvider(scrText, "editableBooksAllChapters").GetEditableBooks()
            );

            Assert.That(books, Is.EqualTo(new[] { "8", "31" }));
        }

        [Test]
        public void GetEditableBooks_ChapterOnlyAssignment_ReportsTheAscendingChapters()
        {
            // Chapter 0 (the introduction, text before \c 1) is only editable with the whole book,
            // so chapter 1 alone does not make it editable; the list has chapters 1+ only.
            var scrText = new PermissionsScrText(
                UserRoles.TeamMember,
                allBooks: false,
                (19, [119, 23, 1])
            );

            string[] books = Describe(
                CreateProvider(scrText, "editableChapters").GetEditableBooks()
            );

            Assert.That(books, Is.EqualTo(new[] { "19:1,23,119" }));
        }

        [Test]
        public void GetEditableBooks_ChapterOnlyAssignment_IsWholeBookCheckFalseButChapterCheckTrue()
        {
            // Documents the ParatextData rule the list relies on.
            var scrText = new PermissionsScrText(UserRoles.TeamMember, allBooks: false, (2, [1]));
            CreateProvider(scrText, "editableChaptersRule");

            Assert.That(scrText.Permissions.CanEdit(2), Is.False);
            Assert.That(scrText.Permissions.CanEdit(2, 0), Is.False);
            Assert.That(scrText.Permissions.CanEdit(2, 1), Is.True);
        }

        [Test]
        public void GetEditableBooks_ChapterAssignmentBeyondVersification_IsIgnored()
        {
            // GEN has 50 chapters in every versification; chapter 99 is not a chapter.
            var scrText = new PermissionsScrText(
                UserRoles.TeamMember,
                allBooks: false,
                (1, [2, 99])
            );

            string[] books = Describe(
                CreateProvider(scrText, "editableChaptersBeyond").GetEditableBooks()
            );

            Assert.That(books, Is.EqualTo(new[] { "1:2" }));
        }

        [Test]
        public void GetEditableBooks_ProjectNotEditableWithChapterAssignment_ReturnsNoBooks()
        {
            var scrText = new PermissionsScrText(UserRoles.TeamMember, allBooks: false, (2, [1]));
            var provider = CreateProvider(scrText, "editableChaptersNotEditable");
            scrText.Settings.Editable = false;

            Assert.That(Describe(provider.GetEditableBooks()), Is.Empty);
        }

        [TestCase(UserRoles.Observer)]
        [TestCase(UserRoles.Consultant)]
        public void GetEditableBooks_ReadOnlyRoleEvenWithBooksAssigned_ReturnsNoBooks(
            UserRoles role
        )
        {
            var scrText = new PermissionsScrText(role, allBooks: true, (1, []));

            string[] books = Describe(
                CreateProvider(scrText, $"editableBooks{role}").GetEditableBooks()
            );

            Assert.That(books, Is.Empty);
        }

        /// <summary>
        /// Paratext's whole-book check is true for a consultant acting as temporary administrator, and
        /// that is what the list reports (the same rule as typing in the editor).
        /// </summary>
        [Test]
        public void GetEditableBooks_ConsultantActingAsTemporaryAdministrator_ListsEveryBookWhole()
        {
            var scrText = new PermissionsScrText(UserRoles.Consultant, allBooks: false, (1, [2]));
            var provider = CreateProvider(scrText, "editableBooksTemporaryAdmin");
            var permissions = (ProjectPermissionManager)scrText.Permissions;
            permissions.ToggleTemporaryAdmin();
            try
            {
                string[] books = Describe(provider.GetEditableBooks());

                Assert.That(
                    books,
                    Is.EqualTo(Canon.AllBooks.SelectedBookNumbers.Select(book => $"{book}"))
                );
            }
            finally
            {
                permissions.ToggleTemporaryAdmin();
            }
        }

        [Test]
        public void GetEditableBooks_ProjectNotEditable_ReturnsNoBooks()
        {
            _scrText.Settings.Editable = false;

            Assert.That(Describe(_provider.GetEditableBooks()), Is.Empty);
        }

        [Test]
        public void GetEditableBooks_ProjectRemovedFromCollection_ReturnsNoBooks()
        {
            ScrTextCollection.Remove(_scrText, false);

            Assert.That(Describe(_provider.GetEditableBooks()), Is.Empty);
        }

        [Test]
        public async Task SetProjectSetting_IsEditable_RefreshesEditableBooks()
        {
            // EditableBooks depends on the project's Editable setting, which a setting write alone
            // does not announce to EditableBooks subscribers.
            bool refreshed = await SettingWriteRefreshesEditableBooksAsync(
                ProjectSettingsNames.PB_IS_EDITABLE,
                false
            );

            Assert.That(
                refreshed,
                Is.True,
                "Changing whether the project is editable must refresh EditableBooks"
            );
            Assert.That(Describe(_provider.GetEditableBooks()), Is.Empty);
        }

        [Test]
        public async Task SetProjectSetting_Versification_RefreshesEditableBooks()
        {
            // A book's editable chapters run to the versification's last chapter, so a new
            // versification can add or remove listed chapters.
            bool refreshed = await SettingWriteRefreshesEditableBooksAsync(
                ProjectSettingsNames.PB_VERSIFICATION,
                4
            );

            Assert.That(
                refreshed,
                Is.True,
                "Changing the project's versification must refresh EditableBooks"
            );
        }

        private async Task<bool> SettingWriteRefreshesEditableBooksAsync(
            string settingName,
            object value
        )
        {
            await Client.RegisterRequestHandlerAsync(
                "object:ProjectSettingsService.isValid",
                new Func<string, object?, object?, object?, bool>(
                    (key, newValue, currentValue, allChanges) => true
                ),
                null
            );
            while (Client.SentEventCount > 0)
                _ = Client.NextSentEvent;

            _provider.SetProjectSetting(settingName, value);

            // The write also sends other data-update events; wait for the EditableBooks one.
            var scopes = new List<object?>();
            return SpinWait.SpinUntil(
                () =>
                {
                    while (Client.SentEventCount > 0)
                        scopes.Add(Client.NextSentEvent.eventParameters);
                    return scopes.Any(scope =>
                        scope is List<string> types
                        && types.Contains(ProjectDataType.EDITABLE_BOOKS)
                    );
                },
                TimeSpan.FromSeconds(5)
            );
        }

        [Test]
        public void EditableBook_OmitsChaptersForAWholeBook()
        {
            var options = new JsonSerializerOptions
            {
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            };

            Assert.Multiple(() =>
            {
                Assert.That(
                    JsonSerializer.Serialize(new EditableBook(1), options),
                    Is.EqualTo("{\"bookNum\":1}")
                );
                Assert.That(
                    JsonSerializer.Serialize(new EditableBook(2, [1, 3]), options),
                    Is.EqualTo("{\"bookNum\":2,\"chapters\":[1,3]}")
                );
            });
        }

        [Test]
        public void SetEditableBooks_AlwaysThrows()
        {
            Assert.Throws<NotSupportedException>(
                () => _provider.SetEditableBooks(new[] { new EditableBook(1) })
            );
        }

        [Test]
        public void Registration_OnlyEditableBooksMethodsAreMarkedExperimental()
        {
            string objectName = $"object:{_provider.DataProviderName}";

            Assert.That(IsExperimental("getEditableBooks"), Is.True);
            Assert.That(IsExperimental("setEditableBooks"), Is.True);
            Assert.That(IsExperimental("getCanUserEditScripture"), Is.False);

            bool IsExperimental(string functionName)
            {
                string requestType = $"{objectName}.{functionName}";
                Assert.That(Client.IsHandlerRegistered(requestType), Is.True, requestType);
                return Client.GetDocumentationFor(requestType)?.Method.Experimental == true;
            }
        }

        private static string[] Describe(EditableBook[] books) =>
            books
                .Select(b =>
                    b.Chapters == null
                        ? $"{b.BookNum}"
                        : $"{b.BookNum}:{string.Join(",", b.Chapters)}"
                )
                .ToArray();

        private static string[] AllBooksWhole() =>
            Canon.AllBooks.SelectedBookNumbers.Select(n => $"{n}").ToArray();

        private DummyParatextProjectDataProvider CreateProvider(ScrText scrText, string name)
        {
            var details = CreateProjectDetails(scrText);
            ParatextProjects.FakeAddProject(details, scrText);
            return new DummyParatextProjectDataProvider(name, Client, details, ParatextProjects);
        }

        /// <summary>
        /// Test-local ScrText whose current user has the given role and book assignments, held by the
        /// real <see cref="ProjectPermissionManager"/>. Each book is (book number, chapters); no
        /// chapters means the whole book.
        /// </summary>
        private sealed class PermissionsScrText : DummyScrText
        {
            private readonly ProjectPermissionManager _permissions;

            public PermissionsScrText(
                UserRoles role,
                bool allBooks,
                params (int BookNum, int[] Chapters)[] books
            )
            {
                _permissions = new AssignedBooksPermissionManager(this, role, allBooks, books);
            }

            public override PermissionManager Permissions => _permissions;

            private sealed class AssignedBooksPermissionManager : ProjectPermissionManager
            {
                public AssignedBooksPermissionManager(
                    ScrText scrText,
                    UserRoles role,
                    bool allBooks,
                    (int BookNum, int[] Chapters)[] books
                )
                    : base(scrText)
                {
                    var user = new InternalProjectUserAccess(
                        RegistrationInfo.DefaultUser.Name,
                        role,
                        null,
                        allBooks,
                        false
                    );
                    foreach (var (bookNum, chapters) in books)
                    {
                        var book = new Book(bookNum);
                        book.ChapterNumbers.AddRange(chapters);
                        user.Books.Add(book);
                    }
                    var data = new InternalProjectUserAccessData();
                    data.Users.Add(user);
                    Data = data;
                }
            }
        }
    }
}
