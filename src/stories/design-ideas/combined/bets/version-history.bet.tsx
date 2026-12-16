/**
 * Version history bet: the project's versions as a closable tab in Simple's third column (for
 * Donna, it opens floating). Clicking a version shows its change — the version compared with the
 * one before it — read-only, in the project editor (or as the strip's Q1 says, beside the project
 * text in a dialog), with Previous change and Next change in the bar and Show difference and Hide
 * unchanged verses in its ⋮ menu. The tab's own arrows step to the newer or older version.
 *
 * Saroj sees only the current chapter's history, without filters. Donna can switch between the
 * chapter, Genesis and every book, and filter by person and date. The strip's design options switch
 * where the diff shows (Q1), how a large diff is navigated (Q2), the restore options (Q3) and the
 * filters (Q4).
 */
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  sonner,
  TooltipProvider,
} from 'platform-bible-react';
import { ArrowDown, ArrowUp, Check, ChevronDown, Info, ListFilter, Search, X } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useEffect, useRef } from 'react';
import { TAB_GROUP_RESOURCES } from '@renderer/components/docking/dock-tab-group.util';
import { SIMPLE_PANEL_ID_RESOURCES } from '@renderer/components/docking/simple-layout.data';
import { type CurrentAppShellTab, toRcDockTab } from '../../../platform/current-app-shell';
import type { CombinedBet } from '../combined-bet.model';
import { type Role, useDesignOption, useRole } from '../combined-design-options';
import {
  cardSelectionClassName,
  type TabPlacement,
  useCardSelection,
  useCombinedEditor,
} from '../combined-editor.context';
import { COMBINED_BOOK, COMBINED_BOOK_NAME } from '../combined-text.data';
import {
  PROJECT_SHORT_NAME,
  TEAM,
  USER_BY_ROLE,
  type VerseRef,
  type Version,
} from './version-history-data';
import { VersionHistoryDialogs } from './version-history-dialogs';
import {
  CompareDialog,
  findVersion,
  isLatestVersion,
  useSelectVersion,
  VersionActions,
  VersionSummary,
} from './version-history-editor';
import {
  DIFF_PLACEMENT_OPTION,
  FILTERING_OPTION,
  toDiffPlacement,
  toVersionFiltering,
  VERSION_HISTORY_DESIGN_OPTIONS,
  VERSION_HISTORY_TAB_ID,
} from './version-history-options';
import {
  activeFilterCount,
  type HistoryScope,
  listedVersions,
  resetHistoryState,
  setHistoryState,
  useHistoryState,
  type WhenFilter,
  type WhoFilter,
} from './version-history-store';

const TAB_ID = VERSION_HISTORY_TAB_ID;
const READ_ONLY_TOAST_ID = 'combined-version-history-read-only';
const OPEN_COMMAND = 'combinedVersionHistory.open';

/** Donna's floating tab: as big as a side column, and tall enough for a dozen versions. */
const FLOAT_SIZE = { width: 480, height: 600 };

const STRINGS = {
  tabTitle: 'Version history',
  menuLabel: 'Version history',
  menuNotes: 'Design story: opens the Version history tab, also after it was closed',
  versionsLabel: 'Versions',
  toolbarLabel: 'Version history toolbar',
  filters: 'Filters',
  filtersOn: (count: number) => `Filters, ${count} on`,
  filtersTitle: 'Filter by person and by date',
  clearFilters: 'Clear filters',
  clearAll: 'Clear all',
  versionCount: (count: number) => `${count} version${count === 1 ? '' : 's'}`,
  showing: (count: number, total: number) =>
    `Showing ${count} of ${total} version${total === 1 ? '' : 's'}`,
  searchNames: 'Search version names',
  searchTitle:
    'Searches the names saved with versions, such as “Draft 1”. It does not search the text itself, notes, people or dates.',
  noMatch: 'No versions match this search or filter.',
  who: 'Who changed it',
  whoFilter: 'Who changed it',
  changedByMe: 'Changed by me',
  allVersions: 'All versions',
  anyone: 'Anyone',
  when: 'When',
  whenFilter: 'When',
  whenOptions: {
    any: 'Any time',
    today: 'Today',
    '7': 'Last 7 days',
    '30': 'Last 30 days',
  } satisfies Record<WhenFilter, string>,
  readOnlyEarlier: 'Viewing an earlier version — read-only',
  readOnlyLatest: 'Viewing version history — read-only',
  scopeLabel: 'Show the versions of this chapter, this book or every book',
  scopeFilter: 'Versions of',
  scopeChapter: (chapter: number) => `${COMBINED_BOOK_NAME} ${chapter}`,
  scopeBook: COMBINED_BOOK_NAME,
  scopeProject: `All books (${PROJECT_SHORT_NAME})`,
  newerVersion: 'Newer version',
  olderVersion: 'Older version',
  newestVersion: 'This is the newest version in the list',
  oldestVersion: 'This is the oldest version in the list',
  compareIntro:
    'Pick a version in the editor’s bar to see what it changed, as Compare versions does in Paratext 9.',
  compareVersions: 'Compare versions',
  selectedVersion: 'Shown in the editor',
};

const SCOPES: readonly HistoryScope[] = ['chapter', 'book', 'project'];

const WHO_OPTIONS: readonly WhoFilter[] = [
  'me',
  'all',
  ...TEAM.map((user): WhoFilter => `user:${user}`),
];
const WHEN_OPTIONS: readonly WhenFilter[] = ['any', 'today', '7', '30'];

const ACTIVE_FILTER_CLASS = 'tw:border-primary tw:ring-1 tw:ring-primary';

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

/** Today's filters: who and when in a popover behind a Filters button. */
function FiltersPopover() {
  const history = useHistoryState();
  const count = activeFilterCount(history);
  const isFiltered = count > 0 || !!history.query;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={`tw:h-7 tw:shrink-0 tw:gap-1.5 tw:px-2 tw:font-normal ${count ? ACTIVE_FILTER_CLASS : ''}`}
          aria-label={count ? STRINGS.filtersOn(count) : STRINGS.filters}
          title={STRINGS.filtersTitle}
        >
          <ListFilter className="tw:size-4" />
          {STRINGS.filters}
          {count > 0 && (
            <span className="tw:inline-flex tw:h-4 tw:min-w-4 tw:items-center tw:justify-center tw:rounded-full tw:bg-primary tw:px-1 tw:text-[0.65rem] tw:leading-none tw:text-primary-foreground">
              {count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="tw:w-80 tw:space-y-3 tw:p-3">
        <div className="tw:flex tw:items-center tw:justify-between">
          <span className="tw:text-sm tw:font-semibold">{STRINGS.filters}</span>
          {isFiltered && (
            <Button
              variant="link"
              className="tw:h-auto tw:p-0 tw:text-xs"
              onClick={() => setHistoryState(() => ({ who: 'all', when: 'any', query: '' }))}
            >
              {STRINGS.clearAll}
            </Button>
          )}
        </div>
        <div className="tw:space-y-1">
          <Label htmlFor="combined-version-history-who" className="tw:text-xs tw:font-semibold">
            {STRINGS.who}
          </Label>
          <Select
            value={history.who}
            onValueChange={(value) => {
              const who = WHO_OPTIONS.find((option) => option === value);
              if (who) setHistoryState(() => ({ who }));
            }}
          >
            <SelectTrigger
              id="combined-version-history-who"
              className={`tw:h-8 tw:w-full ${history.who !== 'all' ? ACTIVE_FILTER_CLASS : ''}`}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="me">{STRINGS.changedByMe}</SelectItem>
              <SelectItem value="all">{STRINGS.allVersions}</SelectItem>
              <SelectSeparator />
              {TEAM.map((user) => (
                <SelectItem key={user} value={`user:${user}`}>
                  {user}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="tw:space-y-1">
          <Label htmlFor="combined-version-history-when" className="tw:text-xs tw:font-semibold">
            {STRINGS.when}
          </Label>
          <Select
            value={history.when}
            onValueChange={(value) => {
              const when = WHEN_OPTIONS.find((option) => option === value);
              if (when) setHistoryState(() => ({ when }));
            }}
          >
            <SelectTrigger
              id="combined-version-history-when"
              className={`tw:h-8 tw:w-full ${history.when !== 'any' ? ACTIVE_FILTER_CLASS : ''}`}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WHEN_OPTIONS.map((option) => (
                <SelectItem key={option} value={option}>
                  {STRINGS.whenOptions[option]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** The scope as a Select, for the filters that are not inline. */
function ScopeSelect() {
  const history = useHistoryState();
  const { location } = useCombinedEditor();
  return (
    <Select
      value={history.scope}
      onValueChange={(value) => {
        const scope = SCOPES.find((option) => option === value);
        if (scope) setHistoryState(() => ({ scope }));
      }}
    >
      <SelectTrigger
        size="sm"
        aria-label={STRINGS.scopeLabel}
        title={STRINGS.scopeLabel}
        className="tw:h-7 tw:w-auto tw:gap-1 tw:font-medium"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {SCOPES.map((scope) => (
          <SelectItem key={scope} value={scope}>
            {scopeLabel(scope, location.chapter)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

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
          aria-label={name}
          title={`${name}: ${labelOf(value)}`}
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

function VersionRow({ version, isTabStop }: { version: Version; isTabStop: boolean }) {
  const history = useHistoryState();
  const { showProjectText, goTo } = useCombinedEditor();
  const selectVersion = useSelectVersion();
  const selection = useCardSelection('versionHistory', version.id);
  const isActive = selection === 'active' || history.comparing === version.id;
  const toggle = () => (isActive ? showProjectText() : selectVersion(version.id));
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    toggle();
  };
  /**
   * A changed chapter's link: shows this version at that verse. Another book's link has no verse to
   * go to and only shows the version.
   */
  const openRef = (ref?: VerseRef) => {
    selectVersion(version.id);
    if (ref) goTo({ book: COMBINED_BOOK, chapter: ref.chapter, verse: ref.verse });
  };
  return (
    <div
      className={`tw:border-b tw:px-3 tw:text-sm ${cardSelectionClassName(isActive ? 'active' : selection)}`}
    >
      <div
        role="option"
        aria-selected={isActive}
        tabIndex={isTabStop ? 0 : -1}
        data-version-id={version.id}
        className="tw:flex tw:min-h-8 tw:cursor-pointer tw:items-start tw:py-1.5"
        onClick={toggle}
        onKeyDown={onKeyDown}
      >
        <VersionSummary version={version} onOpenRef={openRef} />
      </div>
      {isActive && (
        <div className="tw:pb-1.5">
          <VersionActions versionId={version.id} />
        </div>
      )}
    </div>
  );
}

/** Newer or older version, from the tab's header: steps the selection through the list. */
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

function VersionHistoryTab() {
  const history = useHistoryState();
  const role = useRole();
  const { takeover, showProjectText, location } = useCombinedEditor();
  const selectVersion = useSelectVersion();
  const placement = toDiffPlacement(useDesignOption(DIFF_PLACEMENT_OPTION));
  const filtering = toVersionFiltering(useDesignOption(FILTERING_OPTION));
  const listed = listedVersions(history, location.chapter);
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const listRef = useRef<HTMLDivElement>(null);
  const isFiltered = filtering !== 'none' && (activeFilterCount(history) > 0 || !!history.query);
  const selectedId =
    history.comparing ?? (takeover?.owner === 'versionHistory' ? takeover.cardId : undefined);
  const hasScope = role === 'donna';

  // A filter that hides the selected version selects the newest one it shows.
  const listedKey = listed.map((version) => version.id).join('|');
  useEffect(() => {
    if (!selectedId || listedKey.split('|').includes(selectedId)) return;
    const newest = listedKey.split('|')[0];
    if (newest) selectVersion(newest);
    else showProjectText();
    // Only a change in what the list shows should move the selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listedKey]);

  const selectedIndex = listed.findIndex((version) => version.id === selectedId);
  const tabStopId = selectedIndex >= 0 ? selectedId : listed[0]?.id;
  // Newer is up the list; with nothing selected, Older opens the newest version.
  const newer = selectedIndex > 0 ? listed[selectedIndex - 1] : undefined;
  const older = selectedIndex >= 0 ? listed[selectedIndex + 1] : listed[0];
  const step = (version: Version) => {
    selectVersion(version.id);
    listRef.current?.querySelector(`[data-version-id="${version.id}"]`)?.scrollIntoView({
      block: 'nearest',
    });
  };

  /** Up and Down select the version above or below the focused one, and move focus with it. */
  const onListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const row =
      event.target instanceof HTMLElement ? event.target.closest('[data-version-id]') : undefined;
    if (!(row instanceof HTMLElement) || event.target !== row) return;
    const index = listed.findIndex((version) => version.id === row.dataset.versionId);
    const next = listed[index + (event.key === 'ArrowDown' ? 1 : -1)];
    event.preventDefault();
    if (!next) return;
    selectVersion(next.id);
    listRef.current?.querySelector<HTMLElement>(`[data-version-id="${next.id}"]`)?.focus();
  };

  let filters: ReactNode;
  if (filtering === 'aligned') filters = <InlineFilters hasScope={hasScope} />;
  else
    filters = (
      <>
        {hasScope && <ScopeSelect />}
        {filtering === 'current' && <FiltersPopover />}
        {filtering === 'current' && activeFilterCount(history) > 0 && (
          <Button
            variant="ghost"
            size="icon"
            className="tw:-ms-1 tw:size-7 tw:shrink-0"
            aria-label={STRINGS.clearFilters}
            title={STRINGS.clearFilters}
            onClick={() => setHistoryState(() => ({ who: 'all', when: 'any' }))}
          >
            <X className="tw:size-4" />
          </Button>
        )}
        {!hasScope && filtering === 'none' && (
          <span className="tw:text-xs tw:font-medium">
            {STRINGS.scopeChapter(location.chapter)}
          </span>
        )}
      </>
    );
  const selected = findVersion(history, selectedId);

  return (
    <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background tw:text-foreground">
      <div
        role="toolbar"
        aria-label={STRINGS.toolbarLabel}
        className="tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-2 tw:border-b tw:px-2 tw:py-1.5"
      >
        {filters}
        {!isFiltered && (
          <span className="tw:shrink-0 tw:text-xs tw:whitespace-nowrap tw:text-muted-foreground">
            {STRINGS.versionCount(listed.length)}
          </span>
        )}
        {filtering === 'current' && (
          <div className="tw:relative tw:max-w-72 tw:min-w-32 tw:flex-1">
            <Search className="tw:pointer-events-none tw:absolute tw:start-2 tw:top-1.5 tw:size-4 tw:text-muted-foreground" />
            <Input
              aria-label={STRINGS.searchNames}
              placeholder={STRINGS.searchNames}
              title={STRINGS.searchTitle}
              value={history.query}
              onChange={(event) => setHistoryState(() => ({ query: event.target.value }))}
              className={`tw:h-7 tw:w-full tw:ps-7 tw:text-sm ${history.query ? ACTIVE_FILTER_CLASS : ''}`}
            />
          </div>
        )}
        <div className="tw:ms-auto tw:flex tw:items-center tw:gap-1">
          <StepButton direction="newer" target={newer} onStep={step} />
          <StepButton direction="older" target={older} onStep={step} />
        </div>
      </div>
      {isFiltered && (
        <div
          className="tw:shrink-0 tw:border-b tw:px-3 tw:py-1 tw:text-xs tw:text-muted-foreground"
          aria-live="polite"
        >
          {STRINGS.showing(listed.length, history.versions.length)}
        </div>
      )}
      {placement === 'dropdown' ? (
        // Q1's dropdown: the editor's bar picks the version, so the tab only starts the compare
        // and holds the shown version's actions.
        <div className="tw:space-y-3 tw:p-3 tw:text-sm">
          <p className="tw:text-muted-foreground">{STRINGS.compareIntro}</p>
          <Button
            size="sm"
            disabled={listed.length === 0}
            onClick={() => {
              const first = selected ?? listed[0];
              if (first) selectVersion(first.id);
            }}
          >
            {STRINGS.compareVersions}
          </Button>
          {selected && (
            <div className="tw:space-y-1.5 tw:rounded-md tw:border tw:p-2">
              <p className="tw:text-xs tw:font-semibold tw:text-muted-foreground">
                {STRINGS.selectedVersion}
              </p>
              <VersionSummary version={selected} />
              <VersionActions versionId={selected.id} />
            </div>
          )}
        </div>
      ) : (
        <div
          ref={listRef}
          role="listbox"
          aria-label={STRINGS.versionsLabel}
          // The rows carry the tab stop (one at a time); the list itself is focusable only by script.
          tabIndex={-1}
          className="tw:flex-1 tw:overflow-auto"
          onKeyDown={onListKeyDown}
        >
          {listed.length === 0 ? (
            <p className="tw:p-4 tw:text-sm tw:text-muted-foreground">{STRINGS.noMatch}</p>
          ) : (
            listed.map((version) => (
              <VersionRow key={version.id} version={version} isTabStop={version.id === tabStopId} />
            ))
          )}
        </div>
      )}
    </div>
  );
}

// #endregion

// #region The tab's place, the dialogs and the read-only toast

const TAB: CurrentAppShellTab = {
  id: TAB_ID,
  tabTitle: STRINGS.tabTitle,
  tabIconName: 'rotate-ccw-clock',
  tabTooltip: STRINGS.tabTitle,
  isClosable: true,
  content: <VersionHistoryTab />,
};

/** The tab as rc-dock adds it back, as the window's layout has it: with a tooltip provider. */
function tabToAdd() {
  return toRcDockTab(
    { ...TAB, content: <TooltipProvider>{TAB.content}</TooltipProvider> },
    TAB_GROUP_RESOURCES,
  );
}

function placementFor(role: Role): TabPlacement {
  return role === 'donna'
    ? { kind: 'floating', ...FLOAT_SIZE }
    : { kind: 'docked', panelId: SIMPLE_PANEL_ID_RESOURCES };
}

/**
 * Always rendered with the window, whether or not the tab is open: follows the role (who is signed
 * in, Saroj's chapter-only history, and where the tab is: docked for Saroj, floating for Donna),
 * reopens the tab from the project ☰ menu, and shows the dialogs and the read-only toast.
 */
function VersionHistoryOverlay() {
  const history = useHistoryState();
  const role = useRole();
  const { takeover, placeTab, onMainMenuCommand } = useCombinedEditor();
  const selectedId =
    history.comparing ?? (takeover?.owner === 'versionHistory' ? takeover.cardId : undefined);
  const selected = findVersion(history, selectedId);
  const isSelectedLatest = !!selected && isLatestVersion(history, selected);
  const isFirstPlacementRef = useRef(true);

  // A new window starts from the sample history.
  useEffect(() => resetHistoryState(), []);

  useEffect(() => {
    setHistoryState((state) => ({
      me: USER_BY_ROLE[role],
      scope: role === 'saroj' ? 'chapter' : state.scope,
    }));
  }, [role]);

  // The window opens with the tab docked; Donna's opens floating, and switching the role moves it.
  useEffect(() => {
    const isFirst = isFirstPlacementRef.current;
    isFirstPlacementRef.current = false;
    if (isFirst && role === 'saroj') return undefined;
    // The dock reports itself once it has mounted, after this overlay's first render.
    const timer = setTimeout(() => placeTab(TAB_ID, tabToAdd(), placementFor(role)));
    return () => clearTimeout(timer);
  }, [role, placeTab]);

  useEffect(
    () => onMainMenuCommand(OPEN_COMMAND, () => placeTab(TAB_ID, tabToAdd(), placementFor(role))),
    [onMainMenuCommand, placeTab, role],
  );

  // While a version is open, a toast says the text shown is read-only; it goes when the version
  // closes, whether from the tab, the editor's Back to text, or another bet's card.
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

  return (
    <>
      {history.comparing && <CompareDialog versionId={history.comparing} />}
      <VersionHistoryDialogs />
    </>
  );
}

// #endregion

export const versionHistoryBet: CombinedBet = {
  id: 'versionHistory',
  name: 'Version history',
  description:
    'Click a version in the Version history tab: the editor shows what it changed (the version compared with the one before), read-only. Previous change and Next change (Alt+↑/↓) step through the changed verses; the ⋮ menu turns Show difference (the diff or the plain text) and Hide unchanged verses on or off. The tab’s arrows (and the Up and Down keys in the list) step to the newer or older version. As Saroj, the tab shows only the current chapter’s versions, can be closed (reopen it from the project ☰ menu), and offers Restore GEN 1 to this version for your own versions; click a changed verse to bring back that one change. As Donna, the tab opens floating, switches between the chapter, Genesis and every book, filters by person and date, and Restore… opens the full Restore dialog. The strip above switches the open questions Q1–Q4.',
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
  designOptions: VERSION_HISTORY_DESIGN_OPTIONS,
};
