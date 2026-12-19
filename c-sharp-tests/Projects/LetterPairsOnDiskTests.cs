using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using System.Xml.Linq;
using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Services;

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
}
