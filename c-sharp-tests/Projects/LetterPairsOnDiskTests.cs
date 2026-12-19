using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using System.Xml.Linq;
using Paranext.DataProvider.Checks;
using Paranext.DataProvider.JsonUtils;
using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Services;
using Paratext.Checks;
using Paratext.Data;
using Paratext.Data.Checking;
using SIL.Scripture;

namespace TestParanextDataProvider.Projects;

/// <summary>
/// What a save of <c>platformScripture.letterPairs</c> leaves in the project, on an on-disk copy of
/// the bundled sample project, whose alphabet is a/A to z/Z and ’/'
/// </summary>
[ExcludeFromCodeCoverage]
[TestFixture]
internal class LetterPairsOnDiskTests
{
    private const string LanguageFileName = "en.ldml";
    private const string InventoryPrefix = "object:platformScripture.inventoryDataProvider-data";
    private const int Ruth = 8;

    private static readonly string s_charactersId = CheckType.Character.InternalValue;

    private SampleProjectInTempDir? _sample;
    private DummyParatextProjectDataProvider _provider = null!;

    [SetUp]
    public async Task SetUpAsync()
    {
        _sample = SampleProjectInTempDir.Install();
        // SetProjectSetting asks ProjectSettingsService.isValid before writing; this one approves
        await _sample.Client.RegisterRequestHandlerAsync(
            "object:ProjectSettingsService.isValid",
            new Func<string, object?, object?, object?, bool>(
                (key, newValue, currentValue, allChanges) => true
            ),
            null
        );
        _provider = new DummyParatextProjectDataProvider(
            "letterPairsSampleProject",
            _sample.Client,
            _sample.LocalProjects.GetAllProjectDetails().Single(),
            _sample.LocalProjects
        );
        await new InventoryDataProvider(
            _sample.Client,
            _sample.LocalProjects
        ).RegisterDataProviderAsync();
    }

    [TearDown]
    public void TearDown()
    {
        _sample?.Dispose();
        _sample = null;
    }

    private object? ReadLetterPairs() =>
        _provider.GetProjectSetting(ProjectSettingsNames.PB_LETTER_PAIRS);

    private void SaveLetterPairs(string json) =>
        _provider.SetProjectSetting(
            ProjectSettingsNames.PB_LETTER_PAIRS,
            JsonDocument.Parse(json).RootElement
        );

    private XElement ReadLanguageFile() =>
        XElement.Load(Path.Join(_sample!.ProjectFolder, LanguageFileName));

    /// <summary>The sample's alphabet with b/B taken out and ch/Ch and ŋ added</summary>
    private static string ChangedAlphabet()
    {
        var letters = "acdefghijklmnopqrstuvwxyz"
            .Select(letter => $"""["{letter}","{char.ToUpperInvariant(letter)}"]""")
            .Concat(["""["’","'"]""", """["ch","Ch"]""", """["ŋ"]"""]);
        return $"[{string.Join(",", letters)}]";
    }

    [Test]
    public void SetProjectSetting_LetterPairs_LanguageFileHoldsThemAndTheRestAsBefore()
    {
        XElement before = ReadLanguageFile();
        string alphabet = ChangedAlphabet();

        SaveLetterPairs(alphabet);

        // Read back from the file, not from the language in memory
        SampleProjectInTempDir.Project.Language.Reload(SampleProjectInTempDir.Project);
        Assert.That(
            ReadLetterPairs(),
            Is.EqualTo(JsonSerializer.Deserialize<List<string[]>>(alphabet))
        );
        XElement after = ReadLanguageFile();
        before.Element("collations")!.Remove();
        after.Element("collations")!.Remove();
        Assert.That(after.ToString(), Is.EqualTo(before.ToString()));
    }

    private static ScrText Project => SampleProjectInTempDir.Project;

    private string SampleAlphabet() =>
        JsonSerializer.Serialize(
            ReadLetterPairs(),
            SerializationOptions.CreateSerializationOptions()
        );

    /// <summary>
    /// The item's status in the Characters inventory: true approved, false denied, null unknown.
    /// Fails if nothing answered, as the test client answers a request with no handler with null.
    /// </summary>
    private async Task<bool?> GetCharacterStatusAsync(
        string key,
        InventoryTextType textType = InventoryTextType.AllText
    )
    {
        var items = await _sample!.Client.SendRequestAsync<List<InventoryItemStatus>>(
            $"{InventoryPrefix}.getInventoryItemStatus",
            [
                new InventoryItemStatusSelector
                {
                    ProjectId = _sample.ProjectId,
                    InventoryId = s_charactersId,
                    Key = key,
                    TextType = textType,
                },
            ]
        );
        Assert.That(items, Is.Not.Null, $"status of {key}");
        return items!.Count == 0 ? null : items[0].IsValid;
    }

    /// <summary>The characters the Characters check reports in Ruth</summary>
    private List<string> RunCharactersCheckOnRuth(CheckCache cache)
    {
        var range = new InputRange(
            _sample!.ProjectId,
            new VerseRef(Ruth, 1, 1),
            new VerseRef(
                Ruth,
                InputRange.MAX_CHAPTER_OR_VERSE_NUM,
                InputRange.MAX_CHAPTER_OR_VERSE_NUM
            )
        );
        var failures = cache.RunChecksForProject(
            range,
            [s_charactersId],
            ErrorMessageDenials.Get(Project)
        );
        Assert.That(failures, Is.Empty);
        var reported = new List<string>();
        cache
            .GetCheck(s_charactersId, _sample.ProjectId)
            .AccessResults(
                Ruth,
                recorder => reported.AddRange(recorder.CheckRunResults.Select(r => r.ItemText))
            );
        return reported.Distinct().ToList();
    }

    private static string[] Items(string settingName) =>
        Project.Settings.GetSetting(settingName).Split(' ');

    [Test]
    public async Task SetProjectSetting_LetterTakenOut_IsUndecidedAndTheCheckReportsIt()
    {
        // The first use of the Characters inventory writes every letter into its approved lists
        Assert.That(await GetCharacterStatusAsync("b"), Is.True);
        Assert.That(await GetCharacterStatusAsync("B"), Is.True);
        Assert.That(Items("ValidCharacters"), Does.Contain("b").And.Contain("B"));
        Assert.That(Items("ValidCharacters_NonText"), Does.Contain("b").And.Contain("B"));
        string invalidBefore = Project.Settings.GetSetting("InvalidCharacters");
        var cache = new CheckCache([s_charactersId], _sample!.Client);
        Assert.That(RunCharactersCheckOnRuth(cache), Does.Not.Contain("b").And.Not.Contain("B"));
        string sampleAlphabet = SampleAlphabet();

        SaveLetterPairs(ChangedAlphabet());

        Assert.Multiple(async () =>
        {
            Assert.That(await GetCharacterStatusAsync("b"), Is.Null);
            Assert.That(await GetCharacterStatusAsync("B"), Is.Null);
            Assert.That(
                await GetCharacterStatusAsync("b", InventoryTextType.NonVerseText),
                Is.Null
            );
            Assert.That(Items("ValidCharacters"), Does.Not.Contain("b").And.Not.Contain("B"));
            Assert.That(
                Items("ValidCharacters_NonText"),
                Does.Not.Contain("b").And.Not.Contain("B")
            );
            Assert.That(Items("ValidCharacters"), Does.Contain("a").And.Contain("Z"));
            Assert.That(
                Project.Settings.GetSetting("InvalidCharacters"),
                Is.EqualTo(invalidBefore)
            );
            Assert.That(RunCharactersCheckOnRuth(cache), Does.Contain("b").And.Contain("B"));
        });

        // Writing back the earlier alphabet approves the letters again, through Language settings
        SaveLetterPairs(sampleAlphabet);

        Assert.That(await GetCharacterStatusAsync("b"), Is.True);
        Assert.That(await GetCharacterStatusAsync("B"), Is.True);
        Assert.That(RunCharactersCheckOnRuth(cache), Does.Not.Contain("b").And.Not.Contain("B"));
    }
}
