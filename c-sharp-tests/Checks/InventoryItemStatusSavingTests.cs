using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using Paranext.DataProvider.Checks;
using TestParanextDataProvider.Projects;

namespace TestParanextDataProvider.Checks;

/// <summary>
/// What setting a status on an inventory writes to the project, against an on-disk copy of the
/// bundled sample project.
/// </summary>
[TestFixture]
[ExcludeFromCodeCoverage]
internal class InventoryItemStatusSavingTests
{
    [TestCase("Word", false)]
    [TestCase("Marker", false)]
    [TestCase("RepeatedWord", true)]
    public async Task SetInventoryItemStatus_IsAcceptedAndSavesOnlyWhereThereAreLists(
        string inventoryId,
        bool shouldSave
    )
    {
        var untouchedSave = SampleProjectInTempDir.SnapshotAfterSavingAnUntouchedCopy();
        using var sample = SampleProjectInTempDir.Install();
        await new InventoryDataProvider(
            sample.Client,
            sample.LocalProjects
        ).RegisterDataProviderAsync();

        bool? accepted = await sample.Client.SendRequestAsync<bool>(
            "object:platformScripture.inventoryDataProvider-data.setInventoryItemStatus",
            [
                new InventoryItemStatusSelector
                {
                    ProjectId = sample.ProjectId,
                    InventoryId = inventoryId,
                    Key = "xyz",
                },
                JsonDocument.Parse("true").RootElement,
            ]
        );
        SampleProjectInTempDir.Project.Save();

        Assert.That(accepted, Is.True);
        bool saved = !sample
            .SnapshotProjectFolder()["Settings.xml"]
            .SequenceEqual(untouchedSave["Settings.xml"]);
        Assert.That(saved, Is.EqualTo(shouldSave));
    }
}
