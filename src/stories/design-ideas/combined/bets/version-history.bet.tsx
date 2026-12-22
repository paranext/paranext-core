/**
 * Version history bet. In Simple, the project's versions are a closable tab in the third column:
 * clicking a version shows its change — the version compared with the one before it — read-only
 * over the project text, with Previous change and Next change, a Restore split button and a ⋮ menu
 * of view options in its bar; Open full history opens the full history in a dialog over the window.
 * In Power, the tab floats with that full history: the versions on the left and the selected
 * version's change on the right, or, when the window is narrow, the list alone, a version's change
 * replacing it until Back.
 *
 * Simple or Power is the window's own interface mode, switched in its user menu. Who may name,
 * restore or undo follows the Paratext role the strip sets.
 */
import {
  Button,
  Dialog,
  DialogContent,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  sonner,
  ToggleGroup,
  ToggleGroupItem,
  TooltipProvider,
} from 'platform-bible-react';
import { ArrowDown, ArrowUp, Check, ChevronDown, History, Info, Maximize2, X } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef } from 'react';
import { TAB_GROUP_RESOURCES } from '@renderer/components/docking/dock-tab-group.util';
import { SIMPLE_PANEL_ID_RESOURCES } from '@renderer/components/docking/simple-layout.data';
import { LIST_STEP_SHORTCUTS, steppedIndex, useListStepper } from '../combined-list-steps';
import { type CurrentAppShellTab, toRcDockTab } from '../../../platform/current-app-shell';
import type { CombinedBet } from '../combined-bet.model';
import {
  FULL_APP_INSET_BACKDROP_CLASS_NAME,
  FULL_APP_INSET_DIALOG_CLASS_NAME,
} from '../combined-full-app-dialog';
import { FullViewHeader } from '../combined-full-view-header';
import { type InterfaceMode, useInterfaceMode } from '../combined-interface-mode';
import { useIsWiderScopeExpandedOnly } from '../combined-list-scope.option';
import {
  type CardSelection,
  cardSelectionClassName,
  type TabPlacement,
  useCardSelection,
  useCombinedEditor,
} from '../combined-editor.context';
import { bookNameOf, PROJECT_SHORT_NAME, TEAM, type Version } from './version-history-data';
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
  showHistoryOfBook,
  useHistoryState,
  VERSION_HISTORY_TAB_ID,
  type WhenFilter,
  type WhoFilter,
} from './version-history-store';
import { CARD_SELECTION_CLASS_NAME, TOGGLE_SELECTION_CLASS_NAME } from '../combined-selection';

const TAB_ID = VERSION_HISTORY_TAB_ID;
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
  closeTab: 'Close version history',
  showVersionsOf: 'Show versions of',
  chapterToggle: 'Chapter',
  bookToggle: 'Book',
  allOfBook: (bookName: string) => `All of ${bookName}`,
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
  scopeChapter: (bookName: string, chapter: number) => `${bookName} ${chapter}`,
  scopeProject: `All books (${PROJECT_SHORT_NAME})`,
  newerVersion: 'Newer version',
  olderVersion: 'Older version',
  newestVersion: 'This is the newest version in the list',
  oldestVersion: 'This is the oldest version in the list',
  openFullHistory: 'Open full history',
  expand: 'Expand Version history',
  openFullHistoryTitle: 'Open the full history: every version beside the selected one’s changes',
  fullHistoryDescription: 'Every version of the project, beside the selected version’s changes.',
  backToList: 'Back to the list',
};

const SCOPES: readonly HistoryScope[] = ['chapter', 'book', 'project'];

const WHO_OPTIONS: readonly WhoFilter[] = [
  'me',
  'all',
  ...TEAM.map((user): WhoFilter => `user:${user}`),
];
const WHEN_OPTIONS: readonly WhenFilter[] = ['any', 'today', '7', '30'];

function scopeLabel(scope: HistoryScope, book: string, chapter: number) {
  if (scope === 'chapter') return STRINGS.scopeChapter(bookNameOf(book), chapter);
  return scope === 'book' ? bookNameOf(book) : STRINGS.scopeProject;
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
            labelOf={(scope) => scopeLabel(scope, history.book, location.chapter)}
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
  isShownOverText,
}: {
  version: Version;
  isActive: boolean;
  /** In Simple's tab: the row also shows whether its version shows over the project text. */
  isShownOverText: boolean;
  isTabStop: boolean;
  onToggle: () => void;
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
      className={`tw:flex tw:min-h-8 tw:cursor-pointer tw:items-start tw:border-b tw:py-1.5 tw:pe-3 tw:text-sm tw:outline-none tw:focus-visible:ring-2 tw:focus-visible:ring-ring tw:focus-visible:ring-inset ${
        shown === 'active'
          ? `tw:border-s-[3px] tw:border-s-primary ${CARD_SELECTION_CLASS_NAME} tw:ps-[9px]`
          : `tw:ps-3 ${shown ? cardSelectionClassName(shown) : 'tw:hover:bg-muted/50'}`
      }`}
      onClick={onToggle}
      onKeyDown={onKeyDown}
    >
      <VersionSummary version={version} isSelected={shown === 'active'} />
    </div>
  );
}

/**
 * Closes the Version history tab, and a version it shows over the project text: the ✕ at the right
 * end of its toolbar, after the step buttons.
 */
function CloseTabButton() {
  const { closeTab, takeover, showProjectText } = useCombinedEditor();
  return (
    <Button
      variant="ghost"
      size="icon"
      className="tw:size-7 tw:shrink-0"
      aria-label={STRINGS.closeTab}
      title={STRINGS.closeTab}
      onClick={() => {
        // A version shown over the project text closes with the tab.
        if (takeover?.owner === 'versionHistory') showProjectText();
        closeTab(TAB_ID);
      }}
    >
      <X className="tw:size-4" />
    </Button>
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
  const shortcut = LIST_STEP_SHORTCUTS[isNewer ? 'previous' : 'next'];
  const button = (
    <Button
      variant="outline"
      size="icon"
      className="tw:size-7 tw:shrink-0"
      aria-label={label}
      aria-keyshortcuts={shortcut.keys}
      title={target ? `${label} (${shortcut.label})` : undefined}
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
  // Alt+↓ and Alt+↑ select the older or newer version while the list shows, as Older and Newer do.
  const stepperId = useId();
  useListStepper(
    `combined-version-history-${stepperId}`,
    () => listRef.current,
    (by) => {
      const index = steppedIndex(selectedIndex, by, listed.length);
      if (index !== undefined) step(listed[index]);
    },
  );
  // Newer is up the list; with nothing selected, Older opens the newest version.
  const stepButtons = [
    <StepButton
      key="newer"
      direction="newer"
      target={selectedIndex > 0 ? listed[selectedIndex - 1] : undefined}
      onStep={step}
    />,
    <StepButton
      key="older"
      direction="older"
      target={selectedIndex >= 0 ? listed[selectedIndex + 1] : listed[0]}
      onStep={step}
    />,
  ];
  const steps = <div className="tw:ms-auto tw:flex tw:items-center tw:gap-1">{stepButtons}</div>;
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
  return { listRef, tabStopId, steps, stepButtons, onKeyDown };
}

function VersionListBox({
  list,
  listed,
  selectedId,
  onToggle,
  isShownOverText = false,
}: {
  list: ReturnType<typeof useVersionList>;
  isShownOverText?: boolean;
  listed: readonly Version[];
  selectedId: string | undefined;
  onToggle: (version: Version) => void;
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
            isShownOverText={isShownOverText}
          />
        ))
      )}
    </div>
  );
}

/**
 * Simple's tab: the versions of the editor's chapter or, with Book, of all of Genesis. Clicking one
 * shows its change over the project text; clicking it again goes back to the text. Open full
 * history opens the full history in a dialog over the whole window. The toolbar stays on one row:
 * as the tab narrows, the version count goes first, then the buttons' labels.
 */
function VersionHistoryPanel() {
  const history = useHistoryState();
  // Where only the full history has a wider scope, the tab lists the chapter's versions alone.
  const isScopeExpandedOnly = useIsWiderScopeExpandedOnly();
  const { takeover, showProjectText, location } = useCombinedEditor();
  const selectVersion = useSelectVersion();
  const listed = listedVersions(
    { ...history, scope: history.panelScope, who: 'all', when: 'any', query: '' },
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
    <div className="tw:@container tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background tw:text-foreground">
      <div
        role="toolbar"
        aria-label={STRINGS.toolbarLabel}
        className="tw:flex tw:shrink-0 tw:items-center tw:gap-2 tw:overflow-hidden tw:border-b tw:px-2 tw:py-1.5"
      >
        {!isScopeExpandedOnly && (
          <ToggleGroup
            type="single"
            size="sm"
            variant="outline"
            value={history.panelScope}
            aria-label={STRINGS.showVersionsOf}
            className="tw:shrink-0"
            onValueChange={(value) => {
              if (value === 'chapter' || value === 'book')
                setHistoryState(() => ({ panelScope: value }));
            }}
          >
            <ToggleGroupItem
              value="chapter"
              title={STRINGS.scopeChapter(bookNameOf(history.book), location.chapter)}
              className={`tw:h-7 tw:px-2 tw:text-xs tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted ${TOGGLE_SELECTION_CLASS_NAME}`}
            >
              {STRINGS.chapterToggle}
            </ToggleGroupItem>
            <ToggleGroupItem
              value="book"
              title={STRINGS.allOfBook(bookNameOf(history.book))}
              className={`tw:h-7 tw:px-2 tw:text-xs tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted ${TOGGLE_SELECTION_CLASS_NAME}`}
            >
              {STRINGS.bookToggle}
            </ToggleGroupItem>
          </ToggleGroup>
        )}
        <span className="tw:hidden tw:shrink-0 tw:text-xs tw:whitespace-nowrap tw:text-muted-foreground tw:@min-[34rem]:inline">
          {STRINGS.versionCount(listed.length)}
        </span>
        <NameVersionButton labelClassName="tw:hidden tw:@min-[25rem]:inline" />
        <Button
          variant="outline"
          size="sm"
          className="tw:h-7 tw:shrink-0 tw:gap-1 tw:px-2 tw:text-xs"
          aria-haspopup="dialog"
          aria-label={STRINGS.openFullHistory}
          title={STRINGS.openFullHistoryTitle}
          onClick={() => setHistoryState(() => ({ isFullHistoryOpen: true }))}
        >
          <Maximize2 className="tw:size-3.5" />
          <span className="tw:hidden tw:@min-[30rem]:inline">{STRINGS.openFullHistory}</span>
        </Button>
        {list.steps}
        <CloseTabButton />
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
      />
    </div>
  );
}

/**
 * The full history: the versions, filtered by scope, person and date, on the left; the selected
 * version's change on the right. Narrower than 45rem, only the list shows; selecting a version
 * shows its change in its place, with a slim strip on the left holding Newer and Older version, and
 * clicking anywhere else on the strip (or Back) shows the list again. As Power's tab, its toolbar
 * ends with the tab's close button.
 */
function VersionHistoryWindow({ isTab = false }: { isTab?: boolean }) {
  const storedHistory = useHistoryState();
  // Where only the full history has a wider scope, Power's tab lists the chapter's versions alone
  // and opens the full history from its expand button.
  const isScopeExpandedOnly = useIsWiderScopeExpandedOnly();
  const isScopeInTab = !(isTab && isScopeExpandedOnly);
  const history: typeof storedHistory = isScopeInTab
    ? storedHistory
    : { ...storedHistory, scope: 'chapter' };
  const { location } = useCombinedEditor();
  const listed = listedVersions(history, location.chapter);
  const selectedId = history.windowSelected;
  const select = (versionId: string) =>
    setHistoryState(() => ({ windowSelected: versionId, isDrilledDown: true }));
  const backToList = () => setHistoryState(() => ({ isDrilledDown: false }));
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
      {isDetailShown && (
        <div className="tw:flex tw:w-10 tw:shrink-0 tw:flex-col tw:items-center tw:border-e tw:bg-muted/40 tw:@min-[45rem]/window:hidden">
          <div className="tw:flex tw:flex-col tw:items-center tw:gap-1 tw:py-1.5">
            {list.stepButtons}
          </div>
          <button
            type="button"
            className="tw:w-full tw:flex-1 tw:cursor-pointer tw:hover:bg-muted"
            aria-label={STRINGS.backToList}
            title={STRINGS.backToList}
            onClick={backToList}
          />
        </div>
      )}
      <section
        aria-label={STRINGS.versionsLabel}
        className={`${isDetailShown ? 'tw:hidden' : 'tw:flex'} tw:w-full tw:min-w-0 tw:flex-col tw:@min-[45rem]/window:flex tw:@min-[45rem]/window:w-[24rem] tw:@min-[45rem]/window:shrink-0 tw:@min-[45rem]/window:border-e`}
      >
        <div
          role="toolbar"
          aria-label={STRINGS.toolbarLabel}
          className="tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-2 tw:border-b tw:px-2 tw:py-1.5"
        >
          <InlineFilters hasScope={isScopeInTab} />
          {!isFiltered && (
            <span className="tw:shrink-0 tw:text-xs tw:whitespace-nowrap tw:text-muted-foreground">
              {STRINGS.versionCount(listed.length)}
            </span>
          )}
          {list.steps}
          {!isScopeInTab && (
            <Button
              variant="ghost"
              size="icon"
              className="tw:size-7 tw:shrink-0"
              aria-label={STRINGS.expand}
              title={STRINGS.expand}
              onClick={() => setHistoryState(() => ({ isFullHistoryOpen: true }))}
            >
              <Maximize2 className="tw:size-4" />
            </Button>
          )}
          {isTab && <CloseTabButton />}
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

/** Simple's full history: the same as Power's floating tab, in a dialog over the window. */
function FullHistoryDialog() {
  const close = () => setHistoryState(() => ({ isFullHistoryOpen: false }));
  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && close()}>
      <DialogContent
        showCloseButton={false}
        className={FULL_APP_INSET_DIALOG_CLASS_NAME}
        overlayClassName={FULL_APP_INSET_BACKDROP_CLASS_NAME}
        // Only Escape, Close and ✕ close it: a click outside, such as on the title bar, leaves it
        // open.
        onInteractOutside={(event) => event.preventDefault()}
      >
        <FullViewHeader
          title={
            <>
              <History className="tw:size-4" />
              {STRINGS.tabTitle}
            </>
          }
          description={STRINGS.fullHistoryDescription}
          onClose={close}
        />
        <div className="tw:min-h-0 tw:flex-1">
          <VersionHistoryWindow />
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** The tab shows the history as the window's interface mode has it. */
function VersionHistoryTab() {
  return useInterfaceMode() === 'power' ? <VersionHistoryWindow isTab /> : <VersionHistoryPanel />;
}

// #endregion

// #region The tab's place, the dialogs and the read-only toast

const TAB: CurrentAppShellTab = {
  id: TAB_ID,
  tabTitle: STRINGS.tabTitle,
  tabIconName: 'rotate-ccw-clock',
  tabTooltip: STRINGS.tabTitle,
  // Closed from the ✕ at the end of its toolbar.
  isClosable: false,
  content: <VersionHistoryTab />,
};

/** The tab as rc-dock adds it back, as the window's layout has it: with a tooltip provider. */
function tabToAdd() {
  return toRcDockTab(
    { ...TAB, content: <TooltipProvider>{TAB.content}</TooltipProvider> },
    TAB_GROUP_RESOURCES,
  );
}

function placementFor(mode: InterfaceMode): TabPlacement {
  return mode === 'power'
    ? { kind: 'floating', ...POWER_FLOAT_SIZE }
    : { kind: 'docked', panelId: SIMPLE_PANEL_ID_RESOURCES };
}

/**
 * Always rendered with the window, whether or not the tab is open: in Power, floats the tab
 * (Power's layout has no place for it); reopens the tab from the project ☰ menu; and shows the full
 * history dialog, the other dialogs and the read-only toast.
 */
function VersionHistoryOverlay() {
  const history = useHistoryState();
  const mode = useInterfaceMode();
  // Simple's tab drops its Chapter | Book toggle where only the full history has a wider scope, so
  // its versions, and the bar over the text, are the chapter's.
  const isScopeExpandedOnly = useIsWiderScopeExpandedOnly();
  useEffect(() => {
    if (isScopeExpandedOnly) setHistoryState(() => ({ panelScope: 'chapter' }));
  }, [isScopeExpandedOnly]);
  const { takeover, placeTab, onMainMenuCommand, showProjectText, location } = useCombinedEditor();
  const selectedId = takeover?.owner === 'versionHistory' ? takeover.cardId : undefined;
  const selected = findVersion(history, selectedId);
  const isSelectedLatest = !!selected && isLatestVersion(history, selected);

  // A new window starts from the sample history.
  useEffect(() => resetHistoryState(), []);

  // The history is of the editor's book: moving to another book shows that book's versions. The
  // lists then select their newest version, as when a filter leaves the selected one out.
  useEffect(() => showHistoryOfBook(location.book), [location.book]);

  // Power shows a version in the floating tab, not over the project text, and has no dialog for it.
  useEffect(() => {
    if (mode !== 'power') return undefined;
    if (selectedId) showProjectText();
    setHistoryState(() => ({ isFullHistoryOpen: false }));
    // Power's layout is built anew on the switch; the dock reports itself once it has mounted.
    const timer = setTimeout(() => placeTab(TAB_ID, tabToAdd(), placementFor('power')));
    return () => clearTimeout(timer);
    // Only the switch to Power floats the tab; closing it later leaves it closed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(
    () => onMainMenuCommand(OPEN_COMMAND, () => placeTab(TAB_ID, tabToAdd(), placementFor(mode))),
    [onMainMenuCommand, placeTab, mode],
  );

  // While a version shows over the project text, a toast says the text is read-only; it goes when
  // the version closes, whether from the tab, the editor's Back to text, or another bet's card. It
  // also steps aside while one of the history's dialogs (a restore's confirmation, naming a version)
  // is open, so it does not sit on top of it, and comes back when the dialog is cancelled.
  const isDialogOpen = !!history.dialog;
  useEffect(() => {
    if (!selectedId || isDialogOpen) {
      sonner.dismiss(READ_ONLY_TOAST_ID);
      return;
    }
    sonner(isSelectedLatest ? STRINGS.readOnlyLatest : STRINGS.readOnlyEarlier, {
      id: READ_ONLY_TOAST_ID,
      duration: Infinity,
      icon: <Info className="tw:size-4" />,
    });
  }, [selectedId, isSelectedLatest, isDialogOpen]);
  useEffect(
    () => () => {
      sonner.dismiss(READ_ONLY_TOAST_ID);
    },
    [],
  );

  return (
    <>
      {history.isFullHistoryOpen && <FullHistoryDialog />}
      <VersionHistoryDialogs />
    </>
  );
}

// #endregion

export const versionHistoryBet: CombinedBet = {
  id: 'versionHistory',
  name: 'Version history',
  description:
    'The strip sets the Paratext role (Translator, Administrator, Consultant or Observer); switch between Simple and Power in the window’s user menu. In Simple, click a version in the Version history tab: its change (the version compared with the one before) shows read-only over the project text, with Previous change and Next change (Alt+↑/↓), the Restore split button (restore the chapter; the chevron restores the book, restores to before this change, or undoes it) and the ⋮ menu (Show difference, Hide unchanged verses, how changed words show). Click a changed verse to bring back its earlier text. Open full history opens a dialog with every version beside the selected one’s change. In Power, the tab floats with that same content; make it narrow and a version’s change replaces the list, with a slim strip to step through versions or click back to the list. A translator restores Genesis only; an administrator also undoes changes, and in Power restores Ruth; a consultant only names versions; an observer only looks.',
  tabs: [{ column: 'resources', tab: TAB }],
  initialActiveTabIds: [TAB_ID],
  projectMenuItems: [
    {
      label: STRINGS.menuLabel,
      iconNameBefore: 'rotate-ccw-clock',
      localizeNotes: STRINGS.menuNotes,
      group: 'platform.projectTop',
      order: 5,
      command: OPEN_COMMAND,
    },
  ],
  overlay: <VersionHistoryOverlay />,
};
