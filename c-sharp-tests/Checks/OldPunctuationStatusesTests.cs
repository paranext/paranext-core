using System.Diagnostics.CodeAnalysis;
using System.Xml.Linq;
using Paranext.DataProvider;
using Paranext.DataProvider.Checks;
using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Projects.SendReceive;
using Paratext.Data;
using Paratext.Data.ProjectSettingsAccess;
using TestParanextDataProvider.Projects;

namespace TestParanextDataProvider.Checks;

/// <summary>
/// Platform.Bible's Punctuation inventory once saved its statuses under its own setting names,
/// which no check and no Paratext 9 user reads. Moving them puts each one that Paratext 9's lists
/// don't mention into those lists, and removes the old settings. Runs against an on-disk copy of
/// the bundled sample project, whose Paratext 9 lists already hold statuses.
/// </summary>
[ExcludeFromCodeCoverage]
[TestFixture]
internal class OldPunctuationStatusesTests
{
    private const string OldValidSetting = "platformScripture.validPunctuation";
    private const string OldInvalidSetting = "platformScripture.invalidPunctuation";
    private const string ValidSetting = "ValidPunctuation";
    private const string InvalidSetting = "InvalidPunctuation";

    private SampleProjectInTempDir? _sample;

    [SetUp]
    public void SetUp()
    {
        SendReceiveWriteLock.ResetForTests();
    }

    [TearDown]
    public void TearDown()
    {
        SendReceiveWriteLock.ResetForTests();
        _sample?.Dispose();
        _sample = null;
    }

    private SampleProjectInTempDir InstallSample() => _sample = SampleProjectInTempDir.Install();

    /// <summary>Saves statuses under the old names, as Platform.Bible's Punctuation inventory did</summary>
    private static void SaveOldStatuses(string valid, string invalid)
    {
        var project = SampleProjectInTempDir.Project;
        project.Settings.SetSetting(OldValidSetting, valid);
        project.Settings.SetSetting(OldInvalidSetting, invalid);
        project.Settings.Save(false);
    }

    /// <summary>The value of a setting as the project's Settings.xml on disk holds it</summary>
    private string? ReadSavedSetting(string name) =>
        XDocument
            .Load(Path.Join(_sample!.ProjectFolder, "Settings.xml"))
            .Root!.Element(name)
            ?.Value;

    private HashSet<string> ReadSavedItems(string name) =>
        [.. (ReadSavedSetting(name) ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries)];

    [Test]
    public void MoveToParatext9Lists_ApprovedItemParatext9DoesNotMention_IsApprovedInParatext9()
    {
        var sample = InstallSample();
        Assert.That(ReadSavedItems(ValidSetting), Does.Not.Contain("#"));
        SaveOldStatuses(valid: "#", invalid: "");

        OldPunctuationStatuses.MoveToParatext9Lists(sample.ProjectId);

        Assert.That(ReadSavedItems(ValidSetting), Does.Contain("#"));
    }

    [Test]
    public void MoveToParatext9Lists_UnapprovedItemParatext9DoesNotMention_IsUnapprovedInParatext9()
    {
        var sample = InstallSample();
        Assert.That(ReadSavedItems(InvalidSetting), Does.Not.Contain("@"));
        SaveOldStatuses(valid: "", invalid: "@");

        OldPunctuationStatuses.MoveToParatext9Lists(sample.ProjectId);

        Assert.That(ReadSavedItems(InvalidSetting), Does.Contain("@"));
        Assert.That(ReadSavedItems(ValidSetting), Does.Not.Contain("@"));
    }

    [Test]
    public void MoveToParatext9Lists_ItemParatext9AlreadyHasAStatusFor_KeepsParatext9sStatus()
    {
        var sample = InstallSample();
        Assert.That(ReadSavedItems(ValidSetting), Does.Contain("."));
        Assert.That(ReadSavedItems(InvalidSetting), Does.Contain("_,_"));
        SaveOldStatuses(valid: "_,_", invalid: ".");

        OldPunctuationStatuses.MoveToParatext9Lists(sample.ProjectId);

        Assert.Multiple(() =>
        {
            Assert.That(ReadSavedItems(ValidSetting), Does.Contain("."));
            Assert.That(ReadSavedItems(InvalidSetting), Does.Not.Contain("."));
            Assert.That(ReadSavedItems(InvalidSetting), Does.Contain("_,_"));
            Assert.That(ReadSavedItems(ValidSetting), Does.Not.Contain("_,_"));
        });
    }

    [Test]
    public void MoveToParatext9Lists_ItemInBothOldLists_IsApproved()
    {
        // The old Punctuation inventory showed such an item as approved
        var sample = InstallSample();
        SaveOldStatuses(valid: "#", invalid: "#");

        OldPunctuationStatuses.MoveToParatext9Lists(sample.ProjectId);

        Assert.That(ReadSavedItems(ValidSetting), Does.Contain("#"));
        Assert.That(ReadSavedItems(InvalidSetting), Does.Not.Contain("#"));
    }

    [Test]
    public void MoveToParatext9Lists_LeavesNoOldSetting()
    {
        var sample = InstallSample();
        SaveOldStatuses(valid: "#", invalid: "@");

        OldPunctuationStatuses.MoveToParatext9Lists(sample.ProjectId);

        Assert.Multiple(() =>
        {
            Assert.That(ReadSavedSetting(OldValidSetting), Is.Null);
            Assert.That(ReadSavedSetting(OldInvalidSetting), Is.Null);
            Assert.That(
                SampleProjectInTempDir.Project.Settings.ParametersDictionary.Keys,
                Has.None.StartsWith("platformScripture.").And.EndsWith("Punctuation")
            );
        });
    }

    [Test]
    public void MoveToParatext9Lists_ProjectWithoutOldStatuses_WritesNothing()
    {
        var sample = InstallSample();
        var installed = sample.SnapshotProjectFolder();

        OldPunctuationStatuses.MoveToParatext9Lists(sample.ProjectId);

        SampleProjectInTempDir.AssertSameFiles(
            installed,
            sample.SnapshotProjectFolder(),
            "after moving from a project without old statuses"
        );
    }

    [Test]
    public void MoveToParatext9Lists_SecondTime_WritesNothing()
    {
        var sample = InstallSample();
        SaveOldStatuses(valid: "#", invalid: "@");
        OldPunctuationStatuses.MoveToParatext9Lists(sample.ProjectId);
        var afterFirstMove = sample.SnapshotProjectFolder();

        OldPunctuationStatuses.MoveToParatext9Lists(sample.ProjectId);

        SampleProjectInTempDir.AssertSameFiles(
            afterFirstMove,
            sample.SnapshotProjectFolder(),
            "after moving a second time"
        );
    }

    [Test]
    public void MoveToParatext9Lists_WhileTheProjectSyncs_RefusesAndWritesNothing()
    {
        var sample = InstallSample();
        SaveOldStatuses(valid: "#", invalid: "@");
        var beforeTheMove = sample.SnapshotProjectFolder();
        SendReceiveWriteLock.SetSyncing([sample.ProjectId]);

        var exception = Assert.Catch(
            () => OldPunctuationStatuses.MoveToParatext9Lists(sample.ProjectId)
        );

        Assert.That(exception, Is.TypeOf<InvalidOperationException>());
        Assert.That(exception!.Message, Does.EndWith(SendReceiveWriteLock.EditBlockedSentinel));
        SampleProjectInTempDir.AssertSameFiles(
            beforeTheMove,
            sample.SnapshotProjectFolder(),
            "after a move refused by the sync"
        );
    }

    [Test]
    public void MoveToParatext9Lists_ProjectPlatformBibleCannotOpen_RefusesAndWritesNothing()
    {
        var sample = InstallSample();
        SaveOldStatuses(valid: "#", invalid: "@");
        var beforeTheMove = sample.SnapshotProjectFolder();
        SampleProjectInTempDir.Project.Settings.TranslationInfo = new TranslationInformation(
            ProjectType.StudyBibleAdditions,
            "PlaceholderBase"
        );

        Assert.Throws<ProjectOpenBlockedException>(
            () => OldPunctuationStatuses.MoveToParatext9Lists(sample.ProjectId)
        );

        SampleProjectInTempDir.AssertSameFiles(
            beforeTheMove,
            sample.SnapshotProjectFolder(),
            "after a move refused because Platform.Bible can't open the project"
        );
    }

    private static async Task<ParatextProjectDataProviderFactory> StartFactoryAsync(
        SampleProjectInTempDir sample
    )
    {
        var factory = new ParatextProjectDataProviderFactory(sample.Client, sample.LocalProjects);
        await factory.InitializeAsync();
        return factory;
    }

    [Test]
    public async Task OpeningTheProject_MovesItsOldStatuses()
    {
        var sample = InstallSample();
        SaveOldStatuses(valid: "#", invalid: "@");
        var factory = await StartFactoryAsync(sample);

        factory.GetProjectDataProviderID(sample.ProjectId);

        Assert.Multiple(() =>
        {
            Assert.That(ReadSavedItems(ValidSetting), Does.Contain("#"));
            Assert.That(ReadSavedItems(InvalidSetting), Does.Contain("@"));
            Assert.That(ReadSavedSetting(OldValidSetting), Is.Null);
            Assert.That(ReadSavedSetting(OldInvalidSetting), Is.Null);
        });
    }

    [Test]
    public async Task OpeningTheProject_WhileItSyncs_OpensItAndKeepsItsOldStatusesForNextTime()
    {
        var sample = InstallSample();
        SaveOldStatuses(valid: "#", invalid: "@");
        var factory = await StartFactoryAsync(sample);
        SendReceiveWriteLock.SetSyncing([sample.ProjectId]);

        var dataProviderId = factory.GetProjectDataProviderID(sample.ProjectId);

        Assert.That(dataProviderId, Is.Not.Empty);
        Assert.That(ReadSavedSetting(OldValidSetting), Is.EqualTo("#"));
        Assert.That(ReadSavedSetting(OldInvalidSetting), Is.EqualTo("@"));
    }
}
