using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using Paranext.DataProvider.JsonUtils;
using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Projects.SendReceive;
using Paranext.DataProvider.Services;
using Paratext.Data.Users;

namespace TestParanextDataProvider.Projects;

/// <summary>
/// <c>platformScripture.letterPairs</c>: the letters of the project's language, read from the
/// character lines of its language settings the way Paratext pairs them.
/// </summary>
[ExcludeFromCodeCoverage]
[TestFixture]
internal class LetterPairsSettingTests : PapiTestBase
{
    private DummyScrText _scrText = null!;
    private DummyParatextProjectDataProvider _provider = null!;
    private string _projectId = null!;

    [SetUp]
    public override async Task TestSetupAsync()
    {
        await base.TestSetupAsync();

        // SetProjectSetting asks ProjectSettingsService.isValid before writing; this one approves
        await Client.RegisterRequestHandlerAsync(
            "object:ProjectSettingsService.isValid",
            new Func<string, object?, object?, object?, bool>(
                (key, newValue, currentValue, allChanges) => true
            ),
            null
        );

        _scrText = CreateDummyProject();
        ProjectDetails projectDetails = CreateProjectDetails(_scrText);
        _projectId = projectDetails.Metadata.Id;
        ParatextProjects.FakeAddProject(projectDetails, _scrText);
        _provider = new DummyParatextProjectDataProvider(
            "letterPairsTestProject",
            Client,
            projectDetails,
            ParatextProjects
        );
    }

    [TearDown]
    public void TearDown()
    {
        SendReceiveWriteLock.ResetForTests();
        _scrText?.Dispose();
    }

    private object? GetLetterPairs() =>
        _provider.GetProjectSetting(ProjectSettingsNames.PB_LETTER_PAIRS);

    /// <summary>The setting as the TypeScript side receives it</summary>
    private string GetLetterPairsJson() =>
        JsonSerializer.Serialize(
            GetLetterPairs(),
            SerializationOptions.CreateSerializationOptions()
        );

    [Test]
    public void GetProjectSetting_NoCharacterLines_ReturnsNoLetters()
    {
        Assert.That(GetLetterPairs(), Is.Empty);
    }

    [Test]
    public void GetProjectSetting_CharacterLines_ReturnsEachEntryAsWritten()
    {
        // ʔ is a letter Unicode leaves uncased, so it has no Unicode capital; the line pairs it
        // with Ɂ, whose Unicode small letter is ɂ
        _scrText.Language.CharacterStr = "a/A\nʔ/Ɂ\nch/Ch\nŋ\nb/B e/E\nx/X/y";

        Assert.That(
            GetLetterPairsJson(),
            Is.EqualTo(
                """[["a","A"],["ʔ","Ɂ"],["ch","Ch"],["ŋ"],["b","B"],["e","E"],["x","X","y"]]"""
            )
        );
    }

    [Test]
    public void GetProjectSetting_SortOrderWrittenAsIcuRules_ReturnsNoLetters()
    {
        _scrText.Language.CharacterStr = "&a < b < ch";
        Assert.That(_scrText.Language.CharactersDefinedByIcuRules, Is.True);

        Assert.That(GetLetterPairs(), Is.Empty);
    }

    /// <summary>Saves the setting as the TypeScript side sends it</summary>
    private bool SaveLetterPairs(string json) =>
        _provider.SetProjectSetting(
            ProjectSettingsNames.PB_LETTER_PAIRS,
            JsonDocument.Parse(json).RootElement
        );

    [Test]
    public void SetProjectSetting_LetterPairs_ReadsBackTheSameEntriesInOrder()
    {
        _scrText.Language.CharacterStr = "a/A";
        const string alphabet = """[["ch","Ch"],["b","B"],["ŋ"],["a","A"],["ʔ","Ɂ"]]""";

        Assert.That(SaveLetterPairs(alphabet), Is.True);

        Assert.That(GetLetterPairsJson(), Is.EqualTo(alphabet));
        Assert.That(_scrText.Language.CharactersDefinedByIcuRules, Is.False);
    }

    /// <summary>
    /// Entries on one line sort as one letter in the language's simple sort rules, so letters
    /// that shared a line still share it, and a new letter gets a line of its own
    /// </summary>
    [Test]
    public void SetProjectSetting_LetterPairs_KeepsEntriesThatSharedALineOnIt()
    {
        _scrText.Language.CharacterStr = "a/A á/Á à/À\nb/B";

        SaveLetterPairs("""[["a","A"],["à","À"],["b","B"],["c","C"]]""");

        Assert.That(
            _scrText.Language.CharacterLines,
            Is.EqualTo(new[] { "a/A à/À", "b/B", "c/C" })
        );
    }

    [Test]
    public void SetProjectSetting_SortOrderWrittenAsIcuRules_IsRefusedAndChangesNothing()
    {
        _scrText.Language.CharacterStr = "&a < b < ch";

        var ex = Assert.Throws<InvalidOperationException>(() => SaveLetterPairs("""[["a","A"]]"""));

        Assert.That(ex!.Message, Does.Contain("ICU"));
        Assert.That(_scrText.Language.CharacterStr, Is.EqualTo("&a < b < ch"));
    }

    /// <summary>
    /// The library stores character lines that read as ICU sort rules as ICU rules, and an empty
    /// alphabet reads that way, so saving it would leave a language whose letters can't be changed
    /// </summary>
    [Test]
    public void SetProjectSetting_NoLetters_IsRefusedAndChangesNothing()
    {
        _scrText.Language.CharacterStr = "a/A\nb/B";

        var ex = Assert.Throws<InvalidOperationException>(() => SaveLetterPairs("[]"));

        Assert.That(ex!.Message, Does.Contain("ICU"));
        Assert.That(_scrText.Language.CharacterLines, Is.EqualTo(new[] { "a/A", "b/B" }));
        Assert.That(_scrText.Language.CharactersDefinedByIcuRules, Is.False);
    }

    private string Stored(string settingName) => _scrText.Settings.GetSetting(settingName);

    [Test]
    public void SetProjectSetting_LetterTakenOut_IsUnapprovedAndNothingElseChanges()
    {
        _scrText.Language.CharacterStr = "a/A b/B\nch/Ch";
        _scrText.Settings.SetSetting("ValidCharacters", "a A b B ch Ch x");
        _scrText.Settings.SetSetting("ValidCharacters_NonText", "b B y");
        _scrText.Settings.SetSetting("InvalidCharacters", "q B");

        SaveLetterPairs("""[["a","A"],["ch"]]""");

        Assert.That(Stored("ValidCharacters"), Is.EqualTo("a A ch x"));
        Assert.That(Stored("ValidCharacters_NonText"), Is.EqualTo("y"));
        Assert.That(Stored("InvalidCharacters"), Is.EqualTo("q B"));
    }

    [Test]
    public void SetProjectSetting_LetterAdded_ChangesNoList()
    {
        _scrText.Language.CharacterStr = "a/A";
        _scrText.Settings.SetSetting("ValidCharacters", "a A x");
        _scrText.Settings.SetSetting("InvalidCharacters", "q B");

        SaveLetterPairs("""[["a","A"],["b","B"]]""");

        Assert.That(Stored("ValidCharacters"), Is.EqualTo("a A x"));
        Assert.That(Stored("InvalidCharacters"), Is.EqualTo("q B"));
        Assert.That(
            _scrText.Settings.ParametersDictionary.ContainsKey("ValidCharacters_NonText"),
            Is.False
        );
    }

    // A shared project where the current user is not an administrator
    private sealed class NonAdministratorScrText : DummyScrText
    {
        private readonly NonAdministratorPermissionManager _permissions = new();
        public override PermissionManager Permissions => _permissions;

        private sealed class NonAdministratorPermissionManager : PermissionManager
        {
            protected override InternalProjectUserAccessData Data { get; set; } = new();
            public override bool AmAdministrator => false;
        }
    }

    /// <summary>Only administrators change the alphabet, as in Paratext 9</summary>
    [Test]
    public void SetProjectSetting_NotAnAdministrator_IsRefusedAndChangesNothing()
    {
        using var scrText = new NonAdministratorScrText();
        scrText.Language.CharacterStr = "a/A\nb/B";
        scrText.Settings.SetSetting("ValidCharacters", "a A b B");
        ProjectDetails details = CreateProjectDetails(scrText);
        ParatextProjects.FakeAddProject(details, scrText);
        var provider = new DummyParatextProjectDataProvider(
            "letterPairsNonAdministrator",
            Client,
            details,
            ParatextProjects
        );

        Assert.Throws<UnauthorizedAccessException>(
            () =>
                provider.SetProjectSetting(
                    ProjectSettingsNames.PB_LETTER_PAIRS,
                    JsonDocument.Parse("""[["a","A"]]""").RootElement
                )
        );

        Assert.That(scrText.Language.CharacterLines, Is.EqualTo(new[] { "a/A", "b/B" }));
        Assert.That(scrText.Settings.GetSetting("ValidCharacters"), Is.EqualTo("a A b B"));
    }

    [Test]
    public void SetProjectSetting_ProjectSyncing_IsRefusedAndChangesNothing()
    {
        _scrText.Language.CharacterStr = "a/A\nb/B";
        _scrText.Settings.SetSetting("ValidCharacters", "a A b B");
        SendReceiveWriteLock.SetSyncing([_projectId]);

        var ex = Assert.Throws<InvalidOperationException>(() => SaveLetterPairs("""[["a","A"]]"""));

        Assert.That(ex!.Message, Does.EndWith(SendReceiveWriteLock.EditBlockedSentinel));
        Assert.That(_scrText.Language.CharacterLines, Is.EqualTo(new[] { "a/A", "b/B" }));
        Assert.That(Stored("ValidCharacters"), Is.EqualTo("a A b B"));
    }

    /// <summary>
    /// Entries are separated by spaces and line breaks and split on "/", so a letter holding one
    /// would save as different entries from those sent
    /// </summary>
    [TestCase("""[["a b"]]""")]
    [TestCase("""[["a\nb"]]""")]
    [TestCase("""[["a/b"]]""")]
    [TestCase("""[["a",""]]""")]
    [TestCase("""[[]]""")]
    [TestCase("""[null]""")]
    [TestCase("""null""")]
    public void SetProjectSetting_EntryThatCannotBeStoredAsSent_IsRefusedAndChangesNothing(
        string json
    )
    {
        _scrText.Language.CharacterStr = "a/A\nb/B";

        Assert.Throws<InvalidDataException>(() => SaveLetterPairs(json));

        Assert.That(_scrText.Language.CharacterLines, Is.EqualTo(new[] { "a/A", "b/B" }));
    }

    private const string LanguageChangedEvent = "platformScripture.onDidChangeProjectLanguage";

    /// <summary>The payloads of the language-changed notices sent so far, as JSON</summary>
    private List<string> SentLanguageChangedNotices()
    {
        var notices = new List<string>();
        while (Client.SentEventCount > 0)
        {
            var (eventType, eventParameters) = Client.NextSentEvent;
            if (eventType == LanguageChangedEvent)
                notices.Add(
                    JsonSerializer.Serialize(
                        eventParameters,
                        SerializationOptions.CreateSerializationOptions()
                    )
                );
        }
        return notices;
    }

    [Test]
    public void SetProjectSetting_LetterPairs_SendsOneLanguageChangedNotice()
    {
        _scrText.Language.CharacterStr = "a/A";
        SentLanguageChangedNotices();

        SaveLetterPairs("""[["a","A"],["b","B"]]""");

        Assert.That(
            SentLanguageChangedNotices(),
            Is.EqualTo(new[] { $$"""{"projectId":"{{_projectId}}"}""" })
        );
    }

    [Test]
    public void SetProjectSetting_Refused_SendsNoLanguageChangedNotice()
    {
        _scrText.Language.CharacterStr = "&a < b < ch";
        SentLanguageChangedNotices();

        Assert.Throws<InvalidOperationException>(() => SaveLetterPairs("""[["a","A"]]"""));

        Assert.That(SentLanguageChangedNotices(), Is.Empty);
    }

    private string StoredFile(string relFilePath)
    {
        using TextReader reader = _scrText.FileManager.OpenFileForRead(relFilePath);
        return reader.ReadToEnd();
    }

    private void SetUpALetterToTakeOut()
    {
        _scrText.Language.CharacterStr = "a/A\nb/B";
        _scrText.Settings.SetSetting("ValidCharacters", "a A b B x");
        _scrText.Settings.SetSetting("ValidCharacters_NonText", "b B y");
        _scrText.Save();
        SentLanguageChangedNotices();
    }

    private void AssertNothingChanged(string languageFileBefore, string settingsFileBefore)
    {
        Assert.Multiple(() =>
        {
            Assert.That(_scrText.Language.CharacterLines, Is.EqualTo(new[] { "a/A", "b/B" }));
            Assert.That(GetLetterPairsJson(), Is.EqualTo("""[["a","A"],["b","B"]]"""));
            Assert.That(Stored("ValidCharacters"), Is.EqualTo("a A b B x"));
            Assert.That(Stored("ValidCharacters_NonText"), Is.EqualTo("b B y"));
            Assert.That(StoredFile(_scrText.Settings.LdmlFileName), Is.EqualTo(languageFileBefore));
            Assert.That(StoredFile("Settings.xml"), Is.EqualTo(settingsFileBefore));
            Assert.That(SentLanguageChangedNotices(), Is.Empty);
        });
    }

    /// <summary>
    /// A save whose Settings.xml write fails leaves the alphabet and the approved lists as they
    /// were, in memory and in both files
    /// </summary>
    [Test]
    public void SetProjectSetting_SettingsFileCannotBeWritten_IsRefusedAndChangesNothing()
    {
        SetUpALetterToTakeOut();
        string languageFileBefore = StoredFile(_scrText.Settings.LdmlFileName);
        string settingsFileBefore = StoredFile("Settings.xml");
        _scrText.MakeFileUnwritable("Settings.xml");

        Assert.Throws<InvalidOperationException>(() => SaveLetterPairs("""[["a","A"]]"""));

        AssertNothingChanged(languageFileBefore, settingsFileBefore);
    }

    /// <summary>
    /// A save whose language file write fails leaves the alphabet and the approved lists as they
    /// were, in memory and in both files
    /// </summary>
    [Test]
    public void SetProjectSetting_LanguageFileCannotBeWritten_IsRefusedAndChangesNothing()
    {
        SetUpALetterToTakeOut();
        string languageFileBefore = StoredFile(_scrText.Settings.LdmlFileName);
        string settingsFileBefore = StoredFile("Settings.xml");
        _scrText.MakeFileUnwritable(_scrText.Settings.LdmlFileName);

        Assert.Throws<InvalidOperationException>(() => SaveLetterPairs("""[["a","A"]]"""));

        AssertNothingChanged(languageFileBefore, settingsFileBefore);
    }

    /// <summary>
    /// An empty alphabet can't be set back in memory, since the library would read it as ICU
    /// rules, so a failed save from a language with no letters reads the language file again
    /// </summary>
    [Test]
    public void SetProjectSetting_NoLettersAndLanguageFileCannotBeWritten_LeavesNoLettersAndNoIcuRules()
    {
        Assert.That(_scrText.Language.CharacterStr, Is.Empty);
        _scrText.MakeFileUnwritable(_scrText.Settings.LdmlFileName);

        Assert.Throws<InvalidOperationException>(() => SaveLetterPairs("""[["a","A"]]"""));

        Assert.That(_scrText.Language.CharactersDefinedByIcuRules, Is.False);
        Assert.That(GetLetterPairs(), Is.Empty);
    }
}
