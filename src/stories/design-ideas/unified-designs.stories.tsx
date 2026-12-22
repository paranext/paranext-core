/*
 * Design-ideas story: every design idea in one working window — the unified project and resource
 * selection below, the team layout ("Save and sync", `team-layout.stories.tsx`), the title bar's
 * reference controls (`bcv-control.stories.tsx`), the per-mode user menu icon (PT-5001), and in time
 * the sync improvements (`sync-improvements.stories.tsx`) and the first-use experience
 * (`first-use-experience.stories.tsx`), both placeholders for now.
 *
 * Selection: the current Simple-mode window with every way of finding a project or resource routed
 * through ONE data model. The pickers are the only place a project or resource is
 * chosen for a panel: the title bar's project picker and the resource pickers in the model text and
 * Bible texts panels are `UnifiedProjectPicker`. "More projects…" opens the unified Home (in a
 * floating window, as `platformGetResources.openHome` does on main); "More resources…" and the
 * Bible texts panel's "Get resources…" open Home's download overlay. Everything reads and mutates
 * the same `useUnifiedCatalog` state, so installing, hiding or unhiding an item anywhere shows up
 * everywhere.
 *
 * Team layout: the editor toolbar's Edit team layout, and Home's menu on a project the user
 * administers (read-only ones included), open the Team layout dialog (`TeamLayoutController`). "Save and sync" saves and runs
 * a Send/Receive; Save alone leaves the layout not sent, marked by the
 * toolbar button's dot, the dialog's notice and Home's Sync reason until a Sync succeeds.
 *
 * The window chrome is `CurrentAppShell` (`src/stories/platform/current-app-shell.tsx`) — the real
 * title bar components and dock — with main's Simple layout; only the panels that carry an entry
 * point are replaced here.
 */

import type { Meta, StoryObj } from '@storybook/react-webpack5';
import {
  Button,
  CardTitle,
  Checkbox,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  Sonner,
  sonner,
  Spinner,
  Z_INDEX_ABOVE_DOCK,
} from 'platform-bible-react';
import {
  publishRegistrationValidity,
  getRegistrationValidity,
  subscribeToRegistrationValidity,
} from '@renderer/services/registration-validity-store';
import {
  BookOpen,
  BookOpenCheck,
  HomeIcon,
  Library,
  type LucideIcon,
  PanelsTopLeft,
  Plus,
  Search,
  Sun,
} from 'lucide-react';
import type { SerializedVerseRef } from '@sillsdev/scripture';
import DockLayout, {
  DockContextType,
  type BoxBase,
  type DockContext,
  type LayoutBase,
  type PanelBase,
  type PanelData,
  type TabGroup,
} from 'rc-dock';
import { getGroups } from '@renderer/components/docking/platform-dock-layout-positioning.util';
import { TAB_GROUP } from '@renderer/components/docking/dock-tab-group.util';
import { TabBarDropZone } from '@renderer/components/docking/tab-bar-drop-zone.component';
import { renderToStaticMarkup } from 'react-dom/server';
import { formatProjectName } from 'platform-bible-utils';
import type { ScriptureBounds } from 'platform-bible-utils/experimental';
import {
  createContext,
  ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { FIND_WEBVIEW_TYPE, SCRIPTURE_EDITOR_WEBVIEW_TYPE } from '@shared/models/web-view.model';
import {
  SIMPLE_PANEL_ID_MODEL_TEXT,
  SIMPLE_PANEL_ID_PROJECT,
  SIMPLE_PANEL_ID_RESOURCES,
} from '@renderer/components/docking/simple-layout.data';
import type {
  GroupsInMultiColumnMenu,
  LocalizeKey,
  Localized,
  MenuItemContainingCommand,
  MenuItemContainingSubmenu,
  ReferencedItem,
} from 'platform-bible-utils';
import {
  type BookChapterControlBookIds,
  type BookChapterControlComponent,
  CurrentAppShell,
  CurrentAppShellBox,
  CurrentAppShellLayout,
  CurrentAppShellPanel,
  CurrentAppShellTab,
  toRcDockTab,
} from '../platform/current-app-shell';
import type { WindowControlsOs } from '../platform/current-app-window-controls';
import type { HistoryFavorites } from '../platform/current-app-history-split-button';
import {
  BIBLE_TEXTS_WEB_VIEW_TYPE,
  buildCurrentPowerWorkingLayout,
  buildCurrentSimpleLayout,
  MockBibleTextsPanel,
  MockCommentsPanel,
  MockFindPanel,
  MockScriptureEditorPanel,
  MockTextCollectionPanel,
  type MockTextResource,
  TEXT_COLLECTION_WEB_VIEW_TYPE,
} from '../platform/current-app-mock-panels';
import {
  type HomeOpenTab,
  type HomeRowTool,
  type RowUseAction,
  HomeUnified,
  type HomeUnifiedProps,
  UnifiedItem,
  UnifiedItemAction,
  type UnifiedItemType,
} from './home-unified.component';
import { ParatextProjectLogo, paratextProjectLogoUrl } from './paratext-project-logo.component';
import type { ProjectSelectorProjectPair } from './project-selector-fork/project-selector.rows';
import { SimpleEditorToolbar } from './simple-editor-toolbar.component';
import {
  isBibleText,
  TeamLayoutController,
  type TeamLayoutDesignResult,
  type TeamLayoutUseAction,
} from './team-layout-design.component';
import { teamLayoutNotSentTooltip } from './use-team-layout-send.hook';
// Deep relative (not aliased), as the platform stories do, so tsc follows only the dependency-free
// channels, never the webpack-only mocks they drive.
import {
  resetCommandServiceMock,
  setCommandServiceMock,
} from '../../../.storybook/mocks/command-service-mock-channel';
import {
  DEFAULT_INTERNET_SETTINGS,
  type InternetSettingsMock,
  InternetSettingsMockContext,
} from '../../../.storybook/mocks/internet-settings-mock-channel';
import { UnifiedProjectPicker } from './unified-project-picker.component';
import { TitleBarProjectName } from './title-bar-project-name.component';
import { PickerListHomeView } from './picker-list-home.component';
import {
  PickerListContext,
  PICKER_LIST_TYPES,
  PickerListHome,
  pickerListOverlayAction,
  pickerListPickOverlayAction,
  pickerListPinnedRows,
  pickerListModalCheckbox,
  pickerListSelectedCount,
  pickerListHomeTitle,
  usePickerListProps,
  usePickerListState,
} from './picker-list-concept';
import {
  RecentTextsContext,
  useRecentTextsProps,
  useRecentTextsState,
} from './recent-texts-concept';
import {
  RECENT_PER_PROJECT_HOME_TYPES,
  RecentPerProjectContext,
  type RecentPerProjectPicker,
  recentIdsOf,
  useRecentPerProjectProps,
  useRecentPerProjectState,
} from './recent-per-project-concept';
import { UnifiedCatalog, useUnifiedCatalog } from './use-unified-catalog.hook';
import { FULL_CATALOG } from './unified-items.data';
import {
  chapterName,
  isGenesis1,
  noSampleText,
  type SampleChapter,
  sampleChapterVerses,
  useSampleChapter,
} from './sample-chapter-texts.data';
import {
  TourDesign,
  type TourDesignDialog,
  type TourDesignStep,
  type TourRect,
} from './tour-design.component';
import { Paratext9Logo } from './paratext-9-logo.component';
import {
  HighVisibilityUserMenuRow,
  useHighVisibility,
} from './high-visibility-user-menu.component';
import {
  type ModelTextNaming,
  ModelTextNamingContext,
  renameModelText,
  useModelTextName,
} from './model-text-naming';
import { getLocalizationMap, getLocalizedStrings } from '../../../.storybook/localization.utils';

const STRINGS = {
  home: 'Home',
  textCollection: 'Text collection',
  appName: 'Paratext',
  readOnlyEditorTabTitle: 'TPTS (Read-only)',
  resourceTabTitle: 'ESV (Read-only)',
  newTab: 'New Tab',
  editable: 'Editable',
  readOnly: 'Read-only',
  toolManageBooks: 'Manage books',
  toolProjectSettings: 'Project settings',
  toolFind: 'Find',
  toolComments: 'Comments',
  toolChecks: 'Checks',
  toolInventoryCharacters: 'Characters',
  toolInventoryRepeatedWords: 'Repeated words',
  toolInventoryMarkers: 'Markers',
  toolInventoryPunctuation: 'Punctuation',
  toolMarkersChecklist: 'Markers checklist',
  toolBiblicalTerms: 'Biblical Terms',
  toolTabTitle: '{tool}: {name}',
  toolTabBody: '{tool} for {name}',
  copyrightOf: 'Copyright © · {name}',
  useInLeftColumn: 'Use in left column',
  useAsSource: 'Use as source',
  useInTextCollection: 'Use in text collection',
  openBibleText: 'Open',
  openBibleTextFor: 'Show in the Bible texts panel for {project}',
  inLeftColumn: 'In left column',
  useAsCommentary: 'Use commentary',
  useAsCommentaryFor: 'Show in the Commentaries panel for {project}',
  addToTextCollectionOf: 'Add to the text collection for {project}',
  inTextCollection: 'In text collection',
  useAsModelTextFor: 'Use as base or model text for {project}',
  modelText: 'Base / model text',
  selectedInLeftColumn: 'Selected in your left column',
  pickBaseModelText: 'Pick base / model text',
  pickBibleText: 'Pick Bible text',
  getBaseModelText: 'Get base / model text',
  getBibleText: 'Get Bible text',
  getTexts: 'Get texts',
  getCommentary: 'Get a commentary',
  noBibleTextSelected: 'No Bible text selected.',
  noCommentarySelected: 'No commentary selected.',
  baseModelTextPlaceholder: 'Base / model text',
  bibleTextPlaceholder: 'Bible text',
  commentaryPlaceholder: 'Commentary',
  otherCommentaries: 'Other',
  noSampleCommentary: (chapter: string) => `No sample commentary for ${chapter}`,
  newTeamLayout: 'New team layout',
  openingProject: 'Opening {name}…',
  noProjectOpen: 'No project on this computer yet.',
  getProjectsFromHome: 'Get projects in Home',
  gettingInBackground: 'Getting {names} in the background',
  homeSectionTeam: 'Team texts: {project}',
  homeSectionRecent: 'You recently used with {project}',
  homeSectionOther: 'Other texts',
  showAllProjects: 'Show all projects',
  closeRecent: 'Close',
  baseModelTextLabel: 'Base / model text',
  downloadingText: 'Downloading {name}…',
  downloadingBibleTexts: 'Downloading Bible texts…',
  downloadingCommentaries: 'Downloading commentaries…',
  readyOne: '{names} is ready',
  readyMany: '{names} are ready',
  layoutArrivedHeading: 'A team layout has arrived for {project}',
  layoutArrivedYourText: 'Your text: {name}',
  layoutArrivedNewText: 'New text: {name}',
  layoutArrivedNone: 'none',
  apply: 'Apply now',
  postponeUntilNextSync: 'Postpone until next sync',
  localChoiceNote: 'Picked for you only. A team layout for this project would replace it.',
  customLayout: 'Custom layout',
  customLayoutHint: 'Project administrators can make a team layout',
  pickTexts: 'Pick texts',
  unselectUserTexts: 'Unselect user resources and projects',
  pickACommentary: 'Pick a commentary',
  textCollectionEmpty: 'No texts in the collection. Pick texts to show them side by side.',
  teamTextsLocked: 'Team texts cannot be removed',
  moreProjects: 'More projects…',
  selectProjectsAndResources: 'Select projects and resources',
  searchProjectsAndResources: 'Search projects and resources…',
  checks: 'Checks',
} as const;

type InterfaceMode = 'simple' | 'power';

/**
 * Power's multi-select project pickers (Comments, Find) add the other groupings behind the group-by
 * (vertical ellipsis) button, after the context grouping they open on.
 */
const POWER_PROJECT_PICKER_GROUPINGS = ['lastUsed', 'language', 'type'] as const;

const COMMENT_LIST_WEB_VIEW_TYPE = 'legacyCommentManager.commentListPanel';

/**
 * Power's editor tabs and their scroll groups (0 is A, 1 is B): HNF twice in A and once in B, and
 * TPTS in A. The pickers list each open project once per scroll group it is open in.
 */
const POWER_EDITOR_TABS = [
  { tabId: 'storybook-power-editor-hnf', projectId: 'p-hnf', shortName: 'HNF', scrollGroupId: 0 },
  {
    tabId: 'storybook-power-editor-hnf-same-group',
    projectId: 'p-hnf',
    shortName: 'HNF',
    scrollGroupId: 0,
  },
  {
    tabId: 'storybook-power-editor-hnf-group-b',
    projectId: 'p-hnf',
    shortName: 'HNF',
    scrollGroupId: 1,
  },
  {
    tabId: 'storybook-power-editor-tpts',
    projectId: 'p-tpts',
    shortName: 'TPTS',
    scrollGroupId: 0,
  },
] as const;
/** Power's resource tab, after TPTS: ESV, read-only, in scroll group A. */
const POWER_RESOURCE_TAB = {
  tabId: 'storybook-power-resource-esv',
  projectId: 'r-esv',
  shortName: 'ESV',
  scrollGroupId: 0,
} as const;
const POWER_OPEN_TABS = [...POWER_EDITOR_TABS, POWER_RESOURCE_TAB].map(
  ({ projectId, scrollGroupId }) => ({ projectId, scrollGroupId }),
);

/**
 * With more tabs than a panel's tab bar holds, rc-dock scrolls the panel's whole container sideways
 * to reveal a tab added at run time (a New Tab), cutting off the panel's content and pushing its
 * "+" out of reach. Letting the tab list shrink and clip inside its bar keeps the "+" in view and
 * the content in place; the list still scrolls its active tab into view.
 */
const POWER_DOCK_CSS =
  '.dock-top > .dock-bar { min-width: 0; } .dock-top .dock-nav { min-width: 0; flex: 1 1 auto; } .dock-top .dock-nav-wrap { min-width: 0; overflow: hidden; }';

/** The tabs a hovered picker row stands for: its project's, in its scroll group when it has one. */
function hoveredRowTabIds(row: HoveredOpenRow | undefined): string[] {
  if (!row) return [];
  return [...POWER_EDITOR_TABS, POWER_RESOURCE_TAB]
    .filter(
      (tab) =>
        tab.projectId === row.id &&
        (row.scrollGroupId === undefined || tab.scrollGroupId === row.scrollGroupId),
    )
    .map((tab) => tab.tabId);
}

/**
 * CSS for the tabs something hovered stands for (a picker row, or an entry in Home's open tabs
 * list): the tab's whole background pulses in the primary color, and its panel's border turns
 * primary for as long as it is hovered. Tabs are found by rc-dock's `rc-tabs-<n>-tab-<tab id>`
 * element ids.
 */
function hoveredTabsCss(tabIds: readonly string[]): string {
  if (tabIds.length === 0) return '';
  const has = (scope: string) => tabIds.map((id) => `${scope}:has([id$="-tab-${id}"])`).join(',');
  return `
@keyframes storybook-open-tab-pulse {
  0%, 100% { background-color: transparent; }
  50% { background-color: color-mix(in oklch, var(--primary) 35%, transparent); }
}
${tabIds.map((id) => `.dock-tab:has([id$="-tab-${id}"])`).join(',')} {
  animation: storybook-open-tab-pulse 1s ease-in-out infinite;
}
${has('.dock-panel')} {
  outline: 2px solid var(--primary);
  outline-offset: -2px;
}`;
}
const SCROLL_GROUP_LETTERS = ['A', 'B'] as const;

/**
 * How long the title bar's project picker shows before Home opens from the empty editor: a glimpse
 * that marks where projects come from next time, too short to start reading the list.
 */
const PICKER_BEFORE_HOME_MS = 300;

/** What a tab Home's "N Open" badge lists stands for: its project or resource, and its role. */
type TrackedTab = { itemId: string } & Omit<HomeOpenTab, 'id'>;

/** The project the layout's own tool tabs (Checks, Find, Comments) start on. */
const POWER_TOOL_TABS_PROJECT = 'HNF';
const POWER_COMMENTS_TAB_ID = 'storybook-power-comments';
/** The layout's own tool tabs, which Home's "N Open" badge lists under HNF, after its editors. */
const POWER_TOOL_TABS: readonly [string, TrackedTab][] = [
  ['storybook-power-bible-texts', { itemId: 'p-hnf', label: 'Checks', kind: 'tool' }],
  ['storybook-power-find', { itemId: 'p-hnf', label: 'Find', kind: 'tool' }],
  [POWER_COMMENTS_TAB_ID, { itemId: 'p-hnf', label: 'Comments', kind: 'tool' }],
];

/** The editor, resource and tool tabs Power's layout opens with, for Home's "N Open" badges. */
const INITIAL_TRACKED_TABS: ReadonlyMap<string, TrackedTab> = new Map([
  ...POWER_TOOL_TABS,
  ...[...POWER_EDITOR_TABS, POWER_RESOURCE_TAB].map((tab): [string, TrackedTab] => [
    tab.tabId,
    {
      itemId: tab.projectId,
      // The tab's own title, with its scroll group, so tabs of one project tell apart.
      label: `${tab.shortName} (${
        tab.tabId === 'storybook-power-editor-tpts' || tab === POWER_RESOURCE_TAB
          ? STRINGS.readOnly
          : STRINGS.editable
      }) · ${SCROLL_GROUP_LETTERS[tab.scrollGroupId]}`,
      kind: 'editor' as const,
    },
  ]),
]);

/** The tab name of each tool a Home row's menu opens in a tab. */
const TOOL_TAB_NAMES: Record<Exclude<HomeRowTool, 'copyright'>, string> = {
  manageBooks: STRINGS.toolManageBooks,
  projectSettings: STRINGS.toolProjectSettings,
  find: STRINGS.toolFind,
  comments: STRINGS.toolComments,
  basicChecks: STRINGS.toolChecks,
  inventoryCharacters: STRINGS.toolInventoryCharacters,
  inventoryRepeatedWords: STRINGS.toolInventoryRepeatedWords,
  inventoryMarkers: STRINGS.toolInventoryMarkers,
  inventoryPunctuation: STRINGS.toolInventoryPunctuation,
  markersChecklist: STRINGS.toolMarkersChecklist,
  biblicalTerms: STRINGS.toolBiblicalTerms,
};

/** Every tab id in a dock layout: docked, floating, in a window or maximized. */
function tabIdsInLayout(layout: LayoutBase): Set<string> {
  const ids = new Set<string>();
  const visit = (box: BoxBase | PanelBase) => {
    if ('tabs' in box) box.tabs.forEach((tab) => tab.id && ids.add(tab.id));
    if ('children' in box) box.children.forEach(visit);
  };
  [layout.dockbox, layout.floatbox, layout.windowbox, layout.maxbox].forEach(
    (box) => box && visit(box),
  );
  return ids;
}
/** The editor tabs `buildCurrentPowerWorkingLayout` does not have; added after its HNF tab. */
const ADDED_EDITOR_TAB_IDS: readonly string[] = [
  'storybook-power-editor-hnf-same-group',
  'storybook-power-editor-hnf-group-b',
];

/** TPTS's draft of Genesis 1, worded a little differently from HNF's. */
const TPTS_GENESIS_1 = [
  'In the beginning God made the heavens and the earth.',
  'The earth was empty and without form. Darkness covered the deep sea, and the Spirit of God moved above the waters.',
  'God said, “Let there be light!” And there was light.',
  'God saw that the light was good, and he divided the light from the darkness.',
  'He called the light “day” and the darkness “night”. There was evening and there was morning — the first day.',
  'God said, “Let there be a dome in the middle of the waters, to divide the waters.”',
];

const CHECK_RESULTS = [
  { check: 'Markers', reference: 'GEN 1:3', message: 'Unknown marker \\qx' },
  { check: 'Punctuation', reference: 'GEN 1:5', message: 'Closing quotation mark missing' },
  { check: 'Repeated words', reference: 'GEN 1:9', message: '“the the”' },
] as const;

const VERSE_TEXT_BY_LANGUAGE: Record<string, string> = {
  English: 'In the beginning God created the heavens and the earth.',
  Hebrew: 'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם וְאֵת הָאָרֶץ',
  'Greek (Ancient)': 'Ἐν ἀρχῇ ἐποίησεν ὁ θεὸς τὸν οὐρανὸν καὶ τὴν γῆν.',
  French: 'Au commencement, Dieu créa les cieux et la terre.',
  German: 'Am Anfang schuf Gott den Himmel und die Erde.',
  Swahili: 'Hapo mwanzo Mungu aliziumba mbingu na nchi.',
};

const verseTextFor = (item: UnifiedItem) =>
  VERSE_TEXT_BY_LANGUAGE[item.language] ?? `${item.language} — Genesis 1:1 (${item.shortName})`;

const isInstalled = (item: UnifiedItem) =>
  item.status === 'installedProject' ||
  item.status === 'installedResource' ||
  item.status === 'installedNeedsSync' ||
  item.status === 'installedNeedsUpdate';

/* ============================================================================
 * Shared state — the dock renders its tab contents once from the layout, so the panels read the
 * live selection and the openers through context instead of props.
 * ========================================================================== */

type SelectionState = {
  interfaceMode: InterfaceMode;
  catalog: UnifiedCatalog;
  /** What setup left downloading in the background and has not arrived yet. */
  downloadingIds: ReadonlySet<string>;
  currentProject: UnifiedItem | undefined;
  modelTextId: string | undefined;
  setModelTextId: (id: string) => void;
  bibleTextId: string | undefined;
  setBibleTextId: (id: string) => void;
  commentaryId: string | undefined;
  setCommentaryId: (id: string) => void;
  collectionIds: string[];
  setCollectionIds: (updater: (prev: string[]) => string[]) => void;
  /** Team commentaries the user took out of the text collection. */
  removedTeamCommentaryIds: string[];
  setRemovedTeamCommentaryIds: (ids: string[]) => void;
  openDownloadOverlay: () => void;
  /** Opens Home: a dialog in Simple, a floating tab in Power. Home starts with no search. */
  openHome: () => void;
  /**
   * The empty editor's way to projects: the title bar's project picker opens first, showing where
   * projects are picked, then Home follows.
   */
  openProjectPickerThenHome: () => void;
  /**
   * The Bible texts and Commentaries pickers' "More resources…": opens Get resources (Home's
   * download overlay) without a search, filtered to that panel's kind of resource, or `undefined`
   * to list downloadable resources inside the dropdown instead.
   */
  onMoreBibleTexts: ((query: string) => void) | undefined;
  onMoreCommentaries: ((query: string) => void) | undefined;
  /** The model text picker's "More resources…": Get resources with a "Use in left column" button. */
  onMoreModelTexts: ((query: string) => void) | undefined;
  /** The Text collection picker's "More resources…": Get resources with "Use in text collection". */
  onMoreCollectionTexts: ((query: string) => void) | undefined;
  /** Opens the Team layout dialog for the current project. */
  openTeamLayout: () => void;
  /** What a team layout that arrived for the current project would change, per panel. */
  layoutArrivals: LayoutArrivals;
  applyLayoutArrival: (panel: LayoutPanel) => void;
  postponeLayoutArrival: (panel: LayoutPanel) => void;
  /** The open tab a Power picker row is hovered for, if any: its tab pulses. */
  setHoveredOpenRow: (row: HoveredOpenRow | undefined) => void;
  /** Home's and Get resources' rows put their other actions behind a separate "…" button. */
  isRowMenuSeparate: boolean;
  /** Whether the user may edit a project's team layout; see `UnifiedDesignsApp`'s prop. */
  isTeamLayoutEditable: boolean;
  /** Power mode's Home, rendered inside the floating dock tab that `PowerHomePanel` fills. */
  powerHome: ReactNode;
};

/** What Get resources was opened for: the panel whose picker opened it. */
type OverlayPurpose = 'modelText' | 'textCollection' | 'bibleText' | 'commentary';

/** The kinds of resource Get resources is filtered to for a panel, as its picker lists. */
const OVERLAY_PURPOSE_TYPES: Record<OverlayPurpose, UnifiedItemType[]> = {
  modelText: ['ScriptureResource'],
  textCollection: ['ScriptureResource'],
  bibleText: ['ScriptureResource'],
  commentary: ['CommentaryResource'],
};

/** The panels whose text a team layout sets. */
type LayoutPanel = 'modelText' | 'bibleText' | 'commentary';

const LAYOUT_PANELS: readonly LayoutPanel[] = ['modelText', 'bibleText', 'commentary'];

const SELECTION_OF_PANEL = {
  modelText: 'modelTextId',
  bibleText: 'bibleTextId',
  commentary: 'commentaryId',
} as const satisfies Record<LayoutPanel, keyof PanelSelections>;

/** A team layout that changes what a panel shows, waiting for the user to apply it. */
type LayoutArrival = {
  fromId: string | undefined;
  toId: string;
  /** Postponed until the project's next sync, which shows it again. */
  isPostponed: boolean;
};
type LayoutArrivals = Partial<Record<LayoutPanel, LayoutArrival>>;

/**
 * What a team layout changes in a project's panels: only a panel whose text it changes. A list that
 * still holds the panel's text keeps it; otherwise the panel takes the list's first text.
 */
function layoutArrivalsFor(
  current: PanelSelections,
  layout: TeamLayoutDesignResult,
  isPostponed: boolean,
): LayoutArrivals {
  const keepOrFirst = (id: string | undefined, ids: string[]) =>
    ids.length === 0 || (id !== undefined && ids.includes(id)) ? id : ids[0];
  const next: Record<LayoutPanel, string | undefined> = {
    modelText: layout.modelTextId,
    // The model text is beside the editor already, so the Bible texts panel does not take it.
    bibleText: keepOrFirst(
      current.bibleTextId,
      layout.scriptureIds.filter((id) => id !== layout.modelTextId),
    ),
    commentary: keepOrFirst(current.commentaryId, layout.commentaryIds),
  };
  const arrivals: LayoutArrivals = {};
  LAYOUT_PANELS.forEach((panel) => {
    const toId = next[panel];
    const fromId = current[SELECTION_OF_PANEL[panel]];
    if (toId !== undefined && toId !== fromId) arrivals[panel] = { fromId, toId, isPostponed };
  });
  return arrivals;
}

/** What a project's panels show. */
type PanelSelections = {
  modelTextId: string | undefined;
  bibleTextId: string | undefined;
  commentaryId: string | undefined;
  collectionIds: string[];
  removedTeamCommentaryIds: string[];
};

/**
 * Recent projects without a team layout that start with nothing chosen, so their panels open on
 * their empty states — except a model text the user picked (see `USER_PICKED_MODEL_TEXTS`).
 */
const PROJECTS_STARTING_EMPTY: readonly string[] = ['p-hnf', 'p-tpts', 'p-fr-lsg-draft'];

/**
 * Model texts the user picked for a project without a team layout: a choice on this computer that
 * the user can change, and that a team layout would replace.
 */
const USER_PICKED_MODEL_TEXTS: Readonly<Record<string, string>> = { 'p-hnf': 'r-bsb' };

/**
 * What a project with a team layout starts on, as its layout sets it: the team's first Bible text
 * as the base or model text, the next one in the Bible texts panel, and the team's first
 * commentary, each only if the team has one. The Text collection lists every team text by itself,
 * so it starts with no texts of the user's own.
 */
function teamLayoutSelections(projectId: string): PanelSelections {
  const teamTexts = FULL_CATALOG.filter((item) => item.teamProjectIds?.includes(projectId));
  const bibleTexts = teamTexts.filter((item) => item.type === 'ScriptureResource');
  const [modelText, bibleText] = bibleTexts;
  return {
    modelTextId: modelText?.id,
    bibleTextId: bibleText?.id,
    commentaryId: teamTexts.find((item) => item.type === 'CommentaryResource')?.id,
    collectionIds: [],
    removedTeamCommentaryIds: [],
  };
}

/**
 * A project's panels with texts the user picked for themselves, none of them a team text: the
 * custom-layout marking shows on each picker.
 */
const USER_PICKED_SELECTIONS: PanelSelections = {
  modelTextId: 'r-bsb',
  bibleTextId: 'r-lsg',
  commentaryId: 'r-ot-comm',
  collectionIds: ['r-lsg'],
  removedTeamCommentaryIds: [],
};

/** A project's panels with nothing chosen: each shows its empty state. */
const NO_SELECTIONS: PanelSelections = {
  modelTextId: undefined,
  bibleTextId: undefined,
  commentaryId: undefined,
  collectionIds: [],
  removedTeamCommentaryIds: [],
};

function initialSelections(projectId: string): PanelSelections {
  if (FULL_CATALOG.find((item) => item.id === projectId)?.hasTeamLayout)
    return teamLayoutSelections(projectId);
  if (PROJECTS_STARTING_EMPTY.includes(projectId))
    return {
      modelTextId: USER_PICKED_MODEL_TEXTS[projectId],
      bibleTextId: undefined,
      commentaryId: undefined,
      collectionIds: [],
      removedTeamCommentaryIds: [],
    };
  return {
    modelTextId: 'r-esv',
    bibleTextId: 'r-web-audio',
    commentaryId: 'r-nt-comm',
    // The model text is beside the editor already, so the collection starts without it.
    collectionIds: ['r-web-audio', 'r-heb-lex'],
    removedTeamCommentaryIds: [],
  };
}

type HoveredOpenRow = { id: string; scrollGroupId: number | undefined };

const SelectionContext = createContext<SelectionState | undefined>(undefined);

function useSelection(): SelectionState {
  const state = useContext(SelectionContext);
  if (!state) throw new Error('useSelection must be used inside the unified selection story');
  return state;
}

/** A resource picker row at the top of a panel, where main's Simple panels have their chooser. */
function PanelPickerRow({ children }: { children: ReactNode }) {
  return (
    <div className="tw:flex tw:h-[42px] tw:shrink-0 tw:items-center tw:gap-2 tw:border-b tw:px-2">
      {children}
    </div>
  );
}

/** Each panel's tab icon, which also marks its own choice and its empty state. */
const PANEL_ICONS = {
  modelText: BookOpen,
  bibleText: BookOpen,
  textCollection: Library,
  commentary: BookOpenCheck,
} as const satisfies Record<string, LucideIcon>;
type PanelKind = keyof typeof PANEL_ICONS;

/**
 * Marks a choice as the user's own, for a project without a team layout: the panel's tab icon leads
 * its picker, with a tooltip saying a team layout is possible.
 */
const CUSTOM_LAYOUT_TOOLTIP = (
  <div className="tw:flex tw:flex-col tw:gap-0.5">
    <span className="tw:font-medium">{STRINGS.customLayout}</span>
    <span className="tw:opacity-80">{STRINGS.customLayoutHint}</span>
  </div>
);

/**
 * The panel's icon and the custom-layout tooltip for its picker, when the project has no team
 * layout and the user has picked something in it.
 */
function customLayoutIconProps(
  panel: PanelKind,
  project: UnifiedItem | undefined,
  hasPicked: boolean,
) {
  if (!project || project.hasTeamLayout || !hasPicked) return {};
  const Icon = PANEL_ICONS[panel];
  return {
    triggerLeadingIcon: <Icon size={16} aria-hidden />,
    triggerLeadingIconTooltip: CUSTOM_LAYOUT_TOOLTIP,
  };
}

/**
 * As the editor's toolbar: an administrator of a shared project without a team layout is offered
 * one, unless they said "Not now".
 */
function canStartTeamLayout(project: UnifiedItem | undefined): boolean {
  return (
    !!project?.isAdmin &&
    !project.isLocalOnly &&
    !project.hasTeamLayout &&
    !project.isTeamLayoutPostponed
  );
}

/**
 * A panel's picker. With nothing on this computer it could list, opening it goes straight to what
 * its "More resources…" does (Get resources) instead of an empty list, and the empty state's button
 * says Get rather than Pick.
 */
function usePanelPicker(
  items: readonly UnifiedItem[],
  currentProjectId: string | undefined,
  onMoreItems: ((query: string) => void) | undefined,
) {
  const [isOpen, setIsOpen] = useState(false);
  const hasChoices = items.some(
    (item) => isInstalled(item) && !item.isHidden && item.id !== currentProjectId,
  );
  const canOnlyGet = !hasChoices && onMoreItems !== undefined;
  const setOpen = useCallback(
    (open: boolean) => {
      if (open && canOnlyGet) {
        onMoreItems?.('');
        return;
      }
      setIsOpen(open);
    },
    [canOnlyGet, onMoreItems],
  );
  return { isOpen, setOpen, canOnlyGet };
}

/**
 * An empty panel offers an administrator who could make a team layout that first: the panel's
 * picker stays disabled until they choose to pick a text themselves from the empty state's menu.
 */
function usePickerLock(isEmpty: boolean) {
  const { currentProject, isTeamLayoutEditable } = useSelection();
  const [unlockedProjectId, setUnlockedProjectId] = useState<string>();
  const isLocked =
    isEmpty &&
    isTeamLayoutEditable &&
    canStartTeamLayout(currentProject) &&
    unlockedProjectId !== currentProject?.id;
  const unlock = useCallback(() => setUnlockedProjectId(currentProject?.id), [currentProject]);
  return { isLocked, unlock };
}

const NO_LAYOUT_ARRIVALS: LayoutArrivals = {};

/** The real panels' empty-state copy. */
const PANEL_STRING_KEYS = [
  '%webView_modelTextPanel_emptyState_baseOrModel_prompt%',
  '%webView_modelTextPanel_emptyState_baseOrModel_summary%',
] as const;
const PANEL_STRINGS = getLocalizedStrings([...PANEL_STRING_KEYS]);
const panelString = (key: (typeof PANEL_STRING_KEYS)[number]) => PANEL_STRINGS[key] ?? key;

/**
 * A panel with nothing chosen, as the real panels' empty state (`PanelReadinessView`) shows it,
 * under the panel's own picker row: its button opens that picker's dropdown rather than a dialog.
 */
/** A panel whose texts setup left downloading in the background: it fills once they arrive. */
function PanelDownloading({ label }: { label: string }) {
  return (
    // Bottom padding as tall as the picker row above centers it in the whole panel, as the empty
    // state is.
    <div
      role="status"
      className="tw:flex tw:min-h-0 tw:flex-1 tw:items-center tw:justify-center tw:gap-2 tw:pb-[42px] tw:text-sm tw:text-muted-foreground"
    >
      <Spinner className="tw:size-4" aria-hidden />
      {label}
    </div>
  );
}

function PanelEmptyState({
  panel,
  prompt,
  pickLabel,
  onPick,
}: {
  /** Which panel this is: the empty state shows its tab icon. */
  panel: PanelKind;
  prompt: string;
  pickLabel: string;
  onPick: () => void;
}) {
  const { currentProject, openTeamLayout, isTeamLayoutEditable } = useSelection();
  // Only where the window lets the user edit team layouts, as the editor toolbar's entry.
  const isTeamLayoutOffered = isTeamLayoutEditable && canStartTeamLayout(currentProject);
  // The panel's tab icon, or the team layout icon while a team layout is what is offered first.
  const MediaIcon: LucideIcon = isTeamLayoutOffered ? PanelsTopLeft : PANEL_ICONS[panel];
  return (
    // Bottom padding as tall as the picker row above centers the empty state in the whole panel,
    // not just in the space under the picker.
    <div className="tw:flex tw:min-h-0 tw:flex-1 tw:items-center tw:justify-center tw:overflow-auto tw:pb-[42px]">
      <Empty className="tw:border-0">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MediaIcon />
          </EmptyMedia>
          <EmptyDescription>{prompt}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          {isTeamLayoutOffered ? (
            // An administrator is offered the team layout first; picking a text for themselves
            // comes after it, with what that means.
            <>
              <Button onClick={openTeamLayout}>{STRINGS.newTeamLayout}</Button>
              <div className="tw:flex tw:flex-col tw:items-center tw:gap-1">
                <Button variant="outline" size="sm" onClick={onPick}>
                  {pickLabel}
                </Button>
                <EmptyDescription className="tw:text-xs">
                  {STRINGS.localChoiceNote}
                </EmptyDescription>
              </div>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={onPick}>
                {pickLabel}
              </Button>
              {/* A team layout sets these panels for everyone, so without one the choice is the
                  user's alone, on this computer. */}
              {currentProject && !currentProject.hasTeamLayout && (
                <EmptyDescription className="tw:text-xs">
                  {STRINGS.localChoiceNote}
                </EmptyDescription>
              )}
            </>
          )}
        </EmptyContent>
      </Empty>
    </div>
  );
}

/**
 * A panel whose text a newly arrived team layout changes: the panel is blurred and blocked by a
 * dialog of its own, naming the text it shows now and the layout's, until the user applies the
 * layout or postpones it to the next sync.
 */
export function LayoutArrivalGate({
  panel,
  children,
}: {
  panel: LayoutPanel;
  children: ReactNode;
}) {
  const { catalog, currentProject, layoutArrivals, applyLayoutArrival, postponeLayoutArrival } =
    useSelection();
  const headingId = useId();
  const arrival = layoutArrivals[panel];
  const isShown = arrival !== undefined && !arrival.isPostponed;
  const nameOf = (id: string | undefined) => {
    const item = id ? catalog.items.find((candidate) => candidate.id === id) : undefined;
    return item ? `${item.shortName} - ${item.fullName}` : STRINGS.layoutArrivedNone;
  };
  return (
    <div className="tw:relative tw:h-full">
      <div inert={isShown} className="tw:h-full">
        {children}
      </div>
      {isShown && (
        <div className="tw:absolute tw:inset-0 tw:z-10 tw:flex tw:items-center tw:justify-center tw:bg-background/60 tw:p-4 tw:backdrop-blur-sm">
          <div
            role="alertdialog"
            aria-labelledby={headingId}
            className="tw:flex tw:w-full tw:max-w-xs tw:flex-col tw:gap-3 tw:rounded-lg tw:border tw:bg-background tw:p-4 tw:shadow-lg"
          >
            <h3 id={headingId} className="tw:text-sm tw:font-medium">
              {STRINGS.layoutArrivedHeading.replace('{project}', currentProject?.shortName ?? '')}
            </h3>
            <div className="tw:flex tw:flex-col tw:gap-1 tw:text-xs tw:text-muted-foreground">
              <span>{STRINGS.layoutArrivedYourText.replace('{name}', nameOf(arrival.fromId))}</span>
              <span className="tw:text-foreground">
                {STRINGS.layoutArrivedNewText.replace('{name}', nameOf(arrival.toId))}
              </span>
            </div>
            <div className="tw:flex tw:flex-wrap tw:gap-2">
              <Button size="sm" onClick={() => applyLayoutArrival(panel)}>
                {STRINGS.apply}
              </Button>
              <Button size="sm" variant="outline" onClick={() => postponeLayoutArrival(panel)}>
                {STRINGS.postponeUntilNextSync}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** A text's verses in a chapter: its one sample verse in Genesis 1, its sample verses elsewhere. */
const chapterVersesFor = (item: UnifiedItem, where: SampleChapter) =>
  isGenesis1(where) ? [verseTextFor(item)] : sampleChapterVerses(item.shortName, where);

/** In place of a text's verses, where it has no sample text. */
function NoSampleTextNote({ where }: { where: SampleChapter }) {
  return (
    <p className="tw:px-6 tw:py-8 tw:text-center tw:text-sm tw:text-muted-foreground">
      {noSampleText(where)}
    </p>
  );
}

/** Verses from verse 1 on, or the note that there is no sample text. */
function SampleVerses({
  verses,
  where,
}: {
  verses: readonly string[] | undefined;
  where: SampleChapter;
}) {
  if (!verses) return <NoSampleTextNote where={where} />;
  return (
    <p dir="auto" className="tw:px-6 tw:py-4 tw:font-serif tw:text-lg tw:leading-loose">
      {verses.map((verse, index) => (
        <span key={verse}>
          <sup className="tw:text-xs">{index + 1}</sup> {verse}{' '}
        </span>
      ))}
    </p>
  );
}

/** A text in the title bar's chapter. */
function VerseText({ item }: { item: UnifiedItem }) {
  const where = useSampleChapter();
  return <SampleVerses verses={chapterVersesFor(item, where)} where={where} />;
}

/**
 * A resource open in a Power tab: the mock editor's Genesis 1, and elsewhere the resource's sample
 * text in the title bar's chapter.
 */
function PowerResourcePanel({ shortName, toolbar }: { shortName: string; toolbar: ReactNode }) {
  const where = useSampleChapter();
  return (
    <MockScriptureEditorPanel
      toolbar={toolbar}
      body={
        isGenesis1(where) ? undefined : (
          <div className="tw:flex-1 tw:overflow-auto">
            <SampleVerses verses={sampleChapterVerses(shortName, where)} where={where} />
          </div>
        )
      }
    />
  );
}

/**
 * Simple's column 1 (Power has no model text column): the model text, chosen with the unified
 * resource picker. Its "More resources…" lists the resources available for download inside the
 * dropdown, a batch at a time. A project with a team layout fixes its model text for every user, so
 * the column then shows the text's name as plain text instead of a picker — which is why the
 * picker, shown only for projects without one, has just "Resources" and "Projects" sections, no
 * "Team resources".
 */
/**
 * Lets a design story draw the Text collection's View Options button as a ⋮, like its other view
 * options menus.
 */
export const TextCollectionOptionsContext = createContext({ isViewOptionsEllipsis: false });

/**
 * Lets a design story that shows {@link ModelTextPanel} inside its own panel offer the picker even
 * for a project with a team layout, and add controls at the end of the panel's top row.
 */
export const ModelTextPanelOptionsContext = createContext<{
  isPickerAlwaysShown?: boolean;
  rowEnd?: ReactNode;
}>({});

/** Whether the project open in the window has a team layout. */
export function useHasTeamLayout(): boolean {
  return !!useSelection().currentProject?.hasTeamLayout;
}

/** The id of the project open in the window, if any. */
export function useCurrentProjectId(): string | undefined {
  return useSelection().currentProject?.id;
}

/** The short name of the project open in the window, if any. */
export function useCurrentProjectShortName(): string | undefined {
  return useSelection().currentProject?.shortName;
}

/**
 * The catalogue, the model text the window shows and its setter, for a design story's own control
 * that picks the model text.
 */
export function useModelTextChoice(): {
  items: readonly UnifiedItem[];
  modelTextId: string | undefined;
  setModelTextId: (id: string) => void;
} {
  const { catalog, modelTextId, setModelTextId } = useSelection();
  return { items: catalog.items, modelTextId, setModelTextId };
}

/** The short name of the model text the window shows, such as "ESV"; undefined while none is picked. */
export function useModelTextShortName(): string | undefined {
  const { catalog, modelTextId } = useSelection();
  return catalog.items.find((item) => item.id === modelTextId)?.shortName;
}

export function ModelTextPanel() {
  const options = useContext(ModelTextPanelOptionsContext);
  const { catalog, downloadingIds, currentProject, modelTextId, setModelTextId, onMoreModelTexts } =
    useSelection();
  const name = useModelTextName();
  const selected = catalog.items.find((item) => item.id === modelTextId);
  // Recent per project concept: the same picker as the other columns', and its Home.
  const recentPerProjectProps = useRecentPerProjectProps('modelText', [selected?.id]);
  const isDownloading = !!modelTextId && downloadingIds.has(modelTextId);
  const {
    isOpen: isPickerOpen,
    setOpen: setIsPickerOpen,
    canOnlyGet,
  } = usePanelPicker(catalog.items, currentProject?.id, onMoreModelTexts);
  const pickerLock = usePickerLock(!currentProject?.hasTeamLayout && !selected);
  return (
    <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background">
      <PanelPickerRow>
        {/* A team layout fixes the model text, shown by name; until that text is on this computer
            (as right after setup) the picker stays, so there is a placeholder and a way to pick. */}
        {currentProject?.hasTeamLayout && selected && !options.isPickerAlwaysShown ? (
          // Lines up with the ghost picker trigger's label in the other projects.
          <span className="tw:min-w-0 tw:truncate tw:px-2.5 tw:text-sm" dir="auto">
            {selected ? formatProjectName(selected) : undefined}
          </span>
        ) : (
          <UnifiedProjectPicker
            items={catalog.items}
            kind="resources"
            onMoreItems={onMoreModelTexts}
            isGroupedByKindOnly
            currentProjectId={currentProject?.id}
            selectedId={selected?.id}
            placeholder={name(STRINGS.baseModelTextPlaceholder)}
            onSelect={(item) => setModelTextId(item.id)}
            // The user's own choice, which a team layout would replace.
            {...customLayoutIconProps('modelText', currentProject, !!selected)}
            isDisabled={pickerLock.isLocked}
            onItemAction={catalog.applyAction}
            inFlightIds={catalog.inFlightIds}
            buttonVariant="ghost"
            open={isPickerOpen}
            onOpenChange={setIsPickerOpen}
            {...recentPerProjectProps}
          />
        )}
        {options.rowEnd && <div className="tw:ms-auto tw:shrink-0">{options.rowEnd}</div>}
      </PanelPickerRow>
      {isDownloading && selected && (
        <PanelDownloading label={STRINGS.downloadingText.replace('{name}', selected.shortName)} />
      )}
      {!isDownloading && selected && (
        <div className="tw:flex-1 tw:overflow-auto">
          <VerseText item={selected} />
        </div>
      )}
      {!selected && (
        // Only a project without a team layout gets here: one with a layout has its model text.
        <PanelEmptyState
          panel="modelText"
          prompt={name(
            panelString('%webView_modelTextPanel_emptyState_baseOrModel_prompt%').replace(
              '{summary}',
              panelString('%webView_modelTextPanel_emptyState_baseOrModel_summary%'),
            ),
          )}
          pickLabel={name(canOnlyGet ? STRINGS.getBaseModelText : STRINGS.pickBaseModelText)}
          // Straight to Get resources, whose rows then offer to use a text in this column; the
          // picker above still lists what is on this computer.
          onPick={() => {
            pickerLock.unlock();
            // Recent per project concept: the picker's own Home.
            if (recentPerProjectProps.onMoreItems) recentPerProjectProps.onMoreItems();
            else if (onMoreModelTexts) onMoreModelTexts('');
            else setIsPickerOpen(true);
          }}
        />
      )}
    </div>
  );
}

/** A design story's own project text for the Simple editor, in place of the mock chapter. */
const ProjectEditorBodyContext = createContext<ReactNode>(undefined);

/** Entries a design story adds to the project editor's ☰ menu, and their handler. */
export type ProjectEditorMenu = {
  items: readonly Localized<MenuItemContainingCommand | MenuItemContainingSubmenu>[];
  /** Groups for the items, such as the group of a flyout one of them opens. */
  groups?: GroupsInMultiColumnMenu;
  onSelect: (command: string) => void;
  /** Columns of the editor's Project menu to leave out. */
  hiddenColumns?: readonly ReferencedItem[];
  /** Commands of the menu's entries to show disabled, as when they cannot apply at the caret. */
  disabledCommands?: readonly string[];
};

const ProjectEditorMenuContext = createContext<ProjectEditorMenu | undefined>(undefined);

/**
 * The project editor's toolbar: whether it has its paragraph-style trigger, whether it is hidden,
 * as while a design shows other content in the editor, and whether the text it edits is read-only.
 */
const ProjectEditorToolbarOptionsContext = createContext({
  hasParagraphStyle: true,
  isToolbarHidden: false,
  isReadOnly: false,
});

/** Column 2: the editor follows the title bar's project picker, under the editor's own toolbar. */
function CurrentProjectEditorPanel() {
  const { currentProject, openTeamLayout, openProjectPickerThenHome, isTeamLayoutEditable } =
    useSelection();
  const projectEditorBody = useContext(ProjectEditorBodyContext);
  const projectEditorMenu = useContext(ProjectEditorMenuContext);
  const { hasParagraphStyle, isToolbarHidden, isReadOnly } = useContext(
    ProjectEditorToolbarOptionsContext,
  );
  // No project on this computer yet, as after a setup that synced nothing.
  if (!currentProject)
    return (
      <div className="tw:flex tw:h-full tw:items-center tw:justify-center tw:bg-background">
        <Empty className="tw:border-0">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <HomeIcon />
            </EmptyMedia>
            <EmptyDescription>{STRINGS.noProjectOpen}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={openProjectPickerThenHome}>{STRINGS.getProjectsFromHome}</Button>
          </EmptyContent>
        </Empty>
      </div>
    );
  return (
    <MockScriptureEditorPanel
      projectName={currentProject?.shortName}
      body={projectEditorBody}
      toolbar={
        !isToolbarHidden && (
          <SimpleEditorToolbar
            // Only an administrator of a project on the Send/Receive server can give it a team layout.
            onEditTeamLayout={
              isTeamLayoutEditable && currentProject?.isAdmin && !currentProject.isLocalOnly
                ? openTeamLayout
                : undefined
            }
            hasTeamLayout={currentProject?.hasTeamLayout ?? false}
            isTeamLayoutPostponed={currentProject?.isTeamLayoutPostponed}
            teamLayoutNotSentTooltip={teamLayoutNotSentTooltip(currentProject)}
            extraMenuItems={projectEditorMenu?.items}
            extraMenuGroups={projectEditorMenu?.groups}
            onMenuCommand={projectEditorMenu?.onSelect}
            hiddenMenuColumns={projectEditorMenu?.hiddenColumns}
            disabledMenuCommands={projectEditorMenu?.disabledCommands}
            hasParagraphStyle={hasParagraphStyle}
            isReadOnly={isReadOnly}
          />
        )
      }
    />
  );
}

/**
 * Main's Bible texts panel with the unified resource picker as its dropdown. The picker's "More
 * resources…" pages downloadable resources into the dropdown; the panel's empty state still offers
 * "Pick Bible texts…", which opens Get resources.
 */
function BibleTextsPanel() {
  const {
    catalog,
    downloadingIds,
    currentProject,
    modelTextId,
    bibleTextId,
    setBibleTextId,
    openDownloadOverlay,
    onMoreBibleTexts,
  } = useSelection();
  const name = useModelTextName();
  const selected = catalog.items.find((item) => item.id === bibleTextId);
  const where = useSampleChapter();
  // Bible text resources and projects only: commentaries and other resources have panels of their
  // own.
  const bibleTexts = useMemo(() => catalog.items.filter(isBibleText), [catalog.items]);
  const {
    isOpen: isPickerOpen,
    setOpen: setIsPickerOpen,
    canOnlyGet,
  } = usePanelPicker(bibleTexts, currentProject?.id, onMoreBibleTexts);
  const pickerLock = usePickerLock(!selected);
  const pickerListProps = usePickerListProps('bibleText', bibleTexts, {
    shownIds: [bibleTextId],
    pinnedId: modelTextId,
  });
  const recentTextsProps = useRecentTextsProps('bibleText', [selected?.id]);
  const recentPerProjectProps = useRecentPerProjectProps('bibleText', [selected?.id]);
  // Recent per project concept: Home picks any kind of text it lists for this panel, so the picker
  // lists those kinds too, and names what was picked.
  const pickerItems = useMemo(
    () =>
      recentPerProjectProps.recentTexts
        ? catalog.items.filter((item) =>
            RECENT_PER_PROJECT_HOME_TYPES.bibleText.includes(item.type),
          )
        : bibleTexts,
    [recentPerProjectProps.recentTexts, catalog.items, bibleTexts],
  );
  const picker = (
    <UnifiedProjectPicker
      items={pickerItems}
      kind="resources"
      onMoreItems={onMoreBibleTexts}
      {...pickerListProps}
      {...recentTextsProps}
      {...recentPerProjectProps}
      currentProjectId={currentProject?.id}
      selectedId={selected?.id}
      isOpenedAtTop
      {...customLayoutIconProps('bibleText', currentProject, !!selected)}
      isDisabled={pickerLock.isLocked}
      placeholder={STRINGS.bibleTextPlaceholder}
      onSelect={(item) => setBibleTextId(item.id)}
      // The model text is already beside the editor; picking it here would show it twice. A
      // search that matches it lists it first, muted, under its own heading, with a tooltip
      // saying where it is.
      disabledIds={modelTextId ? [modelTextId] : undefined}
      disabledReason={STRINGS.selectedInLeftColumn}
      pinnedItem={modelTextId ? { id: modelTextId, heading: name(STRINGS.modelText) } : undefined}
      onItemAction={catalog.applyAction}
      inFlightIds={catalog.inFlightIds}
      buttonVariant="ghost"
      buttonClassName="tw:w-full"
      open={isPickerOpen}
      onOpenChange={setIsPickerOpen}
    />
  );
  // Until every Bible text setup left downloading has arrived.
  if (bibleTexts.some((item) => downloadingIds.has(item.id)))
    return (
      <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background">
        <PanelPickerRow>{picker}</PanelPickerRow>
        <PanelDownloading label={STRINGS.downloadingBibleTexts} />
      </div>
    );
  // Nothing picked, whether or not any Bible text is on this computer yet: the same empty state as
  // the other panels; its picker offers what can be got.
  if (!selected)
    return (
      <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background">
        <PanelPickerRow>{picker}</PanelPickerRow>
        <PanelEmptyState
          panel="bibleText"
          // The panel shows one Bible text, so its empty state speaks of one.
          prompt={STRINGS.noBibleTextSelected}
          pickLabel={canOnlyGet ? STRINGS.getBibleText : STRINGS.pickBibleText}
          onPick={() => {
            pickerLock.unlock();
            setIsPickerOpen(true);
          }}
        />
      </div>
    );
  const verses = chapterVersesFor(selected, where);
  if (!verses)
    return (
      <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background">
        <PanelPickerRow>{picker}</PanelPickerRow>
        <NoSampleTextNote where={where} />
      </div>
    );
  return (
    <MockBibleTextsPanel
      state="ready"
      shortName={selected?.shortName}
      fullName={selected?.fullName}
      verses={[...verses]}
      chapterNum={where.chapter}
      dir={selected?.language === 'Hebrew' ? 'rtl' : 'ltr'}
      onDownloadResources={openDownloadOverlay}
      chooserSlot={<PanelPickerRow>{picker}</PanelPickerRow>}
    />
  );
}

/**
 * `previous` with the texts `shown` names put in `shown`'s order, in the places those texts held,
 * so the rest keep theirs; texts new to it go after the text `shown` lists before them.
 */
function mergeShownOrder(previous: readonly string[], shown: readonly string[]): readonly string[] {
  const shownIds = new Set(shown);
  const kept = shown.filter((id) => previous.includes(id));
  let nextKept = 0;
  const merged = previous.map((id) => {
    if (!shownIds.has(id)) return id;
    const placed = kept[nextKept];
    nextKept += 1;
    return placed;
  });
  shown.forEach((id, index) => {
    if (merged.includes(id)) return;
    const before = shown
      .slice(0, index)
      .reverse()
      .find((other) => merged.includes(other));
    merged.splice(before ? merged.indexOf(before) + 1 : 0, 0, id);
  });
  return merged.every((id, index) => previous[index] === id) && merged.length === previous.length
    ? previous
    : merged;
}

/**
 * Main's Text collection with a multi-select resource picker on its toolbar, listing what the Bible
 * texts picker lists, grouped as that picker is but with the model text listed first and pickable.
 * The current project's other team resources are always in the collection, so their rows show
 * picked and cannot be unpicked; picking any other row adds it, unpicking it takes it out again.
 * The picker is the only place texts are chosen, so View Options keeps just the View toggle.
 */
function TextCollectionPanel() {
  const {
    catalog,
    downloadingIds,
    currentProject,
    modelTextId,
    collectionIds,
    setCollectionIds,
    removedTeamCommentaryIds,
    setRemovedTeamCommentaryIds,
    onMoreCollectionTexts,
  } = useSelection();
  const textCollectionOptions = useContext(TextCollectionOptionsContext);
  const name = useModelTextName();
  const where = useSampleChapter();
  // The team's texts are always in the collection and cannot be taken out — except the model text,
  // which the collection lists first and can show or leave out like any other text. The team's
  // commentaries start in it too, but each can be taken out.
  const allTeamItems = catalog.items.filter(
    (item) =>
      item.id !== currentProject?.id &&
      item.id !== modelTextId &&
      isInstalled(item) &&
      !item.isHidden &&
      currentProject !== undefined &&
      item.teamProjectIds?.includes(currentProject.id),
  );
  const isCommentary = (item: UnifiedItem) => item.type === 'CommentaryResource';
  const teamItems = allTeamItems.filter((item) => !isCommentary(item));
  const teamIds = teamItems.map((item) => item.id);
  const teamCommentaryIds = allTeamItems.filter(isCommentary).map((item) => item.id);
  const shownTeamCommentaries = allTeamItems.filter(
    (item) => isCommentary(item) && !removedTeamCommentaryIds.includes(item.id),
  );
  const pickedItems = collectionIds
    .filter((id) => !teamIds.includes(id) && !teamCommentaryIds.includes(id))
    .map((id) => catalog.items.find((item) => item.id === id))
    .filter((item): item is UnifiedItem => item !== undefined && isInstalled(item));
  // The base text, when it is in the collection, is pinned to the top.
  const pickedModelText = pickedItems.filter((item) => item.id === modelTextId);
  const otherPickedItems = pickedItems.filter((item) => item.id !== modelTextId);
  const toResource = (item: UnifiedItem, source: 'team' | 'user'): MockTextResource => ({
    id: item.id,
    shortName: item.shortName,
    fullName: item.fullName,
    // No sample text in this chapter: the cell says the verse has no text.
    verses: [...(chapterVersesFor(item, where) ?? [])],
    dir: item.language === 'Hebrew' ? 'rtl' : 'ltr',
    source,
  });
  const resources: MockTextResource[] = [
    ...pickedModelText.map((item) => toResource(item, 'user')),
    ...teamItems.map((item) => toResource(item, 'team')),
    ...shownTeamCommentaries.map((item) => toResource(item, 'team')),
    ...otherPickedItems.map((item) => toResource(item, 'user')),
  ];
  const {
    isOpen: isPickerOpen,
    setOpen: setIsPickerOpen,
    canOnlyGet,
  } = usePanelPicker(catalog.items, currentProject?.id, onMoreCollectionTexts);
  const pickerLock = usePickerLock(resources.length === 0);
  const pickerListProps = usePickerListProps('textCollection', catalog.items, {
    shownIds: resources.map((resource) => resource.id),
  });
  // The texts the user picked, not the team's, which the collection always holds.
  const recentTextsProps = useRecentTextsProps(
    'textCollection',
    pickedItems.map((item) => item.id),
  );
  const recentPerProjectProps = useRecentPerProjectProps(
    'textCollection',
    pickedItems.map((item) => item.id),
  );
  // Recent per project concept: the picker lists the texts as the collection shows them, dragged
  // order included. A text that leaves the collection keeps its place in the picker, and the model
  // text starts at the top.
  const [dragOrder, setDragOrder] = useState<readonly string[]>([]);
  // Compared by value: `resources` is built afresh on every render.
  const resourceIdsKey = resources.map((resource) => resource.id).join('\n');
  const shownOrder = useMemo(() => {
    const rank = (id: string) => {
      const index = dragOrder.indexOf(id);
      return index < 0 ? dragOrder.length : index;
    };
    return resourceIdsKey
      .split('\n')
      .filter((id) => id !== '')
      .map((id, index) => ({ id, index }))
      .sort((a, b) => rank(a.id) - rank(b.id) || a.index - b.index)
      .map(({ id }) => id);
  }, [resourceIdsKey, dragOrder]);
  const shownOrderKey = shownOrder.join('\n');
  const [pickerOrder, setPickerOrder] = useState<readonly string[]>(() => [
    ...(modelTextId ? [modelTextId] : []),
    ...shownOrder.filter((id) => id !== modelTextId),
  ]);
  useEffect(() => {
    setPickerOrder((previous) => mergeShownOrder(previous, shownOrderKey.split('\n')));
  }, [shownOrderKey]);
  const picker = (
    <UnifiedProjectPicker
      items={catalog.items}
      kind="resources"
      onMoreItems={onMoreCollectionTexts}
      {...pickerListProps}
      {...recentTextsProps}
      {...recentPerProjectProps}
      // Recent per project concept: the rows in the collection's own order.
      itemOrder={recentPerProjectProps.recentTexts && pickerOrder}
      currentProjectId={currentProject?.id}
      selectedIds={[
        ...teamIds,
        ...shownTeamCommentaries.map((item) => item.id),
        ...pickedItems.map((item) => item.id),
      ]}
      disabledIds={teamIds}
      disabledReason={STRINGS.teamTextsLocked}
      isTeamSectionCollapsedByDefault
      isOpenedAtTop
      {...customLayoutIconProps('textCollection', currentProject, pickedItems.length > 0)}
      isDisabled={pickerLock.isLocked}
      onChangeSelectedIds={(ids) => {
        setRemovedTeamCommentaryIds(teamCommentaryIds.filter((id) => !ids.includes(id)));
        setCollectionIds(() =>
          ids.filter((id) => !teamIds.includes(id) && !teamCommentaryIds.includes(id)),
        );
      }}
      // Empty, it names the panel alone: a count of 0 says nothing.
      multiTriggerLabel={
        resources.length > 0
          ? `${STRINGS.textCollection} (${resources.length})`
          : STRINGS.textCollection
      }
      // Grouped as the Bible texts picker is, with the model text listed first. Its selection is
      // the panel's content, already in view, so the ⋮ menu offers no "Show only selected".
      isMultiGrouped
      hasShowOnlySelected={false}
      // The team's texts stay in the collection, so the ⋮ menu's unselect action clears only what
      // can be taken out.
      unselectAllLabel={STRINGS.unselectUserTexts}
      // The model text leads the list: at the top of "Team texts" for a project with a team
      // layout, which sets it, otherwise under a heading of its own.
      leadingItem={
        modelTextId && currentProject?.hasTeamLayout
          ? { id: modelTextId, isInTeamSection: true }
          : undefined
      }
      pinnedItem={
        modelTextId && !currentProject?.hasTeamLayout
          ? { id: modelTextId, heading: name(STRINGS.modelText), isAlwaysListed: true }
          : undefined
      }
      onItemAction={catalog.applyAction}
      inFlightIds={catalog.inFlightIds}
      buttonVariant="ghost"
      open={isPickerOpen}
      onOpenChange={setIsPickerOpen}
    />
  );
  // Until every Bible text setup left downloading has arrived; commentaries join as they arrive.
  if (catalog.items.some((item) => isBibleText(item) && downloadingIds.has(item.id)))
    return (
      <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background">
        <PanelPickerRow>{picker}</PanelPickerRow>
        <PanelDownloading label={STRINGS.downloadingBibleTexts} />
      </div>
    );
  return (
    <MockTextCollectionPanel
      resources={resources}
      isViewOptionsEllipsis={textCollectionOptions.isViewOptionsEllipsis}
      isViewOnlyOptions
      isReorderable
      onOrderChange={setDragOrder}
      isNameAlwaysLeft
      toolbarSlot={picker}
      // Nothing in the collection: the empty state's button opens the toolbar's picker.
      emptyState={
        <PanelEmptyState
          panel="textCollection"
          prompt={STRINGS.textCollectionEmpty}
          pickLabel={canOnlyGet ? STRINGS.getTexts : STRINGS.pickTexts}
          onPick={() => {
            pickerLock.unlock();
            setIsPickerOpen(true);
          }}
        />
      }
    />
  );
}

/**
 * Simple's Commentaries panel with the unified resource picker, listing commentaries only. With
 * none chosen, the panel's empty state offers the same picker.
 */
function CommentaryPanel() {
  const {
    catalog,
    downloadingIds,
    currentProject,
    commentaryId,
    setCommentaryId,
    onMoreCommentaries,
  } = useSelection();
  const commentaries = useMemo(
    () => catalog.items.filter((item) => item.type === 'CommentaryResource'),
    [catalog.items],
  );
  const selected = commentaries.find((item) => item.id === commentaryId);
  // Until every commentary setup left downloading has arrived.
  const isDownloading = commentaries.some((item) => downloadingIds.has(item.id));
  const {
    isOpen: isPickerOpen,
    setOpen: setIsPickerOpen,
    canOnlyGet,
  } = usePanelPicker(commentaries, currentProject?.id, onMoreCommentaries);
  const pickerLock = usePickerLock(!selected);
  const pickerListProps = usePickerListProps('commentary', commentaries, {
    shownIds: [commentaryId],
  });
  const recentTextsProps = useRecentTextsProps('commentary', [selected?.id]);
  const recentPerProjectProps = useRecentPerProjectProps('commentary', [selected?.id]);
  const where = useSampleChapter();
  return (
    <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background">
      <PanelPickerRow>
        <UnifiedProjectPicker
          items={commentaries}
          kind="resources"
          onMoreItems={onMoreCommentaries}
          {...pickerListProps}
          {...recentTextsProps}
          {...recentPerProjectProps}
          currentProjectId={currentProject?.id}
          currentProjectShortName={currentProject?.shortName}
          selectedId={selected?.id}
          otherSectionHeading={STRINGS.otherCommentaries}
          isOpenedAtTop
          {...customLayoutIconProps('commentary', currentProject, !!selected)}
          isDisabled={pickerLock.isLocked}
          placeholder={STRINGS.commentaryPlaceholder}
          onSelect={(item) => setCommentaryId(item.id)}
          onItemAction={catalog.applyAction}
          inFlightIds={catalog.inFlightIds}
          buttonVariant="ghost"
          buttonClassName="tw:w-full"
          open={isPickerOpen}
          onOpenChange={setIsPickerOpen}
        />
      </PanelPickerRow>
      {isDownloading && <PanelDownloading label={STRINGS.downloadingCommentaries} />}
      {!isDownloading && selected && !isGenesis1(where) && (
        <p className="tw:px-6 tw:py-8 tw:text-center tw:text-sm tw:text-muted-foreground">
          {STRINGS.noSampleCommentary(chapterName(where))}
        </p>
      )}
      {!isDownloading && selected && isGenesis1(where) && (
        <div className="tw:flex-1 tw:space-y-3 tw:overflow-auto tw:p-4 tw:text-sm">
          <p className="tw:font-semibold">1:1 In the beginning</p>
          <p className="tw:text-muted-foreground">
            The opening phrase introduces the whole account. Translate it so that it refers to the
            beginning of everything, not the beginning of a particular event.
          </p>
        </div>
      )}
      {!isDownloading && !selected && (
        <PanelEmptyState
          panel="commentary"
          // The panel shows one commentary, so its empty state speaks of one.
          prompt={STRINGS.noCommentarySelected}
          pickLabel={canOnlyGet ? STRINGS.getCommentary : STRINGS.pickACommentary}
          onPick={() => {
            pickerLock.unlock();
            setIsPickerOpen(true);
          }}
        />
      )}
    </div>
  );
}

/**
 * Panels this story supplies, keyed by the web view type they stand in for in main's layouts. Power
 * keeps its two fixed editor tabs, so only Simple's single editor follows the current project;
 * Power's Comments and Find get a multi-select project picker, and Checks a single-select one.
 */
const SIMPLE_PANELS_BY_WEB_VIEW_TYPE: Record<string, ReactNode> = {
  'platformScriptureEditor.modelText': (
    <LayoutArrivalGate panel="modelText">
      <ModelTextPanel />
    </LayoutArrivalGate>
  ),
  [SCRIPTURE_EDITOR_WEBVIEW_TYPE]: <CurrentProjectEditorPanel />,
  [BIBLE_TEXTS_WEB_VIEW_TYPE]: (
    <LayoutArrivalGate panel="bibleText">
      <BibleTextsPanel />
    </LayoutArrivalGate>
  ),
  [TEXT_COLLECTION_WEB_VIEW_TYPE]: <TextCollectionPanel />,
  'platformScriptureEditor.commentaries': (
    <LayoutArrivalGate panel="commentary">
      <CommentaryPanel />
    </LayoutArrivalGate>
  ),
};
const POWER_PANELS_BY_WEB_VIEW_TYPE: Record<string, ReactNode> = {
  [COMMENT_LIST_WEB_VIEW_TYPE]: <MockCommentsPanel projectPickerSlot={<PowerProjectsPicker />} />,
  [FIND_WEBVIEW_TYPE]: <MockFindPanel projectPickerSlot={<PowerProjectsPicker />} />,
};
const HOME_WEB_VIEW_TYPE = 'platformGetResources.home';

const isShellTab = (tab: CurrentAppShellPanel['tabs'][number]): tab is CurrentAppShellTab =>
  'tabTitle' in tab;

// Swaps in this story's panels and drops main's Home tab: Home here is the unified one, in the
// floating window both modes open it in.
function withUnifiedPanels(
  box: CurrentAppShellBox,
  panels: Record<string, ReactNode>,
): CurrentAppShellBox {
  return {
    ...box,
    children: box.children.map((child) => {
      if (!('tabs' in child)) return withUnifiedPanels(child, panels);
      const tabs = child.tabs
        .filter((tab) => !isShellTab(tab) || tab.webViewType !== HOME_WEB_VIEW_TYPE)
        .map((tab) => {
          if (!isShellTab(tab) || !tab.webViewType) return tab;
          const content = panels[tab.webViewType];
          return content ? { ...tab, content } : tab;
        });
      const isActiveTabGone = !tabs.some((tab) => tab.id === child.activeId);
      return { ...child, tabs, ...(isActiveTabGone && { activeId: tabs[0]?.id }) };
    }),
  };
}

/**
 * Power's multi-select picker for the panels that work across projects and resources (Comments,
 * Find): Power's resource sections, then Projects, with "More projects…" opening Home. Each panel
 * keeps its own selection.
 */
function PowerProjectsPicker() {
  const { catalog, openHome, setHoveredOpenRow } = useSelection();
  // Starts on HNF as open in scroll group A.
  const [selectedPairs, setSelectedPairs] = useState<ProjectSelectorProjectPair[]>([
    { projectId: 'p-hnf', scrollGroupId: 0 },
  ]);
  return (
    <UnifiedProjectPicker
      items={catalog.items}
      kind="resources"
      interfaceMode="power"
      groupings={POWER_PROJECT_PICKER_GROUPINGS}
      selectedPairs={selectedPairs}
      onChangeSelectedPairs={setSelectedPairs}
      onMoreItems={openHome}
      openTabs={POWER_OPEN_TABS}
      onRowHoverChange={setHoveredOpenRow}
      moreItemsLabel={STRINGS.moreProjects}
      placeholder={STRINGS.selectProjectsAndResources}
      searchPlaceholder={STRINGS.searchProjectsAndResources}
      onItemAction={catalog.applyAction}
      inFlightIds={catalog.inFlightIds}
      buttonVariant="outline"
      buttonClassName="tw:w-56"
    />
  );
}

/**
 * Power's Checks tab, in the place Simple's Bible texts panel takes: a single-select project picker
 * — checks run on one project at a time — over a sketch of its results.
 */
function PowerChecksPanel() {
  const { catalog, openHome } = useSelection();
  const [projectId, setProjectId] = useState('p-hnf');
  return (
    <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background tw:text-sm">
      <div className="tw:flex tw:shrink-0 tw:items-center tw:border-b tw:p-2">
        <UnifiedProjectPicker
          items={catalog.items}
          kind="projects"
          interfaceMode="power"
          selectedId={projectId}
          onSelect={(item) => setProjectId(item.id)}
          onMoreItems={openHome}
          onItemAction={catalog.applyAction}
          inFlightIds={catalog.inFlightIds}
          buttonVariant="outline"
          buttonClassName="tw:w-56"
        />
      </div>
      <div className="tw:flex tw:flex-1 tw:flex-col tw:gap-2 tw:overflow-auto tw:p-3">
        {CHECK_RESULTS.map(({ check, reference, message }) => (
          <div key={`${check}-${reference}`} className="tw:rounded-md tw:border tw:p-2">
            <div className="tw:flex tw:items-center tw:gap-2 tw:text-xs tw:text-muted-foreground">
              <span className="tw:font-medium tw:text-foreground">{check}</span>
              {reference}
            </div>
            <p>{message}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The color of a tab icon drawn as an image, which cannot follow the tab's text color. */
const TAB_ICON_COLOR = '#3f3f46';

/** A Lucide icon as an image URL, for a tab icon outside the names a tab can take directly. */
function lucideIconUrl(Icon: LucideIcon): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(
    renderToStaticMarkup(<Icon color={TAB_ICON_COLOR} />),
  )}`;
}

const HOME_TAB_ICON_URL = lucideIconUrl(HomeIcon);
const FIND_TAB_ICON_URL = lucideIconUrl(Search);
const NEW_TAB_ICON_URL = lucideIconUrl(Plus);
/** Power's second editor tab shows a project the user cannot edit. */
const READ_ONLY_EDITOR_TAB_ID = 'storybook-power-editor-tpts';

/**
 * Power's tabs show an icon per tab type, matching the icons in Home and the pickers (PT-5003): the
 * Paratext logo for a project's editor (monochrome when read-only), an open book for Bible texts,
 * and Home's and Find's own icons. Simple's tabs keep theirs.
 */
/** The left column tab's English title in the app (`%webView_modelTextPanel_title%`). */
const MODEL_TEXT_TAB_TITLE = 'Model text';

/**
 * The layout with Simple's left column tab titled as the story names that text: its title is the
 * app's localized "Model text", so the Source text naming replaces it with its own words.
 */
function withModelTextTabTitle(
  box: CurrentAppShellBox,
  naming: ModelTextNaming,
): CurrentAppShellBox {
  if (naming === 'baseModel') return box;
  return {
    ...box,
    children: box.children.map((child) => {
      if (!('tabs' in child)) return withModelTextTabTitle(child, naming);
      const tabs = child.tabs.map((tab) =>
        isShellTab(tab) && tab.tabTitle === '%webView_modelTextPanel_title%'
          ? { ...tab, tabTitle: renameModelText(MODEL_TEXT_TAB_TITLE, naming) }
          : tab,
      );
      return { ...child, tabs };
    }),
  };
}

/**
 * The layout with a tooltip on every icon-only tab, its own title, so each of Simple's tools and
 * resources tabs says what it is on hover and to assistive technology. The app's providers set one
 * only for the Text collection and Comments.
 */
/** Whether a title is a `%localizeKey%` rather than plain text. */
function isLocalizeKey(value: string): value is LocalizeKey {
  return value.length > 2 && value.startsWith('%') && value.endsWith('%');
}

function withIconTabTooltips(box: CurrentAppShellBox): CurrentAppShellBox {
  return {
    ...box,
    children: box.children.map((child) => {
      if (!('tabs' in child)) return withIconTabTooltips(child);
      const tabs = child.tabs.map((tab) => {
        if (!isShellTab(tab) || tab.tabTooltip || !tab.tabIconName) return tab;
        const title = isLocalizeKey(tab.tabTitle)
          ? (getLocalizedStrings([tab.tabTitle])[tab.tabTitle] ?? tab.tabTitle)
          : tab.tabTitle;
        return { ...tab, tabTooltip: title };
      });
      return { ...child, tabs };
    }),
  };
}

/**
 * A tool's tab title in Power, as "<tool>: <project>". The layout's own tool tabs (Checks, Find,
 * Comments) start on HNF, which their project pickers show.
 */
function toolTabTitle(tool: string, projectNames: string = POWER_TOOL_TABS_PROJECT): string {
  return STRINGS.toolTabTitle.replace('{tool}', tool).replace('{name}', projectNames);
}

function withPowerTabIcons(box: CurrentAppShellBox): CurrentAppShellBox {
  return {
    ...box,
    children: box.children.map((child) => {
      if (!('tabs' in child)) return withPowerTabIcons(child);
      const tabs = child.tabs.map((tab) => {
        if (!isShellTab(tab)) return tab;
        if (tab.webViewType === SCRIPTURE_EDITOR_WEBVIEW_TYPE) return editorTab(tab);
        // Power has no Bible texts panel; its main layout keeps Checks there instead.
        if (tab.webViewType === BIBLE_TEXTS_WEB_VIEW_TYPE)
          return {
            ...tab,
            tabTitle: toolTabTitle(STRINGS.checks),
            tabIconName: 'clipboard-check',
            content: <PowerChecksPanel />,
          };
        if (tab.webViewType === FIND_WEBVIEW_TYPE)
          return {
            ...tab,
            tabTitle: toolTabTitle(STRINGS.toolFind),
            tabIconUrl: FIND_TAB_ICON_URL,
          };
        if (tab.id === POWER_COMMENTS_TAB_ID)
          return { ...tab, tabTitle: toolTabTitle(STRINGS.toolComments) };
        return tab;
      });
      // ESV, a resource open in a tab, follows TPTS.
      const tptsIndex = tabs.findIndex((tab) => tab.id === READ_ONLY_EDITOR_TAB_ID);
      if (tptsIndex >= 0) {
        const tptsTab = tabs[tptsIndex];
        if (isShellTab(tptsTab))
          tabs.splice(tptsIndex + 1, 0, {
            ...tptsTab,
            id: POWER_RESOURCE_TAB.tabId,
            tabTitle: STRINGS.resourceTabTitle,
            tabIconUrl: undefined,
            tabIconName: 'book-open',
            content: (
              <PowerResourcePanel
                shortName={POWER_RESOURCE_TAB.shortName}
                toolbar={
                  <SimpleEditorToolbar
                    interfaceMode="power"
                    isReadOnly
                    scrollGroupId={POWER_RESOURCE_TAB.scrollGroupId}
                  />
                }
              />
            ),
          });
      }
      // The extra HNF tabs follow the layout's own HNF tab.
      const hnfIndex = tabs.findIndex((tab) => tab.id === POWER_EDITOR_TABS[0].tabId);
      if (hnfIndex >= 0) {
        const hnfTab = tabs[hnfIndex];
        if (isShellTab(hnfTab))
          tabs.splice(
            hnfIndex + 1,
            0,
            ...ADDED_EDITOR_TAB_IDS.map((id) => editorTab({ ...hnfTab, id })),
          );
      }
      return { ...child, tabs };
    }),
  };
}

/**
 * One of Power's editor tabs, as `POWER_EDITOR_TABS` describes it: the Paratext logo (monochrome
 * for read-only TPTS) and an editor under the editor's toolbar, on the tab's scroll group. TPTS
 * shows a different draft, so its tab is told apart by its text too.
 */
function editorTab(tab: CurrentAppShellTab): CurrentAppShellTab {
  const editor = POWER_EDITOR_TABS.find(({ tabId }) => tabId === tab.id);
  if (!editor) return tab;
  const isReadOnly = editor.tabId === READ_ONLY_EDITOR_TAB_ID;
  return {
    ...tab,
    ...(isReadOnly && { tabTitle: STRINGS.readOnlyEditorTabTitle }),
    tabIconUrl: paratextProjectLogoUrl(!isReadOnly),
    content: (
      <MockScriptureEditorPanel
        toolbar={
          <SimpleEditorToolbar
            interfaceMode="power"
            isReadOnly={isReadOnly}
            scrollGroupId={editor.scrollGroupId}
          />
        }
        verses={isReadOnly ? TPTS_GENESIS_1 : undefined}
      />
    ),
  };
}

/**
 * The tab an item opens in from a New Tab: an editor for a project (its Paratext logo, monochrome
 * when read-only), a resource viewer for a resource (an open book), both in scroll group A.
 */
function itemTab(item: UnifiedItem, id: string): CurrentAppShellTab {
  const isProject = item.type === 'Project';
  const isReadOnly = !isProject || item.isReadOnly === true;
  return {
    id,
    tabTitle: `${item.shortName} (${isReadOnly ? STRINGS.readOnly : STRINGS.editable})`,
    ...(isProject
      ? { tabIconUrl: paratextProjectLogoUrl(!isReadOnly) }
      : { tabIconName: 'book-open' }),
    content: isProject ? (
      <MockScriptureEditorPanel
        toolbar={<SimpleEditorToolbar interfaceMode="power" isReadOnly={isReadOnly} />}
      />
    ) : (
      <PowerResourcePanel
        shortName={item.shortName}
        toolbar={<SimpleEditorToolbar interfaceMode="power" isReadOnly={isReadOnly} />}
      />
    ),
  };
}

/**
 * Power's New Tab (`platformGetResources.openNewTab`): Home in a tab, headed "New Tab" and without
 * its Get resources button. Opening a project or resource from it turns this tab into that item's.
 */
function NewTabPanel({ tabId }: { tabId: string }) {
  const { catalog, isRowMenuSeparate, isTeamLayoutEditable } = useSelection();
  const dock = useContext(DockContextType);
  return (
    <HomeUnified
      interfaceMode="power"
      isRowMenuSeparate={isRowMenuSeparate}
      isTeamLayoutEditable={isTeamLayoutEditable}
      className="tw:h-full"
      items={catalog.items}
      inFlightIds={catalog.inFlightIds}
      onItemAction={(item, action) => {
        if (action.kind === 'open' && !action.batch) {
          dock.updateTab(tabId, toRcDockTab(itemTab(item, tabId), TAB_GROUP));
          return undefined;
        }
        return catalog.applyAction(item, action);
      }}
      hasMore={catalog.hasMore}
      onFetchMore={catalog.fetchMore}
      dblAvailableCount={catalog.dblAvailableCount}
      variant="unified"
      // Here to open something: Open leads every row on this computer; Sync and Update wait in
      // its menu.
      isOpenFocused
      showDownloadButton={false}
      // Search only: no type or project / resource filters.
      showFilters={false}
      headerContent={
        <div className="tw:flex tw:items-center tw:gap-2">
          <Plus size={28} />
          <CardTitle>{STRINGS.newTab}</CardTitle>
        </div>
      }
    />
  );
}

/** A panel's "+": adds a New Tab to that panel, as the app's `PanelExtraContent` asks for. */
function NewTabButton({ panelData, context }: { panelData: PanelData; context: DockContext }) {
  const count = useRef(0);
  return (
    <Button
      variant="ghost"
      size="icon"
      className="tw:size-7"
      aria-label={STRINGS.newTab}
      onClick={() => {
        count.current += 1;
        const id = `storybook-power-new-tab-${panelData.id}-${count.current}`;
        context.dockMove(
          toRcDockTab(
            {
              id,
              tabTitle: STRINGS.newTab,
              tabIconUrl: NEW_TAB_ICON_URL,
              content: <NewTabPanel tabId={id} />,
            },
            TAB_GROUP,
          ),
          panelData,
          'middle',
        );
      }}
    >
      <Plus className="tw:size-4" />
    </Button>
  );
}

/** Power's tab group, with the story's own "+" in place of the app's (which sends a command). */
const POWER_GROUPS: { [key: string]: TabGroup } = {
  [TAB_GROUP]: {
    ...getGroups(true)[TAB_GROUP],
    panelExtra: (panelData, context) => (
      <>
        <NewTabButton panelData={panelData} context={context} />
        <TabBarDropZone panelData={panelData} context={context} />
      </>
    ),
  },
};

/** Power mode's Home, in its floating dock tab. Reads the live Home through context. */
function PowerHomePanel() {
  const { powerHome } = useSelection();
  return (
    // rc-dock's panel `onClick` focuses the panel's tab bar whenever focus is outside the panel.
    // Home's menus and popovers are portalled out of the panel and take focus as they open on
    // pointer-down, so the click that follows would pull focus back and close them on release.
    // Stopping that click here keeps them open. Main does not need this: there Home is a web view
    // iframe, which keeps focus inside the panel.
    <div
      role="presentation"
      className="tw:h-full tw:overflow-hidden"
      onClick={(event) => {
        if (!event.currentTarget.contains(event.currentTarget.ownerDocument.activeElement))
          event.stopPropagation();
      }}
    >
      {powerHome}
    </div>
  );
}

/** The float main opens for Home: `{ type: 'float', floatSize: HOME_WEB_VIEW_SIZE }`. */
const POWER_HOME_FLOAT_TAB = {
  id: 'storybook-power-home-float',
  webViewType: HOME_WEB_VIEW_TYPE,
  tabTitle: '%home_dialog_title%',
  tabIconUrl: HOME_TAB_ICON_URL,
  content: <PowerHomePanel />,
  floatSize: { width: 1000, height: 650 },
};

/** The id of the first tab in `box` that stands in for a web view of `webViewType`. */
function findTabId(box: CurrentAppShellBox, webViewType: string): string | undefined {
  let found: string | undefined;
  box.children.some((child) => {
    found =
      'tabs' in child
        ? child.tabs.find((tab) => isShellTab(tab) && tab.webViewType === webViewType)?.id
        : findTabId(child, webViewType);
    return found !== undefined;
  });
  return found;
}

/** Simple's resource panels, by the web view type of their tab. */
const COMMENTARIES_WEB_VIEW_TYPE = 'platformScriptureEditor.commentaries';

const UNIFIED_LAYOUTS: Record<InterfaceMode, CurrentAppShellLayout> = {
  simple: {
    dockbox: withUnifiedPanels(buildCurrentSimpleLayout().dockbox, SIMPLE_PANELS_BY_WEB_VIEW_TYPE),
  },
  power: {
    dockbox: withPowerTabIcons(
      withUnifiedPanels(buildCurrentPowerWorkingLayout().dockbox, POWER_PANELS_BY_WEB_VIEW_TYPE),
    ),
  },
};

/** The title bar's main menu entry that imports from Paratext 9, a design-story command. */
const IMPORT_COMMAND = 'storybook.importFromParatext9';
/** The app's Help ▸ Show the tour command, which the story runs to restart the tour. */
const SHOW_TOUR_COMMAND = 'platform.showOnboardingTour';

/** The Import entry in the title bar's Paratext menu, with the app's Project entries. */
const IMPORT_MENU_ITEMS: Localized<MenuItemContainingCommand>[] = [
  {
    label: 'Import from Paratext 9…',
    localizeNotes: 'Design story: imports projects and resources from Paratext 9',
    group: 'platform.projectProjects',
    order: 50,
    command: IMPORT_COMMAND,
  },
];

const TOUR_STRINGS = {
  welcomeTitle: 'Welcome to Paratext 10',
  welcomeBody:
    'This is a software tour: a few notes on the parts of the window you will use most. Go through it with Next, or skip it at any time.',
  helpTitle: 'Help',
  helpBody: 'Help is here when you need it, and so is this tour, any time you want it again.',
  afterSkipTitle: 'The tour is always here',
  afterSkipBody: 'Whenever you want to see it again, it is in Help.',
  homeDialogTitle: 'Home',
  homeDialogBody:
    'Every project and resource on this computer, and the projects you can get from the server. Search, or filter the list, to find one. Opening or getting one waits until after the tour.',
  getResourcesDialogTitle: 'Get resources',
  getResourcesDialogBody:
    'The resources you can install, and the ones already on this computer. Search, or narrow the list by language and type. Installing waits until after the tour.',
  teamLayoutDialogTitle: 'Team layout',
  teamLayoutDialogBody:
    'What everyone on the project sees: the base or model text, the team texts, and whether paragraph markers are locked. Try the choices; Cancel leaves the layout as it was. Saving waits until after the tour.',
  projectPickerTitle: 'Your project',
  projectPickerBody:
    'The project you are working on. Change to another project here; More projects… opens Home, where you get more.',
  scriptureLocationTitle: 'Change scripture location',
  scriptureLocationBody:
    'Go to another book, chapter and verse. Your project’s text and the texts beside it follow.',
  projectTextTitle: 'Your project’s text',
  projectTextBody: 'Where you translate. It follows the reference you go to above.',
  projectPickerNoProject:
    'There is no project on this computer yet. Get one here: More projects… opens Home, with the projects you can get from the server.',
  projectPickerNoServerProject:
    'There is no project on this computer, and none on the server for you to get yet. Once an administrator adds you to a project, it shows here: More projects… opens Home, where you get it.',
  projectTextNoProject:
    'Once you have a project, its text shows here, where you translate. Get projects in Home opens Home, with the projects you can get from the server.',
  modelTextNoProject:
    'Once you have a project, a translation to follow as you translate shows here: its base or model text.',
  modelTextTitle: 'Your base / model text',
  modelTextTeam:
    'Your team layout sets {name} as the base or model text of {project}, for everyone on the team, together with the texts on the right.',
  modelTextOwn:
    '{name} is your base or model text: a translation to follow as you translate. Pick another from the list at the top of this column.',
  modelTextAdmin:
    'No base or model text yet. As an administrator of {project} you can make a team layout, which sets the base or model text and the resources for everyone on the team. Or pick a text just for yourself.',
  modelTextPick:
    'Pick a base or model text: a translation to follow as you translate. Choose one from the list at the top of this column.',
  toolsTitle: 'Tools and resources',
  toolsIntro: 'Its tabs hold:',
  tools: [
    'Bible texts — another translation beside yours',
    'Text collection — several texts verse by verse',
    'Commentaries',
    'Dictionary',
    'Find',
    'Comments',
  ],
  syncTitle: 'Sync',
  syncBody:
    'Sends your changes to your team and gets theirs. A dot shows when you have changes to send.',
  profileTitle: 'User menu',
  profileBody:
    'Advanced: Allows to change between Simple and Power mode and some quick access settings. More settings are in the Paratext menu (top left).',
} as const;

/** A title bar menu's trigger, found by its label. */
function menubarTrigger(label: string): Element | undefined {
  return Array.from(document.querySelectorAll('[role="menubar"] [role="menuitem"]')).find(
    (element) => element.textContent?.trim() === label,
  );
}

/** Opens a title bar menu as a press does: menubar triggers open on pointer down, not on click. */
function openMenubarMenu(label: string) {
  menubarTrigger(label)?.dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }),
  );
}

const projectPickerTrigger = () =>
  // The anchor is a `display: contents` wrapper, with no box of its own: light its picker.
  document.querySelector('[data-tour="project-picker"]')?.firstElementChild;
const scriptureLocationTrigger = () =>
  document.querySelector('[aria-label="book-chapter-trigger"]');
const syncArea = () => document.querySelector('[data-testid="toolbar-sync-area"]');
const userMenuTrigger = () =>
  document.querySelector('[data-testid="user-profile-popover-trigger"]');
const panelOf = (dockId: string) => document.querySelector(`[data-dockid="${dockId}"]`);
/** How far down the project pane its toolbar reaches. */
const EDITOR_TOOLBAR_HEIGHT_PX = 48;
/** The editor toolbar's controls the project text step lets the user try, by their labels. */
const EDITOR_TOUR_CONTROLS = ['Project', 'Edit team layout', 'New team layout', 'Toggle structure'];

/** The buttons in the top row of the project pane: the editor's toolbar. */
const editorToolbarButtons = () => {
  const panel = panelOf(SIMPLE_PANEL_ID_PROJECT);
  if (!panel) return [];
  const panelTop = panel.getBoundingClientRect().top;
  return Array.from(panel.querySelectorAll('button')).filter((button) => {
    const box = button.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && box.top - panelTop < EDITOR_TOOLBAR_HEIGHT_PX;
  });
};
const elementsOf = (element: Element | null | undefined) => (element ? [element] : []);

/** The controls a dialog has. */
const dialogControls = (dialog: Element) =>
  Array.from(
    dialog.querySelectorAll('button, input, [role="combobox"], [role="switch"], [role="checkbox"]'),
  ).filter((element) => {
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  });

/**
 * Home and Get resources during the tour: what finds and filters, above and below the list, and
 * Close. The rows' actions (Open, Get, Sync, Install) would change the window the tour is about.
 */
const findAndFilterControls = (dialog: Element) =>
  dialogControls(dialog).filter((element) => !element.closest('table'));

/**
 * Home during the tour: search, the type filter and clearing filters, and Close. Not the type
 * toggles, nor Get resources, which would open a second dialog over Home.
 */
const homeTourControls = (dialog: Element) =>
  findAndFilterControls(dialog).filter(
    (element) =>
      !element.hasAttribute('aria-pressed') &&
      !(element.getAttribute('role') === 'combobox' && element.textContent?.startsWith('Type')) &&
      !element.textContent?.trim().startsWith('Get resources'),
  );

/** The tour's notes on the dialogs its steps' controls open. */
const TOUR_DIALOGS = {
  home: {
    name: STRINGS.home,
    title: TOUR_STRINGS.homeDialogTitle,
    description: TOUR_STRINGS.homeDialogBody,
    getAllowed: homeTourControls,
  },
  getResources: {
    name: 'Get resources',
    title: TOUR_STRINGS.getResourcesDialogTitle,
    description: TOUR_STRINGS.getResourcesDialogBody,
    getAllowed: findAndFilterControls,
  },
  // Everything but saving: what saving shares with the team waits until after the tour.
  teamLayout: {
    name: 'Team layout',
    title: TOUR_STRINGS.teamLayoutDialogTitle,
    description: TOUR_STRINGS.teamLayoutDialogBody,
    getAllowed: (dialog: Element) =>
      dialogControls(dialog).filter(
        (element) =>
          !/^(Save|More ways to save)/.test(
            element.textContent?.trim() || element.getAttribute('aria-label') || '',
          ),
      ),
  },
} satisfies Record<string, TourDesignDialog>;

/** The label of the Help menu's tour entry (`%mainMenu_helpInfo_showTour%`). */
const SHOW_TOUR_MENU_LABEL = 'Show the tour';

/** The Help menu's "Show the tour" entry, while the menu is open. */
const showTourMenuEntry = () =>
  Array.from(document.querySelectorAll('[role="menuitem"]')).find(
    (element) => element.textContent?.trim() === SHOW_TOUR_MENU_LABEL,
  );

// The tour's menu openers, made once: a step's opener is what tells the tour a new menu is wanted.
const openHelpMenu = () => openMenubarMenu('Help');
const openSyncPopover = () => {
  const trigger = syncArea()?.querySelector('button');
  if (trigger instanceof HTMLElement) trigger.click();
};
const openUserMenu = () => {
  const trigger = userMenuTrigger();
  if (trigger instanceof HTMLElement) trigger.click();
};

/** About how much room each menu or picker a tour step can open takes, for placing the note. */
const HELP_MENU_SIZE = { width: 210, height: 140 };
const PROJECT_PICKER_SIZE = { width: 320, height: 330 };
const SCRIPTURE_LOCATION_SIZE = { width: 280, height: 340 };
const USER_MENU_SIZE = { width: 320, height: 260 };
const SYNC_POPOVER_SIZE = { width: 290, height: 200 };
/** The gap between a trigger and what it opens below it. */
const OPENED_GAP_PX = 4;

type Size = { width: number; height: number };
/** Room below a trigger, starting at its start edge: a menu or a picker's dropdown. */
const roomBelowStart = (size: Size) => (target: TourRect) => ({
  left: target.left,
  top: target.top + target.height + OPENED_GAP_PX,
  ...size,
});
/** Room below a trigger, centered on it: the book, chapter and verse control's popover. */
const roomBelowCenter = (size: Size) => (target: TourRect) => ({
  left: target.left + target.width / 2 - size.width / 2,
  top: target.top + target.height + OPENED_GAP_PX,
  ...size,
});
/** Room below a trigger, ending at its end edge: the user menu. */
const roomBelowEnd = (size: Size) => (target: TourRect) => ({
  left: target.left + target.width - size.width,
  top: target.top + target.height + OPENED_GAP_PX,
  ...size,
});

/** The Help step, which the note after skipping repeats with its own words. */
const HELP_TOUR_STEP: TourDesignStep = {
  id: 'help',
  getTarget: () => menubarTrigger('Help'),
  // The menu, and in it the entry that opens this tour again.
  getAllowed: () => [...elementsOf(menubarTrigger('Help')), ...elementsOf(showTourMenuEntry())],
  open: openHelpMenu,
  openedRoom: roomBelowStart(HELP_MENU_SIZE),
  side: 'right',
  title: TOUR_STRINGS.helpTitle,
  description: TOUR_STRINGS.helpBody,
};

const PARATEXT_9_IMPORTABLE = [
  { id: 'hnf', shortName: 'HNF', fullName: 'Hunde New Testament', kind: 'project' },
  { id: 'nnb', shortName: 'NNB', fullName: 'New Norwegian Bible — Working Draft', kind: 'project' },
  { id: 'mydraft', shortName: 'MYDRAFT', fullName: 'My Personal Draft', kind: 'project' },
  { id: 'esv', shortName: 'ESV', fullName: 'English Standard Version', kind: 'resource' },
  {
    id: 'niv11',
    shortName: 'NIV11',
    fullName: 'New International Version (2011)',
    kind: 'resource',
  },
] as const;

/** The title bar picker's label when the project name shrinks with the title bar. */
function renderTitleBarProjectName(selected: UnifiedItem | undefined) {
  return (
    selected && <TitleBarProjectName shortName={selected.shortName} fullName={selected.fullName} />
  );
}

/** A catalog item's new names: see `UnifiedDesignsApp`'s `renamedItems`. */
export type RenamedItems = Readonly<
  Record<string, Partial<Pick<UnifiedItem, 'shortName' | 'fullName' | 'language'>>>
>;

function withRenames(catalog: readonly UnifiedItem[], renamedItems: RenamedItems): UnifiedItem[] {
  return catalog.map((item) =>
    renamedItems[item.id] ? { ...item, ...renamedItems[item.id] } : item,
  );
}

/** Paratext ▸ Import from Paratext 9…: what Paratext 9 has on this computer, to copy across. */
function ImportFromParatext9Dialog({
  open,
  onClose,
  renamedItems = {},
}: {
  open: boolean;
  onClose: () => void;
  renamedItems?: RenamedItems;
}) {
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(
    () => new Set(PARATEXT_9_IMPORTABLE.map((item) => item.id)),
  );
  const toggle = (id: string) =>
    setSelectedIds((ids) => {
      const next = new Set(ids);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      {/* `sm:` because the dialog's own width limit is set at that breakpoint. */}
      <DialogContent className="tw:sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Import from Paratext 9</DialogTitle>
        </DialogHeader>
        {/* `min-w-0` lets the list shrink to the dialog, so long names truncate instead of widening
            the dialog's grid past its edge (and the footer's buttons with it). */}
        <ul className="tw:flex tw:min-w-0 tw:flex-col tw:rounded-lg tw:border tw:p-2">
          {PARATEXT_9_IMPORTABLE.map((importable) => {
            // Paratext 9's copy of a catalog project has the catalog id without its `p-`.
            const item = { ...importable, ...renamedItems[`p-${importable.id}`] };
            return (
              <li key={item.id}>
                <label
                  htmlFor={`import-p9-${item.id}`}
                  className="tw:flex tw:cursor-pointer tw:items-center tw:gap-2.5 tw:rounded-sm tw:px-1 tw:py-1 tw:text-sm tw:hover:bg-accent"
                >
                  <Checkbox
                    id={`import-p9-${item.id}`}
                    checked={selectedIds.has(item.id)}
                    onCheckedChange={() => toggle(item.id)}
                  />
                  {item.kind === 'project' ? (
                    <Paratext9Logo size={16} />
                  ) : (
                    <BookOpen size={15} className="tw:shrink-0" aria-hidden />
                  )}
                  <span className="tw:w-20 tw:shrink-0 tw:font-medium">{item.shortName}</span>
                  <span className="tw:min-w-0 tw:flex-1 tw:truncate tw:text-muted-foreground">
                    {item.fullName}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={selectedIds.size === 0}
            onClick={() => {
              sonner.success(`Imported ${selectedIds.size} from Paratext 9`);
              onClose();
            }}
          >
            Import {selectedIds.size}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type UnifiedDesignsAppProps = {
  /**
   * "More resources…" opens Get resources, whose rows have a separate "…" menu. `false` lists more
   * resources in the dropdown instead, and gives Home's rows split buttons. Defaults to `true`.
   */
  isMoreResourcesGetResources?: boolean;
  /** The team layout's Send/Receive fails, as when offline: the layout stays not sent. */
  isTeamLayoutSendFailing?: boolean;
  /** The window as first-run setup leaves it, instead of the sample computer's projects. */
  firstRun?: FirstRunHandoff;
  /** What the left column's text is called: "Base / model text" (default) or "Source text". */
  modelTextNaming?: ModelTextNaming;
  /** Starts the tour, at once or when this turns true (as the first-use story does at its end). */
  startTour?: boolean;
  /** The project the window opens on, unless first-run setup says otherwise. Defaults to NNB. */
  initialProjectId?: string;
  /**
   * New names for catalog items, by item id, for a story whose sample project is in another
   * language than the shared sample's. Paratext 9's copy in Import from Paratext 9 follows them.
   */
  renamedItems?: RenamedItems;
  /** The project the window opens on starts with no texts chosen, whatever the sample says. */
  isInitialProjectEmpty?: boolean;
  /**
   * The project the window opens on starts with texts the user picked for themselves, as a project
   * without a team layout after the user chose its texts (see `USER_PICKED_SELECTIONS`).
   */
  isInitialProjectUserPicked?: boolean;
  /**
   * A team layout that arrives for the open project, as after its administrator saved one and the
   * user synced: each new value is received once. The project has the team layout once every panel
   * it changes has applied it; until then, a postponed panel keeps the user's own layout, which
   * stays theirs to change.
   */
  arrivingTeamLayout?: TeamLayoutDesignResult;
  /** Projects on this computer beyond the sample's, listed first. */
  extraCatalogItems?: readonly UnifiedItem[];
  /**
   * The title bar's picker also marks the projects without a team layout whose panels show texts
   * the user picked, with the custom layout icon.
   */
  isCustomLayoutMarked?: boolean;
  /**
   * More settings for the Team layout dialog's first column, for the project with this id, and
   * whether they changed.
   */
  renderTeamLayoutDialogSettings?: (projectId: string) => ReactNode;
  hasTeamLayoutDialogSettingsChanges?: boolean;
  /** A team layout was saved for the project with this id. */
  onTeamLayoutSaved?: (projectId: string) => void;
  /**
   * Simple's pickers list only what the user added to them, kept in Home: see
   * `picker-list-concept.ts`.
   */
  isPickerListConcept?: boolean;
  /**
   * Simple's pickers list the team texts and the texts the user picked before, and find the rest by
   * searching: see `recent-texts-concept.ts`.
   */
  isRecentTextsConcept?: boolean;
  /**
   * Simple's pickers list the team texts and the texts the user picked for the current project, and
   * "More …" opens a Home with the same headings: see `recent-per-project-concept.ts`.
   */
  isRecentPerProjectConcept?: boolean;
  /**
   * The window starts in high visibility mode. The user menu's "High visibility" row switches it in
   * every story: see `high-visibility-mode.css.ts`.
   */
  isHighVisibility?: boolean;
  /**
   * Rearranges Simple's dock layout, as a design story that adds its own tabs or panels does. Runs
   * once per change of the function, so pass a stable one.
   */
  simpleLayoutTransform?: (dockbox: CurrentAppShellBox) => CurrentAppShellBox;
  /** Simple's project editor draws this instead of its mock chapter text. */
  projectEditorBody?: ReactNode;
  /** Design-story entries for the project editor's ☰ menu, and what runs when one is chosen. */
  projectEditorMenu?: ProjectEditorMenu;
  /**
   * The project editor's toolbar has its paragraph-style trigger. Off for a design story whose
   * project text shows paragraph styles itself.
   */
  hasProjectEditorParagraphStyle?: boolean;
  /**
   * Hides the project editor's toolbar, as while a design story shows content there that is not the
   * project text.
   */
  isProjectEditorToolbarHidden?: boolean;
  /**
   * The project editor shows read-only text, as a design story's chapter the user cannot edit: its
   * toolbar has no undo / redo, paragraph style or structure lock.
   */
  isProjectEditorReadOnly?: boolean;
  /** Design-story entries for the title bar's main menu, after the window's own. */
  extraMainMenuItems?: Localized<MenuItemContainingCommand>[];
  /** Runs for a main menu entry the window itself does not handle. */
  onMainMenuCommand?: (command: string) => void;
  /** See `CurrentAppToolbar`'s `afterMenusSlot`: shown right after the title bar's main menus. */
  titleBarAfterMenusSlot?: ReactNode;
  /** See `CurrentAppToolbar`'s `syncSlot`: shown in place of the Simple-mode Sync button. */
  titleBarSyncSlot?: ReactNode;
  /** See `CurrentAppToolbar`'s prop of the same name. */
  scrRefRequest?: SerializedVerseRef;
  /** See `CurrentAppToolbar`'s prop of the same name. */
  onScrRefChange?: (scrRef: SerializedVerseRef) => void;
  /** See `CurrentAppToolbar`'s prop of the same name. */
  isScrRefDisabled?: boolean;
  /** See `CurrentAppToolbar`'s prop of the same name. */
  scrRefDisabledReason?: string;
  /**
   * See `CurrentAppToolbar`'s prop of the same name. Replaces the bookmarked back/forward buttons
   * and the bookmark inside the book/chapter/verse control.
   */
  isHistoryInBookmarkMenu?: boolean;
  /**
   * Simple's title bar shortens the project name as it narrows: the full name is cut with an
   * ellipsis, then dropped to leave the short name alone (see `TitleBarProjectName`).
   */
  isTitleBarProjectNameShrinking?: boolean;
  /**
   * See `CurrentAppToolbar`'s prop of the same name. Like `isHistoryInBookmarkMenu`, replaces the
   * bookmarked back/forward buttons and the bookmark inside the book/chapter/verse control.
   */
  historySplitButton?: HistoryFavorites;
  /** See `CurrentAppToolbar`'s prop of the same name. */
  bookChapterControlComponent?: BookChapterControlComponent;
  /** See `CurrentAppToolbar`'s prop of the same name. */
  windowControlsOs?: WindowControlsOs;
  /** See `CurrentAppToolbar`'s prop of the same name. */
  onWindowClose?: () => void;
  /**
   * The books of the project or resource with a catalog id, undefined when not known. With it, the
   * title bar's book/chapter/verse control lists only a project's books: in Simple, the current
   * project's, with the other texts' books behind "Show more books"; in Power, those of the project
   * in the tab selected last. Every book without it.
   */
  getItemBookIds?: (itemId: string) => readonly string[] | undefined;
  /**
   * `false` hides Edit team layout everywhere it is offered (the editor toolbar, its View menu and
   * Home's row menus), as for a user whose role may not edit it. Offered by default.
   */
  isTeamLayoutEditable?: boolean;
  /** The project's last chapters and verses, where the reference control's steps stop. */
  scriptureBounds?: ScriptureBounds;
  /** Hands the caller the dock once it mounts, to activate tabs. */
  onDockReady?: (dock: DockLayout | undefined) => void;
};

/** What first-run setup put on this computer, and what it left syncing. */
export type FirstRunHandoff = {
  /** The project setup synced, which the window opens on; none when setup synced nothing. */
  openProjectId?: string;
  /** What is on this computer: the synced project, the texts its team uses, and any imports. */
  installedIds: readonly string[];
  /** Projects that keep syncing in the background, one after another. */
  backgroundIds: readonly string[];
  /** The user has no project on the Send/Receive server to get, as a new user not yet on a team. */
  hasNoServerProjects?: boolean;
};

/**
 * The catalog of a computer that has just been set up: only what setup put on it is installed;
 * every other project waits on the server, and every other resource is for download.
 */
function catalogAfterFirstRun(handoff: FirstRunHandoff): UnifiedItem[] {
  const installed = new Set(handoff.installedIds);
  const openedIso = new Date().toISOString();
  return FULL_CATALOG.flatMap((item): UnifiedItem[] => {
    const fresh = {
      ...item,
      isHidden: false,
      editedLocallyIso: undefined,
      editedOnServerIso: undefined,
      teamLayoutSavedIso: undefined,
      lastUsedIso: item.id === handoff.openProjectId ? openedIso : undefined,
    };
    if (installed.has(item.id))
      return [
        { ...fresh, status: item.type === 'Project' ? 'installedProject' : 'installedResource' },
      ];
    // A project created on the old computer alone did not come along.
    if (item.type === 'Project')
      return item.isLocalOnly || handoff.hasNoServerProjects
        ? []
        : [{ ...fresh, status: 'sharedNotInstalled' }];
    return [item.status.startsWith('installed') ? { ...fresh, status: 'dblNotInstalled' } : fresh];
  });
}

/** The current project id while none is open, as after a setup that synced nothing. */
const NO_PROJECT_ID = '';

/** How long a large resource left by setup (a guide) takes to download in the background. */
const BACKGROUND_RESOURCE_MS = 6000;

/** How long the window shows a project opening, as a project switch does. */
const OPENING_PROJECT_MS = 900;

/** Covers the dock, below the title bar, while the window opens a project. */
function OpeningProjectOverlay({
  hostRef,
  label,
}: {
  hostRef: RefObject<HTMLDivElement | null>;
  label: string;
}) {
  const [top, setTop] = useState(0);
  useLayoutEffect(() => {
    const host = hostRef.current;
    const dock = host?.querySelector('.dock-layout');
    if (host && dock) setTop(dock.getBoundingClientRect().top - host.getBoundingClientRect().top);
  }, [hostRef]);
  return (
    <div
      role="status"
      className="tw:absolute tw:inset-x-0 tw:bottom-0 tw:flex tw:items-center tw:justify-center tw:gap-2 tw:bg-background tw:text-sm tw:font-medium"
      style={{ top, zIndex: Z_INDEX_ABOVE_DOCK }}
    >
      <Spinner className="tw:size-4" />
      {label}
    </div>
  );
}

/**
 * The user menu's dots as this design has them, drawn from outside onto this branch's trigger: the
 * non-Production server dot (main's PT-4647, which this branch does not have yet) in the bottom end
 * corner in `--sidebar-ring`, and the registration dot, on the trigger and in the menu, in the
 * warning color. Both show at once when both apply.
 */
const NON_PRODUCTION_SERVER_DOT_CSS = `
[data-non-production-server='true'] [data-testid='user-profile-popover-trigger']::after {
  content: '';
  position: absolute;
  inset-inline-end: 0.25rem;
  bottom: 0.25rem;
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 9999px;
  background-color: var(--sidebar-ring);
  box-shadow: 0 0 0 2px var(--background);
}
[data-non-production-server='true'] [data-testid='user-profile-popover-trigger']:is(:hover, [aria-expanded='true'])::after {
  box-shadow: 0 0 0 2px var(--muted);
}
body [data-user-menu-design] [data-testid='user-profile-registration-dot'],
body [data-testid='user-profile-registration-warning-dot'],
body [data-testid='user-profile-action-registration-dot'] {
  background-color: var(--warning);
}`;

/**
 * The user menu's rows as this design lays them out, from outside the app's menu: Appearance's
 * label starts where the rows' labels do (past their icons: 8px padding, 14px icon, 8px gap, of
 * which its row already has the 8px), with a sun in the icons' place drawn in the label's color,
 * and a row's dot sits in its start padding, left of its icon and label, instead of at its end. The
 * registration row's dot shows only when the app draws it.
 */
const USER_MENU_ROWS_CSS = `
body div:has(> [role='group'] [data-testid='user-profile-appearance-light']) > span:first-child {
  position: relative;
  padding-inline-start: 23px;
}
body div:has(> [role='group'] [data-testid='user-profile-appearance-light']) > span:first-child::before {
  content: '';
  position: absolute;
  inset-inline-start: 0;
  top: 50%;
  width: 14px;
  height: 14px;
  transform: translateY(-50%);
  background-color: currentColor;
  mask: url("${lucideIconUrl(Sun)}") center / contain no-repeat;
}
body [data-testid='user-profile-action-registration'],
body [data-testid='user-profile-action-network'] {
  position: relative;
}
body [data-testid='user-profile-action-registration-dot'] {
  position: absolute;
  inset-inline-start: 1px;
  top: 50%;
  width: 6px;
  height: 6px;
  margin: 0;
  transform: translateY(-50%);
}`;

/** The Internet connectivity row's dot while the Test server is selected, as the trigger has. */
const USER_MENU_TEST_SERVER_DOT_CSS = `
body [data-testid='user-profile-action-network']::before {
  content: '';
  position: absolute;
  inset-inline-start: 1px;
  top: 50%;
  width: 6px;
  height: 6px;
  border-radius: 9999px;
  background-color: var(--sidebar-ring);
  transform: translateY(-50%);
}`;

/** The user menu header's name when there is no registered name, and what this design calls it. */
const USER_MENU_DEFAULT_NAME_KEY = '%userProfile_header_defaultName%';
const USER_MENU_DEFAULT_NAME = 'User menu';

/** The registered user the story's valid registration belongs to. */
const STORY_REGISTRATION = {
  name: 'Max Mustermann',
  code: '',
  email: '',
  supporterName: '',
};

export function UnifiedDesignsApp({
  isMoreResourcesGetResources = true,
  isTeamLayoutSendFailing = false,
  firstRun,
  modelTextNaming = 'baseModel',
  startTour = false,
  initialProjectId = 'p-nnb',
  renamedItems,
  isInitialProjectEmpty = false,
  isInitialProjectUserPicked = false,
  arrivingTeamLayout,
  extraCatalogItems,
  isCustomLayoutMarked = false,
  renderTeamLayoutDialogSettings,
  hasTeamLayoutDialogSettingsChanges,
  onTeamLayoutSaved,
  isPickerListConcept = false,
  isRecentTextsConcept = false,
  isRecentPerProjectConcept = false,
  isHighVisibility = false,
  simpleLayoutTransform,
  projectEditorBody,
  extraMainMenuItems,
  onMainMenuCommand,
  titleBarAfterMenusSlot,
  titleBarSyncSlot,
  scrRefRequest,
  onScrRefChange,
  isScrRefDisabled,
  scrRefDisabledReason,
  isHistoryInBookmarkMenu = false,
  isTitleBarProjectNameShrinking = false,
  historySplitButton,
  bookChapterControlComponent,
  windowControlsOs,
  onWindowClose,
  getItemBookIds,
  isTeamLayoutEditable = true,
  scriptureBounds,
  projectEditorMenu,
  hasProjectEditorParagraphStyle = true,
  isProjectEditorToolbarHidden = false,
  isProjectEditorReadOnly = false,
  onDockReady,
}: UnifiedDesignsAppProps) {
  const mainMenuItems = useMemo(
    () => (extraMainMenuItems ? [...IMPORT_MENU_ITEMS, ...extraMainMenuItems] : IMPORT_MENU_ITEMS),
    [extraMainMenuItems],
  );
  const layouts = useMemo<Record<InterfaceMode, CurrentAppShellLayout>>(
    () =>
      simpleLayoutTransform
        ? {
            ...UNIFIED_LAYOUTS,
            simple: { dockbox: simpleLayoutTransform(UNIFIED_LAYOUTS.simple.dockbox) },
          }
        : UNIFIED_LAYOUTS,
    [simpleLayoutTransform],
  );
  const [isHighVisibilityOn, setIsHighVisibilityOn] = useState(isHighVisibility);
  useEffect(() => setIsHighVisibilityOn(isHighVisibility), [isHighVisibility]);
  useHighVisibility(isHighVisibilityOn);
  // The user menu's header calls itself "User menu", as its toolbar button does, when there is no
  // registered name to show. Applied while the window is mounted, and put back after.
  const [originalUserMenuDefaultName] = useState(() => {
    const strings = getLocalizationMap();
    const original = strings[USER_MENU_DEFAULT_NAME_KEY];
    strings[USER_MENU_DEFAULT_NAME_KEY] = USER_MENU_DEFAULT_NAME;
    return original;
  });
  useEffect(
    () => () => {
      getLocalizationMap()[USER_MENU_DEFAULT_NAME_KEY] = originalUserMenuDefaultName;
    },
    [originalUserMenuDefaultName],
  );
  // The tour, started by the story or from Help ▸ Show the tour; a new key starts it over.
  const [tourRun, setTourRun] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (startTour) setTourRun((run) => (run ?? 0) + 1);
  }, [startTour]);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const handleMainMenuCommand = useCallback(
    (command: string) => {
      if (command === SHOW_TOUR_COMMAND) setTourRun((run) => (run ?? 0) + 1);
      else if (command === IMPORT_COMMAND) setIsImportOpen(true);
      else onMainMenuCommand?.(command);
    },
    [onMainMenuCommand],
  );
  // The default story keeps the split button; the Get resources one gives rows a separate "…" menu.
  const isRowMenuSeparate = isMoreResourcesGetResources;
  const [interfaceMode, setInterfaceMode] = useState<InterfaceMode>('simple');
  // Read once: setup's handoff describes the moment the window opened.
  const [startCatalog] = useState(() => {
    const afterSetup = firstRun ? catalogAfterFirstRun(firstRun) : undefined;
    const catalog = extraCatalogItems
      ? [...extraCatalogItems, ...(afterSetup ?? FULL_CATALOG)]
      : afterSetup;
    return renamedItems ? withRenames(catalog ?? FULL_CATALOG, renamedItems) : catalog;
  });
  const fullCatalog = useUnifiedCatalog(startCatalog);
  // Without a valid registration the user administers nothing: every project shows as a member's,
  // so nothing offers a team layout. "Registration information" in the user menu toggles it.
  const registrationValidity = useSyncExternalStore(
    subscribeToRegistrationValidity,
    getRegistrationValidity,
  );
  const isRegistered = registrationValidity !== 'invalid';
  const catalog = useMemo<UnifiedCatalog>(
    () =>
      isRegistered
        ? fullCatalog
        : {
            ...fullCatalog,
            items: fullCatalog.items.map((item) =>
              item.isAdmin ? { ...item, isAdmin: false } : item,
            ),
          },
    [fullCatalog, isRegistered],
  );
  // After setup, what it left for later downloads in the background, one after another, in one
  // toast; Home and the pickers show each one getting, and list it once it has arrived. Large
  // resources (guides) take longer than projects.
  const hasStartedBackgroundRef = useRef(false);
  const { applyAction, setTeamResources } = fullCatalog;
  useEffect(() => {
    if (!firstRun || !startCatalog || hasStartedBackgroundRef.current) return;
    hasStartedBackgroundRef.current = true;
    // The model text first, then the other Bible texts, then commentaries, then the rest: each
    // panel fills as soon as what it shows has arrived.
    const startModelTextId = firstRun.openProjectId
      ? initialSelections(firstRun.openProjectId).modelTextId
      : undefined;
    const rank = (item: UnifiedItem) => {
      if (item.id === startModelTextId) return 0;
      if (isBibleText(item)) return 1;
      return item.type === 'CommentaryResource' ? 2 : 3;
    };
    const others = firstRun.backgroundIds
      .map((id) => startCatalog.find((item) => item.id === id))
      .filter((item): item is UnifiedItem => item !== undefined)
      .sort((a, b) => rank(a) - rank(b));
    if (others.length === 0) return;
    const names = others.map((item) => item.shortName).join(', ');
    const toastId = 'first-run-background';
    const syncAll = async () => {
      for (let index = 0; index < others.length; index += 1) {
        const item = others[index];
        // The toast names only what is still to come.
        const remaining = others
          .slice(index)
          .map((entry) => entry.shortName)
          .join(', ');
        sonner.loading(STRINGS.gettingInBackground.replace('{names}', remaining), {
          id: toastId,
        });
        // One after another, so each finishes before the next starts.
        // eslint-disable-next-line no-await-in-loop
        await applyAction(item, {
          kind: 'get',
          durationMs: item.type === 'Project' ? undefined : BACKGROUND_RESOURCE_MS,
        });
      }
      sonner.success(
        (others.length === 1 ? STRINGS.readyOne : STRINGS.readyMany).replace('{names}', names),
        { id: toastId },
      );
    };
    syncAll();
  }, [firstRun, startCatalog, applyAction]);
  // Setup that synced nothing leaves no project open: the window shows its empty states.
  const [currentProjectId, setCurrentProjectIdNow] = useState<string>(
    firstRun ? (firstRun.openProjectId ?? NO_PROJECT_ID) : initialProjectId,
  );
  // Switching projects shows the opening screen in the same render as the switch, so the old
  // project's panels never show with the new one's name.
  const [openingProjectName, setOpeningProjectName] = useState<string>();
  const setCurrentProjectId = useCallback(
    (projectId: string) => {
      if (projectId !== currentProjectId)
        setOpeningProjectName(
          renamedItems?.[projectId]?.shortName ??
            FULL_CATALOG.find((item) => item.id === projectId)?.shortName ??
            projectId,
        );
      setCurrentProjectIdNow(projectId);
    },
    [currentProjectId, renamedItems],
  );
  useEffect(() => {
    if (!openingProjectName) return undefined;
    const timeout = setTimeout(() => setOpeningProjectName(undefined), OPENING_PROJECT_MS);
    return () => clearTimeout(timeout);
  }, [openingProjectName]);
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const windowRef = useRef<HTMLDivElement>(null);
  // What each project's panels show, kept per project as the app keeps it in project settings.
  const [selectionsByProject, setSelectionsByProject] = useState<Record<string, PanelSelections>>(
    {},
  );
  // After setup, a panel starts on its sample text only if setup put that text on this computer,
  // or left it downloading in the background.
  const startSelections = useCallback(
    (projectId: string): PanelSelections => {
      if (isInitialProjectEmpty && projectId === initialProjectId) return NO_SELECTIONS;
      if (isInitialProjectUserPicked && projectId === initialProjectId)
        return USER_PICKED_SELECTIONS;
      const selections = initialSelections(projectId);
      if (!startCatalog) return selections;
      const installedIds = new Set([
        ...startCatalog
          .filter((item) => item.status.startsWith('installed'))
          .map((item) => item.id),
        ...(firstRun?.backgroundIds ?? []),
      ]);
      const keep = (id: string | undefined) => (id && installedIds.has(id) ? id : undefined);
      return {
        modelTextId: keep(selections.modelTextId),
        bibleTextId: keep(selections.bibleTextId),
        commentaryId: keep(selections.commentaryId),
        collectionIds: selections.collectionIds.filter((id) => installedIds.has(id)),
        removedTeamCommentaryIds: selections.removedTeamCommentaryIds,
      };
    },
    [startCatalog, firstRun, isInitialProjectEmpty, isInitialProjectUserPicked, initialProjectId],
  );
  const selections = selectionsByProject[currentProjectId] ?? startSelections(currentProjectId);
  // Projects without a team layout whose panels show texts the user picked: their custom layouts.
  const customLayoutProjectIds = useMemo(() => {
    if (!isCustomLayoutMarked) return undefined;
    const hasPicks = (picked: PanelSelections) =>
      !!picked.modelTextId ||
      !!picked.bibleTextId ||
      !!picked.commentaryId ||
      picked.collectionIds.length > 0;
    return new Set(
      catalog.items
        .filter(
          (item) =>
            item.type === 'Project' &&
            !item.hasTeamLayout &&
            hasPicks(selectionsByProject[item.id] ?? startSelections(item.id)),
        )
        .map((item) => item.id),
    );
  }, [isCustomLayoutMarked, catalog.items, selectionsByProject, startSelections]);
  const { modelTextId, bibleTextId, commentaryId, collectionIds, removedTeamCommentaryIds } =
    selections;
  const updateSelections = useCallback(
    (projectId: string, update: (current: PanelSelections) => Partial<PanelSelections>) =>
      setSelectionsByProject((byProject) => {
        const current = byProject[projectId] ?? startSelections(projectId);
        return { ...byProject, [projectId]: { ...current, ...update(current) } };
      }),
    [startSelections],
  );
  const setModelTextId = useCallback(
    (id: string | undefined) => updateSelections(currentProjectId, () => ({ modelTextId: id })),
    [updateSelections, currentProjectId],
  );
  const setBibleTextId = useCallback(
    (id: string) => updateSelections(currentProjectId, () => ({ bibleTextId: id })),
    [updateSelections, currentProjectId],
  );
  const setCommentaryId = useCallback(
    (id: string) => updateSelections(currentProjectId, () => ({ commentaryId: id })),
    [updateSelections, currentProjectId],
  );
  const setCollectionIds = useCallback(
    (update: (prev: string[]) => string[]) =>
      updateSelections(currentProjectId, (current) => ({
        collectionIds: update(current.collectionIds),
      })),
    [updateSelections, currentProjectId],
  );
  const setRemovedTeamCommentaryIds = useCallback(
    (ids: string[]) =>
      updateSelections(currentProjectId, () => ({ removedTeamCommentaryIds: ids })),
    [updateSelections, currentProjectId],
  );
  // Team layouts that arrived and change what a project's panels show, until applied.
  const [arrivalsByProject, setArrivalsByProject] = useState<Record<string, LayoutArrivals>>({});
  const layoutArrivals = arrivalsByProject[currentProjectId] ?? NO_LAYOUT_ARRIVALS;
  const receiveTeamLayout = useCallback(
    (projectId: string, layout: TeamLayoutDesignResult, isPostponed: boolean) => {
      const arrivals = layoutArrivalsFor(
        selectionsByProject[projectId] ?? startSelections(projectId),
        layout,
        isPostponed,
      );
      // A panel that showed nothing simply takes the layout's text: there is nothing to replace,
      // so nothing to ask about. Only a panel whose text would change asks first.
      const filled: Partial<PanelSelections> = {};
      const asking: LayoutArrivals = {};
      LAYOUT_PANELS.forEach((panel) => {
        const arrival = arrivals[panel];
        if (!arrival) return;
        if (arrival.fromId === undefined) filled[SELECTION_OF_PANEL[panel]] = arrival.toId;
        else asking[panel] = arrival;
      });
      updateSelections(projectId, () => filled);
      setArrivalsByProject((byProject) => ({ ...byProject, [projectId]: asking }));
    },
    [selectionsByProject, updateSelections, startSelections],
  );
  const applyLayoutArrival = useCallback(
    (panel: LayoutPanel) => {
      const arrival = layoutArrivals[panel];
      if (!arrival) return;
      updateSelections(currentProjectId, () => ({ [SELECTION_OF_PANEL[panel]]: arrival.toId }));
      setArrivalsByProject((byProject) => {
        const rest = Object.fromEntries(
          Object.entries(byProject[currentProjectId] ?? {}).filter(([key]) => key !== panel),
        );
        return { ...byProject, [currentProjectId]: rest };
      });
    },
    [layoutArrivals, updateSelections, currentProjectId],
  );
  const postponeLayoutArrival = useCallback(
    (panel: LayoutPanel) =>
      setArrivalsByProject((byProject) => {
        const arrivals = byProject[currentProjectId] ?? {};
        const arrival = arrivals[panel];
        if (!arrival) return byProject;
        return {
          ...byProject,
          [currentProjectId]: { ...arrivals, [panel]: { ...arrival, isPostponed: true } },
        };
      }),
    [currentProjectId],
  );
  const receivedTeamLayoutRef = useRef<TeamLayoutDesignResult | undefined>(undefined);
  // Arrived team layouts not yet applied in every panel they change, by project.
  const [unappliedTeamLayouts, setUnappliedTeamLayouts] = useState<
    Readonly<Record<string, TeamLayoutDesignResult>>
  >({});
  useEffect(() => {
    if (!arrivingTeamLayout || receivedTeamLayoutRef.current === arrivingTeamLayout) return;
    receivedTeamLayoutRef.current = arrivingTeamLayout;
    receiveTeamLayout(currentProjectId, arrivingTeamLayout, false);
    setUnappliedTeamLayouts((byProject) => ({
      ...byProject,
      [currentProjectId]: arrivingTeamLayout,
    }));
  }, [arrivingTeamLayout, receiveTeamLayout, currentProjectId]);
  // Once no panel still asks, or waits for the next sync, the project has the team layout.
  useEffect(() => {
    const applied = Object.keys(unappliedTeamLayouts).filter(
      (projectId) => Object.keys(arrivalsByProject[projectId] ?? {}).length === 0,
    );
    if (applied.length === 0) return;
    applied.forEach((projectId) => {
      const layout = unappliedTeamLayouts[projectId];
      // The lists are what makes a resource a team resource, as when an administrator saves.
      setTeamResources(projectId, [...layout.scriptureIds, ...layout.commentaryIds]);
    });
    setUnappliedTeamLayouts((byProject) =>
      Object.fromEntries(
        Object.entries(byProject).filter(([projectId]) => !applied.includes(projectId)),
      ),
    );
  }, [unappliedTeamLayouts, arrivalsByProject, setTeamResources]);
  // A sync of a project brings back the layout changes postponed until it.
  const previousInFlightIdsRef = useRef(catalog.inFlightIds);
  useEffect(() => {
    const finished = previousInFlightIdsRef.current.filter(
      (id) => !catalog.inFlightIds.includes(id),
    );
    previousInFlightIdsRef.current = catalog.inFlightIds;
    if (finished.length === 0) return;
    setArrivalsByProject((byProject) => {
      const next = { ...byProject };
      finished.forEach((projectId) => {
        const arrivals = next[projectId];
        if (!arrivals) return;
        next[projectId] = Object.fromEntries(
          Object.entries(arrivals).map(([panel, arrival]) => [
            panel,
            { ...arrival, isPostponed: false },
          ]),
        );
      });
      return next;
    });
  }, [catalog.inFlightIds]);
  const [isHomeOpen, setIsHomeOpen] = useState(false);
  const [isDownloadOverlayOpen, setIsDownloadOverlayOpen] = useState(false);
  // Home and Get resources always start without a search: a picker's search stays in the picker.
  // Picker list concept: the resource picker that opened Home, which then picks for its panel or
  // keeps the picker list.
  const [pickerListHome, setPickerListHome] = useState<PickerListHome>();
  // Recent per project concept: the resource picker whose "More …" opened Home.
  const [recentPerProjectHome, setRecentPerProjectHome] = useState<RecentPerProjectPicker>();
  const openHome = useCallback(() => {
    setPickerListHome(undefined);
    setRecentPerProjectHome(undefined);
    setIsHomeOpen(true);
  }, []);
  const openHomeForRecentPerProject = useCallback((picker: RecentPerProjectPicker) => {
    setRecentPerProjectHome(picker);
    setIsHomeOpen(true);
  }, []);
  const openHomeForPickerList = useCallback((home: PickerListHome) => {
    setPickerListHome(home);
    setIsHomeOpen(true);
  }, []);
  useEffect(() => {
    if (isHomeOpen) return;
    setPickerListHome(undefined);
    setRecentPerProjectHome(undefined);
  }, [isHomeOpen]);
  const openOverlay = useCallback(() => setIsDownloadOverlayOpen(true), []);
  const [isTitleBarPickerOpen, setIsTitleBarPickerOpen] = useState(false);
  const pickerThenHomeTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(pickerThenHomeTimeout.current), []);
  const openProjectPickerThenHome = useCallback(() => {
    setIsTitleBarPickerOpen(true);
    clearTimeout(pickerThenHomeTimeout.current);
    pickerThenHomeTimeout.current = setTimeout(() => {
      setIsTitleBarPickerOpen(false);
      openHome();
    }, PICKER_BEFORE_HOME_MS);
  }, [openHome]);

  // The user menu, for trying out its dots: clicking "Internet connectivity" switches between
  // the Production server and a test one (the non-Production dot), and clicking "Registration
  // information" toggles the registration as missing (the registration dot).
  const [selectedServer, setSelectedServer] = useState<'Production' | 'Test'>('Production');
  const internetSettings = useMemo<InternetSettingsMock>(
    () => ({
      isProviderRegistered: true,
      value: { ...DEFAULT_INTERNET_SETTINGS, permittedInternetUse: 'Enabled', selectedServer },
      isLoading: false,
    }),
    [selectedServer],
  );
  useEffect(() => {
    setCommandServiceMock((command) => {
      if (
        command === 'paratextRegistration.showInternetSettings' ||
        command === 'paratextRegistration.showInternetSettingsWithServerSelection'
      )
        setSelectedServer((server) => (server === 'Production' ? 'Test' : 'Production'));
      if (command === 'paratextRegistration.showParatextRegistration')
        publishRegistrationValidity(getRegistrationValidity() === 'invalid' ? 'valid' : 'invalid');
      // The user menu's header names the registered user; without a registration it has no name.
      if (command === 'paratextRegistration.getParatextRegistrationData')
        return getRegistrationValidity() === 'invalid' ? undefined : STORY_REGISTRATION;
      return undefined;
    });
    return () => resetCommandServiceMock();
  }, []);
  // What Get resources was opened for, if anything: from the model text column its rows offer
  // "Use in left column", from the text collection "Use in text collection".
  const [overlayPurpose, setOverlayPurpose] = useState<OverlayPurpose>();
  const [hoveredOpenRow, setHoveredOpenRow] = useState<HoveredOpenRow | undefined>(undefined);
  // The tab an entry in Home's open tabs list stands for, while the entry is hovered or focused.
  const [hoveredTabId, setHoveredTabId] = useState<string | undefined>(undefined);
  const [isTeamLayoutOpen, setIsTeamLayoutOpen] = useState(false);
  // The project whose team layout the dialog edits: the current one from the editor's toolbar, any
  // administered one from Home's menu.
  const [teamLayoutProjectId, setTeamLayoutProjectId] = useState<string>();
  // What Get resources offers when the Team layout dialog opened it.
  const [teamLayoutUse, setTeamLayoutUse] = useState<TeamLayoutUseAction>();
  // What this visit to Get resources has used, so a row reads "In …" as soon as it is used.
  const [teamLayoutUsedIds, setTeamLayoutUsedIds] = useState<ReadonlySet<string>>(new Set());
  const currentProject = catalog.items.find((item) => item.id === currentProjectId);
  const pickerListState = usePickerListState(currentProject, modelTextId, openHomeForPickerList);
  const pickerList = isPickerListConcept ? pickerListState : undefined;
  const homePickerList = pickerListHome ? pickerList : undefined;
  const recentTextsState = useRecentTextsState();
  // Simple only: Power's pickers keep their own groupings.
  const recentTexts =
    isRecentTextsConcept && interfaceMode === 'simple' ? recentTextsState : undefined;
  const recentPerProjectState = useRecentPerProjectState(
    currentProject?.id,
    openHomeForRecentPerProject,
  );
  // Simple only, as above.
  const recentPerProject =
    isRecentPerProjectConcept && interfaceMode === 'simple' ? recentPerProjectState : undefined;
  // The tour's notes. The base / model text one says what this project's left column holds: a
  // team layout's text, the user's own, or nothing yet, which an administrator can set for the team.
  const tourModelTextName = catalog.items.find((item) => item.id === modelTextId)?.shortName;
  const tourModelTextBody = (() => {
    if (!currentProject) return renameModelText(TOUR_STRINGS.modelTextNoProject, modelTextNaming);
    const projectName = currentProject.shortName;
    let body: string = TOUR_STRINGS.modelTextPick;
    if (tourModelTextName)
      body = currentProject?.hasTeamLayout ? TOUR_STRINGS.modelTextTeam : TOUR_STRINGS.modelTextOwn;
    else if (canStartTeamLayout(currentProject)) body = TOUR_STRINGS.modelTextAdmin;
    return renameModelText(
      body.replace('{name}', tourModelTextName ?? '').replace('{project}', projectName),
      modelTextNaming,
    );
  })();
  const tourSteps: TourDesignStep[] = [
    { id: 'welcome', title: TOUR_STRINGS.welcomeTitle, description: TOUR_STRINGS.welcomeBody },
    {
      id: 'projectPicker',
      getTarget: projectPickerTrigger,
      // The picker, and its way to Home once it is open.
      getAllowed: () => [
        ...elementsOf(projectPickerTrigger()),
        ...elementsOf(document.querySelector('[data-testid="project-selector-footer-action"]')),
      ],
      openedRoom: roomBelowStart(PROJECT_PICKER_SIZE),
      // More projects… opens Home.
      dialogs: [TOUR_DIALOGS.home],
      side: 'right',
      title: TOUR_STRINGS.projectPickerTitle,
      description: (() => {
        if (currentProject) return TOUR_STRINGS.projectPickerBody;
        return catalog.items.some((item) => item.type === 'Project')
          ? TOUR_STRINGS.projectPickerNoProject
          : TOUR_STRINGS.projectPickerNoServerProject;
      })(),
    },
    {
      id: 'scriptureLocation',
      getTarget: scriptureLocationTrigger,
      getAllowed: () => elementsOf(scriptureLocationTrigger()),
      openedRoom: roomBelowCenter(SCRIPTURE_LOCATION_SIZE),
      side: 'right',
      title: TOUR_STRINGS.scriptureLocationTitle,
      description: TOUR_STRINGS.scriptureLocationBody,
    },
    {
      id: 'modelText',
      getTarget: () => panelOf(SIMPLE_PANEL_ID_MODEL_TEXT),
      // With no text, the buttons that pick one (or set the team's); the empty picker above them
      // is left unmarked. With a text, its picker, to change it.
      getAllowed: () => {
        // A text to follow needs a project first.
        if (!currentProject) return [];
        const panel = panelOf(SIMPLE_PANEL_ID_MODEL_TEXT);
        const emptyStateButtons = Array.from(
          panel?.querySelectorAll('[data-slot="empty"] button') ?? [],
        );
        if (emptyStateButtons.length > 0) return emptyStateButtons;
        return Array.from(panel?.querySelectorAll('button[role="combobox"]') ?? []);
      },
      title: renameModelText(TOUR_STRINGS.modelTextTitle, modelTextNaming),
      description: tourModelTextBody,
      // The picker's More resources… and the empty state's buttons open Get resources.
      dialogs: currentProject ? [TOUR_DIALOGS.getResources] : undefined,
      side: 'right',
    },
    {
      id: 'projectText',
      getTarget: () => panelOf(SIMPLE_PANEL_ID_PROJECT),
      // From the editor's toolbar: the Project menu (to look in), the team layout button and the
      // structure lock. Their tooltips show.
      // With no project, the panel's way to get one: Get projects in Home.
      getAllowed: () =>
        !currentProject
          ? Array.from(
              panelOf(SIMPLE_PANEL_ID_PROJECT)?.querySelectorAll('[data-slot="empty"] button') ??
                [],
            )
          : editorToolbarButtons().filter((button) =>
              EDITOR_TOUR_CONTROLS.some((label) =>
                button.getAttribute('aria-label')?.startsWith(label),
              ),
            ),
      // The toolbar's other buttons (Undo, Redo, Paragraph style) show their tooltips only.
      getHoverable: () =>
        editorToolbarButtons().filter(
          (button) =>
            !EDITOR_TOUR_CONTROLS.some((label) =>
              button.getAttribute('aria-label')?.startsWith(label),
            ),
        ),
      // The Project menu opens, but its entries are only shown. The team layout dialog is tried,
      // and Get resources from its pickers.
      isShownOnly: (surface) => !!surface.querySelector('[role="menu"]'),
      dialogs: currentProject
        ? [TOUR_DIALOGS.teamLayout, TOUR_DIALOGS.getResources]
        : [TOUR_DIALOGS.home],
      title: TOUR_STRINGS.projectTextTitle,
      description: currentProject
        ? TOUR_STRINGS.projectTextBody
        : TOUR_STRINGS.projectTextNoProject,
      side: 'left',
    },
    {
      id: 'tools',
      getTarget: () => panelOf(SIMPLE_PANEL_ID_RESOURCES),
      // Its tabs: each shows one of the tools and resources.
      getAllowed: () =>
        Array.from(panelOf(SIMPLE_PANEL_ID_RESOURCES)?.querySelectorAll('.dock-tab') ?? []),
      title: TOUR_STRINGS.toolsTitle,
      description: (
        <>
          <p>{TOUR_STRINGS.toolsIntro}</p>
          <ul className="tw:mt-1 tw:list-disc tw:ps-5">
            {TOUR_STRINGS.tools.map((tool) => (
              <li key={tool}>{tool}</li>
            ))}
          </ul>
        </>
      ),
      side: 'left',
    },
    {
      id: 'sync',
      getTarget: syncArea,
      getAllowed: () => Array.from(syncArea()?.querySelectorAll('button') ?? []),
      // Opens the sync popover, with the note left of it, where it stays as the popover opens.
      open: openSyncPopover,
      openedRoom: roomBelowEnd(SYNC_POPOVER_SIZE),
      side: 'left',
      title: TOUR_STRINGS.syncTitle,
      description: TOUR_STRINGS.syncBody,
    },
    {
      id: 'profile',
      getTarget: userMenuTrigger,
      getAllowed: () => elementsOf(userMenuTrigger()),
      open: openUserMenu,
      openedRoom: roomBelowEnd(USER_MENU_SIZE),
      // Its settings would change the window the tour is about, so the menu is only shown.
      isShownOnly: () => true,
      side: 'left',
      title: TOUR_STRINGS.profileTitle,
      description: TOUR_STRINGS.profileBody,
    },
    // Last: where help is, and where this tour opens again.
    HELP_TOUR_STEP,
  ];
  const tourAfterSkipStep: TourDesignStep = {
    ...HELP_TOUR_STEP,
    id: 'afterSkip',
    title: TOUR_STRINGS.afterSkipTitle,
    description: TOUR_STRINGS.afterSkipBody,
  };
  const teamLayoutProject = catalog.items.find((item) => item.id === teamLayoutProjectId);
  const openTeamLayout = (projectId: string) => {
    setTeamLayoutProjectId(projectId);
    setIsTeamLayoutOpen(true);
  };

  // The pickers search items not on this computer too, so they need the whole catalog, not the
  // first page Home starts from.
  const { hasMore, fetchMore } = catalog;
  useEffect(() => {
    if (hasMore) fetchMore();
  }, [hasMore, fetchMore]);

  // The window's dock, for opening and activating tabs from Home.
  const dockRef = useRef<DockLayout | undefined>(undefined);
  // The tabs open now, and which of them Home's "N Open" badges list: each stands for a project or
  // resource, as an editor or a tool. Tabs opened from Home are added as they open.
  const trackedTabs = useRef(new Map(INITIAL_TRACKED_TABS));
  const [openTabIds, setOpenTabIds] = useState<ReadonlySet<string>>(() => new Set());
  const handleDockReady = useCallback(
    (dock: DockLayout | undefined) => {
      dockRef.current = dock;
      onDockReady?.(dock);
      if (dock) setOpenTabIds(tabIdsInLayout(dock.getLayout()));
    },
    [onDockReady],
  );
  const handleLayoutChange = useCallback(
    (layout: LayoutBase) => setOpenTabIds(tabIdsInLayout(layout)),
    [],
  );

  // Power: the project of the editor or resource tab selected last. A tool tab (Find, Comments)
  // keeps the project before it, as a tool works on the text the user was in.
  const [powerProjectItemId, setPowerProjectItemId] = useState<string>(
    POWER_EDITOR_TABS[0].projectId,
  );
  useEffect(() => {
    if (interfaceMode !== 'power' || !getItemBookIds) return undefined;
    let frame = 0;
    const handleSelect = (event: Event) => {
      const panel =
        event.target instanceof Element
          ? event.target.closest('.dock-panel[data-dockid]')
          : undefined;
      const panelId = panel?.getAttribute('data-dockid');
      if (!panelId) return;
      // After rc-dock has handled the click, so a clicked tab is already the panel's active one.
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const found = dockRef.current?.find(panelId);
        const activeId = found && 'activeId' in found ? found.activeId : undefined;
        const tab = activeId ? trackedTabs.current.get(activeId) : undefined;
        if (tab?.kind === 'editor') setPowerProjectItemId(tab.itemId);
      });
    };
    document.addEventListener('pointerdown', handleSelect, true);
    document.addEventListener('focusin', handleSelect, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', handleSelect, true);
      document.removeEventListener('focusin', handleSelect, true);
    };
  }, [interfaceMode, getItemBookIds]);
  const bookChapterControlBookIds = useMemo<BookChapterControlBookIds | undefined>(() => {
    if (!getItemBookIds) return undefined;
    const isPower = interfaceMode === 'power';
    const projectBookIds = getItemBookIds(isPower ? powerProjectItemId : currentProjectId);
    if (!projectBookIds) return undefined;
    if (isPower) return { projectBookIds, bounds: scriptureBounds };
    const moreBookIds = new Set(catalog.items.flatMap((item) => getItemBookIds(item.id) ?? []));
    projectBookIds.forEach((bookId) => moreBookIds.delete(bookId));
    return { projectBookIds, moreBookIds: [...moreBookIds], bounds: scriptureBounds };
  }, [
    getItemBookIds,
    scriptureBounds,
    interfaceMode,
    powerProjectItemId,
    currentProjectId,
    catalog.items,
  ]);
  const openTabsFor = (item: UnifiedItem): HomeOpenTab[] =>
    [...openTabIds]
      .flatMap((id) => {
        const tab = trackedTabs.current.get(id);
        return tab?.itemId === item.id ? [{ id, label: tab.label, kind: tab.kind }] : [];
      })
      .sort((a, b) => Number(a.kind === 'tool') - Number(b.kind === 'tool'));
  // From Home's open tabs list: the tab comes to the front and Home, done with, closes.
  const goToTab = (tabId: string) => {
    const dock = dockRef.current;
    const tab = dock?.find(tabId);
    // rc-dock's `front` takes no target, and its API spells that `null`.
    // eslint-disable-next-line no-null/no-null
    if (dock && tab && 'title' in tab) dock.dockMove(tab, null, 'front');
    setHoveredTabId(undefined);
    setIsHomeOpen(false);
  };
  const openedTabCount = useRef(0);

  // Simple: a resource opens in the panel for its kind — Bible texts, Commentaries, or the Text
  // collection for any other resource — and that panel's tab comes to the front.
  const showResourceInPanel = (item: UnifiedItem) => {
    let webViewType = TEXT_COLLECTION_WEB_VIEW_TYPE;
    if (item.type === 'ScriptureResource') {
      setBibleTextId(item.id);
      webViewType = BIBLE_TEXTS_WEB_VIEW_TYPE;
    } else if (item.type === 'CommentaryResource') {
      setCommentaryId(item.id);
      webViewType = COMMENTARIES_WEB_VIEW_TYPE;
    } else setCollectionIds((ids) => (ids.includes(item.id) ? ids : [...ids, item.id]));
    const dock = dockRef.current;
    const tabId = findTabId(layouts.simple.dockbox, webViewType);
    const tab = tabId ? dock?.find(tabId) : undefined;
    // rc-dock's `front` takes no target, and its API spells that `null`.
    // eslint-disable-next-line no-null/no-null
    if (dock && tab && 'title' in tab) dock.dockMove(tab, null, 'front');
  };
  // Power: a project or resource opens in a new tab beside the editors.
  const openInNewTab = (item: UnifiedItem) => {
    const dock = dockRef.current;
    const editor = dock?.find(POWER_EDITOR_TABS[0].tabId);
    const panel = editor && 'parent' in editor ? editor.parent : undefined;
    if (!dock || !panel) return;
    openedTabCount.current += 1;
    const id = `storybook-power-opened-${item.id}-${openedTabCount.current}`;
    const tab = itemTab(item, id);
    trackedTabs.current.set(id, { itemId: item.id, label: tab.tabTitle, kind: 'editor' });
    dock.dockMove(toRcDockTab(tab, TAB_GROUP), panel, 'middle');
  };
  // Power: a tool from a Home row's menu opens in a new tab beside the editors, except Copyright,
  // which only shows the notice. The prototype's tool tabs name their tool and item.
  const openRowTool = (item: UnifiedItem, tool: HomeRowTool) => {
    if (tool === 'copyright') {
      sonner.info(STRINGS.copyrightOf.replace('{name}', item.shortName), {
        description: item.fullName,
      });
      return;
    }
    const dock = dockRef.current;
    const editor = dock?.find(POWER_EDITOR_TABS[0].tabId);
    const panel = editor && 'parent' in editor ? editor.parent : undefined;
    if (!dock || !panel) return;
    const toolName = TOOL_TAB_NAMES[tool];
    openedTabCount.current += 1;
    const id = `storybook-power-tool-${tool}-${item.id}-${openedTabCount.current}`;
    trackedTabs.current.set(id, { itemId: item.id, label: toolName, kind: 'tool' });
    const tab: CurrentAppShellTab = {
      id,
      tabTitle: STRINGS.toolTabTitle.replace('{tool}', toolName).replace('{name}', item.shortName),
      content: (
        <div className="tw:flex tw:h-full tw:items-center tw:justify-center tw:bg-background tw:p-4 tw:text-sm tw:text-muted-foreground">
          {STRINGS.toolTabBody.replace('{tool}', toolName).replace('{name}', item.fullName)}
        </div>
      ),
    };
    dock.dockMove(toRcDockTab(tab, TAB_GROUP), panel, 'middle');
  };

  // Open in Home or Get resources: in Simple a project becomes the current project and a resource
  // shows in its panel, and Home's window, which sits over the fixed layout, closes; in Power
  // either opens in a new tab, and Home stays where the user put it.
  // A panel's own action on the rows of Get resources opened from its picker: "Use in left column",
  // "Open", "Use commentary" or "Use in text collection". `onPicked` closes what opened it.
  const panelUseAction = (
    purpose: OverlayPurpose | undefined,
    onPicked: () => void,
  ): RowUseAction | undefined => {
    if (!currentProject) return undefined;
    if (purpose === 'modelText')
      return {
        // The Source text naming names what the text becomes, not where it shows.
        label: modelTextNaming === 'source' ? STRINGS.useAsSource : STRINGS.useInLeftColumn,
        // Bible texts only: a commentary is used as the Commentaries panel's.
        isUsable: (item: UnifiedItem) => OVERLAY_PURPOSE_TYPES.modelText.includes(item.type),
        tooltip: renameModelText(
          STRINGS.useAsModelTextFor.replace('{project}', currentProject.shortName),
          modelTextNaming,
        ),
        onUse: (item: UnifiedItem) => {
          setModelTextId(item.id);
          onPicked();
        },
      };
    if (purpose === 'bibleText' || purpose === 'commentary') {
      const isBibleTextPanel = purpose === 'bibleText';
      return {
        label: isBibleTextPanel ? STRINGS.openBibleText : STRINGS.useAsCommentary,
        tooltip: (isBibleTextPanel ? STRINGS.openBibleTextFor : STRINGS.useAsCommentaryFor).replace(
          '{project}',
          currentProject.shortName,
        ),
        isUsable: (item: UnifiedItem) => OVERLAY_PURPOSE_TYPES[purpose].includes(item.type),
        // As in the Bible texts picker: the model text is beside the editor already.
        isUsed: (item: UnifiedItem) => isBibleTextPanel && item.id === modelTextId,
        usedLabel: STRINGS.inLeftColumn,
        onUse: (item: UnifiedItem) => {
          if (isBibleTextPanel) setBibleTextId(item.id);
          else setCommentaryId(item.id);
          onPicked();
        },
      };
    }
    if (purpose === 'textCollection')
      return {
        label: STRINGS.useInTextCollection,
        isUsable: (item: UnifiedItem) => OVERLAY_PURPOSE_TYPES.textCollection.includes(item.type),
        tooltip: STRINGS.addToTextCollectionOf.replace('{project}', currentProject.shortName),
        // Stays open, so several can be added in one visit.
        onUse: (item: UnifiedItem) =>
          setCollectionIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id])),
        // A team resource other than the model text is always in the collection.
        isUsed: (item: UnifiedItem) =>
          collectionIds.includes(item.id) ||
          (item.id !== modelTextId && (item.teamProjectIds?.includes(currentProject.id) ?? false)),
        usedLabel: STRINGS.inTextCollection,
      };
    return undefined;
  };

  // Picker list concept: Home opened from a resource picker, and Get resources opened from it, list
  // only that picker's types. They pick for its panel while it has nothing listed (closing Home,
  // except for the text collection), and otherwise only keep the list.
  const pickerListHomeTypes = pickerListHome && PICKER_LIST_TYPES[pickerListHome.picker];
  const pickerListHomeUse = (() => {
    if (!homePickerList || !pickerListHome?.isPicking || !pickerListHomeTypes) return undefined;
    const use = panelUseAction(pickerListHome.picker, () => {
      setIsDownloadOverlayOpen(false);
      setIsHomeOpen(false);
    });
    return (
      use && {
        ...use,
        isUsable: (item: UnifiedItem) =>
          pickerListHomeTypes.length === 0 || pickerListHomeTypes.includes(item.type),
      }
    );
  })();
  const pickerListHomePickAction =
    homePickerList && pickerListHomeUse
      ? pickerListPickOverlayAction(homePickerList, pickerListHomeUse)
      : undefined;
  const pickerListHomeOverlayAction =
    pickerListHomePickAction ?? (homePickerList && pickerListOverlayAction());

  const handleHomeAction = (item: UnifiedItem, action: UnifiedItemAction) => {
    if (action.kind === 'editTeamLayout') {
      openTeamLayout(item.id);
      return undefined;
    }
    // Picker list concept: what the user gets or installs is what they want in the pickers.
    if (pickerList && (action.kind === 'get' || action.kind === 'install'))
      return Promise.resolve(catalog.applyAction(item, action)).then(() => pickerList.add(item.id));
    if (action.kind === 'open' && !action.batch) {
      if (interfaceMode === 'power') openInNewTab(item);
      else if (item.type === 'Project') setCurrentProjectId(item.id);
      else showResourceInPanel(item);
      if (interfaceMode === 'simple') setIsHomeOpen(false);
      setIsDownloadOverlayOpen(false);
    }
    return catalog.applyAction(item, action);
  };

  // Each mode's Home, keyed by mode so its starting filter applies when the mode switches. Simple
  // opens on projects, as `getHomeFilterPreset` does on main, with no Get resources button and
  // a Close button for its window; Power's float tab closes from its own tab.
  const renderHome = (mode: InterfaceMode, extraProps?: Partial<HomeUnifiedProps>) => (
    <HomeUnified
      key={mode}
      interfaceMode={mode}
      isRowMenuSeparate={isRowMenuSeparate}
      isTeamLayoutEditable={isTeamLayoutEditable}
      className="tw:h-full"
      items={catalog.items}
      inFlightIds={catalog.inFlightIds}
      onItemAction={handleHomeAction}
      hasMore={catalog.hasMore}
      onFetchMore={catalog.fetchMore}
      dblAvailableCount={catalog.dblAvailableCount}
      variant="unified"
      initialProjectResourceFilter={mode === 'simple' ? 'paratextProject' : 'all'}
      showDownloadButton={mode === 'power'}
      onClose={mode === 'simple' ? () => setIsHomeOpen(false) : undefined}
      openTabsFor={mode === 'power' ? openTabsFor : undefined}
      onGoToTab={goToTab}
      onTabHoverChange={setHoveredTabId}
      onRowTool={mode === 'power' ? openRowTool : undefined}
      headerContent={
        <div className="tw:flex tw:items-center tw:gap-2">
          <HomeIcon size={28} />
          <CardTitle>{STRINGS.home}</CardTitle>
        </div>
      }
      {...extraProps}
    />
  );

  const powerHome = renderHome('power');
  const downloadingIds = useMemo(
    () =>
      new Set(
        (firstRun?.backgroundIds ?? []).filter((id) => {
          const item = catalog.items.find((entry) => entry.id === id);
          return item !== undefined && !isInstalled(item);
        }),
      ),
    [firstRun, catalog.items],
  );
  const state = useMemo<SelectionState>(
    () => ({
      interfaceMode,
      catalog,
      downloadingIds,
      currentProject,
      modelTextId,
      setModelTextId,
      bibleTextId,
      setBibleTextId,
      commentaryId,
      setCommentaryId,
      collectionIds,
      setCollectionIds,
      removedTeamCommentaryIds,
      setRemovedTeamCommentaryIds,
      openDownloadOverlay: () => {
        setOverlayPurpose(undefined);
        openOverlay();
      },
      openHome: () => openHome(),
      openProjectPickerThenHome,
      onMoreBibleTexts: isMoreResourcesGetResources
        ? () => {
            setOverlayPurpose('bibleText');
            openOverlay();
          }
        : undefined,
      onMoreCommentaries: isMoreResourcesGetResources
        ? () => {
            setOverlayPurpose('commentary');
            openOverlay();
          }
        : undefined,
      onMoreModelTexts: isMoreResourcesGetResources
        ? () => {
            setOverlayPurpose('modelText');
            openOverlay();
          }
        : undefined,
      onMoreCollectionTexts: isMoreResourcesGetResources
        ? () => {
            setOverlayPurpose('textCollection');
            openOverlay();
          }
        : undefined,
      setHoveredOpenRow,
      openTeamLayout: () => openTeamLayout(currentProjectId),
      layoutArrivals,
      applyLayoutArrival,
      postponeLayoutArrival,
      isRowMenuSeparate,
      isTeamLayoutEditable,
      powerHome,
    }),
    [
      interfaceMode,
      catalog,
      downloadingIds,
      currentProject,
      currentProjectId,
      modelTextId,
      bibleTextId,
      commentaryId,
      collectionIds,
      removedTeamCommentaryIds,
      setModelTextId,
      setBibleTextId,
      setCommentaryId,
      setCollectionIds,
      setRemovedTeamCommentaryIds,
      isMoreResourcesGetResources,
      layoutArrivals,
      applyLayoutArrival,
      postponeLayoutArrival,
      isRowMenuSeparate,
      isTeamLayoutEditable,
      powerHome,
      openHome,
      openProjectPickerThenHome,
      openOverlay,
    ],
  );

  // Recent per project concept: a picker's "More …" opens Home itself, fixed to the picker's kinds
  // of text, in the picker's sections, with a check mark on what the picker lists and "In left
  // column" on the model text.
  const recentPerProjectHomeProps = ((): Partial<HomeUnifiedProps> | undefined => {
    if (!recentPerProject || !recentPerProjectHome || !currentProject) return undefined;
    const picker = recentPerProjectHome;
    const recentIds = recentIdsOf(recentPerProject, picker);
    const isTeam = (item: UnifiedItem) => item.teamProjectIds?.includes(currentProject.id) ?? false;
    // Open picks for the panel whose picker opened Home, as the picker would.
    const pick = panelUseAction(picker, () => setIsHomeOpen(false));
    return {
      onItemAction: (item, action) => {
        if (pick && action.kind === 'open' && !action.batch) {
          pick.onUse(item);
          return undefined;
        }
        return handleHomeAction(item, action);
      },
      rowClose: {
        isShown: (item) => !isTeam(item) && recentIds.includes(item.id),
        label: STRINGS.closeRecent,
        onClose: (item) => recentPerProject.remove(picker, item.id),
      },
      isPickerHome: true,
      // Get resources at the top end, as in Power's Home, fixed to the picker's kinds of text.
      showDownloadButton: true,
      initialProjectResourceFilter: 'all',
      fixedTypes: RECENT_PER_PROJECT_HOME_TYPES[picker],
      showFilters: false,
      rowSections: {
        // The team's texts are set by its team layout: closed, with the model text first.
        collapsedByDefault: ['team'],
        leadingId: modelTextId,
        headings: [
          {
            key: 'team',
            heading: STRINGS.homeSectionTeam.replace('{project}', currentProject.shortName),
          },
          {
            key: 'recent',
            heading: STRINGS.homeSectionRecent.replace('{project}', currentProject.shortName),
          },
          { key: 'other', heading: STRINGS.homeSectionOther },
        ],
        sectionOf: (item) => {
          if (isTeam(item)) return 'team';
          return recentIds.includes(item.id) ? 'recent' : 'other';
        },
      },
      // Only the text collection takes the model text too.
      rowActionLabel: (item) =>
        item.id === modelTextId && picker !== 'textCollection'
          ? STRINGS.baseModelTextLabel
          : undefined,
    };
  })();

  const projectEditorToolbarOptions = useMemo(
    () => ({
      hasParagraphStyle: hasProjectEditorParagraphStyle,
      isToolbarHidden: isProjectEditorToolbarHidden,
      isReadOnly: isProjectEditorReadOnly,
    }),
    [hasProjectEditorParagraphStyle, isProjectEditorToolbarHidden, isProjectEditorReadOnly],
  );
  return (
    <ProjectEditorBodyContext.Provider value={projectEditorBody}>
      <ProjectEditorMenuContext.Provider value={projectEditorMenu}>
        <ProjectEditorToolbarOptionsContext.Provider value={projectEditorToolbarOptions}>
          <ModelTextNamingContext.Provider value={modelTextNaming}>
            <SelectionContext.Provider value={state}>
              <PickerListContext.Provider value={pickerList}>
                <RecentTextsContext.Provider value={recentTexts}>
                  <RecentPerProjectContext.Provider value={recentPerProject}>
                    <InternetSettingsMockContext.Provider value={internetSettings}>
                      <div
                        ref={windowRef}
                        className="tw:relative tw:h-screen tw:w-full"
                        data-non-production-server={selectedServer !== 'Production'}
                      >
                        {openingProjectName && (
                          <OpeningProjectOverlay
                            hostRef={windowRef}
                            label={STRINGS.openingProject.replace('{name}', openingProjectName)}
                          />
                        )}
                        <style>{`${NON_PRODUCTION_SERVER_DOT_CSS}${USER_MENU_ROWS_CSS}${
                          selectedServer === 'Production' ? '' : USER_MENU_TEST_SERVER_DOT_CSS
                        }`}</style>
                        <CurrentAppShell
                          // The shell reads its layout once; a new key rebuilds it for the other mode, as switching
                          // modes rebuilds the app's layout.
                          key={interfaceMode}
                          mode={interfaceMode}
                          // The profile menu's Simple / Power switch drives the whole window, as in the app.
                          onModeChange={setInterfaceMode}
                          // The reference controls as in Design ideas/BCV control.
                          isBookChapterControlBookmarked={
                            !isHistoryInBookmarkMenu && !historySplitButton
                          }
                          isHistoryButtonsPowerStyle
                          isHistoryButtonsBookmarked={
                            !isHistoryInBookmarkMenu && !historySplitButton
                          }
                          isHistoryInBookmarkMenu={isHistoryInBookmarkMenu}
                          historySplitButton={historySplitButton}
                          bookChapterControlComponent={bookChapterControlComponent}
                          windowControlsOs={windowControlsOs}
                          onWindowClose={onWindowClose}
                          bookIds={bookChapterControlBookIds}
                          // PT-5001: Power's user menu icon is the open `user-round`.
                          isUserMenuIconPerMode
                          onOpenHome={() => openHome()}
                          // Power: Home opens as a floating dock panel, as `platformGetResources.openHome` does.
                          floatingTab={
                            interfaceMode === 'power' && isHomeOpen
                              ? POWER_HOME_FLOAT_TAB
                              : undefined
                          }
                          onFloatingTabClose={() => setIsHomeOpen(false)}
                          onDockReady={handleDockReady}
                          onLayoutChange={handleLayoutChange}
                          layout={{
                            dockbox: withIconTabTooltips(
                              withModelTextTabTitle(
                                layouts[interfaceMode].dockbox,
                                modelTextNaming,
                              ),
                            ),
                          }}
                          groups={interfaceMode === 'power' ? POWER_GROUPS : undefined}
                          // The Paratext logomark, as on project rows and editor tabs (PT-5003).
                          toolbarAppLogo={
                            <span role="img" aria-label={STRINGS.appName} className="tw:flex">
                              <ParatextProjectLogo isEditable size={24} />
                            </span>
                          }
                          extraMainMenuItems={mainMenuItems}
                          onSelectMainMenuItem={handleMainMenuCommand}
                          toolbarAfterMenusSlot={titleBarAfterMenusSlot}
                          toolbarSyncSlot={titleBarSyncSlot}
                          scrRefRequest={scrRefRequest}
                          onScrRefChange={onScrRefChange}
                          isScrRefDisabled={isScrRefDisabled}
                          scrRefDisabledReason={scrRefDisabledReason}
                          toolbarProjectPickerSlot={
                            // `data-tour` is the tour's anchor for its "Your project" note.
                            <div data-tour="project-picker" className="tw:contents">
                              <UnifiedProjectPicker
                                items={catalog.items}
                                kind="projects"
                                customLayoutProjectIds={customLayoutProjectIds}
                                selectedId={currentProjectId}
                                // Opening a project makes it the last used, so it leads "Recent" next time.
                                onSelect={(item) => {
                                  setCurrentProjectId(item.id);
                                  catalog.applyAction(item, { kind: 'open' });
                                }}
                                onItemAction={catalog.applyAction}
                                onMoreItems={() => openHome()}
                                // Recent per project concept: Home is the resource pickers' "More …";
                                // here the footer only lists the other projects in the dropdown.
                                {...(recentPerProject && {
                                  isMoreItemsReveal: true,
                                  moreItemsLabel: STRINGS.showAllProjects,
                                  hasCollapsibleSections: false,
                                  isMoreItemsCentered: true,
                                })}
                                inFlightIds={catalog.inFlightIds}
                                buttonVariant="ghost"
                                // A floor that keeps a short name and the chevron whole once the
                                // name has dropped to it, so the reference control beside it gives
                                // way instead. Above 100px, where the picker drops its chevron.
                                buttonClassName={
                                  isTitleBarProjectNameShrinking ? 'tw:min-w-26' : undefined
                                }
                                // With no project open the picker shows its own placeholder.
                                renderTriggerLabel={
                                  isTitleBarProjectNameShrinking &&
                                  currentProjectId !== NO_PROJECT_ID
                                    ? renderTitleBarProjectName
                                    : undefined
                                }
                                open={isTitleBarPickerOpen}
                                onOpenChange={setIsTitleBarPickerOpen}
                              />
                            </div>
                          }
                        />
                      </div>
                      {/* Simple: main opens Home as a 1000 × 650 float (`HOME_WEB_VIEW_SIZE` in
          platform-get-resources) over Simple's fixed layout; a modal dialog of that size stands in,
          so nothing behind it can be pointed at, clicked or reached with the keyboard while it is
          open. A click outside it does not close it: Get resources, opened from it, is a dialog of
          its own outside it. It opens on projects, as `getHomeFilterPreset` does on main, without
          its own Get resources entry point — resources are reached from the panels' pickers. */}
                      <Dialog
                        open={interfaceMode === 'simple' && isHomeOpen}
                        onOpenChange={setIsHomeOpen}
                      >
                        <DialogContent
                          className="tw:h-[650px] tw:max-h-[90vh] tw:!max-w-[min(1000px,calc(100%-2rem))] tw:overflow-hidden tw:!p-0 tw:shadow-xl"
                          onInteractOutside={(event) => event.preventDefault()}
                        >
                          <DialogTitle className="tw:sr-only">
                            {pickerListHome && homePickerList
                              ? pickerListHomeTitle(pickerListHome.picker)
                              : STRINGS.home}
                          </DialogTitle>
                          {/* Picker list concept: a resource picker's Home is a Home of its own. */}
                          {pickerListHome && homePickerList ? (
                            <PickerListHomeView
                              title={pickerListHomeTitle(pickerListHome.picker)}
                              items={catalog.items}
                              inFlightIds={catalog.inFlightIds}
                              types={PICKER_LIST_TYPES[pickerListHome.picker]}
                              isListed={homePickerList.isListed}
                              onToggleListed={homePickerList.toggle}
                              isLocked={homePickerList.isTeamDefault}
                              pinnedRows={pickerListPinnedRows(homePickerList)}
                              pickAction={pickerListHomePickAction}
                              onItemAction={handleHomeAction}
                              onGetResources={() => {
                                setOverlayPurpose(undefined);
                                openOverlay();
                              }}
                              onClose={() => setIsHomeOpen(false)}
                              selectedCount={pickerListSelectedCount(
                                homePickerList,
                                pickerListHome.picker,
                                catalog.items,
                              )}
                              teamLayoutProject={
                                currentProject?.hasTeamLayout ? currentProject : undefined
                              }
                            />
                          ) : (
                            renderHome('simple', recentPerProjectHomeProps)
                          )}
                        </DialogContent>
                      </Dialog>
                      <HomeUnified
                        overlayOnly
                        // In Simple, every commentary is used as the Commentaries panel's, whatever opened Get
                        // resources.
                        defaultRowUseAction={
                          interfaceMode === 'simple' && currentProject && !pickerList
                            ? {
                                label: STRINGS.useAsCommentary,
                                tooltip: STRINGS.useAsCommentaryFor.replace(
                                  '{project}',
                                  currentProject.shortName,
                                ),
                                isUsable: (item: UnifiedItem) => item.type === 'CommentaryResource',
                                onUse: (item: UnifiedItem) => {
                                  setCommentaryId(item.id);
                                  setIsDownloadOverlayOpen(false);
                                  setTeamLayoutUse(undefined);
                                },
                              }
                            : undefined
                        }
                        interfaceMode={interfaceMode}
                        isRowMenuSeparate={isRowMenuSeparate}
                        isTeamLayoutEditable={isTeamLayoutEditable}
                        items={catalog.items}
                        inFlightIds={catalog.inFlightIds}
                        onItemAction={handleHomeAction}
                        hasMore={catalog.hasMore}
                        onFetchMore={catalog.fetchMore}
                        dblAvailableCount={catalog.dblAvailableCount}
                        variant="unified"
                        isDownloadOverlayOpen={isDownloadOverlayOpen}
                        // Picker list concept: opened from its Home, fixed to that picker's types.
                        fixedTypes={pickerListHomeTypes}
                        modalListCheckbox={
                          pickerList && interfaceMode === 'simple'
                            ? {
                                ...pickerListModalCheckbox(pickerList),
                                selectedCount: pickerListHome
                                  ? pickerListSelectedCount(
                                      pickerList,
                                      pickerListHome.picker,
                                      catalog.items,
                                    )
                                  : undefined,
                              }
                            : undefined
                        }
                        // Opened from a team layout list or a panel's picker: filtered to what it takes.
                        downloadOverlayTypes={
                          (pickerListHomeTypes && [...pickerListHomeTypes]) ??
                          teamLayoutUse?.itemTypes ??
                          (overlayPurpose && OVERLAY_PURPOSE_TYPES[overlayPurpose])
                        }
                        onDownloadOverlayOpenChange={(isOpen) => {
                          setIsDownloadOverlayOpen(isOpen);
                          if (!isOpen) setTeamLayoutUse(undefined);
                        }}
                        rowUseAction={(() => {
                          // Picker list concept: Get resources, like Home, only adds to the pickers.
                          if (pickerList && interfaceMode === 'simple' && !teamLayoutUse)
                            return pickerListHomeOverlayAction ?? pickerListOverlayAction();
                          // Opened from the Team layout dialog: its action, with what this visit used counted as
                          // used straight away.
                          if (teamLayoutUse)
                            return {
                              ...teamLayoutUse,
                              isUsable: (item: UnifiedItem) =>
                                teamLayoutUse.itemTypes?.includes(item.type) ?? true,
                              isUsed: (item: UnifiedItem) =>
                                teamLayoutUsedIds.has(item.id) ||
                                (teamLayoutUse.isUsed?.(item) ?? false),
                              onUse: (item: UnifiedItem) => {
                                teamLayoutUse.onUse(item);
                                setTeamLayoutUsedIds((used) => new Set(used).add(item.id));
                                if (teamLayoutUse.closesOnUse) {
                                  setIsDownloadOverlayOpen(false);
                                  setTeamLayoutUse(undefined);
                                }
                              },
                            };
                          return panelUseAction(overlayPurpose, () =>
                            setIsDownloadOverlayOpen(false),
                          );
                        })()}
                      />
                      {interfaceMode === 'power' && (
                        <style>{`${POWER_DOCK_CSS}${hoveredTabsCss([
                          ...hoveredRowTabIds(hoveredOpenRow),
                          ...(hoveredTabId ? [hoveredTabId] : []),
                        ])}`}</style>
                      )}
                      <TeamLayoutController
                        catalog={catalog}
                        project={teamLayoutProject}
                        open={isTeamLayoutOpen}
                        onOpenChange={setIsTeamLayoutOpen}
                        modelTextId={modelTextId}
                        isSendFailing={isTeamLayoutSendFailing}
                        // The administrator's own window gets the layout on saving, sent or not, the way it
                        // arrives for everyone else.
                        onSaved={(project, result) => {
                          receiveTeamLayout(project.id, result, false);
                          onTeamLayoutSaved?.(project.id);
                        }}
                        extraSettings={
                          teamLayoutProjectId &&
                          renderTeamLayoutDialogSettings?.(teamLayoutProjectId)
                        }
                        hasExtraChanges={hasTeamLayoutDialogSettingsChanges}
                        onMoreResources={
                          isMoreResourcesGetResources
                            ? (useAction) => {
                                setOverlayPurpose(undefined);
                                setTeamLayoutUse(useAction);
                                setTeamLayoutUsedIds(new Set());
                                openOverlay();
                              }
                            : undefined
                        }
                      />
                      <Sonner position="bottom-center" />
                      <HighVisibilityUserMenuRow
                        isOn={isHighVisibilityOn}
                        onChange={setIsHighVisibilityOn}
                      />
                      <ImportFromParatext9Dialog
                        open={isImportOpen}
                        onClose={() => setIsImportOpen(false)}
                        renamedItems={renamedItems}
                      />
                      {interfaceMode === 'simple' && (
                        <TourDesign
                          key={tourRun}
                          open={tourRun !== undefined}
                          steps={tourSteps}
                          afterSkipStep={tourAfterSkipStep}
                          onClose={() => setTourRun(undefined)}
                        />
                      )}
                    </InternetSettingsMockContext.Provider>
                  </RecentPerProjectContext.Provider>
                </RecentTextsContext.Provider>
              </PickerListContext.Provider>
            </SelectionContext.Provider>
          </ModelTextNamingContext.Provider>
        </ProjectEditorToolbarOptionsContext.Provider>
      </ProjectEditorMenuContext.Provider>
    </ProjectEditorBodyContext.Provider>
  );
}

const meta: Meta<typeof UnifiedDesignsApp> = {
  title: 'Design ideas/Unified designs',
  component: UnifiedDesignsApp,
  // The first-use story opens into this window.
  excludeStories: ['UnifiedDesignsApp', 'ModelTextPanel', 'ModelTextPanelOptionsContext'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '⚠️ **Prototype only.** The current Simple-mode window (real title bar and dock, main’s ' +
          'layout) with every project and resource entry point drawing on one catalog. The title ' +
          'bar picker lists Recent and Projects; the model text and Bible ' +
          'texts pickers list Projects, Team resources and User resources, adding items not on ' +
          'this computer only while searching. "More projects…" opens the unified Home in a ' +
          'floating window, filtered to projects and without its own Get resources button. ' +
          '"More resources…" in a resource picker, and Home’s "Get resources", open the Get ' +
          'resources overlay, where a row offers to use the resource where it was asked for. Hide an item in Home and it leaves every picker; it waits in ' +
          'Home’s collapsed Hidden group until unhidden. The profile menu’s Simple / Power switch ' +
          'in the title bar flips the whole window between modes while Home stays open, for ' +
          'comparing the two; in Power, the title bar’s Home button opens Home. Edit team layout, ' +
          'in the editor toolbar or in Home’s menu on a project you administer (even a read-only one), ' +
          'opens the Team ' +
          'layout dialog with "Save and sync"; see Design ideas/Team layout for that ' +
          'flow on its own. Sync improvements and the first-use experience will join here; see ' +
          'their placeholders under Design ideas.',
      },
    },
  },
  tags: ['!autodocs'],
};
export default meta;

type Story = StoryObj<typeof UnifiedDesignsApp>;

export const Default: Story = {};

export const Tour: Story = {
  args: { startTour: true },
  parameters: {
    docs: {
      description: {
        story:
          'The window with the onboarding tour, as a design idea, on NNB, whose team layout sets ' +
          'its texts. Each step is a post-it note beside the part it is about, over a darker ' +
          'dimming; only the marked controls (dashed outline) and what they open can be used. Its ' +
          'nine steps: welcome, your project, change scripture location, the base / model text ' +
          '(what it says depends on the project), your project’s text, tools and resources, ' +
          'Sync, the user menu, and Help. Skip tour ends on a note pointing to Help ▸ Show the ' +
          'tour, which restarts it.',
      },
    },
  },
};

export const TourWithoutTeamLayoutAdmin: Story = {
  name: 'Tour without team layout – admin',
  // HNF: the user administers it and it has no team layout. It starts with no texts, so the base /
  // model text note offers the administrator a team layout.
  args: { startTour: true, initialProjectId: 'p-hnf', isInitialProjectEmpty: true },
  parameters: {
    docs: {
      description: {
        story:
          'The tour on HNF, a project the user administers that has no team layout yet: its ' +
          'panels start empty, and the base / model text note says a team layout would set the ' +
          'texts for everyone, or the user can pick one for themselves.',
      },
    },
  },
};

export const TourWithoutTeamLayoutTranslator: Story = {
  name: 'Tour without team layout – translator',
  // LSG-Draft: a member's project with no team layout, which starts with no texts.
  args: { startTour: true, initialProjectId: 'p-fr-lsg-draft' },
  parameters: {
    docs: {
      description: {
        story:
          'The tour on LSG-Draft, a project the user does not administer and that has no team ' +
          'layout: its panels start empty, and the base / model text note asks the user to pick ' +
          'a text.',
      },
    },
  },
};

export const TourWithoutProjects: Story = {
  name: 'Tour without projects',
  // As after a setup that synced nothing: no project on this computer, every panel empty.
  args: { startTour: true, firstRun: { installedIds: [], backgroundIds: [] } },
  parameters: {
    docs: {
      description: {
        story:
          'The tour with no project on this computer, as after a setup that synced nothing: the ' +
          'notes on the project, its text and the base / model text say what shows there once ' +
          'there is a project, and point to More projects… for getting one.',
      },
    },
  },
};

export const TourWithoutProjectsNoneOnTheServer: Story = {
  name: 'Tour without projects – none on the server',
  // As after a setup that synced nothing for a user with no project on the server either.
  args: {
    startTour: true,
    firstRun: { installedIds: [], backgroundIds: [], hasNoServerProjects: true },
  },
  parameters: {
    docs: {
      description: {
        story:
          'The tour with no project on this computer and none on the server for the user to get, ' +
          'as for a new user who is not on a team yet: the project note says that a project ' +
          'shows up once an administrator adds them to one, and that More projects… opens Home, ' +
          'where they get it. Home and the project picker list no projects.',
      },
    },
  },
};

export const SourceText: Story = {
  name: 'Source text',
  // TPTS has no team layout, so its left column shows the source text's own picker and empty state.
  args: { modelTextNaming: 'source', initialProjectId: 'p-tpts' },
  parameters: {
    docs: {
      description: {
        story:
          'The same window with the left column’s text called "Source text" instead of "Base / ' +
          'model text": its picker, empty state and buttons, the heading over it in the Bible ' +
          'texts and Text collection pickers, Get resources’ "Use as…" action, and the Team ' +
          'layout dialog.',
      },
    },
  },
};

export const MoreResourcesInTheDropdown: Story = {
  name: 'More resources in the dropdown',
  args: { isMoreResourcesGetResources: false },
  parameters: {
    docs: {
      description: {
        story:
          'The same window, but "More resources…" in the model text, Bible texts and text ' +
          'collection pickers lists the resources available for download in the dropdown, a ' +
          'batch at a time as you scroll, instead of opening Get resources. Home’s and Get ' +
          'resources’ rows use split buttons instead of a separate "…" menu.',
      },
    },
  },
};

export const PickersListOnlyWhatYouAdd: Story = {
  name: 'Pickers list only what you add',
  args: { isPickerListConcept: true },
  parameters: {
    docs: {
      description: {
        story:
          'A different concept: in Simple, the Bible texts, commentaries and text collection pickers list only what is on the user’s picker list, filtered to the kinds each picker shows (Bible texts: projects and Bible texts; Commentaries: commentaries; Text collection: everything) and never the current project or the base / model text: in one plain list with no headings, or, for a project with a team layout, under Team texts and Other texts (resources and projects together). The pickers have no search box, no ⋮ menu and no row icons, one compact line per row; pointing at an other text shows an X, “Hide from list”, that takes it off the list (its checkbox in “Select … for the picker” lists it again). Their footer reads “Select Bibles for the picker…”, “Select commentaries for the picker…” or “Select texts for the picker…”. Out of the box the list holds the current project’s team resources. That footer opens a Home of its own, titled the same, listing only that picker’s kinds, without type filters (Bible texts and the text collection keep the projects / resources filter) and grouped like the picker: a checkbox on each row puts it on the list, Sync and Update sit in the Action column, the current project and base / model text come first with a star, and the footer says how many texts the picker lists, under the checkboxes; rows sort as in Home, projects or resources, then those needing Sync or Update, the rest on this computer and those to get, then by name, except that resources come before projects. A picker with nothing on its list opens that Home straight away, where each row also picks for the panel: "Open" for Bible texts and "Use commentary", which close Home, or "Use in text collection", which keeps it open; what is picked joins the list. Get resources opened from that Home lists only the picker’s kinds, with the same checkboxes, and what is installed there is checked. The project picker and the base / model text picker stay as they are.',
      },
    },
  },
};

export const PickersListRecentTextsPerProject: Story = {
  name: 'Pickers list recent texts per project',
  args: { isRecentPerProjectConcept: true },
  parameters: {
    docs: {
      description: {
        story:
          'A variant of "Pickers list recent texts": the base / model text, Bible texts, commentaries and text collection pickers list the current project’s team texts under "Team texts: <project>" and the texts the user picked in that picker for this project under "You recently used with <project>", newest first, projects and resources together. The headings are plain labels at the start edge, without counts, and nothing collapses; rows are one compact line without icons, and the pickers have no search box or view options. Pointing at a recently used row shows an X, "Close", that takes it out of that section; the picked text has none. The text collection’s unselect-all checkbox sits in the footer, beside "More texts…". The footer row reads "More Bible texts…", "More commentaries…" or "More texts…" and opens Home itself, fixed to that picker’s kinds of text and grouped as the picker is (Team texts, collapsed, with the base / model text first; You recently used with; Other texts), with compact rows, no Sync buttons and no sorting; rows have no "…" menu (hidden texts stay listed under Hidden, and only Power hides or shows them), Sync and Update lead the rows that need them, projects only on the server end each section, recently used rows end with the same "Close" X, Open picks for the panel, and the base / model text is labelled as such. The project picker’s footer row, "Show all projects", lists every project in the dropdown instead of opening Home.',
      },
    },
  },
};

export const PickersListRecentTexts: Story = {
  name: 'Pickers list recent texts',
  args: { isRecentTextsConcept: true },
  parameters: {
    docs: {
      description: {
        story:
          'A simpler Simple: the Bible texts, commentaries and text collection pickers list the current project’s team texts and, under "Recently used", every text the user has picked in that picker, newest first and across projects. Everything else on this computer, and what can be got, is found by searching the picker; "More resources…" still opens Get resources, and Home is the same as in the other stories. A picker with no team texts and nothing recently used shows “No recent resources” with a “More resources…” button instead of listing everything. Pointing at a recently used row shows an X, "Remove from recent list": it only takes the text out of that section, so it stays on this computer, in Home and in the search, unlike Home’s Hide, Remove or Delete. A picked text has no X, as it is in use, and neither does the last recently used text. The project picker and the base / model text picker stay as they are.',
      },
    },
  },
};

export const HighVisibility: Story = {
  name: 'High visibility',
  args: { isHighVisibility: true },
  parameters: {
    docs: {
      description: {
        story:
          'The window in high visibility mode, switched in the user menu’s last row, "High visibility", which every story here has. Borders, inputs, muted text and the focus ring take more contrast; outline buttons get a page-colored body inside a 2px edge, ghost buttons a light tint inside a dashed edge, links are always underlined, and pressed toggles read as pressed by fill, edge and weight. Default and secondary buttons keep their fills, so every variant stays distinguishable. See Design ideas/High visibility mode for every control side by side.',
      },
    },
  },
};
