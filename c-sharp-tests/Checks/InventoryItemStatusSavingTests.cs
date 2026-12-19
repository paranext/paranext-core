using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using Paranext.DataProvider.Checks;
using Paranext.DataProvider.JsonUtils;
using TestParanextDataProvider.Projects;

namespace TestParanextDataProvider.Checks;

/// <summary>
/// The status of inventory items: what setting one writes to the project, against an on-disk copy of
/// the bundled sample project, and its JSON.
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

    [Test]
    public void InventoryItemStatus_AsJson_MatchesTheTypeScriptType()
    {
        Assert.That(
            JsonSerializer.Serialize(
                new InventoryItemStatus("xyz", true),
                SerializationOptions.CreateSerializationOptions()
            ),
            Is.EqualTo("""{"key":"xyz","isValid":true}""")
        );
    }
}
