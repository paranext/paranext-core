// Core's copy of the type seam with the closed-source `paratext-bible-send-receive` extension
// (shipped with Paratext 10). It declares the subset of that extension's contract that this
// repository consumes or registers a stub for — commands, network events, and the payload types they
// reference — so core and its bundled extensions can talk to Send/Receive with real types.
//
// Derived from
// https://github.com/paranext/paratext-bible-internal-extensions/blob/4421feebe3f4f88830d74c17bd8e51e602c954fe/src/paratext-bible-send-receive/src/types/paratext-bible-send-receive.d.ts
// When the Send/Receive contract changes, re-sync the parts declared here from that file.
// NOTE: Preserve any types that exist here but not in the upstream file (structural refinements
// added in core before the upstream adopts them). Do not replace the module block wholesale.
// Likewise for declarations that exist in BOTH copies: a re-sync must not downgrade a richer
// declaration here (extra doc detail or type refinements) to a poorer upstream one — merge the
// two, and upstream the improvement instead.
// DELIBERATE DIVERGENCE — do not "restore" these to match upstream on a re-sync. Each is optional
// here because a shipped Paratext 10 build answers without it; making it required turns each
// consumer's `?? fallback` into a lint-flagged unnecessary coalesce, and removing that coalesce
// crashes an older Paratext 10 build on the missing value:
//   * `SyncState.syncingProjectIds` — required in the upstream file above.
//   * `SyncActivitySnapshot.projectIds` and `SyncActivitySnapshot.outcome` — no upstream declaration
//     to diverge from yet; core registers `getSyncActivity` and `onSyncActivityChanged` in every
//     build, but the shape may lag the Paratext 10 patch that reports real activity, and an older
//     Paratext 10 build may omit these two fields, the same way as for the write-gate seam
//     (`getAutoSyncBlocking` / `onSyncWriteLockChanged`).
// Also declared here with no upstream counterpart yet, though not a divergence in optionality:
//   * `isAvailable` — ahead of the Paratext 10 patch that overrides core's answer to it.
//   * `getBookUsfmAtRevision`, `getBooksChangedSince`, `getBookChapterChanges`, `getVerseChanges`,
//     `getRevisionsPage`, `restoreBooks` and `replaceBookText`, the types only they use, and
//     `RevisionInfo.parentRevisionIds` — ahead of an application that implements them.
// `getRevisions`, `getUSFMForRevision` and `getUSFMForBaseVersion` match upstream, plus the
// `@throws` and `@experimental` of the stub that core registers for each.
//
// Why this lives in `src/@types` and not under an extension's `src/types`:
//
// - This folder is a `typeRoots` entry for core and for every bundled extension, so one copy here
//   is ambient in all of this repo's TypeScript programs (see `src/@types/react-19-compat`, which
//   uses the same mechanism). A copy under one extension's `src` is only in that extension's own
//   program, which is how this repo previously ended up with two drifting copies.
// - Extension repos developed against core (including `paratext-bible-internal-extensions` itself)
//   list core's `extensions/src` — but not core's `src/@types` — in their `typeRoots`. Anything
//   send-receive declared in a core extension's advertised types file (e.g.
//   `platform-get-resources.d.ts`) therefore merges into the Send/Receive extension's own program,
//   where it collides with the authoritative declarations (duplicate identifiers for the module's
//   types, TS2717 for any command whose signature drifts). Declaring the seam here keeps it out of
//   those programs entirely.

declare module 'paratext-bible-send-receive' {
  /**
   * Overall resulting state of the S/R performed on a project
   *
   * - `succeeded` = S/R succeeded with no particulars of other statuses
   * - `initialSend` = S/R succeeded. This was the first time this project was sent and created on the
   *   server
   * - `initialReceive` = S/R succeeded. This was the first time this project was received on this
   *   computer
   * - `failed` = S/R failed with no particulars of other statuses
   * - `notUpgraded` = S/R failed. A PT7 project was not able to be upgraded to a PT9 project. An
   *   administrator must upgrade it
   * - `projectVersionUpgraded` = S/R sort-of failed. The project was upgraded to a higher version of
   *   Paratext. You must update Paratext to open the project
   *
   * For granular detail about what was sent/received, see {@link ResultChangeStatus} and
   * {@link ResultInfo.resultStatuses}.
   */
  export type ResultStatus =
    | 'succeeded'
    | 'initialSend'
    | 'initialReceive'
    | 'failed'
    | 'notUpgraded'
    | 'projectVersionUpgraded';

  /**
   * Granular change-tracking status for a single S/R result. Supplements (does not replace)
   * {@link ResultStatus} on {@link ResultInfo.resultStatus}.
   *
   * Exactly one send-axis value applies (`sentChanges` or `noChangesToSend`) and exactly one
   * receive-axis value applies (`receivedChanges` or `noChangesReceived`), so two values appear in
   * {@link ResultInfo.resultStatuses} simultaneously when both axes are present.
   *
   * - `sentChanges` = S/R sent ≥1 non-merge revision
   * - `receivedChanges` = S/R received ≥1 revision (RevisionsReceived.Count > 0)
   * - `noChangesToSend` = S/R sent no non-merge revisions
   * - `noChangesReceived` = S/R received no revisions (RevisionsReceived is empty)
   *
   * @experimental The set of values in this type may change
   */
  export type ResultChangeStatus =
    | 'sentChanges'
    | 'receivedChanges'
    | 'noChangesToSend'
    | 'noChangesReceived';

  /** Base information common to multiple types of revisions */
  type RevisionBase = {
    id: string;
    commitTimeStamp: string;
  };

  /** Information about a project revision from S/R */
  export type RevisionInfo = RevisionBase & {
    /** User who made this revision */
    userName: string;
    /** Summary comment on the revision */
    revisionComment?: string;
    /**
     * List of users who made the direct parent revisions. More than one parent indicates this is a
     * merge revision
     */
    parentRevisionUserNames: string[];
    /**
     * Ids of the direct parent revisions, first parent first; empty for a revision with no parent.
     * Absent when a parent is not known, and from an application that does not report it. Appears
     * in the revisions of sync results.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    parentRevisionIds?: string[];
    fileChangesInfo: FileChangesInfo;
  };

  /** Map of project file types to a list of file changes of that type. */
  export type FileChangesInfo = { [projectFileType in ProjectFileType]?: FileChangeInfo[] };

  /**
   * Types of files that are considered part of a Paratext project
   *
   * - `notAProjectFile` = File is not used by the project
   * - `autocorrect` = Autocorrect.txt
   * - `bookNames` = BookNames.xml
   * - `books` = Any file containing book text
   * - `canons` = Canons.xml
   * - `denials` = Denials.xml (or the legacy Denials{projectName}.xml)
   * - `figures` = Any file in the figures directory
   * - `hyphenation` = hyphenatedWords.txt
   * - `interlinear` = Any file name that starts with "Interlinear_"
   * - `languageSettings` = Any file with an LDML extension (or the legacy LDS extension)
   * - `lexicon` = Lexicon.xml or WordAnalyses.xml
   * - `moduleSpecifications` = Any file in the Modules directory
   * - `notes` = Any file name that starts with "Notes_" (or the legacy "Comments_")
   * - `noteTags` = CommentTags.xml
   * - `noteLanguages` = NoteLanguages.xml
   * - `paratextUpdate` = ParatextVersionForUsers.xml
   * - `passages` = ParallelPassageStatus.xml
   * - `pluginData` = PluginDataMergeKeys.xml or any file in the pluginData directory
   * - `projectUpdate` = ProjectUpdates.xml
   * - `progress` = ProjectProgress.xml
   * - `propertiesAndSettings` = Settings.xml (or the legacy SSF file)
   * - `renderings` = TermRenderings.xml (or the legacy RenderingAuxiliaryInfo.xml or
   *   BiblicalTerms{projectName}.xml)
   * - `rolesPermissions` = ProjectUserAccess.xml (or the legacy ProjectUsers.xml or
   *   ProjectUserFields.xml)
   * - `rubyGlosses` = RubyGlosses.xml
   * - `savedFilters` = Any file in the CustomFilters directory
   * - `sharedFiles` = Any file in the shared directory
   * - `spelling` = SpellingStatus.xml
   * - `statusCheckBoxes` = DerivedTranslationStatus.xml
   * - `studyBibleAdditions` = StudyBibleAdditions.xml
   * - `studyBibleAdditionBooks` = Book files in the Additions folder
   * - `stylesheet` = Any file with an STY extension
   * - `terms` = Any file name that ends with "BiblicalTerms"
   * - `versification` = Any file with a VRS extension
   * - `unspecified` = Any other project file
   * - `xmlResourceProject` = Xml Resource project file
   * - `autoreplace` = Autoreplace.txt
   */
  export type ProjectFileType =
    | 'notAProjectFile'
    | 'autocorrect'
    | 'bookNames'
    | 'books'
    | 'canons'
    | 'denials'
    | 'figures'
    | 'hyphenation'
    | 'interlinear'
    | 'languageSettings'
    | 'lexicon'
    | 'moduleSpecifications'
    | 'notes'
    | 'noteTags'
    | 'noteLanguages'
    | 'paratextUpdate'
    | 'passages'
    | 'pluginData'
    | 'projectUpdate'
    | 'progress'
    | 'propertiesAndSettings'
    | 'renderings'
    | 'rolesPermissions'
    | 'rubyGlosses'
    | 'savedFilters'
    | 'sharedFiles'
    | 'spelling'
    | 'statusCheckBoxes'
    | 'studyBibleAdditions'
    | 'studyBibleAdditionBooks'
    | 'stylesheet'
    | 'terms'
    | 'versification'
    | 'unspecified'
    | 'xmlResourceProject'
    | 'autoreplace';

  export type FileChangeInfo = {
    /**
     * Which Scripture book number is associated with the file changed. Positive number if this is a
     * {@link ProjectFileType} "books" or "studyBibleAdditionBooks" change. 0 if some other type
     */
    bookNum: number;
    /**
     * Whether the change to the file has been undone by another revision that happened later.
     *
     * Note: Because we weren't storing the information needed for this calculation until Paratext
     * 7.6, there is no real guarantee that this change has not been undone even if this comes back
     * as false.
     */
    wasUndone: boolean;
  };

  /** Information about a project revision conflict from S/R */
  export type ConflictInfo = RevisionBase & {
    numConflicts: number;
  };

  /** Information about what happened during a S/R on a project. Used to report results to the user */
  export type ResultInfo = {
    id: string;
    name: string;
    fullName: string;
    language: string;
    resultStatus: ResultStatus;
    revisionsSent: RevisionInfo[];
    revisionsReceived: RevisionInfo[];
    conflictsInfo: ConflictInfo[];
    /** Additional information provided in some cases when a S/R fails */
    failureMessage?: string;
    /**
     * Granular change-tracking statuses ({@link ResultChangeStatus}); multiple can apply, e.g., sent
     * AND received
     *
     * @experimental The set of possible statuses may change
     */
    resultStatuses?: ResultChangeStatus[];
    /** Total conflict count computed by C# */
    conflictCount?: number;
  };

  /**
   * Map of results for running S/R on projects to display in the S/R results dialog.
   *
   * Maps project id to {@link ResultInfo} for that project id
   */
  export type ResultsInfo = { [projectId: string]: ResultInfo };

  /**
   * All information about a Send/Receive operation on a number of projects necessary for displaying
   * the results
   */
  export type ResultsData = {
    /** DateTimeOffset of when the S/R was performed */
    sendReceiveDate: string;
    resultsInfo: ResultsInfo;
    /**
     * Non-fatal warnings from secondary operations (e.g. connected-resource scans, DBL installs)
     * that did not prevent the primary S/R from completing. Includes warning-level alerts captured
     * from ParatextData during the sync.
     */
    warnings?: string[];
    /**
     * Unexpected error conditions from secondary operations that likely indicate a program error
     * but did not prevent the primary S/R from completing. Includes error-level alerts captured
     * from ParatextData during the sync.
     */
    errors?: string[];
  };

  /**
   * Event payload emitted by the `paratextBibleSendReceive.onDidRequestProjectSelection` network
   * event
   */
  export type ProjectSelectionRequestEvent = {
    /**
     * The projects `openSendReceive` ensured are ticked in the sync projects dialog's saved
     * selection, whether newly ticked or already ticked
     */
    projectIds: string[];
  };

  /** Event payload emitted by the `paratextBibleSendReceive.onSyncStateChanged` network event */
  export type SyncProgressEvent = {
    /**
     * Whether any sync is running as of this event.
     *
     * `true` does NOT mean "a sync just started". It is also emitted when one claim releases while
     * another still holds — i.e. when the set of syncing projects SHRANK — so the projects covered
     * can change while this stays `true` and the set never passes through "not syncing". A consumer
     * naming what is syncing must therefore re-read {@link SyncState.syncingProjectIds} on every
     * `true` event and must not carry the previous set forward while that read is in flight, or it
     * will name a project that has already stopped.
     */
    isSyncing: boolean;
  };

  /**
   * Snapshot of Send/Receive activity returned by `paratextBibleSendReceive.getSyncState`. Lets a
   * consumer that mounts mid-sync (or after a renderer reload) seed its state instead of waiting
   * for the next `onSyncStateChanged` event, which may not arrive for the rest of the sync.
   *
   * Reflects the syncs requested through `paratextBibleSendReceive.requestSync`. Syncs that call
   * the dotnet `syncProjects`/`sendReceiveProjects` commands directly (core's Simple-mode startup
   * and shutdown tasks) do not appear here, so treat this as best-effort rather than ground truth;
   * use `paratextBibleSendReceive.onSyncActivityChanged` to see every path. See
   * `adr-toolbar-sync-status-is-local` and `adr-sync-queue-one-run-at-a-time` in
   * `.context/standards/Architecture-Decisions.md`.
   */
  export type SyncState = {
    /** Whether any sync is running right now */
    isSyncing: boolean;
    /** Results of the last COMPLETED sync, if one has completed this session */
    lastResults?: ResultsData;
    /**
     * Project ids of the last COMPLETED sync (the one {@link SyncState.lastResults} describes). A
     * sync that failed before producing results does not update this, so a consumer pairing it with
     * `lastResults` always sees a matching request/results pair.
     *
     * NOT the projects of a sync currently running — for that see
     * {@link SyncState.syncingProjectIds}. While `isSyncing` is `true` this still describes the
     * PREVIOUS sync, so labelling an in-progress sync with it names the wrong projects.
     */
    lastRequestedProjectIds: string[];
    /**
     * The latest completed result for each project synced through this extension's wrappers this
     * session. Syncs core runs directly (startup, shutdown) are not included. Keyed by
     * `normalizeProjectId(projectId)`; a fresh object is built on every `getSyncState` call. Absent
     * from older Send/Receive extension builds.
     */
    lastResultByProjectId?: Record<string, ResultInfo>;
    /**
     * Project ids of the sync(s) running RIGHT NOW. Empty exactly when `isSyncing` is `false`.
     * Overlapping syncs are unioned.
     *
     * Consumer notes:
     *
     * - A {@link SyncProgressEvent} with `isSyncing: true` may mean the set SHRANK rather than a new
     *   sync starting (see {@link SyncProgressEvent.isSyncing}), so re-read this on every such
     *   event.
     * - Order is claim order and carries no meaning. It can differ between reads of the SAME set — a
     *   project that releases and re-claims moves to the end — so sort before rendering a list that
     *   should stay stable.
     * - A fresh array is built on every `getSyncState` call, so compare by value; an identity check
     *   reports a change on every read.
     *
     * Optional in core's copy only: it was added to the Send/Receive contract after the version
     * shipping in some builds, so a Paratext 10 build predating that change answers `getSyncState`
     * without it. ABSENT means "this build cannot say" and consumers must handle it by falling back
     * to a status that names no projects; PRESENT AND EMPTY means "nothing is syncing", per the
     * invariant above. The two must not be conflated.
     */
    syncingProjectIds?: string[];
  };

  /**
   * Payload emitted by the `paratextBibleSendReceive.onSyncProgress` network event during a sync.
   * Fire-and-forget; subscribers use it to drive progress UI.
   */
  export type SyncProgressDetail = {
    /**
     * Current status text. For determinate progress this is the bare current item (e.g. a project
     * name like "GreekNT"), which the subscriber formats together with the percent; for
     * indeterminate progress it is a complete localized message shown verbatim (e.g.
     * "Reconnecting…").
     */
    progressText: string;
    /** 0–1 fraction; null/undefined ⇒ indeterminate. */
    progressValue?: number | null;
  };

  /**
   * Snapshot of Send/Receive run activity from the dotnet backend, carried by
   * `paratextBibleSendReceive.onSyncActivityChanged` and returned by
   * `paratextBibleSendReceive.getSyncActivity`.
   *
   * Unlike {@link SyncState}, this is derived from the C# sync run marker rather than the state
   * behind `getSyncState`, so it covers EVERY sync path — including callers that reach the dotnet
   * `syncProjects`/`sendReceiveProjects` commands directly and do not appear in `SyncState`
   * (`main/startup-tasks.ts`, `main/shutdown-tasks.ts`). That is what makes a Simple-mode startup
   * sync visible.
   *
   * Every build registers both surfaces (`getSyncActivity` and `onSyncActivityChanged`), but only a
   * Paratext 10 build carries the run bracket that reports real activity. A plain Platform.Bible
   * build only ever reports the idle baseline, and an older Paratext 10 build may omit `projectIds`
   * and `outcome`.
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type SyncActivitySnapshot = {
    /** Whether a sync run currently owns the backend's exclusive-sync state. */
    isSyncing: boolean;
    /**
     * The projects the running sync covers, once known.
     *
     * Empty while `isSyncing` is `true` on the scheduled path before the backend resolves its merge
     * set — the set is genuinely not yet determined, so a consumer must render "syncing, projects
     * unknown" rather than reading empty as "nothing is syncing". Always empty when `isSyncing` is
     * `false`.
     *
     * Optional for the same reason as {@link SyncState.syncingProjectIds}: a build predating the
     * field answers without it, so a consumer that treats an absent value as "not yet known" reads
     * every build correctly, while one that requires it gets `undefined` where its types promised
     * an array. See the DELIBERATE DIVERGENCE note at the top of this file.
     */
    projectIds?: string[];
    /**
     * DBL entry uids of the resources the running sync will update. Empty when no sync runs.
     *
     * Optional: an implementation that does not report it answers without it, so a consumer treats
     * an absent value as "not named".
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    resourceIds?: string[];
    /**
     * How the most recently completed run in this backend process turned out.
     *
     * ABSENT means "cannot say" and must never be read as either verdict. Three situations produce
     * it, and a consumer handles them identically: a run is in progress (it is always absent while
     * `isSyncing` is `true`), no run has completed since the backend started, or the build predates
     * this field. PRESENT on the snapshot that closes a run and on every later one — events and
     * `getSyncActivity` reads alike — until the next run opens, so a consumer that seeds after a
     * run ended still learns how it went.
     *
     * Optional for the same reason as {@link SyncActivitySnapshot.projectIds}; see the DELIBERATE
     * DIVERGENCE note at the top of this file.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    outcome?: SyncOutcome;
    /**
     * The date of the run {@link SyncActivitySnapshot.outcome} describes, as an ISO 8601 string.
     * Present exactly when `outcome` is.
     *
     * A consumer that also reads {@link SyncState.lastResults} holds two verdicts from different
     * sources, and this is what orders them against that snapshot's `sendReceiveDate`: the newer
     * one describes the sync that just finished, and the older one belongs to a sync it never saw.
     * Without it a consumer can only guess, so treat its absence as "these cannot be ordered" and
     * fall back on something other than a guess.
     *
     * Not necessarily when the run finished. What it guarantees is the ordering: a later run always
     * has a later date, later too than the `sendReceiveDate` of any earlier run's `lastResults`,
     * and for a run `lastResults` also describes it is never later than `sendReceiveDate` — so on a
     * tie, keep `lastResults`, the richer of the two.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    completedAt?: string;
  };

  /**
   * How a completed Send/Receive run turned out, as carried by {@link SyncActivitySnapshot.outcome}.
   *
   * - `succeeded` = the run succeeded for every project it covered, including a run that found
   *   nothing to sync
   * - `failed` = the run did not succeed for at least one project it covered. A run the user
   *   cancelled reports this too, matching how {@link ResultInfo.resultStatus} reports a cancelled
   *   sync as a non-success rather than as a status of its own
   *
   * Deliberately coarse: which projects did not succeed, and why, is in
   * {@link SyncState.lastResults} and the sync status web view. See
   * `adr-sync-activity-outcome-is-coarse` in `.context/standards/Architecture-Decisions.md`.
   *
   * @experimental The set of values in this type may change
   */
  export type SyncOutcome = 'succeeded' | 'failed';

  /**
   * The surface that asks for a sync through `paratextBibleSendReceive.requestSync`.
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type SyncRequestSource =
    | 'home'
    | 'syncDialog'
    | 'syncStatus'
    | 'editor'
    | 'autoSync'
    | 'lockRetry';

  /**
   * Options of `paratextBibleSendReceive.requestSync`.
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type SyncRequestOptions = {
    /**
     * Whether to suppress the progress notification of the run
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    suppressNotification?: boolean;
    /**
     * Whether the run also syncs connected projects and resources (`syncProjects` semantics) rather
     * than only the requested projects (`sendReceiveProjects` semantics)
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    includeConnected?: boolean;
  };

  /**
   * Snapshot of the sync queue, carried identically by the
   * `paratextBibleSendReceive.onSyncQueueChanged` event and the
   * `paratextBibleSendReceive.getSyncQueue` command return.
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type SyncQueueSnapshot = {
    /**
     * Ids of the projects waiting for a later run, in the order they will run. The projects of the
     * run being sent or running are not included, unless they were also asked for again for a later
     * run.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    waitingProjectIds: string[];
    /**
     * Ids of the projects of the run the queue has sent to the backend that the backend has not yet
     * accepted, empty when none. A project of a run moves from waiting to sending to running; a
     * project asked for again while its run is being sent is also listed as waiting, for the later
     * run. A busy refusal puts the run's projects back among the waiting (and the snapshot
     * changes); acceptance makes them running. A run the queue sends again after a busy refusal is
     * not listed here: its projects stay waiting until the backend accepts it, so a streak of
     * retries does not flip them between waiting and sending.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    sendingProjectIds: string[];
    /**
     * Ids of the projects in the run in progress that was requested through the queue, empty when
     * none. A project counts as running once its run is accepted by the backend, not while it is
     * still sending.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    runningProjectIds: string[];
  };

  /**
   * Backend-authoritative snapshot of which projects an automatic Send/Receive is blocking edits on
   * (the wire shape of the C# `SendReceiveBlockState`). Carried identically by both the
   * `paratextBibleSendReceive.onSyncWriteLockChanged` network event and the
   * `paratextBibleSendReceive.getAutoSyncBlocking` command return.
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type SyncWriteLockSnapshot = {
    /** Whether the S/R write gate is currently blocking edits on any project */
    isBlocking: boolean;
    /** Ids of the blocked projects. `isBlocking` false always pairs with an empty array. */
    projectIds: string[];
  };

  /**
   * Backend-authoritative snapshot of the projects that are out of step with the Send/Receive
   * server, in each direction. Carried identically by the
   * `paratextBibleSendReceive.onUnsyncedChangesChanged` event and the
   * `paratextBibleSendReceive.getUnsyncedChanges` command return. A project can appear in both
   * lists.
   *
   * Emitted by core's own `UnsyncedChangesNotifierService`, so every build serves it; only a
   * Paratext 10 build can also detect "committed but unsent" (it alone records the last-synced
   * tip), public Platform.Bible reports uncommitted edits only.
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type UnsyncedChangesSnapshot = {
    /**
     * Projects with local changes this user's next sync would send (⬆️). Normalized (upper-case)
     * ids of the projects whose local repository holds uncommitted edits or local commits made
     * since the last successful sync, and whose current user has a role that may change the
     * project; never a project where the user is an Observer or not a member. Empty when none.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    toSend: string[];
    /**
     * Projects for which the server holds changes not yet received (⬇️). Always empty in public
     * Platform.Bible. Normalized (upper-case) ids. Read from the server periodically rather than
     * live, so it can lag the server: an empty list is not a claim that the server holds nothing
     * new.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    toReceive: string[];
    /**
     * True from the start of a sync until the local recheck and the server lookup that follow its
     * end have both finished. While true, `toSend` and `toReceive` can still describe the moment
     * before the sync. The snapshot that clears it is pushed even when neither list changed. Absent
     * from builds that predate the field; treat absent as `false`.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    isRechecking?: boolean;
  };

  /**
   * Options for `paratextBibleSendReceive.getBookUsfmAtRevision`
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type GetBookUsfmAtRevisionOptions = {
    /**
     * Read the book at the revision's first parent instead. Defaults to `false`.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    parent?: boolean;
  };

  /**
   * Options for `paratextBibleSendReceive.getBooksChangedSince`
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type GetBooksChangedSinceOptions = {
    /**
     * Compare with the revision's first parent instead. Defaults to `false`.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    parent?: boolean;
  };

  /**
   * Result of `paratextBibleSendReceive.getBooksChangedSince`: the numbers of the books that
   * differ, each list in canonical order
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type BooksChangedSince = {
    /**
     * Books in both whose text differs. A book that differs only in its line ends is not listed.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    changed: number[];
    /**
     * Books in the project now but not in the revision
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    added: number[];
    /**
     * Books in the revision but not in the project now
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    deleted: number[];
    /**
     * Those of `changed` and `deleted` that can be read at the revision but not restored:
     * `paratextBibleSendReceive.restoreBooks` answers `bookUnderOtherName` for them
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    underOtherName: number[];
  };

  /**
   * Options for `paratextBibleSendReceive.getBookChapterChanges`
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type GetBookChapterChangesOptions = {
    /**
     * Look for versions that changed this chapter: only they count towards `limit`. The answer
     * holds the versions between them too. Chapter 1 includes what stands before it in the book.
     * Without this, every version in the list counts.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    chapter?: number;
    /**
     * How many versions to look for. Defaults to 20. A value that is not accepted is rejected with
     * `INVALID_ARGUMENT`. An answer can have fewer versions and still have a `next`.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    limit?: number;
    /**
     * Where to go on: the `next` of the page before
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    before?: string;
  };

  /**
   * A version that changed a book, or that has a comment of its own
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type BookVersion = {
    /**
     * Id of the revision, as in {@link RevisionInfo}
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    id: string;
    /**
     * ISO 8601 date and time at which it was saved
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    commitTimeStamp: string;
    /**
     * Name of the user who saved it
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    userName: string;
    /**
     * Comment made when it was saved. Absent when there is none.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    revisionComment?: string;
    /**
     * Numbers of the chapters whose text it changed, compared with the version it was made from, in
     * ascending order. Empty when it did not change the book and is listed for its comment. All
     * chapters, when it added or removed the book.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    chapters: number[];
    /**
     * Whether it joined two lines of work, such as two people's. `chapters` then has only those
     * whose text differs from both. Their edits may just have been joined there, or somebody may
     * have changed the text while joining.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    isMerge: boolean;
    /**
     * Whether the book's text in this version cannot be read. `chapters` is then empty, because it
     * is not known which ones changed: show the version for every chapter. The version after it is
     * compared with the last one that can be read.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    isUnreadable: boolean;
    /**
     * Ids of its nearest ancestors that this command lists for the book, perhaps on a later page.
     * Following them from version to version reaches exactly the listed versions that this one
     * contains.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    listedAncestorIds: string[];
  };

  /**
   * Result of `paratextBibleSendReceive.getBookChapterChanges`: a page of a book's versions
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type BookChapterChanges = {
    /**
     * The versions, newest first by the time at which they were saved. Can be empty although there
     * is a `next`.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    versions: BookVersion[];
    /**
     * What to pass as `before` to go on. Absent when there are no older versions.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    next?: string;
  };

  /**
   * One side of a `getVerseChanges` comparison: a version of the project, the version it was made
   * from, or a text the caller gives, such as what a restore would make.
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type VersionSide =
    | {
        /**
         * Hex id of the version, as `getRevisions` reports it
         *
         * @experimental This field is unstable and may change or disappear without notice
         */
        revisionId: string;
        /**
         * Take the version's first parent instead, the version it was made from. A version with
         * none has no books. Defaults to `false`.
         *
         * @experimental This field is unstable and may change or disappear without notice
         */
        parent?: boolean;
      }
    | {
        /**
         * The book's USFM, or some of its verses (without `\c`, they are in chapter 1)
         *
         * @experimental This field is unstable and may change or disappear without notice
         */
        usfm: string;
      };

  /**
   * Options for `paratextBibleSendReceive.getVerseChanges`
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type GetVerseChangesOptions = {
    /**
     * The earlier side. Leave it out for the project's files now.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    from?: VersionSide;
    /**
     * The later side. Leave it out for the project's files now. One of the two must be given.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    to?: VersionSide;
    /**
     * Only the verses of this chapter (from 1). What comes before chapter 1 is in chapter 1.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    chapter?: number;
    /**
     * Also list the verses that are the same on both sides. Defaults to `false`.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    includeUnchanged?: boolean;
  };

  /**
   * What happened to the whole book between the two sides. A side without the book is the book
   * added or removed, not an error.
   *
   * - `unchanged` = On both sides, with the same verses
   * - `changed` = On both sides, with some verses changed
   * - `added` = Only on the later side
   * - `removed` = Only on the earlier side
   * - `absent` = On neither side
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type BookChangeKind = 'unchanged' | 'changed' | 'added' | 'removed' | 'absent';

  /**
   * What happened to one verse between the two sides
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type VerseChangeKind = 'unchanged' | 'changed' | 'added' | 'removed';

  /**
   * One token of Paratext's own comparison (ParatextData `DiffToken.DiffUsfm`): a run of words, or
   * a marker
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type VerseDiffToken = {
    /**
     * Whether it is on both sides, only on the later one or only on the earlier one
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    op: 'unchanged' | 'added' | 'removed';
    /**
     * The USFM token type: `text`, `verse`, `paragraph`, `character`, `note`, `end`, `milestone`,
     * `milestoneEnd`, `attribute`, `book`, `chapter` or `unknown`
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    type: string;
    /**
     * The marker without its backslash (`f`, `p`, `wj`, `f*` for an `end`); null for text
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    marker: string | null;
    /**
     * The words of a `text` token; for others what Paratext keeps there, such as a note's caller
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    text: string | null;
    /**
     * The token as USFM
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    usfm: string;
  };

  /**
   * One verse of a `getVerseChanges` answer
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type VerseChange = {
    /** @experimental This field is unstable and may change or disappear without notice */
    chapter: number;
    /**
     * Its number as written, such as `4` or `4-5`; `0` for what comes before a chapter's first
     * verse
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    verse: string;
    /** @experimental This field is unstable and may change or disappear without notice */
    kind: VerseChangeKind;
    /**
     * Its USFM on the earlier side; null when it is not there
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    before: string | null;
    /**
     * Its USFM on the later side; null when it is not there
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    after: string | null;
    /**
     * Its words and markers in reading order, each marked unchanged, added or removed
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    tokens: VerseDiffToken[];
  };

  /**
   * Result of `paratextBibleSendReceive.getVerseChanges`
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type BookVerseChanges = {
    /** @experimental This field is unstable and may change or disappear without notice */
    book: BookChangeKind;
    /**
     * The verses that changed, or all of them with `includeUnchanged`, in the later side's order. A
     * verse only the earlier side has comes after the one it followed there.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    verses: VerseChange[];
  };

  /**
   * Filters for `paratextBibleSendReceive.getRevisionsPage`. Every filter given must match.
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type RevisionsFilter = {
    /**
     * Only versions made by one of these people (user names as in `RevisionInfo.userName`)
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    users?: string[];
    /**
     * Only versions that changed, added or deleted one of these books (book numbers, from 1)
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    bookNums?: number[];
    /**
     * Only versions made at or after this instant (ISO 8601). The caller turns local days into
     * instants.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    fromTimestamp?: string;
    /**
     * Only versions made before this instant (ISO 8601)
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    toTimestamp?: string;
    /**
     * Only versions whose comment contains this text, ignoring case
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    text?: string;
  };

  /**
   * Options for `paratextBibleSendReceive.getRevisionsPage`
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type GetRevisionsPageOptions = {
    /**
     * Filters; none means every listed version
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    filter?: RevisionsFilter;
    /**
     * First row to return, counted from the newest matching version (0). Defaults to 0.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    offset?: number;
    /**
     * How many rows at most. Defaults to 100; at most 500.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    limit?: number;
    /**
     * Return the page that contains this version instead of starting at `offset`, so a window can
     * open at a chosen version. Ignored when the version doesn't match the filter.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    aroundRevisionId?: string;
  };

  /**
   * One row of the version list, with what the window needs to draw and follow it
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type RevisionRow = RevisionInfo & {
    /**
     * Books this version added
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    addedBookNums: number[];
    /**
     * Books this version deleted
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    deletedBookNums: number[];
    /**
     * Nearest ancestors that are in the list (merges are left out of it)
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    listedAncestorIds: string[];
  };

  /**
   * Answer of `paratextBibleSendReceive.getRevisionsPage`
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type RevisionsPage = {
    /**
     * Number of listed versions in the project, before filtering
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    total: number;
    /**
     * Number that match the filter
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    matched: number;
    /**
     * Offset of the first row returned (differs from the asked offset when `aroundRevisionId` is
     * used)
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    offset: number;
    /**
     * The rows, newest first
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    rows: RevisionRow[];
    /**
     * Everyone who made a listed version, for the people filter, sorted case-insensitively
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    users: string[];
  };

  /**
   * Options for `paratextBibleSendReceive.restoreBooks`
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type RestoreBooksOptions = {
    /**
     * Restore the books as they were at the revision's first parent, that is, before the revision's
     * changes. Defaults to `false`.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    beforeRevision?: boolean;
  };

  /**
   * How a request to restore books ended. Every status except `restored` and `partiallyRestored`
   * means that no book was restored. Text that was not in the history yet may already have been
   * saved as a version.
   *
   * - `restored` = The books were restored and the result was saved as a new version
   * - `partiallyRestored` = The restore stopped partway and could not be undone. The books in
   *   `bookNums` may hold other text than before; their text from before may be in the version
   *   history
   * - `permissionDenied` = The user is an observer (`bookNums` is empty), or may not edit the books
   *   in `bookNums`
   * - `unsupportedProject` = The app cannot open this kind of project, such as Study Bible Additions,
   *   and so does not change its text
   * - `busy` = A sync, or another operation that excludes one, is running or has not finished. Try
   *   again later
   * - `bookNotInRevision` = The books in `bookNums` did not exist in the target version
   * - `bookUnderOtherName` = The target version has the books in `bookNums` in a form that can be
   *   read but not restored
   * - `projectLocked` = Another part of the app holds the project and did not let go in time
   * - `historyLocked` = Another program holds the project's version history
   * - `timedOut` = Restoring took too long and was stopped
   *
   * @experimental The set of values in this type may change
   */
  export type RestoreBooksStatus =
    | 'restored'
    | 'partiallyRestored'
    | 'permissionDenied'
    | 'unsupportedProject'
    | 'busy'
    | 'bookNotInRevision'
    | 'bookUnderOtherName'
    | 'projectLocked'
    | 'historyLocked'
    | 'timedOut';

  /**
   * Result of `paratextBibleSendReceive.restoreBooks`
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type RestoreBooksResult = {
    /**
     * Whether the books were restored, fully or in part, and if not, why not
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    status: RestoreBooksStatus;
    /**
     * Numbers of the books `status` is about. Empty when it is about the whole project.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    bookNums: number[];
    /**
     * Messages reported while the books were saved and restored, to show or log as they are. Not
     * localized, usually English. Empty when there were none.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    warnings: string[];
  };

  /**
   * What `paratextBibleSendReceive.replaceBookText` does to one book: replace its text, or take it
   * out of the project
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type BookTextReplacement = {
    /**
     * Number of the book. It must be in the project; an empty book is.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    bookNum: number;
    /**
     * The whole book as `getBookUSFM` returned it. Nothing is replaced unless it still is exactly
     * this. Only line ends do not count. For a book whose file is empty, an empty string, although
     * `getBookUSFM` says that it is missing.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    expectedUsfm: string;
  } & (
    | {
        /**
         * The whole book as it is to be, also to change one chapter or verse. An empty one is
         * refused: to take the book out, set `remove` instead.
         *
         * @experimental This field is unstable and may change or disappear without notice
         */
        newUsfm: string;
        remove?: false;
      }
    | {
        newUsfm?: undefined;
        /**
         * Take the book out of the project
         *
         * @experimental This field is unstable and may change or disappear without notice
         */
        remove: true;
      }
  );

  /**
   * Options for `paratextBibleSendReceive.replaceBookText`
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type ReplaceBookTextOptions = {
    /**
     * Comment of the version that has the new text. Without one, the version has no comment.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    comment?: string;
  };

  /**
   * How a request to replace the text of books ended. Every status except `replaced` and
   * `partlyReplaced` means that no book was replaced. Text that was not in the history yet may
   * already have been saved as a version.
   *
   * - `replaced` = The books have the new text. Those that had other text before have it in a version
   *   too. Those that had it already were left alone, so it may not be in any version yet
   * - `partlyReplaced` = It stopped partway and could not be undone, or another program changed a
   *   book right afterwards. The books in `bookNums` may hold other text than before, or a version
   *   since may have the new text. Do not rely on the earlier text, or on what another program
   *   wrote meanwhile, being in the version history: read the books again
   * - `changedSince` = The text of the books in `bookNums` is not `expectedUsfm`. Read them again
   * - `bookMissing` = The books in `bookNums` are not in the project
   * - `bookUnderOtherName` = The books in `bookNums` exist under another name than the project uses,
   *   so one could be taken for the other
   * - `permissionDenied` = The user is an observer (`bookNums` is empty), or may not make this change
   *   to the books in `bookNums`: a chapter that differs is not theirs to edit, or the book, or a
   *   chapter of it, is not theirs to take out
   * - `invalidNewText` = The new text of the books in `bookNums` is not valid for the book, such as
   *   text that does not begin with the book's own `\id`
   * - `unreadableBook` = The books in `bookNums` are not valid text in the project now
   * - `notSaved` = The books in `bookNums` could not be saved in the version history first
   * - `unsupportedProject` = The app cannot open this kind of project, such as Study Bible Additions,
   *   or cannot change its text exactly as given
   * - `busy` = A sync, or another operation that excludes one, is running or has not finished. Try
   *   again later
   * - `projectLocked` = Another part of the app holds the project and did not let go in time
   * - `historyLocked` = Another program holds the project's version history
   * - `timedOut` = It took too long and was stopped
   *
   * @experimental The set of values in this type may change
   */
  export type ReplaceBookTextStatus =
    | 'replaced'
    | 'partlyReplaced'
    | 'changedSince'
    | 'bookMissing'
    | 'bookUnderOtherName'
    | 'permissionDenied'
    | 'invalidNewText'
    | 'unreadableBook'
    | 'notSaved'
    | 'unsupportedProject'
    | 'busy'
    | 'projectLocked'
    | 'historyLocked'
    | 'timedOut';

  /**
   * Result of `paratextBibleSendReceive.replaceBookText`
   *
   * @experimental This type is unstable and may change shape or disappear without notice
   */
  export type ReplaceBookTextResult = {
    /**
     * Whether the books were replaced, fully or in part, and if not, why not
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    status: ReplaceBookTextStatus;
    /**
     * Numbers of the books `status` is about. Empty when it is about the whole project.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    bookNums: number[];
    /**
     * Messages reported while the books were saved and replaced, to show or log as they are. Not
     * localized, usually English. Empty when there were none.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    warnings: string[];
  };
}

declare module 'papi-shared-types' {
  import type {
    BookChapterChanges,
    BooksChangedSince,
    BookTextReplacement,
    BookVerseChanges,
    GetBookChapterChangesOptions,
    GetBooksChangedSinceOptions,
    GetBookUsfmAtRevisionOptions,
    GetRevisionsPageOptions,
    GetVerseChangesOptions,
    ProjectSelectionRequestEvent,
    ReplaceBookTextOptions,
    ReplaceBookTextResult,
    RestoreBooksOptions,
    RestoreBooksResult,
    ResultsData,
    RevisionInfo,
    RevisionsPage,
    SyncActivitySnapshot,
    SyncProgressDetail,
    SyncProgressEvent,
    SyncQueueSnapshot,
    SyncRequestOptions,
    SyncRequestSource,
    SyncState,
    SyncWriteLockSnapshot,
    UnsyncedChangesSnapshot,
  } from 'paratext-bible-send-receive';
  import type { SharedProjectsInfo } from 'platform-scripture';
  import type { SerializedVerseRef } from '@sillsdev/scripture';

  export interface SettingTypes {
    /** Selected project ids in the send receive dialog */
    'paratextBibleSendReceive.selectedProjectIds': string[];
    // This is here because having it in `papi-shared-types` was causing too many conflicts in P10S.
    // The namespace is still `platform` because `derivesFrom` is not implemented yet. We need to
    // implement `derivesFrom` to change the namespace to `paratextBibleSendReceive`.
    /**
     * Absolute file path to Mercurial (hg) executable if not installed in the default location
     * (Windows: `C:/Program Files/Mercurial/hg.exe`; Linux and Mac: `/usr/local/bin/hg`). hg
     * versions 4.3 through 6.1.4 are supported (4.8.2 recommended). Download from
     * https://wiki.mercurial-scm.org/Download
     *
     * Full setup instructions at
     * https://github.com/paranext/paranext/wiki/Set-up-Send-Receive-Functionality
     */
    'platform.hgExecutablePath': string;
  }

  export interface CommandHandlers {
    /**
     * Returns a list of all the Send/Receive-able Paratext projects
     *
     * Note: this command is served from the dotnet process.
     *
     * @returns Paratext projects eligible for Send/Receive
     */
    'paratextBibleSendReceive.getSharedProjects': () => Promise<SharedProjectsInfo>;

    /**
     * Send/Receive Paratext projects
     *
     * Note: this command is served from the dotnet process.
     *
     * The backend runs one Send/Receive at a time and refuses a concurrent call (see the refusals
     * below) before doing any work, so callers whose calls may overlap have to batch the projects
     * into one call or serialize them rather than firing several.
     *
     * Refusals of the sync commands (this one, `paratextBibleSendReceive.syncProjects` and
     * `paratextBibleSendReceive.requestSync`):
     *
     * - `FAILED_PRECONDITION` or `UNAVAILABLE` with a message ending ` (SYNC_BUSY)`: another sync or
     *   backend operation holds the exclusive lock. Retry shortly.
     * - `INTERNAL`: the previous run is not responding. Restart the application.
     * - Any other error is a failure.
     *
     * @param projectIds Ids of projects to send/receive
     * @param suppressNotification When `true`, the caller owns all sync feedback: the dotnet
     *   process skips its progress toast and its failure and role-change toasts (e.g. the open S/R
     *   dialog shows its own progress, Cancel and results). Defaults to `false`.
     * @returns S/R results
     */
    'paratextBibleSendReceive.sendReceiveProjects': (
      projectIds: string[],
      suppressNotification?: boolean,
    ) => Promise<ResultsData>;

    /**
     * Opens the sync status web view and returns its WebView id
     *
     * @returns WebView id for the sync status WebView or `undefined` if not created
     */
    'paratextBibleSendReceive.openSyncStatus': () => Promise<string | undefined>;

    /**
     * Opens the Send/Receive web view (or brings the open one to the front) with the active project
     * ticked in the sync projects dialog
     *
     * @param projectIdsToSelect Projects to tick instead of the active project. Unsupported
     *   projects are skipped
     * @returns WebView id for the Send/Receive WebView or `undefined` if not created
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.openSendReceive': (
      projectIdsToSelect?: string[],
    ) => Promise<string | undefined>;

    /**
     * Returns the current {@link SyncState} so a consumer can seed its sync status on mount rather
     * than waiting for the next `paratextBibleSendReceive.onSyncStateChanged` event — which, for a
     * sync already in progress, has already fired and will not fire again until that sync ends.
     *
     * An in-memory read in the extension host; cheap enough to call on mount and on each state
     * change. Rejects if the Send/Receive extension has not registered its commands yet (a cold
     * start), so callers should keep their existing state on failure rather than assuming idle. A
     * cold-start rejection is not fast — the RPC layer retries a missing handler ten times a second
     * apart before rejecting — so a caller seeding on mount should retry rather than treat one
     * rejection as the final answer.
     *
     * @returns The current {@link SyncState}. Its `syncingProjectIds` may be ABSENT: a Paratext 10
     *   build predating that field answers without it, so treat missing as "the syncing projects
     *   are unknown" rather than as "nothing is syncing" — `isSyncing` is what answers the latter.
     * @throws `PlatformUnimplementedException` when the Send/Receive extension is not part of this
     *   build, which is the case for public Platform.Bible.
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.getSyncState': () => Promise<SyncState>;

    /**
     * Returns the current {@link SyncActivitySnapshot} so a consumer can seed its sync-activity
     * status on mount rather than waiting for the next
     * `paratextBibleSendReceive.onSyncActivityChanged` event.
     *
     * Note: this command is served from the dotnet process. Like
     * {@link CommandHandlers['paratextBibleSendReceive.getAutoSyncBlocking']} and unlike most
     * Send/Receive commands, it is registered by core's own `SyncActivityNotifierService` rather
     * than the extension, so it is answered on plain Platform.Bible too — always an idle snapshot
     * there, since only the Paratext 10 patch carries the run bracket that reports activity.
     *
     * An in-memory read; cheap enough to call on mount and on each state change. The realistic
     * failure mode is a cold-start race: if the dotnet process has not registered the command
     * within main's retry budget (~9s), the request rejects. A caller must keep its existing state
     * on failure rather than reading a rejection as "no sync is running", and should retry rather
     * than treat one rejection as the final answer.
     *
     * @returns The current {@link SyncActivitySnapshot}. Its `outcome`, when present, describes the
     *   most recently completed run even though that run ended before this call — which is what
     *   lets a consumer that seeds late still report how it went. ABSENT is never a verdict; see
     *   {@link SyncActivitySnapshot.outcome}. Core's own implementation runs no syncs, so it always
     *   answers without one.
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.getSyncActivity': () => Promise<SyncActivitySnapshot>;

    /**
     * Whether this build can run Send/Receive. Core's own implementation answers `false`, and the
     * Paratext 10 patch answers `true`. Like `getSyncActivity`, it is registered by core's own
     * service, so plain Platform.Bible answers it too.
     *
     * A rejection means the answer is unknown (for example, the command is not registered yet on a
     * cold start). Do not treat it as `false`; ask again or stay conservative.
     *
     * @returns `true` if this build can run Send/Receive
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.isAvailable': () => Promise<boolean>;

    /**
     * Asks for the given projects to be synced through the sync queue. A run starts when the queue
     * is idle and the backend accepts it; requests that arrive while a run is in progress wait for
     * the following run or runs.
     *
     * An `autoSync` request never re-queues a project that is running or already waiting in the
     * same or a fuller kind; the other sources do not carry that rule. Set
     * `options.includeConnected` to run with `paratextBibleSendReceive.syncProjects` semantics
     * (which also syncs connected projects and resources) rather than `sendReceiveProjects`
     * semantics.
     *
     * @param projectIds Ids of the projects to sync
     * @param source Which surface asks, so the queue can apply the source's rules
     * @param options Optional {@link SyncRequestOptions}
     * @returns The results for the requested ids only, once every one of them has run; if they run
     *   in several runs, the results of all of them are combined. A run-level warning or error is
     *   included only if the request covers the whole run. A project that any waiting connected
     *   request also names runs as a connected run, which also satisfies plain requests for it; a
     *   plain run never satisfies a connected request. An `autoSync` request resolves at once with
     *   no entries for projects that are already running or waiting in the same or a fuller kind.
     *   If only some of the requested ids were removed from the queue before they ran, the request
     *   resolves with the results of the rest. It rejects with a message containing ` (SR_REMOVED)`
     *   only when every requested id was removed before it ran, when the queue was dropped (the app
     *   is quitting or its last window closed), or when the queue is paused (the error crosses the
     *   network as its message only, so the marker is the contract, not the error's type). It
     *   rejects with the run's own error when a run containing a requested id fails. The call can
     *   take minutes: requests wait while another sync is running. A refusal whose message ends
     *   with ` (SYNC_BUSY)` is retried by the queue itself; the caller sees it only after the queue
     *   gave up. If the running sync stops responding the request rejects with the not-responding
     *   error.
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.requestSync': (
      projectIds: string[],
      source: SyncRequestSource,
      options?: SyncRequestOptions,
    ) => Promise<ResultsData>;

    /**
     * Removes projects that are waiting in the sync queue. A project that is already running is not
     * affected; use `paratextBibleSendReceive.cancelSyncPrompt` to stop the running sync. A project
     * of the run being sent (`sendingProjectIds`) is removed only if the backend refuses that run
     * as busy; if the backend accepts it, the project runs. A request whose ids were all removed
     * rejects with a message containing ` (SR_REMOVED)`; one with ids still queued resolves with
     * the results of the rest (see `paratextBibleSendReceive.requestSync`).
     *
     * @param projectIds Ids of the waiting projects to remove
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.removeFromSyncQueue': (projectIds: string[]) => Promise<void>;

    /**
     * Rejects every request waiting in the sync queue and pauses the queue until
     * `paratextBibleSendReceive.resumeSyncQueue`, so no further run starts from it. The promise
     * returned to each dropped project's requester rejects (with the ` (SR_REMOVED)` marker; see
     * `paratextBibleSendReceive.requestSync`), and so do requests made while the queue is paused. A
     * run already in progress is not cancelled; use `paratextBibleSendReceive.cancelSync` for
     * that.
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.dropSyncQueue': () => Promise<void>;

    /**
     * Lifts the pause that `paratextBibleSendReceive.dropSyncQueue` leaves. Requests made after it
     * are queued normally. A no-op when the queue is not paused.
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.resumeSyncQueue': () => Promise<void>;

    /**
     * Re-shows the notification of the sync run in progress with its current text, as the same
     * notification. A no-op when no run is in progress, and when this build has no sync
     * notification.
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.reshowSyncNotification': () => Promise<void>;

    /**
     * Returns the current {@link SyncQueueSnapshot} so a consumer can seed its view of the sync
     * queue on mount rather than waiting for the next `paratextBibleSendReceive.onSyncQueueChanged`
     * event. An in-memory read; a caller keeps its existing state when it rejects.
     *
     * @returns The projects currently waiting for a run, those of the run sent to the backend and
     *   not yet accepted (`sendingProjectIds`), and those of the run in progress
     *   (`runningProjectIds`).
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.getSyncQueue': () => Promise<SyncQueueSnapshot>;

    /**
     * Cancels the running sync. May first ask the user whether to stop it and whether to also drop
     * the projects waiting in the sync queue, so a caller must not assume that a cancel follows.
     *
     * @param notificationId Id of the sync notification whose Cancel was clicked, if any, passed on
     *   to `paratextBibleSendReceive.cancelSync`. Omit it to cancel whatever sync is running.
     * @returns `false` when nothing was cancelled; otherwise `true` once the cancel has been sent
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.cancelSyncPrompt': (
      notificationId?: string | number,
    ) => Promise<boolean>;

    /**
     * Commits changes in the specified project to the version history. Unless `forceCommit` is
     * `true`, will only commit if there are changes/revisions detected.
     *
     * @param projectId Id of the project
     * @param comment Specified comment describing the change/revisions
     * @param forceCommit Whether to force a commit even if there are no changes
     * @returns Whether or not changes were committed
     */
    'paratextBibleSendReceive.commitChanges': (
      projectId: string,
      comment: string,
      forceCommit?: boolean,
    ) => Promise<boolean>;

    /**
     * Commits changes only if it's been a day since the last commit.
     *
     * @param projectId Id of the project
     */
    'paratextBibleSendReceive.commitDaily': (projectId: string) => Promise<void>;

    /**
     * Gets a whole book's USFM as it was at a revision of the project's version history, or at the
     * revision's first parent.
     *
     * @example
     *
     * ```typescript
     * // Genesis as it was before the changes in this revision
     * const usfm = await papi.commands.sendCommand(
     *   'paratextBibleSendReceive.getBookUsfmAtRevision',
     *   projectId,
     *   revision.id,
     *   1,
     *   { parent: true },
     * );
     * ```
     *
     * @param projectId Id of the project
     * @param revisionId Id of the revision (the `id` of a `RevisionInfo`)
     * @param bookNum Number of the book. It need not be in the project now.
     * @param options Optional {@link GetBookUsfmAtRevisionOptions}
     * @returns The book's USFM, or an empty string when the book did not exist there or the
     *   revision has no parent
     * @throws When there is no project with this id. The error has no platform error code.
     * @throws With the platform error code `NOT_FOUND` when the project has no such revision
     * @throws With the platform error code `INVALID_ARGUMENT`, at once, when `bookNum` is not a
     *   book's number
     * @throws `PlatformUnimplementedException` if not running in an application that implements
     *   this command (e.g., Paratext 10)
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.getBookUsfmAtRevision': (
      projectId: string,
      revisionId: string,
      bookNum: number,
      options?: GetBookUsfmAtRevisionOptions,
    ) => Promise<string>;

    /**
     * Compares the books at a revision of the project's version history, or at the revision's first
     * parent, with the project's files as they are now. Text that is not saved as a version yet
     * counts; typing that the editor has not saved yet does not, so ask again when the project's
     * text changes.
     *
     * A book listed under `changed` or `deleted` can be read at that revision. It can also be
     * restored, unless it is in `underOtherName` as well.
     *
     * Only reads, and does not wait for a sync or a restore. While one of them replaces files, the
     * answer can be a mix of before and after, so ask again when it ends.
     *
     * @param projectId Id of the project
     * @param revisionId Id of the revision (the `id` of a `RevisionInfo`)
     * @param options Optional {@link GetBooksChangedSinceOptions}
     * @returns The books that differ. When the revision has no parent and `options.parent` is
     *   `true`, every book in the project is `added`. A book that cannot be recognized at the
     *   revision counts as `added`, or is left out if it has been deleted since.
     * @throws When there is no project with this id. The error has no platform error code.
     * @throws With the platform error code `NOT_FOUND` when the project has no such revision
     * @throws With the platform error code `INVALID_ARGUMENT`, at once, when `revisionId` is empty
     * @throws For a project that the app cannot open, such as Study Bible Additions. The message
     *   ends with `(PROJECT_OPEN_BLOCKED)`.
     * @throws `PlatformUnimplementedException` if not running in an application that implements
     *   this command (e.g., Paratext 10)
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.getBooksChangedSince': (
      projectId: string,
      revisionId: string,
      options?: GetBooksChangedSinceOptions,
    ) => Promise<BooksChangedSince>;

    /**
     * Lists the versions in the project's version history that changed a book, newest first and a
     * page at a time, with the chapters each one changed.
     *
     * Also lists the versions that have a comment but did not change the book. Leaves out those
     * that changed only the book's line ends, and merges that brought no text of their own. A book
     * that is not in the project now can be asked for as well.
     *
     * A version saved between two pages does not shift the later ones. It is on the first page when
     * that is asked for again. When the version history may have changed, start again from there:
     * after a sync, others' versions can belong anywhere in the list.
     *
     * Only reads. Text that is not saved as a version yet does not count.
     *
     * @param projectId Id of the project
     * @param bookNum Number of the book (GEN is 1)
     * @param options Optional {@link GetBookChapterChangesOptions}
     * @returns A page of versions. It has none when the project has no version history.
     * @throws When there is no project with this id. The error has no platform error code.
     * @throws With the platform error code `INVALID_ARGUMENT` when `bookNum`, `options.chapter` or
     *   `options.limit` is out of range
     * @throws With the platform error code `NOT_FOUND` when the history has no version
     *   `options.before`, perhaps no longer
     * @throws With the platform error code `FAILED_PRECONDITION` when the book now, or every
     *   version of it, is stored in a way in which chapters cannot be compared, or when the project
     *   has no valid place for the book
     * @throws With the platform error code `INTERNAL` when reading the history did not finish
     * @throws `PlatformUnimplementedException` if not running in an application that implements
     *   this command (e.g., Paratext 10)
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.getBookChapterChanges': (
      projectId: string,
      bookNum: number,
      options?: GetBookChapterChangesOptions,
    ) => Promise<BookChapterChanges>;

    /**
     * Compares a book's verses between two versions of the project's version history, or a version
     * and the project now (text not yet saved as a version included), word by word as Paratext
     * compares versions. With `from: { revisionId, parent: true }, to: { revisionId }` it is what
     * that version changed. Only reads.
     *
     * @param projectId Id of the project
     * @param bookNum Number of the book, as in GEN = 1. It need not be in the project now.
     * @param options The two sides, and which verses to list
     * @returns What happened to the book, and its verses with their tokens
     * @throws When there is no project with this id. The error has no platform error code.
     * @throws With the platform error code `INVALID_ARGUMENT` for a number that is not a book, a
     *   chapter below 1, both sides left out, or a side that is both or neither of a version and a
     *   text
     * @throws With the platform error code `NOT_FOUND` for a version the project does not have
     * @throws `PlatformUnimplementedException` if not running in an application that implements
     *   this command (e.g., Paratext 10)
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.getVerseChanges': (
      projectId: string,
      bookNum: number,
      options: GetVerseChangesOptions,
    ) => Promise<BookVerseChanges>;

    /**
     * A page of the project's version list, newest first, filtered in the application.
     *
     * @param projectId Id of the project
     * @param options Optional {@link GetRevisionsPageOptions}
     * @returns {@link RevisionsPage}
     * @throws When there is no project with this id. The error has no platform error code.
     * @throws With the platform error code `INVALID_ARGUMENT` when `options.offset` is negative or
     *   `options.limit` is below 1 or above 500
     * @throws With the platform error code `NOT_FOUND` when `options.aroundRevisionId` is not in
     *   the history
     * @throws `PlatformUnimplementedException` if not running in an application that implements
     *   this command (e.g., Paratext 10)
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.getRevisionsPage': (
      projectId: string,
      options?: GetRevisionsPageOptions,
    ) => Promise<RevisionsPage>;

    /**
     * Restores books to how they were at a revision of the project's version history and saves the
     * result as a new version. Text that was not in the history yet may be saved as a version
     * first. A book deleted since comes back.
     *
     * Do not assume that typing that the editor has not saved yet is included: it can be lost when
     * the editor reloads the restored text. Save it before calling this.
     *
     * A user who may not edit every one of the books is refused with `permissionDenied`.
     *
     * Cannot run at the same time as a sync: it answers `busy` while one runs, and a sync requested
     * while it runs may be refused as busy.
     *
     * Editing the project may be paused while it runs, as during a sync. It is not a sync, so
     * `paratextBibleSendReceive.onSyncActivityChanged` need not report it.
     *
     * @example
     *
     * ```typescript
     * const { status, bookNums } = await papi.commands.sendCommand(
     *   'paratextBibleSendReceive.restoreBooks',
     *   projectId,
     *   revision.id,
     *   [1, 2],
     * );
     * if (status === 'partiallyRestored')
     *   logger.error(`Some books may hold other text than before: ${bookNums}`);
     * else if (status !== 'restored')
     *   logger.warn(`No book was restored: ${status} ${bookNums}`);
     * ```
     *
     * @param projectId Id of the project
     * @param revisionId Id of the revision (the `id` of a `RevisionInfo`)
     * @param bookNums Numbers of the books to restore
     * @param options Optional {@link RestoreBooksOptions}
     * @returns Whether the books were restored, fully or in part, and if not, why not. Check
     *   {@link RestoreBooksResult.status}: neither a refusal nor a partial restore rejects.
     * @throws When there is no project with this id. The error has no platform error code.
     * @throws With the platform error code `NOT_FOUND` when the project has no such revision
     * @throws With the platform error code `INVALID_ARGUMENT`, at once and without any effect, when
     *   `bookNums` is empty or holds a number that is not a book's
     * @throws When restoring failed for an unexpected reason. No book was restored then. Text that
     *   was not in the history yet may already have been saved as a version.
     * @throws `PlatformUnimplementedException` if not running in an application that implements
     *   this command (e.g., Paratext 10)
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.restoreBooks': (
      projectId: string,
      revisionId: string,
      bookNums: number[],
      options?: RestoreBooksOptions,
    ) => Promise<RestoreBooksResult>;

    /**
     * Replaces the text of books, or takes books out of the project, only if each of them still has
     * exactly the text that the caller expects, and saves the result as a new version: all of them
     * or none. For undoing a change, or bringing back one chapter or verse. Text that was not in
     * the history yet may be saved as a version first.
     *
     * Do not assume that typing that the editor has not saved yet is noticed: it can be lost when
     * the editor reloads the new text. Save it before calling this, and before reading
     * `expectedUsfm`.
     *
     * The text is written as `setBookUSFM` writes it, which can normalize it. Read the books again
     * to see what was stored.
     *
     * A user needs the right to edit every chapter that differs. Taking a book or a chapter out
     * needs more rights than editing it. A book that the project does not have cannot be added;
     * `paratextBibleSendReceive.restoreBooks` can bring a deleted one back.
     *
     * Cannot run at the same time as a sync, and editing the project may be paused while it runs,
     * as for `paratextBibleSendReceive.restoreBooks`.
     *
     * @example
     *
     * ```typescript
     * const expectedUsfm = await pdp.getBookUSFM(new VerseRef(1, 1, 0));
     * const { status, bookNums } = await papi.commands.sendCommand(
     *   'paratextBibleSendReceive.replaceBookText',
     *   projectId,
     *   [{ bookNum: 1, expectedUsfm, newUsfm: withoutTheChange(expectedUsfm) }],
     *   { comment: 'Undid changes' },
     * );
     * if (status === 'partlyReplaced')
     *   logger.error(`Some books may hold other text than before: ${bookNums}`);
     * else if (status !== 'replaced')
     *   logger.warn(`No book was replaced: ${status} ${bookNums}`);
     * ```
     *
     * @param projectId Id of the project
     * @param books The expected and the new text of each book
     * @param options Optional {@link ReplaceBookTextOptions}
     * @returns Whether the books were replaced, fully or in part, and if not, why not. Check
     *   {@link ReplaceBookTextResult.status}: neither a refusal nor a partial result rejects.
     * @throws When there is no project with this id. The error has no platform error code.
     * @throws With the platform error code `INVALID_ARGUMENT`, at once and without any effect, when
     *   `books` is empty, names a book twice or a number that is not a book's, lacks an
     *   `expectedUsfm`, or has an empty `newUsfm` or none without `remove`, or both; or when a
     *   version cannot hold the comment
     * @throws When it failed for an unexpected reason. No book was replaced then. Text that was not
     *   in the history yet may already have been saved as a version.
     * @throws `PlatformUnimplementedException` if not running in an application that implements
     *   this command (e.g., Paratext 10)
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.replaceBookText': (
      projectId: string,
      books: BookTextReplacement[],
      options?: ReplaceBookTextOptions,
    ) => Promise<ReplaceBookTextResult>;

    /**
     * Accepts a project id, and returns a RevisionInfo[] of all revisions for the given project.
     *
     * @param projectId Id of project to retrieve revisions from
     * @returns RevisionInfo[] of all revisions for project
     * @throws `PlatformUnimplementedException` if not running in an application that implements
     *   this command (e.g., Paratext 10)
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.getRevisions': (projectId: string) => Promise<RevisionInfo[]>;

    /**
     * Accepts a project id, revision id, and verse reference, and returns the string USFM for the
     * given revision at that verse reference.
     *
     * @param projectId Id of project to retrieve text from
     * @param revisionId Specific revision to retrieve text from
     * @param verseRef The reference to retrieve text for
     * @returns USFM for the given revision at the verseRef
     * @throws `PlatformUnimplementedException` if not running in an application that implements
     *   this command (e.g., Paratext 10)
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.getUSFMForRevision': (
      projectId: string,
      revisionId: string,
      verseRef: SerializedVerseRef,
    ) => Promise<string>;

    /**
     * Accepts a project id and the id of the other currently selected revision and returns the
     * string USFM for the baseline version.
     *
     * @param projectId Id of project to retrieve text from
     * @param otherRevisionId Id of the other selected revision to get baseline of
     * @param verseRef The reference to retrieve text for
     * @returns USFM for the baseline at the verseRef
     * @throws `PlatformUnimplementedException` if not running in an application that implements
     *   this command (e.g., Paratext 10)
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.getUSFMForBaseVersion': (
      projectId: string,
      otherRevisionId: string,
      verseRef: SerializedVerseRef,
    ) => Promise<string>;

    /**
     * Syncs projects: sends/receives the given projects, then handles connected resources and
     * projects for the project(s) this call settles on: connected translation projects are
     * sent/received, connected resources are DBL-updated. Connections are followed one level only —
     * connections of connections are not included. Unknown project IDs are skipped.
     *
     * This signature matches this repository's C# stub (`String[]? projectIds`, no return value),
     * which core itself calls with `undefined` — see the cases below for what that actually syncs.
     * The Send/Receive extension's own declaration also returns the S/R results; core does not
     * consume them. Callers MUST NOT assume every shared project is present locally once this
     * resolves, no matter which form `projectIds` took.
     *
     * @param projectIds IDs of the projects to sync. For the omitted/`undefined` forms below, pass
     *   `undefined` explicitly (`syncProjects(undefined)`): a call with no arguments sends no
     *   params, and the dotnet implementation, which gives `projectIds` no default, rejects it.
     *   This declaration types the parameter as required for that reason.
     *
     *   - If provided, each given ID is synced regardless of whether it is already present locally — a
     *       `new` (not yet downloaded) project among them is downloaded, not skipped, though an
     *       implementation may still exclude a given id for reasons outside the caller's control
     *       (e.g., an unsupported project version, or the project being otherwise ineligible).
     *   - If `undefined` and at least one shared project the account knows about is already present
     *       locally (not new), every locally-present shared project is synced; new projects are
     *       left alone.
     *   - If `undefined` and no shared project the account knows about is present locally yet (whether
     *       a genuine first sync, or every previously-local project has since gone missing from
     *       disk), an implementation is expected to try to make at least one project available for
     *       the current user to work in, if the account has one — but may stop short of downloading
     *       every shared project in the account, trading completeness for performance.
     *   - An empty array is a no-op.
     *
     * @param suppressProgressNotification When `true`, the dotnet process does not show its
     *   persistent in-progress toast (the one carrying Cancel) for this sync. Its other
     *   notifications, such as failure and role-change toasts, still show: a caller that passes
     *   this may not appear in `SyncState`, so those toasts are its only failure surface. Narrower
     *   than `sendReceiveProjects`' `suppressNotification`, which also hides the failure and
     *   role-change toasts. Defaults to `false`.
     *
     *   Pass it only when the caller knows the interface mode is `'simple'`: the toolbar sync
     *   indicator is then the sync's persistent surface, and the toast as well would give one sync
     *   two cancellable surfaces. Do not pass it in Power mode (the toast is that mode's only
     *   persistent surface), when the mode is unknown or its read failed (the indicator may not be
     *   mounted, and two surfaces beat none), or while something covers the indicator.
     *
     *   Callers omit the argument rather than passing `false` or `undefined`, and this declaration
     *   types it `true` so neither compiles: an implementation that predates this parameter rejects
     *   a two-argument call, and `undefined` serializes to `null`, which does not bind to the
     *   dotnet `bool`. The current callers are listed in `adr-sync-surface-per-interface-mode`
     *   (`.context/standards/Architecture-Decisions.md`).
     * @throws `PlatformUnimplementedException` if not running in an application that implements
     *   this command (e.g., Paratext 10)
     * @throws When another Send/Receive is already in progress — rejects fail-fast rather than
     *   queuing behind it — and for ordinary failure conditions such as an unregistered user or a
     *   lost server connection.
     */
    'paratextBibleSendReceive.syncProjects': (
      projectIds: string[] | undefined,
      suppressProgressNotification?: true,
    ) => Promise<void>;
    /**
     * Runs the Send/Receive sync scheduled for a session boundary ("On startup/shutdown") for the
     * projects the user scheduled for that boundary. The extension owns the schedule, running the
     * sync, and — on startup only — raising/clearing the block on editing a project while it is
     * syncing; core only triggers it at the corresponding session boundary.
     *
     * Handles its own errors internally and always resolves (never rejects for an internal
     * failure), reporting the outcome via the return value so the triggering side can log it
     * truthfully.
     *
     * @param boundary Which session boundary is being triggered.
     * @returns `'synced'` if a scheduled sync ran and completed, `'failed'` if one ran but did not
     *   complete successfully, or `'skipped'` if nothing ran (nothing scheduled, not due, or
     *   another sync already in progress).
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.runScheduledSessionSync': (
      boundary: 'startup' | 'shutdown',
    ) => Promise<'synced' | 'failed' | 'skipped'>;
    /**
     * Gets all open webview project IDs (or exactly `projectIds` when given) and calls
     * `paratextBibleSendReceive.syncProjects` with them.
     *
     * @param projectIds Sync only these projects (deduplicated) instead of the open editors'
     *   projects
     * @throws `PlatformUnimplementedException` if not running in an application that implements
     *   this command (e.g., Paratext 10)
     */
    'paratextBibleSendReceive.syncOpenProjects': (projectIds?: string[]) => Promise<void>;

    /**
     * Cancels an in-progress sync operation if one is running. The process will finish dealing with
     * the current project/resource and then it will abort. It will not undo what has been done.
     *
     * @param notificationId ID of the notification that triggered this cancel, if any.
     *   Implementations may use this to validate that the cancel is for the expected sync
     *   operation. ABSENT means "cancel whatever sync is in progress" and implementations must
     *   honour it as such: a caller that raised no notification has no id to give, and an
     *   implementation that silently ignored an id-less cancel would leave that caller's UI
     *   reporting a cancel it never performed. Core's toolbar sync popover is such a caller.
     * @throws `PlatformUnimplementedException` if not running in an application that implements
     *   this command (e.g., Paratext 10)
     */
    'paratextBibleSendReceive.cancelSync': (notificationId?: string | number) => Promise<void>;

    /**
     * Breaks (releases) the Send/Receive server lock for each given project and reports per-project
     * success. Recovery for a project whose lock is held by the current user THEMSELVES (this same
     * person on another computer, or a previous interrupted sync). The server only permits breaking
     * a lock you own, so this can never break another user's lock.
     *
     * This is the **server-side repository lock** held on the S/R server — unrelated to the local
     * in-process sync write gate reported by the neighboring
     * `paratextBibleSendReceive.onSyncWriteLockChanged` event /
     * `paratextBibleSendReceive.getAutoSyncBlocking` command.
     *
     * Note: this command is served from the dotnet process.
     *
     * @param projectIds Ids of the projects whose server lock to break. An empty array is a no-op:
     *   it resolves to an empty map without contacting the server. A null array is out of contract
     *   (the type is `string[]`); implementations treat it like the empty array. Null/blank ids are
     *   skipped and omitted from the result map. Ids are trimmed, and case-variant duplicates
     *   collapse to a single upper-cased key (first occurrence wins)
     * @returns Map of project id → whether that project's lock was broken. Keys are upper-cased —
     *   index the map with upper-cased ids. `false` means "not broken", not "attempt failed": an
     *   attempt may not have been made at all (e.g. the request was refused while a sync was in
     *   progress), and a later retry can succeed
     * @throws `PlatformUnimplementedException` if not running in an application that implements
     *   this command (e.g., Paratext 10)
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.breakSyncLock': (
      projectIds: string[],
    ) => Promise<{ [projectId: string]: boolean }>;

    /**
     * Returns the S/R write gate's current {@link SyncWriteLockSnapshot} so subscribers can seed
     * their blocking state on init instead of assuming unblocked (e.g. after a renderer reload
     * during an in-flight sync).
     *
     * Note: this command is served from the dotnet process. Unlike most Send/Receive commands it is
     * registered by core's own `SendReceiveBlockNotifierService` rather than the extension, so it
     * is answered on plain Platform.Bible too (always not-blocking there — only Paratext 10 arms
     * the gate). The realistic failure mode is a cold-start race: if the dotnet process has not
     * registered the command within main's retry budget (~9s), the request rejects — callers should
     * keep their fail-safe not-blocking default, and there is no re-query until PT-4265 lands.
     *
     * @returns The write gate's current snapshot
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.getAutoSyncBlocking': () => Promise<SyncWriteLockSnapshot>;

    /**
     * Returns the current {@link UnsyncedChangesSnapshot} so a consumer can seed on mount rather
     * than waiting for the next `paratextBibleSendReceive.onUnsyncedChangesChanged` event. Served
     * from the dotnet process (registered by core's `UnsyncedChangesNotifierService`); a cold-start
     * rejection must be retried, not read as "nothing is unsynced".
     *
     * `toReceive` is filled only by builds that implement the server lookup (e.g., Paratext 10),
     * which refresh it every few minutes and after each sync, so it can lag the server, and by
     * longer than that while the server cannot be reached. In public Platform.Bible it is always
     * empty.
     *
     * @returns The current {@link UnsyncedChangesSnapshot}
     * @experimental This command is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.getUnsyncedChanges': () => Promise<UnsyncedChangesSnapshot>;
  }

  export interface NetworkEvents {
    /**
     * Fired after `openSendReceive` ensures projects are ticked in the saved selection (newly or
     * already), so an open dialog can sort them to the top
     */
    'paratextBibleSendReceive.onDidRequestProjectSelection': ProjectSelectionRequestEvent;
    /** Emitted whenever a sync starts or ends */
    'paratextBibleSendReceive.onSyncStateChanged': SyncProgressEvent;
    /** Emitted repeatedly during a sync with the current project name or reconnect status */
    'paratextBibleSendReceive.onSyncProgress': SyncProgressDetail;
    /**
     * Emitted by the dotnet process whenever the S/R write gate arms or disarms, carrying the
     * gate's full current {@link SyncWriteLockSnapshot}. Fires for ALL sync types (manual +
     * scheduled + session). The gate only ever arms in Paratext 10 builds — never in plain
     * Platform.Bible, where the only emission is a single not-blocking baseline snapshot each time
     * the backend (re)starts (every build emits that baseline).
     *
     * @experimental This event is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.onSyncWriteLockChanged': SyncWriteLockSnapshot;
    /**
     * Emitted by the dotnet process whenever a sync run starts or ends (the sync run owning the
     * backend's exclusive-sync state), carrying the current {@link SyncActivitySnapshot}. Fires for
     * ALL sync types (manual + scheduled + session + direct command callers). Unlike
     * `onSyncStateChanged`, this covers syncs that reach the dotnet `syncProjects`/
     * `sendReceiveProjects` commands directly and do not appear in `SyncState`.
     *
     * Registered by core's own `SyncActivityNotifierService`, so EVERY build emits it — an idle
     * baseline once per backend (re)start, exactly like `onSyncWriteLockChanged`. Only Paratext 10
     * builds carry the run bracket that reports real activity, so in public Platform.Bible the
     * baseline is all a subscriber ever hears.
     *
     * That baseline fires ONCE PER BACKEND START, not once per subscriber, and this event carries
     * no replay: a subscriber that starts mid-sync has already missed it, and the next thing it
     * hears is the CLOSING snapshot. A consumer that needs to be correct from the moment it starts
     * must seed from `paratextBibleSendReceive.getSyncActivity` rather than subscribing alone.
     *
     * The snapshot that closes a run carries that run's `outcome` on a build that reports one. The
     * next event is the one opening the following run, which carries none — so a consumer wanting
     * to know how the last run went reads it from the closing event or a later `getSyncActivity`
     * call, and never reads the absence on an opening event as a verdict. See
     * {@link SyncActivitySnapshot.outcome}.
     *
     * @experimental This event is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.onSyncActivityChanged': SyncActivitySnapshot;
    /**
     * Emitted whenever the set of projects waiting, sending or running in the sync queue changes,
     * carrying the full current {@link SyncQueueSnapshot}. A project of a run moves from
     * `waitingProjectIds` to `sendingProjectIds` when the queue sends the run, and on to
     * `runningProjectIds` when the backend accepts it, or back to `waitingProjectIds` when the
     * backend refuses it as busy. A run retried after a busy refusal goes from `waitingProjectIds`
     * straight to `runningProjectIds` once accepted. No replay: a subscriber that starts later
     * seeds from `paratextBibleSendReceive.getSyncQueue`.
     *
     * @experimental This event is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.onSyncQueueChanged': SyncQueueSnapshot;
    /**
     * Emitted by the dotnet process whenever either list of out-of-step projects changes, carrying
     * the full current {@link UnsyncedChangesSnapshot}. Also emitted once as a baseline per backend
     * (re)start; no replay, so a consumer seeds from
     * `paratextBibleSendReceive.getUnsyncedChanges`.
     *
     * `toReceive` is filled only by builds that implement the server lookup (e.g., Paratext 10),
     * which refresh it every few minutes and after each sync; a change on the server therefore
     * reaches subscribers on that cadence rather than the moment it is pushed. In public
     * Platform.Bible it is always empty.
     *
     * @experimental This event is unstable and may change or disappear without notice
     */
    'paratextBibleSendReceive.onUnsyncedChangesChanged': UnsyncedChangesSnapshot;
  }
}
