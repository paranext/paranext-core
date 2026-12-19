using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using System.Xml.Linq;
using Paranext.DataProvider.JsonUtils;
using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Services;

namespace TestParanextDataProvider.Projects;

/// <summary>
/// What a save of <c>platformScripture.numberSettings</c> leaves in Settings.xml, on an on-disk copy
/// of the bundled sample project, which stores no Number settings
/// </summary>
[ExcludeFromCodeCoverage]
[TestFixture]
internal class NumberSettingsOnDiskTests
{
    private SampleProjectInTempDir? _sample;

    [TearDown]
    public void TearDown()
    {
        _sample?.Dispose();
        _sample = null;
    }

    [Test]
    public async Task SetProjectSetting_MedialClearedAndReviewed_SettingsXmlHoldsReviewedAndNoMedial()
    {
        _sample = SampleProjectInTempDir.Install();
        await _sample.Client.RegisterRequestHandlerAsync(
            "object:ProjectSettingsService.isValid",
            new Func<string, object?, object?, object?, bool>(
                (key, newValue, currentValue, allChanges) => true
            ),
            null
        );
        var provider = new DummyParatextProjectDataProvider(
            "numberSettingsSampleProject",
            _sample.Client,
            _sample.LocalProjects.GetAllProjectDetails().Single(),
            _sample.LocalProjects
        );
        var read = (NumberSettings)
            provider.GetProjectSetting(ProjectSettingsNames.PB_NUMBER_SETTINGS)!;

        provider.SetProjectSetting(
            ProjectSettingsNames.PB_NUMBER_SETTINGS,
            JsonDocument
                .Parse(
                    (
                        read with
                        {
                            MedialPunctuation = "",
                            HaveBeenReviewed = true,
                        }
                    ).SerializeToJson()
                )
                .RootElement
        );

        XElement settingsXml = XElement.Load(Path.Join(_sample.ProjectFolder, "Settings.xml"));
        Assert.Multiple(() =>
        {
            Assert.That(
                settingsXml.Element("NumberSettingsHaveBeenReviewed")?.Value,
                Is.EqualTo("T")
            );
            Assert.That(settingsXml.Element("NumberMedialPunctuation"), Is.Null);
            Assert.That(settingsXml.Element("NumberDecimalPoint")?.Value, Is.EqualTo("."));
            Assert.That(
                (
                    (NumberSettings)
                        provider.GetProjectSetting(ProjectSettingsNames.PB_NUMBER_SETTINGS)!
                ).MedialPunctuation,
                Is.Empty
            );
        });
    }
}
