using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Projects.SendReceive;
using Paratext.Checks;
using Paratext.Data;
using Paratext.Data.Checking;

namespace Paranext.DataProvider.Checks;

/// <summary>
/// Statuses that Platform.Bible's Punctuation inventory saved under its own setting names, which
/// neither the Punctuation check nor Paratext 9 reads.
/// </summary>
internal static class OldPunctuationStatuses
{
    private const string OLD_VALID_SETTING = "platformScripture.validPunctuation";
    private const string OLD_INVALID_SETTING = "platformScripture.invalidPunctuation";

    /// <summary>
    /// Moves the statuses the project holds under the old setting names into Paratext 9's verse-text
    /// lists, which the Punctuation check and Paratext 9 read, and removes the old settings in the
    /// same save. An item Paratext 9's lists already mention keeps its status there, and an item in
    /// both old lists is moved as approved, as the old inventory showed it. A project without the old
    /// settings is not written to, so moving a second time does nothing.
    /// </summary>
    /// <exception cref="InvalidOperationException">
    /// The project is syncing (see <see cref="SendReceiveWriteLock.EnterWrite"/>); nothing is written.
    /// </exception>
    /// <exception cref="ProjectOpenBlockedException">
    /// Platform.Bible can't open the project (see <see cref="ScrTextExtensions.ThrowIfOpenBlocked"/>);
    /// nothing is written.
    /// </exception>
    public static void MoveToParatext9Lists(string projectId)
    {
        var scrText = LocalParatextProjects.GetParatextProject(projectId);
        if (
            !scrText.Settings.ParametersDictionary.ContainsKey(OLD_VALID_SETTING)
            && !scrText.Settings.ParametersDictionary.ContainsKey(OLD_INVALID_SETTING)
        )
            return;

        Move(projectId, scrText);
    }

    private static void Move(string projectId, ScrText scrText)
    {
        using var _ = SendReceiveWriteLock.EnterWrite(projectId);
        scrText.ThrowIfOpenBlocked();

        var inventory = InventoryFactory.CreateInventory(
            CheckType.Punctuation.InternalValue,
            new ChecksDataSource(scrText)
        );

        HashSet<string> mentioned =
        [
            .. inventory.StringToIEnumerable(inventory.ValidItems),
            .. inventory.StringToIEnumerable(inventory.InvalidItems),
        ];
        // An item counts as mentioned once it is added, so the old approvals go first
        var validToAdd = ReadOldItems(scrText, OLD_VALID_SETTING).Where(mentioned.Add).ToList();
        var invalidToAdd = ReadOldItems(scrText, OLD_INVALID_SETTING).Where(mentioned.Add).ToList();

        inventory.ValidItems = string.Join(' ', [inventory.ValidItems, .. validToAdd]);
        inventory.InvalidItems = string.Join(' ', [inventory.InvalidItems, .. invalidToAdd]);
        scrText.Settings.RemoveSetting(OLD_VALID_SETTING);
        scrText.Settings.RemoveSetting(OLD_INVALID_SETTING);
        inventory.Save();
    }

    /// <summary>
    /// The items an old setting holds. Platform.Bible's Punctuation inventory separated them with
    /// spaces and read them back by splitting on spaces, so no item contains one.
    /// </summary>
    private static string[] ReadOldItems(ScrText scrText, string settingName) =>
        scrText.Settings.ParametersDictionary.TryGetValue(settingName, out string? items)
            ? items.Split(' ', StringSplitOptions.RemoveEmptyEntries)
            : [];
}
