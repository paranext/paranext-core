using System.Diagnostics.CodeAnalysis;
using System.Text.Json;
using Paranext.DataProvider.Checks;
using Paratext.Data.Checking;
using Paratext.Data.Users;
using TestParanextDataProvider.Projects;

namespace TestParanextDataProvider.Checks;

/// <summary>
/// <c>setInventoryItemStatus</c> takes no role check, so a status change made from a Consultant's
/// computer saves, such as one an automatic process makes there. Which roles may change a status by
/// hand is for the windows that offer it to decide, from <c>canUserChangeInventoryStatus</c>. Runs
/// against an on-disk copy of the bundled sample project.
/// </summary>
[ExcludeFromCodeCoverage]
[TestFixture]
internal class SetInventoryItemStatusByRoleTests
{
    private const string InventoryPrefix = "object:platformScripture.inventoryDataProvider-data";

    [Test]
    public async Task SetInventoryItemStatus_Consultant_SavesTheChange()
    {
        using var sample = SampleProjectInTempDir.Install();
        await new InventoryDataProvider(
            sample.Client,
            sample.LocalProjects
        ).RegisterDataProviderAsync();
        var permissions = SampleProjectInTempDir.Project.Permissions;
        permissions.CreateFirstAdminUser();
        permissions.ChangeUserRole(RegistrationInfo.DefaultUser.Name, UserRoles.Consultant);
        Assert.That(permissions.AmConsultant, Is.True);
        var before = sample.SnapshotProjectFolder();

        var selector = new InventoryItemStatusSelector
        {
            ProjectId = sample.ProjectId,
            InventoryId = CheckType.Character.InternalValue,
            Key = "§",
        };
        bool? saved = await sample.Client.SendRequestAsync<bool>(
            $"{InventoryPrefix}.setInventoryItemStatus",
            [selector, JsonDocument.Parse("false").RootElement]
        );

        Assert.That(saved, Is.True);
        Assert.That(
            sample.SnapshotProjectFolder()["Settings.xml"],
            Is.Not.EqualTo(before["Settings.xml"]),
            "The change must reach the project's settings file"
        );
        var status = await sample.Client.SendRequestAsync<List<InventoryItemStatus>>(
            $"{InventoryPrefix}.getInventoryItemStatus",
            [selector]
        );
        Assert.That(status!.Single().IsValid, Is.False);
    }
}
