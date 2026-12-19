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
    public async Task SetProjectSetting_MedialClearedAndReviewed_SettingsXmlHoldsReviewedAndEmptyMedial()
    {
        var provider = await InstallSampleAsync();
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
            Assert.That(settingsXml.Element("NumberMedialPunctuation")?.Value, Is.Empty);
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

    /// <summary>
    /// A save that can't write Settings.xml leaves the settings in memory as they were, so later
    /// reads, and the next save of any setting, don't carry what wasn't saved
    /// </summary>
    [Test]
    public async Task SetProjectSetting_SettingsXmlCannotBeWritten_IsRefusedAndKeepsTheSettingsAsBefore()
    {
        // Returning here also tells the platform analyzer the Unix file-mode calls below are guarded
        if (OperatingSystem.IsWindows())
        {
            Assert.Ignore("Read-only Unix file modes make Settings.xml unwritable here");
            return;
        }
        var provider = await InstallSampleAsync();
        var before = (NumberSettings)
            provider.GetProjectSetting(ProjectSettingsNames.PB_NUMBER_SETTINGS)!;
        string settingsXmlPath = Path.Join(_sample!.ProjectFolder, "Settings.xml");
        string settingsXmlBefore = File.ReadAllText(settingsXmlPath);
        while (_sample.Client.SentEventCount > 0)
            _ = _sample.Client.NextSentEvent;
        var folderMode = File.GetUnixFileMode(_sample.ProjectFolder);
        var fileMode = File.GetUnixFileMode(settingsXmlPath);
        File.SetUnixFileMode(settingsXmlPath, UnixFileMode.UserRead);
        File.SetUnixFileMode(
            _sample.ProjectFolder,
            UnixFileMode.UserRead | UnixFileMode.UserExecute
        );
        try
        {
            Assert.That(
                () =>
                    provider.SetProjectSetting(
                        ProjectSettingsNames.PB_NUMBER_SETTINGS,
                        JsonDocument
                            .Parse(
                                (
                                    before with
                                    {
                                        DecimalPoint = ",",
                                        MedialPunctuation = "",
                                        HaveBeenReviewed = true,
                                    }
                                ).SerializeToJson()
                            )
                            .RootElement
                    ),
                Throws.InstanceOf<InvalidOperationException>()
            );
        }
        finally
        {
            File.SetUnixFileMode(_sample.ProjectFolder, folderMode);
            File.SetUnixFileMode(settingsXmlPath, fileMode);
        }

        Assert.Multiple(() =>
        {
            Assert.That(
                provider.GetProjectSetting(ProjectSettingsNames.PB_NUMBER_SETTINGS),
                Is.EqualTo(before)
            );
            Assert.That(File.ReadAllText(settingsXmlPath), Is.EqualTo(settingsXmlBefore));
            Assert.That(_sample.Client.SentEventCount, Is.Zero, "no setting update is sent");
        });
    }

    private async Task<DummyParatextProjectDataProvider> InstallSampleAsync()
    {
        _sample = SampleProjectInTempDir.Install();
        await _sample.Client.RegisterRequestHandlerAsync(
            "object:ProjectSettingsService.isValid",
            new Func<string, object?, object?, object?, bool>(
                (key, newValue, currentValue, allChanges) => true
            ),
            null
        );
        return new DummyParatextProjectDataProvider(
            "numberSettingsSampleProject",
            _sample.Client,
            _sample.LocalProjects.GetAllProjectDetails().Single(),
            _sample.LocalProjects
        );
    }
}
