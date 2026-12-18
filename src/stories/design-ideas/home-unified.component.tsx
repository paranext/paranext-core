/*
 * Design-ideas prototype: a copy of the Home component (extensions/src/platform-get-resources/src/
 * home.component.tsx) *combined* with the Get Resources component
 * (extensions/src/platform-get-resources/src/get-resources.component.tsx) into a SINGLE table-based
 * UI.
 *
 * This file lives in the core Storybook's "Design ideas" folder (src/stories/design-ideas/) so it
 * can be iterated on without touching production code. Nothing here is imported by the real app.
 * Once a direction is chosen, the real Home/GetResources components in
 * `extensions/src/platform-get-resources/` will be updated to match.
 *
 * What is being explored:
 *   - Single unified list showing installed projects, S/R-able projects on the server, and DBL
 *     resources that are not yet installed — searchable/filterable together.
 *   - Clear per-row status (locally-available / S/R available / DBL only / update-available).
 *   - Filters for type + language, with local-language quick toggle and active-filter chips.
 *   - Sort by columns, plus a "recent first" toggle that floats last-used items to the top.
 *   - Actions unified into a single "primary action" button (Open / Get / Sync / Update) plus an
 *     overflow menu for less-common actions (Remove, Send when locally available, etc.).
 *   - Optional multi-select gate: multi-select is only allowed among items with the same status
 *     (per the "Multiselect operations" nice-to-have in the user story).
 *
 * The prop / callback shape mirrors the real Home + GetResources components so the wiring back into
 * PAPI is straightforward.
 */

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  Checkbox,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Filter,
  Label,
  MultiSelectComboBox,
  MultiSelectComboBoxEntry,
  SearchBar,
  Spinner,
  Switch,
  Table,
  Tabs,
  TabsList,
  TabsTrigger,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from 'platform-bible-react';
import { hasDistinctFullName } from 'platform-bible-utils';
import {
  BookCopy,
  BookOpen,
  CircleCheckBig,
  Copyright,
  Download,
  Eye,
  EyeOff,
  MessageSquare,
  RefreshCw,
  Search,
  Settings,
  SquareArrowOutUpRight,
  Trash2,
  Upload,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  ChevronUp,
  Ellipsis,
  ExternalLink,
  SquareMousePointer,
  Languages,
  Minus,
  Plus,
  ScrollText,
  Star,
  GlobeOff,
  PanelsTopLeft,
  Wrench,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  Fragment,
  ReactNode,
  SVGProps,
  UIEvent,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  isShownByProjectResourceFilter,
  ProjectResourceFilter,
  ProjectResourceFilterOption,
  ProjectResourceFilterValue,
} from '../../../extensions/src/platform-get-resources/src/project-resource-filter.component';
import { ColumnCheckCount } from './column-check-count.component';
import { ParatextProjectLogo } from './paratext-project-logo.component';
import { resourceTypeIcon } from './resource-type-icon';

// User-facing strings collected in one place. In production these would be pulled from the
// localization store; the prototype uses English defaults so the design idea is legible in isolation.
const STRINGS = {
  headerTitle: 'Home',
  searchPlaceholder: 'Search projects & resources by name, language, or type',
  filterLanguage: 'Language',
  anyLanguage: 'Any language',
  onlyMyLanguages: 'Your languages',
  onlyMyLanguagesTooltip:
    'Filter to languages that are already installed among your projects and resources.',
  myLanguagesHeading: 'Languages of your projects and resources:',
  myLanguagesMore: '{count} more',
  myLanguagesNone: 'No projects or resources are installed yet.',
  clearAll: 'Clear filters',
  usedBy: 'Used by',
  filtersActive: 'Filters:',
  shortName: 'Short name',
  fullName: 'Full name',
  language: 'Language',
  type: 'Type',
  lastUsed: 'Last used',
  action: 'Action',
  status: 'Status',
  open: 'Open',
  install: 'Install',
  get: 'Get',
  sync: 'Sync',
  update: 'Update',
  remove: 'Remove',
  showInDbl: 'Show in DBL',
  hide: 'Hide',
  unhide: 'Unhide',
  hiddenGroup: 'Hidden ({count})',
  hiddenLabel: 'Hidden',
  teamSharedReason: 'Shared by a project team; only a project administrator can remove it.',
  moreActions: 'More actions',
  openTabsBadge: '{count} Open',
  openTabsHeading: 'Open tabs · {name}',
  openTabsBadgeLabel: 'Open tabs for {name}: {count}',
  // The section headings and tool labels follow the editor tab's menu (its contributed menu data).
  // An ellipsis marks each entry that opens a tab.
  menuSectionProject: 'Project',
  menuSectionResource: 'Resource',
  menuSectionTools: 'Tools',
  toolManageBooks: 'Manage books…',
  toolProjectSettings: 'Project settings…',
  toolCopyright: 'Copyright ©',
  toolFind: 'Find…',
  toolComments: 'Comments…',
  toolBasicChecks: 'Basic checks…',
  toolInventoryCharacters: 'Inventory: Characters…',
  toolInventoryRepeatedWords: 'Inventory: Repeated Words…',
  toolInventoryMarkers: 'Inventory: Markers…',
  toolInventoryPunctuation: 'Inventory: Punctuation…',
  toolMarkersChecklist: 'Markers Checklist…',
  toolInventories: 'Inventories',
  inventoryCharacters: 'Characters…',
  inventoryRepeatedWords: 'Repeated Words…',
  inventoryMarkers: 'Markers…',
  inventoryPunctuation: 'Punctuation…',
  toolBiblicalTerms: 'Biblical Terms (by Biblica)…',
  moreActionsUpdateAvailable: 'More actions — update available',
  installed: 'Installed',
  onComputerSuffix: 'on this computer',
  hiddenSuffix: 'hidden',
  clearFiltersToShowAll: 'Clear filters to show all',
  clearFiltersToShowInstalledResources: 'Clear filters to show {count} installed resources',
  selectionSuffix: 'selected',
  showSelectedOnly: 'Show only selected',
  clearSelection: 'Select None',
  clearSelectionAria: 'Select None',
  headerSelectAll: 'Select all',
  headerClearAll: 'Clear all',
  presetLabel: 'Select & filter:',
  presetEdited: 'Edited',
  presetEditedTooltip: 'Projects edited by you or others',
  presetUpdated: 'Updated',
  presetUpdatedTooltip: 'Updated resources',
  presetNew: 'New',
  presetNewTooltip: 'Projects new for you',
  presetOnComputer: 'On this computer',
  presetOnComputerTooltip: 'Projects and resources installed on this computer',
  downloadPrefix: 'Get',
  downloadAvailableSuffix: 'available',
  downloadTypeResourcesPlural: 'resources',
  typeProjectPlural: 'Projects',
  typeScripturePlural: 'Bible texts',
  typeCommentaryPlural: 'Commentaries',
  typeERPlural: 'Enhanced Resources',
  typeSLRPlural: 'Source Languages',
  typeDictionaryPlural: 'Dictionaries',
  typeXRPlural: 'XML Resources',
  downloadMoreTooltip:
    'Browse and install additional resources from DBL that match your current search.',
  downloadMoreZero: 'No additional resources on DBL match your current search.',
  modalRowUiOpenPrimary: 'Open on right',
  modalRowUiOpenInline: 'Open inline + actions right',
  modalRowUiActionInline: 'Action inline',
  downloadModalTitle: 'Get resources',
  downloadModalDescription:
    'Browse resources from DBL and manage the ones already installed on this computer. Search and filter to find what you need.',
  downloadModalInstall: 'Install',
  downloadModalUpdate: 'Update',
  downloadModalInstalled: 'Installed',
  downloadModalClose: 'Close',
  modalSectionInstalled: 'On this computer',
  modalSectionAvailable: 'Available for download',
  close: 'Close',
  downloadModalNoResults: 'No resources match your search.',
  downloadModalCount: 'resources',
  hiddenSelectedSingular: 'selected item is hidden by the current filter',
  hiddenSelectedPlural: 'selected items are hidden by the current filter',
  badgeEdited: 'Edited',
  badgeUpdate: 'Update',
  badgeNew: 'New',
  badgeDbl: 'DBL',
  languageSelectedSingular: 'language selected',
  languageSelectedPlural: 'languages selected',
  noResults: 'No projects or resources match your filters.',
  browseDblCta: 'Nothing local yet — search or browse resources on DBL to get started.',
  loadingMore: 'Loading more…',
  actionTipInstall: 'Available on DBL — install to open.',
  actionTipGet: 'Available on the send/receive server — get to work with it locally.',
  actionTipUpdate: 'A newer version is available on DBL.',
  newVersionFrom: 'New version from {date}',
  actionTipOpenProject: 'Editable project on this machine.',
  actionTipOpenResource: 'Read-only resource on this machine.',
  readOnlyProject: 'Read-only',
  admin: 'Your role: admin',
  localOnly: 'Only on this computer, not registered',
  teamLayoutNotSent: 'Team layout not sent',
  editTeamLayout: 'Edit team layout',
  registerProject: 'Register project',
  newTeamLayout: 'New team layout',
  editedOnServer: 'Edited on the server:',
  editedLocally: 'Edited locally:',
  syncNoDetails: 'Local edits are not yet on the send/receive server.',
  removeConfirmTitlePrefix: 'Remove',
  removeConfirmBody: 'This deletes the local copy. You can re-download it from DBL later.',
  removeConfirmBodyProject:
    'This deletes the project from this computer. Changes that have not been sent to the send/receive server will be lost.',
  cancel: 'Cancel',
  confirmRemove: 'Remove',
  sizeMbSuffix: 'MB',
  typeScripture: 'Bible text',
  typeCommentary: 'Commentary',
  typeER: 'Enhanced Resource',
  typeSLR: 'Source Language',
  typeDictionary: 'Dictionary',
  typeXR: 'XML Resource',
  typeProject: 'Project',
  never: 'Never',
  filterAll: 'All',
  filterParatextProjects: 'Paratext projects',
  filterResources: 'Resources',
  filterByValue: 'Filter by: {filter}',
} as const;

/**
 * Combined type covering the union of a local project, a shared (S/R) project, and a DBL resource.
 * A single row in the unified list resolves to exactly one of these states via `deriveStatus`.
 */
export type UnifiedItemType =
  | 'Project'
  | 'ScriptureResource'
  | 'CommentaryResource'
  | 'EnhancedResource'
  | 'SourceLanguageResource'
  | 'DictionaryResource'
  | 'XmlResource';

/**
 * A row's status. The status column and primary action button both key off this — mapping is
 * intentionally exhaustive so the UI is fully deterministic given the input data.
 */
export type UnifiedStatus =
  | 'installedProject'
  | 'installedResource'
  | 'installedNeedsSync'
  | 'installedNeedsUpdate'
  | 'sharedNotInstalled'
  | 'dblNotInstalled';

export type UnifiedItem = {
  id: string;
  shortName: string;
  fullName: string;
  language: string;
  type: UnifiedItemType;
  status: UnifiedStatus;
  /** ISO date string of the last time the user opened or synced this item (undefined = never). */
  lastUsedIso?: string;
  /** DBL bundle size in MB (only meaningful for DBL resources). */
  sizeMb?: number;
  /** ISO date of the newest edit on the send/receive server (only meaningful for Sync rows). */
  editedOnServerIso?: string;
  /** ISO date of the newest local edit that has not been sent (only meaningful for Sync rows). */
  editedLocallyIso?: string;
  /**
   * Resources only: ids of the local projects whose team shares this resource — a project
   * administrator put it on the project's resource list, so only an administrator can remove it,
   * and the user cannot hide it.
   */
  teamProjectIds?: string[];
  /** Resources only: whether the user added this resource to their own resource list. */
  isUserChoice?: boolean;
  /**
   * The user hid this item: it is left out of every picker and listed only in Home's collapsed
   * Hidden group. Hiding is the only way to unlist an item; Remove uninstalls it.
   */
  isHidden?: boolean;
  /** Resources with an update: when the newer version was published on DBL. */
  newVersionIso?: string;
  /** Projects only: the project's administrator has set a team layout for it. */
  hasTeamLayout?: boolean;
  /** Projects only: the user is one of the project's administrators. */
  isAdmin?: boolean;
  /**
   * Projects only: an administrator chose "Not now" for a team layout on a project without one, so
   * the editor's team layout button no longer calls for one.
   */
  isTeamLayoutPostponed?: boolean;
  /**
   * Projects only: the ISO date a team layout was saved on this computer that has not been sent
   * yet. The project needs a Sync, whose reason names the layout.
   */
  teamLayoutSavedIso?: string;
  /**
   * Projects only: the project is on this computer alone, not on the Send/Receive server. Whoever
   * created it administers it, so it is never also marked as administered (`isAdmin`).
   */
  isLocalOnly?: boolean;
  /**
   * Projects only: the user cannot edit this project's text. Its Paratext logo is monochrome rather
   * than colored, which says so without a separate lock icon.
   */
  isReadOnly?: boolean;
};

export type UnifiedItemAction =
  | { kind: 'open'; batch?: boolean }
  /** `durationMs`: how long the mock download takes, for a large resource; 900 ms otherwise. */
  | { kind: 'install'; batch?: boolean; durationMs?: number }
  | { kind: 'get'; batch?: boolean; durationMs?: number }
  | { kind: 'sync'; batch?: boolean }
  | { kind: 'update'; batch?: boolean }
  | { kind: 'remove' }
  | { kind: 'hide' }
  | { kind: 'unhide' }
  /** Opens the resource's page on the DBL website, outside the app. */
  | { kind: 'showInDbl' }
  /** Opens the Team layout dialog for a project the user administers. */
  | { kind: 'editTeamLayout' }
  /** Registers a project that is only on this computer, so it can be shared with a team. */
  | { kind: 'registerProject' };

/** A checkbox ending the download modal's rows, for a list kept outside it: see `modalListCheckbox`. */
export type ModalListCheckbox = {
  /** The checkbox column's heading. */
  heading: string;
  isListed: (item: UnifiedItem) => boolean;
  onToggle: (item: UnifiedItem) => void;
  /** Rows whose checkbox the user can change; others show it disabled, checked or not. */
  canChange: (item: UnifiedItem) => boolean;
  /**
   * The footer's count of what the list holds, with its checkmark under the checkboxes. The footer
   * then lays out as the list's own Home does: Close in the middle, this count at the end.
   */
  selectedCount?: { label: string; count: number };
};

/** An action that takes the place of Open on a download modal row: see `rowUseAction`. */
export type RowUseAction = {
  label: string;
  tooltip: string;
  onUse: (item: UnifiedItem) => void;
  /** Whether a row is already used; such a row shows `usedLabel`, disabled, instead. */
  isUsed?: (item: UnifiedItem) => boolean;
  usedLabel?: string;
  /** A used row shows `usedLabel` as plain text, without a button or menu. */
  isUsedLabelText?: boolean;
  /** Whether a row can be used at all; other rows keep their usual buttons. Defaults to all. */
  isUsable?: (item: UnifiedItem) => boolean;
};

export type HomeUnifiedProps = {
  items: UnifiedItem[];
  isLoading?: boolean;
  headerContent?: ReactNode;
  /**
   * Callback fired when the user takes an action on a row. May return a Promise; a rejected Promise
   * keeps the row selected after a batch operation so the user can retry it. `action.batch` is set
   * to `true` when the action originates from a footer batch button so the callback can differ
   * between one-off and batch semantics (e.g. suppressing side effects that would reorder the
   * list).
   */
  onItemAction?: (item: UnifiedItem, action: UnifiedItemAction) => void | Promise<void>;
  /** IDs currently in-flight — those rows show a spinner in place of the action button. */
  inFlightIds?: string[];
  /**
   * True when more items exist beyond `items` and can be paged in via `onFetchMore` (e.g. because
   * only the first N were fetched initially). Enables the bottom "Loading more…" affordance and the
   * scroll-triggered fetch.
   */
  hasMore?: boolean;
  /**
   * Callback to request the next batch (or all remaining items). Fires on near-bottom scroll and
   * whenever the user starts filtering/searching, so filters always apply against the full set.
   */
  onFetchMore?: () => void;
  // downloadMore variant only. Total count of DBL-not-installed resources available for
  // download, supplied by the caller via a lightweight count-only backend call (not by iterating
  // `items`). Lets the Home view show `Get resources {n} available` without paging in the
  // full DBL catalog upfront — the catalog is only fetched when the user opens the modal. If
  // omitted, the button falls back to "Get resources" with no count.
  dblAvailableCount?: number;
  /** Layout variant. See the exported `HomeUnifiedVariant` doc for behavior differences. */
  variant?: HomeUnifiedVariant;
  /**
   * Classes merged onto Home's card, which fills the viewport by default. A host that shows Home in
   * a window of its own passes `tw:h-full`.
   */
  className?: string;
  /**
   * Controls whether the download modal is open. Pass together with `onDownloadOverlayOpenChange`
   * to let a parent open it; when omitted, the component keeps its own open state.
   */
  isDownloadOverlayOpen?: boolean;
  /** Fires whenever the download modal asks to open or close. */
  onDownloadOverlayOpenChange?: (open: boolean) => void;
  /** The types the download modal's type filter starts on when `isDownloadOverlayOpen` opens it. */
  downloadOverlayTypes?: UnifiedItemType[];
  /**
   * The search the download modal starts on when `isDownloadOverlayOpen` opens it, as a picker's
   * "More resources…" hands over. A search typed in the modal is never handed back.
   */
  downloadOverlaySearch?: string;
  /**
   * The search Home starts on, as a picker's "More projects…" hands over. Read when Home mounts; a
   * search typed in Home is never handed back.
   */
  initialTextFilter?: string;
  /**
   * Render only the download modal and the remove-confirmation dialog, with no Home card, so
   * another surface (e.g. a resource panel's "Get resources" button) can open the modal through
   * `isDownloadOverlayOpen`.
   */
  overlayOnly?: boolean;
  /**
   * The All / Paratext projects / Resources dropdown's starting value. Clear filters still resets
   * it to All.
   */
  initialProjectResourceFilter?: ProjectResourceFilterValue;
  /**
   * For a download modal opened to choose something: on each resource on this computer, the split
   * button's primary half becomes this action — "Use in left column" when opened from the model
   * text column, "Use in text collection" from the text collection — and Open moves into its menu.
   * `tooltip` explains it; `onUse` gets the row's item.
   */
  rowUseAction?: RowUseAction;
  /**
   * The download modal's action for the rows `rowUseAction` does not take, whatever opened it —
   * such as "Use commentary" on every commentary in Simple.
   */
  defaultRowUseAction?: RowUseAction;
  /**
   * For Home used to open something (Power's New Tab): every row on this computer's primary button
   * is Open, with Sync and Update only in its menu, as in Simple.
   */
  isOpenFocused?: boolean;
  /** `false` leaves out the header's "Get resources" button. Defaults to `true`. */
  showDownloadButton?: boolean;
  /**
   * Gives each row of Home and Get resources its primary button and, beside it, a separate "…"
   * button for the row's other actions, instead of one split button with a chevron.
   */
  isRowMenuSeparate?: boolean;
  /** `false` leaves Edit team layout out of the rows' menus, for a user who may not edit it. */
  isTeamLayoutEditable?: boolean;
  /**
   * `false` leaves out the header's filters (the type filters and the project / resource scope),
   * keeping only the search box — for Home used to open something (Power's New Tab). Defaults to
   * `true`.
   */
  showFilters?: boolean;
  /**
   * Set when Home is hosted in a dialog: the header keeps its end clear of the dialog's own close
   * X, and a Close button in the footer calls this.
   */
  onClose?: () => void;
  /**
   * The interface mode Home is shown in. `'simple'` makes Open the primary action of every row on
   * this computer (Sync / Update move to the top of the row menu, whose chevron turns primary to
   * flag them), and makes the list single-select: no checkboxes, no batch footer. Defaults to
   * `'power'`.
   */
  interfaceMode?: 'simple' | 'power';
  /**
   * Power: the tabs open for a row's project or resource. A row with any shows an "N Open" badge
   * whose menu lists them, editors first, and goes to the one picked.
   */
  openTabsFor?: (item: UnifiedItem) => readonly HomeOpenTab[];
  /** Brings an open tab to the front; called from a row's "N Open" menu. */
  onGoToTab?: (tabId: string) => void;
  /**
   * Called with the tab an entry of a row's "N Open" menu stands for while that entry is hovered or
   * focused, and with `undefined` once it is not, so the window can point the tab out.
   */
  onTabHoverChange?: (tabId: string | undefined) => void;
  /**
   * Power: opens a tool for a row's project or resource from its menu (Find, Checks, Inventories
   * and more). Without it, the menu lists only the row's actions.
   */
  onRowTool?: (item: UnifiedItem, tool: HomeRowTool) => void;
  /**
   * Home and its download modal list only these types (every type, when empty), without their type
   * filters. Clear filters keeps them.
   */
  fixedTypes?: readonly UnifiedItemType[];
  /** Simple: each download modal row ends with a checkbox for a list kept outside the modal. */
  modalListCheckbox?: ModalListCheckbox;
  /**
   * The list in sections under plain headings, in `headings` order, as a picker groups them; a row
   * whose `sectionOf` names no heading goes in the last section. Headings never collapse.
   */
  rowSections?: {
    headings: readonly { key: string; heading: string }[];
    sectionOf: (item: UnifiedItem) => string;
    /** Sections that start collapsed; each heading opens and closes its section. */
    collapsedByDefault?: readonly string[];
    /** The row listed first in its section; the rest follow by short name. */
    leadingId?: string;
  };
  /**
   * Home opened from a resource picker: compact rows without a "…" menu (hidden rows stay listed,
   * and only Power hides or shows them), monochrome project logos, and no sorting by column.
   */
  isPickerHome?: boolean;
  /**
   * An X after a row's action, always shown, with `label` as its name and tooltip: for rows that
   * can leave a list kept outside Home, such as a picker's recently used texts.
   */
  rowClose?: {
    isShown: (item: UnifiedItem) => boolean;
    label: string;
    onClose: (item: UnifiedItem) => void;
  };
  /** In place of a row's action: this text, such as "Base / model text" for what shows elsewhere. */
  rowActionLabel?: (item: UnifiedItem) => string | undefined;
};

/** A tab open for a Home row's project or resource: an editor or a tool for it. */
export type HomeOpenTab = { id: string; label: string; kind: 'editor' | 'tool' };

/** A tool a Home row's menu opens for its project or resource. */
export type HomeRowTool =
  | 'manageBooks'
  | 'projectSettings'
  | 'copyright'
  | 'find'
  | 'comments'
  | 'basicChecks'
  | 'inventoryCharacters'
  | 'inventoryRepeatedWords'
  | 'inventoryMarkers'
  | 'inventoryPunctuation'
  | 'markersChecklist'
  | 'biblicalTerms';

/**
 * The tools a row's menu offers, as the editor tab's menu sections them: about the project (after
 * the row's own actions), then the tools that work on its text. A resource has a copyright and can
 * be searched; the rest are for projects.
 */
function rowToolSections(item: UnifiedItem): { about: HomeRowTool[]; tools: HomeRowTool[] } {
  if (item.type !== 'Project') return { about: ['copyright'], tools: ['find'] };
  return {
    about: ['manageBooks', 'projectSettings', 'copyright'],
    tools: [
      'find',
      'comments',
      'basicChecks',
      'inventoryCharacters',
      'inventoryRepeatedWords',
      'inventoryMarkers',
      'inventoryPunctuation',
      'markersChecklist',
      'biblicalTerms',
    ],
  };
}

/** The inventories, which a row's menu groups in one flyout, in this order. */
const INVENTORY_TOOLS: HomeRowTool[] = [
  'inventoryCharacters',
  'inventoryRepeatedWords',
  'inventoryMarkers',
  'inventoryPunctuation',
];

/** An inventory's name inside the Inventories flyout, which already says what they are. */
const INVENTORY_LABEL: Partial<Record<HomeRowTool, string>> = {
  inventoryCharacters: STRINGS.inventoryCharacters,
  inventoryRepeatedWords: STRINGS.inventoryRepeatedWords,
  inventoryMarkers: STRINGS.inventoryMarkers,
  inventoryPunctuation: STRINGS.inventoryPunctuation,
};

const ROW_TOOL_LABEL: Record<HomeRowTool, string> = {
  manageBooks: STRINGS.toolManageBooks,
  projectSettings: STRINGS.toolProjectSettings,
  copyright: STRINGS.toolCopyright,
  find: STRINGS.toolFind,
  comments: STRINGS.toolComments,
  basicChecks: STRINGS.toolBasicChecks,
  inventoryCharacters: STRINGS.toolInventoryCharacters,
  inventoryRepeatedWords: STRINGS.toolInventoryRepeatedWords,
  inventoryMarkers: STRINGS.toolInventoryMarkers,
  inventoryPunctuation: STRINGS.toolInventoryPunctuation,
  markersChecklist: STRINGS.toolMarkersChecklist,
  biblicalTerms: STRINGS.toolBiblicalTerms,
};

/**
 * Each tool's icon, the one the editor tab's menu gives the same entry. The inventories, the
 * markers checklist and Biblical Terms have none there, so they keep an empty icon slot.
 */
const ROW_TOOL_ICON: Partial<Record<HomeRowTool, LucideIcon>> = {
  manageBooks: BookCopy,
  projectSettings: Settings,
  copyright: Copyright,
  find: Search,
  comments: MessageSquare,
  basicChecks: CircleCheckBig,
};

/**
 * Each row action's icon in Power's row menu, which leads every entry with one as the tab menu
 * does.
 */
const MENU_ACTION_ICON: Partial<Record<UnifiedItemAction['kind'], LucideIcon>> = {
  open: SquareArrowOutUpRight,
  sync: RefreshCw,
  update: Download,
  get: Download,
  install: Download,
  editTeamLayout: PanelsTopLeft,
  registerProject: Upload,
  hide: EyeOff,
  unhide: Eye,
  remove: Trash2,
};

/** A menu entry's leading icon, or an empty slot of its size so labels stay in one column. */
function MenuIcon({ icon: Icon }: { icon?: LucideIcon }) {
  return Icon ? (
    <Icon className="tw:size-4 tw:shrink-0" aria-hidden />
  ) : (
    <span className="tw:size-4 tw:shrink-0" aria-hidden />
  );
}

/**
 * The outline "N Open" badge on a row with open tabs. Its menu lists the tabs, editors first, then
 * the tools, and picking one brings that tab to the front.
 */
function OpenTabsBadge({
  item,
  tabs,
  onGoToTab,
  onTabHoverChange,
}: {
  item: UnifiedItem;
  tabs: readonly HomeOpenTab[];
  onGoToTab?: (tabId: string) => void;
  onTabHoverChange?: (tabId: string | undefined) => void;
}) {
  if (tabs.length === 0) return undefined;
  const editors = tabs.filter((tab) => tab.kind === 'editor');
  const tools = tabs.filter((tab) => tab.kind === 'tool');
  const renderTab = (tab: HomeOpenTab) => (
    // Radix moves focus to the item under the pointer, so focus covers hover and the keyboard.
    <DropdownMenuItem
      key={tab.id}
      onClick={() => onGoToTab?.(tab.id)}
      onFocus={() => onTabHoverChange?.(tab.id)}
      onBlur={() => onTabHoverChange?.(undefined)}
    >
      <span className="tw:min-w-0 tw:flex-1 tw:truncate">{tab.label}</span>
      <SquareMousePointer className="tw:size-4 tw:text-muted-foreground" aria-hidden />
    </DropdownMenuItem>
  );
  return (
    // The row toggles its selection on click; opening the badge's menu must not.
    <div className="tw:shrink-0" onClick={(event) => event.stopPropagation()} role="presentation">
      <DropdownMenu
        // Closing by Escape or an outside click blurs no item, so clear the pointer-out here too.
        onOpenChange={(open) => {
          if (!open) onTabHoverChange?.(undefined);
        }}
      >
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={STRINGS.openTabsBadgeLabel
              .replace('{count}', String(tabs.length))
              .replace('{name}', item.shortName)}
            className="tw:rounded-md tw:outline-hidden tw:focus-visible:ring-2 tw:focus-visible:ring-ring"
          >
            <Badge variant="outline" className="tw:cursor-pointer tw:hover:bg-muted">
              {STRINGS.openTabsBadge.replace('{count}', String(tabs.length))}
            </Badge>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="tw:max-h-80 tw:w-64 tw:overflow-y-auto">
          <DropdownMenuLabel className="tw:truncate">
            {STRINGS.openTabsHeading.replace('{name}', item.fullName)}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {editors.map(renderTab)}
          {editors.length > 0 && tools.length > 0 && <DropdownMenuSeparator />}
          {tools.map(renderTab)}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

// Layout variant. Every variant shows the same Home for Simple and Power interface modes, and every
// variant's header carries both the All / Paratext projects / Resources dropdown and the type-toggle
// buttons, at every width. Hidden items sit in a collapsed "Hidden (n)" group at the bottom of the
// list in every variant.
//   'default'          — type-toggle buttons plus a badge-style language combobox.
//   'buttons'          — S/R-integration variant: type-toggle buttons, count-only language
//                        combobox, status badges next to short names, and preset select-and-filter
//                        buttons.
//   'downloadMore'     — S/R integration + hides DBL rows from the main table. The table shows
//                        only projects/resources on the computer plus new-on-server projects. A
//                        "Download more" button below the list opens a near-full-screen modal
//                        with the full DBL catalog and its own filters.
//   'downloadMoreTabs' — Same as 'downloadMore' outside the modal. Inside the modal, a Tabs bar
//                        at the top switches the row-action UI between three shapes:
//                          - Open-primary: row button is always Open (disabled for DBL); every
//                            other action lives in the ellipsis menu.
//                          - Open-inline: right-side action buttons keep their state-based
//                            shape (Install/Update/Open); an extra Open sits next to the short
//                            name for locally-available rows.
//                          - Action-inline: like Open-primary on the right, but the state badge
//                            next to the short name is replaced by the row's individual
//                            state-based action button.
//   'downloadMoreSplit' — Same as 'downloadMore', minus the status badges next to short names.
//                        Each row's action is a split button: the state-based action on the left
//                        (carrying the explanatory tooltip, as in 'default') and a chevron that
//                        opens the remaining actions. Home rows add Remove for projects and Hide
//                        for every row. The modal's language combobox has no tooltip; the
//                        "Your languages" tooltip lists the user's languages instead.
//   'unified'          — Same as 'downloadMoreSplit', with no Type or Last used column (the list
//                        still opens sorted by last use). The type moves into a tooltip on the icon
//                        and short name, with the full name and language, as on the production
//                        Home. Every row's action button is the same width, so the split chevrons
//                        line up in one column.
export type HomeUnifiedVariant =
  | 'default'
  | 'buttons'
  | 'downloadMore'
  | 'downloadMoreTabs'
  | 'downloadMoreSplit'
  | 'unified';

/** Simple mode's slot for a row's leading Sync / Update button: wide enough for "Update". */
const LEADING_BUTTON_SLOT_CLASS = 'tw:flex tw:w-16 tw:shrink-0 tw:justify-start';
/**
 * The "Short name" heading, started where the names do when rows have that slot: the first column's
 * `ps-6`, the slot's `w-16`, then the cell's `gap-3`.
 */
const SHORT_NAME_HEAD_PAST_LEADING_SLOT_CLASS =
  'tw:ps-[calc(--spacing(6)+--spacing(16)+--spacing(3))]';

/**
 * A footer summary — "12 on this computer (1 hidden)" in Home, "246 resources (1 hidden)" in Get
 * resources — counting everything, whatever the filters show. The hidden part is left out at zero.
 */
function footerSummary(count: number, suffix: string, hidden: number): string {
  const base = `${count} ${suffix}`;
  return hidden > 0 ? `${base} (${hidden} ${STRINGS.hiddenSuffix})` : base;
}

/** The date in an Update button's tooltip, e.g. "New version from Nov 2, 2026". */
const NEW_VERSION_DATE_FORMAT = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

/** How many of the user's languages the "Your languages" tooltip names before "n more". */
const MAX_LANGUAGES_IN_TOOLTIP = 5;

/**
 * Widths, in pixels, below which Home's and Get resources' tables give up room, in this order: the
 * Type column, then Language, then Full name, and last the row's buttons, which fold into one "…"
 * menu.
 */
const MIN_WIDTH_FOR = { type: 960, language: 780, fullName: 600, actionButtons: 300 } as const;

/**
 * Width below which Home's "Select & filter" label goes, leaving the preset buttons: after the Full
 * name column, before the row buttons fold.
 */
const MIN_WIDTH_FOR_PRESET_LABEL = 580;

type ColumnVisibility = {
  type: boolean;
  language: boolean;
  fullName: boolean;
  /** `false`: the action cell is one "…" menu holding every action. */
  actionButtons: boolean;
};

function columnsForWidth(width: number): ColumnVisibility {
  return {
    type: width >= MIN_WIDTH_FOR.type,
    language: width >= MIN_WIDTH_FOR.language,
    fullName: width >= MIN_WIDTH_FOR.fullName,
    actionButtons: width >= MIN_WIDTH_FOR.actionButtons,
  };
}

/**
 * An element's own width, rather than the viewport's: in Power, Home sits in a dock panel that can
 * be much narrower than the window. Attach the returned ref to the element; until it is measured
 * the width reads as unlimited.
 */
function useElementWidth(): [(element: HTMLElement | null) => void, number] {
  const [element, setElement] = useState<HTMLElement | undefined>(undefined);
  const ref = useCallback((next: HTMLElement | null) => setElement(next ?? undefined), []);
  const [width, setWidth] = useState(Number.POSITIVE_INFINITY);
  useEffect(() => {
    if (!element || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return [ref, width];
}

/** The scope dropdown's icon for Paratext projects: the same logo a project row shows. */
function ParatextProjectsFilterIcon({ className }: SVGProps<SVGSVGElement>) {
  return <ParatextProjectLogo isEditable className={className} />;
}

const PROJECT_RESOURCE_FILTER_OPTIONS: ProjectResourceFilterOption[] = [
  {
    key: 'paratextProject',
    label: STRINGS.filterParatextProjects,
    icon: ParatextProjectsFilterIcon,
  },
  { key: 'resource', label: STRINGS.filterResources, icon: BookOpen },
];

/**
 * The shared tooltip nudges its arrow flush against the content only for top and bottom tooltips;
 * on a side tooltip the arrow is otherwise a whole diamond whose tip pokes into the trigger's
 * text.
 */
// Remove's destructive text, on `DropdownMenuItem variant="destructive"`. `DropdownMenuContent` forces
// destructive items back to its neutral item colors with `!important` descendant rules, so these
// scope themselves under the content's slot to outrank that and keep the text and its focus
// background destructive.
const DESTRUCTIVE_MENU_ITEM_CLASS =
  'tw:[[data-slot=dropdown-menu-content]_&[data-variant=destructive]]:text-destructive! tw:[[data-slot=dropdown-menu-content]_&[data-variant=destructive]:focus]:bg-destructive/10!';
// The same forcing reaches every element inside a destructive item, so a label and hint nested in
// one (Power's Remove on a resource other projects use) restate their colors the same way.
const DESTRUCTIVE_MENU_ITEM_LABEL_CLASS =
  'tw:[[data-slot=dropdown-menu-content]_[data-variant=destructive]_&]:text-destructive!';
const DESTRUCTIVE_MENU_ITEM_HINT_CLASS =
  'tw:[[data-slot=dropdown-menu-content]_[data-variant=destructive]_&]:text-muted-foreground!';

const SIDE_TOOLTIP_ARROW_CLASS = 'tw:translate-y-[calc(-50%-1px)]';

/**
 * A tooltip trigger that is a button only so the keyboard can reach it: it looks like the text it
 * wraps, and shows the standard focus ring when focused from the keyboard.
 */
const TOOLTIP_TRIGGER_BUTTON_CLASS =
  'tw:cursor-default tw:rounded-sm tw:text-start tw:outline-hidden tw:focus-visible:ring-2 tw:focus-visible:ring-ring';

// The download modal's sections: resources on this computer (update-available ones included), then
// the DBL resources not yet installed, then — as in Home — the hidden ones, wherever they are.
type ModalSectionId = 'installed' | 'available' | 'hidden';
const MODAL_SECTIONS: readonly { id: ModalSectionId; label: string }[] = [
  { id: 'installed', label: STRINGS.modalSectionInstalled },
  { id: 'available', label: STRINGS.modalSectionAvailable },
  { id: 'hidden', label: STRINGS.hiddenLabel },
];
const DEFAULT_MODAL_OPEN_SECTIONS: Record<ModalSectionId, boolean> = {
  installed: false,
  available: true,
  hidden: false,
};
// What a search opens: every section a match could be in. A search leaves the Hidden section as it
// is, as Home's search leaves its Hidden group.
const ALL_MODAL_SECTIONS_OPEN: Record<ModalSectionId, boolean> = {
  installed: true,
  available: true,
  hidden: false,
};

type SortKey = 'shortName' | 'fullName' | 'language' | 'type' | 'lastUsed' | 'status' | 'action';
type SortConfig = { key: SortKey; direction: 'ascending' | 'descending' };

// Canonical order for the type filter — used by the header type-button row, the modal type-button
// row, and the single-type-filter recognition that specializes the "Download more" button label.
const ALL_UNIFIED_ITEM_TYPES: readonly UnifiedItemType[] = [
  'Project',
  'ScriptureResource',
  'CommentaryResource',
  'EnhancedResource',
  'SourceLanguageResource',
  'DictionaryResource',
  'XmlResource',
];

const TYPE_LABEL: Record<UnifiedItemType, string> = {
  Project: STRINGS.typeProject,
  ScriptureResource: STRINGS.typeScripture,
  CommentaryResource: STRINGS.typeCommentary,
  EnhancedResource: STRINGS.typeER,
  SourceLanguageResource: STRINGS.typeSLR,
  DictionaryResource: STRINGS.typeDictionary,
  XmlResource: STRINGS.typeXR,
};

// Plural forms used on the buttons-chrome type-toggle buttons (buttons variant and the modal in
// the downloadMore variant). The compact button label reads more naturally in the plural — the
// filter is "show me items of these types" — while the singular `TYPE_LABEL` still applies to
// the default variant's Filter combobox and narrow-mode combobox entries.
const TYPE_LABEL_PLURAL: Record<UnifiedItemType, string> = {
  Project: STRINGS.typeProjectPlural,
  ScriptureResource: STRINGS.typeScripturePlural,
  CommentaryResource: STRINGS.typeCommentaryPlural,
  EnhancedResource: STRINGS.typeERPlural,
  SourceLanguageResource: STRINGS.typeSLRPlural,
  DictionaryResource: STRINGS.typeDictionaryPlural,
  XmlResource: STRINGS.typeXRPlural,
};

// Narrow a string coming from a `MultiSelectComboBoxEntry.value` back to a `UnifiedItemType`
// via the canonical list, then look up the plural. Falls back to the input on the impossible
// case where the value isn't one of the canonical types — the type filter buttons only ever
// carry those values, so this is a defensive fallback rather than a runtime path.
const typeLabelPlural = (value: string): string => {
  const type = ALL_UNIFIED_ITEM_TYPES.find((t) => t === value);
  return type ? TYPE_LABEL_PLURAL[type] : value;
};

/**
 * A globe-off right after the short name of a project on this computer alone. The name's tooltip
 * names it. The administrator's wrench is only in the tooltip: the cell keeps the icons that change
 * what the user can do with the row.
 */
function LocalOnlyIcon({ item }: { item: UnifiedItem }) {
  const role = item.isLocalOnly ? projectRole(item) : undefined;
  if (!role) return undefined;
  return (
    <role.Icon
      role="img"
      aria-label={role.label}
      size={14}
      className="tw:shrink-0 tw:text-muted-foreground"
    />
  );
}

/**
 * The team layout icon for a resource some project's team shares, starting past the longest short
 * name in its table (see `shortNameWidth`). The name's tooltip names the projects.
 */
function UsedByIcon({ usedByLabel }: { usedByLabel?: string }) {
  if (!usedByLabel) return undefined;
  return (
    <span
      role="img"
      aria-label={usedByLabel}
      className="tw:flex tw:items-center tw:text-muted-foreground"
    >
      <PanelsTopLeft size={14} aria-hidden />
    </span>
  );
}

/**
 * As in the project picker: a globe-off icon for a project on this computer alone, which its
 * creator administers anyway, otherwise a wrench for one the user administers.
 */
function projectRole(item: UnifiedItem) {
  if (item.type !== 'Project') return undefined;
  if (item.isLocalOnly) return { Icon: GlobeOff, label: STRINGS.localOnly };
  if (item.isAdmin) return { Icon: Wrench, label: STRINGS.admin };
  return undefined;
}

/** A resource's icon, as the tab and menu entry for its kind show it. */
function ResourceIcon({ item }: { item: UnifiedItem }) {
  const Icon = resourceTypeIcon(item.type);
  return <Icon className="tw:shrink-0" size={16} aria-hidden />;
}

/**
 * Unified variant's name cell, following the production Home's: the icon and short name, with the
 * full name, language and type in a tooltip. The icon is named by its type too, so the type does
 * not depend on seeing the icon or hovering the row. The trigger is a button so the keyboard
 * reaches it; with no Type column this tooltip is the only place the type appears.
 */
function NameWithDetails({
  item,
  hasLeadingButton = false,
  usedByLabel,
  shortNameScope,
  shortNameWidth,
  hasIcons = false,
  isProjectMonochrome = false,
}: {
  item: UnifiedItem;
  /** Every project's logo monochrome, editable or not. */
  isProjectMonochrome?: boolean;
  /** Shows the role and used-by icons after the name, inside the name's tooltip trigger. */
  hasIcons?: boolean;
  /** Marks the short name for measuring, per table: see `shortNameWidth`. */
  shortNameScope: string;
  /** The longest short name's width in this table, so the team layout icons after it line up. */
  shortNameWidth?: number;
  /** The row shows its own Sync or Update button before the name, which takes the dot's place. */
  hasLeadingButton?: boolean;
  /** "Used by NNB, WEB" for a resource some project's team shares: a line of the name's tooltip. */
  usedByLabel?: string;
}) {
  const isProject = item.type === 'Project';
  const role = projectRole(item);
  const typeLabel =
    isProject && item.isReadOnly
      ? `${TYPE_LABEL[item.type]}, ${STRINGS.readOnlyProject}`
      : TYPE_LABEL[item.type];
  // Main's unsynced dot (`home-project-unsynced-dot`), here for anything waiting on a Sync or an
  // Update. Positioned absolutely in the gap before the icon, so rows with and without a dot keep
  // their icons in one column.
  const hasPendingChange =
    !hasLeadingButton &&
    (item.status === 'installedNeedsSync' || item.status === 'installedNeedsUpdate');
  // The name's trigger is the cell's content — the icon, short name and the icons after it — not
  // the empty rest of the cell, so the one tooltip opens beside what it describes.
  return (
    <Tooltip>
      <TooltipTrigger className={cn(TOOLTIP_TRIGGER_BUTTON_CLASS, 'tw:flex tw:items-center')}>
        <span className="tw:flex tw:flex-row tw:items-center tw:gap-3">
          <span className="tw:relative tw:flex tw:items-center">
            {hasPendingChange && (
              <span
                data-testid="home-project-unsynced-dot"
                className="tw:absolute tw:-start-3 tw:top-1/2 tw:h-2 tw:w-2 tw:-translate-y-1/2 tw:rounded-full tw:bg-primary"
              />
            )}
            {/* A project shows the Paratext logo, colored if editable and monochrome if not; a
                commentary the Commentaries tab's icon, and any other resource the open book. */}
            <span role="img" aria-label={typeLabel} className="tw:flex tw:items-center">
              {isProject && (
                <ParatextProjectLogo
                  isEditable={!isProjectMonochrome && !item.isReadOnly}
                  size={18}
                />
              )}
              {!isProject && <ResourceIcon item={item} />}
            </span>
          </span>
          <span className="tw:flex tw:items-center tw:gap-1.5">
            {/* The local-only icon follows the name itself; the team layout icon after it starts
                past the longest name, so those line up down the column. */}
            <span
              data-short-name={shortNameScope}
              className="tw:flex tw:items-center tw:gap-1.5 tw:text-start tw:font-medium tw:whitespace-nowrap"
              style={{ minWidth: shortNameWidth }}
            >
              {item.shortName}
              {hasIcons && <LocalOnlyIcon item={item} />}
            </span>
            {hasIcons && <UsedByIcon usedByLabel={usedByLabel} />}
          </span>
        </span>
      </TooltipTrigger>
      {/* Capped to the room beside the trigger, so a long full name wraps rather than clipping. */}
      <TooltipContent
        side="right"
        className="tw:max-w-(--radix-tooltip-content-available-width)"
        arrowClassName={SIDE_TOOLTIP_ARROW_CLASS}
      >
        <div className="tw:flex tw:flex-col tw:gap-0.5">
          {hasDistinctFullName({ shortName: item.shortName, fullName: item.fullName }) && (
            <div className="tw:font-bold tw:wrap-anywhere">{item.fullName}</div>
          )}
          <div>{item.language}</div>
          {/* The tooltip is inverted (`bg-foreground`), so its caption dims the tooltip's own text
            color rather than using `muted-foreground`, which is meant for the page. */}
          <div className="tw:text-background/80">{typeLabel}</div>
          {usedByLabel && (
            <div className="tw:flex tw:items-center tw:gap-1.5">
              <PanelsTopLeft size={14} className="tw:shrink-0" aria-hidden />
              {usedByLabel}
            </div>
          )}
          {role && (
            <div className="tw:flex tw:items-center tw:gap-1.5">
              <role.Icon size={14} className="tw:shrink-0" aria-hidden />
              {role.label}
            </div>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Map a row's status to its primary (single-click) action. Every row has exactly one primary action
 * so users don't have to hunt through menus for the most common operation.
 */
// Action-column ordering (ascending): Sync → Update → Get → Open → Install. Sync + Update float to
// the top because they're the ones the user most likely wants to triage; Install goes last since
// DBL rows are the largest bucket and are usually the "browse later" pile.
const ACTION_RANK: Record<UnifiedItemAction['kind'], number> = {
  sync: 0,
  update: 1,
  get: 2,
  open: 3,
  install: 4,
  remove: 5,
  hide: 6,
  unhide: 7,
  showInDbl: 8,
  editTeamLayout: 9,
  registerProject: 10,
};

function compareActions(a: UnifiedItem, b: UnifiedItem) {
  return ACTION_RANK[primaryActionFor(a.status)] - ACTION_RANK[primaryActionFor(b.status)];
}

/**
 * Among projects or resources: the ones needing Sync or Update, the rest on this computer, then the
 * ones to get.
 */
function statusRank(item: UnifiedItem) {
  if (item.status === 'installedNeedsSync' || item.status === 'installedNeedsUpdate') return 0;
  return item.status.startsWith('installed') ? 1 : 2;
}

/**
 * Home's type sort: projects, then resources of every type together, or, with `areResourcesFirst`,
 * the other way round; within each by `statusRank`, then by short name.
 */
export function compareByTypeStatusName(a: UnifiedItem, b: UnifiedItem, areResourcesFirst = false) {
  const typeRank = (item: UnifiedItem) => Number((item.type === 'Project') === areResourcesFirst);
  return (
    typeRank(a) - typeRank(b) ||
    statusRank(a) - statusRank(b) ||
    a.shortName.localeCompare(b.shortName)
  );
}

function primaryActionFor(status: UnifiedStatus): UnifiedItemAction['kind'] {
  switch (status) {
    case 'dblNotInstalled':
      return 'install';
    case 'sharedNotInstalled':
      return 'get';
    case 'installedNeedsUpdate':
      return 'update';
    case 'installedNeedsSync':
      return 'sync';
    case 'installedProject':
    case 'installedResource':
      return 'open';
    default:
      return 'open';
  }
}

/**
 * Actions listed in the overflow menu: by status, then Edit (or New) team layout for a project on
 * this computer the user administers, read-only ones included, unless it is on this computer
 * alone.
 */
function secondaryActionsFor(item: UnifiedItem): UnifiedItemAction['kind'][] {
  const actions = secondaryActionsForStatus(item);
  // A project only on this computer has no team to give a layout to.
  const canEditTeamLayout =
    item.type === 'Project' &&
    item.isAdmin &&
    !item.isLocalOnly &&
    (item.status === 'installedProject' || item.status === 'installedNeedsSync');
  return canEditTeamLayout ? [...actions, 'editTeamLayout'] : actions;
}

/** The overflow menu's actions by status (and whether a project is on the server). */
function secondaryActionsForStatus(item: UnifiedItem): UnifiedItemAction['kind'][] {
  switch (item.status) {
    case 'installedProject':
      // A project only on this computer has no Send/Receive server to sync with until it is
      // registered.
      return item.isLocalOnly ? ['registerProject'] : ['sync'];
    case 'installedResource':
      return ['remove'];
    case 'installedNeedsUpdate':
      return ['open', 'remove'];
    case 'installedNeedsSync':
      return ['open'];
    case 'sharedNotInstalled':
      return [];
    case 'dblNotInstalled':
      return [];
    default:
      return [];
  }
}

function actionLabel(kind: UnifiedItemAction['kind']): string {
  switch (kind) {
    case 'open':
      return STRINGS.open;
    case 'install':
      return STRINGS.install;
    case 'get':
      return STRINGS.get;
    case 'sync':
      return STRINGS.sync;
    case 'update':
      return STRINGS.update;
    case 'remove':
      return STRINGS.remove;
    case 'hide':
      return STRINGS.hide;
    case 'unhide':
      return STRINGS.unhide;
    case 'showInDbl':
      return STRINGS.showInDbl;
    case 'editTeamLayout':
      return STRINGS.editTeamLayout;
    case 'registerProject':
      return STRINGS.registerProject;
    default:
      return kind;
  }
}

/** A menu item's label: as `actionLabel`, but a project without a team layout gets a new one. */
function menuActionLabel(item: UnifiedItem, kind: UnifiedItemAction['kind']): string {
  if (kind === 'editTeamLayout' && !item.hasTeamLayout) return STRINGS.newTeamLayout;
  return actionLabel(kind);
}

function formatRelative(iso: string | undefined, formatter: Intl.RelativeTimeFormat): string {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diffMs = then - Date.now();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
  if (Math.abs(diffDays) < 1)
    return formatter.format(Math.round(diffMs / (1000 * 60 * 60)), 'hour');
  if (Math.abs(diffDays) < 30) return formatter.format(diffDays, 'day');
  if (Math.abs(diffDays) < 365) return formatter.format(Math.round(diffDays / 30), 'month');
  return formatter.format(Math.round(diffDays / 365), 'year');
}

function formatLastUsed(iso: string | undefined, formatter: Intl.RelativeTimeFormat): string {
  if (!iso) return STRINGS.never;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return STRINGS.never;
  const diffMs = then - Date.now();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
  if (Math.abs(diffDays) < 1)
    return formatter.format(Math.round(diffMs / (1000 * 60 * 60)), 'hour');
  if (Math.abs(diffDays) < 30) return formatter.format(diffDays, 'day');
  if (Math.abs(diffDays) < 365) return formatter.format(Math.round(diffDays / 30), 'month');
  return formatter.format(Math.round(diffDays / 365), 'year');
}

/**
 * Build the language filter options, marking languages that already appear among locally-installed
 * items with a star (mirrors the "prioritized languages" behavior from GetResources).
 */
function buildLanguageOptions(items: UnifiedItem[]): MultiSelectComboBoxEntry[] {
  const localLanguages = new Set(
    items.filter((item) => isLocallyInstalled(item.status)).map((item) => item.language),
  );
  const uniqueLanguages = Array.from(new Set(items.map((item) => item.language)));
  const sorted = uniqueLanguages.sort((a, b) => {
    const aStar = localLanguages.has(a);
    const bStar = localLanguages.has(b);
    if (aStar && !bStar) return -1;
    if (!aStar && bStar) return 1;
    return a.localeCompare(b);
  });
  return sorted.map((language) => ({
    label: language,
    value: language,
    starred: localLanguages.has(language),
    secondaryLabel: String(items.filter((item) => item.language === language).length),
  }));
}

/**
 * A resource a project's team shares: a project administrator put it on the project's resource
 * list, so the user cannot remove it. Hiding it is still the user's own choice.
 */
function isTeamSharedResource(item: UnifiedItem): boolean {
  return item.type !== 'Project' && (item.teamProjectIds ?? []).length > 0;
}

/**
 * Order a row menu's kinds: state and secondary actions first, then Hide (or Unhide), then Remove
 * at the bottom. `tail` is empty when the menu has neither.
 */
function orderMenuKinds(kinds: UnifiedItemAction['kind'][]): {
  head: UnifiedItemAction['kind'][];
  tail: UnifiedItemAction['kind'][];
} {
  const isTailKind = (kind: UnifiedItemAction['kind']) =>
    kind === 'hide' || kind === 'unhide' || kind === 'remove';
  const unique = Array.from(new Set(kinds));
  return {
    head: unique.filter((kind) => !isTailKind(kind)),
    tail: [
      ...unique.filter((kind) => kind === 'hide' || kind === 'unhide'),
      ...unique.filter((kind) => kind === 'remove'),
    ],
  };
}

/** Why a row-menu action is unavailable for this item, or undefined when it can run. */
function menuDisabledReason(
  item: UnifiedItem,
  kind: UnifiedItemAction['kind'],
  isSimpleMode: boolean,
): string | undefined {
  // Power lets the user remove a team-shared resource too; its menu item says whose it is instead.
  if (kind === 'remove' && isSimpleMode && isTeamSharedResource(item))
    return STRINGS.teamSharedReason;
  return undefined;
}

function isLocallyInstalled(status: UnifiedStatus): boolean {
  return (
    status === 'installedProject' ||
    status === 'installedResource' ||
    status === 'installedNeedsSync' ||
    status === 'installedNeedsUpdate'
  );
}

// "Select & filter" preset ids. Ones that mirror a status use the status name; `onComputer` is a
// synthetic id whose matcher spans every locally-installed status.
type PresetFilterId =
  | 'installedNeedsSync'
  | 'installedNeedsUpdate'
  | 'sharedNotInstalled'
  | 'onComputer';
// Module-scope matchers so the filter useMemo has a stable dependency reference.
const presetMatchers: Record<PresetFilterId, (item: UnifiedItem) => boolean> = {
  installedNeedsSync: (item) => item.status === 'installedNeedsSync',
  installedNeedsUpdate: (item) => item.status === 'installedNeedsUpdate',
  sharedNotInstalled: (item) => item.status === 'sharedNotInstalled',
  onComputer: (item) => isLocallyInstalled(item.status),
};

/**
 * The prototype UI. Combines Home + GetResources into a single searchable/filterable table with
 * per-row status, primary action, and overflow menu.
 */
/**
 * The eye toggle beside "N selected": lists only the selected rows. Pressed, it takes the filter
 * pills' pressed look, since it narrows the list as they do.
 */
function ShowSelectedOnlyToggle({
  isPressed,
  onPressedChange,
}: {
  isPressed: boolean;
  onPressedChange: (isPressed: boolean) => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={STRINGS.showSelectedOnly}
          aria-pressed={isPressed}
          data-state={isPressed ? 'on' : 'off'}
          className="tw:h-7 tw:w-7 tw:rounded-full tw:data-[state=on]:bg-primary/30 tw:data-[state=on]:text-foreground"
          onClick={() => onPressedChange(!isPressed)}
        >
          <Eye className="tw:h-4 tw:w-4" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{STRINGS.showSelectedOnly}</TooltipContent>
    </Tooltip>
  );
}

export function HomeUnified({
  items,
  isLoading = false,
  headerContent,
  onItemAction = () => {},
  inFlightIds = [],
  hasMore = false,
  onFetchMore,
  variant = 'default',
  dblAvailableCount,
  className: cardClassName,
  isDownloadOverlayOpen,
  downloadOverlayTypes,
  downloadOverlaySearch,
  initialTextFilter,
  onDownloadOverlayOpenChange,
  overlayOnly = false,
  initialProjectResourceFilter = 'all',
  showDownloadButton = true,
  rowUseAction,
  defaultRowUseAction,
  isOpenFocused = false,
  isRowMenuSeparate = false,
  isTeamLayoutEditable = true,
  showFilters = true,
  onClose,
  interfaceMode = 'power',
  openTabsFor,
  onGoToTab,
  onTabHoverChange,
  onRowTool,
  fixedTypes,
  modalListCheckbox,
  rowSections,
  rowClose,
  rowActionLabel,
  isPickerHome = false,
}: HomeUnifiedProps) {
  // The downloadMore variant reuses the buttons variant's chrome (type-toggle buttons, count-only
  // language combobox, badges, preset row) so the two flags travel together everywhere below.
  // The `-Tabs` sub-variant behaves identically outside the modal — the only difference is a
  // Tabs bar inside the modal that switches the row-action UI.
  const isDownloadMoreTabsVariant = variant === 'downloadMoreTabs';
  const isUnifiedVariant = variant === 'unified';
  const isSplitButtonVariant = variant === 'downloadMoreSplit' || isUnifiedVariant;
  const isDownloadMoreVariant =
    variant === 'downloadMore' || isDownloadMoreTabsVariant || isSplitButtonVariant;
  const isButtonsChrome = variant === 'buttons' || isDownloadMoreVariant;
  // Simple mode: every Home row has its own actions, so the list selects one row at a time and has
  // no checkboxes or batch footer.
  const isSimpleMode = interfaceMode === 'simple';
  // One row at a time, with no checkboxes, batch actions or Select & filter: Simple, and Home used
  // to open something (Power's New Tab). The footer's count is centered, as in Simple.
  const isSingleSelect = isSimpleMode || isOpenFocused;
  const [textFilter, setTextFilter] = useState<string>(initialTextFilter ?? '');
  // The two type filters work as a scope and a refinement. The All / Paratext projects / Resources
  // dropdown (`projectResourceFilter`) sets the scope; the type-toggle buttons (`selectedTypes`)
  // narrow within it. Only buttons for types inside the scope are shown, and changing the scope
  // drops any selected type that falls outside it, so a filter the user can no longer see never
  // keeps narrowing the list. A row must pass both: in scope AND (no type selected OR its type
  // selected).
  const isTypeFilterFixed = fixedTypes !== undefined;
  const [selectedTypes, setSelectedTypes] = useState<string[]>(() => [...(fixedTypes ?? [])]);
  const [projectResourceFilter, setProjectResourceFilter] = useState<ProjectResourceFilterValue>(
    initialProjectResourceFilter,
  );
  const handleProjectResourceFilterChange = (next: ProjectResourceFilterValue) => {
    setProjectResourceFilter(next);
    setSelectedTypes((prev) =>
      prev.filter((type) => isShownByProjectResourceFilter(next, type !== 'Project')),
    );
  };
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  // "Select & filter" presets (buttons variant only) both select the matching subset and narrow
  // the list to it. Only one preset can be active at a time; undefined = no preset applied.
  const [presetStatusFilter, setPresetStatusFilter] = useState<PresetFilterId | undefined>(
    undefined,
  );
  // `onlyMyLanguages` is a "sticky" UI marker for the language toggle: it's only true right after
  // the user clicked the toggle ON. Any subsequent language removal turns it off (per user story),
  // even though selectedLanguages may still be non-empty.
  const [onlyMyLanguages, setOnlyMyLanguages] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  // Lists only the selected rows, whatever the other filters show. Counts as a filter, so Clear
  // filters turns it off; it goes off by itself once nothing is selected.
  const [isShowingSelectedOnly, setIsShowingSelectedOnly] = useState(false);
  useEffect(() => {
    if (selectedIds.size === 0) setIsShowingSelectedOnly(false);
  }, [selectedIds]);
  const [pendingRemove, setPendingRemove] = useState<UnifiedItem | undefined>(undefined);
  // Whether Home's "Hidden (n)" group at the bottom of the list is expanded. Starts collapsed.
  const [isHiddenGroupOpen, setIsHiddenGroupOpen] = useState<boolean>(false);
  // `rowSections`' collapsed sections; a search opens them all.
  const [collapsedSectionKeys, setCollapsedSectionKeys] = useState<ReadonlySet<string>>(
    () => new Set(rowSections?.collapsedByDefault),
  );
  // Simple opens sorted by type (see `compareByTypeStatusName`); Power by last use.
  const [sortConfig, setSortConfig] = useState<SortConfig>(
    isSimpleMode
      ? { key: 'type', direction: 'ascending' }
      : { key: 'lastUsed', direction: 'descending' },
  );
  // Declared up here so scroll/fetch-more handlers can consult it — the full hover machinery
  // (rowMatchesBatchKind, enterHover, leaveHover) is defined further down where the batch-action
  // logic sits.
  type BatchHoverKind = 'get' | 'sync' | 'update' | 'install' | 'open';
  const [hoveredBatchKind, setHoveredBatchKind] = useState<BatchHoverKind | undefined>(undefined);
  // While a batch click is running (any dispatched item still resolving its promise), the
  // collapsed hover preview stays pinned to that scope and the clicked button flips to an
  // in-progress spinner. See `runBatchAction` below for the lifecycle.
  type PendingBatch = {
    kind: Exclude<
      UnifiedItemAction['kind'],
      'remove' | 'hide' | 'unhide' | 'showInDbl' | 'editTeamLayout' | 'registerProject'
    >;
    ids: Set<string>;
  };
  const [pendingBatch, setPendingBatch] = useState<PendingBatch | undefined>(undefined);

  // Download-more modal (downloadMore variant only). Its filter state is intentionally separate
  // from the main list's filters — the modal is an isolated DBL browser and the user often wants
  // to open it, cast a wider net there, then come back to the same narrowed home view.
  // Open state is controlled by `isDownloadOverlayOpen` when the parent passes it, and internal
  // otherwise. Every request to change it is reported through `onDownloadOverlayOpenChange`.
  const [isDownloadModalOpenInternal, setIsDownloadModalOpenInternal] = useState<boolean>(false);
  // The download modal's checkbox column, under which its footer's checkmark sits.
  const [modalCheckboxHead, setModalCheckboxHead] = useState<HTMLTableCellElement>();
  const modalCheckboxHeadRef = useCallback(
    (element: HTMLTableCellElement | null) => setModalCheckboxHead(element ?? undefined),
    [],
  );
  const isDownloadModalOpen = isDownloadOverlayOpen ?? isDownloadModalOpenInternal;
  const setIsDownloadModalOpen = (open: boolean) => {
    if (isDownloadOverlayOpen === undefined) setIsDownloadModalOpenInternal(open);
    onDownloadOverlayOpenChange?.(open);
  };
  const [modalTextFilter, setModalTextFilter] = useState<string>('');
  // The modal's two collapsible sections. Opens on what there is to download, with the resources
  // already on this computer collapsed above it; a search expands both (see `handleModalSearch`).
  const [modalOpenSections, setModalOpenSections] = useState<Record<ModalSectionId, boolean>>(
    DEFAULT_MODAL_OPEN_SECTIONS,
  );
  // Typing a search expands both sections, so a match is never hidden in a collapsed one. Clearing
  // the search leaves them as they are.
  const handleModalSearch = (next: string) => {
    setModalTextFilter(next);
    if (next.trim() !== '')
      setModalOpenSections((prev) => ({ ...ALL_MODAL_SECTIONS_OPEN, hidden: prev.hidden }));
  };
  const [modalSelectedTypes, setModalSelectedTypes] = useState<string[]>(() => [
    ...(fixedTypes ?? []),
  ]);
  // A parent opening the modal starts it with the search it hands over, or none, and — when it
  // opens it for one kind of resource — filtered to that kind.
  const wasDownloadOverlayOpenRef = useRef(isDownloadOverlayOpen ?? false);
  useEffect(() => {
    const isOpen = isDownloadOverlayOpen ?? false;
    if (isOpen && !wasDownloadOverlayOpenRef.current) {
      setModalTextFilter(downloadOverlaySearch ?? '');
      // Every open starts on the parent's filter, so filters cleared on a visit come back.
      setModalSelectedTypes(downloadOverlayTypes ?? []);
    }
    wasDownloadOverlayOpenRef.current = isOpen;
  }, [isDownloadOverlayOpen, downloadOverlayTypes, downloadOverlaySearch]);
  const [modalSelectedLanguages, setModalSelectedLanguages] = useState<string[]>([]);
  // Modal-local selection. Kept separate from the outer table's selection so opening the modal
  // doesn't perturb whatever the user had selected on the Home view. Cleared on modal close.
  const [modalSelectedIds, setModalSelectedIds] = useState<Set<string>>(new Set());
  // Get resources' own "show only selected", as Home's.
  const [isModalShowingSelectedOnly, setIsModalShowingSelectedOnly] = useState(false);
  useEffect(() => {
    if (modalSelectedIds.size === 0) setIsModalShowingSelectedOnly(false);
  }, [modalSelectedIds]);
  // "Your languages" is only exposed inside the modal in the downloadMore variant — see the
  // note next to where it was suppressed on the outer view. Sticky flag: true only right after
  // the user flipped it on; any manual removal of a language turns it back off (matches the
  // outer view's semantics).
  const [modalOnlyMyLanguages, setModalOnlyMyLanguages] = useState<boolean>(false);
  // Modal-local column sort. Separate from the outer table's sort so the two lists stay
  // independent — a sort chosen in the modal doesn't perturb the Home view and vice versa.
  // Default: action ascending → already-installed (Open) first, then Update, then Install.
  const [modalSortConfig, setModalSortConfig] = useState<SortConfig>({
    key: 'action',
    direction: 'ascending',
  });
  // Hovering the modal's Install button collapses the table to a preview of exactly what the
  // click will act on — the actionable subset of the current selection (dblNotInstalled +
  // installedNeedsUpdate) at full opacity, then any non-actionable selected rows below them
  // dimmed. Same pattern the outer table's batch buttons use.
  type ModalBatchKind = 'open' | 'install' | 'update';
  // Modal pending-batch state. Mirrors the outer `pendingBatch` — freezes the collapsed
  // preview and flips the clicked footer button to a spinner while Promise.all is resolving.
  type ModalPendingBatch = { kind: ModalBatchKind; ids: Set<string> };
  const [modalPendingBatch, setModalPendingBatch] = useState<ModalPendingBatch | undefined>(
    undefined,
  );
  // Row-action UI within the `downloadMoreTabs` variant. Ignored by the plain `downloadMore`
  // variant. Reset to the first tab on modal close so re-opening starts consistent.
  //   'openPrimary'   — row button is always Open (disabled for DBL); state action + Remove
  //                     live in the ellipsis menu.
  //   'openInline'    — right-side row button keeps its state-based shape; a small Open sits
  //                     inline after the short name for locally-available rows.
  //   'actionInline'  — right-side row button is always Open (like openPrimary); the state
  //                     badge next to the short name is replaced by the row's individual
  //                     state-based action button.
  type ModalRowUi = 'openPrimary' | 'openInline' | 'actionInline';
  const [modalRowUi, setModalRowUi] = useState<ModalRowUi>('openPrimary');
  const [modalHoveredBatch, setModalHoveredBatch] = useState<ModalBatchKind | undefined>(undefined);
  const modalHoverLeaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const enterModalBatchHover = (kind: ModalBatchKind) => {
    // The unified design leaves the list as it is on hover: no rows hidden, moved or greyed.
    if (isUnifiedVariant) return;
    // Ignore hover changes while a batch is running — the preview is pinned to the pending
    // batch's scope; pointing at a different button shouldn't preview it.
    if (modalPendingBatch !== undefined) return;
    if (modalHoverLeaveTimeoutRef.current !== undefined) {
      clearTimeout(modalHoverLeaveTimeoutRef.current);
      modalHoverLeaveTimeoutRef.current = undefined;
    }
    setModalHoveredBatch(kind);
  };
  const leaveModalBatchHover = () => {
    if (modalPendingBatch !== undefined) return;
    if (modalHoverLeaveTimeoutRef.current !== undefined) {
      clearTimeout(modalHoverLeaveTimeoutRef.current);
    }
    modalHoverLeaveTimeoutRef.current = setTimeout(() => {
      modalHoverLeaveTimeoutRef.current = undefined;
      setModalHoveredBatch(undefined);
    }, 100);
  };
  useEffect(
    () => () => {
      if (modalHoverLeaveTimeoutRef.current !== undefined) {
        clearTimeout(modalHoverLeaveTimeoutRef.current);
      }
    },
    [],
  );
  // Wipe modal-scoped selection, toggle state, sort, and hover-preview on close so a fresh open
  // starts clean — the modal filters are re-seeded from the outer view on open, and inheriting
  // stale state from a previous session would surprise the user. Keyed on the open state rather
  // than done in the close handler, so a parent closing a controlled modal resets it too.
  // `modalRowUi` intentionally persists across opens — the tab bar lives outside the modal so the
  // user's sub-variant choice should stay the same whether or not the modal is open.
  // Resources installed while the modal is open — one at a time or as a batch — stay where they
  // are (see `modalSectionOf`), with their button changed in place, and join the selection, so the
  // next step (Open, say) is one click away. The sections stay expanded or collapsed as they were.
  // Watches the catalog rather than each install path (row button, menu, double-click, batch),
  // since every one of them ends in the same status change.
  const previousStatusesRef = useRef<ReadonlyMap<string, UnifiedStatus>>(new Map());
  useEffect(() => {
    const previous = previousStatusesRef.current;
    previousStatusesRef.current = new Map(items.map((item) => [item.id, item.status]));
    if (!isDownloadModalOpen) return;
    const installedIds = items
      .filter(
        (item) => previous.get(item.id) === 'dblNotInstalled' && isLocallyInstalled(item.status),
      )
      .map((item) => item.id);
    if (installedIds.length === 0) return;
    setModalSelectedIds((selected) => new Set([...selected, ...installedIds]));
  }, [items, isDownloadModalOpen]);

  // The section each row was first shown in during this visit: a resource installed while the modal
  // is open keeps its place, so rows don't jump between sections under the pointer. Cleared on close.
  const modalSectionsRef = useRef<Map<string, 'installed' | 'available'>>(new Map());
  const modalSectionOf = (item: UnifiedItem): 'installed' | 'available' => {
    const known = modalSectionsRef.current.get(item.id);
    if (known) return known;
    const section = isLocallyInstalled(item.status) ? 'installed' : 'available';
    modalSectionsRef.current.set(item.id, section);
    return section;
  };
  // Likewise the status each row was first shown with, for sorting by action: a resource installed
  // during this visit keeps its place in the table.
  const modalStatusesRef = useRef<Map<string, UnifiedStatus>>(new Map());
  const modalStatusOf = (item: UnifiedItem): UnifiedStatus => {
    const known = modalStatusesRef.current.get(item.id);
    if (known) return known;
    modalStatusesRef.current.set(item.id, item.status);
    return item.status;
  };
  const wasDownloadModalOpenRef = useRef(isDownloadModalOpen);
  useEffect(() => {
    const wasOpen = wasDownloadModalOpenRef.current;
    wasDownloadModalOpenRef.current = isDownloadModalOpen;
    // Opening with a search already in place (seeded from Home, or left from the last open)
    // expands both sections, as typing one does.
    if (!wasOpen && isDownloadModalOpen) {
      const openSections =
        modalTextFilter.trim() !== '' ? ALL_MODAL_SECTIONS_OPEN : DEFAULT_MODAL_OPEN_SECTIONS;
      // Opened for one kind of resource, as from a panel's picker: what is on this computer shows
      // too, as the picker lists it, unless the rows carry a list's checkboxes, as that list is kept
      // where the modal was opened from.
      setModalOpenSections(
        downloadOverlayTypes && !modalListCheckbox
          ? { ...openSections, installed: true }
          : openSections,
      );
      return;
    }
    if (!wasOpen || isDownloadModalOpen) return;
    modalSectionsRef.current = new Map();
    modalStatusesRef.current = new Map();
    setModalSelectedIds(new Set());
    setModalOnlyMyLanguages(false);
    setModalSortConfig({ key: 'action', direction: 'ascending' });
    setModalHoveredBatch(undefined);
    setModalPendingBatch(undefined);
  }, [isDownloadModalOpen, modalTextFilter, downloadOverlayTypes, modalListCheckbox]);

  // Track whether we're at the narrowest breakpoint (below Tailwind's `sm` = 640px), where the
  // table shows only the short-name and action columns and there's no room on the left of the
  // action button for its tooltip. Kept in JS state because Radix consumes `side` as a prop, not
  // a CSS class.
  const [isNarrow, setIsNarrow] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mql = window.matchMedia('(max-width: 639.98px)');
    const update = () => setIsNarrow(mql.matches);
    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, []);

  // Home and Get resources each follow their own width, in Simple and Power alike: the table's
  // columns go in `MIN_WIDTH_FOR` order. When Language goes, the type-toggle buttons collapse into
  // one multi-select dropdown (and Get resources moves its language filters into that row); when
  // the row buttons fold into "…", the header's title goes too.
  const [cardRef, homeWidth] = useElementWidth();
  const [modalRef, modalWidth] = useElementWidth();
  const homeColumns = columnsForWidth(homeWidth);
  const modalColumns = columnsForWidth(modalWidth);

  // The team layout icons after a short name start past the longest short name in their table, so
  // they line up down the column. Each table's names are measured as laid out (their content, not
  // their reserved width) after every render; the state only changes when the longest one does.
  const shortNameScopeId = useId();
  const homeShortNameScope = `${shortNameScopeId}-home`;
  const modalShortNameScope = `${shortNameScopeId}-modal`;
  const [homeShortNameWidth, setHomeShortNameWidth] = useState<number>();
  const [modalShortNameWidth, setModalShortNameWidth] = useState<number>();
  // No dependency list on purpose: the rows shown change with every filter, sort, search and width,
  // so the names are measured after each render; the state is only set when the longest changes,
  // so this settles after at most one more render.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const longest = (scope: string) => {
      let width = 0;
      document.querySelectorAll(`[data-short-name="${scope}"]`).forEach((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        width = Math.max(width, Math.ceil(range.getBoundingClientRect().width));
      });
      return width > 0 ? width : undefined;
    };
    const home = longest(homeShortNameScope);
    const modal = longest(modalShortNameScope);
    if (home !== homeShortNameWidth) setHomeShortNameWidth(home);
    if (modal !== modalShortNameWidth) setModalShortNameWidth(modal);
  });
  const isCompact = !homeColumns.language;
  const isModalCompact = !modalColumns.language;
  const isNarrowest = !homeColumns.actionButtons;
  const isPresetLabelShown = homeWidth >= MIN_WIDTH_FOR_PRESET_LABEL;
  const isModalNarrowest = !modalColumns.actionButtons;
  // Get resources moves its language filters into the type row when its Full name column goes.
  const isModalLanguageInTypeRow = !modalColumns.fullName;

  // "Used by NNB, WEB" for a resource some project's team shares, as the resource pickers say it.
  const shortNamesById = useMemo(
    () => new Map(items.map((item) => [item.id, item.shortName])),
    [items],
  );
  const usedByLabel = (item: UnifiedItem): string | undefined => {
    if (!isTeamSharedResource(item)) return undefined;
    const names = (item.teamProjectIds ?? []).map((id) => shortNamesById.get(id) ?? id);
    return `${STRINGS.usedBy} ${names.join(', ')}`;
  };

  const myLanguages = useMemo(
    () =>
      new Set(items.filter((item) => isLocallyInstalled(item.status)).map((item) => item.language)),
    [items],
  );
  // The user's languages, the one with the most projects and resources on this computer first;
  // ties alphabetical.
  const myLanguagesByUse = useMemo(() => {
    const counts = new Map<string, number>();
    items
      .filter((item) => isLocallyInstalled(item.status))
      .forEach((item) => counts.set(item.language, (counts.get(item.language) ?? 0) + 1));
    return Array.from(counts.keys()).sort(
      (a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0) || a.localeCompare(b),
    );
  }, [items]);

  // Items not hidden by the user. Hidden items are left out of batch selection, the presets, and
  // every count; Home lists them only in the collapsed Hidden group.
  const visibleItems = useMemo(() => items.filter((item) => !item.isHidden), [items]);

  // An item hidden while selected (here or from another surface sharing the catalog) leaves the
  // selection, so a batch button never acts on it.
  useEffect(() => {
    setSelectedIds((prev) => {
      const hiddenSelected = items.filter((item) => item.isHidden && prev.has(item.id));
      if (hiddenSelected.length === 0) return prev;
      const next = new Set(prev);
      hiddenSelected.forEach((item) => next.delete(item.id));
      return next;
    });
  }, [items]);

  // Search / type / language / only-my-languages interactions eagerly page in the rest so
  // filtering runs against the full catalog — the user needs to see *all* matching resources
  // for a language or type, not just what happened to be paged in already. The scroll-to-bottom
  // trigger below handles the "just browsing" case. The preset status filter (Edited / Updated
  // / New) is excluded: those categories only touch already-known local + S/R items, so pulling
  // more DBL pages would be wasted work.
  useEffect(() => {
    if (presetStatusFilter) return;
    if (
      hasMore &&
      onFetchMore &&
      (textFilter.trim() !== '' ||
        selectedTypes.length > 0 ||
        projectResourceFilter !== 'all' ||
        selectedLanguages.length > 0 ||
        onlyMyLanguages)
    ) {
      onFetchMore();
    }
  }, [
    hasMore,
    onFetchMore,
    textFilter,
    selectedTypes,
    projectResourceFilter,
    selectedLanguages,
    onlyMyLanguages,
    presetStatusFilter,
  ]);

  // downloadMore variant: DBL rows are only ever surfaced through the modal. The Home view uses
  // the fast `dblAvailableCount` prop for the button (a lightweight count-only backend call), so
  // it does not need to iterate the full catalog to know the total. The full catalog is only
  // paged in when the user actually opens the modal — that's what needs the item bodies. If
  // still-more pages arrive between opens, this effect fires again to top them up. `overlayOnly`
  // renders nothing but the modal, so it pages in on open whatever the variant.
  useEffect(() => {
    if ((isDownloadMoreVariant || overlayOnly) && isDownloadModalOpen && hasMore && onFetchMore) {
      onFetchMore();
    }
  }, [isDownloadMoreVariant, overlayOnly, isDownloadModalOpen, hasMore, onFetchMore]);

  const handleContentScroll = (e: UIEvent<HTMLDivElement>) => {
    // Skip fetch-more while a batch button is being hovered — the table is showing a preview of
    // the click's scope, not the actual list, so pulling more DBL results in would be misleading.
    // Also skip in the downloadMore variant: the inline list never renders DBL rows, so paging
    // more DBL data in on scroll-to-bottom would silently grow memory with nothing to show for
    // it. The modal fires its own on-open fetch via the eager-fetch effect above.
    if (
      !hasMore ||
      !onFetchMore ||
      presetStatusFilter ||
      hoveredBatchKind !== undefined ||
      isDownloadMoreVariant
    )
      return;
    const el = e.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 200) {
      onFetchMore();
    }
  };

  // Type-toggle buttons for the types present in the catalog and inside the dropdown's scope.
  const typeOptions: MultiSelectComboBoxEntry[] = useMemo(
    () =>
      ALL_UNIFIED_ITEM_TYPES.filter(
        (type) =>
          isShownByProjectResourceFilter(projectResourceFilter, type !== 'Project') &&
          items.some((item) => item.type === type),
      ).map((type) => ({ value: type, label: TYPE_LABEL[type] })),
    [items, projectResourceFilter],
  );

  const languageOptions = useMemo(() => buildLanguageOptions(visibleItems), [visibleItems]);

  const filtered = useMemo(() => {
    const needle = textFilter.trim().toLowerCase();
    return items.filter((item) => {
      if (needle) {
        const hay = [item.shortName, item.fullName, item.language, TYPE_LABEL[item.type]]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      if (!isShownByProjectResourceFilter(projectResourceFilter, item.type !== 'Project'))
        return false;
      if (selectedTypes.length > 0 && !selectedTypes.includes(item.type)) return false;
      if (selectedLanguages.length > 0 && !selectedLanguages.includes(item.language)) return false;
      if (presetStatusFilter && !presetMatchers[presetStatusFilter](item)) return false;
      return true;
    });
  }, [
    items,
    textFilter,
    selectedTypes,
    projectResourceFilter,
    selectedLanguages,
    presetStatusFilter,
  ]);

  // Sorted by the table's column, which "Show only selected" keeps too.
  const sortItems = useCallback(
    (list: readonly UnifiedItem[]) => {
      const clone = [...list];
      const compareStrings = (a: string, b: string) => a.localeCompare(b);
      clone.sort((a, b) => {
        let cmp = 0;
        switch (sortConfig.key) {
          case 'shortName':
            cmp = compareStrings(a.shortName, b.shortName);
            break;
          case 'fullName':
            cmp = compareStrings(a.fullName, b.fullName);
            break;
          case 'language':
            cmp = compareStrings(a.language, b.language);
            break;
          case 'type':
            cmp = compareByTypeStatusName(a, b);
            break;
          case 'status':
            cmp = compareStrings(a.status, b.status);
            break;
          case 'lastUsed':
            cmp = (a.lastUsedIso ?? '').localeCompare(b.lastUsedIso ?? '');
            break;
          case 'action':
            cmp = compareActions(a, b);
            break;
          default:
            cmp = 0;
        }
        return sortConfig.direction === 'ascending' ? cmp : -cmp;
      });
      return clone;
    },
    [sortConfig],
  );
  const sorted = useMemo(() => sortItems(filtered), [sortItems, filtered]);

  // In the downloadMore variant DBL rows are pulled out of the inline list and reached only via
  // the "Download more" modal. `sorted` still uses the full filter chain (so counts and preset
  // behavior stay consistent). `displayedItems` is what renders in the main <Table>, and
  // `hiddenDisplayedItems` is what the collapsed Hidden group below it lists — the same filters
  // apply to both.
  const listedItems = useMemo(
    () => sorted.filter((item) => !(isDownloadMoreVariant && item.status === 'dblNotInstalled')),
    [sorted, isDownloadMoreVariant],
  );
  const displayedItems = useMemo(
    () =>
      isShowingSelectedOnly
        ? sortItems(visibleItems.filter((item) => selectedIds.has(item.id)))
        : listedItems.filter((item) => !item.isHidden),
    [listedItems, visibleItems, isShowingSelectedOnly, selectedIds, sortItems],
  );
  const hiddenDisplayedItems = useMemo(
    () => listedItems.filter((item) => item.isHidden),
    [listedItems],
  );

  // Opening the modal seeds its filters from the outer view so the modal picks up where the
  // Home filters left off. Project is stripped from the seeded type list because DBL has no
  // projects — carrying it over would open the modal at zero results and force the user to
  // notice, then clear it, before seeing anything useful. The All / Paratext projects / Resources
  // scope is not seeded: the modal lists resources only.
  const openDownloadModal = () => {
    // Every opening starts on Home's search; what is typed in the modal stays there.
    setModalTextFilter(textFilter);
    setModalSelectedTypes(selectedTypes.filter((t) => t !== 'Project'));
    setModalSelectedLanguages(selectedLanguages);
    setIsDownloadModalOpen(true);
  };

  const relativeFormatter = useMemo(
    () => new Intl.RelativeTimeFormat(undefined, { style: 'long', numeric: 'auto' }),
    [],
  );

  // `onlyMyLanguages` isn't counted separately here — when it's on, the languages it seeded are
  // already reflected in `selectedLanguages.length`.
  const activeFilterCount =
    (textFilter ? 1 : 0) +
    (isTypeFilterFixed ? 0 : selectedTypes.length) +
    (projectResourceFilter !== 'all' ? 1 : 0) +
    selectedLanguages.length +
    (presetStatusFilter ? 1 : 0) +
    (isShowingSelectedOnly ? 1 : 0);

  const handleSort = (key: SortKey) => {
    setSortConfig((prev) => {
      if (prev.key === key) {
        return { key, direction: prev.direction === 'ascending' ? 'descending' : 'ascending' };
      }
      return { key, direction: 'ascending' };
    });
  };

  const clearFilters = () => {
    setTextFilter('');
    setSelectedTypes([...(fixedTypes ?? [])]);
    setProjectResourceFilter('all');
    setSelectedLanguages([]);
    setOnlyMyLanguages(false);
    setPresetStatusFilter(undefined);
    setIsShowingSelectedOnly(false);
  };

  // Selected language values are stored (and rendered as badges) in alphabetical order so the
  // badge strip stays readable no matter what order the user picked things in.
  const sortLanguages = (langs: string[]) => [...langs].sort((a, b) => a.localeCompare(b));

  // Controls the language combobox's own tooltip so that toggling "Your languages" ON
  // programmatically shows the list of languages that were just seeded. Left uncontrolled at rest
  // so normal hover/focus still works.
  const [isLanguageTooltipOpen, setIsLanguageTooltipOpen] = useState<boolean | undefined>(
    undefined,
  );

  // Selecting "Your languages" seeds the language filter with the languages of the user's
  // locally-installed items. Turning it off always clears the language filter.
  const handleOnlyMyLanguagesToggle = (checked: boolean) => {
    if (checked) {
      setSelectedLanguages(sortLanguages(Array.from(myLanguages)));
      setOnlyMyLanguages(true);
      // Pop the language tooltip open so the user immediately sees which languages were seeded.
      // Hover-out (or any interaction that fires onOpenChange) hands control back over.
      setIsLanguageTooltipOpen(true);
    } else {
      setSelectedLanguages([]);
      setOnlyMyLanguages(false);
      setIsLanguageTooltipOpen(undefined);
    }
  };

  // Changes to selectedLanguages that don't come from the toggle turn the toggle off — the moment
  // the user starts curating the list by hand, the "your languages" invariant is gone.
  const handleLanguagesChange = (next: string[]) => {
    setSelectedLanguages(sortLanguages(next));
    if (onlyMyLanguages) setOnlyMyLanguages(false);
  };

  const toggleSelected = (item: UnifiedItem) => {
    if (item.isHidden) return;
    // Single select: the clicked row replaces the selection, and clicking it again keeps it.
    if (isSingleSelect) {
      setSelectedIds((prev) => (prev.size === 1 && prev.has(item.id) ? prev : new Set([item.id])));
      return;
    }
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(item.id)) {
        next.delete(item.id);
      } else {
        next.add(item.id);
      }
      return next;
    });
  };

  // Multi-select footer buttons:
  //   Left  = a single combined button labeled with the needed actions from Get/Sync/Update/Install,
  //           joined by " / " when there's more than one; each item dispatches its own primary
  //           action. Remove is never batched.
  //   Right = an "Open" button, shown only when every selected item is locally available (installed
  //           items — including sync-needed and update-needed ones).
  type NeededKind = 'get' | 'sync' | 'update' | 'install';
  const NEEDED_KINDS_ORDER: NeededKind[] = ['get', 'sync', 'update', 'install'];
  const neededKinds: NeededKind[] = useMemo(() => {
    if (selectedIds.size === 0) return [];
    const primaries = new Set(
      visibleItems
        .filter((item) => selectedIds.has(item.id))
        .map((item) => primaryActionFor(item.status)),
    );
    return NEEDED_KINDS_ORDER.filter((kind) => primaries.has(kind));
    // NEEDED_KINDS_ORDER is a stable module-level constant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleItems, selectedIds]);

  // Show the Open button when at least one selected item is locally available — same "any of the
  // selection matches" rule as the Get/Sync/Update/Install buttons. Clicking Open then runs only on
  // those matching items; DBL-only rows in the selection are left untouched.
  const canOpenSome = useMemo(() => {
    if (selectedIds.size === 0) return false;
    return visibleItems.some((item) => selectedIds.has(item.id) && isLocallyInstalled(item.status));
  }, [visibleItems, selectedIds]);

  // Hover state is declared near the other state hooks at the top of the component (scroll and
  // fetch-more handlers consult it). This helper is defined here where the batch-action logic
  // lives — it keys off the primary action for non-Open kinds and "locally installed" for Open.
  const rowMatchesBatchKind = (item: UnifiedItem, kind: BatchHoverKind): boolean =>
    kind === 'open' ? isLocallyInstalled(item.status) : primaryActionFor(item.status) === kind;

  // Delay clearing the hover state on mouse-leave so sweeping the pointer between adjacent
  // batch buttons doesn't flicker the table back and forth. If the pointer lands on another
  // batch button within the grace period, `enterHover` cancels the pending reset before it
  // fires and the table transitions straight from one preview to the next.
  const hoverLeaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Hover-preview state transitions used to run through `document.startViewTransition` so rows
  // could fade+collapse and slide into their new positions. That approach was pulled back for
  // now: view-transition pseudo-elements live in the top layer and are positioned in absolute
  // page coordinates, so a row's OLD-position snapshot can bleed *over* the CardFooter during
  // the animation — visible as row content flickering across the batch button. The scroll
  // container that would naturally clip that in normal rendering is bypassed by the top layer.
  // A future revision could add row animation via a dedicated FLIP/exit library that keeps the
  // animation confined to the scroll container.
  const enterHover = (kind: BatchHoverKind) => {
    // The unified design leaves the list as it is on hover: no rows hidden, moved or greyed.
    if (isUnifiedVariant) return;
    // Ignore hover changes while a batch is running — the collapsed view is pinned to the
    // pending batch's scope, and pointing at a different button shouldn't preview it.
    if (pendingBatch !== undefined) return;
    if (hoverLeaveTimeoutRef.current !== undefined) {
      clearTimeout(hoverLeaveTimeoutRef.current);
      hoverLeaveTimeoutRef.current = undefined;
    }
    setHoveredBatchKind(kind);
  };
  const leaveHover = () => {
    if (pendingBatch !== undefined) return;
    if (hoverLeaveTimeoutRef.current !== undefined) {
      clearTimeout(hoverLeaveTimeoutRef.current);
    }
    hoverLeaveTimeoutRef.current = setTimeout(() => {
      hoverLeaveTimeoutRef.current = undefined;
      setHoveredBatchKind(undefined);
    }, 100);
  };
  useEffect(
    () => () => {
      if (hoverLeaveTimeoutRef.current !== undefined) {
        clearTimeout(hoverLeaveTimeoutRef.current);
      }
    },
    [],
  );

  // Batch dispatch: fires the action for every selected row that matches the predicate. Selection
  // is preserved wholesale — including succeeded items — so the user can chain more batch actions
  // on the same set (e.g. Sync all, then Update the same rows once statuses shift) without having
  // to re-select. Also clears the hover preview so opacity resets even if the pointer stays
  // parked on the button.
  const runBatchAction = async (
    kind: Exclude<
      UnifiedItemAction['kind'],
      'remove' | 'hide' | 'unhide' | 'showInDbl' | 'editTeamLayout' | 'registerProject'
    >,
    predicate: (item: UnifiedItem) => boolean,
  ) => {
    if (pendingBatch !== undefined) return;
    const matched = visibleItems.filter((item) => selectedIds.has(item.id) && predicate(item));
    if (matched.length === 0) return;
    setPendingBatch({ kind, ids: new Set(matched.map((item) => item.id)) });
    // The unified design keeps the list as it is while a batch runs, too.
    if (!isUnifiedVariant) setHoveredBatchKind(kind);
    // Wrap each in Promise.resolve() so both sync (void) and async (Promise<void>) callback
    // return types can be handled uniformly. Per-item failure surfacing would need a dedicated
    // channel (out of scope for this design idea); the batch still resolves via Promise.all.
    await Promise.all(
      matched.map((item) =>
        Promise.resolve(onItemAction(item, { kind, batch: true })).catch(() => {}),
      ),
    );
    setPendingBatch(undefined);
    setHoveredBatchKind(undefined);
  };

  const runOpenBatch = () => runBatchAction('open', (item) => isLocallyInstalled(item.status));

  const buildHead = (key: SortKey, label: string, className?: string) =>
    isPickerHome ? (
      <TableHead className={cn('tw:cursor-default tw:px-2', className)}>
        <div className="tw:text-sm tw:font-normal">{label}</div>
      </TableHead>
    ) : (
      <TableHead
        onClick={() => handleSort(key)}
        className={cn('tw:cursor-default tw:px-2', className)}
      >
        <div className="tw:flex tw:items-center tw:gap-1 tw:text-sm tw:font-normal">
          {label}
          {sortConfig.key !== key && <ChevronsUpDown size={14} />}
          {sortConfig.key === key &&
            (sortConfig.direction === 'ascending' ? (
              <ChevronUp size={14} />
            ) : (
              <ChevronDown size={14} />
            ))}
        </div>
      </TableHead>
    );

  // Builds the tooltip content for the primary action button. Absorbs what used to be shown as a
  // dedicated Status column: reason for the action, plus (for Sync) the newest edit dates on both
  // sides so users can decide whether they want to publish first or pull first.
  const actionTooltip = (item: UnifiedItem): ReactNode => {
    const kind = primaryActionFor(item.status);
    switch (kind) {
      case 'install':
        return (
          <>
            {STRINGS.actionTipInstall}
            {item.sizeMb ? ` (${item.sizeMb} ${STRINGS.sizeMbSuffix})` : ''}
          </>
        );
      case 'get':
        return STRINGS.actionTipGet;
      case 'update':
        return item.newVersionIso
          ? STRINGS.newVersionFrom.replace(
              '{date}',
              NEW_VERSION_DATE_FORMAT.format(new Date(item.newVersionIso)),
            )
          : STRINGS.actionTipUpdate;
      case 'sync': {
        const serverDate = formatRelative(item.editedOnServerIso, relativeFormatter);
        const localDate = formatRelative(item.editedLocallyIso, relativeFormatter);
        if (!serverDate && !localDate && !item.teamLayoutSavedIso) return STRINGS.syncNoDetails;
        return (
          <div className="tw:flex tw:flex-col tw:gap-1">
            {item.teamLayoutSavedIso && <div>{STRINGS.teamLayoutNotSent}</div>}
            {serverDate && (
              <div>
                {STRINGS.editedOnServer} {serverDate}
              </div>
            )}
            {localDate && (
              <div>
                {STRINGS.editedLocally} {localDate}
              </div>
            )}
          </div>
        );
      }
      case 'open':
        return item.status === 'installedProject'
          ? STRINGS.actionTipOpenProject
          : STRINGS.actionTipOpenResource;
      default:
        return actionLabel(kind);
    }
  };

  // A Home row's primary action. Simple mode opens every row on this computer, including ones that
  // need a Sync or have an Update; rows not on this computer keep Get / Install.
  // Simple, and Home opened to open something, put Open first on everything on this computer.
  const prefersOpen = isSimpleMode || isOpenFocused;
  const homePrimaryKind = (item: UnifiedItem): UnifiedItemAction['kind'] =>
    prefersOpen && isLocallyInstalled(item.status) ? 'open' : primaryActionFor(item.status);

  // Simple mode's leading button, before the icon in place of the dot: Sync for a project with
  // changes to sync, Update for a resource with a new version. The row's primary button stays Open.
  const simpleLeadingKind = (item: UnifiedItem): 'sync' | 'update' | undefined => {
    if (!isSimpleMode) return undefined;
    if (item.status === 'installedNeedsSync') return 'sync';
    if (item.status === 'installedNeedsUpdate') return 'update';
    return undefined;
  };
  const simpleLeadingButton = (item: UnifiedItem) => {
    const kind = simpleLeadingKind(item);
    if (!kind) return undefined;
    const isInFlight = inFlightIds.includes(item.id);
    const button = (
      <Button
        size="sm"
        className="tw:h-6 tw:px-2"
        disabled={isInFlight}
        onClick={(e) => {
          e.stopPropagation();
          onItemAction(item, { kind });
        }}
      >
        {isInFlight ? <Spinner className="tw:h-4" /> : actionLabel(kind)}
      </Button>
    );
    // Sync's tooltip has the edit dates that tell which way it will go; Update's, when the new
    // version came out.
    return (
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent side="top">{actionTooltip(item)}</TooltipContent>
      </Tooltip>
    );
  };

  // The Update a Simple-mode row moved from its primary half into its menu, if any. A needed Sync
  // gets its own button in the short-name column's margin instead (see `renderHomeRow`).
  const simpleMenuStateKind = (item: UnifiedItem): 'update' | undefined => {
    if (!prefersOpen) return undefined;
    if (item.status === 'installedNeedsUpdate') return 'update';
    return undefined;
  };

  // An action button's tooltip. Sync has the edit dates that tell the user which way it will go,
  // Update the new version's date; Open, Get and Install say all there is in their labels.
  const actionButtonTooltip = (
    item: UnifiedItem,
    kind: UnifiedItemAction['kind'],
  ): ReactNode | undefined =>
    kind === 'sync' || kind === 'update' ? actionTooltip(item) : undefined;

  // A Home row's primary-half tooltip.
  const homeActionTooltip = (item: UnifiedItem): ReactNode | undefined =>
    actionButtonTooltip(item, homePrimaryKind(item));

  const primaryButton = (item: UnifiedItem) => {
    const kind = homePrimaryKind(item);
    const inFlight = inFlightIds.includes(item.id);
    const isPrimaryVariant =
      kind === 'update' || kind === 'sync' || kind === 'get' || kind === 'install';
    const button = (
      <Button
        size="sm"
        disabled={inFlight}
        variant={isPrimaryVariant ? 'default' : 'ghost'}
        className={cn('tw:h-7', kind === 'open' ? 'tw:bg-muted' : '')}
        onClick={(e) => {
          e.stopPropagation();
          onItemAction(item, { kind });
        }}
      >
        {inFlight ? <Spinner className="tw:h-4" /> : actionLabel(kind)}
      </Button>
    );
    // In the "buttons" variant the explanatory tooltip lives on the row's status badge (see the
    // name-cell rendering), so the action button is bare. Everywhere else the tooltip anchors to
    // the button itself, flipping from left → top at the narrowest breakpoint (sm-) where the
    // table only shows short-name + action columns.
    const tooltip = homeActionTooltip(item);
    if (isButtonsChrome || tooltip === undefined) return button;
    return (
      <Tooltip>
        <TooltipTrigger asChild>{button}</TooltipTrigger>
        <TooltipContent
          side={isNarrow ? 'top' : 'left'}
          arrowClassName={isNarrow ? undefined : SIDE_TOOLTIP_ARROW_CLASS}
        >
          {tooltip}
        </TooltipContent>
      </Tooltip>
    );
  };

  // Fires an action picked from a row menu. Remove is destructive, so it opens the confirmation
  // dialog instead of firing; Hide also drops the row from the selection, so a batch button can't
  // act on a row that moved into the Hidden group.
  const runMenuAction = (item: UnifiedItem, kind: UnifiedItemAction['kind']) => {
    if (kind === 'remove') {
      setPendingRemove(item);
      return;
    }
    if (kind === 'hide') {
      setSelectedIds((prev) => {
        if (!prev.has(item.id)) return prev;
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
    onItemAction(item, { kind });
  };

  const renderMenuItem = (item: UnifiedItem, kind: UnifiedItemAction['kind']) => {
    const disabledReason = menuDisabledReason(item, kind, isSimpleMode);
    // A hint under the label: why the item is disabled, or — for Power's Remove on a team-shared
    // resource — which projects use it.
    const hint =
      disabledReason ??
      (kind === 'remove' && isTeamSharedResource(item) ? usedByLabel(item) : undefined);
    const isDestructive = kind === 'remove';
    const label =
      kind === 'showInDbl' ? (
        <span className="tw:flex tw:items-center tw:gap-2">
          {actionLabel(kind)}
          <ExternalLink className="tw:h-3.5 tw:w-3.5 tw:text-muted-foreground" aria-hidden />
        </span>
      ) : (
        // In Power, Open opens the item in a new tab, which the ellipsis says, as on the tools.
        `${menuActionLabel(item, kind)}${!isSimpleMode && kind === 'open' ? '…' : ''}`
      );
    return (
      <DropdownMenuItem
        key={kind}
        variant={isDestructive ? 'destructive' : 'default'}
        className={isDestructive ? DESTRUCTIVE_MENU_ITEM_CLASS : undefined}
        disabled={disabledReason !== undefined}
        onClick={() => runMenuAction(item, kind)}
      >
        {/* Power leads every entry with an icon, as the editor tab's menu does. */}
        {!isSimpleMode && <MenuIcon icon={MENU_ACTION_ICON[kind]} />}
        {hint === undefined ? (
          label
        ) : (
          <div className="tw:flex tw:max-w-56 tw:flex-col">
            <span className={DESTRUCTIVE_MENU_ITEM_LABEL_CLASS}>{label}</span>
            <span
              className={cn(
                'tw:text-xs tw:text-muted-foreground',
                DESTRUCTIVE_MENU_ITEM_HINT_CLASS,
              )}
            >
              {hint}
            </span>
          </div>
        )}
      </DropdownMenuItem>
    );
  };

  const renderMenuItems = (item: UnifiedItem, kinds: UnifiedItemAction['kind'][]) => {
    const { head, tail } = orderMenuKinds(kinds);
    // Power: a project or resource on this computer also opens its tools from here, under its
    // name. The first group joins the row's actions; each other group gets its own separator.
    const hasTools =
      onRowTool !== undefined && !isSimpleMode && !item.isHidden && isLocallyInstalled(item.status);
    if (!hasTools)
      return (
        <>
          {head.map((kind) => renderMenuItem(item, kind))}
          {head.length > 0 && tail.length > 0 && <DropdownMenuSeparator />}
          {tail.map((kind) => renderMenuItem(item, kind))}
        </>
      );
    const { about, tools } = rowToolSections(item);
    const renderTool = (tool: HomeRowTool) => (
      <DropdownMenuItem key={tool} onClick={() => onRowTool(item, tool)}>
        <MenuIcon icon={ROW_TOOL_ICON[tool]} />
        {ROW_TOOL_LABEL[tool]}
      </DropdownMenuItem>
    );
    // As the editor tab's menu: the item's name, then a headed section about it (the row's own
    // actions first, Hide and Remove last) and a headed Tools section.
    return (
      <>
        <DropdownMenuLabel className="tw:max-w-64 tw:truncate">{item.fullName}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup aria-label={STRINGS.menuSectionProject}>
          <DropdownMenuLabel>
            {item.type === 'Project' ? STRINGS.menuSectionProject : STRINGS.menuSectionResource}
          </DropdownMenuLabel>
          {head.map((kind) => renderMenuItem(item, kind))}
          {about.map(renderTool)}
          {/* Hide and Remove act on the item itself, so they end its section. */}
          {tail.map((kind) => renderMenuItem(item, kind))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup aria-label={STRINGS.menuSectionTools}>
          <DropdownMenuLabel>{STRINGS.menuSectionTools}</DropdownMenuLabel>
          {tools.map((tool) => {
            // The inventories share one flyout, where the first of them would be.
            if (!INVENTORY_TOOLS.includes(tool)) return renderTool(tool);
            if (tool !== INVENTORY_TOOLS[0]) return undefined;
            return (
              <DropdownMenuSub key="inventories">
                <DropdownMenuSubTrigger>
                  <MenuIcon />
                  {STRINGS.toolInventories}
                </DropdownMenuSubTrigger>
                <DropdownMenuPortal>
                  <DropdownMenuSubContent>
                    {INVENTORY_TOOLS.filter((inventory) => tools.includes(inventory)).map(
                      (inventory) => (
                        <DropdownMenuItem
                          key={inventory}
                          onClick={() => onRowTool(item, inventory)}
                        >
                          {INVENTORY_LABEL[inventory]}
                        </DropdownMenuItem>
                      ),
                    )}
                  </DropdownMenuSubContent>
                </DropdownMenuPortal>
              </DropdownMenuSub>
            );
          })}
        </DropdownMenuGroup>
      </>
    );
  };

  // The narrowest layout's action cell: one "…" button whose menu also holds the row's buttons,
  // `kinds[0]` (the primary action) first.
  const actionsOnlyMenu = (item: UnifiedItem, kinds: UnifiedItemAction['kind'][]) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="tw:h-7 tw:w-7"
          disabled={inFlightIds.includes(item.id)}
          aria-label={`${STRINGS.moreActions}: ${item.shortName}`}
        >
          <Ellipsis className="tw:h-4 tw:w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">{renderMenuItems(item, kinds)}</DropdownMenuContent>
    </DropdownMenu>
  );

  // Row-menu entries shared by every menu, in `orderMenuKinds` order: state and secondary actions,
  // a separator, then Hide / Unhide and Remove (destructive). The separator is left out when either
  // side is empty. A kind `menuDisabledReason` rejects for this item shows disabled, with its reason
  // under the label.

  // Hide sits in every Home row's menu (disabled with its reason for team-shared resources).
  // `renderMenuItems` places it below the status-based secondary actions, above Remove.
  const withHide = (kinds: UnifiedItemAction['kind'][]): UnifiedItemAction['kind'][] => [
    ...kinds,
    'hide',
  ];

  // In Simple mode the row's Sync / Update leads the menu, and Open, now the primary button, leaves it.
  const overflowMenu = (item: UnifiedItem) => {
    const stateKind = simpleMenuStateKind(item);
    const extras = withHide([
      ...(stateKind ? [stateKind] : []),
      ...secondaryActionsFor(item).filter(
        (kind) =>
          !(homePrimaryKind(item) === 'open' && kind === 'open') &&
          (isTeamLayoutEditable || kind !== 'editTeamLayout'),
      ),
    ]);
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="tw:h-7 tw:w-7"
            aria-label={STRINGS.moreActions}
          >
            <Ellipsis className="tw:h-4 tw:w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">{renderMenuItems(item, extras)}</DropdownMenuContent>
      </DropdownMenu>
    );
  };

  // Home-list split-button menu: the usual secondary actions, then Hide on every row and Remove on
  // every locally-installed row — projects included. A hidden row offers Unhide instead of Hide;
  // its other secondary actions wait until it is back in the list. In Simple mode a row's Sync /
  // Update leads the menu (hidden rows included, since their primary half is Open), and Open is
  // never listed because it is the primary half.
  const homeSplitMenuKinds = (item: UnifiedItem): UnifiedItemAction['kind'][] => {
    const stateKind = simpleMenuStateKind(item);
    const leading: UnifiedItemAction['kind'][] = stateKind ? [stateKind] : [];
    // Simple mode's leading Sync button is repeated first in the menu, so the menu lists every
    // action the row offers.
    if (prefersOpen && item.status === 'installedNeedsSync') leading.unshift('sync');
    if (item.isHidden)
      return [
        ...leading,
        'unhide',
        ...(isLocallyInstalled(item.status) ? ['remove' as const] : []),
      ];
    const secondary = secondaryActionsFor(item).filter(
      (kind) =>
        kind !== 'remove' &&
        !(homePrimaryKind(item) === 'open' && kind === 'open') &&
        (isTeamLayoutEditable || kind !== 'editTeamLayout'),
    );
    const kinds: UnifiedItemAction['kind'][] = [...leading, ...secondary, 'hide'];
    if (isLocallyInstalled(item.status)) kinds.push('remove');
    return kinds;
  };

  // Split button (downloadMoreSplit variant, and hidden rows in every variant): the primary action
  // on the left, carrying the explanatory tooltip, and a chevron on the right that opens
  // `menuKinds`. Replaces the separate action button + ellipsis pair. Rows with nothing in the menu
  // get a plain button.
  //
  // The control fills its cell, and the action column shrinks to its widest control
  // (`actionColumnClass`), so every row's button is as wide as the longest label and the chevrons
  // line up in one column whatever the labels say.
  //
  // `attention` names the action waiting in the menu (Simple mode's Update): the chevron's label
  // says why. The chevron always takes its primary half's look, so the two halves read as one
  // control whatever the row's state.
  const splitActionButton = (
    item: UnifiedItem,
    primary: { kind: UnifiedItemAction['kind']; label: ReactNode; disabled: boolean },
    menuKinds: UnifiedItemAction['kind'][],
    options: {
      attention?: 'update';
      tooltip?: ReactNode;
      /** Replaces the primary half's action (`primary.kind` then only picks its look). */
      onPrimary?: () => void;
    } = {},
  ) => {
    const isOpen = primary.kind === 'open';
    const buttonVariant = isOpen ? 'ghost' : 'default';
    const hasMenu = menuKinds.length > 0;
    const isChevronMuted = isOpen;
    // An explicit `tooltip: undefined` leaves the primary half without one.
    const tooltip =
      'tooltip' in options ? options.tooltip : actionButtonTooltip(item, primary.kind);
    const primaryButtonElement = (
      <Button
        size="sm"
        variant={buttonVariant}
        disabled={primary.disabled}
        className={cn('tw:h-7 tw:flex-1', {
          'tw:bg-muted': isOpen,
          'tw:rounded-e-none': hasMenu && !isRowMenuSeparate,
        })}
        onClick={() =>
          options.onPrimary ? options.onPrimary() : onItemAction(item, { kind: primary.kind })
        }
      >
        {primary.label}
      </Button>
    );
    const chevronLabel = (() => {
      if (options.attention === 'update') return STRINGS.moreActionsUpdateAvailable;
      return STRINGS.moreActions;
    })();
    return (
      <div
        className={cn('tw:flex tw:w-full', { 'tw:gap-1': isRowMenuSeparate })}
        onClick={(e) => e.stopPropagation()}
        role="presentation"
      >
        {tooltip === undefined ? (
          primaryButtonElement
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>{primaryButtonElement}</TooltipTrigger>
            <TooltipContent
              side={isNarrow ? 'top' : 'left'}
              arrowClassName={isNarrow ? undefined : SIDE_TOOLTIP_ARROW_CLASS}
            >
              {tooltip}
            </TooltipContent>
          </Tooltip>
        )}
        {hasMenu && isRowMenuSeparate && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={chevronLabel}
                disabled={inFlightIds.includes(item.id)}
                className="tw:h-7 tw:w-7"
              >
                <Ellipsis className="tw:h-4 tw:w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="tw:max-h-96 tw:overflow-y-auto">
              {renderMenuItems(item, menuKinds)}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {hasMenu && !isRowMenuSeparate && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                size="sm"
                variant={isChevronMuted ? 'ghost' : 'default'}
                aria-label={chevronLabel}
                disabled={inFlightIds.includes(item.id)}
                className={cn('tw:h-7 tw:rounded-s-none tw:border-s tw:px-1.5', {
                  'tw:border-s-foreground/10 tw:bg-muted': isChevronMuted,
                  'tw:border-s-primary-foreground/30': !isChevronMuted,
                })}
              >
                <ChevronDown className="tw:h-4 tw:w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="tw:max-h-96 tw:overflow-y-auto">
              {renderMenuItems(item, menuKinds)}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    );
  };

  const rowIsDim = (status: UnifiedStatus) => !isLocallyInstalled(status);

  // The action column takes only the width of its widest control (`w-1` lets a table column shrink
  // to its content), which every row's split button then fills, so no variant leaves empty space
  // after the buttons.
  // `pe-3` ends the buttons in line with the header's and footer's controls (the dialog's X and Close).
  const actionColumnClass = 'tw:w-1 tw:whitespace-nowrap tw:pe-3';
  // Without a checkbox column (Simple), the first column's padding makes room for the pending-change
  // dot that sits before the type icon, and puts that dot in line with the header above the table.
  const homeFirstColumnClass = isSingleSelect ? 'tw:ps-6' : 'tw:ps-4';

  const isModalRowUi = (value: string): value is ModalRowUi =>
    value === 'openPrimary' || value === 'openInline' || value === 'actionInline';

  // downloadMoreTabs sub-variant flags mirrored onto the outer Home table. Hoisted here so the
  // TableHeader (which is outside the row map) can align its column count with the row body.
  const outerOpenPrimary =
    isDownloadMoreTabsVariant && (modalRowUi === 'openPrimary' || modalRowUi === 'actionInline');
  const outerOpenInline = isDownloadMoreTabsVariant && modalRowUi === 'openInline';
  const outerActionInline = isDownloadMoreTabsVariant && modalRowUi === 'actionInline';
  const hasInlineActionColumn = outerOpenInline || outerActionInline;
  // Every Home column, hidden-at-this-width ones included, so the Hidden group heading spans the row.
  // Simple mode has no checkbox column.
  const homeColumnCount =
    (isSingleSelect ? 0 : 1) +
    2 +
    (hasInlineActionColumn ? 1 : 0) +
    (homeColumns.fullName ? 1 : 0) +
    (homeColumns.language ? 1 : 0) +
    (homeColumns.type ? 1 : 0) +
    (isUnifiedVariant ? 0 : 1);

  // The download modal and the remove confirmation. Rendered inside the Home card, or on their own
  // with `overlayOnly`.
  const dialogs = (
    <>
      {/* Download-more modal (downloadMore variant only). A near-full-screen browser over the
            DBL catalog: independent search + type + language filters (matching the S/R
            integration chrome), one row per DBL item, checkbox multi-select mirroring the Home
            table, and per-row Install buttons. Clearing modal selection is scoped to the modal
            so the Home selection outside is untouched. Once installed, an item transitions to
            `installedResource` in the parent `items` array via the same onItemAction path any
            other row uses. */}
      <Dialog open={isDownloadModalOpen} onOpenChange={setIsDownloadModalOpen}>
        <DialogContent
          ref={modalRef}
          className="tw:h-[90vh] tw:max-h-[90vh] tw:!max-w-[min(1100px,calc(100%-2rem))] tw:!p-0"
          style={{ display: 'flex', flexDirection: 'column' }}
        >
          {/* The title shows in the header row below, beside the search box, as Home's does; the
              description is for assistive technology only. */}
          <DialogDescription className="tw:sr-only">
            {STRINGS.downloadModalDescription}
          </DialogDescription>
          {(() => {
            // Modal scope: every "resource" (i.e. anything that isn't a Project). Downloadable
            // DBL rows appear alongside already-installed resources and update-available
            // resources so the modal is a single place to manage the resource library — the
            // list survives installs (the row transitions to `installedResource` in-place)
            // and installed rows carry a Remove action via the row's overflow menu.
            const resourceItems = items.filter((item) => item.type !== 'Project');
            // Modal-scoped inline-action column: present in the openInline / actionInline
            // sub-variants so their inline buttons align vertically across rows.
            const modalHasInlineActionColumn =
              isDownloadMoreTabsVariant &&
              (modalRowUi === 'openInline' || modalRowUi === 'actionInline');
            const modalTypeOptions: MultiSelectComboBoxEntry[] = ALL_UNIFIED_ITEM_TYPES.filter(
              (type) => type !== 'Project' && resourceItems.some((item) => item.type === type),
            ).map((type) => ({ value: type, label: TYPE_LABEL[type] }));
            const modalLanguageOptions: MultiSelectComboBoxEntry[] = (() => {
              const localLanguages = new Set(
                items
                  .filter((item) => isLocallyInstalled(item.status))
                  .map((item) => item.language),
              );
              const uniqueLanguages = Array.from(
                new Set(resourceItems.map((item) => item.language)),
              );
              const sortedLanguages = uniqueLanguages.sort((a, b) => {
                const aStar = localLanguages.has(a);
                const bStar = localLanguages.has(b);
                if (aStar && !bStar) return -1;
                if (!aStar && bStar) return 1;
                return a.localeCompare(b);
              });
              return sortedLanguages.map((language) => ({
                label: language,
                value: language,
                starred: localLanguages.has(language),
                secondaryLabel: String(
                  resourceItems.filter((item) => item.language === language).length,
                ),
              }));
            })();
            const needle = modalTextFilter.trim().toLowerCase();
            const modalFilteredUnsorted = resourceItems.filter((item) => {
              // Showing only the selected rows sets every other filter aside.
              if (isModalShowingSelectedOnly) return modalSelectedIds.has(item.id);
              if (needle) {
                const hay = [item.shortName, item.fullName, item.language, TYPE_LABEL[item.type]]
                  .join(' ')
                  .toLowerCase();
                if (!hay.includes(needle)) return false;
              }
              if (modalSelectedTypes.length > 0 && !modalSelectedTypes.includes(item.type))
                return false;
              if (
                modalSelectedLanguages.length > 0 &&
                !modalSelectedLanguages.includes(item.language)
              )
                return false;
              return true;
            });
            // Apply the modal's own sort. Only the columns the modal actually renders are
            // supported; anything else falls back to a stable no-op comparator.
            const modalFiltered = (() => {
              const clone = [...modalFilteredUnsorted];
              const cmpStr = (a: string, b: string) => a.localeCompare(b);
              clone.sort((a, b) => {
                let cmp = 0;
                switch (modalSortConfig.key) {
                  case 'shortName':
                    cmp = cmpStr(a.shortName, b.shortName);
                    break;
                  case 'fullName':
                    cmp = cmpStr(a.fullName, b.fullName);
                    break;
                  case 'language':
                    cmp = cmpStr(a.language, b.language);
                    break;
                  case 'type':
                    cmp = cmpStr(TYPE_LABEL[a.type], TYPE_LABEL[b.type]);
                    break;
                  case 'action': {
                    // Ascending: Open (installedResource) → Update (installedNeedsUpdate) →
                    // Install (dblNotInstalled). Surfaces the user's existing library first
                    // and pushes downloadable rows to the bottom.
                    const rank: Record<UnifiedStatus, number> = {
                      installedResource: 0,
                      installedNeedsUpdate: 1,
                      dblNotInstalled: 2,
                      installedProject: 3,
                      installedNeedsSync: 3,
                      sharedNotInstalled: 3,
                    };
                    cmp = rank[modalStatusOf(a)] - rank[modalStatusOf(b)];
                    break;
                  }
                  default:
                    cmp = 0;
                }
                return modalSortConfig.direction === 'ascending' ? cmp : -cmp;
              });
              return clone;
            })();
            const handleModalSort = (key: SortKey) => {
              setModalSortConfig((prev) =>
                prev.key === key
                  ? {
                      key,
                      direction: prev.direction === 'ascending' ? 'descending' : 'ascending',
                    }
                  : { key, direction: 'ascending' },
              );
            };
            const modalHead = (key: SortKey, label: string, className?: string) => (
              <TableHead
                onClick={() => handleModalSort(key)}
                className={cn('tw:cursor-default tw:px-2', className)}
              >
                <div className="tw:flex tw:items-center tw:gap-1 tw:text-sm tw:font-normal">
                  {label}
                  {modalSortConfig.key !== key && <ChevronsUpDown size={14} />}
                  {modalSortConfig.key === key &&
                    (modalSortConfig.direction === 'ascending' ? (
                      <ChevronUp size={14} />
                    ) : (
                      <ChevronDown size={14} />
                    ))}
                </div>
              </TableHead>
            );
            // Clear-all also drops the "Your languages" flag — otherwise the toggle would
            // stay on while the languages it seeded are gone, leaving the switch out of sync
            // with the visible filter state.
            const modalClearFilters = () => {
              setModalTextFilter('');
              setModalSelectedTypes([...(fixedTypes ?? [])]);
              setModalSelectedLanguages([]);
              setModalOnlyMyLanguages(false);
              setIsModalShowingSelectedOnly(false);
            };
            const modalActiveFilterCount =
              (modalTextFilter ? 1 : 0) +
              (isTypeFilterFixed ? 0 : modalSelectedTypes.length) +
              modalSelectedLanguages.length +
              (isModalShowingSelectedOnly ? 1 : 0);
            // Simple mode's overlay has no checkboxes and no batch buttons: each row's own button
            // installs, updates or opens it. Its rows still show as selected after an install.
            const isModalMultiSelect = !isSimpleMode;
            // The footer counts every resource, on this computer or not; its sections' headings
            // count each part.
            const modalHiddenCount = resourceItems.filter((item) => item.isHidden).length;
            const modalResourceCount = resourceItems.length - modalHiddenCount;
            // Simple's leading Update slot, as in Home, whenever any resource has an update.
            const modalHasLeadingSlot = resourceItems.some(
              (item) => simpleLeadingKind(item) !== undefined,
            );
            const hasModalListCheckbox = isSimpleMode && modalListCheckbox !== undefined;
            let modalShortNameHeadClass = 'tw:ps-6';
            if (isModalMultiSelect) modalShortNameHeadClass = 'tw:ps-4';
            else if (modalHasLeadingSlot)
              modalShortNameHeadClass = SHORT_NAME_HEAD_PAST_LEADING_SLOT_CLASS;
            const toggleModalSelected = (item: UnifiedItem) => {
              if (!isModalMultiSelect) return;
              setModalSelectedIds((prev) => {
                const next = new Set(prev);
                if (next.has(item.id)) next.delete(item.id);
                else next.add(item.id);
                return next;
              });
            };
            // Split batch operations: Install acts only on DBL-not-installed rows, Update
            // acts only on already-installed rows that have a new version available. Keeping
            // them separate makes the intent explicit — the user sees exactly what each
            // button will do, and can choose to run one without the other. Already-installed
            // rows with no update in the selection are silently skipped by both.
            const modalBatchInstallIds = new Set<string>(
              resourceItems
                .filter(
                  (item) => modalSelectedIds.has(item.id) && item.status === 'dblNotInstalled',
                )
                .map((item) => item.id),
            );
            const modalBatchUpdateIds = new Set<string>(
              resourceItems
                .filter(
                  (item) => modalSelectedIds.has(item.id) && item.status === 'installedNeedsUpdate',
                )
                .map((item) => item.id),
            );
            // Open batch acts on any locally-available resource in the selection —
            // installedResource + installedNeedsUpdate (an update-available resource is still
            // openable at its current version). DBL-only rows are skipped.
            const modalBatchOpenIds = new Set<string>(
              resourceItems
                .filter((item) => modalSelectedIds.has(item.id) && isLocallyInstalled(item.status))
                .map((item) => item.id),
            );
            const modalBatchIdsFor = (kind: ModalBatchKind): Set<string> => {
              if (kind === 'install') return modalBatchInstallIds;
              if (kind === 'update') return modalBatchUpdateIds;
              return modalBatchOpenIds;
            };
            const runModalBatch = async (kind: ModalBatchKind) => {
              if (modalPendingBatch !== undefined) return;
              const ids = modalBatchIdsFor(kind);
              const matched = resourceItems.filter((item) => ids.has(item.id));
              if (matched.length === 0) return;
              // Freeze the collapsed preview to this batch's scope for the whole run — even
              // if a row's status changes mid-flight, it stays in the "matched" bucket until
              // every dispatched item resolves.
              setModalPendingBatch({ kind, ids: new Set(matched.map((item) => item.id)) });
              if (!isUnifiedVariant) setModalHoveredBatch(kind);
              await Promise.all(
                matched.map((item) =>
                  Promise.resolve(onItemAction(item, { kind, batch: true })).catch(() => {}),
                ),
              );
              setModalPendingBatch(undefined);
              setModalHoveredBatch(undefined);
            };
            // Turning the toggle on seeds the modal's language filter with the languages of
            // the user's locally-installed items — same behavior the outer view had before
            // this variant moved it inside. Off clears them.
            const handleModalOnlyMyLanguagesToggle = (checked: boolean) => {
              if (checked) {
                setModalSelectedLanguages(
                  sortLanguages(Array.from(myLanguages)).filter((lang) =>
                    resourceItems.some((item) => item.language === lang),
                  ),
                );
                setModalOnlyMyLanguages(true);
              } else {
                setModalSelectedLanguages([]);
                setModalOnlyMyLanguages(false);
              }
            };
            // Manual language edits break the toggle's invariant — flip it off the moment the
            // user starts curating.
            const handleModalLanguagesChange = (next: string[]) => {
              setModalSelectedLanguages(next);
              if (modalOnlyMyLanguages) setModalOnlyMyLanguages(false);
            };
            const renderModalRow = (item: UnifiedItem) => {
              const inFlight = inFlightIds.includes(item.id);
              const isModalSelected = modalSelectedIds.has(item.id);
              const matchingIdsForHover = (() => {
                if (modalPendingBatch) return modalPendingBatch.ids;
                if (modalHoveredBatch) return modalBatchIdsFor(modalHoveredBatch);
                return undefined;
              })();
              const isDimmedByHover =
                matchingIdsForHover !== undefined && !matchingIdsForHover.has(item.id);
              // Sub-variant flags. `useOpenPrimary` means the right-side row
              // button is always Open; state changes move to the ellipsis menu.
              // `useActionInline` additionally replaces the state badge next to
              // the short name with the row's individual state-based action.
              // `useOpenInline` keeps the state-based button on the right and
              // adds a small inline Open next to the short name for locally-
              // available rows.
              const useOpenPrimary =
                isDownloadMoreTabsVariant &&
                (modalRowUi === 'openPrimary' || modalRowUi === 'actionInline');
              const useOpenInline = isDownloadMoreTabsVariant && modalRowUi === 'openInline';
              const useActionInline = isDownloadMoreTabsVariant && modalRowUi === 'actionInline';
              // State-based row action derived from the row's status.
              const stateBasedKind: UnifiedItemAction['kind'] = (() => {
                if (item.status === 'installedNeedsUpdate') return 'update';
                if (item.status === 'dblNotInstalled') return 'install';
                return 'open';
              })();
              const stateBasedLabel = (() => {
                if (stateBasedKind === 'update') return STRINGS.downloadModalUpdate;
                if (stateBasedKind === 'install') return STRINGS.downloadModalInstall;
                return STRINGS.open;
              })();
              return (
                <TableRow
                  key={item.id}
                  onClick={(e) => {
                    if (e.detail > 1) return;
                    toggleModalSelected(item);
                  }}
                  onDoubleClick={() => onItemAction(item, { kind: 'install' })}
                  onMouseDown={(e) => {
                    if (e.detail > 1) e.preventDefault();
                  }}
                  className={cn('tw:cursor-default', {
                    // A selected row is marked like keyboard focus — the focus ring, inset —
                    // rather than by its background. Left off dimmed rows so the disabled state
                    // reads as inert, not just muted.
                    'tw:outline-2 tw:-outline-offset-2 tw:outline-ring tw:outline-solid':
                      isModalSelected && !isDimmedByHover,
                    'tw:pointer-events-none tw:line-through tw:opacity-50 tw:grayscale':
                      isDimmedByHover,
                  })}
                >
                  {isModalMultiSelect && (
                    <TableCell className="tw:ps-3 tw:pe-0" onClick={(e) => e.stopPropagation()}>
                      <Checkbox
                        checked={isModalSelected}
                        onCheckedChange={() => toggleModalSelected(item)}
                        aria-label={item.shortName}
                      />
                    </TableCell>
                  )}
                  <TableCell className={isModalMultiSelect ? 'tw:ps-4' : 'tw:ps-6'}>
                    <div className="tw:flex tw:items-center tw:gap-3">
                      {modalHasLeadingSlot && (
                        <div className={LEADING_BUTTON_SLOT_CLASS}>{simpleLeadingButton(item)}</div>
                      )}
                      {isUnifiedVariant ? (
                        <NameWithDetails
                          item={item}
                          hasLeadingButton={simpleLeadingKind(item) !== undefined}
                          usedByLabel={usedByLabel(item)}
                          shortNameScope={modalShortNameScope}
                          shortNameWidth={modalShortNameWidth}
                          hasIcons={modalColumns.fullName}
                        />
                      ) : (
                        <>
                          <ResourceIcon item={item} />
                          <span className="tw:font-medium tw:whitespace-nowrap">
                            {item.shortName}
                          </span>
                        </>
                      )}
                      {!isUnifiedVariant && item.isHidden && (
                        <span className="tw:text-xs tw:text-muted-foreground">
                          {STRINGS.hiddenLabel}
                        </span>
                      )}
                      {/* State badge is only shown in the openPrimary sub-variant.
                                        `actionInline` replaces it with an inline action button
                                        in the dedicated column; `openInline` conveys state via
                                        the inline Open + the right-side state-based button. */}
                      {!isSplitButtonVariant &&
                        !useActionInline &&
                        !useOpenInline &&
                        item.status === 'installedResource' && (
                          <Badge variant="muted">{STRINGS.downloadModalInstalled}</Badge>
                        )}
                      {!isSplitButtonVariant &&
                        !useActionInline &&
                        !useOpenInline &&
                        item.status === 'installedNeedsUpdate' && (
                          <Badge variant="secondary">{STRINGS.badgeUpdate}</Badge>
                        )}
                    </div>
                  </TableCell>
                  {/* Dedicated inline-action column, so the inline buttons align
                                    vertically across rows for the openInline / actionInline
                                    sub-variants. */}
                  {modalHasInlineActionColumn && (
                    <TableCell
                      className="tw:w-1 tw:ps-0 tw:pe-2"
                      onClick={(e) => e.stopPropagation()}
                      role="presentation"
                    >
                      {useOpenInline && isLocallyInstalled(item.status) && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="tw:h-6 tw:bg-muted"
                          disabled={inFlight}
                          onClick={() => onItemAction(item, { kind: 'open' })}
                        >
                          {STRINGS.open}
                        </Button>
                      )}
                      {useActionInline && (
                        <Button
                          size="sm"
                          disabled={inFlight}
                          variant={stateBasedKind === 'open' ? 'ghost' : 'default'}
                          className={cn(
                            stateBasedKind === 'open' ? 'tw:h-6 tw:bg-muted' : 'tw:h-6',
                          )}
                          onClick={() => onItemAction(item, { kind: stateBasedKind })}
                        >
                          {stateBasedLabel}
                          {!isSimpleMode && item.sizeMb && item.status === 'dblNotInstalled' ? (
                            <span className="tw:ms-1 tw:text-xs tw:opacity-70">
                              {item.sizeMb} {STRINGS.sizeMbSuffix}
                            </span>
                          ) : undefined}
                        </Button>
                      )}
                    </TableCell>
                  )}
                  {modalColumns.fullName && (
                    <TableCell className="tw:wrap-anywhere tw:whitespace-normal">
                      {item.fullName}
                    </TableCell>
                  )}
                  {modalColumns.language && <TableCell>{item.language}</TableCell>}
                  {modalColumns.type && <TableCell>{TYPE_LABEL[item.type]}</TableCell>}
                  <TableCell
                    className={actionColumnClass}
                    onClick={(e) => e.stopPropagation()}
                    role="presentation"
                  >
                    {(() => {
                      // Right-side action:
                      //   Base + openInline (#2)       → state-based button.
                      //   openPrimary (#1) + actionInline (#3) → always Open
                      //     (disabled for DBL rows), with the state action moved
                      //     into the ellipsis alongside Remove.
                      // Simple opens what is on this computer, as Home does; a needed Update has
                      // its own button before the name.
                      const primaryKind: UnifiedItemAction['kind'] =
                        useOpenPrimary || (isSimpleMode && isLocallyInstalled(item.status))
                          ? 'open'
                          : stateBasedKind;
                      const primaryLabel = (() => {
                        if (primaryKind === 'update') return STRINGS.downloadModalUpdate;
                        if (primaryKind === 'install') return STRINGS.downloadModalInstall;
                        return STRINGS.open;
                      })();
                      const primaryDisabled =
                        inFlight || (primaryKind === 'open' && !isLocallyInstalled(item.status));
                      const overflowKinds: UnifiedItemAction['kind'][] = (() => {
                        if (useOpenPrimary) {
                          // Ellipsis carries the state action (install/update),
                          // Hide or Unhide, and Remove for installed rows.
                          const kinds: UnifiedItemAction['kind'][] = [];
                          if (stateBasedKind !== 'open') kinds.push(stateBasedKind);
                          kinds.push('showInDbl', item.isHidden ? 'unhide' : 'hide');
                          if (
                            item.status === 'installedResource' ||
                            item.status === 'installedNeedsUpdate'
                          )
                            kinds.push('remove');
                          return kinds;
                        }
                        // Default modal behavior: Update rows carry both Open
                        // (jump to the current install) and Remove; installed
                        // rows carry just Remove. Every row can be hidden (or
                        // unhidden), DBL rows included.
                        const visibilityKind = item.isHidden ? 'unhide' : 'hide';
                        if (item.status === 'installedNeedsUpdate')
                          return [
                            primaryKind === 'open' ? 'update' : 'open',
                            'showInDbl',
                            visibilityKind,
                            'remove',
                          ];
                        if (item.status === 'installedResource')
                          return ['showInDbl', visibilityKind, 'remove'];
                        return ['showInDbl', visibilityKind];
                      })();
                      if (isSplitButtonVariant && !modalColumns.actionButtons)
                        return actionsOnlyMenu(item, [primaryKind, ...overflowKinds]);
                      // Opened to choose something (`rowUseAction`): the split button's primary half
                      // uses the resource — or says it is already used — and Open moves into the
                      // menu.
                      const useAction = [rowUseAction, defaultRowUseAction].find(
                        (action) => action && (action.isUsable?.(item) ?? true),
                      );
                      if (
                        isSplitButtonVariant &&
                        useAction &&
                        isLocallyInstalled(item.status) &&
                        item.type !== 'Project'
                      ) {
                        const isUsed = useAction.isUsed?.(item) ?? false;
                        if (isUsed && useAction.isUsedLabelText)
                          return (
                            <span className="tw:px-2 tw:text-sm tw:text-muted-foreground">
                              {useAction.usedLabel}
                            </span>
                          );
                        return splitActionButton(
                          item,
                          {
                            kind: 'open',
                            label: isUsed ? useAction.usedLabel : useAction.label,
                            disabled: inFlight || isUsed,
                          },
                          ['open', ...overflowKinds.filter((menuKind) => menuKind !== 'open')],
                          {
                            tooltip: isUsed ? undefined : useAction.tooltip,
                            onPrimary: () => useAction.onUse(item),
                          },
                        );
                      }
                      if (isSplitButtonVariant)
                        return splitActionButton(
                          item,
                          {
                            kind: primaryKind,
                            label: inFlight ? (
                              <Spinner className="tw:h-4" />
                            ) : (
                              <>
                                {primaryLabel}
                                {!isSimpleMode &&
                                item.sizeMb &&
                                item.status === 'dblNotInstalled' ? (
                                  <span className="tw:ms-1 tw:text-xs tw:opacity-70">
                                    {item.sizeMb} {STRINGS.sizeMbSuffix}
                                  </span>
                                ) : undefined}
                              </>
                            ),
                            disabled: primaryDisabled,
                          },
                          overflowKinds,
                        );
                      return (
                        <div className="tw:flex tw:items-center tw:gap-1">
                          <Button
                            size="sm"
                            disabled={primaryDisabled}
                            variant={primaryKind === 'open' ? 'ghost' : 'default'}
                            className={cn(primaryKind === 'open' ? 'tw:h-7 tw:bg-muted' : '')}
                            onClick={() => onItemAction(item, { kind: primaryKind })}
                          >
                            {inFlight ? (
                              <Spinner className="tw:h-4" />
                            ) : (
                              <>
                                {primaryLabel}
                                {!isSimpleMode &&
                                item.sizeMb &&
                                item.status === 'dblNotInstalled' ? (
                                  <span className="tw:ms-1 tw:text-xs tw:opacity-70">
                                    {item.sizeMb} {STRINGS.sizeMbSuffix}
                                  </span>
                                ) : undefined}
                              </>
                            )}
                          </Button>
                          {overflowKinds.length > 0 && (
                            <div className="tw:ms-auto">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="tw:h-7 tw:w-7">
                                    <Ellipsis className="tw:h-4 tw:w-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  {renderMenuItems(item, overflowKinds)}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </TableCell>
                  {hasModalListCheckbox && (
                    <TableCell className="tw:pe-6" onClick={(e) => e.stopPropagation()}>
                      <div className="tw:flex tw:justify-center">
                        <Checkbox
                          checked={modalListCheckbox.isListed(item)}
                          disabled={!modalListCheckbox.canChange(item)}
                          onCheckedChange={() => modalListCheckbox.onToggle(item)}
                          aria-label={item.shortName}
                        />
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              );
            };
            // Section heading rows, left out of a batch hover preview, which lists only the
            // batch's scope. Sorting applies within each section. A section that is the only one
            // with matches stays expanded, since collapsing it would leave nothing to see.
            const modalColumnCount =
              (isModalMultiSelect || hasModalListCheckbox ? 1 : 0) +
              2 +
              (modalHasInlineActionColumn ? 1 : 0) +
              (modalColumns.fullName ? 1 : 0) +
              (modalColumns.language ? 1 : 0) +
              (modalColumns.type ? 1 : 0);
            const modalSectionItems: Record<ModalSectionId, UnifiedItem[]> = {
              installed: modalFiltered.filter(
                (item) => !item.isHidden && modalSectionOf(item) === 'installed',
              ),
              available: modalFiltered.filter(
                (item) => !item.isHidden && modalSectionOf(item) === 'available',
              ),
              hidden: modalFiltered.filter((item) => item.isHidden),
            };
            const renderModalSections = () =>
              MODAL_SECTIONS.flatMap(({ id, label }) => {
                const sectionItems = modalSectionItems[id];
                if (sectionItems.length === 0) return [];
                const isOnlySection = MODAL_SECTIONS.every(
                  (other) => other.id === id || modalSectionItems[other.id].length === 0,
                );
                const isOpen = modalOpenSections[id] || isOnlySection;
                const heading = (
                  <TableRow key={`section-${id}`} className="tw:hover:bg-muted/30">
                    {/* Sticks under the column headings while its rows scroll past. */}
                    <TableCell
                      colSpan={modalColumnCount}
                      className="tw:sticky tw:top-10 tw:z-10 tw:bg-muted tw:p-0"
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        disabled={isOnlySection}
                        onClick={() =>
                          setModalOpenSections((prev) => ({ ...prev, [id]: !prev[id] }))
                        }
                        className="tw:flex tw:w-full tw:items-center tw:gap-2 tw:py-2 tw:ps-3 tw:text-start tw:text-xs tw:font-medium tw:text-muted-foreground"
                      >
                        {isOpen ? (
                          <ChevronDown className="tw:size-4" />
                        ) : (
                          <ChevronRight className="tw:size-4 tw:rtl:rotate-180" />
                        )}
                        {label}
                        <span className="tw:text-muted-foreground/80">{sectionItems.length}</span>
                      </button>
                    </TableCell>
                  </TableRow>
                );
                return isOpen ? [heading, ...sectionItems.map(renderModalRow)] : [heading];
              });
            // The language combobox and "Your languages" toggle: beside the search box, or — when
            // the modal is narrow — in the type filter's row, after its dropdown.
            const modalLanguageControls = (
              <>
                {/* downloadMoreSplit variant: no tooltip on the language combobox — the
                      selected count is already on the trigger, and the user's own languages
                      are listed on the "Your languages" tooltip next to it. */}
                {isSplitButtonVariant ? (
                  <div>
                    <MultiSelectComboBox
                      entries={modalLanguageOptions.map((option) => ({
                        value: option.value,
                        label: option.label,
                        starred: option.starred,
                      }))}
                      selected={modalSelectedLanguages}
                      onChange={handleModalLanguagesChange}
                      placeholder={STRINGS.filterLanguage}
                      icon={<Languages />}
                      sortSelected
                      customSelectedText={
                        modalSelectedLanguages.length > 0
                          ? `${STRINGS.filterLanguage} · ${modalSelectedLanguages.length}`
                          : undefined
                      }
                    />
                  </div>
                ) : (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div>
                        <MultiSelectComboBox
                          entries={modalLanguageOptions.map((option) => ({
                            value: option.value,
                            label: option.label,
                            starred: option.starred,
                          }))}
                          selected={modalSelectedLanguages}
                          onChange={handleModalLanguagesChange}
                          placeholder={STRINGS.filterLanguage}
                          icon={<Languages />}
                          sortSelected
                          customSelectedText={
                            modalSelectedLanguages.length > 0
                              ? `${STRINGS.filterLanguage} · ${modalSelectedLanguages.length}`
                              : undefined
                          }
                        />
                      </div>
                    </TooltipTrigger>
                    {modalSelectedLanguages.length > 0 && (
                      <TooltipContent side="bottom">
                        <div className="tw:flex tw:flex-col tw:gap-0.5">
                          <div className="tw:text-xs tw:opacity-70">
                            {modalSelectedLanguages.length}{' '}
                            {modalSelectedLanguages.length === 1
                              ? STRINGS.languageSelectedSingular
                              : STRINGS.languageSelectedPlural}
                          </div>
                          {modalSelectedLanguages.map((lang) => (
                            <div key={lang}>{lang}</div>
                          ))}
                        </div>
                      </TooltipContent>
                    )}
                  </Tooltip>
                )}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="tw:flex tw:items-center tw:gap-2">
                      <Switch
                        id="modal-only-my-langs"
                        checked={modalOnlyMyLanguages}
                        onCheckedChange={handleModalOnlyMyLanguagesToggle}
                        disabled={myLanguages.size === 0}
                      />
                      <Label htmlFor="modal-only-my-langs">{STRINGS.onlyMyLanguages}</Label>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    {(() => {
                      if (!isSplitButtonVariant) return STRINGS.onlyMyLanguagesTooltip;
                      if (myLanguages.size === 0) return STRINGS.myLanguagesNone;
                      return (
                        <div className="tw:flex tw:flex-col tw:gap-0.5">
                          <div className="tw:text-xs tw:opacity-70">
                            {STRINGS.myLanguagesHeading}
                          </div>
                          {/* The five most used, then how many more, so a long list does not
                              outgrow the tooltip. */}
                          {myLanguagesByUse.slice(0, MAX_LANGUAGES_IN_TOOLTIP).map((lang) => (
                            <div key={lang}>{lang}</div>
                          ))}
                          {myLanguagesByUse.length > MAX_LANGUAGES_IN_TOOLTIP && (
                            <div className="tw:text-xs tw:opacity-70">
                              {STRINGS.myLanguagesMore.replace(
                                '{count}',
                                String(myLanguagesByUse.length - MAX_LANGUAGES_IN_TOOLTIP),
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </TooltipContent>
                </Tooltip>
              </>
            );
            return (
              <>
                {/* Laid out like Home's header: same top and start padding, and the end padding
                    keeps the row clear of the dialog's close X. */}
                <div className="tw:flex tw:shrink-0 tw:flex-col tw:gap-3 tw:ps-6 tw:pe-12 tw:pt-6 tw:pb-3">
                  {/* Row 1: icon and title, as in Home's header, then the search box in the
                        remaining flex space; the language combobox and "Your languages" toggle
                        live inline to its right so language-driven narrowing sits next to the
                        free-text filter it complements. */}
                  <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
                    <DialogTitle
                      className={cn(
                        'tw:me-2 tw:flex tw:items-center tw:gap-2',
                        isModalNarrowest && 'tw:sr-only',
                      )}
                    >
                      <Plus size={28} aria-hidden />
                      {STRINGS.downloadModalTitle}
                    </DialogTitle>
                    <div className="tw:min-w-64 tw:flex-1">
                      <SearchBar
                        value={modalTextFilter}
                        onSearch={handleModalSearch}
                        placeholder={STRINGS.searchPlaceholder}
                      />
                    </div>
                    {!isModalLanguageInTypeRow && modalLanguageControls}
                  </div>
                  {/* Row 2: type toggle buttons, then Clear filters. Placing Clear next to the
                        type buttons keeps it close to the filter it most often needs to reset —
                        row 1's filters are lightweight (single input, single combobox, single
                        switch) and are cleared inline by the user. */}
                  <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
                    {isModalCompact && !isTypeFilterFixed && (
                      <MultiSelectComboBox
                        entries={modalTypeOptions.map((option) => ({
                          value: option.value,
                          label: typeLabelPlural(option.value),
                        }))}
                        selected={modalSelectedTypes}
                        onChange={setModalSelectedTypes}
                        placeholder={STRINGS.type}
                        customSelectedText={
                          modalSelectedTypes.length > 0
                            ? `${STRINGS.type} · ${modalSelectedTypes.length}`
                            : undefined
                        }
                      />
                    )}
                    {/* Narrow: the language filters join the type dropdown's row. */}
                    {isModalLanguageInTypeRow && modalLanguageControls}
                    {!isModalCompact &&
                      !isTypeFilterFixed &&
                      modalTypeOptions.map((option) => {
                        const isSelected = modalSelectedTypes.includes(option.value);
                        return (
                          <Button
                            key={option.value}
                            variant="outline"
                            size="sm"
                            aria-pressed={isSelected}
                            data-state={isSelected ? 'on' : 'off'}
                            className="tw:rounded-full tw:data-[state=on]:bg-primary/30 tw:data-[state=on]:text-foreground"
                            onClick={() => {
                              setModalSelectedTypes(
                                isSelected
                                  ? modalSelectedTypes.filter((t) => t !== option.value)
                                  : [...modalSelectedTypes, option.value],
                              );
                            }}
                          >
                            {typeLabelPlural(option.value)}
                          </Button>
                        );
                      })}
                    {modalActiveFilterCount > 0 && (
                      // Primary variant to match the outer Home view's inline Clear filters
                      // button. Sits at the end of the type-filter row, same shape as the
                      // underlying UI so the pattern reads the same in both places.
                      <Button size="sm" className="tw:h-6 tw:text-xs" onClick={modalClearFilters}>
                        {STRINGS.clearAll}
                      </Button>
                    )}
                  </div>
                </div>
                <div className="tw:min-h-0 tw:flex-grow tw:overflow-auto">
                  {modalFiltered.length === 0 ? (
                    <div className="tw:flex tw:h-full tw:flex-col tw:items-center tw:justify-center tw:gap-3 tw:p-8 tw:text-center">
                      <Label className="tw:text-muted-foreground">
                        {STRINGS.downloadModalNoResults}
                      </Label>
                      {modalActiveFilterCount > 0 && (
                        <Button variant="outline" onClick={modalClearFilters}>
                          {STRINGS.clearFiltersToShowAll}
                        </Button>
                      )}
                    </div>
                  ) : (
                    <Table stickyHeader>
                      <TableHeader stickyHeader>
                        <TableRow>
                          {isModalMultiSelect && (
                            <TableHead className="tw:w-8 tw:ps-3 tw:pe-0">
                              {(() => {
                                // Header checkbox is *clear-only* in the modal — selection is
                                // made row-by-row (or via a batch button hover-preview flow),
                                // so a "Select all visible" affordance here would nudge users
                                // toward mass-selecting DBL rows they haven't reviewed. When
                                // nothing is selected the cell is empty; otherwise the checkbox
                                // shows as checked/indeterminate and clicking clears.
                                if (modalSelectedIds.size === 0) return undefined;
                                const allSelected =
                                  modalFiltered.length > 0 &&
                                  modalFiltered.every((item) => modalSelectedIds.has(item.id));
                                const someSelected = !allSelected;
                                return (
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <div className="tw:relative tw:inline-flex">
                                        <Checkbox
                                          checked={allSelected}
                                          onCheckedChange={() => setModalSelectedIds(new Set())}
                                          aria-label={STRINGS.headerClearAll}
                                        />
                                        {someSelected && (
                                          <Minus
                                            className="tw:pointer-events-none tw:absolute tw:inset-0 tw:m-auto tw:size-3"
                                            aria-hidden
                                          />
                                        )}
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent>{STRINGS.headerClearAll}</TooltipContent>
                                  </Tooltip>
                                );
                              })()}
                            </TableHead>
                          )}
                          {modalHead('shortName', STRINGS.shortName, modalShortNameHeadClass)}
                          {/* Empty header for the modal's inline-action column — only in
                                the openInline / actionInline sub-variants. */}
                          {modalHasInlineActionColumn && <TableHead className="tw:w-1" />}
                          {modalColumns.fullName && modalHead('fullName', STRINGS.fullName)}
                          {modalColumns.language && modalHead('language', STRINGS.language)}
                          {/* Unified variant: the type is in the name cell's tooltip. */}
                          {modalColumns.type && modalHead('type', STRINGS.type)}
                          {modalHead('action', STRINGS.action, actionColumnClass)}
                          {hasModalListCheckbox && (
                            <TableHead
                              ref={modalCheckboxHeadRef}
                              className="tw:w-24 tw:pe-6 tw:text-center"
                            >
                              {modalListCheckbox.heading}
                            </TableHead>
                          )}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(() => {
                          // Batch-hover preview: collapse to only selected rows, with the
                          // matching subset (for the specific batch button being hovered) at
                          // the top; non-matching selections fold in below, rendered as
                          // disabled (grayscale + line-through + no pointer events) so it's
                          // clear they'll be skipped by that click. Hidden-by-filter
                          // selections are also included so the preview covers the entire
                          // selection regardless of the modal's current filter.
                          if (!modalHoveredBatch) return renderModalSections();
                          // Match set is FROZEN to the pending batch's ids while running so
                          // rows that already flipped statuses stay in the "matched" bucket.
                          const matchingIds = modalPendingBatch
                            ? modalPendingBatch.ids
                            : modalBatchIdsFor(modalHoveredBatch);
                          const visibleIdsForHover = new Set(modalFiltered.map((item) => item.id));
                          const allSelectedRows = [
                            ...modalFiltered.filter((item) => modalSelectedIds.has(item.id)),
                            ...resourceItems.filter(
                              (item) =>
                                modalSelectedIds.has(item.id) && !visibleIdsForHover.has(item.id),
                            ),
                          ];
                          return [
                            ...allSelectedRows.filter((item) => matchingIds.has(item.id)),
                            ...allSelectedRows.filter((item) => !matchingIds.has(item.id)),
                          ].map(renderModalRow);
                        })()}
                      </TableBody>
                    </Table>
                  )}
                </div>
                {/* As in Home: selected resources the current filters hide, so a batch does not
                    act on rows the user cannot see without saying so. Left out while a batch button
                    is hovered, since the list then shows exactly what it acts on. */}
                {isModalMultiSelect &&
                  !modalHoveredBatch &&
                  (() => {
                    const visibleIds = new Set(modalFiltered.map((item) => item.id));
                    const hiddenSelectedCount = Array.from(modalSelectedIds).filter(
                      (id) => !visibleIds.has(id),
                    ).length;
                    if (hiddenSelectedCount === 0) return undefined;
                    return (
                      // -mb-4 cancels the dialog's gap, so the banner sits flush on the footer.
                      <div className="tw:-mb-4 tw:flex tw:shrink-0 tw:items-center tw:justify-center tw:gap-2 tw:border-t tw:bg-muted tw:px-3 tw:py-2 tw:text-xs tw:text-muted-foreground">
                        <span>
                          {hiddenSelectedCount}{' '}
                          {hiddenSelectedCount === 1
                            ? STRINGS.hiddenSelectedSingular
                            : STRINGS.hiddenSelectedPlural}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="tw:h-6"
                          onClick={modalClearFilters}
                        >
                          <X className="tw:h-3.5 tw:w-3.5" />
                          {STRINGS.clearAll}
                        </Button>
                      </div>
                    );
                  })()}
                {/* Custom footer bar — DialogFooter is unsuitable here because it has -mx-4/-mb-4
                      negative margins that assume DialogContent's default p-4. This modal sets
                      p-0 for edge-to-edge search + table layout, so those negative margins would
                      push the footer past the container edge. This div pins to the container
                      edges cleanly. */}
                {isModalMultiSelect && (
                  // Power lays its footer out as Home's: the selection at the start, the batch
                  // buttons in the middle, the count at the end. The dialog closes from its X.
                  <div className="tw:grid tw:shrink-0 tw:grid-cols-3 tw:items-center tw:gap-2 tw:rounded-b-xl tw:border-t tw:bg-muted/50 tw:px-4 tw:py-3">
                    <div>
                      {modalSelectedIds.size > 0 && (
                        <div className="tw:flex tw:items-center tw:gap-2">
                          <Label className="tw:text-xs">
                            {modalSelectedIds.size} {STRINGS.selectionSuffix}
                          </Label>
                          {isUnifiedVariant && (
                            <ShowSelectedOnlyToggle
                              isPressed={isModalShowingSelectedOnly}
                              onPressedChange={setIsModalShowingSelectedOnly}
                            />
                          )}
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="tw:h-7 tw:w-7 tw:bg-muted"
                                onClick={() => setModalSelectedIds(new Set())}
                                aria-label={STRINGS.clearSelectionAria}
                              >
                                <X className="tw:h-4 tw:w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>{STRINGS.clearSelection}</TooltipContent>
                          </Tooltip>
                        </div>
                      )}
                    </div>
                    {/* Batch buttons — Open (locally-available rows) sits leftmost since it
                        acts on the user's existing library; Update then Install to the right
                        for downloads/refreshes. Each button has its own hover preview that
                        filters the table to only the selected rows that button will run on. */}
                    <div className="tw:flex tw:items-center tw:justify-center tw:gap-2">
                      {modalBatchOpenIds.size > 0 && !isUnifiedVariant && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="tw:bg-muted"
                          disabled={modalPendingBatch !== undefined}
                          onClick={() => runModalBatch('open')}
                          onMouseEnter={() => enterModalBatchHover('open')}
                          onMouseLeave={leaveModalBatchHover}
                        >
                          {modalPendingBatch?.kind === 'open' ? (
                            <Spinner className="tw:h-4" />
                          ) : (
                            STRINGS.open
                          )}
                          <span className="tw:ms-1">{modalBatchOpenIds.size}</span>
                        </Button>
                      )}
                      {modalBatchUpdateIds.size > 0 && (
                        <Button
                          size="sm"
                          disabled={modalPendingBatch !== undefined}
                          onClick={() => runModalBatch('update')}
                          onMouseEnter={() => enterModalBatchHover('update')}
                          onMouseLeave={leaveModalBatchHover}
                        >
                          {modalPendingBatch?.kind === 'update' ? (
                            <Spinner className="tw:h-4" />
                          ) : (
                            STRINGS.downloadModalUpdate
                          )}
                          <span className="tw:ms-1">{modalBatchUpdateIds.size}</span>
                        </Button>
                      )}
                      {modalBatchInstallIds.size > 0 && (
                        <Button
                          size="sm"
                          disabled={modalPendingBatch !== undefined}
                          onClick={() => runModalBatch('install')}
                          onMouseEnter={() => enterModalBatchHover('install')}
                          onMouseLeave={leaveModalBatchHover}
                        >
                          {modalPendingBatch?.kind === 'install' ? (
                            <Spinner className="tw:h-4" />
                          ) : (
                            STRINGS.downloadModalInstall
                          )}
                          <span className="tw:ms-1">{modalBatchInstallIds.size}</span>
                        </Button>
                      )}
                    </div>
                    {/* As in Home, a count whatever the filters show: every resource (and how
                        many of them are hidden). */}
                    <Label className="tw:justify-self-end tw:text-xs tw:text-muted-foreground">
                      {footerSummary(
                        modalResourceCount,
                        STRINGS.downloadModalCount,
                        modalHiddenCount,
                      )}
                    </Label>
                  </div>
                )}
                {!isModalMultiSelect && modalListCheckbox?.selectedCount && (
                  <div className="tw:relative tw:flex tw:shrink-0 tw:items-center tw:justify-center tw:rounded-b-xl tw:border-t tw:bg-muted/50 tw:px-6 tw:py-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsDownloadModalOpen(false)}
                    >
                      {STRINGS.downloadModalClose}
                    </Button>
                    <ColumnCheckCount
                      label={modalListCheckbox.selectedCount.label}
                      count={modalListCheckbox.selectedCount.count}
                      columnHead={modalCheckboxHead}
                    />
                  </div>
                )}
                {!isModalMultiSelect && !modalListCheckbox?.selectedCount && (
                  // Simple centers its count between nothing and Close, as Home's footer does.
                  <div className="tw:grid tw:shrink-0 tw:grid-cols-3 tw:items-center tw:gap-2 tw:rounded-b-xl tw:border-t tw:bg-muted/50 tw:px-4 tw:py-3">
                    <div />
                    <Label className="tw:justify-self-center tw:text-xs tw:text-muted-foreground">
                      {footerSummary(
                        modalResourceCount,
                        STRINGS.downloadModalCount,
                        modalHiddenCount,
                      )}
                    </Label>
                    <Button
                      variant="outline"
                      className="tw:justify-self-end"
                      onClick={() => setIsDownloadModalOpen(false)}
                    >
                      {STRINGS.downloadModalClose}
                    </Button>
                  </div>
                )}
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      <Dialog
        open={pendingRemove !== undefined}
        onOpenChange={(open) => {
          if (!open) setPendingRemove(undefined);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pendingRemove
                ? `${STRINGS.removeConfirmTitlePrefix} ${pendingRemove.shortName} - ${pendingRemove.fullName}`
                : STRINGS.removeConfirmTitlePrefix}
            </DialogTitle>
            <DialogDescription>
              {pendingRemove?.type === 'Project'
                ? STRINGS.removeConfirmBodyProject
                : STRINGS.removeConfirmBody}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPendingRemove(undefined)}>
              {STRINGS.cancel}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (pendingRemove) onItemAction(pendingRemove, { kind: 'remove' });
                setPendingRemove(undefined);
              }}
            >
              {STRINGS.confirmRemove}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );

  // Simple mode's leading Sync / Update slot, kept on every row whenever any listed row has a
  // button for it, so every icon and name stays in one column.
  const hasLeadingButton = (item: UnifiedItem) => simpleLeadingKind(item) !== undefined;
  const hasSimpleSyncSlot =
    displayedItems.some(hasLeadingButton) || hiddenDisplayedItems.some(hasLeadingButton);
  const homeShortNameHeadClass = hasSimpleSyncSlot
    ? SHORT_NAME_HEAD_PAST_LEADING_SLOT_CLASS
    : homeFirstColumnClass;

  // A Home row's split button, or — when Home is too narrow for buttons — its "…" menu.
  const homeRowSplitAction = (
    item: UnifiedItem,
    kind: UnifiedItemAction['kind'],
    rowInFlight: boolean,
  ) => {
    if (!homeColumns.actionButtons)
      return actionsOnlyMenu(item, [kind, ...homeSplitMenuKinds(item)]);
    return splitActionButton(
      item,
      {
        kind,
        label: rowInFlight ? <Spinner className="tw:h-4" /> : actionLabel(kind),
        disabled: rowInFlight,
      },
      homeSplitMenuKinds(item),
      { attention: simpleMenuStateKind(item), tooltip: homeActionTooltip(item) },
    );
  };

  // One Home table row. Shared by the main list and the Hidden group.
  const renderHomeRow = (item: UnifiedItem) => {
    const kind = homePrimaryKind(item);
    const isHiddenRow = item.isHidden === true;
    const rowMatchesPreview =
      pendingBatch !== undefined
        ? pendingBatch.ids.has(item.id)
        : hoveredBatchKind !== undefined && rowMatchesBatchKind(item, hoveredBatchKind);
    // `outerOpenPrimary`, `outerOpenInline`, `outerActionInline`, and
    // `hasInlineActionColumn` are computed at the top of the component so the
    // TableHeader can align columns with the row body.
    const rowInFlight = inFlightIds.includes(item.id);
    const openTabs = !isSimpleMode && openTabsFor ? openTabsFor(item) : [];
    const openTabsBadge = openTabs.length > 0 && (
      <OpenTabsBadge
        item={item}
        tabs={openTabs}
        onGoToTab={onGoToTab}
        onTabHoverChange={onTabHoverChange}
      />
    );
    return (
      <TableRow
        key={item.id}
        onClick={(e) => {
          // A double-click still fires two clicks; skip the toggle on the second
          // one so double-clicking to Open doesn't flip the selection back off.
          if (e.detail > 1) return;
          toggleSelected(item);
        }}
        onDoubleClick={() => onItemAction(item, { kind })}
        onMouseDown={(e) => {
          if (e.detail > 1) e.preventDefault();
        }}
        className={cn('tw:cursor-default', {
          // Home opened from a resource picker lists one short line per row.
          'tw:[&>td]:py-1': isPickerHome,
          // Not-locally-available rows dim by default, but a selected row overrides
          // that back to full foreground so it visually asserts the user's choice.
          'tw:text-muted-foreground/80': rowIsDim(item.status) && !selectedIds.has(item.id),
          // Hidden rows read as muted whatever their status.
          'tw:bg-muted/20 tw:text-muted-foreground': isHiddenRow,
          // Selected-row highlight — suppressed for the "disabled" state below so
          // non-matching selections read as inert, not merely dimmed.
          'tw:bg-muted/40':
            selectedIds.has(item.id) && !(hoveredBatchKind !== undefined && !rowMatchesPreview),
          // While a batch button is hovered (or a batch is running), non-matching
          // selected rows show as disabled — grayscale + line-through + opacity
          // + no pointer events — so it's unambiguous they're excluded.
          'tw:pointer-events-none tw:line-through tw:opacity-50 tw:grayscale':
            hoveredBatchKind !== undefined && !rowMatchesPreview,
        })}
      >
        {/* Clicks inside the checkbox cell already toggle via `onCheckedChange`;
                            stopping propagation here avoids the row-level click also toggling and
                            landing us back where we started. Simple mode is single-select by row
                            click and has no checkbox column. */}
        {!isSingleSelect && (
          <TableCell className="tw:ps-3 tw:pe-0" onClick={(e) => e.stopPropagation()}>
            {/* Hidden rows are excluded from batch selection, so they get no
                                checkbox. */}
            {!isHiddenRow && (
              <Checkbox
                checked={selectedIds.has(item.id)}
                onCheckedChange={() => toggleSelected(item)}
                aria-label={item.shortName}
              />
            )}
          </TableCell>
        )}
        <TableCell className={homeFirstColumnClass}>
          <div className="tw:flex tw:items-center tw:gap-3">
            {/* Simple mode: a needed Sync or Update leads the row, before the icon, in place of the
                dot. The slot keeps its width on rows without one whenever any listed row has one,
                so every icon and name stays in one column. */}
            {hasSimpleSyncSlot && (
              <div className={LEADING_BUTTON_SLOT_CLASS}>{simpleLeadingButton(item)}</div>
            )}
            {isUnifiedVariant ? (
              <NameWithDetails
                item={item}
                isProjectMonochrome={isPickerHome}
                hasLeadingButton={simpleLeadingKind(item) !== undefined}
                usedByLabel={usedByLabel(item)}
                shortNameScope={homeShortNameScope}
                shortNameWidth={homeShortNameWidth}
                hasIcons={homeColumns.fullName}
              />
            ) : (
              <>
                {item.type === 'Project' ? (
                  <ScrollText className="tw:shrink-0" size={16} />
                ) : (
                  <ResourceIcon item={item} />
                )}
                <span className="tw:font-medium tw:whitespace-nowrap">{item.shortName}</span>
              </>
            )}
            {!homeColumns.fullName && openTabsBadge}
            {isButtonsChrome &&
              !isSplitButtonVariant &&
              !outerOpenInline &&
              !outerActionInline &&
              (() => {
                /* S/R-style status badges next to the short name — mirrors the
                                   badges shown in the send/receive dialog. Each badge carries the
                                   same explanatory tooltip that used to live on the row's action
                                   button (Sync date pair, install size, etc.) so the info follows
                                   the visual indicator. Anchored to the top of the badge so it
                                   doesn't compete with the wider row content on the sides. */
                let badge: ReactNode;
                switch (item.status) {
                  case 'installedNeedsSync':
                    badge = <Badge variant="secondary">{STRINGS.badgeEdited}</Badge>;
                    break;
                  case 'installedNeedsUpdate':
                    badge = <Badge variant="secondary">{STRINGS.badgeUpdate}</Badge>;
                    break;
                  case 'sharedNotInstalled':
                    badge = <Badge variant="secondary">{STRINGS.badgeNew}</Badge>;
                    break;
                  case 'dblNotInstalled':
                    badge = <Badge variant="muted">{STRINGS.badgeDbl}</Badge>;
                    break;
                  default:
                    return undefined;
                }
                return (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="tw:inline-flex">{badge}</div>
                    </TooltipTrigger>
                    <TooltipContent side="top">{actionTooltip(item)}</TooltipContent>
                  </Tooltip>
                );
              })()}
          </div>
        </TableCell>
        {/* Inline-action column — dedicated cell for the openInline / actionInline
                            sub-variants so the inline buttons align vertically across rows. */}
        {hasInlineActionColumn && (
          <TableCell
            className="tw:w-1 tw:ps-0 tw:pe-2"
            onClick={(e) => e.stopPropagation()}
            role="presentation"
          >
            {outerOpenInline && isLocallyInstalled(item.status) && (
              <Button
                variant="ghost"
                size="sm"
                className="tw:h-6 tw:bg-muted"
                disabled={rowInFlight}
                onClick={() => onItemAction(item, { kind: 'open' })}
              >
                {STRINGS.open}
              </Button>
            )}
            {outerActionInline &&
              (() => {
                const isPrimaryVariant =
                  kind === 'update' || kind === 'sync' || kind === 'get' || kind === 'install';
                return (
                  <Button
                    size="sm"
                    disabled={rowInFlight}
                    variant={isPrimaryVariant ? 'default' : 'ghost'}
                    className={cn('tw:h-6', kind === 'open' ? 'tw:bg-muted' : '')}
                    onClick={() => onItemAction(item, { kind })}
                  >
                    {rowInFlight ? <Spinner className="tw:h-4" /> : actionLabel(kind)}
                  </Button>
                );
              })()}
          </TableCell>
        )}
        {homeColumns.fullName && (
          <TableCell className="tw:wrap-anywhere tw:whitespace-normal">
            <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
              <span>{item.fullName}</span>
              {openTabsBadge}
            </div>
          </TableCell>
        )}
        {homeColumns.language && (
          <TableCell>
            <div className="tw:flex tw:items-center tw:gap-1">
              {/* The unified Home and New Tab show the language alone, without the star marking
                  the user's languages. */}
              {!isUnifiedVariant && myLanguages.has(item.language) && (
                <Star className="tw:h-3 tw:w-3 tw:text-muted-foreground" />
              )}
              {item.language}
            </div>
          </TableCell>
        )}
        {homeColumns.type && <TableCell>{TYPE_LABEL[item.type]}</TableCell>}
        {!isUnifiedVariant && (
          <TableCell className="tw:hidden tw:xl:!table-cell">
            {formatLastUsed(item.lastUsedIso, relativeFormatter)}
          </TableCell>
        )}
        <TableCell className={cn('tw:px-2', actionColumnClass)}>
          {/* Hidden rows use the split button in every variant: the state-based
                                primary action, then Unhide (and Remove where allowed). */}
          {(() => {
            const fixedLabel = rowActionLabel?.(item);
            if (fixedLabel)
              return (
                <span className="tw:px-2 tw:text-sm tw:text-muted-foreground">{fixedLabel}</span>
              );
            if (!isPickerHome) return undefined;
            // No "…" menu: hiding, removing and team layouts are for Power or Home itself. The
            // action stands alone, with the row's X after it.
            return (
              <div className="tw:flex tw:items-center tw:gap-1">
                {splitActionButton(
                  item,
                  {
                    kind,
                    label: rowInFlight ? <Spinner className="tw:h-4" /> : actionLabel(kind),
                    disabled: rowInFlight,
                  },
                  [],
                  { tooltip: homeActionTooltip(item) },
                )}
                {/* Every row keeps the X's room, so the actions line up down the column. */}
                {rowClose && !rowClose.isShown(item) && (
                  <span className="tw:w-7 tw:shrink-0" aria-hidden />
                )}
                {rowClose?.isShown(item) && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={rowClose.label}
                        className="tw:h-7 tw:w-7 tw:shrink-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          rowClose.onClose(item);
                        }}
                      >
                        <X className="tw:h-4 tw:w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top">{rowClose.label}</TooltipContent>
                  </Tooltip>
                )}
              </div>
            );
          })() ??
            (isSplitButtonVariant || isHiddenRow ? (
              homeRowSplitAction(item, kind, rowInFlight)
            ) : (
              <div className="tw:flex tw:items-center tw:gap-1">
                {outerOpenPrimary ? (
                  /* openPrimary/actionInline sub-variants: the right-side button is
                                 always Open. Disabled for rows that aren't locally installed;
                                 the state-changing action moves into the overflow menu below. */
                  <Button
                    size="sm"
                    variant="ghost"
                    className="tw:h-7 tw:bg-muted"
                    disabled={rowInFlight || !isLocallyInstalled(item.status)}
                    onClick={(e) => {
                      e.stopPropagation();
                      onItemAction(item, { kind: 'open' });
                    }}
                  >
                    {rowInFlight ? <Spinner className="tw:h-4" /> : STRINGS.open}
                  </Button>
                ) : (
                  primaryButton(item)
                )}
                {/* Push the overflow menu to the far right of the action cell, while
                                the primary action button stays left-aligned. Rows without an
                                overflow menu leave the right side empty. Stopping propagation
                                keeps the row-level click from also toggling the selection when
                                the user opens the menu. */}
                <div
                  className="tw:ms-auto"
                  onClick={(e) => e.stopPropagation()}
                  role="presentation"
                >
                  {outerOpenPrimary
                    ? (() => {
                        // Ellipsis for the openPrimary/actionInline sub-variants:
                        // state action (install/update/sync/get), Remove for
                        // installed resources, then Hide.
                        const overflowKinds: UnifiedItemAction['kind'][] = [];
                        const stateKind = primaryActionFor(item.status);
                        if (stateKind !== 'open') overflowKinds.push(stateKind);
                        if (
                          item.status === 'installedResource' ||
                          item.status === 'installedNeedsUpdate'
                        )
                          overflowKinds.push('remove');
                        return (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="tw:h-7 tw:w-7"
                                aria-label={STRINGS.moreActions}
                              >
                                <Ellipsis className="tw:h-4 tw:w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {renderMenuItems(item, withHide(overflowKinds))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        );
                      })()
                    : overflowMenu(item)}
                </div>
              </div>
            ))}
        </TableCell>
      </TableRow>
    );
  };

  // downloadMore variants scoped to Paratext projects: there is nothing to download, so the
  // "Get resources" button below the list becomes a Clear filters button that returns to All,
  // and the inline Clear filters goes with it.
  const isProjectsScope = isDownloadMoreVariant && projectResourceFilter === 'paratextProject';
  // A single type button cannot narrow anything, so downloadMore variants show the type buttons only
  // when the scope holds more than one type. The row goes with them unless it still carries the
  // inline Clear filters.
  const showTypeButtons =
    showFilters && !isTypeFilterFixed && (!isDownloadMoreVariant || typeOptions.length > 1);
  const showInlineClearFilters =
    showFilters && isDownloadMoreVariant && !isProjectsScope && activeFilterCount > 0;
  const showTypeButtonRow = showTypeButtons || showInlineClearFilters;

  if (overlayOnly) return <TooltipProvider>{dialogs}</TooltipProvider>;

  // Home's "Get resources" button: after the search box, or — once the type buttons have
  // collapsed into a dropdown — right after that dropdown.
  const getResourcesButton = isDownloadMoreVariant && showDownloadButton && (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button onClick={openDownloadModal} disabled={dblAvailableCount === 0}>
          <Plus />
          {STRINGS.downloadPrefix} {STRINGS.downloadTypeResourcesPlural}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {dblAvailableCount === 0 ? STRINGS.downloadMoreZero : STRINGS.downloadMoreTooltip}
      </TooltipContent>
    </Tooltip>
  );

  // "Select & filter" presets select and narrow to a subset, for acting on several rows at once.
  // Simple selects one row at a time, and its Sync button and dot already mark what needs
  // attention; a New Tab is for opening one thing. Neither has them.
  const showPresets = isButtonsChrome && !isSimpleMode && !isOpenFocused && !isLoading;
  const presetButtons = showPresets && (
    <div className="tw:ms-auto tw:flex tw:flex-wrap tw:items-center tw:justify-end tw:gap-1">
      {isPresetLabelShown && (
        <Label className="tw:me-2 tw:text-xs tw:text-muted-foreground tw:uppercase">
          {STRINGS.presetLabel}
        </Label>
      )}
      {(() => {
        // "Select & filter" presets: each button both selects the matching subset AND
        // narrows the visible list to that same subset. Counts are *global* — computed
        // from the whole catalog, not the current filter — so the user can see the true
        // category size before clicking. `data-state=on` marks the active preset so its
        // pressed styling reads at a glance. Clicking an already-active preset toggles it
        // off (same behavior as None for that filter).
        const renderPreset = (label: string, tooltip: string, presetId: PresetFilterId) => {
          // Hidden items never count toward or join a preset.
          const matches = visibleItems.filter(presetMatchers[presetId]);
          const isActive = presetStatusFilter === presetId;
          return (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-pressed={isActive}
                  data-state={isActive ? 'on' : 'off'}
                  className="tw:h-6 tw:data-[state=on]:bg-muted tw:data-[state=on]:text-foreground"
                  onClick={() => {
                    // Simple mode is single-select, so its presets only filter.
                    if (isActive) {
                      setPresetStatusFilter(undefined);
                      if (!isSimpleMode) setSelectedIds(new Set());
                      return;
                    }
                    setPresetStatusFilter(presetId);
                    if (!isSimpleMode) setSelectedIds(new Set(matches.map((item) => item.id)));
                  }}
                >
                  {label}
                  <span className="tw:ms-1 tw:text-muted-foreground">{matches.length}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">{tooltip}</TooltipContent>
            </Tooltip>
          );
        };
        return (
          <>
            {renderPreset(STRINGS.presetEdited, STRINGS.presetEditedTooltip, 'installedNeedsSync')}
            {renderPreset(
              STRINGS.presetUpdated,
              STRINGS.presetUpdatedTooltip,
              'installedNeedsUpdate',
            )}
            {renderPreset(STRINGS.presetNew, STRINGS.presetNewTooltip, 'sharedNotInstalled')}
            {/* "On this computer" is redundant in the downloadMore variant — the inline
                  table already only shows on-computer + new-on-server rows, so a preset that
                  further narrows to "on this computer" duplicates most of the default view.
                  Hidden here; still shown in the plain buttons variant where the outer list
                  also contains DBL rows to filter away. */}
            {!isDownloadMoreVariant &&
              renderPreset(STRINGS.presetOnComputer, STRINGS.presetOnComputerTooltip, 'onComputer')}
          </>
        );
      })()}
    </div>
  );

  return (
    <TooltipProvider>
      {/* Row-action UI tabs — only in the `downloadMoreTabs` variant. Rendered outside the
          Card and (crucially) outside the modal Dialog so switching sub-variants stays available
          while the modal is open — the modal backdrop must NOT paint over these. Fixed position
          with a z-index above Z_INDEX_MODAL_BACKDROP + Z_INDEX_MODAL so it wins over both. */}
      {isDownloadMoreTabsVariant && (
        <div
          className="tw:fixed tw:start-1/2 tw:top-2 tw:-translate-x-1/2 tw:rounded-lg tw:bg-background/95 tw:p-1 tw:shadow-md tw:ring-1 tw:ring-foreground/10 tw:rtl:translate-x-1/2"
          style={{ zIndex: 600 }}
        >
          <Tabs
            value={modalRowUi}
            onValueChange={(next) => {
              if (isModalRowUi(next)) setModalRowUi(next);
            }}
          >
            <TabsList>
              <TabsTrigger value="openPrimary">{STRINGS.modalRowUiOpenPrimary}</TabsTrigger>
              <TabsTrigger value="openInline">{STRINGS.modalRowUiOpenInline}</TabsTrigger>
              <TabsTrigger value="actionInline">{STRINGS.modalRowUiActionInline}</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      )}
      <Card
        ref={cardRef}
        className={cn('tw:flex tw:h-screen tw:flex-col tw:rounded-none tw:border-0', cardClassName)}
      >
        {/* Hosted in a dialog (`onClose`): the end padding keeps the search bar and filters clear of
            the dialog's own close X, which sits absolutely at the top end corner. */}
        {/* `pt-2` adds to the card's own top padding, balancing the space below the header; `ps-6`
            sets the header in from the table's edge. */}
        <CardHeader className={cn('tw:shrink-0 tw:gap-3 tw:ps-6 tw:pt-2', { 'tw:pe-12': onClose })}>
          {/* The header packs into as few rows as fit: title, search, and Get resources first.
              Wide, the type pills get the next row with the presets at its end; once the pills
              have collapsed into one dropdown, the dropdown, Get resources and the presets follow
              the search box in the same row and wrap below it only when they do not fit. */}
          <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-x-4 tw:gap-y-2">
            {!isNarrowest && headerContent}
            {/* The search box and the production Home's single-choice scope dropdown stay
                together, the dropdown always right after the box; the type filters refine within
                its scope. */}
            <div className="tw:flex tw:min-w-0 tw:flex-1 tw:basis-72 tw:items-center tw:gap-2">
              <div className="tw:min-w-0 tw:flex-1">
                <SearchBar
                  value={textFilter}
                  onSearch={setTextFilter}
                  placeholder={STRINGS.searchPlaceholder}
                />
              </div>
              {showFilters && (
                <ProjectResourceFilter
                  value={projectResourceFilter}
                  onChange={handleProjectResourceFilterChange}
                  options={PROJECT_RESOURCE_FILTER_OPTIONS}
                  localizedAllText={STRINGS.filterAll}
                  localizedFilterByValueText={STRINGS.filterByValue}
                />
              )}
            </div>
            {isCompact ? (
              // One group, so the dropdown and Get resources wrap together.
              <div className="tw:flex tw:items-center tw:gap-2">
                {showTypeButtons && (
                  <MultiSelectComboBox
                    entries={typeOptions.map((option) => ({
                      value: option.value,
                      label: typeLabelPlural(option.value),
                    }))}
                    selected={selectedTypes}
                    onChange={setSelectedTypes}
                    placeholder={STRINGS.type}
                    customSelectedText={
                      selectedTypes.length > 0
                        ? `${STRINGS.type} · ${selectedTypes.length}`
                        : undefined
                    }
                  />
                )}
                {showInlineClearFilters && (
                  <Button size="sm" className="tw:h-6 tw:text-xs" onClick={clearFilters}>
                    {STRINGS.clearAll}
                  </Button>
                )}
                {getResourcesButton}
              </div>
            ) : (
              getResourcesButton
            )}
            {isCompact && presetButtons}
          </div>
          {!isCompact && (showTypeButtonRow || presetButtons) && (
            <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
              {/* Type-toggle buttons (outline, aria-pressed); only types inside the scope
                  dropdown's scope get a button. */}
              {showTypeButtons &&
                typeOptions.map((option) => {
                  const isSelected = selectedTypes.includes(option.value);
                  return (
                    <Button
                      key={option.value}
                      variant="outline"
                      size={isNarrow ? 'sm' : 'default'}
                      aria-pressed={isSelected}
                      data-state={isSelected ? 'on' : 'off'}
                      className="tw:rounded-full tw:data-[state=on]:bg-primary/30 tw:data-[state=on]:text-foreground"
                      onClick={() => {
                        setSelectedTypes(
                          isSelected
                            ? selectedTypes.filter((t) => t !== option.value)
                            : [...selectedTypes, option.value],
                        );
                      }}
                    >
                      {typeLabelPlural(option.value)}
                    </Button>
                  );
                })}
              {/* downloadMore variants: Clear filters lives inline with the type-toggle buttons —
                they have no language row for it to trail. Other variants keep Clear on the
                trailing row next to the language filter and "Your languages" toggle. */}
              {showInlineClearFilters && (
                <Button size="sm" className="tw:h-6 tw:text-xs" onClick={clearFilters}>
                  {STRINGS.clearAll}
                </Button>
              )}
              {presetButtons}
            </div>
          )}
          {/* downloadMore variants: the language filter and "Your languages" are exposed only
              inside the modal; the outer view has no DBL rows to filter by language, so a language
              set picked to narrow the DBL catalog would restrict projects/S-R rows — the wrong
              scope. */}
          {!isDownloadMoreVariant && (
            <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
              {isButtonsChrome ? (
                /* Buttons variant: the language selector is a plain combobox whose trigger shows
                   only a count (no badges). A Tooltip on the whole trigger enumerates the selected
                   language names on hover — and pops open programmatically when the user toggles
                   "Your languages" on, so they immediately see which languages were seeded.
                   Any hover/focus change hands control back over via onOpenChange. */
                <Tooltip
                  open={isLanguageTooltipOpen}
                  onOpenChange={(open) => setIsLanguageTooltipOpen(open ? true : undefined)}
                >
                  <TooltipTrigger asChild>
                    <div>
                      <MultiSelectComboBox
                        entries={languageOptions.map((option) => ({
                          value: option.value,
                          label: option.label,
                          starred: option.starred,
                        }))}
                        selected={selectedLanguages}
                        onChange={handleLanguagesChange}
                        placeholder={STRINGS.filterLanguage}
                        icon={<Languages />}
                        sortSelected
                        customSelectedText={
                          selectedLanguages.length > 0
                            ? `${STRINGS.filterLanguage} · ${selectedLanguages.length}`
                            : undefined
                        }
                      />
                    </div>
                  </TooltipTrigger>
                  {selectedLanguages.length > 0 && (
                    <TooltipContent side="bottom">
                      <div className="tw:flex tw:flex-col tw:gap-0.5">
                        <div className="tw:text-xs tw:opacity-70">
                          {selectedLanguages.length}{' '}
                          {selectedLanguages.length === 1
                            ? STRINGS.languageSelectedSingular
                            : STRINGS.languageSelectedPlural}
                        </div>
                        {selectedLanguages.map((lang) => (
                          <div key={lang}>{lang}</div>
                        ))}
                      </div>
                    </TooltipContent>
                  )}
                </Tooltip>
              ) : (
                /* Default variant: badge-style language Filter. Scoped muted color only on the
                   badgesPlaceholder (a shadcn Label with data-slot="label"). The trigger button
                   inside uses a native <button>, not a Label, so it keeps the normal foreground
                   color. Portal-rendered popover contents aren't DOM descendants of this wrapper,
                   so they're unaffected. */
                <div className="tw:[&_[data-slot=label]]:text-muted-foreground">
                  <Filter
                    entries={languageOptions}
                    selected={selectedLanguages}
                    onChange={handleLanguagesChange}
                    placeholder={STRINGS.filterLanguage}
                    icon={<Languages />}
                    sortSelected
                    badgesPlaceholder={STRINGS.anyLanguage}
                  />
                </div>
              )}
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="tw:flex tw:items-center tw:gap-2">
                    <Switch
                      id="only-my-langs"
                      checked={onlyMyLanguages}
                      onCheckedChange={handleOnlyMyLanguagesToggle}
                    />
                    <Label htmlFor="only-my-langs">{STRINGS.onlyMyLanguages}</Label>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="bottom">{STRINGS.onlyMyLanguagesTooltip}</TooltipContent>
              </Tooltip>
              {activeFilterCount > 0 && (
                <Button size="sm" className="tw:h-6 tw:text-xs" onClick={clearFilters}>
                  {STRINGS.clearAll}
                </Button>
              )}
            </div>
          )}
        </CardHeader>

        {isLoading ? (
          <CardContent className="tw:flex tw:flex-grow tw:items-center tw:justify-center">
            <Spinner />
          </CardContent>
        ) : (
          <CardContent
            className="tw:flex-grow tw:overflow-auto tw:px-0"
            onScroll={handleContentScroll}
          >
            {displayedItems.length === 0 && hiddenDisplayedItems.length === 0 ? (
              <div className="tw:flex tw:h-full tw:flex-col tw:items-center tw:justify-center tw:gap-3 tw:p-8 tw:text-center">
                <Label className="tw:text-muted-foreground">
                  {items.length === 0 ? STRINGS.browseDblCta : STRINGS.noResults}
                </Label>
                {/* Ghost beside the Get resources button below; outline when it is the only way
                    out. */}
                {activeFilterCount > 0 && (
                  <Button
                    variant={isDownloadMoreVariant && !isProjectsScope ? 'ghost' : 'outline'}
                    onClick={clearFilters}
                  >
                    {STRINGS.clearFiltersToShowAll}
                  </Button>
                )}
                {/* Even with no on-computer/S-R rows to show, the downloadMore variant surfaces the
                    DBL "Download more" button so the user still has a way to browse resources —
                    the modal is the *only* entry to DBL in this variant. */}
                {isDownloadMoreVariant && !isProjectsScope && (
                  <Button
                    variant="outline"
                    onClick={openDownloadModal}
                    disabled={dblAvailableCount === 0}
                  >
                    <Plus />
                    {STRINGS.downloadPrefix} {STRINGS.downloadTypeResourcesPlural}
                    {dblAvailableCount !== undefined && !isNarrowest && (
                      <span className="tw:ms-2 tw:text-muted-foreground">
                        {dblAvailableCount} {STRINGS.downloadAvailableSuffix}
                      </span>
                    )}
                  </Button>
                )}
              </div>
            ) : (
              <Table stickyHeader>
                <TableHeader stickyHeader>
                  <TableRow>
                    {/* downloadMore variant: 3-state header checkbox (empty / indeterminate /
                        all-checked) that toggles the whole visible selection. Other variants
                        keep the plain X clear-selection button that only appears when something
                        is selected. Simple mode is single-select and has no checkbox column. */}
                    {!isSingleSelect && (
                      <TableHead className="tw:w-8 tw:ps-3 tw:pe-0">
                        {(() => {
                          // downloadMore variant: 3-state header checkbox (empty / indeterminate /
                          // all-checked) toggling the whole visible selection.
                          if (isDownloadMoreVariant) {
                            const allSelected =
                              displayedItems.length > 0 &&
                              displayedItems.every((item) => selectedIds.has(item.id));
                            const someSelected = selectedIds.size > 0 && !allSelected;
                            const anySelected = allSelected || someSelected;
                            const tooltipLabel = anySelected
                              ? STRINGS.headerClearAll
                              : STRINGS.headerSelectAll;
                            const handleToggle = () => {
                              if (anySelected) setSelectedIds(new Set());
                              else setSelectedIds(new Set(displayedItems.map((item) => item.id)));
                            };
                            return (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  {/* Wrapping div so the tooltip has a stable anchor while the
                                    Checkbox flips between checked states. The absolute Minus
                                    overlays the checkbox to signal indeterminate — shadcn's
                                    indicator only renders IconCheck, so a data-state=
                                    indeterminate render would look identical to unchecked. */}
                                  <div className="tw:relative tw:inline-flex">
                                    <Checkbox
                                      checked={allSelected}
                                      onCheckedChange={handleToggle}
                                      aria-label={tooltipLabel}
                                    />
                                    {someSelected && (
                                      <Minus
                                        className="tw:pointer-events-none tw:absolute tw:inset-0 tw:m-auto tw:size-3"
                                        aria-hidden
                                      />
                                    )}
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent>{tooltipLabel}</TooltipContent>
                              </Tooltip>
                            );
                          }
                          // Other variants: a clear-only checkbox, as in Get resources — rows are
                          // selected one by one, never all at once. Nothing selected, the cell is
                          // empty; otherwise it shows checked or indeterminate, and a click clears.
                          if (selectedIds.size === 0) return undefined;
                          const isAllSelected =
                            displayedItems.length > 0 &&
                            displayedItems.every((item) => selectedIds.has(item.id));
                          return (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="tw:relative tw:inline-flex">
                                  <Checkbox
                                    checked={isAllSelected}
                                    onCheckedChange={() => setSelectedIds(new Set())}
                                    aria-label={STRINGS.headerClearAll}
                                  />
                                  {!isAllSelected && (
                                    <Minus
                                      className="tw:pointer-events-none tw:absolute tw:inset-0 tw:m-auto tw:size-3"
                                      aria-hidden
                                    />
                                  )}
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>{STRINGS.headerClearAll}</TooltipContent>
                            </Tooltip>
                          );
                        })()}
                      </TableHead>
                    )}
                    {buildHead('shortName', STRINGS.shortName, homeShortNameHeadClass)}
                    {/* Empty header for the inline-action column — only present in the
                        openInline / actionInline sub-variants of downloadMoreTabs. Keeps the
                        buttons vertically aligned across rows. */}
                    {hasInlineActionColumn && <TableHead className="tw:w-1" />}
                    {homeColumns.fullName && buildHead('fullName', STRINGS.fullName)}
                    {homeColumns.language && buildHead('language', STRINGS.language)}
                    {homeColumns.type && buildHead('type', STRINGS.type)}
                    {/* Unified variant: no Last used column; the list still opens sorted by last
                        use. */}
                    {!isUnifiedVariant &&
                      buildHead('lastUsed', STRINGS.lastUsed, 'tw:hidden tw:xl:!table-cell')}
                    {buildHead('action', STRINGS.action, actionColumnClass)}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(() => {
                    // While a batch button is hovered — or while a batch is currently running —
                    // collapse the list to only *selected* rows. Unselected rows are hidden.
                    // Matching selections (the ones the click ran or will run on) come first at
                    // full opacity; non-matching selections come below, styled as disabled
                    // (dimmed + non-interactive) so the user sees what stays untouched in the
                    // same selection. Hidden-by-filter selections are folded in too so the
                    // preview covers the entire selection regardless of the current filter.
                    // During pending, the match set is FROZEN to the dispatched batch's ids —
                    // even if a row's status changes mid-flight (e.g. install completes and it
                    // becomes `installedResource`), the row stays in the "matched" bucket so
                    // the user sees the same list until every item finishes.
                    // Hidden rows are never selectable, so they only ever appear in the Hidden
                    // group rendered after this list.
                    if (!hoveredBatchKind) return rowSections ? [] : displayedItems;
                    const matches = (item: UnifiedItem) =>
                      pendingBatch !== undefined
                        ? pendingBatch.ids.has(item.id)
                        : rowMatchesBatchKind(item, hoveredBatchKind);
                    const visibleIdsForHover = new Set(displayedItems.map((item) => item.id));
                    const allSelected = [
                      ...displayedItems.filter((item) => selectedIds.has(item.id)),
                      ...visibleItems.filter(
                        (item) => selectedIds.has(item.id) && !visibleIdsForHover.has(item.id),
                      ),
                    ];
                    return [
                      ...allSelected.filter(matches),
                      ...allSelected.filter((item) => !matches(item)),
                    ];
                  })().map(renderHomeRow)}
                  {/* `rowSections`: each section's plain heading, then its rows in the list's order. */}
                  {rowSections &&
                    hoveredBatchKind === undefined &&
                    (() => {
                      const keys = rowSections.headings.map(({ key }) => key);
                      const lastKey = keys[keys.length - 1];
                      const keyOf = (item: UnifiedItem) => {
                        const key = rowSections.sectionOf(item);
                        return keys.includes(key) ? key : lastKey;
                      };
                      const { leadingId } = rowSections;
                      // The leading row first, then projects and resources together by name, with
                      // projects only on the server last.
                      const isOnServerOnly = (item: UnifiedItem) =>
                        item.status === 'sharedNotInstalled';
                      const compareRows = (a: UnifiedItem, b: UnifiedItem) =>
                        Number(b.id === leadingId) - Number(a.id === leadingId) ||
                        Number(isOnServerOnly(a)) - Number(isOnServerOnly(b)) ||
                        a.shortName.localeCompare(b.shortName);
                      return rowSections.headings.map(({ key, heading }) => {
                        const rows = displayedItems
                          .filter((item) => keyOf(item) === key)
                          .sort(compareRows);
                        if (rows.length === 0) return undefined;
                        const isOpen = textFilter.trim() !== '' || !collapsedSectionKeys.has(key);
                        return (
                          <Fragment key={`section-${key}`}>
                            <TableRow className="tw:hover:bg-muted/30">
                              <TableCell colSpan={homeColumnCount} className="tw:bg-muted tw:p-0">
                                <button
                                  type="button"
                                  aria-expanded={isOpen}
                                  onClick={() =>
                                    setCollapsedSectionKeys((collapsed) => {
                                      const next = new Set(collapsed);
                                      if (!next.delete(key)) next.add(key);
                                      return next;
                                    })
                                  }
                                  className="tw:flex tw:w-full tw:items-center tw:gap-2 tw:py-2 tw:ps-3 tw:text-start tw:text-xs tw:font-medium tw:text-muted-foreground"
                                >
                                  {isOpen ? (
                                    <ChevronDown className="tw:size-4" />
                                  ) : (
                                    <ChevronRight className="tw:size-4 tw:rtl:rotate-180" />
                                  )}
                                  {heading}
                                </button>
                              </TableCell>
                            </TableRow>
                            {isOpen && rows.map(renderHomeRow)}
                          </Fragment>
                        );
                      });
                    })()}
                  {/* Hidden group: a collapsed heading row at the bottom of the list, in every
                      variant; clicking it expands the hidden rows below it. Left out of a batch
                      hover preview, which lists only the batch's scope. */}
                  {/* Not while listing only the selection, which has no hidden rows in it. */}
                  {hoveredBatchKind === undefined &&
                    !isShowingSelectedOnly &&
                    hiddenDisplayedItems.length > 0 && (
                      <TableRow className="tw:hover:bg-muted/30">
                        <TableCell colSpan={homeColumnCount} className="tw:p-0">
                          <button
                            type="button"
                            aria-expanded={isHiddenGroupOpen}
                            onClick={() => setIsHiddenGroupOpen((open) => !open)}
                            className="tw:flex tw:w-full tw:items-center tw:gap-2 tw:py-2 tw:ps-3 tw:text-start tw:text-xs tw:font-medium tw:text-muted-foreground"
                          >
                            {isHiddenGroupOpen ? (
                              <ChevronDown className="tw:size-4" />
                            ) : (
                              <ChevronRight className="tw:size-4 tw:rtl:rotate-180" />
                            )}
                            {STRINGS.hiddenGroup.replace(
                              '{count}',
                              String(hiddenDisplayedItems.length),
                            )}
                          </button>
                        </TableCell>
                      </TableRow>
                    )}
                  {hoveredBatchKind === undefined &&
                    !isShowingSelectedOnly &&
                    isHiddenGroupOpen &&
                    hiddenDisplayedItems.map(renderHomeRow)}
                </TableBody>
              </Table>
            )}
            {/* Loading-more affordance: only meaningful when DBL rows can appear in the inline
                list. The downloadMore variant hides DBL rows entirely, so paging in more DBL
                pages here would show nothing — the "Download more" button below is the
                replacement entry point for that catalog. */}
            {hasMore &&
              !isDownloadMoreVariant &&
              displayedItems.length > 0 &&
              !presetStatusFilter &&
              hoveredBatchKind === undefined && (
                <div className="tw:flex tw:items-center tw:justify-center tw:gap-2 tw:py-4 tw:text-muted-foreground">
                  <Spinner className="tw:h-4" />
                  <Label className="tw:text-xs tw:text-muted-foreground">
                    {STRINGS.loadingMore}
                  </Label>
                </div>
              )}
            {/* "Download more" pinned below the populated table in the downloadMore variant. The
                trailing count is `dblMatchingCount` — the number of DBL rows matching the current
                outer search/type/language filter, computed globally over `items` so the user sees
                the true remaining-on-DBL size before opening the modal. Suppressed while a batch
                button is hovered (the table is showing a batch-preview overlay and any UI outside
                the preview scope would just add noise). */}
            {isProjectsScope && displayedItems.length > 0 && hoveredBatchKind === undefined && (
              <div className="tw:flex tw:items-center tw:justify-center tw:gap-2 tw:py-4">
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  {/* Simple says what clearing adds below the projects: the installed resources. */}
                  {isSimpleMode
                    ? STRINGS.clearFiltersToShowInstalledResources.replace(
                        '{count}',
                        String(
                          visibleItems.filter(
                            (item) => item.type !== 'Project' && isLocallyInstalled(item.status),
                          ).length,
                        ),
                      )
                    : STRINGS.clearFiltersToShowAll}
                </Button>
              </div>
            )}
            {isDownloadMoreVariant &&
              !isProjectsScope &&
              displayedItems.length > 0 &&
              hoveredBatchKind === undefined && (
                <div className="tw:flex tw:items-center tw:justify-center tw:gap-2 tw:py-4">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={openDownloadModal}
                        disabled={dblAvailableCount === 0}
                      >
                        <Plus />
                        {STRINGS.downloadPrefix} {STRINGS.downloadTypeResourcesPlural}
                        {dblAvailableCount !== undefined && !isNarrowest && (
                          <span className="tw:ms-2 tw:text-muted-foreground">
                            {dblAvailableCount} {STRINGS.downloadAvailableSuffix}
                          </span>
                        )}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="top">
                      {dblAvailableCount === 0
                        ? STRINGS.downloadMoreZero
                        : STRINGS.downloadMoreTooltip}
                    </TooltipContent>
                  </Tooltip>
                </div>
              )}
          </CardContent>
        )}

        {(() => {
          // Count selections that are currently outside the filtered/sorted view. Batch buttons
          // in the footer act on the whole selection (visible or not), so surfacing this so the
          // user isn't surprised when a batch touches rows they can't see. Suppressed when:
          //   - a batch button is being hovered (table already shows the exact scope), OR
          //   - in Simple mode, which has no batch buttons.
          // An empty list still shows it: the selection is out of view there too.
          if (isSingleSelect) return undefined;
          if (hoveredBatchKind !== undefined) return undefined;
          const visibleIds = new Set(displayedItems.map((item) => item.id));
          const hiddenSelectedCount = Array.from(selectedIds).filter(
            (id) => !visibleIds.has(id),
          ).length;
          if (hiddenSelectedCount === 0) return undefined;
          return (
            /* -mb-4 cancels the Card's default `gap-4` between its direct children so the banner
               sits flush with the footer, reading as one composite bar. The X button next to it
               clears every filter so the hidden selections become visible — the fastest way out
               of the "why are my batch actions touching rows I can't see?" surprise. */
            <div className="tw:-mb-4 tw:flex tw:shrink-0 tw:items-center tw:justify-center tw:gap-2 tw:border-t tw:bg-muted tw:px-3 tw:py-2 tw:text-xs tw:text-muted-foreground">
              <span>
                {hiddenSelectedCount}{' '}
                {hiddenSelectedCount === 1
                  ? STRINGS.hiddenSelectedSingular
                  : STRINGS.hiddenSelectedPlural}
              </span>
              <Button variant="ghost" size="sm" className="tw:h-6" onClick={clearFilters}>
                <X className="tw:h-3.5 tw:w-3.5" />
                {STRINGS.clearAll}
              </Button>
            </div>
          );
        })()}

        {(() => {
          // Extract the three footer chunks so the wide (single-row, 3-col) and narrow (two-row:
          // batch on top, selection + count below) layouts can share the exact same content.
          // downloadMore variant: the tri-state header checkbox already covers clearing the
          // selection, so the footer just names the count. Other variants keep the trailing X
          // as a redundant fast-path.
          // Simple mode has neither: each row carries its own actions.
          const selectionContent = !isSingleSelect && selectedIds.size > 0 && (
            <div className="tw:flex tw:items-center tw:gap-2">
              <Label className="tw:text-xs">
                {selectedIds.size} {STRINGS.selectionSuffix}
              </Label>
              {isUnifiedVariant && (
                <ShowSelectedOnlyToggle
                  isPressed={isShowingSelectedOnly}
                  onPressedChange={setIsShowingSelectedOnly}
                />
              )}
              {!isDownloadMoreVariant && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="tw:h-7 tw:w-7 tw:bg-muted"
                      onClick={() => setSelectedIds(new Set())}
                      aria-label={STRINGS.clearSelectionAria}
                    >
                      <X className="tw:h-4 tw:w-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{STRINGS.clearSelection}</TooltipContent>
                </Tooltip>
              )}
            </div>
          );
          // Batch actions for the current selection. One button per needed kind (Get, Sync,
          // Update, Install) — any subset can appear depending on what's in the selection. The
          // Open button, when applicable, is rendered last so it sits at the right. Hidden when
          // the list is empty ("no filter matches") since there's nothing to act on.
          const batchContent = !isSingleSelect && (
            <div className="tw:flex tw:items-center tw:justify-center tw:gap-2">
              {/* Open sits leftmost — it acts on the user's existing library and reads as the
                  "safe" action; the state-changing batches (Get/Sync/Update/Install) come to
                  its right. */}
              {displayedItems.length > 0 &&
                canOpenSome &&
                // The unified design has no Open batch: each row opens on its own.
                !isUnifiedVariant &&
                (() => {
                  const affectedOpenCount = visibleItems.filter(
                    (item) => selectedIds.has(item.id) && isLocallyInstalled(item.status),
                  ).length;
                  const isRunning = pendingBatch?.kind === 'open';
                  return (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="tw:bg-muted"
                      disabled={pendingBatch !== undefined}
                      onMouseEnter={() => enterHover('open')}
                      onMouseLeave={leaveHover}
                      onClick={runOpenBatch}
                    >
                      {isRunning ? <Spinner className="tw:h-4" /> : STRINGS.open}
                      <span className="tw:ms-1">{affectedOpenCount}</span>
                    </Button>
                  );
                })()}
              {displayedItems.length > 0 &&
                neededKinds.map((kind) => {
                  const affectedCount = visibleItems.filter(
                    (item) => selectedIds.has(item.id) && primaryActionFor(item.status) === kind,
                  ).length;
                  const isRunning = pendingBatch?.kind === kind;
                  return (
                    // Only mouse events drive the hover preview — onFocus/onBlur were also
                    // wired here but caused a flicker: after the collapse animation the button
                    // could briefly gain/lose focus (or the pointer cross the transition
                    // pseudo-element), toggling the state on/off in a loop.
                    <Button
                      key={kind}
                      size="sm"
                      disabled={pendingBatch !== undefined}
                      onMouseEnter={() => enterHover(kind)}
                      onMouseLeave={leaveHover}
                      onClick={() =>
                        runBatchAction(kind, (item) => primaryActionFor(item.status) === kind)
                      }
                    >
                      {isRunning ? <Spinner className="tw:h-4" /> : actionLabel(kind)}
                      <span className="tw:ms-1">{affectedCount}</span>
                    </Button>
                  );
                })}
            </div>
          );
          // The summary, in Simple and Power alike: how many items of the current scope are on this
          // computer, and how many of those the user hid, whatever the other filters show. Simple
          // centers it; Power puts it at the end, past the batch actions.
          const isInFilterScope = (item: UnifiedItem) =>
            isShownByProjectResourceFilter(projectResourceFilter, item.type !== 'Project');
          const onComputerInScopeCount = visibleItems.filter(
            (item) => isLocallyInstalled(item.status) && isInFilterScope(item),
          ).length;
          const hiddenInScopeCount = items.filter(
            (item) => item.isHidden && isInFilterScope(item),
          ).length;
          const summary = (
            <Label className="tw:text-xs tw:text-muted-foreground">
              {footerSummary(onComputerInScopeCount, STRINGS.onComputerSuffix, hiddenInScopeCount)}
            </Label>
          );
          const closeButton = onClose && (
            <Button variant="outline" size="sm" onClick={onClose}>
              {STRINGS.close}
            </Button>
          );
          if (isSingleSelect) {
            return (
              // The middle column takes the summary's full width, so it stays on one line; the
              // side columns share what is left, keeping it centered while there is room.
              <CardFooter className="tw:grid tw:shrink-0 tw:grid-cols-[1fr_auto_1fr] tw:items-center tw:gap-2 tw:border-t tw:p-3">
                <div />
                <div className="tw:justify-self-center tw:whitespace-nowrap">{summary}</div>
                <div className="tw:justify-self-end">{closeButton}</div>
              </CardFooter>
            );
          }
          // Hosted in a dialog: Close sits after the count, at the footer's end.
          const countAndCloseContent = (
            <div className="tw:flex tw:items-center tw:gap-3">
              {summary}
              {closeButton}
            </div>
          );
          if (isNarrow) {
            return (
              <CardFooter className="tw:flex tw:shrink-0 tw:flex-col tw:gap-2 tw:border-t tw:p-3">
                {batchContent}
                <div className="tw:flex tw:w-full tw:items-center tw:justify-between tw:gap-2">
                  <div>{selectionContent}</div>
                  {countAndCloseContent}
                </div>
              </CardFooter>
            );
          }
          return (
            <CardFooter className="tw:grid tw:shrink-0 tw:grid-cols-3 tw:items-center tw:gap-2 tw:border-t tw:p-3">
              <div>{selectionContent}</div>
              {batchContent}
              <div className="tw:justify-self-end">{countAndCloseContent}</div>
            </CardFooter>
          );
        })()}

        {dialogs}
      </Card>
    </TooltipProvider>
  );
}
