using Paranext.DataProvider.Services;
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
    /// Request timeout for the long-running Send/Receive commands, carried on both the syncProjects
    /// and breakSyncLock registrations: a whole-project sync is a multi-minute server operation
    /// (clone/pull/push round-trips per project), and a lock break makes one potentially ~100s
    /// server call per project (N projects in sequence), so either can outlive the default 30s papi
    /// request timeout — with that default the caller would give up while the operation is still
    /// running (and succeeding) on the backend. 0 = deliberately unbounded: no finite budget fits
    /// every project count/size, and the only request a timeout would rescue is a lost response on
    /// an otherwise-live socket — a risk every S/R command shares. Inert in plain Platform.Bible
    /// since the stub bodies below throw immediately, but the registrations already carry it so the
    /// Paratext 10 patch (which fills in the real implementations) inherits the correct
    /// timeout.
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

    /// <summary>
    /// Raised whenever <see cref="GetUnsyncedChanges"/> may answer differently. Forwarded to the
    /// PAPI by <see cref="UnsyncedChangesNotifierService"/>, which re-reads
    /// <see cref="GetUnsyncedChanges"/> on every raise, so the event carries no payload.
    /// <para>
    /// Contract for an implementation that runs syncs: raise this through
    /// <see cref="RaiseUnsyncedChangesChanged"/> whenever either list or
    /// <see cref="UnsyncedChangesState.IsRechecking"/> changes. Public Platform.Bible runs no
    /// Send/Receive, so nothing raises it here. Do not remove — the Paratext 10 patch depends on it.
    /// </para>
    /// </summary>
    public event Action? UnsyncedChangesChanged;

    /// <summary>
    /// The projects with changes waiting in each sync direction. Bound as the
    /// <c>getUnsyncedChanges</c> command handler and re-read on every
    /// <see cref="UnsyncedChangesChanged"/>, so both surfaces report present state.
    /// <para>
    /// Always <see cref="UnsyncedChangesState.Empty"/> here: public Platform.Bible runs no
    /// Send/Receive, so no project has changes waiting in either direction. An implementation that
    /// runs syncs overrides it. It is called on any thread, concurrently with raises, so an override
    /// must answer from present state without waiting for a sync. Do not remove — the Paratext 10
    /// patch depends on it.
    /// </para>
    /// <para>
    /// What callers rely on: ids and the projects that may be listed follow
    /// <see cref="UnsyncedChangesState"/>, and a project with unsent local changes is listed
    /// promptly after its last write. The switch-to-Power sync waits only a short grace period for a
    /// project to be listed before it skips sending.
    /// </para>
    /// </summary>
    public virtual UnsyncedChangesState GetUnsyncedChanges() => UnsyncedChangesState.Empty;

    /// <summary>
    /// Raises <see cref="UnsyncedChangesChanged"/>, invoking each subscriber under its own
    /// try/catch so a failing subscriber cannot break the caller, for the same reason as
    /// <see cref="RaiseSyncActivityChanged"/>. Call it outside any lock the caller holds, since
    /// subscribers do papi sends.
    /// </summary>
    protected void RaiseUnsyncedChangesChanged()
    {
        Action? handlers = UnsyncedChangesChanged;
        if (handlers is null)
            return;
        foreach (Delegate handler in handlers.GetInvocationList())
        {
            try
            {
                ((Action)handler)();
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine($"A {nameof(UnsyncedChangesChanged)} handler threw: {ex}");
            }
        }
    }

    /// <summary>
    /// Starts background work that must not delay startup. <c>Program</c> calls it once, right
    /// after the startup barrier, when the project data providers and every Send/Receive command
    /// are registered.
    /// <para>
    /// Events raised during startup — a write, a sync starting or ending — happen before this
    /// runs, so subscriptions to them must be made earlier, before the barrier; this hook is for
    /// deferred work such as a first scan or a timer.
    /// </para>
    /// <para>
    /// Does nothing here: public Platform.Bible has no Send/Receive background work. Do not remove
    /// — the Paratext 10 patch depends on it.
    /// </para>
    /// </summary>
    public virtual void StartAfterStartupBarrier() { }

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
