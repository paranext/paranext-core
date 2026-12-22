/*
 * The compact counterpart of the unified Home (`home-unified.component.tsx`): the same
 * `UnifiedItem[]`, shown as a project/resource picker. Listed rows are what is on this computer
 * (never hidden items — those live only in Home's Hidden group), in fixed context sections:
 *
 * - `kind: 'projects'` (Simple's title bar) lists only the recent projects, with no heading, until
 *   the user searches; a search labels them "Recent" and adds the other matching local projects under "Projects", and the
 *   projects on the Send/Receive server under "On the server". "More projects…" opens Home for the
 *   full list. With no recently used project, the local projects are listed without a search; with
 *   no local projects at all the server projects are, so an empty install has somewhere to start.
 *   A project whose administrator set a team layout ends in a muted team layout icon. Whether the
 *   user administers a project, or it is on this computer alone, shows in Home only.
 * - `kind: 'resources'` (Bible texts panel, text collection) groups by the current project's
 *   context — resources first, then other projects ("Team resources: NNB", "Projects"). A search
 *   also reaches what is not on this computer (DBL resources, server projects), listed last under
 *   "Available for download".
 *
 * Every section heading, in every grouping, counts its rows: "Projects (4)", or "Projects (1 of 4)"
 * while a search narrows it. Simple's multi-select pickers have no sections: one alphabetical
 * list, with what a search adds from outside this computer after it. Power's keep their
 * groupings, and only "Last used" lists an open project once per scroll group.
 *
 * Picking a row for something not on this computer runs Get / Install instead of selecting it.
 * The title bar's "More projects…" footer opens Home. Given `onMoreItems`, the resource pickers'
 * "More resources…" footer opens Get resources the same way; otherwise it stays in the dropdown: it lists the DBL resources not on this computer under
 * "Available for download", a batch at a time, loading the next batch when the list is scrolled
 * to its end (the fork's `searchOnlyPaging`).
 *
 * The picker is only for picking: it shows no status (sync, update, in-progress) for what is on
 * this computer — that lives in Home. The muted "Get" / "Install · N MB" hint on a row not on
 * this computer is not a status either: it says what picking that row does.
 *
 * Every section heading toggles its section and sticks to the top of the list while its rows
 * scroll; see the fork's `SectionHeadingToggle`. A picker opens scrolled to its first
 * selected row.
 *
 * A resource that some project uses ends in a muted project icon whose own tooltip names those
 * projects: in Power always, in Simple only outside the context sections ("Team resources" says it).
 *
 * In Power, every picker's ⋮ menu has a Compact view: one line per row, the short name then
 * the muted full name. Simple's pickers have no ⋮ menu.
 *
 * With `onChangeSelectedIds` the picker is multi-select (the text collection's toolbar): rows
 * toggle, the ⋮ menu's "Unselect all" unselects them all, and the trigger names what is
 * picked.
 *
 * Built on the design-ideas fork of `ProjectSelector` (`./project-selector-fork/`), which adds the
 * search-only rows, the leading icon slot, section captions, and collapsible sections the
 * production component lacks.
 */

import { ReactNode, useCallback, useEffect, useMemo } from 'react';
import { BookOpen, HomeIcon, PanelsTopLeft, UserRound, X } from 'lucide-react';
import type { ButtonProps } from 'platform-bible-react';
import { compareProjectsByName, makeProjectSelectorCustomData } from 'platform-bible-utils';
import {
  NO_GROUPING,
  ProjectSelector,
  type ProjectSelectorLocalizedStrings,
  type ProjectSelectorProject,
  type ProjectSelectorRowAction,
  type ProjectSelectorSearchOnlyPaging,
  type ProjectSelectorSearchOnlyProject,
} from './project-selector-fork/project-selector.component';
import { makeBuiltInGroupings } from './project-selector-fork/project-selector.groupings';
import { ParatextProjectLogo } from './paratext-project-logo.component';
import { resourceTypeIcon } from './resource-type-icon';
import type {
  ProjectSelectorGrouping,
  ProjectSelectorOpenTab,
  ProjectSelectorProjectPair,
} from './project-selector-fork/project-selector.rows';
import type {
  UnifiedItem,
  UnifiedItemAction,
  UnifiedItemType,
  UnifiedStatus,
} from './home-unified.component';

export type UnifiedProjectPickerKind = 'projects' | 'resources';

/** A built-in grouping a caller can offer next to the context sections, via a group-by menu. */
export type UnifiedProjectPickerExtraGrouping = 'lastUsed' | 'language' | 'type';

export type UnifiedProjectPickerProps = {
  items: UnifiedItem[];
  /**
   * `'projects'` lists `type === 'Project'` items (the title bar picker); `'resources'` lists other
   * installed projects and resources (the Bible texts panel and the text collection).
   */
  kind: UnifiedProjectPickerKind;
  /** Which context sections `kind: 'resources'` uses. Ignored for `'projects'`. */
  interfaceMode?: 'simple' | 'power';
  /**
   * `kind: 'projects'` in Simple: the projects without a team layout whose panels show texts the
   * user picked, which show the custom layout icon. Leave it out to mark team layouts only.
   */
  customLayoutProjectIds?: ReadonlySet<string>;
  /**
   * The project the picker is opened from. `kind: 'resources'` leaves it out of "Projects" and, in
   * Simple, lists its team's resources under "Team resources".
   */
  currentProjectId?: string;
  /**
   * The current project's short name, for the "Team resources" heading when `items` leaves the
   * project out (a commentaries picker lists commentaries only).
   */
  currentProjectShortName?: string;
  /**
   * Single-select: the picked item. Ignored once `onChangeSelectedIds` makes the picker
   * multi-select.
   */
  selectedId?: string;
  /** Single-select: called when the user picks an item that is on this computer. */
  onSelect?: (item: UnifiedItem) => void;
  /**
   * Multi-select: the picked items. Rows toggle instead of closing the dropdown, and the ⋮ menu's
   * "Unselect all" unpicks them all.
   */
  selectedIds?: readonly string[];
  /** Makes the picker multi-select; called with every picked id after each toggle. */
  onChangeSelectedIds?: (ids: string[]) => void;
  /**
   * Multi-select by (item, scroll group) pair instead of by item, for a picker that lists
   * `openTabs`: each open item is then pickable once per scroll group it is open in.
   */
  selectedPairs?: readonly ProjectSelectorProjectPair[];
  /** Makes the picker multi-select by pair; called with every picked pair after each toggle. */
  onChangeSelectedPairs?: (pairs: ProjectSelectorProjectPair[]) => void;
  /**
   * Multi-select: a fixed trigger label, such as "Text collection (4)", in place of the picked
   * short names, which then move to the trigger's tooltip.
   */
  multiTriggerLabel?: string;
  /**
   * Items listed but not pickable, muted, with `disabledReason` in their tooltip — such as the
   * model text in the Bible texts panel, which would only show the same text twice.
   */
  disabledIds?: readonly string[];
  /** Why the `disabledIds` rows cannot be picked; already localized. */
  disabledReason?: string;
  /** Replaces the footer row's label ("More projects…" / "More resources…"); already localized. */
  moreItemsLabel?: string;
  /** Replaces the trigger's text while nothing is picked; already localized. */
  placeholder?: string;
  /** Replaces the search box's placeholder; already localized. */
  searchPlaceholder?: string;
  /**
   * Items open in tabs, with each tab's scroll group. A multi-select picker lists such an item once
   * per scroll group, with that group's letter at the row's end; Power's "Last used" grouping lists
   * them first, under "Opened".
   */
  openTabs?: readonly ProjectSelectorOpenTab[];
  /**
   * One row listed first when a search matches it, in a section of its own headed `heading` with no
   * count — such as the model text in the Bible texts panel. Only the context sections set it
   * apart.
   */
  pinnedItem?: {
    id: string;
    heading: string;
    /** Listed without a search too, as in the Text collection, where it can be picked. */
    isAlwaysListed?: boolean;
  };
  /** A Simple multi-select picker keeps the context sections, as the Text collection's does. */
  isMultiGrouped?: boolean;
  /**
   * One row listed first in its section — such as the model text at the top of "Resources" in the
   * Team layout dialog. With `isInTeamSection`, its section is "Team texts", whatever it would be
   * otherwise: the Text collection lists the model text of a project with a team layout there.
   */
  leadingItem?: { id: string; isInTeamSection?: boolean };
  /** The heading of the resources outside the team's, when "Other resources" is too long. */
  otherSectionHeading?: string;
  /** "Team texts" starts collapsed, as in the Text collection, where most of them are locked. */
  isTeamSectionCollapsedByDefault?: boolean;
  /** Opens in the Compact view, one line per row, as Power's and multi-select pickers do. */
  isCompactByDefault?: boolean;
  /** `false` leaves out the search box. */
  hasSearch?: boolean;
  /** `false` fixes the view at its default, without the ⋮ menu's "Compact" option. */
  hasViewOptions?: boolean;
  /**
   * An X, "Hide from list", on each "Other texts" row (see `isOtherTextsOneSection`) that is not
   * picked, taking it off the caller's list.
   */
  onRemoveFromList?: (item: UnifiedItem) => void;
  /**
   * Called with a listed row's item and scroll group while the pointer is over the row, and with
   * `undefined` when it leaves — for pointing at the tab the row stands for.
   */
  onRowHoverChange?: (
    row: { id: string; scrollGroupId: ProjectSelectorProjectPair['scrollGroupId'] } | undefined,
  ) => void;
  /**
   * Items on this computer the picker does not list, because the surface already shows them another
   * way (the text collection's team resources, which are always in the collection).
   */
  excludedIds?: readonly string[];
  /**
   * Called with Get (server project) or Install (DBL resource) when the user picks a row for
   * something not on this computer.
   */
  onItemAction?: (item: UnifiedItem, action: UnifiedItemAction) => void | Promise<void>;
  /**
   * The footer's "More projects…" / "More resources…" row, which closes the dropdown and opens
   * another surface (Home, or Get resources). Without it the title bar picker has no footer, and a
   * resource picker's "More resources…" lists the DBL resources not on this computer in batches
   * inside the dropdown instead. A search reaches those resources either way.
   */
  onMoreItems?: (query: string) => void;
  /**
   * `kind: 'resources'` only: called each time the "Available for download" list asks for its next
   * batch, for a caller whose DBL list is paged from a backend. The picker pages through `items`
   * either way.
   */
  onLoadMoreAvailable?: () => void;
  /**
   * Ids with an action running. Only affects rows for something not on this computer: their hint
   * reads "Getting…" / "Installing…", and picking one again starts nothing new. Rows that are on
   * this computer show no status, so a running Sync or Update does not change them.
   */
  inFlightIds?: string[];
  /**
   * Built-in groupings offered in the ⋮ menu after the context sections, which stay the default.
   * Omit (the default) to lock the picker to its context sections; the menu then offers only
   * Power's Compact view.
   */
  groupings?: readonly UnifiedProjectPickerExtraGrouping[];
  /**
   * Just two sections, "Resources" then "Projects", and no groupings to pick, for a surface where
   * the context sections would mislead (Simple's model text column: a project with a team layout
   * fixes its model text, so the picker only ever appears for projects without one — and so without
   * team resources). Ignores `groupings`.
   */
  isGroupedByKindOnly?: boolean;
  /**
   * One plain list, without sections or a grouping to pick, for a caller that passes only the items
   * the user chose to list (see `picker-list-concept.ts`). Overrides every other grouping prop; a
   * `pinnedItem` still shows, under its heading, for a search that matches it.
   */
  isUngrouped?: boolean;
  /**
   * A Simple resource picker lists everything but its team texts, projects and resources alike,
   * under one "Other texts" heading.
   */
  isOtherTextsOneSection?: boolean;
  /** `false` leaves out the rows' leading icons. */
  hasRowIcons?: boolean;
  /**
   * Runs instead of opening the dropdown, from the trigger or from `open`, for a picker with
   * nothing to list (see `picker-list-concept.ts`).
   */
  onOpenInstead?: () => void;
  /**
   * Lists only the team texts and these recently used texts, newest first, under "Recently used";
   * everything else on this computer waits for a search, unless there is neither (see
   * `recent-texts-concept.ts`). Each recently used row that is not picked offers to leave the
   * section, which leaves the text itself as it is.
   */
  recentTexts?: {
    ids: readonly string[];
    onRemove: (item: UnifiedItem) => void;
    /**
     * The ids are the current project's own (see `recent-per-project-concept.ts`): the section is
     * headed "You recently used with <project>", and its X's tooltip only names what it does.
     */
    isPerProject?: boolean;
  };
  /** `false` shows section headings as plain labels without counts, and every section open. */
  hasCollapsibleSections?: boolean;
  /**
   * The footer row opens Home, so it carries Home's icon. Defaults to `true` for the project
   * picker, whose "More projects…" opens Home, and `false` for the resource pickers.
   */
  isMoreItemsHome?: boolean;
  /**
   * The footer row lists, in the dropdown, everything a search would reach until it closes, instead
   * of calling `onMoreItems`.
   */
  isMoreItemsReveal?: boolean;
  /** The footer row's icon and label sit together in its center. */
  isMoreItemsCentered?: boolean;
  /** Multi-select: the unselect-all checkbox sits in the footer, before its row. */
  isUnselectAllInFooter?: boolean;
  /** Hidden items are listed too: hiding takes them out of Home and the project picker only. */
  isHiddenListed?: boolean;
  /**
   * The order the surface shows its texts in, such as the text collection's: within a section,
   * these rows come first, in this order.
   */
  itemOrder?: readonly string[];
  /** Multi-select: a row that cannot be unselected keeps its full color; see the fork's prop. */
  isLockedRowPlain?: boolean;
  buttonClassName?: string;
  buttonVariant?: ButtonProps['variant'];
  /** The picker sits in a dialog: its dropdown opens modal, so the list scrolls with the wheel. */
  isInDialog?: boolean;
  /** `false` leaves the trigger without its tooltip. Defaults to `true`. */
  hasTriggerTooltip?: boolean;
  /** Multi-select: the ⋮ menu offers "Show only selected". Defaults to `true` for multi-select. */
  hasShowOnlySelected?: boolean;
  /** Multi-select: the name of the ⋮ menu's unselect action. Defaults to "Unselect all". */
  unselectAllLabel?: string;
  /** Multi-select: selected items the trigger does not name, as they show elsewhere. */
  triggerHiddenIds?: readonly string[];
  /**
   * Opens scrolled to the top rather than to the selected row, as a panel's picker does: its
   * selection is already the panel's content.
   */
  isOpenedAtTop?: boolean;
  /** Whether the dropdown is open, for a parent that opens it from elsewhere (an empty state). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  renderTriggerLabel?: (selected: UnifiedItem | undefined) => ReactNode;
  /** An icon before the trigger's label, marking what kind of choice the picker makes. */
  triggerLeadingIcon?: ReactNode;
  /** The leading icon's own tooltip, shown instead of the trigger's while pointing at the icon. */
  triggerLeadingIconTooltip?: ReactNode;
  /** The trigger cannot be used. */
  isDisabled?: boolean;
  /** The choice is required and missing: the trigger shows the invalid-field ring. */
  isInvalid?: boolean;
  /** The id of the text that explains the trigger's invalid state. */
  triggerDescribedBy?: string;
};

const INSTALLED_STATUSES: ReadonlySet<UnifiedStatus> = new Set<UnifiedStatus>([
  'installedProject',
  'installedResource',
  'installedNeedsSync',
  'installedNeedsUpdate',
]);

const TYPE_NAMES: Record<UnifiedItemType, string> = {
  Project: 'Projects',
  ScriptureResource: 'Bible texts',
  CommentaryResource: 'Commentaries',
  EnhancedResource: 'Enhanced resources',
  SourceLanguageResource: 'Source language resources',
  DictionaryResource: 'Dictionaries',
  XmlResource: 'XML resources',
};

const STRINGS = {
  projects: {
    ariaLabel: 'Project',
    buttonPlaceholder: 'Select project',
    searchPlaceholder: 'Search projects…',
    commandEmptyMessage: 'No projects found',
    searchOnlySectionHeading: 'On the server',
    moreItems: 'More projects…',
    multiPlaceholder: 'Select projects',
  },
  resources: {
    ariaLabel: 'Resource',
    buttonPlaceholder: 'Select a resource',
    searchPlaceholder: 'Search resources…',
    commandEmptyMessage: 'No resources found',
    searchOnlySectionHeading: 'Available for download',
    moreItems: 'More resources…',
    multiPlaceholder: 'Add resources',
  },
  allAvailableLoaded: 'All available resources loaded',
  loadingMore: 'Loading more…',
  countOf: 'of',
  sectionRecent: 'Recent',
  sectionLocalProjects: 'Projects',
  sectionOthers: 'Others',
  sectionResources: 'Resources',
  sectionProjects: 'Projects',
  sectionTeamResources: 'Team texts',
  sectionRecentlyUsed: 'Recently used',
  sectionRecentlyUsedWith: 'You recently used with {project}',
  sectionOtherTexts: 'Other texts',
  noRecentResources: 'No recent resources',
  removeFromRecent: 'Remove from recent list',
  closeRecent: 'Close',
  hideFromList: 'Hide from list',
  hideFromListTooltip:
    'Hide from this picker. It stays on this computer, and its checkbox in “Select … for the picker” lists it again.',
  removeFromRecentTooltip:
    'Remove from recent list. It stays on this computer and in Home; search here to find it again.',
  fromTeamLayout: 'From the team layout',
  sectionUserResources: 'Other resources',
  // Power's context sections take Simple's names; its "Team texts" are those any project's team
  // shares, not only the current project's.
  sectionUsedByProjects: 'Team texts',
  sectionYourResources: 'Other resources',
  contextGroupingLabel: 'Context',
  usedBy: 'Used by',
  lastUsedGroupingLabel: 'Last used',
  sectionOpened: 'Opened',
  sectionLastUsedRecent: 'Recent',
  sectionLastUsedOther: 'Other',
  hasTeamLayout: 'Has a team layout',
  hasCustomLayout: 'Custom layout: texts you picked',
  get: 'Get',
  install: 'Install',
  getHintTooltip: 'Get this project from the Send/Receive server',
  installHintTooltip: 'Install this resource from DBL',
  getting: 'Getting…',
  installing: 'Installing…',
} as const;

/**
 * Matches `MAX_RECENT_PROJECTS` in
 * `extensions/src/platform-scripture/src/recently-opened-projects.service.ts`.
 */
const MAX_RECENT_PROJECTS = 5;

/**
 * With fewer recent projects than this, the title bar groups them under "Recent" and fills up to
 * {@link MAX_GROUPED_PROJECTS} with others; with this many or more it lists only the recent ones.
 */
const MIN_UNGROUPED_RECENT_PROJECTS = 4;

/** The most projects the title bar lists, recent and others together, when it groups them. */
const MAX_GROUPED_PROJECTS = 4;

/** Rows per "Available for download" batch in the resource pickers. */
const AVAILABLE_BATCH_SIZE = 25;

const BUILT_IN_GROUPINGS = makeBuiltInGroupings();

/** Every section heading's count, in every grouping: "(12)", or "(3 of 12)" while searching. */
function formatSectionCount(shown: number, totalWhileSearching: number | undefined): string {
  return totalWhileSearching === undefined
    ? `(${shown})`
    : `(${shown} ${STRINGS.countOf} ${totalWhileSearching})`;
}

const NO_OPEN_TABS: readonly ProjectSelectorOpenTab[] = [];
const NO_IDS: readonly string[] = [];
const NO_GROUPINGS: readonly ProjectSelectorGrouping[] = [];

const CONTEXT_GROUPING_ID = 'context';
const LAST_USED_GROUPING_ID = 'lastUsed';
const UNGROUPED_GROUPING_ID = 'ungrouped';
// `isUngrouped`'s one section, which has no heading; never rendered.
const UNGROUPED_SECTION = 'listed';
// `isUngrouped` with `recentTexts`: what is neither a team nor a recently used text; never listed.
const UNGROUPED_UNLISTED_SECTION = 'unlisted';
const LAST_USED_ONLY: readonly string[] = [LAST_USED_GROUPING_ID];

// Power's "Last used" sections, in display order; never rendered.
const LAST_USED_SECTION = { opened: 'opened', recent: 'recent', other: 'other' } as const;
const LAST_USED_SECTION_ORDER: readonly string[] = [
  LAST_USED_SECTION.opened,
  LAST_USED_SECTION.recent,
  LAST_USED_SECTION.other,
];

// Section keys for the context grouping; never rendered.
const SECTION = {
  pinned: 'pinned',
  recent: 'recent',
  localProjects: 'localProjects',
  moreLocalProjects: 'moreLocalProjects',
  resources: 'resources',
  projects: 'projects',
  team: 'team',
  recentlyUsed: 'recentlyUsed',
  user: 'user',
  usedBy: 'usedBy',
  yours: 'yours',
} as const;
type SectionKey = (typeof SECTION)[keyof typeof SECTION];

const SECTION_HEADINGS: ReadonlyMap<string, string> = new Map<SectionKey, string>([
  [SECTION.recent, STRINGS.sectionRecent],
  [SECTION.localProjects, STRINGS.sectionLocalProjects],
  [SECTION.moreLocalProjects, STRINGS.sectionLocalProjects],
  [SECTION.resources, STRINGS.sectionResources],
  [SECTION.projects, STRINGS.sectionProjects],
  [SECTION.team, STRINGS.sectionTeamResources],
  [SECTION.recentlyUsed, STRINGS.sectionRecentlyUsed],
  [SECTION.user, STRINGS.sectionUserResources],
  [SECTION.usedBy, STRINGS.sectionUsedByProjects],
  [SECTION.yours, STRINGS.sectionYourResources],
]);

const LAST_USED_HEADINGS: ReadonlyMap<string, string> = new Map<string, string>([
  [LAST_USED_SECTION.opened, STRINGS.sectionOpened],
  [LAST_USED_SECTION.recent, STRINGS.sectionLastUsedRecent],
  [LAST_USED_SECTION.other, STRINGS.sectionLastUsedOther],
]);

// Display order of the sections; a picker only ever produces one kind's subset. The resource
// pickers list resources before projects: Simple's team then user, Power's usedBy then yours
// (headed "Team resources" and "User resources" too). The fork appends the search-only section
// after all of these.
const SECTION_ORDER: readonly string[] = [
  SECTION.pinned,
  SECTION.recent,
  SECTION.localProjects,
  SECTION.moreLocalProjects,
  SECTION.team,
  SECTION.recentlyUsed,
  SECTION.user,
  SECTION.usedBy,
  SECTION.yours,
  SECTION.resources,
  SECTION.projects,
];

/** The current project's team section: what its team layout lists. */
function isTeamSection(key: string): boolean {
  return key === SECTION.team;
}

function isListed(item: UnifiedItem): boolean {
  return INSTALLED_STATUSES.has(item.status) && !item.isHidden;
}

function toSelectorProject(item: UnifiedItem): ProjectSelectorProject {
  const lastUsedAt = item.lastUsedIso ? Date.parse(item.lastUsedIso) : undefined;
  return {
    id: item.id,
    shortName: item.shortName,
    fullName: item.fullName,
    customData: makeProjectSelectorCustomData({
      lastUsedAt,
      language: item.language,
      type: item.type,
      typeName: TYPE_NAMES[item.type],
    }),
  };
}

/** A search-only row's hint tooltip: what picking the row does, at more length than the hint. */
function searchOnlyHintTooltip(item: UnifiedItem): string {
  return item.status === 'sharedNotInstalled' ? STRINGS.getHintTooltip : STRINGS.installHintTooltip;
}

function searchOnlyHint(item: UnifiedItem, isInFlight: boolean): string {
  if (item.status === 'sharedNotInstalled') return isInFlight ? STRINGS.getting : STRINGS.get;
  if (isInFlight) return STRINGS.installing;
  return item.sizeMb === undefined ? STRINGS.install : `${STRINGS.install} · ${item.sizeMb} MB`;
}

/**
 * The most recently used local projects, newest first — the mock's stand-in for main's recently
 * opened list.
 */
function recentProjectIds(localProjects: readonly UnifiedItem[]): string[] {
  return localProjects
    .filter((item) => item.lastUsedIso)
    .sort((a, b) => (b.lastUsedIso ?? '').localeCompare(a.lastUsedIso ?? ''))
    .slice(0, MAX_RECENT_PROJECTS)
    .map((item) => item.id);
}

export function UnifiedProjectPicker({
  items,
  kind,
  interfaceMode = 'simple',
  customLayoutProjectIds,
  currentProjectId,
  currentProjectShortName: currentProjectShortNameProp,
  selectedId,
  onSelect,
  selectedIds = NO_IDS,
  onChangeSelectedIds,
  multiTriggerLabel,
  disabledIds = NO_IDS,
  disabledReason,
  moreItemsLabel,
  placeholder,
  searchPlaceholder,
  openTabs = NO_OPEN_TABS,
  selectedPairs,
  onChangeSelectedPairs,
  pinnedItem,
  onRowHoverChange,
  excludedIds = NO_IDS,
  onItemAction,
  onMoreItems,
  onLoadMoreAvailable,
  inFlightIds,
  groupings,
  isGroupedByKindOnly = false,
  isUngrouped = false,
  isOtherTextsOneSection = false,
  hasRowIcons = true,
  onOpenInstead,
  recentTexts,
  buttonClassName,
  buttonVariant,
  renderTriggerLabel,
  triggerLeadingIcon,
  triggerLeadingIconTooltip,
  isDisabled,
  isInvalid,
  triggerDescribedBy,
  isInDialog = false,
  hasTriggerTooltip = true,
  hasShowOnlySelected,
  triggerHiddenIds,
  unselectAllLabel,
  isOpenedAtTop = false,
  open,
  onOpenChange,
  isMultiGrouped = false,
  leadingItem,
  otherSectionHeading,
  isTeamSectionCollapsedByDefault = false,
  isCompactByDefault = false,
  hasSearch = true,
  hasViewOptions,
  onRemoveFromList,
  hasCollapsibleSections,
  isMoreItemsHome = kind === 'projects',
  isMoreItemsReveal = false,
  isMoreItemsCentered = false,
  isUnselectAllInFooter = false,
  isHiddenListed = false,
  itemOrder,
  isLockedRowPlain = false,
}: UnifiedProjectPickerProps) {
  const strings = STRINGS[kind];
  const inFlight = useMemo(() => new Set(inFlightIds), [inFlightIds]);

  const itemsById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  const listedItems = useMemo(
    () =>
      items.filter((item) => {
        const isShown = isListed(item) || (isHiddenListed && INSTALLED_STATUSES.has(item.status));
        if (!isShown || excludedIds.includes(item.id)) return false;
        if (kind === 'projects') return item.type === 'Project';
        return item.type !== 'Project' || item.id !== currentProjectId;
      }),
    [items, kind, currentProjectId, excludedIds, isHiddenListed],
  );

  const selectorProjects = useMemo(
    () =>
      listedItems.map((item) =>
        disabledIds.includes(item.id)
          ? { ...toSelectorProject(item), isDisabled: true, disabledReason }
          : toSelectorProject(item),
      ),
    [listedItems, disabledIds, disabledReason],
  );

  const isMulti = Boolean(onChangeSelectedIds ?? onChangeSelectedPairs);

  // The title bar's "Recent" split. A multi-select project picker (Power's Checks, Comments and Find)
  // lists every project in one section instead.
  const recentRank = useMemo(() => {
    const rank = new Map<string, number>();
    if (kind === 'projects' && !isMulti)
      recentProjectIds(listedItems).forEach((id, position) => rank.set(id, position));
    return rank;
  }, [kind, isMulti, listedItems]);

  // Simple's title bar with 4 or 5 recent projects lists just those. With fewer it heads them
  // "Recent" and fills up to 4 projects with others under "Others": other projects on this
  // computer, or else ones on the server. The rest wait for a search.
  const hasFewRecent =
    kind === 'projects' &&
    !isMulti &&
    interfaceMode !== 'power' &&
    recentRank.size > 0 &&
    recentRank.size < MIN_UNGROUPED_RECENT_PROJECTS;
  const otherProjectLimit = MAX_GROUPED_PROJECTS - recentRank.size;
  const otherLocalIds = useMemo(
    () =>
      new Set(
        hasFewRecent
          ? listedItems
              .filter((item) => !recentRank.has(item.id))
              .sort((a, b) => a.shortName.localeCompare(b.shortName))
              .slice(0, otherProjectLimit)
              .map((item) => item.id)
          : [],
      ),
    [hasFewRecent, listedItems, recentRank, otherProjectLimit],
  );

  // `sectionOf` for a resource picker's row, by context alone.
  const resourceSectionOf = useCallback(
    (item: UnifiedItem): SectionKey => {
      // A project the current project's team layout lists is one of its team resources.
      const isTeamResource = Boolean(
        currentProjectId && item.teamProjectIds?.includes(currentProjectId),
      );
      if (isOtherTextsOneSection && !isGroupedByKindOnly && interfaceMode !== 'power')
        return isTeamResource ? SECTION.team : SECTION.user;
      if (item.type === 'Project')
        return isTeamResource && !isGroupedByKindOnly && interfaceMode !== 'power'
          ? SECTION.team
          : SECTION.projects;
      if (isGroupedByKindOnly) return SECTION.resources;
      if (interfaceMode === 'power')
        return item.teamProjectIds?.length ? SECTION.usedBy : SECTION.yours;
      return isTeamResource ? SECTION.team : SECTION.user;
    },
    [isOtherTextsOneSection, isGroupedByKindOnly, interfaceMode, currentProjectId],
  );
  // `recentTexts`' rows, newest first.
  const recentIndex = useMemo(
    () => new Map((recentTexts?.ids ?? []).map((id, position) => [id, position])),
    [recentTexts?.ids],
  );

  // Which context section each listed row belongs to.
  const sectionOf = useCallback(
    (item: UnifiedItem): SectionKey => {
      if (item.id === pinnedItem?.id) return SECTION.pinned;
      if (item.id === leadingItem?.id && leadingItem.isInTeamSection) return SECTION.team;
      if (kind === 'projects') {
        if (recentRank.has(item.id)) return SECTION.recent;
        if (hasFewRecent && !otherLocalIds.has(item.id)) return SECTION.moreLocalProjects;
        return SECTION.localProjects;
      }
      // A team text stays in the team's section, recently used or not.
      const contextSection = resourceSectionOf(item);
      if (contextSection !== SECTION.team && recentIndex.has(item.id)) return SECTION.recentlyUsed;
      return contextSection;
    },
    [
      kind,
      recentRank,
      pinnedItem?.id,
      leadingItem,
      hasFewRecent,
      otherLocalIds,
      resourceSectionOf,
      recentIndex,
    ],
  );

  const currentProjectShortName =
    currentProjectShortNameProp ??
    (currentProjectId ? itemsById.get(currentProjectId)?.shortName : undefined);

  // Simple's single-select resource pickers (Bible texts) open at the top, on "Team resources",
  // with the other sections collapsed unless one holds the selected row: the team's texts are the
  // ones to see first. A search expands every section. Without team resources, nothing collapses.
  const hasTeamSection =
    kind === 'resources' &&
    !isMulti &&
    interfaceMode !== 'power' &&
    !isGroupedByKindOnly &&
    listedItems.some((item) => isTeamSection(sectionOf(item)));
  // "Other resources" sets the user's own apart from the team's, so it is used only beside a
  // team section; otherwise they are just "Resources".
  const hasTeamItems = listedItems.some((item) => {
    const section = sectionOf(item);
    return section === SECTION.team || section === SECTION.usedBy;
  });
  const selectedItem = selectedId ? itemsById.get(selectedId) : undefined;
  const selectedSection = selectedItem ? sectionOf(selectedItem) : undefined;
  // `recentTexts`: the other sections wait for a search; with neither team nor recently used
  // texts, "No recent resources" stands in for them.
  const isRestListedOnlyWhileSearching = recentTexts !== undefined;
  const recentlyUsedCount = listedItems.filter(
    (item) => sectionOf(item) === SECTION.recentlyUsed,
  ).length;

  // A "Recently used" row's place in it, newest first.
  const recentlyUsedRank = useCallback(
    (project: ProjectSelectorProject) => {
      const item = itemsById.get(project.id);
      return item && sectionOf(item) === SECTION.recentlyUsed
        ? recentIndex.get(item.id)
        : undefined;
    },
    [itemsById, sectionOf, recentIndex],
  );

  // One grouping, so the selector locks to it and its ⋮ menu offers only Power's view options,
  // unless `groupings` adds more.
  const availableGroupings = useMemo<readonly ProjectSelectorGrouping[]>(() => {
    const context: ProjectSelectorGrouping = {
      id: CONTEXT_GROUPING_ID,
      label: STRINGS.contextGroupingLabel,
      getGroupKey: (project) => {
        const item = itemsById.get(project.id);
        return item ? sectionOf(item) : undefined;
      },
      // The selector appends each heading's count; see `formatSectionCount`.
      getSectionHeading: (key) => {
        if (key === SECTION.pinned && pinnedItem) return pinnedItem.heading;
        if (key === SECTION.user && isOtherTextsOneSection) return STRINGS.sectionOtherTexts;
        if ((key === SECTION.user || key === SECTION.yours) && !hasTeamItems)
          return STRINGS.sectionResources;
        if (key === SECTION.user && otherSectionHeading) return otherSectionHeading;
        if (key === SECTION.localProjects && hasFewRecent) return STRINGS.sectionOthers;
        const heading = SECTION_HEADINGS.get(key) ?? key;
        if (key === SECTION.recentlyUsed && recentTexts?.isPerProject && currentProjectShortName)
          return STRINGS.sectionRecentlyUsedWith.replace('{project}', currentProjectShortName);
        return key === SECTION.team && currentProjectShortName
          ? `${heading}: ${currentProjectShortName}`
          : heading;
      },
      // The title bar lists the rest of its local projects only for a search, while it has a
      // "Recent" section to show instead.
      // The pinned row is there to explain itself, not to be picked, so its section shows only
      // when a search matches it, and without a count.
      isSectionListedOnlyWhileSearching: (key) =>
        (isRestListedOnlyWhileSearching &&
          key !== SECTION.team &&
          key !== SECTION.recentlyUsed &&
          key !== SECTION.pinned) ||
        (key === SECTION.localProjects && recentRank.size > 0 && !hasFewRecent) ||
        key === SECTION.moreLocalProjects ||
        (key === SECTION.pinned && !pinnedItem?.isAlwaysListed),
      isSectionCountHidden: (key) => key === SECTION.pinned,
      // The team's sections carry the team layout icon: a team layout put their rows there.
      // Not beside the per-project headings, which name the project instead.
      getSectionHeadingIndicator: (key) =>
        isTeamSection(key) && !recentTexts?.isPerProject
          ? {
              node: <PanelsTopLeft role="img" aria-label={STRINGS.fromTeamLayout} size={12} />,
              label: STRINGS.fromTeamLayout,
            }
          : undefined,
      isSectionCollapsedByDefault: (key) =>
        (hasTeamSection &&
          !isTeamSection(key) &&
          key !== SECTION.recentlyUsed &&
          !(isOtherTextsOneSection && key === SECTION.user) &&
          key !== selectedSection) ||
        (key === SECTION.team && isTeamSectionCollapsedByDefault),
      // Unsearched, "Recent" is the title bar's only section, so it goes unlabeled, unless "Others"
      // follows it.
      isSectionHeadingShownOnlyWhileSearching: (key) => key === SECTION.recent && !hasFewRecent,
      compareSections: (a, b) => SECTION_ORDER.indexOf(a.key) - SECTION_ORDER.indexOf(b.key),
      // Recent keeps recency order; every other section is alphabetical, as in main.
      compareProjects: (a, b) => {
        // The surface's own order, where it has one.
        const aOrder = itemOrder?.indexOf(a.id) ?? -1;
        const bOrder = itemOrder?.indexOf(b.id) ?? -1;
        if (aOrder >= 0 || bOrder >= 0) {
          if (aOrder < 0) return 1;
          if (bOrder < 0) return -1;
          return aOrder - bOrder;
        }
        if (a.id === leadingItem?.id) return -1;
        if (b.id === leadingItem?.id) return 1;
        // The team's commentaries end its "Team texts", after its Bible texts.
        const aItem = itemsById.get(a.id);
        const bItem = itemsById.get(b.id);
        if (aItem && bItem && sectionOf(aItem) === SECTION.team) {
          const aIsCommentary = aItem.type === 'CommentaryResource';
          if (aIsCommentary !== (bItem.type === 'CommentaryResource'))
            return aIsCommentary ? 1 : -1;
        }
        const aRank = recentRank.get(a.id) ?? recentlyUsedRank(a);
        const bRank = recentRank.get(b.id) ?? recentlyUsedRank(b);
        if (aRank !== undefined && bRank !== undefined) return aRank - bRank;
        return compareProjectsByName(a, b);
      },
    };
    if (isGroupedByKindOnly) return [context];
    const offers = (id: UnifiedProjectPickerExtraGrouping) =>
      groupings?.some((offered) => offered === id) ?? false;
    const builtIn = (id: UnifiedProjectPickerExtraGrouping) =>
      BUILT_IN_GROUPINGS.filter((grouping) => grouping.id === id && offers(id));
    if (interfaceMode !== 'power')
      return [context, ...builtIn('lastUsed'), ...builtIn('language'), ...builtIn('type')];
    // Power opens on "Last used" — open tabs, then recently used, then the rest — with Language
    // next, then Context, then Type.
    const opened = new Set(openTabs.map((tab) => tab.projectId));
    const lastUsed: ProjectSelectorGrouping = {
      id: LAST_USED_GROUPING_ID,
      label: STRINGS.lastUsedGroupingLabel,
      getGroupKey: (project) => {
        if (opened.has(project.id)) return LAST_USED_SECTION.opened;
        return itemsById.get(project.id)?.lastUsedIso
          ? LAST_USED_SECTION.recent
          : LAST_USED_SECTION.other;
      },
      getSectionHeading: (key) => LAST_USED_HEADINGS.get(key) ?? key,
      compareSections: (a, b) =>
        LAST_USED_SECTION_ORDER.indexOf(a.key) - LAST_USED_SECTION_ORDER.indexOf(b.key),
      // Newest first wherever a last use is known; alphabetical otherwise.
      compareProjects: (a, b) => {
        const aUsed = itemsById.get(a.id)?.lastUsedIso ?? '';
        const bUsed = itemsById.get(b.id)?.lastUsedIso ?? '';
        if (aUsed !== bUsed) return bUsed.localeCompare(aUsed);
        return compareProjectsByName(a, b);
      },
    };
    // Language and Type list many sections, so they open with every section collapsed.
    const collapsed = (id: UnifiedProjectPickerExtraGrouping) =>
      builtIn(id).map((grouping) => ({ ...grouping, areSectionsCollapsedByDefault: true }));
    return [
      ...(offers('lastUsed') ? [lastUsed] : []),
      ...collapsed('language'),
      context,
      ...collapsed('type'),
    ];
  }, [
    hasFewRecent,
    isGroupedByKindOnly,
    interfaceMode,
    openTabs,
    itemsById,
    sectionOf,
    recentRank,
    groupings,
    currentProjectShortName,
    pinnedItem,
    hasTeamSection,
    hasTeamItems,
    isRestListedOnlyWhileSearching,
    recentlyUsedRank,
    selectedSection,
    leadingItem,
    otherSectionHeading,
    isTeamSectionCollapsedByDefault,
    isOtherTextsOneSection,
    recentTexts?.isPerProject,
    itemOrder,
  ]);

  // `isUngrouped`'s one plain list. The pinned row still shows only for a search that matches it,
  // under its own heading; the list itself never has one.
  // With `recentTexts`, the list holds only the team and recently used texts, in `itemOrder`
  // where it names them.
  const ungroupedGroupings = useMemo<readonly ProjectSelectorGrouping[]>(
    () => [
      {
        id: UNGROUPED_GROUPING_ID,
        label: STRINGS.contextGroupingLabel,
        getGroupKey: (project) => {
          if (project.id === pinnedItem?.id) return SECTION.pinned;
          const item = itemsById.get(project.id);
          const section = item && sectionOf(item);
          return recentTexts && section !== SECTION.team && section !== SECTION.recentlyUsed
            ? UNGROUPED_UNLISTED_SECTION
            : UNGROUPED_SECTION;
        },
        getSectionHeading: (key) =>
          key === SECTION.pinned && pinnedItem ? pinnedItem.heading : '',
        isSectionListedOnlyWhileSearching: (key) =>
          (key === SECTION.pinned && !pinnedItem?.isAlwaysListed) ||
          key === UNGROUPED_UNLISTED_SECTION,
        isSectionCountHidden: () => true,
        compareSections: (a) => (a.key === SECTION.pinned ? -1 : 1),
        compareProjects: (a, b) => {
          const aOrder = itemOrder?.indexOf(a.id) ?? -1;
          const bOrder = itemOrder?.indexOf(b.id) ?? -1;
          if (aOrder >= 0 && bOrder >= 0) return aOrder - bOrder;
          if (aOrder >= 0 || bOrder >= 0) return aOrder < 0 ? 1 : -1;
          return compareProjectsByName(a, b);
        },
      },
    ],
    [pinnedItem, itemsById, sectionOf, recentTexts, itemOrder],
  );

  const hasLocalProjects = kind === 'resources' || selectorProjects.length > 0;

  // Rows for what is not on this computer, offered to a search after every other section: server
  // projects in the title bar, DBL resources and server projects in the resource pickers. The
  // title bar also lists its server projects without a search on an install with no local project.
  const searchOnlyProjects = useMemo<ProjectSelectorSearchOnlyProject[]>(
    () =>
      items
        .filter((item) => {
          // A resource picker never offers the project it picks resources for.
          if (item.isHidden || (kind === 'resources' && item.id === currentProjectId)) return false;
          if (item.status === 'sharedNotInstalled') return true;
          return kind === 'resources' && item.status === 'dblNotInstalled';
        })
        .map((item) => ({
          ...toSelectorProject(item),
          hint: searchOnlyHint(item, inFlight.has(item.id)),
          hintTooltip: searchOnlyHintTooltip(item),
        })),
    [items, kind, inFlight, currentProjectId],
  );

  const localizedStrings = useMemo<ProjectSelectorLocalizedStrings>(
    () => ({
      ariaLabel: strings.ariaLabel,
      buttonPlaceholder:
        placeholder ??
        (isMulti && 'multiPlaceholder' in strings
          ? strings.multiPlaceholder
          : strings.buttonPlaceholder),
      searchPlaceholder: searchPlaceholder ?? strings.searchPlaceholder,
      commandEmptyMessage: strings.commandEmptyMessage,
      searchOnlySectionHeading: strings.searchOnlySectionHeading,
      clearAll: unselectAllLabel,
    }),
    [strings, isMulti, placeholder, searchPlaceholder, unselectAllLabel],
  );

  const footerAction = useMemo(
    () =>
      onMoreItems
        ? {
            label: moreItemsLabel ?? strings.moreItems,
            icon:
              isMoreItemsHome && !isMoreItemsReveal ? (
                <HomeIcon className="tw:size-4" />
              ) : undefined,
            onSelect: onMoreItems,
          }
        : undefined,
    [strings, onMoreItems, moreItemsLabel, isMoreItemsHome, isMoreItemsReveal],
  );

  // "More resources…": browse the DBL resources not on this computer, alphabetically, in batches.
  // Server projects stay reachable by searching only.
  const searchOnlyPaging = useMemo<ProjectSelectorSearchOnlyPaging | undefined>(() => {
    if (kind !== 'resources' || onMoreItems) return undefined;
    return {
      revealLabel: strings.moreItems,
      allLoadedLabel: STRINGS.allAvailableLoaded,
      loadingLabel: STRINGS.loadingMore,
      batchSize: AVAILABLE_BATCH_SIZE,
      pagedProjects: searchOnlyProjects
        .filter((project) => itemsById.get(project.id)?.status === 'dblNotInstalled')
        .sort(compareProjectsByName),
      onLoadMore: onLoadMoreAvailable,
    };
  }, [kind, strings, searchOnlyProjects, itemsById, onLoadMoreAvailable, onMoreItems]);

  // The render callbacks below are pure and hook-free: the selector calls them once per visible
  // row on every render.

  // Same icons as Home's rows: the Paratext logo for a project (monochrome when read-only), an
  // open book for every resource type.
  const renderProjectIcon = useCallback(
    (project: ProjectSelectorProject) => {
      const item = itemsById.get(project.id);
      // Simple keeps the colored logo for the title bar's project picker, where the editable
      // projects are the point; its resource pickers draw every project monochrome.
      const isColored = kind === 'projects' || interfaceMode === 'power';
      if (item?.type === 'Project')
        return <ParatextProjectLogo isEditable={isColored && !item.isReadOnly} />;
      // A resource shows the icon of the tab and menu entry for its kind.
      const Icon = item ? resourceTypeIcon(item.type) : BookOpen;
      return <Icon className="tw:shrink-0" size={16} />;
    },
    [itemsById, kind, interfaceMode],
  );

  // The projects that use a resource, by short name; empty for a project or an unused resource.
  const usedByNames = useCallback(
    (project: ProjectSelectorProject): string | undefined => {
      if (kind !== 'resources') return undefined;
      const item = itemsById.get(project.id);
      if (!item?.teamProjectIds?.length || !isListed(item)) return undefined;
      return item.teamProjectIds.map((id) => itemsById.get(id)?.shortName ?? id).join(', ');
    },
    [kind, itemsById],
  );

  // A row's muted trailing icon, with its own tooltip. The title bar's projects show the team
  // layout icon when their administrator set a team layout. A resource some project's team layout
  // uses shows the team layout icon too, naming those projects, in Power's context sections only
  // (on its "Team texts" rows, which may come from several projects' teams).
  const renderTrailingIndicator = useCallback(
    (project: ProjectSelectorProject, activeGrouping: string) => {
      if (kind === 'projects') {
        // Team layouts are Simple-only, like the title bar picker that shows them.
        if (interfaceMode === 'power') return undefined;
        if (!itemsById.get(project.id)?.hasTeamLayout) {
          if (!customLayoutProjectIds?.has(project.id)) return undefined;
          return {
            node: <UserRound role="img" aria-label={STRINGS.hasCustomLayout} size={14} />,
            label: STRINGS.hasCustomLayout,
          };
        }
        return {
          node: <PanelsTopLeft role="img" aria-label={STRINGS.hasTeamLayout} size={14} />,
          label: STRINGS.hasTeamLayout,
        };
      }
      // Only Power's context sections show the "used by" icon (on its "Team texts" rows).
      // Simple's context sections say "Team texts" instead, and the other groupings leave it out.
      if (interfaceMode !== 'power' || activeGrouping !== CONTEXT_GROUPING_ID) return undefined;
      const names = usedByNames(project);
      if (!names) return undefined;
      const label = `${STRINGS.usedBy} ${names}`;
      return {
        node: (
          <span role="img" aria-label={label} className="tw:flex">
            <PanelsTopLeft size={14} aria-hidden />
          </span>
        ),
        label,
      };
    },
    [kind, itemsById, interfaceMode, usedByNames, customLayoutProjectIds],
  );

  // "Remove from recent list", on the rows of that section that are not picked: a picked one is
  // in use, so it would only come straight back. The section's last row stays.
  const getRowAction = useMemo(() => {
    const pickedIds = new Set([selectedId, ...selectedIds]);
    if (onRemoveFromList)
      return (project: ProjectSelectorProject): ProjectSelectorRowAction | undefined => {
        const item = itemsById.get(project.id);
        if (!item || pickedIds.has(item.id) || sectionOf(item) !== SECTION.user) return undefined;
        return {
          label: STRINGS.hideFromList,
          tooltip: STRINGS.hideFromListTooltip,
          icon: <X className="tw:size-3.5" />,
          onSelect: () => onRemoveFromList(item),
        };
      };
    // Per project, every recently used row can be closed; otherwise the section's last one stays.
    if (!recentTexts || (recentlyUsedCount <= 1 && !recentTexts.isPerProject)) return undefined;
    return (project: ProjectSelectorProject): ProjectSelectorRowAction | undefined => {
      const item = itemsById.get(project.id);
      if (!item || pickedIds.has(item.id) || sectionOf(item) !== SECTION.recentlyUsed)
        return undefined;
      return {
        label: recentTexts.isPerProject ? STRINGS.closeRecent : STRINGS.removeFromRecent,
        tooltip: recentTexts.isPerProject ? STRINGS.closeRecent : STRINGS.removeFromRecentTooltip,
        icon: <X className="tw:size-3.5" />,
        onSelect: () => recentTexts.onRemove(item),
      };
    };
  }, [
    onRemoveFromList,
    recentTexts,
    recentlyUsedCount,
    selectedId,
    selectedIds,
    itemsById,
    sectionOf,
  ]);

  const handleChangeSelection = useCallback(
    ({ projectId }: { projectId: string }) => {
      const item = itemsById.get(projectId);
      if (item) onSelect?.(item);
    },
    [itemsById, onSelect],
  );

  const multiSelection = useMemo(
    () => ({ pairs: selectedPairs ?? selectedIds.map((projectId) => ({ projectId })) }),
    [selectedPairs, selectedIds],
  );
  const handleChangeMultiSelection = useCallback(
    ({ pairs }: { pairs: ProjectSelectorProjectPair[] }) => {
      if (onChangeSelectedPairs) onChangeSelectedPairs(pairs);
      else onChangeSelectedIds?.(pairs.map((pair) => pair.projectId));
    },
    [onChangeSelectedPairs, onChangeSelectedIds],
  );

  const handleRowHoverChange = useMemo(
    () =>
      onRowHoverChange
        ? (
            row:
              | { projectId: string; scrollGroupId: ProjectSelectorProjectPair['scrollGroupId'] }
              | undefined,
          ) =>
            onRowHoverChange(
              row ? { id: row.projectId, scrollGroupId: row.scrollGroupId } : undefined,
            )
        : undefined,
    [onRowHoverChange],
  );

  // Get / Install keeps the dropdown open on the row while it runs; once done, the dropdown closes
  // on it picked.
  const handleSelectSearchOnlyProject = useCallback(
    async (projectId: string) => {
      const item = itemsById.get(projectId);
      // Picking a row whose Get / Install is already running starts nothing new.
      if (!item || inFlight.has(projectId) || !onItemAction) return;
      await onItemAction(item, {
        kind: item.status === 'sharedNotInstalled' ? 'get' : 'install',
      });
      onSelect?.({
        ...item,
        status: item.type === 'Project' ? 'installedProject' : 'installedResource',
      });
    },
    [itemsById, inFlight, onItemAction, onSelect],
  );

  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      if (isOpen && onOpenInstead) onOpenInstead();
      else onOpenChange?.(isOpen);
    },
    [onOpenInstead, onOpenChange],
  );
  // A parent that opens the dropdown itself (an empty state) gets `onOpenInstead` too.
  useEffect(() => {
    if (!open || !onOpenInstead) return;
    onOpenChange?.(false);
    onOpenInstead();
  }, [open, onOpenInstead, onOpenChange]);

  const handleRenderTriggerLabel = useMemo(
    () =>
      renderTriggerLabel
        ? (selected: ProjectSelectorProject | undefined) =>
            renderTriggerLabel(selected ? itemsById.get(selected.id) : undefined)
        : undefined,
    [renderTriggerLabel, itemsById],
  );

  const commonProps = {
    projects: selectorProjects,
    openTabs,
    // Simple's multi-select pickers list their rows in one alphabetical list, without sections or
    // a grouping to pick. Power's keep its groupings; only "Last used" lists an open project once
    // per scroll group.
    availableGroupings: (() => {
      if (isUngrouped) return ungroupedGroupings;
      if (isMulti && interfaceMode !== 'power' && !isMultiGrouped) return NO_GROUPINGS;
      return availableGroupings;
    })(),
    scrollGroupGroupingIds: isMulti && interfaceMode === 'power' ? LAST_USED_ONLY : undefined,
    defaultGrouping: (() => {
      if (isUngrouped) return UNGROUPED_GROUPING_ID;
      if (isMulti && interfaceMode !== 'power' && !isMultiGrouped) return NO_GROUPING;
      return interfaceMode === 'power' && groupings?.some((id) => id === LAST_USED_GROUPING_ID)
        ? LAST_USED_GROUPING_ID
        : CONTEXT_GROUPING_ID;
    })(),
    localizedStrings,
    renderProjectIcon: hasRowIcons ? renderProjectIcon : undefined,
    renderProjectTrailingIndicator: renderTrailingIndicator,
    getProjectRowAction: getRowAction,
    footerAction,
    isFooterActionReveal: isMoreItemsReveal,
    // The project rows end in team layout icons, so the button keeps to the other side.
    isScrollToTopAtStart: kind === 'projects',
    // A resource picker's rows have their own icons; its Home icon lines up with the check marks.
    isFooterIconAtCheckMark: kind === 'resources',
    isFooterActionCentered: isMoreItemsCentered,
    isClearAllInFooter: isUnselectAllInFooter,
    isLockedRowPlain,
    unsearchedEmptyMessage: recentTexts ? STRINGS.noRecentResources : undefined,
    searchOnlyPaging,
    formatSectionCount,
    searchOnlyProjects,
    // No other project on this computer to fill "Others": ones from the server do.
    showSearchOnlyProjectsWithoutQuery:
      !hasLocalProjects || (hasFewRecent && otherLocalIds.size === 0),
    searchOnlyPreview:
      hasFewRecent && otherLocalIds.size === 0
        ? { limit: otherProjectLimit, heading: STRINGS.sectionOthers }
        : undefined,
    onSelectSearchOnlyProject: handleSelectSearchOnlyProject,
    buttonClassName,
    buttonVariant,
    isModal: isInDialog,
    triggerLeadingIcon,
    triggerLeadingIconTooltip,
    isDisabled,
    isInvalid,
    triggerDescribedBy,
    opensAtTop: isOpenedAtTop || hasTeamSection,
    hasTriggerTooltip,
    hasShowOnlySelected: hasShowOnlySelected ?? isMulti,
    triggerHiddenIds,
    open: onOpenInstead ? false : open,
    onOpenChange: handleOpenChange,
    // Simple's project picker stays plain; its resource pickers, like Power's, offer the Compact
    // view in the ⋮ menu.
    hasViewOptions: hasViewOptions ?? (interfaceMode === 'power' || kind === 'resources'),
    hasSearch,
    hasCollapsibleSections,
    // Power's pickers, every multi-select one and those that ask for it list one line per row by
    // default.
    isCompactViewByDefault: interfaceMode === 'power' || isMulti || isCompactByDefault,
    onRowHoverChange: handleRowHoverChange,
  };

  if (isMulti)
    return (
      <ProjectSelector
        {...commonProps}
        mode="project-multi"
        triggerLabel={multiTriggerLabel}
        selection={multiSelection}
        onChangeSelection={handleChangeMultiSelection}
      />
    );
  return (
    <ProjectSelector
      {...commonProps}
      mode="project"
      selection={{ projectId: selectedId }}
      onChangeSelection={handleChangeSelection}
      triggerLabelFormat="shortNameAndFullName"
      renderTriggerLabel={handleRenderTriggerLabel}
    />
  );
}

export default UnifiedProjectPicker;
