using System.Diagnostics;
using System.Diagnostics.CodeAnalysis;
using System.Reflection;
using Paranext.DataProvider;
using Paranext.DataProvider.ManageBooks;
using Paranext.DataProvider.ParatextUtils;
using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Projects.SendReceive;
using Paratext.Data;
using Paratext.Data.Repository;
using Paratext.Data.Users;

namespace TestParanextDataProvider.ManageBooks
{
    /// <summary>
    /// Tests that <see cref="ManageBooksService"/> saves a version of the project in its version
    /// history before it deletes, copies over or imports books, so a book brought back later has the
    /// latest edits.
    /// </summary>
    [TestFixture]
    [ExcludeFromCodeCoverage]
    internal class SaveVersionBeforeBookChangesTests : PapiTestBase
    {
        private const string CommitChangesRequest =
            "command:paratextBibleSendReceive.commitChanges";
        private const string NotSavedMessage =
            "No book was changed because a version of the project could not be saved first. Try again in a moment. If this keeps happening, restart the app.";
        private const string RoleMessage =
            "No book was changed because a version of the project must be saved first, and your role in the project does not allow that. Ask someone who can edit the project.";
        private const string OldText = "\\id GEN Old\r\n\\c 1\r\n\\p\r\n\\v 1 old";
        private const string NewText = "\\id GEN New\r\n\\c 1\r\n\\p\r\n\\v 1 new";

        private const string ExodusText = "\\id EXO Old\r\n\\c 1\r\n\\p\r\n\\v 1 old";

        // A chapter that Genesis lacks, so "only copy chapters that don't exist yet" writes it
        private const string NewChapterTwo = "\r\n\\c 2\r\n\\p\r\n\\v 1 added";

        private DummyScrText _scrText = null!;
        private string _projectId = null!;
        private DummyScrText _sourceScrText = null!;
        private string _sourceProjectId = null!;
        private ManageBooksService _service = null!;
        private FakeHg _hg = null!;
        private Hg? _originalHg;
        private Func<string, string, string, HgExeRunner> _originalHgRunner = null!;
        private int _originalLockRetries;

        // One entry per saved version. TextWhenSaved is the changing project's Genesis at that moment.
        private readonly List<(
            string ProjectId,
            string Comment,
            bool ForceCommit,
            string TextWhenSaved
        )> _savedVersions = [];

        [SetUp]
        public override async Task TestSetupAsync()
        {
            await base.TestSetupAsync();
            _savedVersions.Clear();

            _scrText = CreateDummyProject();
            _projectId = AddProject(_scrText);
            _scrText.PutText(1, 0, false, OldText, null);

            _sourceScrText = CreateDummyProject();
            _sourceProjectId = AddProject(_sourceScrText);
            _sourceScrText.PutText(1, 0, false, NewText + NewChapterTwo, null);

            var pdpFactory = new ParatextProjectDataProviderFactory(Client, ParatextProjects);
            await pdpFactory.InitializeAsync();
            _service = new ManageBooksService(Client, ParatextProjects, pdpFactory);

            _originalHg = Hg.Default;
            _originalHgRunner = Hg.DefaultRunnerCreationFunc;
            _hg = new FakeHg(
                () =>
                    _savedVersions.Count > 0
                    && _savedVersions[^1].TextWhenSaved == _scrText.GetText(1)
            )
            {
                GenesisFile = _scrText.Settings.BookFileName(1),
            };
            Hg.Default = _hg;
            Hg.DefaultRunnerCreationFunc = (_, _, _) => new FakeHgRunner(_hg);
            _originalLockRetries = WriteLockManager.MaxRetries;
        }

        [TearDown]
        public void TestTearDownScrTexts()
        {
            Hg.Default = _originalHg;
            Hg.DefaultRunnerCreationFunc = _originalHgRunner;
            WriteLockManager.MaxRetries = _originalLockRetries;
            SendReceiveWriteLock.ResetForTests();
            _scrText?.Dispose();
            _sourceScrText?.Dispose();
        }

        [TestCase("delete", "Before deleting books")]
        [TestCase("copy", "Before copying books to this project")]
        [TestCase("import", "Before importing books")]
        [TestCase("copy only new chapters", "Before copying books to this project")]
        [TestCase("import only new chapters", "Before importing books")]
        public async Task ChangingBooks_SavesOneVersionOfTheChangingProjectFirst(
            string operation,
            string expectedComment
        )
        {
            await RegisterCommitChangesAsync(() => true);
            string textBefore = _scrText.GetText(1);

            await ChangeGenesisAsync(operation);

            Assert.That(
                _savedVersions,
                Is.EqualTo(new[] { (_projectId, expectedComment, true, textBefore) })
            );
            AssertGenesisChanged(operation);
        }

        [Test]
        public async Task ChangingBooks_CommentIsLocalized()
        {
            await RegisterCommitChangesAsync(() => true);
            await Client.RegisterRequestHandlerAsync(
                "object:platform.localizationDataServiceDataProvider-data.getLocalizedString",
                (object _) => "Antes de eliminar libros"
            );

            await ChangeGenesisAsync("delete");

            Assert.That(_savedVersions.Single().Comment, Is.EqualTo("Antes de eliminar libros"));
        }

        /// <summary>
        /// This process serves its requests one at a time, so a request that waits before it returns
        /// its task stalls every other one, and with it everything the user types.
        /// </summary>
        [Test]
        public async Task ChangingBooks_SaveIsSlow_LetsOtherRequestsThrough(
            [Values("delete", "copy", "import")] string operation
        )
        {
            using var saveStarted = new ManualResetEventSlim();
            using var saveMayEnd = new ManualResetEventSlim();
            await RegisterCommitChangesAsync(() =>
            {
                saveStarted.Set();
                return saveMayEnd.Wait(10000);
            });

            var elapsed = Stopwatch.StartNew();
            Task change = ChangeGenesisAsync(operation);

            Assert.That(elapsed.Elapsed, Is.LessThan(TimeSpan.FromSeconds(5)));
            Assert.That(change.IsCompleted, Is.False);
            // The first look holds the Send/Receive scope; the save must not
            Assert.That(saveStarted.Wait(10000), Is.True, "the save started");
            Assert.That(
                SendReceiveWriteLock.InFlightWriteCount,
                Is.Zero,
                "a sync does not wait for the save"
            );
            saveMayEnd.Set();
            await change;
            AssertGenesisChanged(operation);
        }

        [Test]
        public async Task ChangingBooks_SaveOutlastsTheLimit_RefusesAndNeverChangesBooks(
            [Values("delete", "copy", "import")] string operation
        )
        {
            _service.SaveVersionTimeLimit = TimeSpan.FromMilliseconds(200);
            using var saveMayEnd = new ManualResetEventSlim();
            using var saveEnded = new ManualResetEventSlim();
            await RegisterCommitChangesAsync(() =>
            {
                saveMayEnd.Wait(3000);
                saveEnded.Set();
                return true;
            });
            string textBefore = _scrText.GetText(1);

            Exception? thrown = null;
            await CaptureErrorsAsync(
                async () => thrown = await CatchAsync(() => ChangeGenesisAsync(operation))
            );
            bool refusedBeforeTheSaveEnded = !saveEnded.IsSet;
            saveMayEnd.Set();
            Assert.That(saveEnded.Wait(5000), Is.True);
            await Task.Delay(300);

            Assert.That(thrown?.Message, Is.EqualTo(NotSavedMessage));
            Assert.That(refusedBeforeTheSaveEnded, Is.True);
            AssertGenesisUnchanged(textBefore);
        }

        [Test]
        public async Task ChangingBooks_HistoryStaysLocked_RefusesWithoutStartingASave(
            [Values("delete", "copy", "import")] string operation
        )
        {
            _service.SaveVersionTimeLimit = TimeSpan.FromMilliseconds(200);
            _hg.LocksHeld = () => 1;
            await RegisterCommitChangesAsync(() => true);
            string textBefore = _scrText.GetText(1);

            Exception? thrown = await CatchAsync(() => ChangeGenesisAsync(operation));

            Assert.That(thrown?.Message, Is.EqualTo(NotSavedMessage));
            Assert.That(_savedVersions, Is.Empty);
            AssertGenesisUnchanged(textBefore);
        }

        /// <summary>
        /// Nothing needs saving, so a lock that another computer left behind for good does not stop
        /// the user from changing books.
        /// </summary>
        [Test]
        public async Task ChangingBooks_HistoryStaysLockedAndLatestVersionHasTheText_ChangesBooks(
            [Values("delete", "copy", "import")] string operation
        )
        {
            _service.SaveVersionTimeLimit = TimeSpan.FromMilliseconds(200);
            _hg.LocksHeld = () => 1;
            _hg.IsGenesisSaved = () => true;
            await RegisterCommitChangesAsync(() => true);

            await ChangeGenesisAsync(operation);

            Assert.That(_savedVersions, Is.Empty);
            AssertGenesisChanged(operation);
        }

        [Test]
        public async Task ChangingBooks_HistoryIsLockedForAMoment_WaitsAndChangesBooks(
            [Values("delete", "copy", "import")] string operation
        )
        {
            int asked = 0;
            _hg.LocksHeld = () => ++asked == 1 ? 1 : 0;
            int askedBeforeTheSave = 0;
            await RegisterCommitChangesAsync(() =>
            {
                askedBeforeTheSave = asked;
                return true;
            });

            await ChangeGenesisAsync(operation);

            Assert.That(askedBeforeTheSave, Is.EqualTo(2));
            AssertGenesisChanged(operation);
        }

        /// <summary>
        /// Mercurial's debuglocks exits with the number of locks held (0 to 2). Any other exit code is
        /// a failure to ask, not a lock, so the save is tried at once.
        /// </summary>
        [Test]
        public async Task ChangingBooks_AskingAboutLocksFails_SavesWithoutWaiting(
            [Values("delete", "copy", "import")] string operation,
            [Values(3, 255)] int exitCode
        )
        {
            _service.SaveVersionTimeLimit = TimeSpan.FromSeconds(4);
            _hg.LocksHeld = () => exitCode;
            _hg.LocksError = "abort: could not read the locks";
            await RegisterCommitChangesAsync(() => true);

            var elapsed = Stopwatch.StartNew();
            await ChangeGenesisAsync(operation);

            Assert.That(elapsed.Elapsed, Is.LessThan(_service.SaveVersionTimeLimit / 2));
            Assert.That(_savedVersions, Has.Count.EqualTo(1));
            AssertGenesisChanged(operation);
        }

        [Test]
        public async Task ChangingBooks_TextIsTypedDuringTheSave_SavesAnotherVersionWithIt(
            [Values("delete", "copy", "import")] string operation
        )
        {
            await RegisterCommitChangesAsync(() =>
            {
                // Typed after the first save has read the files
                if (_savedVersions.Count == 1)
                    TypeInGenesis("typed meanwhile");
                return true;
            });

            await ChangeGenesisAsync(operation);

            Assert.That(_savedVersions, Has.Count.EqualTo(2));
            Assert.That(_savedVersions[1].TextWhenSaved, Does.Contain("typed meanwhile"));
            AssertGenesisChanged(operation);
        }

        [Test]
        public async Task ChangingBooks_TypingGoesOn_RefusesInsteadOfLosingText(
            [Values("delete", "copy", "import")] string operation
        )
        {
            await RegisterCommitChangesAsync(() =>
            {
                TypeInGenesis($"typed {_savedVersions.Count}");
                return true;
            });

            Exception? thrown = await CatchAsync(() => ChangeGenesisAsync(operation));

            Assert.That(thrown?.Message, Is.EqualTo(NotSavedMessage));
            Assert.That(_savedVersions, Has.Count.EqualTo(2));
            Assert.That(_scrText.BooksPresentSet.IsSelected(1), Is.True);
            Assert.That(_scrText.GetText(1), Does.Contain("typed 2"));
        }

        /// <summary>
        /// From the last look at what is saved until the books are changed, no edit may land, because
        /// nobody would see it. The edit tried here is of another book, which only the one lock on all
        /// of the project's text keeps out.
        /// </summary>
        [Test]
        public async Task ChangingBooks_NothingIsWrittenFromTheLastLookToTheEndOfTheChange(
            [Values(
                "delete",
                "copy",
                "import",
                "copy only new chapters",
                "import only new chapters"
            )]
                string operation
        )
        {
            await RegisterCommitChangesAsync(() => true);
            _hg.IsGenesisSaved = () => true;
            WriteLockManager.MaxRetries = 0;
            List<(string When, Exception? Refusal, long OpenWriteScopes)> edits = [];
            void TryToEdit(string when)
            {
                // An edit that gets through raises the same notification again
                if (edits.Any(edit => edit.When == when))
                    return;
                edits.Add((when, null, SendReceiveWriteLock.InFlightWriteCount));
                try
                {
                    _scrText.PutText(2, 0, false, ExodusText, null);
                }
                catch (Exception ex)
                {
                    edits[^1] = edits[^1] with { Refusal = ex };
                }
            }
            _hg.OnLook = () => TryToEdit("during the look");
            void OnTextChanged(WriteLock _, WriteScope __) => TryToEdit("during the change");
            WriteLockManager.Default.AddChangeListener(
                OnTextChanged,
                false,
                WriteScope.ProjectText(_scrText),
                WriteLockManager.ListenerScopeTypes.Overlaps
            );
            try
            {
                await ChangeGenesisAsync(operation);
            }
            finally
            {
                WriteLockManager.Default.RemoveChangeListener(OnTextChanged);
            }

            Assert.That(
                edits.Select(edit => edit.When),
                Is.EqualTo(new[] { "during the look", "during the change" })
            );
            Assert.That(
                edits.Select(edit => edit.Refusal),
                Is.All.InstanceOf<LockNotObtainedException>()
            );
            Assert.That(
                edits.Select(edit => edit.OpenWriteScopes),
                Is.All.EqualTo(1),
                "a sync that starts now has to wait"
            );
            AssertGenesisChanged(operation);
            Assert.That(
                () => _scrText.PutText(2, 0, false, ExodusText, null),
                Throws.Nothing,
                "the lock is released"
            );
        }

        [Test]
        public async Task ChangingBooks_SyncStartsWhileTheHistoryIsLocked_SaysThatEditingIsPaused(
            [Values("delete", "copy", "import")] string operation
        )
        {
            await RegisterCommitChangesAsync(() => true);
            _hg.LocksHeld = () =>
            {
                if (!SendReceiveWriteLock.IsArmed)
                    SendReceiveWriteLock.SetSyncing([_projectId]);
                return 1;
            };
            string textBefore = _scrText.GetText(1);

            var elapsed = Stopwatch.StartNew();
            Exception? thrown = await CatchAsync(() => ChangeGenesisAsync(operation));

            Assert.That(thrown?.Message, Does.EndWith(SendReceiveWriteLock.EditBlockedSentinel));
            Assert.That(elapsed.Elapsed, Is.LessThan(_service.SaveVersionTimeLimit / 2));
            Assert.That(_savedVersions, Is.Empty);
            AssertGenesisUnchanged(textBefore);
        }

        [Test]
        public async Task ChangingBooks_SyncTakesTheProjectsWriteLock_SaysThatEditingIsPaused(
            [Values("delete", "copy", "import")] string operation
        )
        {
            WriteLockManager.MaxRetries = 1;
            WriteLock? syncsLock = null;
            await RegisterCommitChangesAsync(() =>
            {
                SendReceiveWriteLock.SetSyncing([_projectId]);
                syncsLock = WriteLockManager.Default.ObtainLock(WriteScope.EntireProject(_scrText));
                return true;
            });
            string textBefore = _scrText.GetText(1);

            Exception? thrown = await CatchAsync(() => ChangeGenesisAsync(operation));
            syncsLock!.Release();

            Assert.That(thrown?.Message, Does.EndWith(SendReceiveWriteLock.EditBlockedSentinel));
            AssertGenesisUnchanged(textBefore);
        }

        /// <summary>The save itself is refused by a sync in an application whose save asks the gate.</summary>
        [Test]
        public async Task ChangingBooks_SaveIsRefusedByASync_SaysThatEditingIsPaused()
        {
            await RegisterCommitChangesAsync(() =>
            {
                SendReceiveWriteLock.SetSyncing([_projectId]);
                SendReceiveWriteLock.EnterWrite(_projectId).Dispose();
                return true;
            });

            Exception? thrown = null;
            await CaptureErrorsAsync(
                async () => thrown = await CatchAsync(() => ChangeGenesisAsync("delete"))
            );

            Assert.That(thrown?.Message, Does.EndWith(SendReceiveWriteLock.EditBlockedSentinel));
        }

        [Test]
        public async Task ChangingBooks_SyncStartsDuringTheSave_RefusesAndChangesNothing(
            [Values("delete", "copy", "import")] string operation
        )
        {
            SendReceiveWriteLock.DrainTimeout = TimeSpan.FromMilliseconds(200);
            string textBefore = _scrText.GetText(1);
            await RegisterCommitChangesAsync(() =>
            {
                SendReceiveWriteLock.SetSyncing([_projectId]);
                return true;
            });

            Exception? thrown;
            try
            {
                thrown = await CatchAsync(() => ChangeGenesisAsync(operation));
            }
            finally
            {
                SendReceiveWriteLock.DrainTimeout = TimeSpan.FromSeconds(10);
            }

            Assert.That(thrown?.Message, Does.EndWith(SendReceiveWriteLock.EditBlockedSentinel));
            AssertGenesisUnchanged(textBefore);
        }

        [Test]
        public async Task ChangingBooks_SavedVersionCannotBeChecked_ChangesNothing()
        {
            await RegisterCommitChangesAsync(() => true);
            _hg.OnLook = () => throw new IOException("Exit code: 255");
            string textBefore = _scrText.GetText(1);

            Exception? thrown = null;
            string errors = await CaptureErrorsAsync(
                async () => thrown = await CatchAsync(() => ChangeGenesisAsync("delete"))
            );

            Assert.That(
                thrown?.Data["platformErrorCode"],
                Is.EqualTo(PlatformErrorCodes.FailedPrecondition)
            );
            Assert.That(errors, Does.Contain("Exit code: 255"));
            AssertGenesisUnchanged(textBefore);
        }

        [Test]
        public async Task ChangingBooks_SavingFails_ChangesNothingAndLogsTheReason(
            [Values("delete", "copy", "import")] string operation
        )
        {
            await RegisterCommitChangesAsync(() => throw new IOException("repository is broken"));
            string textBefore = _scrText.GetText(1);
            int eventsBefore = Client.SentEventCount;

            Exception? thrown = null;
            string errors = await CaptureErrorsAsync(
                async () => thrown = await CatchAsync(() => ChangeGenesisAsync(operation))
            );

            Assert.That(
                thrown?.Data["platformErrorCode"],
                Is.EqualTo(PlatformErrorCodes.FailedPrecondition)
            );
            Assert.That(thrown?.Message, Is.EqualTo(NotSavedMessage));
            Assert.That(errors, Does.Contain("repository is broken").And.Contain(_projectId));
            Assert.That(_scrText.BooksPresentSet.SelectedBookNumbers, Is.EqualTo(new[] { 1 }));
            Assert.That(_scrText.GetText(1), Is.EqualTo(textBefore));
            Assert.That(Client.SentEventCount, Is.EqualTo(eventsBefore), "no update was announced");
        }

        /// <summary>
        /// A window that gave up on a request would report a failure although the books change a moment
        /// later. These requests therefore declare no time limit; the service bounds the save.
        /// </summary>
        [TestCase(nameof(ManageBooksService.DeleteBooksAsync))]
        [TestCase(nameof(ManageBooksService.CopyBooksAsync))]
        [TestCase(nameof(ManageBooksService.ImportBooksAsync))]
        public void ChangingBooksRequests_DeclareNoTimeLimit(string methodName)
        {
            var attribute = typeof(ManageBooksService)
                .GetMethod(methodName)!
                .GetCustomAttribute<NetworkTimeoutAttribute>();

            Assert.That(attribute, Is.Not.Null, methodName);
            Assert.That(attribute!.TimeoutMilliseconds, Is.Zero, methodName);
        }

        /// <summary>
        /// The latest version already has the text, for example because a save that outlasted the limit
        /// of an earlier try has ended meanwhile.
        /// </summary>
        [Test]
        public async Task ChangingBooks_AnEarlierTrysSaveHasEnded_ChangesBooksWithoutAnotherSave(
            [Values("delete", "copy", "import")] string operation
        )
        {
            _service.SaveVersionTimeLimit = TimeSpan.FromMilliseconds(200);
            using var saveMayEnd = new ManualResetEventSlim();
            bool hasSaveEnded = false;
            _hg.IsGenesisSaved = () => hasSaveEnded;
            await RegisterCommitChangesAsync(() =>
            {
                saveMayEnd.Wait(5000);
                return hasSaveEnded = true;
            });

            Exception? firstTry = null;
            await CaptureErrorsAsync(
                async () => firstTry = await CatchAsync(() => ChangeGenesisAsync(operation))
            );
            saveMayEnd.Set();
            Assert.That(() => hasSaveEnded, Is.True.After(5000, 20));
            await ChangeGenesisAsync(operation);

            Assert.That(firstTry?.Message, Is.EqualTo(NotSavedMessage));
            Assert.That(_savedVersions, Has.Count.EqualTo(1));
            AssertGenesisChanged(operation);
        }

        /// <summary>
        /// ParatextData never saves some files, such as one with a <c>:</c> in its name on macOS. They
        /// are not lost when a book changes, so they must not stop it.
        /// </summary>
        [Test]
        public async Task ChangingBooks_OnlyOtherFilesAreUnsaved_ChangesBooks(
            [Values("delete", "copy", "import")] string operation
        )
        {
            _hg.OtherStatuses["shared/odd:name"] = Hg.FileStatus.Untracked;
            _hg.OtherStatuses["Notes_Someone.xml"] = Hg.FileStatus.Modified;
            await RegisterCommitChangesAsync(() => true);

            await ChangeGenesisAsync(operation);

            AssertGenesisChanged(operation);
        }

        [Test]
        public async Task ChangingBooks_VersionHistoryDoesNotKnowTheBooksFile_ChangesNothing(
            [Values("delete", "copy", "import")] string operation
        )
        {
            _hg.KnowsGenesis = false;
            await RegisterCommitChangesAsync(() => true);
            string textBefore = _scrText.GetText(1);

            Exception? thrown = await CatchAsync(() => ChangeGenesisAsync(operation));

            Assert.That(thrown?.Message, Is.EqualTo(NotSavedMessage));
            AssertGenesisUnchanged(textBefore);
        }

        /// <summary>
        /// ParatextData never puts a file in a version if its name has a letter outside ASCII. Trying
        /// again would not help, so the message says what is wrong.
        /// </summary>
        [Test]
        public async Task ChangingBooks_FileNameIsNotAscii_ChangesNothingAndNamesTheFile(
            [Values("delete", "copy", "import")] string operation
        )
        {
            _scrText.Settings.FileNamePostPart = "José.SFM";
            _scrText.PutText(1, 0, false, OldText, null);
            string file = _scrText.Settings.BookFileName(1);
            await RegisterCommitChangesAsync(() => true);
            string textBefore = _scrText.GetText(1);

            Exception? thrown = null;
            await CaptureErrorsAsync(
                async () => thrown = await CatchAsync(() => ChangeGenesisAsync(operation))
            );

            Assert.That(file, Does.Contain("José"));
            Assert.That(
                thrown?.Message,
                Does.StartWith("No book was changed").And.EndWith($"letters: {file}")
            );
            AssertGenesisUnchanged(textBefore);
        }

        [Test]
        public async Task ChangingBooks_SaveIsRefusedAndTextIsUnsaved_ChangesNothing()
        {
            await RegisterCommitChangesAsync(() => false);
            _hg.IsGenesisSaved = () => false;
            string textBefore = _scrText.GetText(1);

            Exception? thrown = null;
            await CaptureErrorsAsync(
                async () => thrown = await CatchAsync(() => ChangeGenesisAsync("delete"))
            );

            Assert.That(thrown, Is.Not.Null);
            AssertGenesisUnchanged(textBefore);
        }

        [Test]
        public async Task ChangingBooks_NoVersionHistoryInThisApplication_ChangesBooksWithoutAnError()
        {
            await RegisterCommitChangesAsync(
                () => throw new PlatformUnimplementedException("not in this application")
            );

            string errors = await CaptureErrorsAsync(() => ChangeGenesisAsync("delete"));

            AssertGenesisChanged("delete");
            Assert.That(errors, Is.Empty);
        }

        [Test]
        public async Task ChangingBooks_RequestIsRefused_SavesNoVersion()
        {
            await RegisterCommitChangesAsync(() => true);

            Assert.That(
                async () => await _service.DeleteBooksAsync(new(_projectId, [2])),
                Throws.Exception,
                "a book the project does not have"
            );
            Assert.That(
                async () => await _service.CopyBooksAsync(new("unknown", _projectId, [1])),
                Throws.Exception,
                "an unknown source project"
            );
            ImportFileEntry genesis = new("gen.sfm", NewText, Included: true);
            Assert.That(
                async () =>
                    await _service.ImportBooksAsync(
                        new(_projectId, [genesis, genesis with { FileName = "gen2.sfm" }], true)
                    ),
                Throws.Exception,
                "two files for one book"
            );

            Assert.That(_savedVersions, Is.Empty);
        }

        /// <summary>
        /// Saving a version as an Observer makes ParatextData discard the project's unsaved changes,
        /// so no version is saved and an Observer who passes the administrator check is refused when
        /// the books have unsaved text.
        /// </summary>
        [Test]
        public async Task ChangingBooks_ObserverAndTextIsUnsaved_SavesNoVersionAndChangesNothing(
            [Values("delete", "copy", "import")] string operation,
            [Values] bool passesAdministratorCheck
        )
        {
            await RegisterCommitChangesAsync(() => true);
            using ObserverScrText observerScrText = AddObserverProject(
                passesAdministratorCheck,
                isGenesisSaved: false
            );
            string textBefore = observerScrText.GetText(1);

            Exception? thrown = null;
            string errors = await CaptureErrorsAsync(
                async () => thrown = await CatchAsync(() => ChangeGenesisAsync(operation))
            );

            Assert.That(_savedVersions, Is.Empty);
            if (passesAdministratorCheck)
            {
                Assert.That(thrown?.Message, Is.EqualTo(RoleMessage));
                Assert.That(
                    thrown?.Data["platformErrorCode"],
                    Is.EqualTo(PlatformErrorCodes.FailedPrecondition)
                );
                Assert.That(errors, Does.Contain("no editing role").And.Contain(_projectId));
            }
            else
            {
                Assert.That(
                    thrown?.Data["platformErrorCode"],
                    Is.EqualTo(PlatformErrorCodes.PermissionDenied)
                );
            }
            Assert.That(observerScrText.BooksPresentSet.IsSelected(1), Is.True);
            Assert.That(observerScrText.GetText(1), Is.EqualTo(textBefore));
        }

        /// <summary>
        /// An Observer who passes the administrator check needs no save when the latest version
        /// already has the books' text, so the request goes ahead as before this check existed. (Copy
        /// and import then meet ParatextData's own refusal of an Observer's edit of a book it has, so
        /// only delete changes Genesis here.)
        /// </summary>
        [Test]
        public async Task ChangingBooks_ObserverAndLatestVersionHasTheText_ChangesBooksWithoutAVersion(
            [Values("delete", "copy", "import")] string operation
        )
        {
            await RegisterCommitChangesAsync(() => true);
            using ObserverScrText observerScrText = AddObserverProject(
                passesAdministratorCheck: true,
                isGenesisSaved: true
            );

            string textBefore = observerScrText.GetText(1);

            object result = await ChangeGenesisAsync(operation);

            Assert.That(_savedVersions, Is.Empty);
            if (operation == "delete")
            {
                AssertGenesisChanged(operation, observerScrText);
                return;
            }
            Assert.That(result, Has.Property("Success").False, "ParatextData refused the edit");
            Assert.That(observerScrText.BooksPresentSet.IsSelected(1), Is.True);
            Assert.That(observerScrText.GetText(1), Is.EqualTo(textBefore));
        }

        /// <summary>
        /// Only a save tells whether this application has a version history, and asking for one as an
        /// Observer discards the unsaved text. So unsaved text stops an Observer even where there is
        /// no version history.
        /// </summary>
        [Test]
        public async Task ChangingBooks_ObserverAndNoVersionHistoryAndTextIsUnsaved_NeverAsksForASave(
            [Values("delete", "copy", "import")] string operation
        )
        {
            await RegisterCommitChangesAsync(
                () => throw new PlatformUnimplementedException("not in this application")
            );
            using ObserverScrText observerScrText = AddObserverProject(
                passesAdministratorCheck: true,
                isGenesisSaved: false
            );
            string textBefore = observerScrText.GetText(1);

            Exception? thrown = null;
            await CaptureErrorsAsync(
                async () => thrown = await CatchAsync(() => ChangeGenesisAsync(operation))
            );

            Assert.That(_savedVersions, Is.Empty, "commitChanges was never called");
            Assert.That(thrown?.Message, Is.EqualTo(RoleMessage));
            Assert.That(observerScrText.GetText(1), Is.EqualTo(textBefore));
        }

        /// <summary>
        /// A sync can reload the project as a new object in which the user is an Observer. The role is
        /// read from the project as it is when the books are looked at, not as it was when the request
        /// came in.
        /// </summary>
        [Test]
        public async Task ChangingBooks_ProjectReloadsWithTheUserAsObserver_SavesNoVersionAndChangesNothing(
            [Values("delete", "copy", "import")] string operation
        )
        {
            await RegisterCommitChangesAsync(() => true);
            ProjectDetails details = CreateProjectDetails(_scrText);
            using var reloaded = new ObserverScrText(details, isAdministrator: true);
            Assert.That(reloaded.Settings.BookFileName(1, true), Is.EqualTo(_hg.GenesisFile));
            bool isReloaded = false;
            string? textBefore = null;
            _hg.LocksHeld = () =>
            {
                if (!isReloaded)
                {
                    isReloaded = true;
                    ScrTextCollection.Remove(_scrText, false);
                    ParatextProjects.FakeAddProject(details, reloaded);
                    reloaded.PutText(1, 0, false, OldText, null);
                    textBefore = reloaded.GetText(1);
                }
                return 0;
            };

            Exception? thrown = null;
            await CaptureErrorsAsync(
                async () => thrown = await CatchAsync(() => ChangeGenesisAsync(operation))
            );

            Assert.That(isReloaded, Is.True);
            Assert.That(_savedVersions, Is.Empty, "commitChanges was never called");
            Assert.That(thrown?.Message, Is.EqualTo(RoleMessage));
            Assert.That(reloaded.BooksPresentSet.IsSelected(1), Is.True);
            Assert.That(reloaded.GetText(1), Is.EqualTo(textBefore));
        }

        [Test]
        public async Task CreatingBooks_SavesNoVersion()
        {
            await RegisterCommitChangesAsync(() => true);

            await _service.CreateBooksAsync(new(_projectId, [2], CreationMethod.Empty, null));

            Assert.That(_scrText.BooksPresentSet.IsSelected(2), Is.True);
            Assert.That(_savedVersions, Is.Empty);
        }

        /// <summary>
        /// Makes the changing project one whose user is an Observer, with Genesis holding
        /// <see cref="OldText"/>, saved in the latest version or not.
        /// </summary>
        private ObserverScrText AddObserverProject(
            bool passesAdministratorCheck,
            bool isGenesisSaved
        )
        {
            // ParatextData lets only an administrator Observer write the book
            var observerScrText = new ObserverScrText(isAdministrator: true);
            observerScrText.PutText(1, 0, false, OldText, null);
            observerScrText.IsAdministrator = passesAdministratorCheck;
            _projectId = AddProject(observerScrText);
            // The fake Mercurial answers for this project's Genesis file too: both are named the same
            Assert.That(
                observerScrText.Settings.BookFileName(1, true),
                Is.EqualTo(_hg.GenesisFile)
            );
            _hg.IsGenesisSaved = () => isGenesisSaved;
            return observerScrText;
        }

        private string AddProject(ScrText scrText)
        {
            ProjectDetails details = CreateProjectDetails(scrText);
            ParatextProjects.FakeAddProject(details, scrText);
            return details.Metadata.Id;
        }

        /// <summary>
        /// Registers a handler for the version history command that records each call before
        /// <paramref name="getResult"/> decides its outcome.
        /// </summary>
        private Task RegisterCommitChangesAsync(Func<bool> getResult) =>
            Client.RegisterRequestHandlerAsync(
                CommitChangesRequest,
                (string projectId, string comment, bool forceCommit) =>
                {
                    _savedVersions.Add((projectId, comment, forceCommit, _scrText.GetText(1)));
                    return getResult();
                }
            );

        /// <summary>Changes Genesis by the given operation and returns the service's result.</summary>
        private async Task<object> ChangeGenesisAsync(string operation) =>
            operation switch
            {
                "delete" => await _service.DeleteBooksAsync(new(_projectId, [1])),
                "copy" => await _service.CopyBooksAsync(new(_sourceProjectId, _projectId, [1])),
                "import" => await _service.ImportBooksAsync(
                    new(_projectId, [new("gen.sfm", NewText, Included: true)], true)
                ),
                "copy only new chapters" => await _service.CopyBooksAsync(
                    new(_sourceProjectId, _projectId, [1], ReplaceEntireBook: false)
                ),
                "import only new chapters" => await _service.ImportBooksAsync(
                    new(
                        _projectId,
                        [new("gen.sfm", NewText + NewChapterTwo, Included: true)],
                        false
                    )
                ),
                _ => throw new ArgumentOutOfRangeException(nameof(operation)),
            };

        private void AssertGenesisChanged(string operation, ScrText? scrText = null)
        {
            scrText ??= _scrText;
            if (operation == "delete")
                Assert.That(scrText.BooksPresentSet.IsSelected(1), Is.False);
            else if (operation.EndsWith("only new chapters", StringComparison.Ordinal))
                Assert.That(
                    scrText.GetText(1),
                    Does.Contain("\\v 1 old")
                        .And.Contain("\\v 1 added")
                        .And.Not.Contain("\\v 1 new")
                );
            else
                Assert.That(scrText.GetText(1), Does.Contain("\\v 1 new"));
        }

        private void AssertGenesisUnchanged(string textBefore)
        {
            Assert.That(_scrText.BooksPresentSet.SelectedBookNumbers, Is.EqualTo(new[] { 1 }));
            Assert.That(_scrText.GetText(1), Is.EqualTo(textBefore));
        }

        private void TypeInGenesis(string text) =>
            _scrText.PutText(1, 0, false, $"\\id GEN Old\r\n\\c 1\r\n\\p\r\n\\v 1 {text}", null);

        private static async Task<Exception?> CatchAsync(Func<Task> action)
        {
            try
            {
                await action();
                return null;
            }
            catch (Exception ex)
            {
                return ex;
            }
        }

        private static async Task<string> CaptureErrorsAsync(Func<Task> action)
        {
            TextWriter originalError = Console.Error;
            using var errors = new StringWriter();
            Console.SetError(errors);
            try
            {
                await action();
            }
            finally
            {
                Console.SetError(originalError);
            }
            return errors.ToString();
        }

        /// <summary>
        /// A Mercurial that starts no process. It says that Genesis is saved when
        /// <see cref="IsGenesisSaved"/> does, and reports as many locks as <see cref="LocksHeld"/>.
        /// </summary>
        private sealed class FakeHg(Func<bool> isGenesisSaved) : Hg
        {
            public required string GenesisFile { get; init; }
            public bool KnowsGenesis { get; set; } = true;
            public Func<bool> IsGenesisSaved { get; set; } = isGenesisSaved;
            public Dictionary<string, FileStatus> OtherStatuses { get; } = [];
            public Func<int> LocksHeld { get; set; } = () => 0;
            public string LocksError { get; set; } = "";
            public Action? OnLook { get; set; }

            public override bool IsRepository(string repository) => true;

            public override Dictionary<string, FileStatus> GetStatuses(
                string repository,
                string fromRev,
                string toRev,
                string filter = null!,
                string options = null!
            )
            {
                OnLook?.Invoke();
                Dictionary<string, FileStatus> statuses = new(OtherStatuses);
                if (KnowsGenesis)
                    statuses[GenesisFile] = IsGenesisSaved()
                        ? FileStatus.Clean
                        : FileStatus.Modified;
                return statuses;
            }
        }

        private sealed class FakeHgRunner(FakeHg hg) : HgExeRunner("", "", "")
        {
            private int _exitCode;
            private string _error = "";

            public override void Initialize() { }

            public override void RunHg(string args)
            {
                bool asksForLocks = args.Contains("debuglocks");
                _exitCode = asksForLocks ? hg.LocksHeld() : 0;
                _error = asksForLocks ? hg.LocksError : "";
            }

            public override int ExitCode => _exitCode;
            public override string StandardOutput => "";
            public override string StandardOutputNoTrim => "";
            public override string StandardError => _error;
        }

        /// <summary>
        /// A shared project whose current user is an Observer. ParatextData can still count an Observer
        /// as an administrator (a temporary administrator whose role was changed afterwards).
        /// </summary>
        private sealed class ObserverScrText : DummyScrText
        {
            private readonly ObserverPermissionManager _permissions;

            public ObserverScrText(bool isAdministrator) =>
                _permissions = new() { IsAdministrator = isAdministrator };

            public ObserverScrText(ProjectDetails details, bool isAdministrator)
                : base(details) => _permissions = new() { IsAdministrator = isAdministrator };

            public bool IsAdministrator
            {
                get => _permissions.IsAdministrator;
                set => _permissions.IsAdministrator = value;
            }

            public override PermissionManager Permissions => _permissions;

            private sealed class ObserverPermissionManager : PermissionManager
            {
                public bool IsAdministrator { get; set; }

                protected override InternalProjectUserAccessData Data { get; set; } = new();

                public override bool AmAdministrator => IsAdministrator;

                public override bool HaveRoleNotObserver => false;
            }
        }
    }

    /// <summary>
    /// What "saved" means when the real Mercurial answers: a book file that a commit holds is clean,
    /// and one that was edited since, or that no commit has, is not. These tests need a Mercurial. The
    /// continuous integration has none, so they are ignored there. To run them, put the folder that
    /// holds <c>hg.exe</c> on the PATH (or beside the test program, under
    /// <c>Repository/HgResources/Mercurial</c>), for example
    /// <c>PATH="$PATH:/path/to/Mercurial" dotnet test --filter SaveVersionBeforeBookChangesRealMercurialTests</c>.
    /// </summary>
    [TestFixture]
    [ExcludeFromCodeCoverage]
    [Platform(Include = "Win")]
    [NonParallelizable]
    internal class SaveVersionBeforeBookChangesRealMercurialTests
    {
        private const string BookFile = "01GENtest.SFM";
        private const string OtherBookFile = "02EXOtest.SFM";

        private string _root = null!;
        private string _repository = null!;
        private Hg? _previousHg;

        [SetUp]
        public void SetUp()
        {
            _root = Path.Combine(
                Path.GetTempPath(),
                $"{FixtureSetup.TEST_FOLDER_PREFIX}-{FixtureSetup.RunId}-{Guid.NewGuid():N}"
            );
            _repository = Path.Combine(_root, "Project");
            Directory.CreateDirectory(_repository);
            _previousHg = Hg.Default;
            UseMercurialOrIgnore();
            ParatextGlobals.Initialize(_root);
            Hg.Default.Init(_repository);
        }

        [TearDown]
        public void TearDown()
        {
            Hg.Default = _previousHg;
            ParatextGlobals.Initialize(FixtureSetup.TestFolderPath);
            if (!Directory.Exists(_root))
                return;
            foreach (
                string file in Directory.EnumerateFiles(_root, "*", SearchOption.AllDirectories)
            )
                File.SetAttributes(file, FileAttributes.Normal);
            Directory.Delete(_root, recursive: true);
        }

        [Test]
        public void BookFileInTheLatestVersion_IsSaved()
        {
            WriteBook(BookFile, "one");
            Hg.Default.Add(_repository, BookFile);
            Assert.That(Hg.Default.Commit(_repository, "tester", "first"));

            Assert.That(
                SaveVersionBeforeBookChanges.HasFilesInNoVersion(_repository, [BookFile]),
                Is.False
            );
        }

        [Test]
        public void BookFileEditedSinceTheLatestVersion_IsNotSaved()
        {
            WriteBook(BookFile, "one");
            Hg.Default.Add(_repository, BookFile);
            Assert.That(Hg.Default.Commit(_repository, "tester", "first"));
            WriteBook(BookFile, "two");

            Assert.That(
                SaveVersionBeforeBookChanges.HasFilesInNoVersion(_repository, [BookFile]),
                Is.True
            );
        }

        [Test]
        public void BookFileNoVersionHas_IsNotSaved()
        {
            WriteBook(BookFile, "one");
            Hg.Default.Add(_repository, BookFile);
            Assert.That(Hg.Default.Commit(_repository, "tester", "first"));
            WriteBook(OtherBookFile, "new");

            Assert.That(
                SaveVersionBeforeBookChanges.HasFilesInNoVersion(_repository, [OtherBookFile]),
                Is.True
            );
            Assert.That(
                SaveVersionBeforeBookChanges.HasFilesInNoVersion(
                    _repository,
                    [BookFile, OtherBookFile]
                ),
                Is.True
            );
        }

        [Test]
        public void BookFileKeepsTheCaseItWasSavedWith_IsSaved()
        {
            WriteBook(BookFile, "one");
            Hg.Default.Add(_repository, BookFile);
            Assert.That(Hg.Default.Commit(_repository, "tester", "first"));

            Assert.That(
                SaveVersionBeforeBookChanges.HasFilesInNoVersion(
                    _repository,
                    [BookFile.ToLowerInvariant()]
                ),
                Is.False
            );
        }

        private void WriteBook(string file, string text) =>
            File.WriteAllText(Path.Combine(_repository, file), $"\\id GEN {text}");

        /// <summary>
        /// Uses the Mercurial beside the program or on the path, or ignores the test. Stand-ins take the
        /// place of the files that come with the Mercurial of an application built on this one.
        /// </summary>
        private void UseMercurialOrIgnore()
        {
            string? hg = new[]
            {
                Path.Combine(AppContext.BaseDirectory, "Repository", "HgResources", "Mercurial"),
            }
                .Concat(
                    (Environment.GetEnvironmentVariable("PATH") ?? "").Split(Path.PathSeparator)
                )
                .Where(folder => folder.Length > 0)
                .Select(folder => Path.Combine(folder, "hg.exe"))
                .FirstOrDefault(File.Exists);
            if (hg is null)
            {
                Assert.Ignore("There is no Mercurial beside the program or on the path");
                return;
            }

            string resources = Path.Combine(_root, "resources");
            Directory.CreateDirectory(resources);
            File.WriteAllText(Path.Combine(resources, "Mercurial.ini.pt7"), "");
            File.WriteAllText(Path.Combine(resources, "ParatextMerge.py"), "");
            File.WriteAllText(Path.Combine(resources, "changedChapter.py"), "");
            File.WriteAllText(
                Path.Combine(resources, "revisionStyle.sty"),
                "changeset = \"<HgRevision><Id>{node}</Id></HgRevision>\\n\"\n"
            );
            Hg.Default = new Hg(hg, Path.Combine(resources, "ParatextMerge.py"), resources);
        }
    }
}
