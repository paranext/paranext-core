/**
 * `CurrentAppShell` — the Platform.Bible main window as it is on `main`, for Storybook: the title
 * bar and the dock chrome are the app's own components and stylesheets, and only the panel contents
 * are mocks supplied through `layout`. Meant as the base for full-app design stories.
 *
 * What is real:
 *
 * - The dock: rc-dock with the app's `getGroups(isPowerMode)` tab groups, its drop mode, its outer
 *   inset (`getDockLayoutOuterInset`), and the three stylesheets `DockLayoutWrapper` imports, in
 *   the same order. Tabs are built by the app's `createRCDockTabFromTabInfo`, so their titles are
 *   the real `PlatformTabTitle` (Simple mode's icon-only collapse included) inside the real
 *   `PlatformPanel`.
 * - The interface mode: the shell seeds the same `localStorage` cache `useInterfaceMode` starts from,
 *   so every real component that asks for the mode gets `mode`, and it sets `data-interface-mode`
 *   the way `app.component.tsx` does.
 * - The title bar, two ways (see {@link CurrentAppShellProps.toolbar}).
 */
import logo from '@assets/icon.png';
import { PlatformBibleToolbar } from '@renderer/components/platform-bible-toolbar';
import { ReferenceHistoryButtons } from '@renderer/components/reference-history-buttons.component';
import { SyncStatusButton } from '@renderer/components/sync-status-button.component';
import { UserProfilePopover } from '@renderer/components/user-profile-popover/user-profile-popover.component';
import {
  getDockLayoutOuterInset,
  getFloatPosition,
  getGroups,
} from '@renderer/components/docking/platform-dock-layout-positioning.util';
import { TAB_GROUP } from '@renderer/components/docking/dock-tab-group.util';
import { createRCDockTabFromTabInfo } from '@renderer/components/docking/platform-dock-tab.component';
import { getDockTop } from '@renderer/components/toolbar-height.util';
import {
  useLocalizedStrings,
  useRecentScriptureRefs,
  useScrollGroupScrRef,
} from '@renderer/hooks/papi-hooks';
import { INTERFACE_MODE_CACHE_KEY } from '@renderer/hooks/use-interface-mode.hook';
import {
  availableScrollGroupIds,
  getReferenceHistorySync,
  navigateReferenceHistorySync,
  onDidChangeReferenceHistory,
} from '@renderer/services/scroll-group.service';
import { TAB_TYPE_WEBVIEW, type TabInfo } from '@shared/models/docking-framework.model';
import type {
  ReferenceHistory,
  ScrollGroupScrRef,
} from '@shared/services/scroll-group.service-model';
import { ArrowLeft, ArrowRight, Bookmark, ChevronDown, HomeIcon } from 'lucide-react';
import {
  Badge,
  BOOK_CHAPTER_CONTROL_STRING_KEYS,
  BookChapterControl,
  type BookChapterControlHandle,
  type BookChapterControlProps,
  Button,
  ButtonGroup,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
  ScrollGroupSelector,
  Toolbar,
  ToolbarCompoundLabel,
  Tooltip,
  TOOLTIP_DELAY_MS,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  useEvent,
} from 'platform-bible-react';
import {
  ProjectSelector,
  type ProjectSelectorGrouping,
  type ProjectSelectorProject,
} from 'platform-bible-react/experimental';
import {
  formatScrRef,
  getLocalizeKeysForScrollGroupIds,
  type ScrollGroupId,
  type Localized,
  type LocalizeKey,
  type MenuItemContainingCommand,
} from 'platform-bible-utils';
import {
  getNextChapterRef,
  getNextVerseRef,
  getPreviousChapterRef,
  getPreviousVerseRef,
  type ScriptureBounds,
} from 'platform-bible-utils/experimental';
import type { SerializedVerseRef } from '@sillsdev/scripture';
import DockLayout, {
  type BoxBase,
  type DropDirection,
  type LayoutBase,
  type LayoutData,
  type PanelBase,
  type TabData,
  type TabGroup,
} from 'rc-dock';
import {
  type ComponentType,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
// The same three stylesheets, in the same order, that `dock-layout-wrapper.component.tsx` imports.
import 'rc-dock/dist/rc-dock.css';
import '../../renderer/components/docking/dock-layout-wrapper.component.scss';
import '../../renderer/components/docking/dock-layout-wrapper.simple-mode.scss';
// Deep relative (not aliased) so tsc follows only the dependency-free channels, never the
// webpack-only mocks they drive. Same reasoning as the first-run and sync-status stories.
import {
  type SyncStatusMock,
  SyncStatusMockContext,
} from '../../../.storybook/mocks/sync-status-mock-channel';
import { InterfaceModeMockContext } from '../../../.storybook/mocks/interface-mode-mock-channel';
import { MainMenuMockContext } from '../../../.storybook/mocks/main-menu-mock-channel';
import { type CurrentAppMode, getCurrentAppMainMenu } from './current-app-menus';
import {
  type HistoryFavorites,
  HistorySingleColumnMenu,
  HistorySplitButtonMenu,
  SplitButtonGroupContext,
} from './current-app-history-split-button';
import { WindowControls, type WindowControlsOs } from './current-app-window-controls';

export type { CurrentAppMode } from './current-app-menus';

// #region layout types

/**
 * One tab in a {@link CurrentAppShellLayout}. Rendered through the app's own tab factory, so the tab
 * title is the real `PlatformTabTitle`: `tabTitle` may be plain text or a `%localizeKey%`, and
 * `tabIconName` is a Lucide icon name exactly as a web view provider sets it.
 */
export type CurrentAppShellTab = {
  /** Unique tab id. */
  id: string;
  /** Tab text, or a localize key the tab title resolves with Storybook's English strings. */
  tabTitle: string;
  /** Lucide icon name (e.g. `'book-open'`), as the Simple-mode resource panels set it. */
  tabIconName?: string;
  /** Icon image URL. Ignored when {@link tabIconName} is set. */
  tabIconUrl?: string;
  /** Tooltip; the real tab title shows it when the tab has collapsed to its icon. */
  tabTooltip?: string;
  /** The panel body. Fills the tab pane the way a web view's iframe does. */
  content: ReactNode;
  /** `false` hides the close button. Simple mode's fixed tabs all set `false`. Defaults to `true`. */
  isClosable?: boolean;
  /**
   * The web view type this tab stands in for. Makes the tab a web-view tab (tab menus, zoom and the
   * app's fixed-layout group lookup key off it). Omit for a plain tab.
   */
  webViewType?: string;
  /** Rc-dock group. Defaults to the panel's `group`, then to the app's group for the tab. */
  group?: string;
};

/** A panel whose tabs are {@link CurrentAppShellTab}s or ready-made rc-dock tabs. */
export type CurrentAppShellPanel = Omit<PanelBase, 'tabs'> & {
  tabs: (CurrentAppShellTab | TabData)[];
};

/** A box of panels/boxes, as in rc-dock. */
export type CurrentAppShellBox = Omit<BoxBase, 'children'> & {
  children: (CurrentAppShellBox | CurrentAppShellPanel)[];
};

/**
 * The dock contents. Same shape as rc-dock's `LayoutData`, so an existing rc-dock layout can be
 * passed as-is; tabs may also be {@link CurrentAppShellTab}s to get the real tab titles.
 */
export type CurrentAppShellLayout = { dockbox: CurrentAppShellBox };

function isReadyMadeTab(tab: CurrentAppShellTab | TabData): tab is TabData {
  return 'title' in tab && 'content' in tab;
}

function isShellPanel(
  node: CurrentAppShellBox | CurrentAppShellPanel,
): node is CurrentAppShellPanel {
  return 'tabs' in node;
}

/**
 * An rc-dock tab for `tab`, as the shell builds its own — exported so a story can add a tab at run
 * time (a new tab from a panel's "+", say) that renders like the layout's.
 */
export function toRcDockTab(tab: CurrentAppShellTab, panelGroup: string | undefined): TabData {
  const tabInfo: TabInfo = {
    id: tab.id,
    tabType: tab.webViewType ? TAB_TYPE_WEBVIEW : 'storybook.mockPanel',
    data: tab.webViewType
      ? { id: tab.id, webViewType: tab.webViewType, contentType: 'react' }
      : undefined,
    tabTitle: tab.tabTitle,
    tabIconName: tab.tabIconName,
    tabIconUrl: tab.tabIconUrl,
    tabTooltip: tab.tabTooltip,
    content: tab.content,
    isClosable: tab.isClosable,
  };
  const rcTab = createRCDockTabFromTabInfo(tabInfo);
  return { ...rcTab, group: tab.group ?? panelGroup ?? rcTab.group ?? TAB_GROUP };
}

/**
 * Replaces a box holding a single panel with that panel, carrying the box's size — the same merge
 * rc-dock's `fixLayoutData` performs. Done up front because rc-dock 3.3.2 counts the merged child's
 * minimum width twice (once for the box, again when it re-visits the lifted panel), so a layout of
 * single-panel columns like `simpleLayout` demands twice its real minimum width and overflows.
 */
function liftSinglePanel(
  child: CurrentAppShellBox | CurrentAppShellPanel,
): CurrentAppShellBox | CurrentAppShellPanel {
  if (isShellPanel(child) || child.children.length !== 1) return child;
  const [only] = child.children;
  if (!isShellPanel(only)) return child;
  return { ...only, size: child.size ?? only.size };
}

/**
 * Copies the layout into fresh rc-dock data. A copy, because rc-dock writes into the layout it is
 * given (parents, sizes, ids), and the caller's layout is usually a shared constant.
 */
function toRcDockBox(box: CurrentAppShellBox): LayoutData['dockbox'] {
  return {
    ...box,
    children: box.children.map(liftSinglePanel).map((child) => {
      if (!isShellPanel(child)) return toRcDockBox(child);
      return {
        ...child,
        tabs: child.tabs.map((tab) =>
          isReadyMadeTab(tab) ? { ...tab } : toRcDockTab(tab, child.group),
        ),
      };
    }),
  };
}

// #endregion

// #region interface mode

/**
 * Seeds the `localStorage` cache `useInterfaceMode` reads its first value from, BEFORE any child
 * renders, and puts the previous value back on unmount so the next story starts clean. In Storybook
 * the mocked `useSetting` just echoes that seed, so this is what decides the mode for every real
 * component below. Remount (key on the mode) to change it.
 */
function InterfaceModeSeed({ mode, children }: { mode: CurrentAppMode; children: ReactNode }) {
  const [previous] = useState(() => {
    try {
      const value = localStorage.getItem(INTERFACE_MODE_CACHE_KEY) ?? undefined;
      localStorage.setItem(INTERFACE_MODE_CACHE_KEY, mode);
      return value;
    } catch {
      return undefined;
    }
  });
  useEffect(() => {
    // Same body attribute `app.component.tsx` sets. The shell root carries it too, so the
    // descendant-scoped Simple-mode rules still apply when two shells share a docs page.
    document.body.setAttribute('data-interface-mode', mode);
    return () => {
      document.body.removeAttribute('data-interface-mode');
      try {
        if (previous === undefined) localStorage.removeItem(INTERFACE_MODE_CACHE_KEY);
        else localStorage.setItem(INTERFACE_MODE_CACHE_KEY, previous);
      } catch {
        // Storage unavailable: nothing was written either.
      }
    };
  }, [mode, previous]);
  // `children` is the only thing to render; the fragment keeps the return type a ReactElement.
  // eslint-disable-next-line react/jsx-no-useless-fragment
  return <>{children}</>;
}

// #endregion

// #region composed toolbar

/** A project the default Simple-mode picker lists. */
export type CurrentAppPickerProject = ProjectSelectorProject & { isRecent?: boolean };

const DEFAULT_PICKER_PROJECTS: CurrentAppPickerProject[] = [
  {
    id: 'hnf',
    shortName: 'HNF',
    fullName: 'Hunde New Testament',
    isRecent: true,
  },
  {
    id: 'tpts',
    shortName: 'TPTS',
    fullName: 'Tok Pisin Translation Sample',
    isRecent: true,
  },
  { id: 'zzz6', shortName: 'zzz6', fullName: 'Practice project' },
];

/**
 * The Simple-mode title bar project picker, with the same `ProjectSelector` configuration the
 * toolbar's private `ToolbarProjectSelector` uses: ghost trigger, one Recent / "on this computer"
 * grouping, and a "More projects…" footer. A copy, since that component is not exported.
 */
export function CurrentAppProjectPicker({
  projects = DEFAULT_PICKER_PROJECTS,
  initialProjectId = projects[0]?.id,
}: {
  /** Projects to list; `isRecent` puts one in the Recent section. */
  projects?: CurrentAppPickerProject[];
  /** The project open at first render. */
  initialProjectId?: string;
}) {
  const [projectId, setProjectId] = useState(initialProjectId);
  const recentIds = useMemo(
    () => new Set(projects.filter((project) => project.isRecent).map((project) => project.id)),
    [projects],
  );
  const groupings = useMemo<readonly ProjectSelectorGrouping[]>(
    () => [
      {
        id: 'recentAndLocal',
        label: 'Recent',
        getGroupKey: (project) => (recentIds.has(project.id) ? 'recent' : 'yours'),
        getSectionHeading: (key) =>
          key === 'recent' ? 'Recent' : 'Your projects on this computer',
        priorityKey: 'recent',
      },
    ],
    [recentIds],
  );
  const selected = projects.find((project) => project.id === projectId);
  return (
    <ProjectSelector
      mode="project"
      projects={projects}
      openTabs={[]}
      selection={{ projectId }}
      onChangeSelection={({ projectId: next }) => setProjectId(next)}
      availableGroupings={groupings}
      renderTriggerLabel={(project) =>
        project ? (
          <ToolbarCompoundLabel
            primary={project.shortName}
            secondary={project.fullName}
            separator=" - "
            fullText={`${project.shortName} - ${project.fullName ?? ''}`}
          />
        ) : (
          <ToolbarCompoundLabel primary="Select project" fullText="Select project" />
        )
      }
      footerAction={{ label: 'More projects…', onSelect: () => {} }}
      localizedStrings={{
        searchPlaceholder: 'Search projects…',
        commandEmptyMessage: 'No projects found',
        ariaLabel: selected
          ? `Select project, ${selected.shortName}, ${selected.fullName ?? ''}`
          : 'Select project',
      }}
      buttonVariant="ghost"
      buttonClassName="tw:w-auto tw:max-w-64 tw:min-w-48 tw:border-0 tw:bg-transparent"
    />
  );
}

const scrollGroupLocalizedStringKeys = getLocalizeKeysForScrollGroupIds(availableScrollGroupIds);
const bookChapterControlLocalizedStringKeys: LocalizeKey[] = [...BOOK_CHAPTER_CONTROL_STRING_KEYS];

/** Lucide's `user-round`, as a mask for the PT-5001 user menu trigger in Power. */
const USER_ROUND_MASK = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/></svg>',
)}")`;

/**
 * PT-5001 on the real user menu trigger: no accent color in either mode, Power's circled icon
 * swapped for `user-round` (drawn in the trigger's text color through a mask), and the reminder dot
 * in `--sidebar-ring` rather than the primary color.
 */
const USER_MENU_DESIGN_CSS = `
[data-user-menu-design] [data-testid='user-profile-popover-trigger'] svg { color: inherit; }
[data-user-menu-design='power'] [data-testid='user-profile-popover-trigger'] svg.lucide-circle-user-round { display: none; }
[data-user-menu-design='power'] [data-testid='user-profile-popover-trigger']::before {
  content: '';
  width: 1rem;
  height: 1rem;
  background-color: currentColor;
  mask: ${USER_ROUND_MASK} center / contain no-repeat;
}
[data-user-menu-design] [data-testid='user-profile-registration-dot'] { background-color: var(--sidebar-ring); }`;

/** A Lucide-style bookmark with an arrow inside it, pointing back (`left`) or forward. */
function bookmarkArrowMask(direction: 'left' | 'right') {
  const arrow = direction === 'left' ? 'M15 10H9m3-3-3 3 3 3' : 'M9 10h6m-3-3 3 3-3 3';
  return `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/><path d="${arrow}"/></svg>`,
  )}")`;
}

/**
 * The real back/forward buttons with each arrow drawn as a bookmark holding that arrow, in the
 * button's text color through a mask. Keyed on the arrow Lucide draws, so the buttons still mirror
 * in right-to-left.
 */
const HISTORY_BUTTONS_BOOKMARKED_CSS = `
[data-history-buttons-bookmarked] svg:is(.lucide-arrow-left, .lucide-arrow-right) > * { display: none; }
[data-history-buttons-bookmarked] svg:is(.lucide-arrow-left, .lucide-arrow-right) { background-color: currentColor; }
[data-history-buttons-bookmarked] svg.lucide-arrow-left { mask: ${bookmarkArrowMask('left')} center / contain no-repeat; }
[data-history-buttons-bookmarked] svg.lucide-arrow-right { mask: ${bookmarkArrowMask('right')} center / contain no-repeat; }`;

/**
 * Keeps the title bar's Configure area (Sync, version, user menu) at its full width. The toolbar
 * lets that area shrink to nothing (`min-w-0`, no basis) while the content area in the middle keeps
 * its whole content width: without a floor, a narrowing window slides the Configure buttons under
 * each other before the project name or reference gives up a pixel. With it, the narrowing goes to
 * the content area, whose labels know how to shorten.
 */
const CONFIGURE_AREA_FULL_WIDTH_CSS = `
[data-testid="toolbar-reserved-space-wrapper"] [data-testid="toolbar-content-row"] > :last-child { min-width: max-content; }`;

/** How many past places the history menu's Recent group lists. */
const HISTORY_MENU_RECENT_LIMIT = 8;

/**
 * The ring the history split button flashes when the reference changes: Tailwind's yellow-400, a
 * step deeper than the highlight yellow its halves take on.
 */
const REFERENCE_FLASH_RING = '0 0 0 3px oklch(85.2% 0.199 91.936)';
/** The same ring fully transparent, so fading to it changes only the color, never the size. */
const REFERENCE_FLASH_RING_FADED = '0 0 0 3px transparent';
/**
 * The highlight colors both halves of the split button take on during the flash: the design
 * stories' highlight yellow, Tailwind's yellow-200 with black text, the same in the light and the
 * dark theme (`HIGHLIGHT_MARK_CLASS_NAME` in `design-ideas/combined/combined-highlight-mark.ts`).
 */
const REFERENCE_FLASH_BUTTON = {
  backgroundColor: 'oklch(94.5% 0.129 101.54)',
  color: 'black',
};
/** How long the flash lasts in all, and the share of it held at full strength. */
const REFERENCE_FLASH_MS = 3000;
const REFERENCE_FLASH_HOLD_UNTIL = 2 / 3;
/** The share of the flash spent coming in; under reduced motion it starts at full strength. */
const REFERENCE_FLASH_IN = 0.05;

/**
 * Flashes the history split button once, to draw the eye to a new reference: a ring around
 * `element` and the highlight colors on both its halves come in, hold for about 2 s, then fade,
 * about 3 s in all. Under reduced motion they show at once at full strength, with no growing ring,
 * then fade in color only. While it runs the element carries `data-reference-flash`.
 */
function flashReference(element: HTMLElement | null) {
  if (!element) return;
  // The history button and the book/chapter button inside its wrapper span.
  const halves = [
    ...element.querySelectorAll<HTMLElement>(':scope > button, :scope > [data-slot] > button'),
  ];
  [element, ...halves].forEach((target) =>
    target.getAnimations().forEach((animation) => animation.cancel()),
  );
  const isReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Linear overall, with the easing on each keyframe, so the hold ends exactly at its offset.
  const timing = { duration: REFERENCE_FLASH_MS };
  const animation = element.animate(
    [
      ...(isReducedMotion
        ? [{ boxShadow: REFERENCE_FLASH_RING }]
        : [
            { boxShadow: '0 0 0 0 transparent', easing: 'ease-out' },
            { boxShadow: REFERENCE_FLASH_RING, offset: REFERENCE_FLASH_IN },
          ]),
      { boxShadow: REFERENCE_FLASH_RING, offset: REFERENCE_FLASH_HOLD_UNTIL, easing: 'ease-in' },
      { boxShadow: REFERENCE_FLASH_RING_FADED },
    ],
    timing,
  );
  // No first or last keyframe: the halves come from and fade back to their own colors.
  halves.forEach((half) =>
    half.animate(
      [
        { ...REFERENCE_FLASH_BUTTON, offset: isReducedMotion ? 0 : REFERENCE_FLASH_IN },
        { ...REFERENCE_FLASH_BUTTON, offset: REFERENCE_FLASH_HOLD_UNTIL, easing: 'ease-in' },
      ],
      timing,
    ),
  );
  element.setAttribute('data-reference-flash', '');
  const clear = () => {
    if (!element.getAnimations().length) element.removeAttribute('data-reference-flash');
  };
  animation.addEventListener('finish', clear);
  animation.addEventListener('cancel', clear);
}

/**
 * Design idea: the reference history as a bookmark dropdown beside the book/chapter/verse control,
 * holding Back, Forward and the recent places. Reads and moves the scroll group's real history, as
 * `ReferenceHistoryButtons` does. Alt+←/→ is handled by the main process in the app, so the menu
 * only shows the hint.
 */
function HistoryBookmarkMenu({
  scrollGroupId,
  isDisabled,
  disabledReason,
}: {
  scrollGroupId: ScrollGroupId;
  isDisabled: boolean;
  disabledReason?: string;
}) {
  const [history, setHistory] = useState<ReferenceHistory>(() =>
    getReferenceHistorySync(scrollGroupId),
  );
  useEvent(
    onDidChangeReferenceHistory,
    useCallback(
      (update) => {
        if (update.scrollGroupId === scrollGroupId) setHistory(update.history);
      },
      [scrollGroupId],
    ),
  );
  const navigate = useCallback(
    (offset: number) => {
      if (navigateReferenceHistorySync(scrollGroupId, offset))
        setHistory(getReferenceHistorySync(scrollGroupId));
    },
    [scrollGroupId],
  );

  // Nearest first; a place visited more than once is listed once, at its nearest offset.
  const recentPlaces = useMemo(() => {
    const seen = new Set<string>();
    if (history.current) seen.add(formatScrRef(history.current.scrRef, 'English'));
    return history.back.flatMap((entry, index) => {
      const label = formatScrRef(entry.scrRef, 'English');
      if (seen.has(label)) return [];
      seen.add(label);
      return [{ label, offset: -(index + 1) }];
    });
  }, [history]);

  return (
    <DropdownMenu>
      <TooltipProvider delayDuration={TOOLTIP_DELAY_MS}>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="tw:h-8 tw:gap-0.5 tw:px-1.5"
                aria-label="History"
                data-testid="toolbar-history-bookmark-menu"
              >
                <Bookmark className="tw:size-4" aria-hidden />
                <ChevronDown className="tw:size-3 tw:opacity-50" aria-hidden />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>
            <p>History</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <DropdownMenuContent align="start" className="tw:min-w-56">
        {isDisabled && disabledReason && (
          <DropdownMenuLabel className="tw:max-w-64 tw:font-normal tw:text-muted-foreground">
            {disabledReason}
          </DropdownMenuLabel>
        )}
        <DropdownMenuItem
          disabled={isDisabled || history.back.length === 0}
          onSelect={() => navigate(-1)}
        >
          <ArrowLeft />
          Back
          <DropdownMenuShortcut>Alt+←</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={isDisabled || history.forward.length === 0}
          onSelect={() => navigate(1)}
        >
          <ArrowRight />
          Forward
          <DropdownMenuShortcut>Alt+→</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel className="tw:text-xs tw:font-normal tw:text-muted-foreground">
            Recent
          </DropdownMenuLabel>
          {recentPlaces.length === 0 ? (
            <DropdownMenuItem disabled>No recent places</DropdownMenuItem>
          ) : (
            recentPlaces.slice(0, HISTORY_MENU_RECENT_LIMIT).map((place) => (
              <DropdownMenuItem
                key={place.offset}
                disabled={isDisabled}
                onSelect={() => navigate(place.offset)}
              >
                {place.label}
              </DropdownMenuItem>
            ))
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** What the back/forward buttons read as the interface mode when they take Power's look. */
const POWER_MODE_FOR_HISTORY_BUTTONS = { mode: 'power' as const, setMode: () => {} };

/** The books a book/chapter/verse control lists. */
export type BookChapterControlBookIds = {
  /** The project's own books, listed at first. */
  projectBookIds: readonly string[];
  /** Books listed only after "Show more books" is pressed. None: no such button. */
  moreBookIds?: readonly string[];
  /** The project's last chapters and verses, so verse and chapter steps stop where its text does. */
  bounds?: ScriptureBounds;
};

/** A book/chapter/verse control the title bar can draw: the real one, or a design story's fork. */
export type BookChapterControlComponent = ComponentType<BookChapterControlProps>;

/**
 * The app's reference shortcuts (`src/shared/data/keyboard-shortcuts.data.ts`: go-to-next-verse,
 * go-to-previous-verse, go-to-next-chapter, go-to-previous-chapter, open-book-chapter-control,
 * reference-history-back, reference-history-forward), as each system shows them.
 */
const REFERENCE_SHORTCUT_LABELS = {
  windows: {
    previousVerse: 'Ctrl+↑',
    nextVerse: 'Ctrl+↓',
    previousChapter: 'Ctrl+F8',
    nextChapter: 'F8',
    open: 'Ctrl+B',
    back: 'Alt+←',
    forward: 'Alt+→',
  },
  macos: {
    previousVerse: '⌘↑',
    nextVerse: '⌘↓',
    previousChapter: '⌘F8',
    nextChapter: 'F8',
    open: '⌘B',
    back: '⌘[',
    forward: '⌘]',
  },
} as const;

/**
 * The title bar composed from the same components, props and classes `PlatformBibleToolbar` uses,
 * in the same order — so a story can put its own project picker in the Simple-mode slot, and so the
 * reference controls are enabled (the real toolbar disables them unless the window service has a
 * live Scripture editor to navigate, which needs web views Storybook cannot host).
 *
 * The reference controls run on the real renderer scroll-group service (local state), so the
 * book/chapter/verse control, the back/forward history and the scroll-group selector all work.
 */
export function CurrentAppToolbar({
  mode,
  projectPickerSlot,
  versionLabel,
  onOpenHome,
  appLogo,
  isBookChapterControlBookmarked = false,
  isHistoryButtonsPowerStyle = false,
  isHistoryButtonsBookmarked = false,
  isHistoryInBookmarkMenu = false,
  historySplitButton,
  bookChapterControlComponent: ReferenceControl = BookChapterControl,
  isUserMenuIconPerMode = false,
  referenceControlsSlot,
  afterMenusSlot,
  syncSlot,
  extraMainMenuItems,
  onSelectMainMenuItem,
  scrRefRequest,
  onScrRefChange,
  isScrRefDisabled = false,
  scrRefDisabledReason,
  windowControlsOs,
  onWindowClose,
  bookIds,
}: {
  /**
   * Draws the operating system's window buttons over the title bar, as a design story shows the
   * window on Windows or macOS. None when unset.
   */
  windowControlsOs?: WindowControlsOs;
  /**
   * The books the book/chapter/verse control lists: a project's books, plus any it offers behind
   * its "Show more books" button. Every book when unset.
   *
   * MUST BE STABLE: the control memoizes its book list on it.
   */
  bookIds?: BookChapterControlBookIds;
  /** Runs when the window's close button is clicked. Without it, the close button does nothing. */
  onWindowClose?: () => void;
  /**
   * A reference to move the book/chapter/verse control to, as a design story navigates when its own
   * panels go to a verse. Each new object moves it once; the control stays free to move after.
   */
  scrRefRequest?: SerializedVerseRef;
  /** Called with the control's reference whenever it changes, however it changed. */
  onScrRefChange?: (scrRef: SerializedVerseRef) => void;
  /** Disables the book/chapter/verse control, as while a design story holds the reference. */
  isScrRefDisabled?: boolean;
  /** The disabled control's tooltip: why it is disabled. */
  scrRefDisabledReason?: string;
  /**
   * Replaces the back/forward buttons and the book/chapter/verse control, for a design story that
   * draws its own.
   */
  referenceControlsSlot?: ReactNode;
  /** Design-story content right after the title bar's main menus, such as a status badge. */
  afterMenusSlot?: ReactNode;
  /** Design-story content in place of the Simple-mode Sync button, such as a sync status sketch. */
  syncSlot?: ReactNode;
  /** Design-story entries added to the title bar's main menu, after the app's own. */
  extraMainMenuItems?: Localized<MenuItemContainingCommand>[];
  /** Runs when a main menu entry is chosen; the story decides which commands do anything. */
  onSelectMainMenuItem?: (command: string) => void;
  /**
   * Design idea (PT-5001): Power's user menu shows the open `user-round` icon and Simple keeps the
   * circled one, both in the plain foreground color, and the reminder dot uses `--sidebar-ring`.
   */
  isUserMenuIconPerMode?: boolean;
  /**
   * Design idea: the book/chapter/verse control's trigger is outlined in both modes and ends in a
   * bookmark instead of the up/down chevron.
   */
  isBookChapterControlBookmarked?: boolean;
  /** Design idea: Simple's back/forward buttons take Power's look (no pill, no divider). */
  isHistoryButtonsPowerStyle?: boolean;
  /** Design idea: the back/forward buttons show a bookmark with a left or right arrow in it. */
  isHistoryButtonsBookmarked?: boolean;
  /**
   * Design idea: the reference history moves into a bookmark dropdown beside the book/chapter/verse
   * control (Back, Forward and the recent places), replacing the back/forward buttons. The control
   * then shows the whole reference with no history of its own.
   */
  isHistoryInBookmarkMenu?: boolean;
  /**
   * Design idea: the reference history moves into a dropdown joined to the book/chapter/verse
   * control as one split button — a history icon, then the control — replacing the back/forward
   * buttons. The dropdown saves and lists favorites, and Alt+←/→ (⌘[ / ⌘] on macOS) step back and
   * forward. The control then shows the whole reference with no history of its own.
   */
  historySplitButton?: HistoryFavorites;
  /**
   * The book/chapter/verse control to draw, as a design story swaps in a fork of it. The real one
   * when unset. It gets the same props either way.
   */
  bookChapterControlComponent?: BookChapterControlComponent;
  /** Interface mode to draw. */
  mode: CurrentAppMode;
  /** Replaces the app icon at the title bar's start, for a design story's own logo. */
  appLogo?: ReactNode;
  /** Replaces the Simple-mode project picker. Ignored in Power mode, which has none. */
  projectPickerSlot?: ReactNode;
  /** The marketing-version badge. The app hides it when the build has no marketing version. */
  versionLabel?: string;
  /**
   * Runs when Power mode's Home button is clicked, where the app runs
   * `platformGetResources.openHome`.
   */
  onOpenHome?: () => void;
}) {
  const isPowerMode = mode === 'power';
  const isHistoryInMenu = isHistoryInBookmarkMenu || !!historySplitButton;
  const isReferenceOutlined = isBookChapterControlBookmarked || isHistoryInMenu;
  const menuData = useMemo(() => {
    const menu = getCurrentAppMainMenu(mode);
    return extraMainMenuItems ? { ...menu, items: [...menu.items, ...extraMainMenuItems] } : menu;
  }, [mode, extraMainMenuItems]);

  const [scrollGroupScrRef, setScrollGroupScrRefState] = useState<ScrollGroupScrRef>(0);
  const setScrollGroupScrRef = useCallback((next: ScrollGroupScrRef) => {
    setScrollGroupScrRefState(next);
    return true;
  }, []);
  const [scrRef, setScrRef, scrollGroupId, setScrollGroupId] = useScrollGroupScrRef(
    scrollGroupScrRef,
    setScrollGroupScrRef,
  );
  useEffect(() => {
    if (scrRefRequest) setScrRef(scrRefRequest);
    // Only a new request moves the control; setScrRef changes identity with every reference.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrRefRequest]);
  useEffect(() => {
    onScrRefChange?.(scrRef);
  }, [scrRef, onScrRefChange]);
  const { recentScriptureRefs, addRecentScriptureRef } = useRecentScriptureRefs();
  const [scrollGroupLocalizedStrings] = useLocalizedStrings(scrollGroupLocalizedStringKeys);
  const [bookChapterControlLocalizedStrings] = useLocalizedStrings(
    bookChapterControlLocalizedStringKeys,
  );
  const [localizedStrings] = useLocalizedStrings(['%mainMenu_openHome%']);
  const shortcutLabels = REFERENCE_SHORTCUT_LABELS[windowControlsOs ?? 'windows'];
  // The control's step buttons name their shortcuts in their tooltips.
  const referenceControlStrings = useMemo(() => {
    const withShortcut = (key: LocalizeKey, shortcut: string) => {
      const label = bookChapterControlLocalizedStrings[key];
      return label ? { [key]: `${label} (${shortcut})` } : {};
    };
    return {
      ...bookChapterControlLocalizedStrings,
      ...withShortcut(
        '%webView_bookChapterControl_previousChapter%',
        shortcutLabels.previousChapter,
      ),
      ...withShortcut('%webView_bookChapterControl_nextChapter%', shortcutLabels.nextChapter),
      ...withShortcut('%webView_bookChapterControl_previousVerse%', shortcutLabels.previousVerse),
      ...withShortcut('%webView_bookChapterControl_nextVerse%', shortcutLabels.nextVerse),
    };
  }, [bookChapterControlLocalizedStrings, shortcutLabels]);
  // React refs start as null until the control mounts.
  // eslint-disable-next-line no-null/no-null
  const referenceControlRef = useRef<BookChapterControlHandle>(null);
  const isReferenceShortcutsOn = !referenceControlsSlot && !isScrRefDisabled;
  // Ctrl+↑/↓ step the verse, F8 / Ctrl+F8 the chapter and Ctrl+B opens the control, from anywhere
  // in the window, as the app's main-process shortcuts do (⌘ on macOS). Capture, so the editor's
  // own handling of Ctrl+arrows and a focused dock tab header do not get them first.
  const latestReference = useRef({ scrRef, setScrRef, bookIds, scrollGroupId });
  latestReference.current = { scrRef, setScrRef, bookIds, scrollGroupId };
  const isMacOs = windowControlsOs === 'macos';
  const isHistoryShortcutsOn = isReferenceShortcutsOn && !!historySplitButton;
  useEffect(() => {
    if (!isReferenceShortcutsOn) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      // Alt+←/→ (⌘[ / ⌘] on macOS) step the history, which the app's main process does.
      if (isHistoryShortcutsOn && !event.shiftKey) {
        const historyStep = (() => {
          const [modifier, otherModifier, backKey, forwardKey] = isMacOs
            ? [event.metaKey, event.altKey, '[', ']']
            : [event.altKey, event.metaKey, 'ArrowLeft', 'ArrowRight'];
          if (!modifier || otherModifier || event.ctrlKey) return 0;
          if (event.key === backKey) return -1;
          return event.key === forwardKey ? 1 : 0;
        })();
        const { scrollGroupId: historyGroupId } = latestReference.current;
        if (historyStep !== 0 && typeof historyGroupId === 'number') {
          event.preventDefault();
          navigateReferenceHistorySync(historyGroupId, historyStep);
          return;
        }
      }
      if (event.altKey || event.shiftKey) return;
      const hasModifier = event.ctrlKey || event.metaKey;
      const { scrRef: at, setScrRef: goTo, bookIds: books } = latestReference.current;
      const availableBooks = books?.projectBookIds ? [...books.projectBookIds] : undefined;
      let target: SerializedVerseRef | undefined;
      if (hasModifier && event.key === 'ArrowUp')
        target = getPreviousVerseRef(at, availableBooks, books?.bounds);
      else if (hasModifier && event.key === 'ArrowDown')
        target = getNextVerseRef(at, availableBooks, books?.bounds);
      else if (event.key === 'F8' && hasModifier)
        target = getPreviousChapterRef(at, availableBooks ?? [at.book], books?.bounds);
      else if (event.key === 'F8')
        target = getNextChapterRef(at, availableBooks ?? [at.book], books?.bounds);
      else if (hasModifier && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        referenceControlRef.current?.open();
        return;
      } else return;
      event.preventDefault();
      if (target) goTo(target);
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isReferenceShortcutsOn, isHistoryShortcutsOn, isMacOs]);
  const getActiveBookIds = useMemo(
    () => (bookIds ? () => [...bookIds.projectBookIds] : undefined),
    [bookIds],
  );
  const getAdditionalBookIds = useMemo(() => {
    const moreBookIds = bookIds?.moreBookIds;
    // None rather than an empty list, so the control offers no "Show more books" button.
    return moreBookIds && moreBookIds.length > 0 ? () => [...moreBookIds] : undefined;
  }, [bookIds]);
  // The split button flashes when the book or chapter changes, and whenever the control itself
  // changes the reference, the verse included: its own popover, typed references and step buttons
  // all go through `handleSubmit`, which notes the reference they asked for. Any other change within
  // the chapter does not flash.
  // React refs start as null until the group mounts.
  // eslint-disable-next-line no-null/no-null
  const referenceGroupRef = useRef<HTMLDivElement>(null);
  const referenceFromControl = useRef<SerializedVerseRef | undefined>(undefined);
  const submitFromControl = useCallback(
    (next: SerializedVerseRef) => {
      referenceFromControl.current = next;
      setScrRef(next);
    },
    [setScrRef],
  );
  const previousPlace = useRef({ book: scrRef.book, chapterNum: scrRef.chapterNum });
  useEffect(() => {
    const previous = previousPlace.current;
    const fromControl = referenceFromControl.current;
    previousPlace.current = { book: scrRef.book, chapterNum: scrRef.chapterNum };
    referenceFromControl.current = undefined;
    const isSamePlace = (place: { book: string; chapterNum: number } | undefined) =>
      place?.book === scrRef.book && place.chapterNum === scrRef.chapterNum;
    const isFromControl = isSamePlace(fromControl) && fromControl?.verseNum === scrRef.verseNum;
    if (!historySplitButton || (isSamePlace(previous) && !isFromControl)) return;
    flashReference(referenceGroupRef.current);
    // Only a new reference flashes; the favorites changing does not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrRef]);
  const HistoryMenu =
    historySplitButton?.menuLayout === 'singleColumn'
      ? HistorySingleColumnMenu
      : HistorySplitButtonMenu;
  const bookChapterControl = (
    // A disabled control gets no pointer events, so the span carries its tooltip.
    <span
      className="tw:inline-flex tw:shrink-0"
      title={isScrRefDisabled ? scrRefDisabledReason : `Go to a reference (${shortcutLabels.open})`}
      // In the split button, `ButtonGroup` rounds the end of its last `[data-slot]` child. Without a
      // slot here, that is the history button, which then keeps its rounded end beside the control.
      data-slot={historySplitButton ? 'book-chapter-control' : undefined}
    >
      <ReferenceControl
        scrRef={scrRef}
        handleSubmit={historySplitButton ? submitFromControl : setScrRef}
        getActiveBookIds={getActiveBookIds}
        getAdditionalBookIds={getAdditionalBookIds}
        disabled={isScrRefDisabled}
        className={cn(
          isPowerMode ? 'tw:w-96' : 'tw:w-fit',
          // Wide enough for the whole reference, which the bookmark designs show in Simple too.
          isReferenceOutlined && !isPowerMode && 'tw:max-w-none tw:min-w-40 tw:shrink-0',
          // Joined to the history dropdown on its left as one split button.
          historySplitButton && 'tw:rounded-s-none tw:border-s-0',
        )}
        triggerVariant={isPowerMode || isReferenceOutlined ? undefined : 'ghost'}
        showTriggerChevron={!isPowerMode && !isReferenceOutlined}
        triggerContent={
          isReferenceOutlined ? (
            <>
              {isBookChapterControlBookmarked && !isHistoryInMenu && (
                <Bookmark className="tw:me-2 tw:size-4 tw:shrink-0 tw:opacity-50" aria-hidden />
              )}
              <ToolbarCompoundLabel
                primary={formatScrRef(scrRef, 'English')}
                fullText={formatScrRef(scrRef, 'English')}
              />
            </>
          ) : undefined
        }
        ref={referenceControlRef}
        localizedStrings={referenceControlStrings}
        // The history menu holds the history, so the control keeps no recent list of its own.
        recentSearches={isHistoryInMenu ? undefined : recentScriptureRefs}
        onAddRecentSearch={isHistoryInMenu ? undefined : addRecentScriptureRef}
      />
    </span>
  );

  return (
    <div
      data-testid="toolbar-reserved-space-wrapper"
      data-window-controls-os={windowControlsOs}
      className={windowControlsOs ? 'tw:relative' : undefined}
    >
      <style>{CONFIGURE_AREA_FULL_WIDTH_CSS}</style>
      <Toolbar
        menuData={menuData}
        onSelectMenuItem={(item) => onSelectMainMenuItem?.(item.command)}
        className={cn(isPowerMode ? 'tw:h-12' : 'tw:h-14', 'tw:bg-transparent')}
        menubarVariant="muted"
        shouldUseAsAppDragArea
        appMenuAreaChildren={
          <>
            {appLogo ?? <img width={24} height={24} src={`${logo}`} alt="Application Logo" />}
            {/* The toolbar has no slot after its menubar; `order` moves this past it in the same
              flex row, so it sits right after the menus. */}
            {afterMenusSlot && (
              <span className="tw:order-last tw:flex tw:items-center">{afterMenusSlot}</span>
            )}
          </>
        }
        configAreaChildren={
          <>
            <div data-testid="toolbar-sync-area" className="tw:min-w-0 tw:shrink tw:empty:hidden">
              {!isPowerMode && (syncSlot ?? <SyncStatusButton />)}
            </div>
            {versionLabel && (
              <Badge
                variant="ghost"
                className="tw:block tw:max-w-[150px] tw:shrink tw:overflow-hidden tw:font-normal tw:text-ellipsis tw:whitespace-nowrap"
              >
                {versionLabel}
              </Badge>
            )}
            {isUserMenuIconPerMode ? (
              // Restyles the real menu's trigger from outside, so the component stays as shipped.
              <span data-user-menu-design={mode} className="tw:contents">
                <style>{USER_MENU_DESIGN_CSS}</style>
                <UserProfilePopover />
              </span>
            ) : (
              <UserProfilePopover />
            )}
          </>
        }
      >
        {isPowerMode && (
          <TooltipProvider delayDuration={TOOLTIP_DELAY_MS}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  data-testid="toolbar-home-button"
                  variant="ghost"
                  size="icon"
                  className="tw:h-8"
                  aria-label={localizedStrings['%mainMenu_openHome%']}
                  onClick={onOpenHome}
                >
                  <HomeIcon />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p className="tw:font-light">{localizedStrings['%mainMenu_openHome%']}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
        {!isPowerMode && (projectPickerSlot ?? <CurrentAppProjectPicker />)}
        {referenceControlsSlot}
        {!referenceControlsSlot &&
          typeof scrollGroupId === 'number' &&
          isHistoryInBookmarkMenu &&
          !historySplitButton && (
            <HistoryBookmarkMenu
              key={scrollGroupId}
              scrollGroupId={scrollGroupId}
              isDisabled={isScrRefDisabled}
              disabledReason={scrRefDisabledReason}
            />
          )}
        {!referenceControlsSlot && typeof scrollGroupId === 'number' && !isHistoryInMenu && (
          <span
            data-history-buttons-bookmarked={isHistoryButtonsBookmarked || undefined}
            className="tw:contents"
          >
            {isHistoryButtonsBookmarked && <style>{HISTORY_BUTTONS_BOOKMARKED_CSS}</style>}
            {isHistoryButtonsPowerStyle && !isPowerMode ? (
              // The buttons choose their look from the interface mode, so they are told it is Power.
              <InterfaceModeMockContext.Provider value={POWER_MODE_FOR_HISTORY_BUTTONS}>
                <ReferenceHistoryButtons key={scrollGroupId} scrollGroupId={scrollGroupId} />
              </InterfaceModeMockContext.Provider>
            ) : (
              <ReferenceHistoryButtons key={scrollGroupId} scrollGroupId={scrollGroupId} />
            )}
          </span>
        )}
        {!referenceControlsSlot && historySplitButton && typeof scrollGroupId === 'number' ? (
          <ButtonGroup
            ref={referenceGroupRef}
            data-testid="toolbar-history-split-button"
            // Rounded like its buttons, so the flash's ring follows the control's outline.
            className="tw:rounded-lg"
          >
            <SplitButtonGroupContext.Provider value={referenceGroupRef}>
              <HistoryMenu
                key={scrollGroupId}
                scrollGroupId={scrollGroupId}
                scrRef={scrRef}
                onGoTo={setScrRef}
                favorites={historySplitButton.favorites}
                onFavoritesChange={historySplitButton.onFavoritesChange}
                isDisabled={isScrRefDisabled}
                disabledReason={scrRefDisabledReason}
                shortcutLabels={shortcutLabels}
              />
              {bookChapterControl}
            </SplitButtonGroupContext.Provider>
          </ButtonGroup>
        ) : (
          !referenceControlsSlot && bookChapterControl
        )}
        {isPowerMode && (
          <ScrollGroupSelector
            availableScrollGroupIds={availableScrollGroupIds}
            scrollGroupId={scrollGroupId}
            onChangeScrollGroupId={setScrollGroupId}
            localizedStrings={scrollGroupLocalizedStrings}
            className="tw:h-8"
          />
        )}
      </Toolbar>
      {windowControlsOs && <WindowControls os={windowControlsOs} onClose={onWindowClose} />}
    </div>
  );
}

// #endregion

// #region shell

/** Props for {@link CurrentAppShell}. */
export type CurrentAppShellProps = {
  /** Interface mode. Drives the title bar, the tab groups, the dock inset and the dock styles. */
  mode: CurrentAppMode;
  /**
   * The dock contents: your panels, in rc-dock's layout shape. Use the builders in
   * `current-app-mock-panels.tsx` for the app's defaults. Read once on mount (like rc-dock's
   * `defaultLayout`); remount the shell with a new `key` to replace it.
   */
  layout: CurrentAppShellLayout | LayoutData;
  /**
   * Extra or overriding rc-dock tab groups, merged over the app's own `getGroups(mode)`. Only
   * needed for groups the app does not define (`HEADLESS_GROUP`, `TAB_GROUP` and the Simple
   * resources group already exist).
   */
  groups?: { [key: string]: TabGroup };
  /**
   * Replaces the Simple-mode title bar project picker. Only used with `toolbar: 'composed'`; Power
   * mode has no picker.
   */
  toolbarProjectPickerSlot?: ReactNode;
  /** Replaces the title bar's app icon. Only used with `toolbar: 'composed'`. */
  toolbarAppLogo?: ReactNode;
  /** Passed to {@link CurrentAppToolbar}. Only used with `toolbar: 'composed'`. */
  toolbarAfterMenusSlot?: ReactNode;
  /** Passed to {@link CurrentAppToolbar}. Only used with `toolbar: 'composed'`. */
  toolbarSyncSlot?: ReactNode;
  /** Passed to {@link CurrentAppToolbar}. Only used with `toolbar: 'composed'`. */
  isBookChapterControlBookmarked?: boolean;
  /** Passed to {@link CurrentAppToolbar}. Only used with `toolbar: 'composed'`. */
  isHistoryButtonsPowerStyle?: boolean;
  /** Passed to {@link CurrentAppToolbar}. Only used with `toolbar: 'composed'`. */
  isHistoryButtonsBookmarked?: boolean;
  /** Passed to {@link CurrentAppToolbar}. Only used with `toolbar: 'composed'`. */
  isHistoryInBookmarkMenu?: boolean;
  /** Passed to {@link CurrentAppToolbar}. Only used with `toolbar: 'composed'`. */
  historySplitButton?: HistoryFavorites;
  /** Passed to {@link CurrentAppToolbar}. Only used with `toolbar: 'composed'`. */
  bookChapterControlComponent?: BookChapterControlComponent;
  /** Passed to {@link CurrentAppToolbar}. Only used with `toolbar: 'composed'`. */
  windowControlsOs?: WindowControlsOs;
  /** Passed to {@link CurrentAppToolbar}. Only used with `toolbar: 'composed'`. */
  onWindowClose?: () => void;
  /** Passed to {@link CurrentAppToolbar}. Only used with `toolbar: 'composed'`. */
  bookIds?: BookChapterControlBookIds;
  /** Passed to {@link CurrentAppToolbar}. Only used with `toolbar: 'composed'`. */
  isUserMenuIconPerMode?: boolean;
  /**
   * Content for a column at the window's leading edge, between the title bar and the dock. The
   * current app has none; this is for design stories that add one.
   */
  sidebarExtra?: ReactNode;
  /**
   * Which title bar to draw:
   *
   * - `'composed'` (default): {@link CurrentAppToolbar} — the real sub-components in the real
   *   arrangement, with a project-picker slot and working reference controls.
   * - `'real'`: the unmodified `PlatformBibleToolbar`. It renders, but with no backend its project
   *   picker has no projects and its book/chapter/verse controls are disabled.
   */
  toolbar?: 'composed' | 'real';
  /** What the Simple-mode Sync button shows. Defaults to the idle state. */
  syncStatus?: SyncStatusMock;
  /** Marketing-version badge text for the composed toolbar. Hidden when absent, as in dev builds. */
  versionLabel?: string;
  /** Classes for the shell root, which fills its parent by default. */
  className?: string;
  /**
   * Called when something in the window asks to switch interface mode, such as the profile menu's
   * Simple / Power switch. When given, every real component reading `platform.interfaceMode` shares
   * `mode`, and the switch reaches the caller, which re-renders the shell in the new mode (layout
   * included). Without it the switch only flips the control itself, as Storybook's per-caller
   * settings mock does.
   */
  onModeChange?: (mode: CurrentAppMode) => void;
  /** Runs when Power mode's title bar Home button is clicked. Only used with `toolbar: 'composed'`. */
  onOpenHome?: () => void;
  /**
   * A tab to show as a floating rc-dock panel, the way the app opens a web view with `{ type:
   * 'float', floatSize }` (Power mode's Home, for one). Set it to float the tab, set it to
   * `undefined` to remove it. Placed with the app's own `getFloatPosition`, as the first float of a
   * window is.
   */
  floatingTab?: CurrentAppShellTab & { floatSize: { width: number; height: number } };
  /** Called when the user closes {@link floatingTab} from its own tab, so the caller can unset it. */
  onFloatingTabClose?: () => void;
  /**
   * Hands the caller the rc-dock layout once it mounts (and `undefined` when it unmounts), for a
   * design story that opens or activates tabs itself.
   */
  onDockReady?: (dock: DockLayout | undefined) => void;
  /** See {@link CurrentAppToolbar}'s prop of the same name. */
  extraMainMenuItems?: Localized<MenuItemContainingCommand>[];
  /** See {@link CurrentAppToolbar}'s prop of the same name. */
  onSelectMainMenuItem?: (command: string) => void;
  /** Called after every change rc-dock makes to the layout: a tab opened, closed or moved. */
  onLayoutChange?: (layout: LayoutBase) => void;
  /** See {@link CurrentAppToolbar}'s prop of the same name. */
  scrRefRequest?: SerializedVerseRef;
  /** See {@link CurrentAppToolbar}'s prop of the same name. */
  onScrRefChange?: (scrRef: SerializedVerseRef) => void;
  /** See {@link CurrentAppToolbar}'s prop of the same name. */
  isScrRefDisabled?: boolean;
  /** See {@link CurrentAppToolbar}'s prop of the same name. */
  scrRefDisabledReason?: string;
};

function ShellBody({
  mode,
  layout,
  groups,
  toolbarProjectPickerSlot,
  toolbarAppLogo,
  toolbarAfterMenusSlot,
  toolbarSyncSlot,
  isBookChapterControlBookmarked = false,
  isHistoryButtonsPowerStyle = false,
  isHistoryButtonsBookmarked = false,
  isHistoryInBookmarkMenu = false,
  historySplitButton,
  bookChapterControlComponent,
  windowControlsOs,
  onWindowClose,
  bookIds,
  isUserMenuIconPerMode = false,
  sidebarExtra,
  toolbar = 'composed',
  versionLabel,
  className,
  onOpenHome,
  floatingTab,
  onFloatingTabClose,
  onDockReady,
  onLayoutChange,
  extraMainMenuItems,
  onSelectMainMenuItem,
  scrRefRequest,
  onScrRefChange,
  isScrRefDisabled,
  scrRefDisabledReason,
}: Omit<CurrentAppShellProps, 'syncStatus' | 'onModeChange'>) {
  const isPowerMode = mode === 'power';
  const dockRef = useRef<DockLayout | undefined>(undefined);
  const setDockRef = useCallback(
    (dock: DockLayout | null) => {
      dockRef.current = dock ?? undefined;
      onDockReady?.(dock ?? undefined);
    },
    [onDockReady],
  );

  // Floats `floatingTab` when it is set and removes it when it is unset, keyed on its id so a
  // caller re-rendering with the same tab does not float it twice.
  const floatingTabRef = useRef(floatingTab);
  floatingTabRef.current = floatingTab;
  const floatingTabId = floatingTab?.id;
  const floatedTabIdRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    const dock = dockRef.current;
    if (!dock) return;
    const floatedId = floatedTabIdRef.current;
    if (floatedId && floatedId !== floatingTabId) {
      const floated = dock.find(floatedId);
      // Null required by rc-dock's API
      // eslint-disable-next-line no-null/no-null
      if (floated && !('children' in floated)) dock.dockMove(floated, null, 'remove');
      floatedTabIdRef.current = undefined;
    }
    const tab = floatingTabRef.current;
    if (!tab || dock.find(tab.id)) return;
    const position = getFloatPosition(
      { type: 'float', floatSize: tab.floatSize },
      { left: 0, top: 0, width: 0, height: 0 },
      dock.getLayoutSize(),
    );
    // Null required by rc-dock's API: a float has no target panel
    // eslint-disable-next-line no-null/no-null
    dock.dockMove(toRcDockTab(tab, TAB_GROUP), null, 'float', position);
    floatedTabIdRef.current = tab.id;
  }, [floatingTabId]);

  const handleLayoutChange = useCallback(
    (changedLayout: LayoutBase, currentTabId?: string, direction?: DropDirection) => {
      onLayoutChange?.(changedLayout);
      if (direction !== 'remove' || !currentTabId || currentTabId !== floatedTabIdRef.current)
        return;
      floatedTabIdRef.current = undefined;
      onFloatingTabClose?.();
    },
    [onFloatingTabClose, onLayoutChange],
  );
  // Read once, like rc-dock's `defaultLayout`; the copy keeps rc-dock off the caller's object.
  const [dockLayout] = useState<LayoutData>(() => ({ dockbox: toRcDockBox(layout.dockbox) }));
  const mergedGroups = useMemo(
    () => ({ ...getGroups(isPowerMode), ...groups }),
    [isPowerMode, groups],
  );
  const dockStyle = useMemo(
    () => ({ ...getDockLayoutOuterInset(isPowerMode), top: 0 }),
    [isPowerMode],
  );

  return (
    <div
      data-interface-mode={mode}
      className={cn(
        'tw:relative tw:flex tw:h-full tw:w-full tw:flex-col tw:overflow-hidden tw:bg-background tw:text-foreground',
        className,
      )}
    >
      {/* `#root`'s tint from app.component.scss, which the transparent title bar shows through.
          Applied here rather than importing that stylesheet, whose global `body` rules would leak
          into every later story in the session. */}
      <div
        aria-hidden
        className="tw:pointer-events-none tw:absolute tw:inset-0"
        style={{ backgroundColor: 'color-mix(in oklab, var(--muted) 20%, transparent)' }}
      />
      <div className="tw:relative">
        {toolbar === 'real' ? (
          <PlatformBibleToolbar />
        ) : (
          <CurrentAppToolbar
            mode={mode}
            projectPickerSlot={toolbarProjectPickerSlot}
            afterMenusSlot={toolbarAfterMenusSlot}
            syncSlot={toolbarSyncSlot}
            appLogo={toolbarAppLogo}
            versionLabel={versionLabel}
            onOpenHome={onOpenHome}
            isBookChapterControlBookmarked={isBookChapterControlBookmarked}
            isHistoryButtonsPowerStyle={isHistoryButtonsPowerStyle}
            isHistoryButtonsBookmarked={isHistoryButtonsBookmarked}
            isHistoryInBookmarkMenu={isHistoryInBookmarkMenu}
            historySplitButton={historySplitButton}
            bookChapterControlComponent={bookChapterControlComponent}
            windowControlsOs={windowControlsOs}
            onWindowClose={onWindowClose}
            bookIds={bookIds}
            isUserMenuIconPerMode={isUserMenuIconPerMode}
            extraMainMenuItems={extraMainMenuItems}
            onSelectMainMenuItem={onSelectMainMenuItem}
            scrRefRequest={scrRefRequest}
            onScrRefChange={onScrRefChange}
            isScrRefDisabled={isScrRefDisabled}
            scrRefDisabledReason={scrRefDisabledReason}
          />
        )}
      </div>
      <div
        className="tw:absolute tw:inset-x-0 tw:bottom-0 tw:flex"
        style={{ top: getDockTop(isPowerMode) }}
      >
        {sidebarExtra && <div className="tw:flex tw:shrink-0 tw:flex-col">{sidebarExtra}</div>}
        <div className="tw:relative tw:min-w-0 tw:flex-1">
          <DockLayout
            ref={setDockRef}
            defaultLayout={dockLayout}
            onLayoutChange={handleLayoutChange}
            groups={mergedGroups}
            style={dockStyle}
            dropMode={isPowerMode ? 'edge' : undefined}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * The current Platform.Bible window: real title bar and dock chrome around the panels you pass.
 *
 * Give it a sized parent (the stories use the full viewport). Changing `mode` remounts everything,
 * as switching modes rebuilds the app's layout.
 */
export function CurrentAppShell({ syncStatus, onModeChange, ...props }: CurrentAppShellProps) {
  const { mode, toolbar } = props;
  const mainMenu = useMemo(
    () => (toolbar === 'real' ? getCurrentAppMainMenu(mode) : undefined),
    [mode, toolbar],
  );
  // The real toolbar draws its menubar only in the main window, and reads the flag on its first
  // render, so it is set before the children render and restored on unmount.
  const [previousIsMainWindow] = useState(() => {
    const previous = globalThis.isMainWindow;
    if (toolbar === 'real') globalThis.isMainWindow = true;
    return previous;
  });
  useEffect(
    () => () => {
      globalThis.isMainWindow = previousIsMainWindow;
    },
    [previousIsMainWindow],
  );

  const interfaceModeMock = useMemo(
    () => (onModeChange ? { mode, setMode: onModeChange } : undefined),
    [mode, onModeChange],
  );

  return (
    <InterfaceModeSeed key={`${mode}-${toolbar ?? 'composed'}`} mode={mode}>
      <InterfaceModeMockContext.Provider value={interfaceModeMock}>
        <MainMenuMockContext.Provider value={mainMenu}>
          <SyncStatusMockContext.Provider value={syncStatus}>
            <ShellBody {...props} />
          </SyncStatusMockContext.Provider>
        </MainMenuMockContext.Provider>
      </InterfaceModeMockContext.Provider>
    </InterfaceModeSeed>
  );
}

export default CurrentAppShell;

// #endregion
