using System.Diagnostics.CodeAnalysis;
using Paranext.DataProvider.Checks;
using Paranext.DataProvider.Services;
using Paratext.Data.Checking;
using Paratext.Data.Users;
using TestParanextDataProvider.Projects;

namespace TestParanextDataProvider.Checks;

/// <summary>
/// Reading an inventory's always-valid items and the language's letter pairs only reads the
/// project. The one write is Paratext's own: the first time a project's characters inventory is
/// initialized, it saves its first-use defaults, as getting inventory item status already does.
/// Runs against an on-disk copy of the bundled sample project, which has never had the characters
/// inventory used.
/// </summary>
[ExcludeFromCodeCoverage]
[TestFixture]
internal class AlwaysValidItemsAndLetterPairsWriteNothingTests
{
    private const string InventoryPrefix = "object:platformScripture.inventoryDataProvider-data";

    private SampleProjectInTempDir? _sample;

    [TearDown]
    public void TearDown()
    {
        _sample?.Dispose();
        _sample = null;
    }

    private async Task<SampleProjectInTempDir> InstallSampleAsync()
    {
        _sample = SampleProjectInTempDir.Install();
        await new InventoryDataProvider(
            _sample.Client,
            _sample.LocalProjects
        ).RegisterDataProviderAsync();
        return _sample;
    }

    private static Task<List<string>?> GetAlwaysValidItemsAsync(
        SampleProjectInTempDir sample,
        string inventoryId
    ) =>
        sample.Client.SendRequestAsync<List<string>>(
            $"{InventoryPrefix}.getInventoryAlwaysValidItems",
            [
                new InventoryAlwaysValidItemsSelector
                {
                    ProjectId = sample.ProjectId,
                    InventoryId = inventoryId,
                },
            ]
        );

    /// <summary>Uses the characters inventory the way its screen does when it opens</summary>
    private static Task UseTheCharactersInventoryAsync(SampleProjectInTempDir sample) =>
        sample.Client.SendRequestAsync<List<InventoryItemStatus>>(
            $"{InventoryPrefix}.getInventoryItemStatus",
            [
                new InventoryItemStatusSelector
                {
                    ProjectId = sample.ProjectId,
                    InventoryId = CheckType.Character.InternalValue,
                },
            ]
        );

    [Test]
    public async Task GetInventoryAlwaysValidItems_CharactersInventoryUsedBefore_WritesNothing()
    {
        var sample = await InstallSampleAsync();
        await UseTheCharactersInventoryAsync(sample);
        SampleProjectInTempDir.Project.Save();
        var used = sample.SnapshotProjectFolder();

        foreach (string inventoryId in InventoryFactory.GetAvailableInventoryIds())
            await GetAlwaysValidItemsAsync(sample, inventoryId);

        SampleProjectInTempDir.AssertSameFiles(
            used,
            sample.SnapshotProjectFolder(),
            "after reading every inventory's always-valid items"
        );
    }

    /// <summary>
    /// Initializing the matched pairs inventory leaves its default pairs in memory for the project's
    /// next save, as getting its item status does, so it is left out here.
    /// </summary>
    [Test]
    public async Task GetInventoryAlwaysValidItems_CharactersInventoryUsedBefore_LeavesNothingForTheNextSave()
    {
        var sample = await InstallSampleAsync();
        await UseTheCharactersInventoryAsync(sample);
        SampleProjectInTempDir.Project.Save();
        var used = sample.SnapshotProjectFolder();

        foreach (string inventoryId in InventoryFactory.GetAvailableInventoryIds())
        {
            if (inventoryId != CheckType.MatchedPairs.InternalValue)
                await GetAlwaysValidItemsAsync(sample, inventoryId);
        }
        // Stands in for whatever the user saves next, such as a project setting they change
        SampleProjectInTempDir.Project.Save();

        SampleProjectInTempDir.AssertSameFiles(
            used,
            sample.SnapshotProjectFolder(),
            "the next save after reading the always-valid items"
        );
    }

    [Test]
    public async Task GetInventoryAlwaysValidItems_CharactersInventoryNeverUsed_WritesWhatGettingItemStatusWrites()
    {
        var sample = await InstallSampleAsync();
        await UseTheCharactersInventoryAsync(sample);
        var usedByItemStatus = sample.SnapshotProjectFolder();
        sample.Dispose();

        sample = await InstallSampleAsync();
        var installed = sample.SnapshotProjectFolder();
        await GetAlwaysValidItemsAsync(sample, CheckType.Character.InternalValue);

        // The positive control: the first use saves the characters check's defaults
        Assert.That(
            sample.SnapshotProjectFolder()["Settings.xml"],
            Is.Not.EqualTo(installed["Settings.xml"])
        );
        SampleProjectInTempDir.AssertSameFiles(
            usedByItemStatus,
            sample.SnapshotProjectFolder(),
            "the first use by reading always-valid items, against the first use by getting item status"
        );
    }

    [Test]
    public async Task GetInventoryAlwaysValidItems_Observer_ReturnsTheItemsAndWritesNothing()
    {
        var sample = await InstallSampleAsync();
        var permissions = SampleProjectInTempDir.Project.Permissions;
        permissions.CreateFirstAdminUser();
        permissions.ChangeUserRole(RegistrationInfo.DefaultUser.Name, UserRoles.Observer);
        Assert.That(SampleProjectInTempDir.Project.FileManager.IsWritable, Is.False);
        var installed = sample.SnapshotProjectFolder();

        var items = await GetAlwaysValidItemsAsync(sample, CheckType.Character.InternalValue);

        Assert.That(items, Does.Contain("a").And.Contain("A"));
        SampleProjectInTempDir.AssertSameFiles(
            installed,
            sample.SnapshotProjectFolder(),
            "after an Observer reads the characters inventory's always-valid items"
        );
    }

    [Test]
    public void GetProjectSetting_LetterPairs_WritesNothing()
    {
        var untouchedSave = SampleProjectInTempDir.SnapshotAfterSavingAnUntouchedCopy();
        _sample = SampleProjectInTempDir.Install();
        var provider = new DummyParatextProjectDataProvider(
            "letterPairsSampleProject",
            _sample.Client,
            _sample.LocalProjects.GetAllProjectDetails().Single(),
            _sample.LocalProjects
        );
        var installed = _sample.SnapshotProjectFolder();

        var letterPairs =
            (List<string[]>)provider.GetProjectSetting(ProjectSettingsNames.PB_LETTER_PAIRS)!;

        Assert.That(letterPairs[0], Is.EqualTo(new[] { "a", "A" }));
        SampleProjectInTempDir.AssertSameFiles(
            installed,
            _sample.SnapshotProjectFolder(),
            "after reading the letter pairs"
        );
        // Stands in for whatever the user saves next, such as a project setting they change
        SampleProjectInTempDir.Project.Save();
        SampleProjectInTempDir.AssertSameFiles(
            untouchedSave,
            _sample.SnapshotProjectFolder(),
            "the next save after reading the letter pairs, against the same save of a copy never read"
        );
    }
}
