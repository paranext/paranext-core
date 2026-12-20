using System.Diagnostics;
using System.Reflection;
using Paranext.DataProvider.NetworkObjects;
using Paranext.DataProvider.ParatextUtils;
using Paranext.DataProvider.Projects.SendReceive;
using Paranext.DataProvider.Services;
using Paratext.Data;
using Paratext.Data.Repository;
using PtxUtils;

namespace Paranext.DataProvider.ManageBooks;

/// <summary>
/// Tries to make sure that a version of a project has the text of the books that Manage books is
/// about to delete, replace or import, and then changes them, so the user can get back what a book
/// had just before. Best-effort, as the editor's snapshot before an edit
/// (commitVersionHistorySnapshot in the scripture editor): if no version can be saved, the reason
/// is logged and the books change anyway. Used by <see cref="ManageBooksService"/>.
/// </summary>
internal sealed class SaveVersionBeforeBookChanges(PapiClient papiClient)
{
    // One save, and one more for text that was written to the project during the first.
    private const int MaxSaves = 2;

    private const string CommitChangesRequest = "command:paratextBibleSendReceive.commitChanges";

    private static readonly TimeSpan s_historyLockPollInterval = TimeSpan.FromMilliseconds(500);

    /// <summary>
    /// How long after an operation starts its saving may go on. Long enough for an ordinary save and
    /// for a history lock that Paratext holds in passing, and short enough to answer someone who is
    /// watching the window. Waiting for the project's write lock and reading what is saved come on
    /// top. The setter exists only so tests can shorten it.
    /// </summary>
    internal TimeSpan SaveVersionTimeLimit { get; set; } = TimeSpan.FromSeconds(20);

    private string Loc(string key, string fallback) =>
        LocalizationService.GetLocalizedString(papiClient, key, fallback);

    /// <summary>
    /// Changes books, first saving a version if the latest one lacks any of their text, so the user
    /// can get back what a book had just before. If the version history stays locked, or the save
    /// fails or is not done in time, logs it and changes the books without a version.
    ///
    /// <para>Runs off the thread that serves this process's requests, so waiting for the version
    /// history stalls nobody. (While ParatextData saves, it holds the project's write lock, and an
    /// edit of the same project waits for that.) The last look at what is saved and the change run
    /// under one write lock, so no edit lands between them unseen. The Send/Receive gate is not armed
    /// for this: the editor answers a gate rejection by undoing what was typed, in every book of the
    /// project.</para>
    /// </summary>
    /// <param name="projectId">Id of the project whose books are about to change.</param>
    /// <param name="comment">Localized comment shown in version history.</param>
    /// <param name="check">Throws if the request may not go ahead, otherwise returns the project and
    /// the books that will change. Runs again just before the change.</param>
    /// <param name="changeBooks">Changes the books under the given lock on the project's text.</param>
    internal Task<T> ChangeBooksAsync<T>(
        string projectId,
        string comment,
        Func<(ScrText ScrText, IEnumerable<int> BookNums)> check,
        Func<ScrText, WriteLock, T> changeBooks
    )
    {
        ScrText checkedScrText;
        // Rejects (fail-fast) while an automatic Send/Receive is syncing this project. Not held
        // while saving, because a starting sync waits for a scope only for a short time.
        using (SendReceiveWriteLock.EnterWrite(projectId))
            checkedScrText = check().ScrText;

        // False once no (further) save is to be tried
        bool trySave = true;

        return Task.Run(async () =>
        {
            var elapsed = Stopwatch.StartNew();
            for (int saves = 0; ; saves++)
            {
                if (trySave)
                    trySave = await WaitForVersionHistoryAsync(checkedScrText, projectId, elapsed);

                WriteLock? writeLock = WriteLockManager.Default.ObtainLock(
                    WriteScope.ProjectText(checkedScrText),
                    "ManageBooks"
                );
                if (writeLock is null)
                {
                    ThrowIfSyncing(projectId);
                    throw PlatformErrorCodes.WithCode(
                        PlatformErrorCodes.Unavailable,
                        Loc(
                            ManageBooksService.WriteLockUnavailableKey,
                            ManageBooksService.WriteLockUnavailableFallback
                        )
                    );
                }
                try
                {
                    // Refuses if a sync has started since, and makes one that starts now wait
                    using var _ = SendReceiveWriteLock.EnterWrite(projectId);
                    // A sync can reload the project, so the role check below uses this one
                    (checkedScrText, IEnumerable<int> bookNums) = check();
                    bool mustSave = trySave && HasBookTextInNoVersion(checkedScrText, bookNums);
                    if (mustSave && saves == MaxSaves)
                        mustSave = LogNoVersion(
                            projectId,
                            "its books had unsaved text after every save"
                        );
                    // ParatextData answers a commit by an Observer by discarding the project's
                    // unsaved changes, so an Observer who is a temporary administrator (and so passes
                    // the administrator checks) never asks for a save, even where the application
                    // has no version history: only a save would tell.
                    else if (mustSave && !checkedScrText.Permissions.HaveRoleNotObserver)
                        mustSave = LogNoVersion(
                            projectId,
                            "the user has no editing role, so no version can be saved"
                        );
                    if (!mustSave)
                        return changeBooks(checkedScrText, writeLock);
                }
                finally
                {
                    writeLock.Release();
                }

                trySave = await SaveVersionAsync(projectId, comment, elapsed);
            }
        });
    }

    /// <summary>
    /// Waits until nobody holds a lock on the project's version history. A save that meets a lock
    /// waits for it about ten minutes, and can hold the project's write lock meanwhile, which refuses
    /// everything typed in the project. Throws the gate's own error if a sync starts meanwhile.
    /// </summary>
    /// <returns>Whether a save may be tried: false if the history stayed locked too long.</returns>
    private async Task<bool> WaitForVersionHistoryAsync(
        ScrText scrText,
        string projectId,
        Stopwatch elapsed
    )
    {
        while (IsVersionHistoryLocked(scrText))
        {
            ThrowIfSyncing(projectId);
            if (elapsed.Elapsed >= SaveVersionTimeLimit)
                return LogNoVersion(projectId, "its version history stayed locked");
            await Task.Delay(s_historyLockPollInterval);
        }
        return true;
    }

    /// <summary>
    /// Saves a version of the project in its version history, best-effort: if that fails or is not
    /// done by <see cref="SaveVersionTimeLimit"/>, logs it.
    /// </summary>
    /// <returns>Whether a version was saved, so whether to look again at what is saved.</returns>
    private async Task<bool> SaveVersionAsync(string projectId, string comment, Stopwatch elapsed)
    {
        TimeSpan timeLeft = SaveVersionTimeLimit - elapsed.Elapsed;
        if (timeLeft <= TimeSpan.Zero)
            return LogNoVersion(projectId, "there was no time left for a save");

        // forceCommit is true as in Paratext 9
        Task<bool> save = Task.Run(
            () =>
                papiClient.SendRequestAsync<bool>(CommitChangesRequest, [projectId, comment, true])
        );
        try
        {
            if (await ThreadingUtils.IsTaskCompletedAsync(save, timeLeft, CancellationToken.None))
            {
                // False alone is no reason to stop. Unsaved text is, and the caller looks for that
                if (!await save)
                    Console.Error.WriteLine($"Saving a version of project {projectId} gave false");
                return true;
            }
        }
        catch (Exception ex)
        {
            if (IsUnimplemented(ex))
            {
                Console.WriteLine(
                    "This application has no version history to save before changing books"
                );
                return false;
            }
            return LogNoVersion(projectId, ex.ToString());
        }

        // The save cannot be stopped. While it saves it may hold the project's write lock, which the
        // change then waits for as for any other.
        ThreadingUtils.ObserveTaskLoggingErrorsToStderr(save, CommitChangesRequest);
        return LogNoVersion(
            projectId,
            "saving took too long; a version saved later may already include the change"
        );
    }

    // The command's own "not implemented" error. Looked for in the message only: the text of other
    // inner exceptions or of a stack could carry the word by chance.
    private static bool IsUnimplemented(Exception ex)
    {
        // A handler in this process is called by reflection, which wraps what it throws
        while (ex is TargetInvocationException { InnerException: { } inner })
            ex = inner;
        return ex.Message.Contains("ERROR_UNIMPLEMENTED", StringComparison.Ordinal);
    }

    /// <summary>Logs that the books will change without a version that has their text.</summary>
    /// <returns>False, so no further save is tried.</returns>
    private static bool LogNoVersion(string projectId, string reason)
    {
        Console.Error.WriteLine(
            $"The books of project {projectId} will change without a version saved first: {reason}"
        );
        return false;
    }

    private static void ThrowIfSyncing(string projectId)
    {
        // Entering while a sync runs throws the gate's own error; the dispose is never reached
        if (SendReceiveWriteLock.IsBlocked(projectId))
            SendReceiveWriteLock.EnterWrite(projectId).Dispose();
    }

    /// <summary>
    /// Whether a lock is held on the project's version history, by Paratext or by another program.
    /// Asks Mercurial, which ignores a lock left by a program that died. Answers false when it cannot
    /// ask: reading or saving meets the same trouble next.
    /// </summary>
    private static bool IsVersionHistoryLocked(ScrText scrText)
    {
        if (!IsMercurialRepository(scrText.Directory))
            return false;
        try
        {
            // The exit code is the number of locks held (the store's and the working folder's). Any
            // other code is a failure to ask, which ParatextData throws for only at 255 or below 0.
            int exitCode = Hg.Default.RunCommand(scrText.Directory, "debuglocks", false).ErrorCode;
            if (exitCode is 1 or 2)
                return true;
            if (exitCode != 0)
                Console.Error.WriteLine(
                    $"Could not ask whether a version history is locked: exit code {exitCode}"
                );
            return false;
        }
        catch (Exception ex)
        {
            // Reading or saving meets the same trouble next
            Console.Error.WriteLine($"Could not ask whether a version history is locked: {ex}");
            return false;
        }
    }

    // Hg.Default is null where Mercurial is not installed
    private static bool IsMercurialRepository(string directory) =>
        Hg.Default is not null && Hg.Default.IsRepository(directory);

    /// <summary>
    /// Whether the latest version lacks any text of the given books. Only a file that Mercurial calls
    /// clean counts as saved, so a file it does not know, or a failure to ask, counts as unsaved
    /// (answers true, so a version is saved first).
    /// Other files are not looked at: they stay in the project, and ParatextData never saves some of
    /// them.
    /// </summary>
    private static bool HasBookTextInNoVersion(ScrText scrText, IEnumerable<int> bookNums)
    {
        string[] files =
        [
            .. bookNums
                .Select(bookNum => scrText.Settings.BookFileName(bookNum, true))
                .Where(scrText.FileManager.Exists),
        ];
        return files.Length != 0 && HasFilesInNoVersion(scrText.Directory, files);
    }

    /// <summary>
    /// Whether any of the files, named as Mercurial names them, is not clean in the repository in
    /// <paramref name="directory"/>, or the repository cannot be asked.
    /// </summary>
    internal static bool HasFilesInNoVersion(string directory, IEnumerable<string> files)
    {
        if (!IsMercurialRepository(directory))
            return true;
        try
        {
            Dictionary<string, Hg.FileStatus> statuses = Hg.Default.GetStatuses(
                directory,
                null,
                null
            );
            // Mercurial keeps the case a file had when it was first saved
            ILookup<string, Hg.FileStatus> statusesByFile = statuses.ToLookup(
                status => status.Key,
                status => status.Value,
                StringComparer.OrdinalIgnoreCase
            );
            return files.Any(file =>
                !statusesByFile.Contains(file)
                || statusesByFile[file].Any(status => status != Hg.FileStatus.Clean)
            );
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"Could not read what the latest version has: {ex}");
            return true;
        }
    }
}
