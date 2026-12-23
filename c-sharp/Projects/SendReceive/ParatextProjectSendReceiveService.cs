using System.Collections.Concurrent;
using Paranext.DataProvider.Services;
using Paranext.DataProvider.Users;
using Paratext.Data;
using Paratext.Data.Repository;
using Paratext.Data.Users;
using SIL.Scripture;
using static Paranext.DataProvider.NetworkObjects.Documentation.ExperimentalMethodDocumentation;

namespace Paranext.DataProvider.Projects.SendReceive;

/// <summary>
/// Commands on the papi that handle Send/Receive-related operations
/// </summary>
internal class ParatextProjectSendReceiveService(
    PapiClient papiClient,
    ParatextProjectDataProviderFactory pdpFactory,
    AppInfo appInfo,
    LocalParatextProjects paratextProjects
)
{
    #region Constructors, consts, and fields

    /// <summary>
    /// Request timeout for the long-running Send/Receive commands, carried on the syncProjects,
    /// breakSyncLock, getRevisions, getBookChapterChanges, getRevisionsPage, restoreBooks and
    /// replaceBookText registrations: a whole-project sync is a multi-minute server operation
    /// (clone/pull/push round-trips per project), a lock break makes one potentially ~100s server
    /// call per project (N projects in sequence), and reading or changing the version history of
    /// many books takes as long as it takes, so each can outlive the default 30s papi request
    /// timeout — with that default the caller would give up while the operation is still running
    /// (and succeeding) on the backend.
    /// 0 = deliberately unbounded: no finite budget fits every project count/size, and the only
    /// request a timeout would rescue is a lost response on an otherwise-live socket — a risk every
    /// S/R command shares. Inert in plain Platform.Bible since the stub bodies below throw
    /// immediately, but the registrations already carry it so an application that implements them
    /// inherits the correct timeout.
    /// </summary>
    internal static readonly TimeSpan s_sendReceiveTimeout = TimeSpan.FromSeconds(0); // 0 = no timeout
    #endregion

    #region Public properties and methods

    /// <summary>
    /// Raised whenever this service's sync run bracket opens, resolves its project set, or closes.
    /// Forwarded to the PAPI by <see cref="SyncActivityNotifierService"/>.
    /// <para>
    /// Contract for an implementation that runs syncs: raise this through
    /// <see cref="RaiseSyncActivityChanged"/> at each transition of every run, including runs whose
    /// caller passed <c>suppressProgressNotification</c> — for those that raise no Send/Receive claim
    /// of their own, this is the only signal the toolbar indicator gets. This class's stub sync
    /// bodies run no sync, so on their own they never raise it; the Paratext 10 patch replaces those
    /// bodies and raises it. Do not remove — the patch depends on it.
    /// </para>
    /// <para>
    /// Deliberately derived from the run marker rather than from
    /// <see cref="SendReceiveWriteLock"/>'s block state: the gate's initial arm is suppressed on the
    /// scheduled path, which would leave a Simple-mode startup sync unannounced for its whole
    /// resolution phase.
    /// </para>
    /// </summary>
    public event Action<SyncActivityState>? SyncActivityChanged;

    /// <summary>
    /// The current sync-activity snapshot. Bound directly as the <c>getSyncActivity</c> command
    /// handler and read live by <see cref="SyncActivityNotifierService"/>'s baseline emit, so both
    /// surfaces report present state rather than a cached copy of the last transition.
    /// <para>
    /// This body always reports idle because the stub sync bodies here run no sync. An
    /// implementation that runs syncs replaces it with a locked read of its run state, so that both
    /// surfaces report present state.
    /// </para>
    /// </summary>
    public SyncActivityState GetSyncActivity() => new(false, Array.Empty<string>());

    /// <summary>
    /// Whether <paramref name="scrText"/> holds local changes this user's Send/Receive would send —
    /// see <see cref="UnsyncedChangesRule"/>. Local repository reads only (an <c>hg status</c> and a
    /// tip lookup); never contacts the server. Read by <see cref="UnsyncedChangesTracker"/>.
    /// </summary>
    /// <returns>
    /// <see langword="true"/> when the project has uncommitted changes, or local commits made since
    /// the last successful sync. <see langword="false"/> when it has none, when it is not shared, or
    /// when the current user has no role that may change the project (see remarks).
    /// <see langword="null"/> when the repository cannot be read (no Mercurial, a broken
    /// repository), so the caller can keep its previous answer; the failure is logged once per
    /// project until a later check of that project succeeds.
    /// </returns>
    /// <remarks>
    /// Always <see langword="false"/> when the current user's role cannot change the project (an
    /// Observer, or not a member): Send/Receive neither commits nor sends for such a user
    /// (ParatextData's <c>VersionedText.ShareChanges</c> gates both on
    /// <see cref="PermissionManager.HaveRoleNotObserver"/>), so anything waiting locally, such as
    /// extension data written into the project's <c>shared</c> folder, could never be sent. The
    /// role is read from the project's local user list, while Send/Receive decides from the member
    /// list the server reports; the two can disagree after a role change made only on the server
    /// (see the unsynced-changes ADR).
    /// </remarks>
    public bool? HasUnsyncedLocalChanges(ScrText scrText)
    {
        try
        {
            if (!scrText.IsProjectShared || !scrText.Permissions.HaveRoleNotObserver)
                return false;
            bool hasUnsyncedChanges = ReadUnsyncedLocalChanges(scrText);
            _unsyncedCheckWarned.TryRemove(scrText.Guid.ToString(), out _);
            return hasUnsyncedChanges;
        }
        catch (Exception ex)
        {
            if (_unsyncedCheckWarned.TryAdd(scrText.Guid.ToString(), true))
                Console.Error.WriteLine(
                    $"Could not determine unsynced changes for project {scrText.Name}: {ex.Message}"
                );
            return null;
        }
    }

    private bool ReadUnsyncedLocalChanges(ScrText scrText)
    {
        if (VersioningManager.Get(scrText).HasUncommittedChanges())
            return true;
        string? lastSynced = GetLastSyncedTipId(scrText);
        if (string.IsNullOrEmpty(lastSynced))
            return false;
        return UnsyncedChangesRule.Evaluate(
            true,
            false,
            Hg.Default.GetTipId(scrText.Directory),
            lastSynced
        );
    }

    /// <summary>
    /// Projects whose check failure has been logged and whose checks have not succeeded since.
    /// </summary>
    private readonly ConcurrentDictionary<string, bool> _unsyncedCheckWarned = new();

    /// <summary>
    /// 1 while a server tip lookup failure has been logged and no later lookup has succeeded.
    /// </summary>
    private int _serverTipLookupWarned;

    /// <summary>
    /// Raises <see cref="SyncActivityChanged"/> with <paramref name="snapshot"/>, invoking each
    /// subscriber under its own try/catch.
    /// <para>
    /// The guard is not defensive nicety: the patch raises this from inside <c>finally</c> blocks on
    /// the sync worker, where an exception escaping a subscriber would REPLACE the in-flight sync
    /// failure with the subscriber's error — losing the real diagnosis. Callers are also expected to
    /// snapshot their state under whatever lock guards it and then call this OUTSIDE that lock, since
    /// subscribers do papi sends.
    /// </para>
    /// </summary>
    protected void RaiseSyncActivityChanged(SyncActivityState snapshot)
    {
        Action<SyncActivityState>? handlers = SyncActivityChanged;
        if (handlers is null)
            return;
        foreach (Delegate handler in handlers.GetInvocationList())
        {
            try
            {
                ((Action<SyncActivityState>)handler)(snapshot);
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine($"A {nameof(SyncActivityChanged)} handler threw: {ex}");
            }
        }
    }

    public async Task InitializeAsync()
    {
        // Set up commands on the PAPI
        await Task.WhenAll(
            PapiClient.RegisterRequestHandlerAsync(
                "command:paratextBibleSendReceive.commitChanges",
                CommitChanges
            ),
            PapiClient.RegisterRequestHandlerAsync(
                "command:paratextBibleSendReceive.commitDaily",
                CommitDaily
            ),
            PapiClient.RegisterRequestHandlerAsync(
                "command:paratextBibleSendReceive.getBookUsfmAtRevision",
                GetBookUsfmAtRevision,
                documentation: Create(
                    "Gets a whole book's USFM as it was at a revision of the project's version "
                        + "history. Throws PlatformUnimplementedException in an application "
                        + "that does not implement it.",
                    [
                        Param("projectId", "Id of the project", "string"),
                        Param("revisionId", "Id of the revision", "string"),
                        Param(
                            "bookNum",
                            "Number of the book, which need not be in the project now",
                            "number"
                        ),
                        Param(
                            "options",
                            "Set `parent` to true to read the revision's first parent instead",
                            required: false
                        ),
                    ],
                    ResultOf(
                        "string",
                        "The book's USFM, or an empty string when the book did not exist there"
                    )
                )
            ),
            PapiClient.RegisterRequestHandlerAsync(
                "command:paratextBibleSendReceive.getBooksChangedSince",
                GetBooksChangedSince,
                documentation: Create(
                    "Compares the books at a revision of the project's version history with the "
                        + "project's files as they are now, text not yet saved as a version "
                        + "included. Throws PlatformUnimplementedException in an application "
                        + "that does not implement it.",
                    [
                        Param("projectId", "Id of the project", "string"),
                        Param("revisionId", "Id of the revision", "string"),
                        Param(
                            "options",
                            "Set `parent` to true to compare with the revision's first parent "
                                + "instead",
                            required: false
                        ),
                    ],
                    ResultOf(
                        "object",
                        "Book numbers: `changed` (in both, with other text), `added` (only in the "
                            + "project now), `deleted` (only in the revision) and "
                            + "`underOtherName` (those of `changed` and `deleted` that cannot be "
                            + "restored)"
                    )
                )
            ),
            PapiClient.RegisterRequestHandlerAsync(
                "command:paratextBibleSendReceive.getBookChapterChanges",
                GetBookChapterChanges,
                s_sendReceiveTimeout,
                documentation: Create(
                    "Lists the versions in the project's version history that changed a book, "
                        + "newest first and a page at a time, with the chapters each one "
                        + "changed. Throws PlatformUnimplementedException in an application "
                        + "that does not implement it.",
                    [
                        Param("projectId", "Id of the project", "string"),
                        Param("bookNum", "Number of the book, as in GEN = 1", "number"),
                        Param(
                            "options",
                            "`chapter`: look for versions that changed this chapter; `limit`: for "
                                + "how many; `before`: the `next` of the page before",
                            required: false
                        ),
                    ],
                    ResultOf(
                        "object",
                        "`versions`, each with `chapters`, and `next` when there can be more"
                    )
                )
            ),
            PapiClient.RegisterRequestHandlerAsync(
                "command:paratextBibleSendReceive.restoreBooks",
                RestoreBooks,
                s_sendReceiveTimeout,
                documentation: Create(
                    "Restores books to how they were at a revision of the project's version "
                        + "history and saves the result as a new version. Text not yet in the "
                        + "history may be saved as a version first. Throws "
                        + "PlatformUnimplementedException in an application that does not "
                        + "implement it.",
                    [
                        Param("projectId", "Id of the project", "string"),
                        Param("revisionId", "Id of the revision", "string"),
                        Param("bookNums", "Numbers of the books to restore", "array"),
                        Param(
                            "options",
                            "Set `beforeRevision` to true to restore the books as they were "
                                + "before the revision instead",
                            required: false
                        ),
                    ],
                    ResultOf(
                        "object",
                        "`status`, which is `restored`, `partiallyRestored` or why no book was "
                            + "restored; `bookNums`, the books the status is about; and `warnings`"
                    )
                )
            ),
            PapiClient.RegisterRequestHandlerAsync(
                "command:paratextBibleSendReceive.replaceBookText",
                ReplaceBookText,
                s_sendReceiveTimeout,
                documentation: Create(
                    "Replaces the text of books, or takes books out, only if each still has "
                        + "exactly the expected text: all of them or none. Saves the result as a "
                        + "new version. Text not yet in the history may be saved as a version "
                        + "first. Throws PlatformUnimplementedException in an application that "
                        + "does not implement it.",
                    [
                        Param("projectId", "Id of the project", "string"),
                        Param(
                            "books",
                            "For each book `bookNum`, `expectedUsfm` (the whole book as "
                                + "getBookUSFM returns it) and either `newUsfm` (the whole book) "
                                + "or `remove` set to true",
                            "array"
                        ),
                        Param(
                            "options",
                            "Set `comment` to give the new version a comment",
                            required: false
                        ),
                    ],
                    ResultOf(
                        "object",
                        "`status`, which is `replaced`, `partlyReplaced` or why no book was "
                            + "replaced; `bookNums`, the books the status is about; and `warnings`"
                    )
                )
            ),
            PapiClient.RegisterRequestHandlerAsync(
                "command:paratextBibleSendReceive.getVerseChanges",
                GetVerseChanges,
                documentation: Create(
                    "Compares a book's verses between two versions of the project's version "
                        + "history, or a version and the project now, word by word as Paratext "
                        + "compares versions. Only reads. Throws PlatformUnimplementedException "
                        + "in an application that does not implement it.",
                    [
                        Param("projectId", "Id of the project", "string"),
                        Param("bookNum", "Number of the book, as in GEN = 1", "number"),
                        Param(
                            "options",
                            "`from` and `to`: the two sides, each a version or a text, or left "
                                + "out for the project now; `chapter`; `includeUnchanged`"
                        ),
                    ],
                    ResultOf(
                        "object",
                        "`book`: what happened to the whole book; `verses`, each with its "
                            + "`tokens` marked unchanged, added or removed"
                    )
                )
            ),
            PapiClient.RegisterRequestHandlerAsync(
                "command:paratextBibleSendReceive.getRevisionsPage",
                GetRevisionsPage,
                s_sendReceiveTimeout,
                documentation: Create(
                    "A page of the project's version list, newest first, filtered in the "
                        + "application. Throws PlatformUnimplementedException in an application "
                        + "that does not implement it.",
                    [
                        Param("projectId", "Id of the project", "string"),
                        Param(
                            "options",
                            "`filter`; `offset` and `limit`; `aroundRevisionId`: the page that "
                                + "holds this version",
                            required: false
                        ),
                    ],
                    ResultOf(
                        "object",
                        "`total`, `matched`, `offset`, `rows` (each a version with the books it "
                            + "added and deleted and its listed ancestors) and `users`"
                    )
                )
            ),
            PapiClient.RegisterRequestHandlerAsync(
                "command:paratextBibleSendReceive.getRevisions",
                GetRevisions,
                s_sendReceiveTimeout,
                documentation: Create(
                    "Lists all the revisions of the project's version history. Throws "
                        + "PlatformUnimplementedException in an application that does not "
                        + "implement it.",
                    [Param("projectId", "Id of the project", "string")],
                    ResultOf("array", "The project's revisions")
                )
            ),
            PapiClient.RegisterRequestHandlerAsync(
                "command:paratextBibleSendReceive.getUSFMForRevision",
                GetUSFMForRevision,
                documentation: Create(
                    "Gets the USFM at a verse reference as it was at a revision of the project's "
                        + "version history. Throws PlatformUnimplementedException in an "
                        + "application that does not implement it.",
                    [
                        Param("projectId", "Id of the project", "string"),
                        Param("revisionId", "Id of the revision", "string"),
                        Param("verseRef", "The reference to get the text for", "object"),
                    ],
                    ResultOf("string", "USFM at the reference")
                )
            ),
            PapiClient.RegisterRequestHandlerAsync(
                "command:paratextBibleSendReceive.getUSFMForBaseVersion",
                GetUSFMForBaseVersion,
                documentation: Create(
                    "Gets the USFM at a verse reference of the baseline version for another "
                        + "selected revision. Throws PlatformUnimplementedException in an "
                        + "application that does not implement it.",
                    [
                        Param("projectId", "Id of the project", "string"),
                        Param("otherRevisionId", "Id of the other selected revision", "string"),
                        Param("verseRef", "The reference to get the text for", "object"),
                    ],
                    ResultOf("string", "USFM of the baseline at the reference")
                )
            ),
            PapiClient.RegisterRequestHandlerAsync(
                "command:paratextBibleSendReceive.syncProjects",
                SyncProjects,
                s_sendReceiveTimeout
            ),
            PapiClient.RegisterRequestHandlerAsync(
                "command:paratextBibleSendReceive.cancelSync",
                CancelSync
            ),
            PapiClient.RegisterRequestHandlerAsync(
                "command:paratextBibleSendReceive.isAvailable",
                IsSendReceiveAvailable,
                documentation: Create(
                    "Whether this build can run Send/Receive. A rejection means the answer is "
                        + "unknown (for example, the command is not registered yet on a cold "
                        + "start). Do not treat it as false; ask again or stay conservative.",
                    [],
                    ResultOf("boolean", "True when this build can run Send/Receive")
                )
            ),
            PapiClient.RegisterRequestHandlerAsync(
                "command:paratextBibleSendReceive.breakSyncLock",
                BreakSyncLock,
                s_sendReceiveTimeout,
                documentation: Create(
                    "Breaks (releases) the Send/Receive server-side repository lock for each given "
                        + "project and reports per-project success. Unrelated to the local "
                        + "in-process sync write gate reported by onSyncWriteLockChanged / "
                        + "getAutoSyncBlocking. Only implemented in Paratext 10; throws "
                        + "PlatformUnimplementedException elsewhere.",
                    [
                        Param(
                            "projectIds",
                            "Ids of the projects whose server lock to break. An empty array is a "
                                + "no-op (empty result, server not contacted).",
                            "array"
                        ),
                    ],
                    ResultOf(
                        "object",
                        "Map of (upper-cased) project id → whether that project's lock was broken"
                    )
                )
            ),
            PapiClient.RegisterRequestHandlerAsync(
                "command:paratextBibleSendReceive.reshowSyncNotification",
                ReshowSyncNotification,
                documentation: Create(
                    "Shows the current Send/Receive progress notification again, with its latest "
                        + "text, under the same id. Does nothing when no sync notification is active.",
                    [],
                    ResultOf("null", "No return value")
                )
            )
        );
    }

    #endregion

    #region Protected properties and methods

    protected PapiClient PapiClient { get; } = papiClient;

    /// <summary>
    /// Whether this build can run Send/Receive.
    /// <para>
    /// Scaffolding: public Platform.Bible runs no Send/Receive, so this stub answers
    /// <see langword="false"/> in Platform.Bible. The Paratext 10 patch replaces the body to answer
    /// <see langword="true"/>. Do not remove — removing it breaks the patch.
    /// </para>
    /// </summary>
    protected internal virtual bool IsSendReceiveAvailable() => false;

    /// <summary>
    /// Shows the current Send/Receive progress notification again.
    /// <para>
    /// Scaffolding: public Platform.Bible shows no sync notification, so this stub does nothing.
    /// The Paratext 10 patch replaces the body. Do not remove — removing it breaks the patch.
    /// </para>
    /// </summary>
    protected internal virtual Task ReshowSyncNotification() => Task.CompletedTask;

    /// <summary>
    /// The local Mercurial tip id recorded after this project's last successful Send/Receive, or
    /// <see langword="null"/> when unknown.
    /// <para>
    /// Scaffolding: public Platform.Bible runs no Send/Receive, so this is always unknown here. The
    /// Paratext 10 patch replaces the body with a lookup in its own record of the local tip at each
    /// project's last successful Send/Receive. Called on background threads while a sync may be
    /// running; an implementation must be safe for that and must not contact the network or run
    /// Mercurial. Do not remove — removing it breaks the patch.
    /// </para>
    /// </summary>
    protected internal virtual string? GetLastSyncedTipId(ScrText scrText) => null;

    /// <summary>
    /// The Send/Receive server's current tip id for each of <paramref name="projects"/>, keyed by
    /// upper-cased project id; a <see langword="null"/> value means the server reported no tip.
    /// <paramref name="projects"/> is never empty and holds only shared projects
    /// (<see cref="ScrText.IsProjectShared"/>).
    /// One batched request. Callers do not start a lookup while a sync is known to be active, but a
    /// sync may start while a lookup runs: the lookup must tolerate that, and a result that
    /// overlapped a sync is superseded by a lookup after that sync ends. It runs unattended on a
    /// timer, so it must not write project data (no project file, setting or license update).
    /// <para>
    /// Scaffolding: public Platform.Bible cannot reach the Send/Receive server, so this returns no
    /// entries here. The Paratext 10 patch replaces the body with the repository source's batched
    /// lookup. Do not remove — removing it breaks the patch.
    /// </para>
    /// </summary>
    protected internal virtual IReadOnlyDictionary<string, string?> GetServerTipIds(
        IReadOnlyCollection<ScrText> projects
    ) => new Dictionary<string, string?>();

    /// <summary>
    /// Whether the Paratext internet setting allows contacting the Send/Receive server — see
    /// <see cref="AllowsServerLookup"/>.
    /// </summary>
    protected internal virtual bool IsInternetUseEnabled() =>
        AllowsServerLookup(InternetAccess.Status, InternetAccess.RawStatus);

    /// <summary>
    /// Whether internet use resolves to enabled (<paramref name="effectiveInternetUse"/>, ParatextData's
    /// <c>InternetAccess.Status</c>) and the saved setting (<paramref name="savedInternetUse"/>,
    /// <c>InternetAccess.RawStatus</c>) does not turn off Send/Receive. Both are needed:
    /// ParatextData resolves a saved <see cref="InternetUse.VpnRequired"/> to enabled outside
    /// sensitive locations, but <see cref="InternetServicesGate"/> refuses Send/Receive for it.
    /// </summary>
    internal static bool AllowsServerLookup(
        InternetUse effectiveInternetUse,
        InternetUse savedInternetUse
    ) =>
        effectiveInternetUse == InternetUse.Enabled
        && !InternetServicesGate.IsBlocked(savedInternetUse);

    /// <summary>
    /// The projects among <paramref name="projects"/> for which the server holds changes not yet
    /// received here — see <see cref="UnreceivedChangesRule"/>. Returns <see langword="null"/> when
    /// the server lookup failed, so a caller can keep its previous answer; logs that failure once
    /// until a later lookup succeeds. Only shared projects are looked up: an unshared project is
    /// never reported, and with none shared no lookup is made and the result is empty.
    /// </summary>
    public IReadOnlyCollection<string>? GetProjectsWithUnreceivedChanges(
        IReadOnlyCollection<ScrText> projects
    )
    {
        ScrText[] sharedProjects = [.. projects.Where(scrText => scrText.IsProjectShared)];
        if (sharedProjects.Length == 0)
            return Array.Empty<string>();

        IReadOnlyDictionary<string, string?> serverTips;
        try
        {
            serverTips = GetServerTipIds(sharedProjects);
        }
        catch (Exception ex)
        {
            if (Interlocked.Exchange(ref _serverTipLookupWarned, 1) == 0)
            {
                Console.Error.WriteLine(
                    $"Could not read server tip ids for the sync-direction indicator: {ex.GetType().Name}: {ex.Message}"
                );
            }
            return null;
        }
        Interlocked.Exchange(ref _serverTipLookupWarned, 0);

        // The implementer chooses the dictionary's comparer; a case-insensitive view keeps a key
        // spelled in another case from silently reading as "no tip".
        var tipsById = new Dictionary<string, string?>(
            serverTips,
            StringComparer.OrdinalIgnoreCase
        );
        var result = new List<string>();
        foreach (ScrText scrText in sharedProjects)
        {
            string id = scrText.Guid.ToString().ToUpperInvariant();
            tipsById.TryGetValue(id, out string? serverTip);
            if (UnreceivedChangesRule.Evaluate(serverTip, GetLastSyncedTipId(scrText)))
                result.Add(id);
        }
        return result;
    }

    // The three properties below are read only by the closed-source Paratext 10 patch,
    // which replaces this class's stub bodies with real implementations. Do not remove them —
    // removing them breaks the patch.
    protected ParatextProjectDataProviderFactory PdpFactory { get; } = pdpFactory;

    protected AppInfo AppInfo { get; } = appInfo;

    // ParatextProjects in particular exists for the patch's shared sync wrapper (the single helper
    // both the manual and the scheduled sync command paths funnel through): core's
    // project-directory watcher is non-recursive and cannot see an in-place Settings.xml metadata
    // rewrite (name/language/editable) landing during a receive, so after a sync that can change
    // the project set or its display metadata the patch must call
    // ParatextProjects.RefreshAndNotifyProjectsChanged() for Home / New Tab / the project picker
    // to refresh (see that method's doc).
    protected LocalParatextProjects ParatextProjects { get; } = paratextProjects;

    #endregion

    #region Protected properties and methods

    /// <summary>
    /// Function to commit a snapshot of the current changes. Without `forceCommit` set to `true`,
    /// will only commit if there are changes/revisions detected.
    /// Exception is thrown if this function is not implemented in the current application or if an
    /// error was encountered committing.
    /// </summary>
    /// <returns>Whether there were changes to commit (if not forcing)</returns>
    protected Boolean CommitChanges(String projectId, String comment, Boolean forceCommit = false)
    {
        throw new PlatformUnimplementedException(
            "This command is unimplemented in Platform.Bible. Must be running Paratext 10 to use this command."
        );
    }

    /// <summary>
    /// Function that only commits if it's been a day since the last commit.
    /// Exception is thrown if this function is not implemented in the current application or if an
    /// error was encountered committing.
    /// </summary>
    protected void CommitDaily(String projectId)
    {
        throw new PlatformUnimplementedException(
            "This command is unimplemented in Platform.Bible. Must be running Paratext 10 to use this command."
        );
    }

    /// <summary>
    /// Gets a whole book's USFM as it was at a revision, or at the revision's first parent.
    /// Exception is thrown if this function is not implemented in the current application. The full
    /// contract is in <c>src/@types/paratext-bible-send-receive/index.d.ts</c>.
    /// </summary>
    /// <param name="projectId">Id of the project</param>
    /// <param name="revisionId">Id of the revision</param>
    /// <param name="bookNum">Number of the book. It need not be in the project now.</param>
    /// <param name="options">Whether to read the revision's first parent instead</param>
    /// <returns>The book's USFM, or an empty string when the book did not exist there or the
    /// revision has no parent</returns>
    protected Task<string> GetBookUsfmAtRevision(
        string projectId,
        string revisionId,
        int bookNum,
        GetBookUsfmAtRevisionOptions? options = null
    )
    {
        // Faults the returned task, for the reason given in BreakSyncLock.
        return Task.FromException<string>(
            new PlatformUnimplementedException(
                $"Command '{nameof(GetBookUsfmAtRevision)}' is not implemented in Platform.Bible. Must be running an application that implements it to use this command."
            )
        );
    }

    /// <summary>
    /// Compares the books at a revision, or at the revision's first parent, with the project's files
    /// as they are now, text not yet saved as a version included.
    /// Exception is thrown if this function is not implemented in the current application. The full
    /// contract is in <c>src/@types/paratext-bible-send-receive/index.d.ts</c>.
    /// </summary>
    /// <param name="projectId">Id of the project</param>
    /// <param name="revisionId">Id of the revision</param>
    /// <param name="options">Whether to compare with the revision's first parent instead</param>
    /// <returns>The books that differ</returns>
    protected Task<BooksChangedSince> GetBooksChangedSince(
        string projectId,
        string revisionId,
        GetBooksChangedSinceOptions? options = null
    )
    {
        return Task.FromException<BooksChangedSince>(
            new PlatformUnimplementedException(
                $"Command '{nameof(GetBooksChangedSince)}' is not implemented in Platform.Bible. Must be running an application that implements it to use this command."
            )
        );
    }

    /// <summary>
    /// Lists the versions that changed a book, newest first and a page at a time, with the chapters
    /// each one changed.
    /// Exception is thrown if this function is not implemented in the current application. The full
    /// contract is in <c>src/@types/paratext-bible-send-receive/index.d.ts</c>.
    /// </summary>
    /// <param name="projectId">Id of the project</param>
    /// <param name="bookNum">Number of the book, which need not be in the project now</param>
    /// <param name="options">Which chapter to look for, how many versions, and where to go on</param>
    /// <returns>A page of versions</returns>
    protected Task<BookChapterChanges> GetBookChapterChanges(
        string projectId,
        int bookNum,
        GetBookChapterChangesOptions? options = null
    )
    {
        return Task.FromException<BookChapterChanges>(
            new PlatformUnimplementedException(
                $"Command '{nameof(GetBookChapterChanges)}' is not implemented in Platform.Bible. Must be running an application that implements it to use this command."
            )
        );
    }

    /// <summary>
    /// Restores books to how they were at a revision and saves the result as a new version.
    /// Exception is thrown if this function is not implemented in the current application. The full
    /// contract is in <c>src/@types/paratext-bible-send-receive/index.d.ts</c>.
    /// </summary>
    /// <param name="projectId">Id of the project</param>
    /// <param name="revisionId">Id of the revision</param>
    /// <param name="bookNums">Numbers of the books to restore. A book deleted since comes
    /// back.</param>
    /// <param name="options">Whether to restore the books as they were before the revision
    /// instead</param>
    /// <returns>Whether the books were restored, fully or in part, and if not, why not (see
    /// <see cref="RestoreBooksStatus"/>)</returns>
    protected Task<RestoreBooksResult> RestoreBooks(
        string projectId,
        string revisionId,
        int[] bookNums,
        RestoreBooksOptions? options = null
    )
    {
        return Task.FromException<RestoreBooksResult>(
            new PlatformUnimplementedException(
                $"Command '{nameof(RestoreBooks)}' is not implemented in Platform.Bible. Must be running an application that implements it to use this command."
            )
        );
    }

    /// <summary>
    /// Replaces the text of books, or takes books out of the project, only if each of them still has
    /// exactly the expected text, and saves the result as a new version: all of them or none.
    /// Exception is thrown if this function is not implemented in the current application. The full
    /// contract is in <c>src/@types/paratext-bible-send-receive/index.d.ts</c>.
    /// </summary>
    /// <param name="projectId">Id of the project</param>
    /// <param name="books">The expected and the new text of each book</param>
    /// <param name="options">The comment of the new version</param>
    /// <returns>Whether the books were replaced, fully or in part, and if not, why not (see
    /// <see cref="ReplaceBookTextStatus"/>)</returns>
    protected Task<ReplaceBookTextResult> ReplaceBookText(
        string projectId,
        BookTextReplacement[] books,
        ReplaceBookTextOptions? options = null
    )
    {
        return Task.FromException<ReplaceBookTextResult>(
            new PlatformUnimplementedException(
                $"Command '{nameof(ReplaceBookText)}' is not implemented in Platform.Bible. Must be running an application that implements it to use this command."
            )
        );
    }

    /// <summary>
    /// Compares a book's verses between two versions, or a version and the project now, word by
    /// word.
    /// Exception is thrown if this function is not implemented in the current application. The full
    /// contract is in <c>src/@types/paratext-bible-send-receive/index.d.ts</c>.
    /// </summary>
    /// <param name="projectId">Id of the project</param>
    /// <param name="bookNum">Number of the book, which need not be in the project now</param>
    /// <param name="options">The two sides, and which verses to list</param>
    /// <returns>What happened to the book, and its verses</returns>
    protected Task<BookVerseChanges> GetVerseChanges(
        string projectId,
        int bookNum,
        GetVerseChangesOptions options
    )
    {
        return Task.FromException<BookVerseChanges>(
            new PlatformUnimplementedException(
                $"Command '{nameof(GetVerseChanges)}' is not implemented in Platform.Bible. Must be running an application that implements it to use this command."
            )
        );
    }

    /// <summary>
    /// Gets a page of the project's version list, newest first, filtered.
    /// Exception is thrown if this function is not implemented in the current application. The full
    /// contract is in <c>src/@types/paratext-bible-send-receive/index.d.ts</c>.
    /// </summary>
    /// <param name="projectId">Id of the project</param>
    /// <param name="options">Filters, and which rows</param>
    /// <returns>The page, as TS <c>RevisionsPage</c>. The C# type is the implementing
    /// application's.</returns>
    protected Task<object> GetRevisionsPage(
        string projectId,
        GetRevisionsPageOptions? options = null
    )
    {
        return Task.FromException<object>(
            new PlatformUnimplementedException(
                $"Command '{nameof(GetRevisionsPage)}' is not implemented in Platform.Bible. Must be running an application that implements it to use this command."
            )
        );
    }

    /// <summary>
    /// Lists all the revisions of the project's version history.
    /// Exception is thrown if this function is not implemented in the current application. The full
    /// contract is in <c>src/@types/paratext-bible-send-receive/index.d.ts</c>.
    /// </summary>
    /// <param name="projectId">Id of the project</param>
    /// <returns>The project's revisions, as TS <c>RevisionInfo[]</c>. The C# type is the
    /// implementing application's.</returns>
    protected Task<object[]> GetRevisions(string projectId)
    {
        return Task.FromException<object[]>(
            new PlatformUnimplementedException(
                $"Command '{nameof(GetRevisions)}' is not implemented in Platform.Bible. Must be running an application that implements it to use this command."
            )
        );
    }

    /// <summary>
    /// Gets the USFM at a verse reference as it was at a revision.
    /// Exception is thrown if this function is not implemented in the current application. The full
    /// contract is in <c>src/@types/paratext-bible-send-receive/index.d.ts</c>.
    /// </summary>
    /// <param name="projectId">Id of the project</param>
    /// <param name="revisionId">Id of the revision</param>
    /// <param name="verseRef">The reference to get the text for</param>
    /// <returns>USFM at the reference</returns>
    protected string GetUSFMForRevision(string projectId, string revisionId, VerseRef verseRef)
    {
        throw new PlatformUnimplementedException(
            $"Command '{nameof(GetUSFMForRevision)}' is not implemented in Platform.Bible. Must be running an application that implements it to use this command."
        );
    }

    /// <summary>
    /// Gets the USFM at a verse reference of the baseline version for another selected revision.
    /// Exception is thrown if this function is not implemented in the current application. The full
    /// contract is in <c>src/@types/paratext-bible-send-receive/index.d.ts</c>.
    /// </summary>
    /// <param name="projectId">Id of the project</param>
    /// <param name="otherRevisionId">Id of the other selected revision</param>
    /// <param name="verseRef">The reference to get the text for</param>
    /// <returns>USFM of the baseline at the reference</returns>
    protected string GetUSFMForBaseVersion(
        string projectId,
        string otherRevisionId,
        VerseRef verseRef
    )
    {
        throw new PlatformUnimplementedException(
            $"Command '{nameof(GetUSFMForBaseVersion)}' is not implemented in Platform.Bible. Must be running an application that implements it to use this command."
        );
    }

    /// <summary>
    /// Syncs the given projects (S/Rs them), then handles connected resources and projects for the
    /// project(s) this call settles on: connected translation projects are S/R'd, connected
    /// resources are DBL-updated. Connections are followed one level only — connections of
    /// connections are not included. Unknown IDs are skipped.
    /// Exception is thrown if this function is not implemented in the current application; if
    /// another Send/Receive is already in progress (rejects fail-fast rather than queuing behind
    /// it); or if an error was encountered syncing.
    /// Callers MUST NOT assume every shared project is present locally once this resolves, no
    /// matter which form <paramref name="projectIds"/> took.
    /// </summary>
    /// <param name="projectIds">
    /// IDs of the projects to sync.
    /// <list type="bullet">
    /// <item>If explicit IDs are given, each one is synced regardless of whether it is already
    /// present locally — a <c>new</c> (not yet downloaded) project among them is downloaded, not
    /// skipped, though an implementation may still exclude a given id for reasons outside the
    /// caller's control (e.g., an unsupported project version, or the project being otherwise
    /// ineligible).</item>
    /// <item>If <see langword="null"/> and at least one shared project the account knows about is
    /// already present locally (not new), every locally-present shared project is synced; new
    /// projects are left alone.</item>
    /// <item>If <see langword="null"/> and no shared project the account knows about is present
    /// locally yet (whether a genuine first sync, or every previously-local project has since gone
    /// missing from disk), an implementation is expected to try to make at least one project
    /// available for the current user to work in, if the account has one — but may stop short of
    /// downloading every shared project in the account, trading completeness for performance.</item>
    /// <item>An empty array is a no-op.</item>
    /// </list>
    /// </param>
    /// <param name="suppressProgressNotification">
    /// When <see langword="true"/>, do not show the persistent in-progress toast (the one carrying
    /// Cancel) for this sync; its other notifications, such as failure and role-change toasts, still
    /// show. Defaults to <see langword="false"/>. When to pass it is part of the TypeScript
    /// contract: see <c>paratextBibleSendReceive.syncProjects</c> in
    /// <c>src/@types/paratext-bible-send-receive/index.d.ts</c>.
    /// In-process C# callers must pass both arguments: <c>PapiClient</c>'s in-process dispatch
    /// (<c>DynamicInvoke</c>) does not fill optional defaults, so only JSON-RPC callers may omit it.
    /// An implementation MUST NOT honor it unless it also raises <see cref="SyncActivityChanged"/>
    /// for the run: the toolbar indicator only sees a claimless sync through that signal, so honoring
    /// the flag without it leaves a Simple-mode sync with no progress surface at all.
    /// </param>
    protected void SyncProjects(String[]? projectIds, bool suppressProgressNotification = false)
    {
#if DEBUG
        // Dev-only placeholder: paranext-core has no S/R impl. PT10 patches the whole method.
        NotificationService.Send(
            PapiClient,
            new("Syncing projects… (dev placeholder)", NotificationSeverity.Info)
            {
                Duration = 3000,
            }
        );
#else
        throw new PlatformUnimplementedException(
            $"Command '{nameof(SyncProjects)}' is not implemented in Platform.Bible. Must be running Paratext 10 to use this command."
        );
#endif
    }

    /// <summary>
    /// Cancels an in-progress sync operation if one is running. The process will finish dealing
    /// with the current project/resource and then it will abort. It will not undo what has been
    /// done.
    /// Exception is thrown if this function is not implemented in the current application.
    /// </summary>
    /// <param name="notificationId">
    /// ID of the notification that triggered this cancel, if any. Implementations may use this to
    /// validate that the cancel is for the expected sync operation. <see langword="null"/> when
    /// not called from a notification (e.g., on app shutdown, or from an ambient status control
    /// that raised no notification of its own). A <see langword="null"/> id means "cancel whatever
    /// sync is in progress" and implementations MUST honour it as such — ignoring an id-less cancel
    /// leaves the caller's UI reporting a cancel that never happened.
    /// </param>
    protected void CancelSync(NotificationId? notificationId = null)
    {
        throw new PlatformUnimplementedException(
            $"Command '{nameof(CancelSync)}' is not implemented in Platform.Bible. Must be running Paratext 10 to use this command."
        );
    }

    /// <summary>
    /// Breaks (releases) the Send/Receive server lock for each given project and reports
    /// per-project success. Recovery for a project whose lock is held by the current user
    /// THEMSELVES (this same person on another computer, or a previous interrupted sync). The
    /// server only permits breaking a lock you own, so this can never break another user's lock.
    /// This is the <b>server-side repository lock</b> held on the S/R server — unrelated to the
    /// local in-process write gate (<see cref="SendReceiveWriteLock"/>) reported by the
    /// neighboring onSyncWriteLockChanged event / getAutoSyncBlocking command.
    /// Exception is thrown if this function is not implemented in the current application.
    /// </summary>
    /// <param name="projectIds">Ids of the projects whose server lock to break. An empty list is
    /// a no-op: the result is an empty map and the server is never contacted.</param>
    /// <returns>Map of (upper-cased) project id → whether that project's lock was broken.</returns>
    protected Task<Dictionary<string, bool>> BreakSyncLock(List<string> projectIds)
    {
        // Deliver the fault through the returned task rather than throwing synchronously, so the
        // stub's fault mode matches the async Paratext 10 implementation that replaces this
        // body (and the method stays async-free, avoiding CS1998).
        return Task.FromException<Dictionary<string, bool>>(
            new PlatformUnimplementedException(
                $"Command '{nameof(BreakSyncLock)}' is not implemented in Platform.Bible. Must be running Paratext 10 to use this command."
            )
        );
    }

    #endregion
}
