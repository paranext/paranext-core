using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using Paranext.DataProvider.JsonUtils;
using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Services;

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

    [SetUp]
    public override async Task TestSetupAsync()
    {
        await base.TestSetupAsync();

        _scrText = CreateDummyProject();
        ProjectDetails projectDetails = CreateProjectDetails(_scrText);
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

    [Test]
    public void SetProjectSetting_LetterPairs_IsRefused()
    {
        var ex = Assert.Throws<InvalidOperationException>(
            () =>
                _provider.SetProjectSetting(
                    ProjectSettingsNames.PB_LETTER_PAIRS,
                    new List<string[]>()
                )
        );

        Assert.That(ex!.Message, Does.Contain(ProjectSettingsNames.PB_LETTER_PAIRS));
    }
}
