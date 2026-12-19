using System.Diagnostics.CodeAnalysis;
using System.Reflection;
using System.Text.Json;
using Paranext.DataProvider.Checks;
using Paratext.Data.Checking;
using Paratext.Data.Users;
using TestParanextDataProvider.Projects;

namespace TestParanextDataProvider.Checks;

/// <summary>
/// <c>setInventoryItemStatus</c> refuses a status change from an Observer or a user with no role,
/// and saves one from every other role. A Consultant's change saves, such as one an automatic
/// process makes from a Consultant's computer. Which roles may change a status by hand is for the
/// windows that offer it to decide, from <c>canUserChangeInventoryStatus</c>. Runs against an
/// on-disk copy of the bundled sample project.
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
        var selector = await SetUpAsync(sample, UserRoles.Consultant);
        var before = sample.SnapshotProjectFolder();

        bool? saved = await SetStatusAsync(sample, selector);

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

    [Test]
    public async Task SetInventoryItemStatus_NoUsersList_SavesTheChange()
    {
        // With no users list, Paratext treats the user as the project's administrator, as
        // canUserChangeInventoryStatus does
        using var sample = SampleProjectInTempDir.Install();
        var selector = await SetUpAsync(sample, role: null);
        var before = sample.SnapshotProjectFolder();
        Assert.That(before.Keys, Has.None.EqualTo("ProjectUserAccess.xml"));
        Assert.That(SampleProjectInTempDir.Project.Permissions.AmAdministrator, Is.True);

        bool? saved = await SetStatusAsync(sample, selector);

        Assert.That(saved, Is.True);
        var status = await sample.Client.SendRequestAsync<List<InventoryItemStatus>>(
            $"{InventoryPrefix}.getInventoryItemStatus",
            [selector]
        );
        Assert.That(status!.Single().IsValid, Is.False);
    }

    [TestCase(UserRoles.Observer)]
    [TestCase(UserRoles.None)]
    public async Task SetInventoryItemStatus_ObserverOrNoRole_IsRefusedAndWritesNothing(
        UserRoles role
    )
    {
        using var sample = SampleProjectInTempDir.Install();
        var selector = await SetUpAsync(sample, role);
        var before = sample.SnapshotProjectFolder();

        // Handlers invoked through DummyPapiClient run by reflection, which wraps what they throw
        var wrapper = Assert.ThrowsAsync<TargetInvocationException>(
            () => SetStatusAsync(sample, selector)
        );

        Assert.That(wrapper!.InnerException, Is.TypeOf<InvalidOperationException>());
        Assert.That(wrapper.InnerException!.Message, Does.Contain("Observer"));
        Assert.That(sample.SnapshotProjectFolder(), Is.EqualTo(before));
        var status = await sample.Client.SendRequestAsync<List<InventoryItemStatus>>(
            $"{InventoryPrefix}.getInventoryItemStatus",
            [selector]
        );
        Assert.That(status, Is.Empty, "The item must keep having no status");
    }

    private static async Task<InventoryItemStatusSelector> SetUpAsync(
        SampleProjectInTempDir sample,
        UserRoles? role
    )
    {
        await new InventoryDataProvider(
            sample.Client,
            sample.LocalProjects
        ).RegisterDataProviderAsync();
        // No role leaves the sample project without a users list
        if (role is UserRoles givenRole)
        {
            var permissions = SampleProjectInTempDir.Project.Permissions;
            permissions.CreateFirstAdminUser();
            permissions.ChangeUserRole(RegistrationInfo.DefaultUser.Name, givenRole);
            Assert.That(
                permissions.GetRole(RegistrationInfo.DefaultUser.Name),
                Is.EqualTo(givenRole)
            );
        }

        return new InventoryItemStatusSelector
        {
            ProjectId = sample.ProjectId,
            InventoryId = CheckType.Character.InternalValue,
            Key = "§",
        };
    }

    private static Task<bool> SetStatusAsync(
        SampleProjectInTempDir sample,
        InventoryItemStatusSelector selector
    ) =>
        sample.Client.SendRequestAsync<bool>(
            $"{InventoryPrefix}.setInventoryItemStatus",
            [selector, JsonDocument.Parse("false").RootElement]
        );
}
