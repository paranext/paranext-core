/**
 * Version history bet. In Simple, the project's versions are a closable tab in the third column:
 * clicking a version shows its change — the version compared with the one before it — read-only
 * over the project text, with Previous change and Next change, a Restore split button and a ⋮ menu
 * of view options in its bar; Open full history opens the full window. In Power, the tab floats as
 * that full window: the versions on the left and the selected version's change on the right, or,
 * when the window is narrow, the list alone, a version's change replacing it until Back.
 *
 * Who may name, restore or undo follows the Paratext role the strip sets; the mode sets who is
 * signed in (Saroj in Simple, Donna in Power) and how the history shows, not the app's layout.
 */
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  sonner,
  TooltipProvider,
} from 'platform-bible-react';
import { ArrowDown, ArrowUp, Check, ChevronDown, Info, Maximize2, X } from 'lucide-react';
import { type KeyboardEvent, useEffect, useRef } from 'react';
import { TAB_GROUP_RESOURCES } from '@renderer/components/docking/dock-tab-group.util';
import { SIMPLE_PANEL_ID_RESOURCES } from '@renderer/components/docking/simple-layout.data';
import { type CurrentAppShellTab, toRcDockTab } from '../../../platform/current-app-shell';
import type { CombinedBet } from '../combined-bet.model';
import { type Mode, personaOf, useMode } from '../combined-design-options';
import {
  type CardSelection,
  cardSelectionClassName,
  type TabPlacement,
  useCardSelection,
  useCombinedEditor,
} from '../combined-editor.context';
import { COMBINED_BOOK, COMBINED_BOOK_NAME } from '../combined-text.data';
import { PROJECT_SHORT_NAME, TEAM, type VerseRef, type Version } from './version-history-data';
import { VersionHistoryDialogs } from './version-history-dialogs';
import {
  findVersion,
  isLatestVersion,
  NameVersionButton,
  ReadOnlyRoleLine,
  useSelectVersion,
  VersionDetail,
  VersionSummary,
} from './version-history-editor';
import {
  activeFilterCount,
  type HistoryScope,
  listedVersions,
  resetHistoryState,
  setHistoryState,
  useHistoryState,
  VERSION_HISTORY_FULL_TAB_ID,
  VERSION_HISTORY_TAB_ID,
  type WhenFilter,
  type WhoFilter,
} from './version-history-store';

const TAB_ID = VERSION_HISTORY_TAB_ID;
const FULL_TAB_ID = VERSION_HISTORY_FULL_TAB_ID;
const READ_ONLY_TOAST_ID = 'combined-version-history-read-only';
const OPEN_COMMAND = 'combinedVersionHistory.open';

/** Power's floating tab: wide enough for the versions beside a version's change. */
const POWER_FLOAT_SIZE = { width: 960, height: 640 };

const STRINGS = {
  tabTitle: 'Version history',
  menuLabel: 'Version history',
  menuNotes: 'Design story: opens the Version history tab, also after it was closed',
  versionsLabel: 'Versions',
  toolbarLabel: 'Version history toolbar',
  filters: 'Filters',
  clearFilters: 'Clear filters',
  versionCount: (count: number) => `${count} version${count === 1 ? '' : 's'}`,
  showing: (count: number, total: number) =>
    `Showing ${count} of ${total} version${total === 1 ? '' : 's'}`,
  noMatch: 'No versions match this filter.',
  whoFilter: 'Who changed it',
  changedByMe: 'Changed by me',
  anyone: 'Anyone',
  whenFilter: 'When',
  whenOptions: {
    any: 'Any time',
    today: 'Today',
    '7': 'Last 7 days',
    '30': 'Last 30 days',
  } satisfies Record<WhenFilter, string>,
  readOnlyEarlier: 'Viewing an earlier version — read-only',
  readOnlyLatest: 'Viewing version history — read-only',
  scopeFilter: 'Versions of',
  scopeChapter: (chapter: number) => `${COMBINED_BOOK_NAME} ${chapter}`,
  scopeBook: COMBINED_BOOK_NAME,
  scopeProject: `All books (${PROJECT_SHORT_NAME})`,
  newerVersion: 'Newer version',
  olderVersion: 'Older version',
  newestVersion: 'This is the newest version in the list',
  oldestVersion: 'This is the oldest version in the list',
  openFullHistory: 'Open full history',
  openFullHistoryTitle: 'Open the full history: every version beside the selected one’s changes',
};

const SCOPES: readonly HistoryScope[] = ['chapter', 'book', 'project'];

const WHO_OPTIONS: readonly WhoFilter[] = [
  'me',
  'all',
  ...TEAM.map((user): WhoFilter => `user:${user}`),
];
const WHEN_OPTIONS: readonly WhenFilter[] = ['any', 'today', '7', '30'];

function scopeLabel(scope: HistoryScope, chapter: number) {
  if (scope === 'chapter') return STRINGS.scopeChapter(chapter);
  return scope === 'book' ? STRINGS.scopeBook : STRINGS.scopeProject;
}

function whoLabel(who: WhoFilter) {
  if (who === 'me') return STRINGS.changedByMe;
  if (who === 'all') return STRINGS.anyone;
  return who.slice(5);
}

// #region Filters

/** A filter in the caption, as the Comments tab has them: its value with a chevron. */
function FilterChip<T extends string>({
  name,
  value,
  options,
  labelOf,
  onChange,
}: {
  name: string;
  value: T;
  options: readonly T[];
  labelOf: (option: T) => string;
  onChange: (option: T) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="tw:h-6 tw:max-w-56 tw:min-w-0 tw:shrink tw:gap-0.5 tw:px-1 tw:text-xs tw:font-medium"
          aria-label={`${name}: ${labelOf(value)}`}
        >
          <span className="tw:truncate">{labelOf(value)}</span>
          <ChevronDown className="tw:size-3 tw:shrink-0" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent collisionPadding={8} align="start">
        {options.map((option) => (
          <DropdownMenuItem key={option} onSelect={() => onChange(option)}>
            <Check className={`tw:size-4 ${option === value ? '' : 'tw:invisible'}`} />
            {labelOf(option)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The filters inline, as the Comments tab's caption: "Genesis 1 ▾ · Anyone ▾ · Any time ▾" (the
 * scope only for those who may switch it), and Clear filters while any is on.
 */
function InlineFilters({ hasScope }: { hasScope: boolean }) {
  const history = useHistoryState();
  const { location } = useCombinedEditor();
  const dot = (
    <span className="tw:shrink-0 tw:px-0.5" aria-hidden>
      ·
    </span>
  );
  return (
    <div
      role="group"
      aria-label={STRINGS.filters}
      className="tw:flex tw:min-w-0 tw:items-center tw:text-xs tw:font-medium tw:text-muted-foreground"
    >
      {hasScope && (
        <>
          <FilterChip
            name={STRINGS.scopeFilter}
            value={history.scope}
            options={SCOPES}
            labelOf={(scope) => scopeLabel(scope, location.chapter)}
            onChange={(scope) => setHistoryState(() => ({ scope }))}
          />
          {dot}
        </>
      )}
      <FilterChip
        name={STRINGS.whoFilter}
        value={history.who}
        options={WHO_OPTIONS}
        labelOf={whoLabel}
        onChange={(who) => setHistoryState(() => ({ who }))}
      />
      {dot}
      <FilterChip
        name={STRINGS.whenFilter}
        value={history.when}
        options={WHEN_OPTIONS}
        labelOf={(when) => STRINGS.whenOptions[when]}
        onChange={(when) => setHistoryState(() => ({ when }))}
      />
      {activeFilterCount(history) > 0 && (
        <Button
          variant="ghost"
          size="icon"
          className="tw:size-6 tw:shrink-0"
          aria-label={STRINGS.clearFilters}
          title={STRINGS.clearFilters}
          onClick={() => setHistoryState(() => ({ who: 'all', when: 'any' }))}
        >
          <X className="tw:size-3.5" />
        </Button>
      )}
    </div>
  );
}

// #endregion

// #region The list

function VersionRow({
  version,
  isActive,
  isTabStop,
  onToggle,
  onOpenRef,
  isShownOverText,
}: {
  version: Version;
  isActive: boolean;
  /** In Simple's tab: the row also shows whether its version shows over the project text. */
  isShownOverText: boolean;
  isTabStop: boolean;
  onToggle: () => void;
  onOpenRef: (ref?: VerseRef) => void;
}) {
  const selection = useCardSelection('versionHistory', version.id);
  let shown: CardSelection = isActive ? 'active' : undefined;
  if (!isActive && isShownOverText) shown = selection;
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onToggle();
  };
  return (
    <div
      role="option"
      aria-selected={isActive}
      tabIndex={isTabStop ? 0 : -1}
      data-version-id={version.id}
      className={`tw:flex tw:min-h-8 tw:cursor-pointer tw:items-start tw:border-b tw:px-3 tw:py-1.5 tw:text-sm ${cardSelectionClassName(shown)}`}
      onClick={onToggle}
      onKeyDown={onKeyDown}
    >
      <VersionSummary version={version} onOpenRef={onOpenRef} />
    </div>
  );
}

/** Newer or older version, from a toolbar: steps the selection through the list. */
function StepButton({
  direction,
  target,
  onStep,
}: {
  direction: 'newer' | 'older';
  target: Version | undefined;
  onStep: (version: Version) => void;
}) {
  const isNewer = direction === 'newer';
  const label = isNewer ? STRINGS.newerVersion : STRINGS.olderVersion;
  const Icon = isNewer ? ArrowUp : ArrowDown;
  const button = (
    <Button
      variant="outline"
      size="icon"
      className="tw:size-7 tw:shrink-0"
      aria-label={label}
      title={target ? label : undefined}
      disabled={!target}
      onClick={() => target && onStep(target)}
    >
      <Icon className="tw:size-4" />
    </Button>
  );
  if (target) return button;
  // A disabled button gets no pointer events, so the span carries the tooltip.
  return (
    <span
      className="tw:inline-flex tw:shrink-0"
      title={isNewer ? STRINGS.newestVersion : STRINGS.oldestVersion}
    >
      {button}
    </span>
  );
}

/**
 * The versions as a list box with one selected (or none), Newer and Older for the toolbar, and Up
 * and Down to move the selection. A filter that hides the selected version selects the newest one
 * it shows.
 */
function useVersionList({
  listed,
  selectedId,
  select,
  deselect,
}: {
  listed: readonly Version[];
  selectedId: string | undefined;
  select: (versionId: string) => void;
  deselect: () => void;
}) {
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const listRef = useRef<HTMLDivElement>(null);
  const listedKey = listed.map((version) => version.id).join('|');
  useEffect(() => {
    if (!selectedId || listedKey.split('|').includes(selectedId)) return;
    const newest = listedKey.split('|')[0];
    if (newest) select(newest);
    else deselect();
    // Only a change in what the list shows should move the selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listedKey]);

  const selectedIndex = listed.findIndex((version) => version.id === selectedId);
  const tabStopId = selectedIndex >= 0 ? selectedId : listed[0]?.id;
  const step = (version: Version) => {
    select(version.id);
    listRef.current?.querySelector(`[data-version-id="${version.id}"]`)?.scrollIntoView({
      block: 'nearest',
    });
  };
  const steps = (
    <div className="tw:ms-auto tw:flex tw:items-center tw:gap-1">
      {/* Newer is up the list; with nothing selected, Older opens the newest version. */}
      <StepButton
        direction="newer"
        target={selectedIndex > 0 ? listed[selectedIndex - 1] : undefined}
        onStep={step}
      />
      <StepButton
        direction="older"
        target={selectedIndex >= 0 ? listed[selectedIndex + 1] : listed[0]}
        onStep={step}
      />
    </div>
  );
  /** Up and Down select the version above or below the focused one, and move focus with it. */
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const row =
      event.target instanceof HTMLElement ? event.target.closest('[data-version-id]') : undefined;
    if (!(row instanceof HTMLElement) || event.target !== row) return;
    const index = listed.findIndex((version) => version.id === row.dataset.versionId);
    const next = listed[index + (event.key === 'ArrowDown' ? 1 : -1)];
    event.preventDefault();
    if (!next) return;
    select(next.id);
    listRef.current?.querySelector<HTMLElement>(`[data-version-id="${next.id}"]`)?.focus();
  };
  return { listRef, tabStopId, steps, onKeyDown };
}

function VersionListBox({
  list,
  listed,
  selectedId,
  onToggle,
  onOpenRef,
  isShownOverText = false,
}: {
  list: ReturnType<typeof useVersionList>;
  isShownOverText?: boolean;
  listed: readonly Version[];
  selectedId: string | undefined;
  onToggle: (version: Version) => void;
  onOpenRef: (version: Version, ref?: VerseRef) => void;
}) {
  return (
    <div
      ref={list.listRef}
      role="listbox"
      aria-label={STRINGS.versionsLabel}
      // The rows carry the tab stop (one at a time); the list itself is focusable only by script.
      tabIndex={-1}
      className="tw:min-h-0 tw:flex-1 tw:overflow-auto"
      onKeyDown={list.onKeyDown}
    >
      {listed.length === 0 ? (
        <p className="tw:p-4 tw:text-sm tw:text-muted-foreground">{STRINGS.noMatch}</p>
      ) : (
        listed.map((version) => (
          <VersionRow
            key={version.id}
            version={version}
            isActive={version.id === selectedId}
            isTabStop={version.id === list.tabStopId}
            onToggle={() => onToggle(version)}
            onOpenRef={(ref) => onOpenRef(version, ref)}
            isShownOverText={isShownOverText}
          />
        ))
      )}
    </div>
  );
}

/**
 * Simple's tab: the editor's chapter's versions. Clicking one shows its change over the project
 * text; clicking it again goes back to the text. Open full history opens the full window.
 */
function VersionHistoryPanel() {
  const history = useHistoryState();
  const { takeover, showProjectText, location, goTo, placeTab } = useCombinedEditor();
  const selectVersion = useSelectVersion();
  const listed = listedVersions(
    { ...history, scope: 'chapter', who: 'all', when: 'any', query: '' },
    location.chapter,
  );
  const selectedId = takeover?.owner === 'versionHistory' ? takeover.cardId : undefined;
  const list = useVersionList({
    listed,
    selectedId,
    select: selectVersion,
    deselect: showProjectText,
  });
  return (
    <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background tw:text-foreground">
      <div
        role="toolbar"
        aria-label={STRINGS.toolbarLabel}
        className="tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-2 tw:border-b tw:px-2 tw:py-1.5"
      >
        <span className="tw:text-xs tw:font-medium">{STRINGS.scopeChapter(location.chapter)}</span>
        <span className="tw:shrink-0 tw:text-xs tw:whitespace-nowrap tw:text-muted-foreground">
          {STRINGS.versionCount(listed.length)}
        </span>
        <NameVersionButton />
        <Button
          variant="ghost"
          size="icon"
          className="tw:size-7 tw:shrink-0"
          aria-label={STRINGS.openFullHistory}
          title={STRINGS.openFullHistoryTitle}
          onClick={() => openFullHistory(placeTab)}
        >
          <Maximize2 className="tw:size-4" />
        </Button>
        {list.steps}
      </div>
      <ReadOnlyRoleLine />
      <VersionListBox
        isShownOverText
        list={list}
        listed={listed}
        selectedId={selectedId}
        onToggle={(version) =>
          version.id === selectedId ? showProjectText() : selectVersion(version.id)
        }
        onOpenRef={(version, ref) => {
          selectVersion(version.id);
          if (ref) goTo({ book: COMBINED_BOOK, chapter: ref.chapter, verse: ref.verse });
        }}
      />
    </div>
  );
}

/**
 * The full window: the versions, filtered by scope, person and date, on the left; the selected
 * version's change on the right. Narrower than 45rem, only the list shows, and selecting a version
 * shows its change in its place, with Back to the list.
 */
function VersionHistoryWindow() {
  const history = useHistoryState();
  const { location, goTo } = useCombinedEditor();
  const listed = listedVersions(history, location.chapter);
  const selectedId = history.windowSelected;
  const select = (versionId: string) =>
    setHistoryState(() => ({ windowSelected: versionId, isDrilledDown: true }));
  const list = useVersionList({
    listed,
    selectedId,
    select,
    deselect: () => setHistoryState(() => ({ windowSelected: undefined, isDrilledDown: false })),
  });
  const isFiltered = activeFilterCount(history) > 0;
  const isDetailShown = history.isDrilledDown && !!findVersion(history, selectedId);
  return (
    <div className="tw:@container/window tw:flex tw:h-full tw:overflow-hidden tw:bg-background tw:text-foreground">
      <section
        aria-label={STRINGS.versionsLabel}
        className={`${isDetailShown ? 'tw:hidden' : 'tw:flex'} tw:w-full tw:min-w-0 tw:flex-col tw:@min-[45rem]/window:flex tw:@min-[45rem]/window:w-[24rem] tw:@min-[45rem]/window:shrink-0 tw:@min-[45rem]/window:border-e`}
      >
        <div
          role="toolbar"
          aria-label={STRINGS.toolbarLabel}
          className="tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-2 tw:border-b tw:px-2 tw:py-1.5"
        >
          <InlineFilters hasScope />
          {!isFiltered && (
            <span className="tw:shrink-0 tw:text-xs tw:whitespace-nowrap tw:text-muted-foreground">
              {STRINGS.versionCount(listed.length)}
            </span>
          )}
          {list.steps}
        </div>
        {isFiltered && (
          <div
            className="tw:shrink-0 tw:border-b tw:px-3 tw:py-1 tw:text-xs tw:text-muted-foreground"
            aria-live="polite"
          >
            {STRINGS.showing(listed.length, history.versions.length)}
          </div>
        )}
        <div className="tw:flex tw:shrink-0 tw:border-b tw:px-2 tw:py-1.5 tw:empty:hidden">
          <NameVersionButton />
        </div>
        <ReadOnlyRoleLine />
        <VersionListBox
          list={list}
          listed={listed}
          selectedId={selectedId}
          onToggle={(version) => select(version.id)}
          onOpenRef={(version, ref) => {
            select(version.id);
            if (ref) goTo({ book: COMBINED_BOOK, chapter: ref.chapter, verse: ref.verse });
          }}
        />
      </section>
      <section
        className={`${isDetailShown ? 'tw:flex' : 'tw:hidden'} tw:min-w-0 tw:flex-1 tw:flex-col tw:@min-[45rem]/window:flex`}
      >
        <VersionDetail versionId={selectedId} />
      </section>
    </div>
  );
}

/** The tab shows the history as the mode has it. */
function VersionHistoryTab() {
  return useMode() === 'power' ? <VersionHistoryWindow /> : <VersionHistoryPanel />;
}

// #endregion

// #region The tabs' places, the dialogs and the read-only toast

const TAB: CurrentAppShellTab = {
  id: TAB_ID,
  tabTitle: STRINGS.tabTitle,
  tabIconName: 'rotate-ccw-clock',
  tabTooltip: STRINGS.tabTitle,
  isClosable: true,
  content: <VersionHistoryTab />,
};

const FULL_TAB: CurrentAppShellTab = {
  id: FULL_TAB_ID,
  tabTitle: STRINGS.tabTitle,
  tabIconName: 'rotate-ccw-clock',
  tabTooltip: STRINGS.tabTitle,
  isClosable: true,
  content: <VersionHistoryWindow />,
};

/** A tab as rc-dock adds it back, as the window's layout has it: with a tooltip provider. */
function tabToAdd(tab: CurrentAppShellTab) {
  return toRcDockTab(
    { ...tab, content: <TooltipProvider>{tab.content}</TooltipProvider> },
    TAB_GROUP_RESOURCES,
  );
}

/** Simple's full window: floating, as big as the screen comfortably allows. */
function fullWindowPlacement(): TabPlacement {
  return {
    kind: 'floating',
    width: Math.min(1100, window.innerWidth - 96),
    height: Math.min(720, window.innerHeight - 160),
  };
}

/** Opens Simple's full window, or brings it forward when it is open. */
function openFullHistory(placeTab: (tabId: string, tab: unknown, placement: TabPlacement) => void) {
  placeTab(FULL_TAB_ID, tabToAdd(FULL_TAB), fullWindowPlacement());
}

function placementFor(mode: Mode): TabPlacement {
  return mode === 'power'
    ? { kind: 'floating', ...POWER_FLOAT_SIZE }
    : { kind: 'docked', panelId: SIMPLE_PANEL_ID_RESOURCES };
}

/**
 * Always rendered with the window, whether or not the tab is open: follows the mode (who is signed
 * in, and where the tab is: docked in Simple, floating in Power), reopens the tab from the project
 * ☰ menu, and shows the dialogs and the read-only toast.
 */
function VersionHistoryOverlay() {
  const history = useHistoryState();
  const mode = useMode();
  const { takeover, placeTab, onMainMenuCommand, showProjectText } = useCombinedEditor();
  const selectedId = takeover?.owner === 'versionHistory' ? takeover.cardId : undefined;
  const selected = findVersion(history, selectedId);
  const isSelectedLatest = !!selected && isLatestVersion(history, selected);
  const isFirstPlacementRef = useRef(true);

  // A new window starts from the sample history.
  useEffect(() => resetHistoryState(), []);

  useEffect(() => {
    setHistoryState(() => ({ me: personaOf(mode) }));
  }, [mode]);

  // Power shows a version in the full window, not over the project text.
  useEffect(() => {
    if (mode === 'power' && selectedId) showProjectText();
  }, [mode, selectedId, showProjectText]);

  // The window opens with the tab docked; in Power it floats, and switching the mode moves it.
  useEffect(() => {
    const isFirst = isFirstPlacementRef.current;
    isFirstPlacementRef.current = false;
    if (isFirst && mode === 'simple') return undefined;
    // The dock reports itself once it has mounted, after this overlay's first render.
    const timer = setTimeout(() => placeTab(TAB_ID, tabToAdd(TAB), placementFor(mode)));
    return () => clearTimeout(timer);
  }, [mode, placeTab]);

  useEffect(
    () =>
      onMainMenuCommand(OPEN_COMMAND, () => placeTab(TAB_ID, tabToAdd(TAB), placementFor(mode))),
    [onMainMenuCommand, placeTab, mode],
  );

  // While a version shows over the project text, a toast says the text is read-only; it goes when
  // the version closes, whether from the tab, the editor's Back to text, or another bet's card.
  useEffect(() => {
    if (!selectedId) {
      sonner.dismiss(READ_ONLY_TOAST_ID);
      return;
    }
    sonner(isSelectedLatest ? STRINGS.readOnlyLatest : STRINGS.readOnlyEarlier, {
      id: READ_ONLY_TOAST_ID,
      duration: Infinity,
      icon: <Info className="tw:size-4" />,
    });
  }, [selectedId, isSelectedLatest]);
  useEffect(
    () => () => {
      sonner.dismiss(READ_ONLY_TOAST_ID);
    },
    [],
  );

  return <VersionHistoryDialogs />;
}

// #endregion

export const versionHistoryBet: CombinedBet = {
  id: 'versionHistory',
  name: 'Version history',
  description:
    'The strip sets the Paratext role (Translator, Administrator, Consultant, Observer) and the mode (Simple · Saroj, Power · Donna). In Simple, click a version in the Version history tab: its change (the version compared with the one before) shows read-only over the project text, with Previous change and Next change (Alt+↑/↓), the Restore split button (restore the chapter; the chevron restores the book, restores to before this change, or undoes it) and the ⋮ menu (Show difference, Hide unchanged verses, how changed words show). Click a changed verse to bring back its earlier text. Open full history opens the full window. In Power, the tab floats as the full window: versions on the left, the selected version’s change on the right; make it narrow and a version’s change replaces the list until Back. A translator restores Genesis only; an administrator also Ruth and undoes changes; a consultant only names versions; an observer only looks.',
  tabs: [{ column: 'resources', tab: TAB }],
  initialActiveTabIds: [TAB_ID],
  projectMenuItems: [
    {
      label: STRINGS.menuLabel,
      localizeNotes: STRINGS.menuNotes,
      group: 'platform.projectTop',
      order: 5,
      command: OPEN_COMMAND,
    },
  ],
  overlay: <VersionHistoryOverlay />,
};
