using System.Diagnostics.CodeAnalysis;
using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Services;
using Paratext.Data;
using Paratext.Data.ProjectSettingsAccess;
using PtxUtils;
using ProjectType = Paratext.Data.ProjectType;

namespace TestParanextDataProvider.Projects;

/// <summary>
/// Covers the computed <c>platformScripture.paratextProjectType</c> and
/// <c>platformScripture.baseProjectId</c> settings, read from the project's
/// <c>TranslationInfo</c>.
/// </summary>
[ExcludeFromCodeCoverage]
[TestFixture]
internal class ParatextProjectDataProviderProjectTypeTests : PapiTestBase
{
    private const string PdpName = "projectTypeTestProject";

    private DummyScrText _scrText = null!;
    private DummyScrText _baseScrText = null!;
    private DummyParatextProjectDataProvider _provider = null!;

    [SetUp]
    public override async Task TestSetupAsync()
    {
        await base.TestSetupAsync();

        _baseScrText = CreateDummyProject();
        ParatextProjects.FakeAddProject(CreateProjectDetails(_baseScrText), _baseScrText);

        _scrText = CreateDummyProject();
        ProjectDetails projectDetails = CreateProjectDetails(_scrText);
        ParatextProjects.FakeAddProject(projectDetails, _scrText);
        _provider = new DummyParatextProjectDataProvider(
            PdpName,
            Client,
            projectDetails,
            ParatextProjects
        );
    }

    [TearDown]
    public void TearDown()
    {
        _scrText?.Dispose();
        _baseScrText?.Dispose();
    }

    private void BaseOn(Enum<ProjectType> type, ScrText baseScrText) =>
        _scrText.Settings.TranslationInfo = new TranslationInformation(
            type,
            baseScrText.Name,
            baseScrText.Guid
        );

    [Test]
    [Category("Contract")]
    public void GetProjectSetting_StandardProject_IsStandardWithNoBaseProject()
    {
        SetProjectType(_scrText, ProjectType.Standard);

        Assert.Multiple(() =>
        {
            Assert.That(
                _provider.GetProjectSetting(ProjectSettingsNames.PB_PARATEXT_PROJECT_TYPE),
                Is.EqualTo("Standard")
            );
            Assert.That(
                _provider.GetProjectSetting(ProjectSettingsNames.PB_BASE_PROJECT_ID),
                Is.EqualTo("")
            );
        });
    }

    [Test]
    [Category("Contract")]
    public void GetProjectSetting_ResourceType_ReportsStandard()
    {
        SetProjectType(_scrText, ProjectType.Resource);

        Assert.That(
            _provider.GetProjectSetting(ProjectSettingsNames.PB_PARATEXT_PROJECT_TYPE),
            Is.EqualTo("Standard")
        );
    }

    private static IEnumerable<TestCaseData> DerivedProjectTypes()
    {
        yield return new TestCaseData(ProjectType.BackTranslation, "BackTranslation");
        yield return new TestCaseData(ProjectType.Daughter, "Daughter");
        // The manual transliteration type's stored value is "Transliteration"
        yield return new TestCaseData(ProjectType.TransliterationManual, "Transliteration");
    }

    [TestCaseSource(nameof(DerivedProjectTypes))]
    [Category("Contract")]
    public void GetProjectSetting_DerivedProject_ReportsTypeAndBaseProjectPapiId(
        Enum<ProjectType> type,
        string typeValue
    )
    {
        BaseOn(type, _baseScrText);

        Assert.Multiple(() =>
        {
            Assert.That(
                _provider.GetProjectSetting(ProjectSettingsNames.PB_PARATEXT_PROJECT_TYPE),
                Is.EqualTo(typeValue)
            );
            Assert.That(
                _provider.GetProjectSetting(ProjectSettingsNames.PB_BASE_PROJECT_ID),
                Is.EqualTo(CreateProjectDetails(_baseScrText).Metadata.Id)
            );
        });
    }

    [Test]
    [Category("Contract")]
    public void GetProjectSetting_DerivedProjectWithBaseNamedOnly_HasNoBaseProjectId()
    {
        _scrText.Settings.TranslationInfo = new TranslationInformation(
            ProjectType.BackTranslation,
            _baseScrText.Name
        );

        Assert.Multiple(() =>
        {
            Assert.That(
                _provider.GetProjectSetting(ProjectSettingsNames.PB_PARATEXT_PROJECT_TYPE),
                Is.EqualTo("BackTranslation")
            );
            Assert.That(
                _provider.GetProjectSetting(ProjectSettingsNames.PB_BASE_PROJECT_ID),
                Is.EqualTo("")
            );
        });
    }

    [TestCase(ProjectSettingsNames.PB_PARATEXT_PROJECT_TYPE, "Standard")]
    [TestCase(ProjectSettingsNames.PB_BASE_PROJECT_ID, "")]
    [Category("ErrorPath")]
    public void SetProjectSetting_ProjectTypeOrBaseProjectId_ThrowsAndLeavesTranslationInfoUnchanged(
        string settingName,
        string newValue
    )
    {
        BaseOn(ProjectType.BackTranslation, _baseScrText);

        var ex = Assert.Throws<InvalidOperationException>(
            () => _provider.SetProjectSetting(settingName, newValue)
        );

        Assert.Multiple(() =>
        {
            Assert.That(ex!.Message, Does.Contain(settingName));
            Assert.That(
                _scrText.Settings.TranslationInfo.Type,
                Is.EqualTo((Enum<ProjectType>)ProjectType.BackTranslation)
            );
            Assert.That(
                _scrText.Settings.TranslationInfo.BaseProjectGuid,
                Is.EqualTo(_baseScrText.Guid)
            );
        });
    }
}
