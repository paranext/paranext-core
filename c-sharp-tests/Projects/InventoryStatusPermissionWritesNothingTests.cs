using System.Diagnostics.CodeAnalysis;
using Paranext.DataProvider.Projects;

namespace TestParanextDataProvider.Projects;

/// <summary>
/// Checking whether the user may change inventory status only reads the project. Nothing may be
/// written to the project folder, and nothing may be left changed in memory for the project's next
/// save to write. Runs against an on-disk copy of the bundled sample project.
/// </summary>
[ExcludeFromCodeCoverage]
[TestFixture]
internal class InventoryStatusPermissionWritesNothingTests
{
    private static bool CheckWhetherTheUserMayChangeInventoryStatus(SampleProjectInTempDir sample)
    {
        var provider = new ParatextProjectDataProvider(
            "inventoryStatusPermissionWritesNothing",
            sample.Client,
            LocalParatextProjects.GetProjectDetails(sample.ProjectId),
            sample.LocalProjects
        );
        bool canChangeStatus = provider.CanUserChangeInventoryStatus();
        Assert.That(provider.GetCanUserChangeInventoryStatus(), Is.EqualTo(canChangeStatus));
        return canChangeStatus;
    }

    [Test]
    public void CanUserChangeInventoryStatus_WritesNothingToTheProject()
    {
        using var sample = SampleProjectInTempDir.Install();
        var installed = sample.SnapshotProjectFolder();

        // The positive control: the sample has no users list, which makes the user its
        // administrator, so a true here shows the read reached the project's permissions
        Assert.That(CheckWhetherTheUserMayChangeInventoryStatus(sample), Is.True);

        SampleProjectInTempDir.AssertSameFiles(
            installed,
            sample.SnapshotProjectFolder(),
            "after checking whether the user may change inventory status"
        );
    }

    [Test]
    public void CanUserChangeInventoryStatus_LeavesNothingForTheNextSave()
    {
        var untouchedSave = SampleProjectInTempDir.SnapshotAfterSavingAnUntouchedCopy();
        using var sample = SampleProjectInTempDir.Install();

        CheckWhetherTheUserMayChangeInventoryStatus(sample);
        // Stands in for whatever the user saves next, such as a project setting they change
        SampleProjectInTempDir.Project.Save();

        SampleProjectInTempDir.AssertSameFiles(
            untouchedSave,
            sample.SnapshotProjectFolder(),
            "the next save after checking, against the same save of a copy never checked"
        );
    }
}
