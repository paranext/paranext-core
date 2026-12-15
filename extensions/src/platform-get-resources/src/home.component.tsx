import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronsUpDown,
  ChevronUp,
  CloudOff,
  Lock,
  ScrollText,
} from 'lucide-react';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  cn,
  DisabledActionTooltip,
  DropdownMenuItem,
  Label,
  SearchBar,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TOOLTIP_DELAY_MS,
  TooltipProvider,
  TooltipTrigger,
} from 'platform-bible-react';
import type { ProjectMetadata } from '@papi/core';
import type { LanguageStrings, LocalizedStringValue } from 'platform-bible-utils';
import {
  formatReplacementString,
  formatTimeSpan,
  getErrorMessage,
  hasDistinctFullName,
  isLocalizeKey,
  normalizeFullName,
  normalizeProjectId,
  PROJECT_OPEN_BLOCKED_FALLBACK_KEY,
} from 'platform-bible-utils';
import { withoutSyncBusyMarker } from 'platform-bible-utils/experimental';
import type { EditedStatus, SharedProjectsInfo } from 'platform-scripture';
import type { ServerType } from 'paratext-registration';
import { ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { HomeItemDropdownMenu } from './home-item-menu';
import { getRowSyncState, type RowSyncState } from './home-sync-queue.util';
import {
  isShownByProjectResourceFilter,
  ProjectResourceFilter,
  type ProjectResourceFilterOption,
  type ProjectResourceFilterValue,
} from './project-resource-filter.component';

/**
 * Object containing all keys used for localization in this component. If you're using this
 * component in an extension, you can pass it into the useLocalizedStrings hook to easily obtain the
 * localized strings and pass them into the localizedStrings prop of this component
 */
export const HOME_STRING_KEYS = Object.freeze([
  '%general_countOfTotal%',
  '%resources_action%',
  '%resources_activity%',
  '%resources_activity_tooltip%',
  '%resources_clearFilters%',
  '%resources_clearSearch%',
  '%resources_filter_all%',
  '%resources_filterByValue%',
  '%resources_shortNameText%',
  '%resources_fullName%',
  '%resources_get%',
  '%resources_getStarted%',
  '%resources_getStartedDescription%',
  '%resources_getStartedNoItemsDescription%',
  '%resources_getResources%',
  '%resources_items%',
  '%resources_language%',
  '%resources_noProjects%',
  '%resources_noProjectsInstruction%',
  '%resources_noProjectsInstructionWithoutResources%',
  '%resources_noParatextProjectsFound%',
  '%resources_noResourcesFound%',
  '%resources_noSearchResults%',
  '%resources_open%',
  '%resources_otherServer_syncBlocked%',
  '%resources_paratextProjectReadOnly_tooltip%',
  '%resources_paratextProject_tooltip%',
  '%resources_paratextProjects_label%',
  '%resources_resource_tooltip%',
  '%resources_resources_label%',
  '%resources_filterInput_searchPlaceholder%',
  '%resources_searchedFor%',
  '%resources_serverProjectsUnavailable_title%',
  '%resources_serverUnreachable_description%',
  '%resources_serverUnreachable_title%',
  '%resources_syncFailed_title%',
  '%resources_syncFailedProject_format%',
  '%resources_syncWaiting_clickToRemove%',
  '%resources_syncWaiting_label%',
  '%resources_syncWaiting_remove_format%',
  '%resources_sync%',
  '%resources_syncRunning_listLoads%',
] as const);

type HomeLocalizedStringKey = (typeof HOME_STRING_KEYS)[number];
type HomeLocalizedStrings = {
  [localizedHomeKey in HomeLocalizedStringKey]?: LocalizedStringValue;
};

/**
 * What Home knows about the send/receive server's half of the project list.
 *
 * The list Home shows is a merge of two halves, and only one of them can fail — so the component
 * has to be told which of these it is looking at rather than inferring it from an empty merge. A
 * single value rather than a pair of booleans because the states are mutually exclusive: the pairs
 * that do not correspond to any real situation ("failed and still loading", "reached and
 * unreachable") are then unrepresentable rather than merely untested. See
 * `adr-async-hook-state-shape`.
 *
 * - `loading` — an answer is still on its way; the list is not yet worth reading.
 * - `absent` — this build has no send/receive at all, so the local list is the whole truth and there
 *   is no missing half to report.
 * - `loaded` — the server answered; the merged list is complete.
 * - `unreachable` — the server was asked and never answered.
 * - `unavailable` — the server refused for a reason the user can act on (blocked internet access, an
 *   expired registration), which a notification names alongside this.
 * - `unknown` — whether this build even has a server was never established.
 */
export type RemoteProjectsState =
  | 'loading'
  | 'absent'
  | 'loaded'
  | 'unreachable'
  | 'unavailable'
  | 'unknown';

/**
 * Stable empty defaults. A default parameter allocates a fresh value on every render, which would
 * make the merge and sort memos below miss on every keystroke for any caller that omits these —
 * including every build without send/receive, where `sharedProjectsInfo` is absent all session.
 */
const NO_LOCAL_PROJECTS: LocalProjectInfo[] = [];
const NO_SHARED_PROJECTS: SharedProjectsInfo = {};
const NO_ACTIVE_SEND_RECEIVE_PROJECTS: string[] = [];
const NO_WAITING_PROJECTS: readonly string[] = [];
const NO_PROJECT_IDS: ReadonlySet<string> = new Set();

/**
 * How long the "a sync is running" line must stay before a screen reader is told. Longer than the
 * moment the line can flash when a refetch starts just before the sync's closing event arrives.
 */
export const SYNC_RUNNING_ANNOUNCEMENT_DELAY_MS = 1000;

/**
 * How long a row ignores clicks after its own sync state changes. The second click of a
 * double-click lands after the queue has answered the first, on a different button (Get becomes
 * Waiting, Waiting becomes Get); without the window that click would undo the first. A row that is
 * already in a state when Home mounts is settled.
 */
export const ROW_CLICK_SETTLE_MS = 500;
const NO_LOCALIZED_UNSUPPORTED_REASONS: LanguageStrings = {};
const NO_LOCALIZED_SERVER_NAMES: Partial<Record<ServerType, string>> = {};

export type SortConfig = {
  key: 'shortName' | 'fullName' | 'language' | 'activity' | 'action';
  direction: 'ascending' | 'descending';
};

/**
 * The shared tooltip nudges its arrow flush against the content only for top and bottom tooltips;
 * on a side tooltip the arrow is otherwise a whole diamond whose tip pokes into the trigger's
 * text.
 */
const SIDE_TOOLTIP_ARROW_CLASS = 'tw:translate-y-[calc(-50%-1px)]';

/**
 * A tooltip trigger that is a button only so the keyboard can reach it: it looks like the text it
 * wraps, and shows the standard focus ring when focused from the keyboard.
 */
const TOOLTIP_TRIGGER_BUTTON_CLASS =
  'tw:cursor-default tw:rounded-sm tw:text-start tw:outline-hidden tw:focus-visible:ring-2 tw:focus-visible:ring-ring';

/**
 * Short name of the sample project the app installs into an empty projects folder, which the
 * getting-started prompt is about when it is the only item. Only dev (unpackaged) runs install it
 * by default; a new user of a packaged build sees the prompt on the empty Home instead.
 */
const BUNDLED_SAMPLE_PROJECT_SHORT_NAME = 'WEB';

const DEFAULT_SORT_CONFIG: SortConfig = { key: 'language', direction: 'ascending' };

/**
 * Removes the `JSON-RPC Request error (<code>): ` prefix the network layer puts on every backend
 * error. The prefix is transport detail that tells the user nothing; the message after it is the
 * backend's own, already localized. The format is produced by `getJsonRpcRequestErrorMessagePrefix`
 * in `src/shared/data/rpc.model.ts`, which an extension cannot import, so this pattern must change
 * with it. A message that crossed more than one hop carries the prefix once per hop, so every
 * leading copy is removed.
 */
function withoutJsonRpcErrorPrefix(message: string): string {
  return message.replace(/^(?:JSON-RPC Request error \(-?\d+\): )+/, '');
}

/**
 * A last send/receive date as a timestamp, or `undefined` for a row with none. Compared as time,
 * not as text: the backend sends local-offset ISO strings, which sort out of order across a DST
 * change.
 */
function getLastSendReceiveTime(project: MergedProjectInfo): number | undefined {
  if (!project.lastSendReceiveDate) return undefined;
  const time = new Date(project.lastSendReceiveDate).getTime();
  return Number.isNaN(time) ? undefined : time;
}

export type LocalProjectInfo = {
  projectId: string;
  isPublished: boolean;
  /**
   * Absent when the project has no full name. The Full Name column renders it beside a separate
   * short-name column, so mirroring `name` in would print the same text twice across two columns.
   */
  fullName?: string;
  name: string;
  language: string;
  /**
   * The project's `platform.isEditable` setting, as in `ProjectMetadata`: absent means it does not
   * say. Home only calls out an explicit `false`, since the user's role on a project can still make
   * an "editable" one read-only.
   */
  isEditable?: boolean;
  /** Localize key; absent means the project can be opened. See `ProjectMetadata.unsupportedReason`. */
  unsupportedReason?: string;
};

/**
 * Converts project metadata (from `papi.projectLookup.getMetadataForAllProjects`) into the
 * {@link LocalProjectInfo} shape the Home and New Tab web views render, applying the display
 * fallbacks the metadata's optional fields require. Shared so the two web views cannot drift.
 */
export function metadataToLocalProjectInfo(data: ProjectMetadata): LocalProjectInfo {
  return {
    projectId: data.id,
    isPublished: data.isPublished ?? false,
    isEditable: data.isEditable,
    fullName: normalizeFullName(data.fullName),
    name: data.name ?? data.id,
    language: data.language ?? '',
    unsupportedReason: data.unsupportedReason,
  };
}

export type MergedProjectInfo = {
  projectId: string;
  name: string;
  /** Absent when the project has no full name. See {@link LocalProjectInfo.fullName}. */
  fullName?: string;
  language: string;
  isPublished: boolean;
  /** See {@link LocalProjectInfo.isEditable}. */
  isEditable?: boolean;
  isSendReceivable: boolean;
  isLocallyAvailable?: boolean;
  editedStatus?: EditedStatus;
  /**
   * Whether the project has changes to send to the server or to receive from it, per
   * {@link HomeProps.unsyncedProjectIds}.
   */
  hasUnsyncedChanges?: boolean;
  lastSendReceiveDate?: string;
  /** Localize key; absent means the project can be opened. See `ProjectMetadata.unsupportedReason`. */
  unsupportedReason?: string;
  /**
   * The server the project was last seen on when it is not on the connected one. Such a row has no
   * server copy to be out of step with, so it is never marked edited.
   */
  otherServer?: ServerType;
};

/**
 * Whether a project is out of step with the server: the shared-project list reports it as edited
 * (`editedStatus`), or it is in the live set of projects with changes to send or receive. A marked
 * row shows the dot and, when it can be synced, offers Sync before Open. A project last seen on
 * another server is never marked, even with unsynced local changes.
 */
const isEdited = (project: MergedProjectInfo) =>
  !project.otherServer && (project.editedStatus === 'edited' || !!project.hasUnsyncedChanges);

export type HomeProps = {
  /**
   * Object with all localized strings that the Inventory needs to work well across multiple
   * languages. When using this component with Platform.Bible, you can import `HOME_STRING_KEYS`
   * from this library, pass it in to the Platform's localization hook, and pass the localized keys
   * that are returned by the hook into this prop.
   */
  localizedStringsWithLoadingState?: [HomeLocalizedStrings, boolean];
  /**
   * Locales for formatting dates and times. This is used to format the last send/receive date of
   * projects.
   */
  uiLocales?: Intl.LocalesArgument;
  /** Callback function to open the Get Resources dialog. */
  onOpenGetResources?: () => void;
  /**
   * Callback function to open a project or resource. While a returned promise is pending, the
   * item's Open button shows a spinner and further opens of it are ignored. The caller reports its
   * own failures; a rejection only ends the pending state.
   *
   * @param projectId - The ID of the project to open.
   * @param isPublished - Whether the project is a published resource (read-only reference), so the
   *   caller can decide how to open it.
   */
  onOpenProject?: (projectId: string, isPublished: boolean) => void | Promise<unknown>;
  /**
   * Callback function to send/receive a project. May be async; if it rejects, the component shows
   * the error message in a destructive alert. Called for every Get and Sync click, including one
   * made while another sync runs or while this project's own sync runs: the caller queues it.
   *
   * @param projectId - The ID of the project to send/receive.
   */
  onSendReceiveProject?: (projectId: string) => void | Promise<void>;
  /**
   * Callback function to take a waiting project out of the sync queue, called when the user clicks
   * a row that shows it is waiting. The caller reports its own failures; a rejection is ignored.
   *
   * @param projectId - The ID of the waiting project.
   */
  onRemoveFromQueue?: (projectId: string) => void | Promise<void>;
  /**
   * Callback function to open the get started website of platform. Without one, the getting-started
   * prompt is not shown, since its button would do nothing.
   */
  onGetStarted?: () => void;
  /** Whether to show the Get Resources button. */
  showGetResourcesButton?: boolean;
  /** Whether a send/receive operation is in progress. */
  isSendReceiveInProgress?: boolean;
  /**
   * Normalized (upper-cased) IDs of the projects with changes to send or receive, the union of the
   * two sets `paratextBibleSendReceive.getUnsyncedChanges` returns. Listed projects are marked and
   * offer Sync first.
   */
  unsyncedProjectIds?: readonly string[];
  /** Whether loading local projects is in progress. */
  isLoadingLocalProjects?: boolean;
  /**
   * What is known about the send/receive server's half of the list. Drives both the loading gate
   * and the banner: without it, an unreachable server is indistinguishable from a server with no
   * projects on it, and a user who is offline is told their projects do not exist. See
   * {@link RemoteProjectsState} for what each value claims.
   */
  remoteProjectsState?: RemoteProjectsState;
  /**
   * Whether the server's list is known to be coming and is waiting for a running sync to end, as
   * opposed to still waiting for Send/Receive to report whether it is available at all. Only then
   * does the loading spinner say that a sync is the reason. Defaults to `false`.
   */
  isServerListExpectedAfterSync?: boolean;
  /**
   * Which items the type filter starts on. The user can change it from there. The Home web view
   * passes the filter it last showed, which an opener's preset replaces — the title bar's project
   * picker footer asks for `paratextProject`. Unset starts on `all`. Read once, on mount: a later
   * change to it does not move a filter the user may already have changed.
   */
  initialProjectResourceFilter?: ProjectResourceFilterValue;
  /** Called with the new filter each time the user changes it, including through Clear Filters. */
  onProjectResourceFilterChange?: (filter: ProjectResourceFilterValue) => void;
  /** Array of local project information, containing projects and resources. */
  localProjectsInfo?: LocalProjectInfo[];
  /** Object of shared project information, containing projects on the send/receive server. */
  sharedProjectsInfo?: SharedProjectsInfo;
  /** Array of project IDs that are currently being sent/received. */
  activeSendReceiveProjects?: string[];
  /**
   * IDs of the projects waiting in the sync queue for a later run, in any casing. A waiting row
   * shows that it waits, and clicking it calls `onRemoveFromQueue`. Waiting wins over running: a
   * project asked for again while it runs is waiting for its next run.
   */
  waitingProjectIds?: readonly string[];
  /**
   * Whether `waitingProjectIds` is what the queue reported, as opposed to the empty list a caller
   * passes before the queue's first answer. The states the first answer reports count as the ones
   * rows had at mount, so a click right after it is not held back. Defaults to `true`.
   */
  isSyncQueueKnown?: boolean;
  /**
   * Localized text for each `unsupportedReason` key in the list, plus
   * `%project_unsupported_generic%`, which is shown for a reason that is not a key or has no entry.
   * With neither, no reason text is shown.
   */
  localizedUnsupportedReasons?: LanguageStrings;
  /**
   * Localized display name for each server a project can have been last seen on. A server with no
   * entry is shown by its raw name.
   */
  localizedServerNames?: Partial<Record<ServerType, string>>;
  /**
   * Content for the header, e.g. <><HomeIcon
   * size={36}/><CardTitle>{localizedDialogTitleText}</CardTitle></>
   */
  headerContent: ReactNode;
};

/**
 * A component that displays a list of local and remote projects, allowing users to open,
 * synchronize, and manage them. It also provides a button to get more resources.
 *
 * @param {localizedStringsWithLoadingState} - Array of [Object with localized strings for the
 *   component, isLoading].
 * @param {uiLocales} - Locales for formatting dates and times.
 * @param {onOpenGetResources} - Callback function to open the Get Resources dialog.
 * @param {onOpenProject} - Callback function to open a project.
 * @param {onSendReceiveProject} - Callback function to send/receive a project.
 * @param {onRemoveFromQueue} - Callback function to take a waiting project out of the sync queue.
 * @param {onGetStarted} - Callback function to get started with the platform.
 * @param {showGetResourcesButton} - Whether to show the Get Resources button.
 * @param {isSendReceiveInProgress} - Whether a send/receive operation is in progress.
 * @param {isLoadingLocalProjects} - Whether loading local projects is in progress.
 * @param {remoteProjectsState} - What is known about the send/receive server's half of the list.
 * @param {isServerListExpectedAfterSync} - Whether the server's list is waiting for a running sync
 *   to end.
 * @param {initialProjectResourceFilter} - Which items the type filter starts on.
 * @param {onProjectResourceFilterChange} - Called with the new filter each time the user changes
 *   it.
 * @param {localProjectsInfo} - Array of local project information, containing projects and
 *   resources.
 * @param {sharedProjectsInfo} - Object of shared project information, containing projects on the
 *   send/receive server.
 * @param {activeSendReceiveProjects} - Array of project IDs that are currently being sent/received.
 * @param {waitingProjectIds} - IDs of the projects waiting in the sync queue.
 * @param {isSyncQueueKnown} - Whether the queue has reported yet.
 * @param {localizedUnsupportedReasons} - Localized text for each `unsupportedReason` key in the
 *   list, plus `%project_unsupported_generic%` for a reason that cannot be shown itself.
 * @param {localizedServerNames} - Localized name for each server a project was last seen on, shown
 *   in the other-server badge.
 * @param {headerContent} - Content for the header, e.g. <><HomeIcon
 *   size={36}/><CardTitle>{localizedDialogTitleText}</CardTitle></>
 * @returns
 */
export function Home({
  localizedStringsWithLoadingState = [{}, false],
  uiLocales = [],
  onOpenGetResources = () => {},
  onOpenProject = () => {},
  onSendReceiveProject = () => {},
  onRemoveFromQueue = () => {},
  onGetStarted,
  showGetResourcesButton = true,
  isSendReceiveInProgress = false,
  unsyncedProjectIds,
  isLoadingLocalProjects = false,
  remoteProjectsState = 'absent',
  isServerListExpectedAfterSync = false,
  initialProjectResourceFilter = 'all',
  onProjectResourceFilterChange = () => {},
  localProjectsInfo = NO_LOCAL_PROJECTS,
  sharedProjectsInfo = NO_SHARED_PROJECTS,
  activeSendReceiveProjects = NO_ACTIVE_SEND_RECEIVE_PROJECTS,
  waitingProjectIds = NO_WAITING_PROJECTS,
  isSyncQueueKnown = true,
  localizedUnsupportedReasons = NO_LOCALIZED_UNSUPPORTED_REASONS,
  localizedServerNames = NO_LOCALIZED_SERVER_NAMES,
  headerContent,
}: HomeProps) {
  const getLocalizedString = (localizeKey: HomeLocalizedStringKey) => {
    return localizedStringsWithLoadingState[0][localizeKey] ?? localizeKey;
  };
  const isLocalizedStringsLoading = localizedStringsWithLoadingState[1];
  // Ids reach Home from more than one source (the backend's sync activity, the sync queue, the
  // project list), so they are compared in their normalized form.
  const normalizedRunningProjectIds = useMemo(
    () =>
      isSendReceiveInProgress
        ? new Set(activeSendReceiveProjects.map(normalizeProjectId))
        : NO_PROJECT_IDS,
    [isSendReceiveInProgress, activeSendReceiveProjects],
  );
  const normalizedWaitingProjectIds = useMemo(
    () => new Set(waitingProjectIds.map(normalizeProjectId)),
    [waitingProjectIds],
  );
  const getProjectSyncState = (projectId: string) =>
    getRowSyncState(projectId, normalizedRunningProjectIds, normalizedWaitingProjectIds);

  // When each row last changed state, by normalized id. A row with no entry has not changed since
  // Home mounted. Rows that are idle and have not changed are not tracked, so the map stays as
  // small as the set of rows that ever left idle.
  const rowStateSinceRef = useRef(new Map<string, { state: RowSyncState; at: number }>());
  const isFirstRowStateRunRef = useRef(true);
  // A layout effect, so the window starts in the commit that shows the new state: a click cannot
  // reach the new button before the window is recorded.
  useLayoutEffect(() => {
    // Until the queue's first snapshot has arrived, the empty lists are a placeholder, not a state
    // the rows were in; what the snapshot then reports counts as the state Home mounted with.
    if (!isSyncQueueKnown) return;
    const now = performance.now();
    const rowStateSince = rowStateSinceRef.current;
    const trackedIds = new Set([
      ...rowStateSince.keys(),
      ...normalizedRunningProjectIds,
      ...normalizedWaitingProjectIds,
    ]);
    trackedIds.forEach((id) => {
      const state = getRowSyncState(id, normalizedRunningProjectIds, normalizedWaitingProjectIds);
      if (state === (rowStateSince.get(id)?.state ?? 'idle')) return;
      // The first run sees the states Home mounted with, which count as settled.
      rowStateSince.set(id, { state, at: isFirstRowStateRunRef.current ? -Infinity : now });
    });
    isFirstRowStateRunRef.current = false;
  }, [isSyncQueueKnown, normalizedRunningProjectIds, normalizedWaitingProjectIds]);

  /** Whether the row's last state change is far enough back for a click on it to count. */
  const isRowSettled = (projectId: string) => {
    const lastChange = rowStateSinceRef.current.get(normalizeProjectId(projectId));
    return !lastChange || performance.now() - lastChange.at >= ROW_CLICK_SETTLE_MS;
  };
  const actionText: string = getLocalizedString('%resources_action%');
  const activityText: string = getLocalizedString('%resources_activity%');
  const clearFiltersText: string = getLocalizedString('%resources_clearFilters%');
  const clearSearchText: string = getLocalizedString('%resources_clearSearch%');
  const filterAllText: string = getLocalizedString('%resources_filter_all%');
  const filterByValueText: string = getLocalizedString('%resources_filterByValue%');
  const filterInputText: string = getLocalizedString('%resources_filterInput_searchPlaceholder%');
  const shortNameText: string = getLocalizedString('%resources_shortNameText%');
  const fullNameText: string = getLocalizedString('%resources_fullName%');
  const getText: string = getLocalizedString('%resources_get%');
  const getStartedText: string = getLocalizedString('%resources_getStarted%');
  const getStartedDescriptionText: string = getLocalizedString('%resources_getStartedDescription%');
  const getStartedNoItemsDescriptionText: string = getLocalizedString(
    '%resources_getStartedNoItemsDescription%',
  );
  const getResourcesText: string = getLocalizedString('%resources_getResources%');
  const itemsText: string = isLocalizedStringsLoading
    ? ''
    : getLocalizedString('%resources_items%');
  const countOfTotalText: string = getLocalizedString('%general_countOfTotal%');
  const languageText: string = getLocalizedString('%resources_language%');
  const activityTooltipText: string = getLocalizedString('%resources_activity_tooltip%');
  const paratextProjectText: string = getLocalizedString('%resources_paratextProject_tooltip%');
  const paratextProjectReadOnlyText: string = getLocalizedString(
    '%resources_paratextProjectReadOnly_tooltip%',
  );
  const resourceText: string = getLocalizedString('%resources_resource_tooltip%');
  const noProjectsText: string = getLocalizedString('%resources_noProjects%');
  const noProjectsInstructionText: string = getLocalizedString('%resources_noProjectsInstruction%');
  const noProjectsInstructionWithoutResourcesText: string = getLocalizedString(
    '%resources_noProjectsInstructionWithoutResources%',
  );
  const noParatextProjectsFoundText: string = getLocalizedString(
    '%resources_noParatextProjectsFound%',
  );
  const noResourcesFoundText: string = getLocalizedString('%resources_noResourcesFound%');
  const noSearchResultsText: string = getLocalizedString('%resources_noSearchResults%');
  const openText: string = getLocalizedString('%resources_open%');
  const paratextProjectsText: string = getLocalizedString('%resources_paratextProjects_label%');
  const resourcesText: string = getLocalizedString('%resources_resources_label%');
  const searchedForText: string = getLocalizedString('%resources_searchedFor%');
  const syncText: string = getLocalizedString('%resources_sync%');
  const otherServerSyncBlockedFormat: string = getLocalizedString(
    '%resources_otherServer_syncBlocked%',
  );
  // Specific title for failed sync/get attempts — the alert is only shown for that flow, so a
  // contextual title ("Sync failed") communicates what failed better than the generic "Error".
  const syncFailedTitleText: string = getLocalizedString('%resources_syncFailed_title%');
  const syncFailedProjectFormat: string = getLocalizedString(
    '%resources_syncFailedProject_format%',
  );
  const syncWaitingLabelText: string = getLocalizedString('%resources_syncWaiting_label%');
  const syncWaitingClickToRemoveText: string = getLocalizedString(
    '%resources_syncWaiting_clickToRemove%',
  );
  const syncWaitingRemoveFormat: string = getLocalizedString(
    '%resources_syncWaiting_remove_format%',
  );
  const syncRunningListLoadsText: string = getLocalizedString('%resources_syncRunning_listLoads%');
  const serverUnreachableDescriptionText: string = getLocalizedString(
    '%resources_serverUnreachable_description%',
  );

  const isLoading = isLoadingLocalProjects || remoteProjectsState === 'loading';

  /**
   * Title for the banner that says the server half of the list is missing, or `undefined` when
   * there is no missing half to report. `unavailable` gets its own title because the server was
   * reached and refused: the notification beside it names the cause and offers the fix, and a
   * "can't reach the server" title next to it would contradict it and point at the wrong thing.
   */
  let missingServerHalfTitleText: string | undefined;
  if (remoteProjectsState === 'unavailable')
    missingServerHalfTitleText = getLocalizedString('%resources_serverProjectsUnavailable_title%');
  // `unknown` never established that there is a server to reach, which is a weaker claim than
  // `unreachable` — but the user-facing consequence is the same missing half, and the description
  // below ("showing only what is on your computer") is accurate for both.
  else if (remoteProjectsState === 'unreachable' || remoteProjectsState === 'unknown')
    missingServerHalfTitleText = getLocalizedString('%resources_serverUnreachable_title%');

  // Surfaces a business error (e.g. a project locked by another user) when an async action
  // callback rejects, so failures are visible in the UI rather than only logged by the webview.
  // One entry per project, the latest failure of that project, so a failure on one project neither
  // hides nor is hidden by another's.
  const [actionErrors, setActionErrors] = useState<
    { projectId: string; projectName: string; message: string }[]
  >([]);

  const handleSendReceiveProject = async (project: MergedProjectInfo) => {
    const { projectId } = project;
    if (!isRowSettled(projectId)) return;
    const normalizedProjectId = normalizeProjectId(projectId);
    const isOtherProject = (error: { projectId: string }) =>
      normalizeProjectId(error.projectId) !== normalizedProjectId;
    setActionErrors((errors) => errors.filter(isOtherProject));
    try {
      await onSendReceiveProject(projectId);
      // A request that succeeded supersedes a failure an earlier, overlapping request reported.
      setActionErrors((errors) => errors.filter(isOtherProject));
    } catch (e) {
      const message = withoutSyncBusyMarker(withoutJsonRpcErrorPrefix(getErrorMessage(e)));
      setActionErrors((errors) => [
        ...errors.filter(isOtherProject),
        { projectId, projectName: project.name, message },
      ]);
    }
  };

  const handleRemoveFromQueue = async (projectId: string) => {
    if (!isRowSettled(projectId)) return;
    try {
      await onRemoveFromQueue(projectId);
    } catch {
      // The caller reports its own failures; the row keeps showing what the queue says.
    }
  };

  // Items whose open is in flight. An open can take a while (in Simple mode a resource waits for the
  // catalog), so its Open button shows a spinner, and repeat opens are ignored rather than queued.
  // The ref guards against a double-click whose second click lands before the state re-renders.
  const [openingProjectIds, setOpeningProjectIds] = useState<string[]>([]);
  const openingProjectIdsRef = useRef(new Set<string>());

  const handleOpenProject = async (project: MergedProjectInfo) => {
    const { projectId } = project;
    if (openingProjectIdsRef.current.has(projectId)) return;
    openingProjectIdsRef.current.add(projectId);
    setOpeningProjectIds((ids) => [...ids, projectId]);
    try {
      await onOpenProject(projectId, project.isPublished);
    } catch {
      // The caller reports its own failures; this only makes sure the item can be opened again.
    } finally {
      openingProjectIdsRef.current.delete(projectId);
      setOpeningProjectIds((ids) => ids.filter((id) => id !== projectId));
    }
  };

  const mergedProjectInfo: MergedProjectInfo[] = useMemo(() => {
    const newMergedProjectInfo: MergedProjectInfo[] = [];
    if (sharedProjectsInfo) {
      Object.entries(sharedProjectsInfo).forEach(([projectId, sharedProject]) => {
        const localProject = localProjectsInfo?.find((project) => project.projectId === projectId);
        newMergedProjectInfo.push({
          projectId,
          name: sharedProject.name,
          fullName: sharedProject.fullName,
          language: sharedProject.language,
          // Shared (send/receive) projects are not published resources.
          isPublished: false,
          // The server's list says nothing about editability. A downloaded copy has its own
          // setting; one not on this machine yet has none.
          isEditable: localProject?.isEditable,
          isSendReceivable: true,
          isLocallyAvailable: !!localProject,
          editedStatus: sharedProject.editedStatus,
          hasUnsyncedChanges: unsyncedProjectIds?.includes(projectId.toUpperCase()),
          lastSendReceiveDate: sharedProject.lastSendReceiveDate,
          // The server's answer covers a project that is not downloaded yet; the local one covers a
          // server that does not report it. `||` so an empty reason never masks a real one.
          unsupportedReason: sharedProject.unsupportedReason || localProject?.unsupportedReason,
          otherServer: sharedProject.otherServer,
        });
      });
    }
    localProjectsInfo?.forEach((project) => {
      if (
        !newMergedProjectInfo.some((mergedProject) => mergedProject.projectId === project.projectId)
      ) {
        newMergedProjectInfo.push({
          projectId: project.projectId,
          name: project.name,
          fullName: project.fullName,
          language: project.language,
          isPublished: project.isPublished,
          isEditable: project.isEditable,
          isSendReceivable: false,
          isLocallyAvailable: true,
          hasUnsyncedChanges: unsyncedProjectIds?.includes(project.projectId.toUpperCase()),
          unsupportedReason: project.unsupportedReason,
        });
      }
    });

    return newMergedProjectInfo;
  }, [localProjectsInfo, sharedProjectsInfo, unsyncedProjectIds]);

  const [textFilter, setTextFilter] = useState<string>('');
  const [projectResourceFilter, setProjectResourceFilter] = useState<ProjectResourceFilterValue>(
    initialProjectResourceFilter,
  );
  const [sortConfig, setSortConfig] = useState<SortConfig>(DEFAULT_SORT_CONFIG);
  const changeProjectResourceFilter = (filter: ProjectResourceFilterValue) => {
    // Re-picking the checked option would otherwise write the same value through to the web view's
    // state, which saves the layout for nothing.
    if (filter === projectResourceFilter) return;
    setProjectResourceFilter(filter);
    onProjectResourceFilterChange(filter);
  };

  const projectResourceFilterOptions: ProjectResourceFilterOption[] = useMemo(
    () => [
      { key: 'paratextProject', label: paratextProjectsText, icon: ScrollText },
      { key: 'resource', label: resourcesText, icon: BookOpen },
    ],
    [paratextProjectsText, resourcesText],
  );

  const filteredProjects = useMemo(() => {
    if (!mergedProjectInfo) return [];
    return mergedProjectInfo.filter((project) => {
      if (!isShownByProjectResourceFilter(projectResourceFilter, project.isPublished)) return false;
      const filter = textFilter.toLowerCase();
      return (
        (project.fullName ?? '').toLowerCase().includes(filter) ||
        project.name.toLowerCase().includes(filter) ||
        project.language.toLowerCase().includes(filter)
      );
    });
  }, [mergedProjectInfo, textFilter, projectResourceFilter]);

  // Only send/receive rows have an activity, so the column exists only while one is listed.
  const hasActivityColumn = filteredProjects.some((project) => project.isSendReceivable);
  // With the Activity column hidden every listed row is undated, so an Activity sort orders them by
  // its language tie-break. Language is therefore the sort the headers report and toggle from.
  const effectiveSortConfig =
    sortConfig.key === 'activity' && !hasActivityColumn ? DEFAULT_SORT_CONFIG : sortConfig;

  const filteredAndSortedProjects = useMemo(() => {
    // Copied because `sort` works in place and `filteredProjects` is a memoized value.
    return [...filteredProjects].sort((a, b) => {
      switch (effectiveSortConfig.key) {
        case 'shortName':
          if (a.name < b.name) {
            return effectiveSortConfig.direction === 'ascending' ? -1 : 1;
          }
          if (a.name > b.name) {
            return effectiveSortConfig.direction === 'ascending' ? 1 : -1;
          }
          return 0;
        case 'fullName': {
          // A project with no full name sorts as the empty string, so the nameless rows group
          // together at one end rather than sorting by a name the column does not show.
          const aFullName = a.fullName ?? '';
          const bFullName = b.fullName ?? '';
          if (aFullName < bFullName) {
            return effectiveSortConfig.direction === 'ascending' ? -1 : 1;
          }
          if (aFullName > bFullName) {
            return effectiveSortConfig.direction === 'ascending' ? 1 : -1;
          }
          return 0;
        }
        case 'language':
          if (a.language < b.language) {
            return effectiveSortConfig.direction === 'ascending' ? -1 : 1;
          }
          if (a.language > b.language) {
            return effectiveSortConfig.direction === 'ascending' ? 1 : -1;
          }
          return 0;
        case 'activity': {
          // A total order: rows with no activity (never synced, or not send/receive at all) go last
          // in either direction, and ties fall back to language. An undated row must not compare
          // equal to every other row, or the rows around it are left only partly sorted.
          const aTime = getLastSendReceiveTime(a);
          const bTime = getLastSendReceiveTime(b);
          if (aTime !== undefined && bTime === undefined) return -1;
          if (aTime === undefined && bTime !== undefined) return 1;
          if (aTime !== undefined && bTime !== undefined && aTime !== bTime) {
            const timeOrder = aTime < bTime ? -1 : 1;
            return effectiveSortConfig.direction === 'ascending' ? timeOrder : -timeOrder;
          }
          if (a.language < b.language) return -1;
          if (a.language > b.language) return 1;
          return 0;
        }
        case 'action':
          // To be implemented later
          return 0;
        default:
          return 0;
      }
    });
  }, [filteredProjects, effectiveSortConfig]);

  const isTypeFiltered = projectResourceFilter !== 'all';
  // The bundled WEB sample — a project, not the DBL resource that can share its short name — is the
  // only item the type filter lists, and no search hides it.
  const isOnlyWebSampleListed =
    filteredAndSortedProjects.length === 1 &&
    filteredAndSortedProjects[0].name === BUNDLED_SAMPLE_PROJECT_SHORT_NAME &&
    !filteredAndSortedProjects[0].isPublished &&
    mergedProjectInfo.filter((project) =>
      isShownByProjectResourceFilter(projectResourceFilter, project.isPublished),
    ).length === 1;

  // What to say when items exist but none survive the filters. An active type filter is named, with
  // or without a search, since it may be what hid the item searched for — "Nothing found." would
  // tell the user it is not installed. With no type filter, the search is the only explanation.
  const typeFilterEmptyTexts: Record<ProjectResourceFilterValue, string | undefined> = {
    all: undefined,
    paratextProject: noParatextProjectsFoundText,
    resource: noResourcesFoundText,
  };
  const noFilterResultsText = typeFilterEmptyTexts[projectResourceFilter] ?? noSearchResultsText;
  const isAskingForProjects = projectResourceFilter === 'paratextProject';
  const isAskingForResources = projectResourceFilter === 'resource';
  // The two pieces of advice an empty state can give, decided once for every empty state. Get
  // Resources is offered only where its button is on screen and the filter would not hide a
  // resource the moment it arrived. Joining a project is advised only where the filter would not
  // hide that project either, and not while the server half is missing: the user's projects may be
  // on the server Home could not reach.
  const canOfferGetResources = showGetResourcesButton && !isAskingForProjects;
  const canAdviseJoiningProject = !isAskingForResources && !missingServerHalfTitleText;
  // The project advice ends with "or get resources" only where that button is on screen.
  const joinProjectAdviceText = canOfferGetResources
    ? noProjectsInstructionText
    : noProjectsInstructionWithoutResourcesText;
  // Only resources are installed and the user asked for their projects: as far as getting a
  // project goes, that is an empty Home, so it gets the empty Home's advice.
  const isShowingNoProjects = !textFilter && isAskingForProjects && canAdviseJoiningProject;

  // The message for the live region below: what a filter or search that empties the list swaps in.
  // When the server half is missing, its banner's title goes with it: "No Paratext projects found."
  // on its own tells an offline user they have none, and the banner itself is inserted with its
  // content, which a screen reader often does not announce. Not under the Resources filter: server
  // rows are never resources, so the missing half cannot explain an empty Resources list. Joined
  // with a newline, the one join the style guide allows, so each piece stays a translatable whole.
  //
  // It only changes while the list and its strings are settled. Every completed sync reloads the
  // list, passing through `loading` behind a spinner; a message that changed for the reload — or
  // for a search typed under the spinner, or strings that arrived mid-reload — would announce
  // something that is not on screen, then announce again when the list came back. Updated during
  // render, so it costs no second render of every row.
  const [filteredToNothingAnnouncement, setFilteredToNothingAnnouncement] = useState('');
  if (!isLoading && !isLocalizedStringsLoading) {
    let settledAnnouncement = '';
    if (mergedProjectInfo.length > 0 && filteredAndSortedProjects.length === 0)
      settledAnnouncement =
        missingServerHalfTitleText && !isAskingForResources
          ? `${noFilterResultsText}\n${missingServerHalfTitleText}`
          : noFilterResultsText;
    if (settledAnnouncement !== filteredToNothingAnnouncement)
      setFilteredToNothingAnnouncement(settledAnnouncement);
  }

  const isSyncRunningLineShown =
    isLoading &&
    remoteProjectsState === 'loading' &&
    isServerListExpectedAfterSync &&
    isSendReceiveInProgress;
  // The line is announced through its own always-mounted region, apart from the filter-results one:
  // that one holds its last message through a reload, so sharing it would announce that message
  // again when the list returned. Held back until the line has stayed, so a line that flashes for
  // a moment while a refetch overlaps the end of a sync is never read out. Hidden case: a hidden
  // tab announces nothing either way, so nothing is deferred for it.
  const [syncRunningAnnouncement, setSyncRunningAnnouncement] = useState('');
  useEffect(() => {
    if (!isSyncRunningLineShown) {
      setSyncRunningAnnouncement('');
      return undefined;
    }
    const timer = setTimeout(
      () => setSyncRunningAnnouncement(syncRunningListLoadsText),
      SYNC_RUNNING_ANNOUNCEMENT_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [isSyncRunningLineShown, syncRunningListLoadsText]);

  // React element refs start out as `null`.
  // eslint-disable-next-line no-null/no-null
  const searchInputRef = useRef<HTMLInputElement>(null);

  const clearFilters = () => {
    setTextFilter('');
    if (isTypeFiltered) changeProjectResourceFilter('all');
    // The button that called this belongs to the empty state the list is about to replace, so focus
    // would otherwise fall to the document. The search box is where the user goes next.
    searchInputRef.current?.focus();
  };

  let itemCountText = `${filteredAndSortedProjects.length} ${itemsText}`;
  if (!isLocalizedStringsLoading && filteredAndSortedProjects.length !== mergedProjectInfo.length)
    itemCountText = formatReplacementString(countOfTotalText, {
      count: filteredAndSortedProjects.length,
      total: mergedProjectInfo.length,
    });

  const handleSort = (key: SortConfig['key']) => {
    const newSortConfig: SortConfig = { key, direction: 'ascending' };
    if (effectiveSortConfig.key === key && effectiveSortConfig.direction === 'ascending') {
      newSortConfig.direction = 'descending';
    }
    setSortConfig(newSortConfig);
  };

  const buildTableHead = (key: SortConfig['key'], label: string, className?: string) => (
    <TableHead onClick={() => handleSort(key)} className={cn('tw:px-2', className)}>
      <Button className="tw:flex tw:items-center tw:px-2" variant="ghost">
        <div className="tw:font-normal">{label}</div>
        {effectiveSortConfig.key !== key && <ChevronsUpDown className="tw:pl-1" size={16} />}
        {effectiveSortConfig.key === key &&
          (effectiveSortConfig.direction === 'ascending' ? (
            <ChevronUp className="tw:pl-1" size={16} />
          ) : (
            <ChevronDown className="tw:pl-1" size={16} />
          ))}
      </Button>
    </TableHead>
  );

  const relativeTimeFormatter = useMemo(() => {
    return new Intl.RelativeTimeFormat(uiLocales, { style: 'long', numeric: 'auto' });
  }, [uiLocales]);

  const exactDateTimeFormatter = useMemo(
    () => new Intl.DateTimeFormat(uiLocales, { dateStyle: 'long', timeStyle: 'short' }),
    [uiLocales],
  );

  /**
   * The row's kind — its icon, whether it carries the read-only padlock other project lists use,
   * and the words that name it in the tooltip and to screen readers.
   */
  const getRowKind = (project: MergedProjectInfo) => {
    if (project.isPublished) return { Icon: BookOpen, isReadOnly: false, label: resourceText };
    if (project.isEditable === false)
      return { Icon: ScrollText, isReadOnly: true, label: paratextProjectReadOnlyText };
    return { Icon: ScrollText, isReadOnly: false, label: paratextProjectText };
  };

  /**
   * How the badge and the Sync note name a server: its localized name, or the raw server type when
   * no localized name is given.
   */
  const getServerDisplayName = (server: ServerType) => localizedServerNames[server] ?? server;

  /**
   * The text explaining why Sync is blocked for a project last synced with another server, or
   * `undefined` when the project has no other server.
   */
  const getOtherServerSyncBlockedText = (project: MergedProjectInfo): string | undefined => {
    if (!project.otherServer) return undefined;
    // A format that is still a localize key has no translation yet, so it is not shown verbatim
    if (isLocalizeKey(otherServerSyncBlockedFormat)) return undefined;
    return formatReplacementString(otherServerSyncBlockedFormat, {
      server: getServerDisplayName(project.otherServer),
    });
  };

  /**
   * The row's icon and short name, with its full name, language and kind in a tooltip. The icon is
   * named by its kind too, so the kind does not depend on seeing the icon or hovering the row. For
   * a project last synced with another server, the tooltip also names that server and says why the
   * project cannot sync here, since the server badge is hidden below `sm`.
   *
   * The trigger is a button so the keyboard reaches it: the table is a composite widget where ←/→
   * move between the controls in a row, and at narrow widths this tooltip is the only place the
   * full name and language appear. It has no action of its own; the row's double-click still
   * opens.
   */
  const renderNameWithDetails = (project: MergedProjectInfo) => {
    const { Icon, isReadOnly, label } = getRowKind(project);
    const otherServerNote = getOtherServerSyncBlockedText(project);
    return (
      <Tooltip>
        <TooltipTrigger className={TOOLTIP_TRIGGER_BUTTON_CLASS}>
          <span className="tw:flex tw:flex-row tw:items-center tw:gap-4">
            <span className="tw:flex tw:flex-row tw:items-center tw:gap-2">
              {isEdited(project) && (
                <span
                  data-testid="home-project-unsynced-dot"
                  className="tw:rounded-full tw:bg-primary tw:h-2 tw:w-2 tw:ms-[-8px]"
                />
              )}
              <span role="img" aria-label={label} className="tw:flex tw:items-center">
                <Icon className="tw:pr-0" size={18} aria-hidden />
                {isReadOnly && <Lock className="tw:size-3 tw:-ms-1 tw:self-end" aria-hidden />}
              </span>
            </span>
            <span className="tw:whitespace-nowrap">{project.name}</span>
            {/* Hidden below `sm`, like the Language column: a long server name cannot shrink in this
                table, so it would make the list scroll sideways. The tooltip names the server. */}
            {project.otherServer && (
              <Badge
                variant="secondary"
                className="tw:max-sm:hidden"
                data-testid="home-project-other-server-badge"
              >
                {getServerDisplayName(project.otherServer)}
              </Badge>
            )}
          </span>
        </TooltipTrigger>
        {/* Capped to the room beside the trigger, so a long full name wraps rather than clipping. */}
        <TooltipContent
          side="right"
          className="tw:max-w-(--radix-tooltip-content-available-width)"
          arrowClassName={SIDE_TOOLTIP_ARROW_CLASS}
        >
          <div className="tw:flex tw:flex-col tw:gap-0.5">
            {hasDistinctFullName({ shortName: project.name, fullName: project.fullName }) && (
              <div className="tw:wrap-anywhere tw:font-bold">{project.fullName}</div>
            )}
            <div>{project.language}</div>
            {/* The tooltip is inverted (`bg-foreground`), so its caption dims the tooltip's own
                text color rather than using `muted-foreground`, which is meant for the page. */}
            <div className="tw:text-background/80">{label}</div>
            {otherServerNote && <div>{otherServerNote}</div>}
          </div>
        </TooltipContent>
      </Tooltip>
    );
  };

  /**
   * The Activity cell: how long ago, with the exact time of the last sync in a tooltip. Parsed by
   * the same rule the Activity sort uses, so a date that does not parse is shown as no activity
   * instead of throwing out of `Intl.RelativeTimeFormat`.
   */
  const renderLastSendReceive = (project: MergedProjectInfo) => {
    const time = getLastSendReceiveTime(project);
    if (time === undefined) return undefined;
    return (
      <Tooltip>
        {/* A button for the same reason as the row name's: the exact time is only in this tooltip. */}
        <TooltipTrigger className={TOOLTIP_TRIGGER_BUTTON_CLASS}>
          {formatTimeSpan(relativeTimeFormatter, new Date(time))}
        </TooltipTrigger>
        <TooltipContent side="left" arrowClassName={SIDE_TOOLTIP_ARROW_CLASS}>
          <div className="tw:flex tw:flex-col tw:gap-0.5">
            <div className="tw:text-background/80">{activityTooltipText}</div>
            <div className="tw:font-bold">{exactDateTimeFormatter.format(new Date(time))}</div>
          </div>
        </TooltipContent>
      </Tooltip>
    );
  };

  /**
   * Whether a row event happened in the row itself. A row's tooltips are portaled out of the table
   * but are still its React children, so their events bubble to the row's handlers; a double-click
   * on a tooltip must not open the project, or start a download, behind it.
   */
  const isEventInside = (event: { target: EventTarget; currentTarget: Element }) =>
    event.target instanceof Node && event.currentTarget.contains(event.target);

  const getSendReceiveButtonContent = (project: MergedProjectInfo) => {
    if (getProjectSyncState(project.projectId) === 'running') {
      return <Spinner className="tw:h-5 tw:py-[1px]" />;
    }

    return project.isLocallyAvailable ? syncText : getText;
  };

  /**
   * The text explaining why a project's Open, Sync, and Get are blocked, or `undefined` when the
   * project is supported.
   */
  const getUnsupportedReasonText = (project: MergedProjectInfo): string | undefined => {
    if (!project.unsupportedReason) return undefined;
    // A key with no translation can resolve to itself (the loading seed, and possibly the
    // fallback chain's last resort), so a value that is still a localize key is treated as
    // missing rather than shown verbatim as tooltip text. A reason that is missing that way, or
    // is not a key at all, falls back to the generic reason.
    const toShowableText = (text: string | undefined) =>
      text && !isLocalizeKey(text) ? text : undefined;
    return (
      toShowableText(
        isLocalizeKey(project.unsupportedReason)
          ? localizedUnsupportedReasons[project.unsupportedReason]
          : undefined,
      ) ?? toShowableText(localizedUnsupportedReasons[PROJECT_OPEN_BLOCKED_FALLBACK_KEY])
    );
  };

  /**
   * A menu item for an action that can be blocked for a project: by its `unsupportedReason`, or,
   * for Sync, by its `otherServer`. The reason is written inside the item, since a menu item cannot
   * show a hover tooltip. The item is `aria-disabled` rather than Radix-`disabled` so keyboard
   * navigation still reaches it and the reason is read as part of its accessible name; selecting it
   * does nothing.
   */
  const blockableMenuItem = ({
    label,
    isBlocked,
    reasonText,
    isDisabled,
    ariaLabel,
    isBusy,
    onActivate,
  }: {
    label: ReactNode;
    isBlocked: boolean;
    reasonText: string | undefined;
    isDisabled?: boolean;
    /** The item's name when its label has no text, such as a spinner. Otherwise omit it. */
    ariaLabel?: string;
    isBusy?: boolean;
    onActivate: () => void;
  }) => (
    <DropdownMenuItem
      disabled={isDisabled}
      aria-disabled={isBlocked || undefined}
      aria-label={ariaLabel}
      aria-busy={isBusy || undefined}
      className={cn({ 'tw:opacity-50': isBlocked })}
      onSelect={(event) => {
        if (isBlocked) {
          event.preventDefault();
          return;
        }
        onActivate();
      }}
    >
      {/* Not muted: the blocked item is already drawn at half opacity, and muted text under that
          is unreadable. `min-w-0` lets a long reason wrap instead of widening the menu. */}
      <div className="tw:flex tw:min-w-0 tw:flex-col">
        <span>{label}</span>
        {reasonText && (
          <span className="tw:text-xs tw:italic tw:whitespace-normal tw:text-foreground">
            {reasonText}
          </span>
        )}
      </div>
    </DropdownMenuItem>
  );

  /**
   * Wraps a button for an action that can be blocked for a project (see `blockableMenuItem`) in a
   * tooltip that shows the reason. The button keeps its own props, including `disabled`.
   */
  const blockableTooltip = (
    isBlocked: boolean,
    reasonText: string | undefined,
    button: ReactNode,
  ) => {
    // Without reason text the wrapper would be a nameless tab stop with an empty bubble; the button
    // stays disabled either way.
    return (
      <DisabledActionTooltip disabled={isBlocked && !!reasonText} tooltipText={reasonText ?? ''}>
        {button}
      </DisabledActionTooltip>
    );
  };

  /**
   * Every waiting row reads "Waiting…", so the name says which project a click takes out of the
   * queue, starting with the visible text.
   */
  const getRemoveFromQueueName = (project: MergedProjectInfo) =>
    formatReplacementString(syncWaitingRemoveFormat, { name: project.name });

  /**
   * The menu item of a project waiting in the sync queue. Never disabled: selecting it takes the
   * project out of the queue, which its second line says.
   */
  const waitingMenuItem = (project: MergedProjectInfo) => (
    <DropdownMenuItem
      aria-label={getRemoveFromQueueName(project)}
      onSelect={() => handleRemoveFromQueue(project.projectId)}
    >
      {/* `min-w-0` lets the explanation wrap instead of widening the menu. The foreground colour,
          not the muted one: muted text on a menu's highlighted item is below the 4.5:1 minimum. */}
      <div className="tw:flex tw:min-w-0 tw:flex-col tw:text-foreground">
        <span>{syncWaitingLabelText}</span>
        <span className="tw:text-xs tw:italic tw:whitespace-normal">
          {syncWaitingClickToRemoveText}
        </span>
      </div>
    </DropdownMenuItem>
  );

  const syncOrGetButton = (project: MergedProjectInfo, isMenuItem?: boolean) => {
    const syncState = getProjectSyncState(project.projectId);
    if (syncState === 'waiting' && isMenuItem) return waitingMenuItem(project);
    // Home reuses `unsupportedReason` (the can't-open signal) to block Sync and Get too. Today that
    // is only Study Bible Additions (see `adr-sba-not-syncable-from-dialog-or-home`). A project type
    // that becomes openable (removed from `ScrTextExtensions.GetOpenBlockedReason`) stops being
    // blocked here automatically; a type that stays unopenable but should be syncable needs its own
    // check instead of `unsupportedReason`.
    // A project last synced with another server cannot sync with the connected one, so Sync is
    // blocked for it too (Get never applies: such a project is already on this computer).
    const isBlocked = !!project.unsupportedReason || !!project.otherServer;
    const blockedReasonText =
      getUnsupportedReasonText(project) ?? getOtherServerSyncBlockedText(project);
    // Never disabled for a running sync, this project's or another's: the click is queued, and one
    // made while this project runs asks for its next run. Only a repeat click before the queue has
    // reported the first one as waiting, sending or running is ignored (see `sendReceiveProject`).
    const isRunning = syncState === 'running';
    const sendReceiveLabel = project.isLocallyAvailable ? syncText : getText;
    if (isMenuItem)
      return blockableMenuItem({
        label: getSendReceiveButtonContent(project),
        isBlocked,
        reasonText: blockedReasonText,
        // The spinner has no text, so the item keeps its name while it shows.
        ariaLabel: isRunning ? sendReceiveLabel : undefined,
        isBusy: isRunning,
        onActivate: () => handleSendReceiveProject(project),
      });
    const isWaiting = syncState === 'waiting';
    let ariaLabel: string | undefined;
    // The spinner has no text, so the button keeps its name while it shows; a waiting button names
    // the project a click takes out of the queue; otherwise its visible text is the name.
    if (isWaiting) ariaLabel = getRemoveFromQueueName(project);
    else if (isRunning) ariaLabel = sendReceiveLabel;
    // One tree for every state, so a keyboard user who pressed the button keeps their focus when
    // the project is queued or unqueued: only the label, name, colour and click handler change.
    // Never disabled for waiting: clicking it takes the project out of the queue, which its
    // tooltip says.
    return blockableTooltip(
      isBlocked,
      blockedReasonText,
      // The delay of the list's other tooltips: `blockableTooltip` wraps this in a provider whose
      // default delay would otherwise apply.
      <Tooltip delayDuration={TOOLTIP_DELAY_MS}>
        <TooltipTrigger asChild>
          <Button
            variant={isWaiting ? 'secondary' : undefined}
            disabled={isBlocked}
            aria-busy={isRunning}
            aria-label={ariaLabel}
            onClick={() =>
              isWaiting
                ? handleRemoveFromQueue(project.projectId)
                : handleSendReceiveProject(project)
            }
          >
            {isWaiting ? syncWaitingLabelText : getSendReceiveButtonContent(project)}
          </Button>
        </TooltipTrigger>
        {isWaiting && (
          <TooltipContent>
            <p className="tw:max-w-xs">{syncWaitingClickToRemoveText}</p>
          </TooltipContent>
        )}
      </Tooltip>,
    );
  };

  const openButton = (project: MergedProjectInfo, isMenuItem?: boolean) => {
    const isOpening = openingProjectIds.includes(project.projectId);
    const isOpenBlocked = !!project.unsupportedReason;
    const unsupportedReasonText = getUnsupportedReasonText(project);
    if (isMenuItem)
      return blockableMenuItem({
        label: openText,
        isBlocked: isOpenBlocked,
        reasonText: unsupportedReasonText,
        isDisabled: isOpening,
        onActivate: () => handleOpenProject(project),
      });
    return blockableTooltip(
      isOpenBlocked,
      unsupportedReasonText,
      <Button
        disabled={isOpenBlocked}
        // Not `disabled` while opening, which would drop the focus of a keyboard user who pressed
        // it; a repeat press is ignored by `handleOpenProject`.
        aria-disabled={isOpening}
        aria-busy={isOpening}
        // The spinner has no text, so the button keeps its name while it shows.
        aria-label={openText}
        onClick={() => handleOpenProject(project)}
      >
        {isOpening ? <Spinner className="tw:h-5 tw:py-[1px]" /> : openText}
      </Button>,
    );
  };

  return (
    <Card className="tw:flex tw:h-screen tw:flex-col tw:rounded-none tw:border-0">
      <CardHeader
        className={cn(
          'tw:shrink-0 tw:[@media(max-height:28rem)]:!pb-2 tw:[@media(max-height:28rem)]:!pt-4 tw:max-[300px]:!pb-0',
          { 'tw:max-[300px]:!pb-2': showGetResourcesButton },
        )}
      >
        <div className="tw:flex tw:flex-wrap tw:justify-between tw:gap-4">
          {/*
           * Grows, up to `max-w-sm`, to fit the search box's placeholder with the filter button
           * beside it; the `basis-72` it starts from is the width at which the Get Resources button
           * wraps below it.
           */}
          <div className="tw:flex tw:flex-col tw:gap-4 tw:grow tw:basis-72 tw:min-w-0 tw:max-w-sm">
            <div className="tw:flex tw:gap-4 tw:items-center tw:[@media(max-height:28rem)]:!hidden tw:max-[300px]:!hidden">
              {headerContent}
            </div>
            <div className="tw:flex tw:items-center tw:gap-2">
              <div className="tw:min-w-0 tw:flex-1">
                <SearchBar
                  ref={searchInputRef}
                  value={textFilter}
                  onSearch={setTextFilter}
                  placeholder={filterInputText}
                />
              </div>
              <ProjectResourceFilter
                value={projectResourceFilter}
                onChange={changeProjectResourceFilter}
                options={projectResourceFilterOptions}
                localizedAllText={filterAllText}
                localizedFilterByValueText={filterByValueText}
              />
            </div>
          </div>
          {showGetResourcesButton && (
            <div className="tw:self-end">
              <Button onClick={onOpenGetResources} className="tw:bg-muted" variant="ghost">
                {`+ ${getResourcesText}`}
              </Button>
            </div>
          )}
        </div>
      </CardHeader>
      {actionErrors.map(({ projectId, projectName, message }) => (
        <div key={projectId} className="tw:mx-4 tw:mb-2">
          <Alert variant="destructive">
            <AlertCircle className="tw:h-4 tw:w-4" />
            <AlertTitle>{syncFailedTitleText}</AlertTitle>
            <AlertDescription>
              {formatReplacementString(syncFailedProjectFormat, { name: projectName, message })}
            </AlertDescription>
          </Alert>
        </div>
      ))}
      {/*
       * Sits above the list rather than inside its empty state: the server half can be missing
       * while local projects still fill the table, and that is the case where nothing else on
       * screen suggests the list is incomplete. Not `destructive` — the list shown is accurate as
       * far as it goes, which is a narrower claim than the failed sync above. `role="status"`
       * overrides the polite-by-default `Alert`'s assertive `role="alert"`: this appears when an
       * async load settles and asks nothing of the user, so interrupting a screen reader mid
       * sentence to announce it is the wrong register.
       */}
      {!isLoading && missingServerHalfTitleText && (
        <div className="tw:mx-4 tw:mb-2">
          <Alert role="status">
            <CloudOff className="tw:h-4 tw:w-4" />
            <AlertTitle>{missingServerHalfTitleText}</AlertTitle>
            <AlertDescription>{serverUnreachableDescriptionText}</AlertDescription>
          </Alert>
        </div>
      )}
      {/*
       * A filter or search that empties the list swaps the table for a message, which a screen
       * reader gets no other notice of. The region is always mounted and holds only the message:
       * a live region inserted with its content is often not announced, and one that included the
       * quoted search or the buttons would be re-announced on every keystroke.
       */}
      <div role="status" aria-live="polite" aria-atomic="true" className="tw:sr-only">
        {filteredToNothingAnnouncement}
      </div>
      <div role="status" aria-live="polite" aria-atomic="true" className="tw:sr-only">
        {syncRunningAnnouncement}
      </div>
      {isLoading ? (
        <CardContent className="tw:flex tw:flex-grow tw:flex-col tw:items-center tw:justify-center tw:gap-2">
          <Spinner />
          {/* The server list queues behind a running sync, so the web view asks for it only once no
              sync runs, whichever path started it. Briefly, when a sync ends, the refetch can start
              before the backend's closing activity event arrives, and the line can show for a
              moment. */}
          {isSyncRunningLineShown && (
            <p className="tw:text-sm tw:text-muted-foreground">{syncRunningListLoadsText}</p>
          )}
        </CardContent>
      ) : (
        <CardContent className="tw:flex-grow tw:overflow-auto tw:min-h-32 tw:px-0">
          <div className="tw:flex tw:flex-col tw:gap-4">
            {/*
             * Nothing to list at all, as opposed to filters that hid everything: the two need
             * different messages, and only the second offers to clear the filters.
             */}
            {mergedProjectInfo.length === 0 ? (
              <div className="tw:flex-grow tw:h-full tw:border tw:border-muted tw:rounded-lg tw:p-6 tw:text-center tw:flex tw:flex-col tw:items-center tw:justify-center tw:gap-1">
                <Label className="tw:text-muted-foreground">{noProjectsText}</Label>
                {canAdviseJoiningProject && (
                  <Label className="tw:text-muted-foreground tw:font-normal">
                    {joinProjectAdviceText}
                  </Label>
                )}

                {canOfferGetResources && (
                  <Button
                    onClick={onOpenGetResources}
                    className="tw:mt-4"
                  >{`+ ${getResourcesText}`}</Button>
                )}
              </div>
            ) : (
              <div className="tw:flex-grow tw:h-full">
                {filteredAndSortedProjects.length === 0 ? (
                  <div className="tw:flex-grow tw:h-full tw:border tw:border-muted tw:rounded-lg tw:p-6 tw:text-center tw:flex tw:flex-col tw:items-center tw:justify-center tw:gap-1">
                    <Label className="tw:text-muted-foreground">{noFilterResultsText}</Label>
                    {textFilter && (
                      <Label className="tw:text-muted-foreground tw:font-normal">
                        {`${searchedForText} "${textFilter}".`}
                      </Label>
                    )}
                    {isShowingNoProjects && (
                      <Label className="tw:text-muted-foreground tw:font-normal">
                        {joinProjectAdviceText}
                      </Label>
                    )}
                    <div className="tw:flex tw:gap-1  tw:mt-4">
                      <Button variant="ghost" onClick={clearFilters}>
                        {isTypeFiltered ? clearFiltersText : clearSearchText}
                      </Button>
                      {canOfferGetResources && (
                        <Button
                          onClick={onOpenGetResources}
                          variant="ghost"
                          className="tw:bg-muted"
                        >
                          {`+ ${getResourcesText}`}
                        </Button>
                      )}
                    </div>
                  </div>
                ) : (
                  <TooltipProvider delayDuration={TOOLTIP_DELAY_MS}>
                    {/* The standard delay, so a sweep down the list doesn't open every tooltip it
                        crosses. Tooltips stay hoverable (WCAG 1.4.13): at narrow widths they are the
                        only place a row's full name and language appear. */}
                    <Table stickyHeader>
                      <TableHeader className="tw:bg-none tw:max-[300px]:hidden" stickyHeader>
                        <TableRow className="tw:rounded-sm">
                          {buildTableHead('shortName', shortNameText, 'tw:ps-4')}
                          {buildTableHead('fullName', fullNameText, 'tw:hidden tw:md:!table-cell')}
                          {buildTableHead('language', languageText, 'tw:hidden tw:sm:!table-cell')}
                          {hasActivityColumn &&
                            buildTableHead('activity', activityText, 'tw:hidden tw:sm:!table-cell')}
                          {buildTableHead('action', actionText)}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredAndSortedProjects.map((project) => (
                          <TableRow
                            onMouseDown={(e) => {
                              if (!isEventInside(e)) return;
                              // cancel double‑click text selection
                              if (e.detail > 1) e.preventDefault();
                            }}
                            onDoubleClick={(e) => {
                              if (!isEventInside(e)) return;
                              // The second click of a double-click on the row's action already
                              // had its say; this one must not repeat or undo it.
                              if (!isRowSettled(project.projectId)) return;
                              // Open, Sync, and Get are all blocked for an unsupported project:
                              // Home reuses the can't-open `unsupportedReason` to block sync too
                              // (today only Study Bible Additions; see
                              // `adr-sba-not-syncable-from-dialog-or-home`). A type that stays
                              // unopenable but should be syncable needs its own check here.
                              if (project.unsupportedReason) return;
                              if (project.isLocallyAvailable) {
                                handleOpenProject(project);
                              } else if (
                                !project.otherServer &&
                                getProjectSyncState(project.projectId) === 'idle'
                              ) {
                                // Only an idle row: a double-click must not queue a project for
                                // another run, nor take one out of the queue. A project from
                                // another server is on this computer even before the local list
                                // has loaded, and its Get is blocked like its Sync.
                                handleSendReceiveProject(project);
                              }
                            }}
                            key={project.projectId}
                            className={cn('tw:rounded-sm', {
                              'tw:text-muted-foreground/70 tw:hover:text-foreground':
                                !project.isLocallyAvailable && !project.unsupportedReason,
                              'tw:text-muted-foreground/70': !!project.unsupportedReason,
                            })}
                          >
                            <TableCell className={cn({ 'tw:ps-2': isEdited(project) })}>
                              <div
                                className={cn(
                                  'tw:flex tw:flex-row tw:items-center tw:gap-4 tw:ps-2',
                                  { 'tw:ps-0': isEdited(project) },
                                )}
                              >
                                {renderNameWithDetails(project)}

                                <div className="tw:grow tw:hidden tw:max-[300px]:!flex">
                                  <div className="tw:grow" />
                                  {/*
                                   * The menu-item builders return `DropdownMenuItem`s themselves.
                                   * Wrapping one in another `DropdownMenuItem asChild` would spread
                                   * the outer item's `aria-disabled`/`data-disabled` (undefined)
                                   * over the inner item's, so a disabled Open would look and act
                                   * enabled.
                                   */}
                                  <HomeItemDropdownMenu ellipsisButtonClassName="tw:h-6">
                                    {/* The blocked Sync item of a project on another server is
                                        shown for its note: the badge is hidden at this width. */}
                                    {project.isSendReceivable &&
                                      (!project.isLocallyAvailable ||
                                        isEdited(project) ||
                                        !!project.otherServer) &&
                                      syncOrGetButton(project, true)}
                                    {project.isLocallyAvailable && openButton(project, true)}
                                  </HomeItemDropdownMenu>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="tw:hidden tw:md:!table-cell tw:font-medium tw:whitespace-normal tw:wrap-anywhere tw:cursor-default">
                              {project.fullName}
                            </TableCell>
                            <TableCell className="tw:hidden tw:sm:!table-cell tw:cursor-default">
                              {project.language}
                            </TableCell>
                            {hasActivityColumn && (
                              <TableCell className="tw:hidden tw:sm:!table-cell tw:cursor-default">
                                {renderLastSendReceive(project)}
                              </TableCell>
                            )}
                            <TableCell className="tw:max-[300px]:hidden">
                              <div className="tw:flex tw:justify-between tw:items-center">
                                {project.isSendReceivable &&
                                (!project.isLocallyAvailable || isEdited(project))
                                  ? syncOrGetButton(project)
                                  : openButton(project)}
                                {project.isSendReceivable && project.isLocallyAvailable && (
                                  <HomeItemDropdownMenu>
                                    {isEdited(project)
                                      ? openButton(project, true)
                                      : syncOrGetButton(project, true)}
                                  </HomeItemDropdownMenu>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TooltipProvider>
                )}
              </div>
            )}
            {/*
             * For a user who has nothing yet, or whose only item is the sample (and only while the
             * type filter shows it).
             */}
            {(mergedProjectInfo.length === 0 || isOnlyWebSampleListed) && onGetStarted && (
              <div className="tw:flex tw:flex-col tw:gap-4 tw:items-center tw:w-auto">
                <p className="tw:text-muted-foreground tw:font-normal">
                  {mergedProjectInfo.length === 0
                    ? getStartedNoItemsDescriptionText
                    : getStartedDescriptionText}
                </p>
                <Button onClick={onGetStarted}>{getStartedText}</Button>
              </div>
            )}
          </div>
        </CardContent>
      )}
      <CardFooter className="tw:shrink-0 tw:flex-col tw:justify-center tw:p-4 tw:border-t tw:gap-2 tw:[@media(max-height:32rem)]:!hidden">
        <Label>{itemCountText}</Label>
      </CardFooter>
    </Card>
  );
}
