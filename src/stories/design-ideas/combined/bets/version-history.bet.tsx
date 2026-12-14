/**
 * Version history bet: the project's versions as a tab in Simple's third column, for the editor's
 * chapter or all of Genesis. Selecting a version shows the chapter (or the book) at that version in
 * the project editor, read-only, with a switch for what to show and big arrows to step to the newer
 * (left) or older (right) version; Restore… restores the project to it or undoes only its change.
 */
import {
  Button,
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
} from 'platform-bible-react';
import { Info, ListFilter, Search, X } from 'lucide-react';
import { type KeyboardEvent, useEffect, useRef } from 'react';
import type { CombinedBet } from '../combined-bet.model';
import {
  cardSelectionClassName,
  useCardSelection,
  useCombinedEditor,
} from '../combined-editor.context';
import { COMBINED_BOOK, COMBINED_BOOK_NAME } from '../combined-text.data';
import { PROJECT_SHORT_NAME, TEAM, type VerseRef, type Version } from './version-history-data';
import { VersionHistoryDialogs } from './version-history-dialogs';
import {
  findVersion,
  isLatestVersion,
  useSelectVersion,
  VersionActions,
  VersionSummary,
} from './version-history-editor';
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

const TAB_ID = 'combined-version-history-tab';
const READ_ONLY_TOAST_ID = 'combined-version-history-read-only';

const STRINGS = {
  tabTitle: 'Version history',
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
  changedByMe: 'Changed by me',
  allVersions: 'All versions',
  when: 'When',
  whenOptions: {
    any: 'Any time',
    today: 'Today',
    '7': 'Last 7 days',
    '30': 'Last 30 days',
  } satisfies Record<WhenFilter, string>,
  readOnlyEarlier: 'Viewing an earlier version — read-only',
  readOnlyLatest: 'Viewing version history — read-only',
  scopeLabel: 'Show the versions of this chapter or this book',
  scopeChapter: (chapter: number) => `${COMBINED_BOOK_NAME} ${chapter}`,
  scopeBook: COMBINED_BOOK_NAME,
  scopeProject: `All books (${PROJECT_SHORT_NAME})`,
};

const SCOPES: readonly HistoryScope[] = ['chapter', 'book', 'project'];

const WHO_OPTIONS: readonly WhoFilter[] = [
  'me',
  'all',
  ...TEAM.map((user): WhoFilter => `user:${user}`),
];
const WHEN_OPTIONS: readonly WhenFilter[] = ['any', 'today', '7', '30'];

const ACTIVE_FILTER_CLASS = 'tw:border-primary tw:ring-1 tw:ring-primary';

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

function VersionRow({ version, isTabStop }: { version: Version; isTabStop: boolean }) {
  const { showProjectText, goTo } = useCombinedEditor();
  const selectVersion = useSelectVersion();
  const selection = useCardSelection('versionHistory', version.id);
  const isActive = selection === 'active';
  const toggle = () => (isActive ? showProjectText() : selectVersion(version.id));
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    toggle();
  };
  /**
   * A changed chapter's link: shows this version at that verse, as the sketch's links do. Another
   * book's link has no verse to go to and only shows the version.
   */
  const openRef = (ref?: VerseRef) => {
    selectVersion(version.id);
    if (ref) goTo({ book: COMBINED_BOOK, chapter: ref.chapter, verse: ref.verse });
  };
  return (
    <div className={`tw:border-b tw:px-3 tw:text-sm ${cardSelectionClassName(selection)}`}>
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

function VersionHistoryTab() {
  const history = useHistoryState();
  const { takeover, showProjectText, location } = useCombinedEditor();
  const selectVersion = useSelectVersion();
  const listed = listedVersions(history, location.chapter);
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const listRef = useRef<HTMLDivElement>(null);
  const count = activeFilterCount(history);
  const isFiltered = count > 0 || !!history.query;
  const selectedId = takeover?.owner === 'versionHistory' ? takeover.cardId : undefined;
  const selected = findVersion(history, selectedId);
  const isSelectedLatest = !!selected && isLatestVersion(history, selected);

  // A new window starts from the sample history; a tab that remounts while its version is open
  // keeps the history it has.
  useEffect(() => {
    if (!selectedId) resetHistoryState();
    // Mount only: later selections must not reset the history.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // While a version is open in the editor, a toast says the editor is read-only; it goes when the
  // version closes, whether from here, the editor's close button, or another bet's card.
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

  // A filter that hides the selected version selects the newest one it shows, as the sketch does.
  const listedKey = listed.map((version) => version.id).join('|');
  useEffect(() => {
    if (!selectedId || listedKey.split('|').includes(selectedId)) return;
    const newest = listedKey.split('|')[0];
    if (newest) selectVersion(newest);
    else showProjectText();
    // Only a change in what the list shows should move the selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listedKey]);

  const tabStopId = listed.some((version) => version.id === selectedId)
    ? selectedId
    : listed[0]?.id;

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

  return (
    <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background tw:text-foreground">
      <div
        role="toolbar"
        aria-label={STRINGS.toolbarLabel}
        className="tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-2 tw:border-b tw:px-2 tw:py-1.5"
      >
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
            <SelectItem value="chapter">{STRINGS.scopeChapter(location.chapter)}</SelectItem>
            <SelectItem value="book">{STRINGS.scopeBook}</SelectItem>
            <SelectItem value="project">{STRINGS.scopeProject}</SelectItem>
          </SelectContent>
        </Select>
        <FiltersPopover />
        {count > 0 && (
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
        {!isFiltered && (
          <span className="tw:shrink-0 tw:text-xs tw:whitespace-nowrap tw:text-muted-foreground">
            {STRINGS.versionCount(listed.length)}
          </span>
        )}
        <div className="tw:relative tw:ms-auto tw:max-w-72 tw:min-w-32 tw:flex-1">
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
      </div>
      {isFiltered && (
        <div
          className="tw:shrink-0 tw:border-b tw:px-3 tw:py-1 tw:text-xs tw:text-muted-foreground"
          aria-live="polite"
        >
          {STRINGS.showing(listed.length, history.versions.length)}
        </div>
      )}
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
      <VersionHistoryDialogs />
    </div>
  );
}

export const versionHistoryBet: CombinedBet = {
  id: 'versionHistory',
  name: 'Version history',
  description:
    'Click a version in the Version history tab (or move through the list with the Up and Down keys): the editor shows the chapter at that version, read-only (a toast says so), with a switch for Current, Since this version, This version and This change, and Hide unchanged verses. Switch the tab between Genesis 1 and Genesis to see the versions of the chapter or of the whole book; in book mode the editor shows all of Genesis. The edited chapters in each row are links to that chapter (its first changed verse) at that version. The big arrows beside the version step to the newer (left) or older (right) version. Restore… restores the project to that version or undoes only its change; in the dialog, the arrows and "Go to previous version" step to another version without closing it. Click the version again, or close the bar, to go back to the project text.',
  tabs: [
    {
      column: 'resources',
      tab: {
        id: TAB_ID,
        tabTitle: STRINGS.tabTitle,
        tabIconName: 'rotate-ccw-clock',
        tabTooltip: STRINGS.tabTitle,
        content: <VersionHistoryTab />,
      },
    },
  ],
  initialActiveTabIds: [TAB_ID],
};
