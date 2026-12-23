using Paranext.DataProvider.Projects;
using Paranext.DataProvider.Projects.SendReceive;
using Paratext.Checks;
using Paratext.Data;
using Paratext.Data.Checking;

namespace Paranext.DataProvider.Checks;

/// <summary>
/// Statuses that Platform.Bible's Punctuation inventory saved under its own setting names, which
/// neither the Punctuation check nor Paratext 9 reads. Migration code: remove this class, and its
/// call when a project opens, once no project is expected to hold the old names (see
/// adr-old-punctuation-statuses-move-on-open).
/// </summary>
internal static class OldPunctuationStatuses
{
    private const string OLD_VALID_SETTING = "platformScripture.validPunctuation";
    private const string OLD_INVALID_SETTING = "platformScripture.invalidPunctuation";

    private static readonly object s_waitingLock = new();

    /// <summary>Projects whose move a sync refused, to move when it stops blocking them</summary>
    private static readonly HashSet<string> s_waitingForSync =
        new(StringComparer.OrdinalIgnoreCase);

    /// <summary>
    /// Raised with the project's ID once its statuses have moved and been saved, so that what shows
    /// them can read them again
    /// </summary>
    internal static event Action<string>? Moved;

    /// <summary>
    /// Moves the project's old statuses (see <see cref="MoveToParatext9Lists"/>). If a sync refuses
    /// the move, it runs again once the sync stops blocking the project.
    /// </summary>
    /// <exception cref="InvalidOperationException">
    /// The project is syncing (see <see cref="SendReceiveWriteLock.EnterWrite"/>); nothing is written
    /// now, and the move runs when the sync ends.
    /// </exception>
    /// <exception cref="ProjectOpenBlockedException">
    /// Platform.Bible can't open the project (see <see cref="ScrTextExtensions.ThrowIfOpenBlocked"/>);
    /// nothing is written.
    /// </exception>
    public static void MoveNowOrWhenSyncEnds(string projectId)
    {
        try
        {
            MoveToParatext9Lists(projectId);
        }
        catch (InvalidOperationException ex)
            when (ex.Message.EndsWith(
                    SendReceiveWriteLock.EditBlockedSentinel,
                    StringComparison.Ordinal
                )
            )
        {
            WaitForSync(projectId);
            throw;
        }
    }

    /// <summary>
    /// Moves the project's statuses once the sync that refused the move stops blocking the project.
    /// Internal so tests can start the wait after the sync has already ended.
    /// </summary>
    internal static void WaitForSync(string projectId)
    {
        lock (s_waitingLock)
        {
            s_waitingForSync.Add(projectId);
            // Removing first keeps the handler attached once
            SendReceiveWriteLock.BlockStateChanged -= OnBlockStateChanged;
            SendReceiveWriteLock.BlockStateChanged += OnBlockStateChanged;
            // The sync may have stopped blocking the project before the handler was attached. The
            // handler takes this lock too, so whichever of the two removes the project moves it.
            if (SendReceiveWriteLock.IsBlocked(projectId))
                return;
            s_waitingForSync.Remove(projectId);
            if (s_waitingForSync.Count == 0)
                SendReceiveWriteLock.BlockStateChanged -= OnBlockStateChanged;
        }
        _ = Task.Run(() => MoveAfterSync(projectId));
    }

    /// <summary>
    /// Moves the statuses of each waiting project the sync no longer blocks. Runs inline on the
    /// thread that changed the block state, so it hands the moves to the thread pool.
    /// </summary>
    private static void OnBlockStateChanged(SendReceiveBlockState state)
    {
        List<string> unblocked;
        lock (s_waitingLock)
        {
            // A state that isn't blocking lists no project
            unblocked =
            [
                .. s_waitingForSync.Where(projectId =>
                    !state.ProjectIds.Contains(projectId, StringComparer.OrdinalIgnoreCase)
                ),
            ];
            s_waitingForSync.ExceptWith(unblocked);
            if (s_waitingForSync.Count == 0)
                SendReceiveWriteLock.BlockStateChanged -= OnBlockStateChanged;
        }
        foreach (var projectId in unblocked)
            _ = Task.Run(() => MoveAfterSync(projectId));
    }

    private static void MoveAfterSync(string projectId)
    {
        try
        {
            MoveNowOrWhenSyncEnds(projectId);
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine(
                $"Could not move the old punctuation statuses of project {projectId}: {ex.Message}"
            );
        }
    }

    /// <summary>Forgets every project waiting for a sync to end, and every handler of <see cref="Moved"/></summary>
    internal static void ResetForTests()
    {
        lock (s_waitingLock)
        {
            s_waitingForSync.Clear();
            SendReceiveWriteLock.BlockStateChanged -= OnBlockStateChanged;
        }
        Moved = null;
    }

    /// <summary>
    /// Moves the statuses the project holds under the old setting names into Paratext 9's verse-text
    /// lists, which the Punctuation check and Paratext 9 read, and removes the old settings in the
    /// same save. An item Paratext 9's lists already mention keeps its status there, and an item in
    /// both old lists is moved as approved, as the old inventory showed it. A project without the old
    /// settings is not written to, so moving a second time does nothing. Nor is a project on which the
    /// user is neither an Administrator nor a Translator, the roles that may change inventory
    /// statuses: the old settings wait for a teammate who may.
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
        // Only a user who may change inventory statuses moves them, as in Paratext 9: an
        // Administrator or a Translator. Anyone else leaves them for such a teammate's computer.
        if (!scrText.Permissions.AmAdministratorOrTeamMember)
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

        inventory.ValidItems = AddItems(inventory.ValidItems, validToAdd);
        inventory.InvalidItems = AddItems(inventory.InvalidItems, invalidToAdd);
        scrText.Settings.RemoveSetting(OLD_VALID_SETTING);
        scrText.Settings.RemoveSetting(OLD_INVALID_SETTING);
        inventory.Save();
        Moved?.Invoke(projectId);
    }

    /// <summary>
    /// The list with the items added after it. An empty list takes no separator before them: a list
    /// that starts with a space holds the space as an item.
    /// </summary>
    private static string AddItems(string list, List<string> items) =>
        string.Join(' ', list.Length == 0 ? items : [list, .. items]);

    /// <summary>
    /// The items an old setting holds. Platform.Bible's Punctuation inventory separated them with
    /// spaces and read them back by splitting on spaces, so no item contains one.
    /// </summary>
    private static string[] ReadOldItems(ScrText scrText, string settingName) =>
        scrText.Settings.ParametersDictionary.TryGetValue(settingName, out string? items)
            ? items.Split(' ', StringSplitOptions.RemoveEmptyEntries)
            : [];
}
