/**
 * What the Version history bet shows for a selected version: its header (the version, Previous
 * change and Next change, the Restore split button and a ⋮ menu of view options) and the version's
 * change — the version compared with the one before it — read-only. In Simple it shows over the
 * project text, one chapter at a time; in the full history, beside the list, the whole book.
 */
import {
  Button,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
  sonner,
  ToggleGroup,
  ToggleGroupItem,
} from 'platform-bible-react';
import { ChevronDown, EllipsisVertical, Eye, Info, Tag } from 'lucide-react';
import {
  Fragment,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { canEditChapter } from '../combined-chapter-editing';
import { useRole } from '../combined-design-options';
import { useInterfaceMode } from '../combined-interface-mode';
import {
  DIFF_STYLE_STRINGS,
  DiffStyleRadioGroup,
  DiffTextOptionItems,
  useDiffClasses,
  useDiffTextDisplay,
} from '../combined-diff-style';
import { COMBINED_BOOK } from '../combined-text.data';
import { useCombinedEditor } from '../combined-editor.context';
import {
  BarStepButton,
  CHAPTER_HEADING_CLASS_NAME,
  verseNumberClassName,
} from '../combined-project-text.component';
import {
  type BookChange,
  bookChangesOf,
  bookNameOf,
  bookRef,
  byChapter,
  changedRefs,
  changesOf,
  formatWhen,
  inlineDiff,
  OTHER_BOOK_NAMES,
  PERSON_COLORS,
  type Segment,
  type VerseRef,
  type Version,
  sideBySideDiff,
  undoableChanges,
  withVerses,
} from './version-history-data';
import { useCurrentBook, useSaveProjectText } from './version-history-project';
import {
  type HistoryState,
  neighborVersion,
  permissionsOf,
  type DiffLayout,
  setDiffLayout,
  setHistoryState,
  useDiffLayout,
  useHistoryState,
  VERSION_HISTORY_TAB_ID,
  type ViewMode,
  viewModeOf,
} from './version-history-store';
import { TOGGLE_SELECTION_CLASS_NAME } from '../combined-selection';

export const VERSION_HISTORY_STRINGS = {
  newerVersion: 'Newer version',
  newestVersion: 'This is the newest version in the list',
  oldestVersion: 'This is the oldest version in the list',
  olderVersion: 'Older version',
  currentVersion: 'Current version',
  added: 'Added:',
  deleted: 'Deleted:',
  bookDeletedHere: (book: string) =>
    `${book} was deleted in this version. Its last text is shown as removed.`,
  bookNotAtVersion: (book: string) => `${book} is not in the project at this version.`,
  edited: 'Edited:',
  noChanges: 'No changes since the last version',
  nameThisVersion: 'Name this version',
  hideUnchanged: 'Hide unchanged verses',
  layout: 'Layout',
  inline: 'Inline',
  sideBySide: 'Side by side',
  needsShowDifference: 'Turn on Show difference to compare the wording side by side',
  thisVersion: 'This version',
  showDifference: 'Show difference',
  viewOptions: 'View options',
  unchangedHidden: 'Unchanged verses hidden',
  noChangedVerses: (where: string) =>
    `This version changed nothing in ${where}. Its text is shown in full.`,
  previousChange: 'Previous change',
  nextChange: 'Next change',
  firstChange: 'This is the first change',
  lastChange: 'This is the last change',
  changePosition: (index: number, count: number) => `${index + 1} of ${count}`,
  changePositionTitle:
    'Changed verses in this version: Previous change and Next change step through them',
  restoreChapter: (place: string) => `Restore chapter: ${place}`,
  restoreChapterTitle: (place: string) => `Restore ${place} to this version`,
  restoreBook: (bookName: string) => `Restore book: ${bookName}`,
  restoreBookTitle: (bookName: string) => `Restore ${bookName} to this version`,
  restoreOtherBooks: 'Restore other books',
  restoreOtherBooksTitle: 'Restore other books of the project to this version',
  undoVersionChange: 'Undo this change',
  nothingLeftToUndo: 'Nothing left to undo: it was all edited again since.',
  moreRestoreOptions: 'More ways to restore',
  changes: 'Changes',
  changeWord: 'Change',
  earlierVersion: 'Earlier version. You can’t edit here.',
  currentVersionReadOnly: 'Current version. You can’t edit here.',
  isCurrent: 'This is the current version.',
  isFirst: 'This is the first version: there is nothing before it.',
  sameNow: (reference: string) => `${reference} is the same now as in this version.`,
  undoThisWording: 'Undo this wording',
  chapterNotYours: (place: string) =>
    `${place} isn’t assigned to you: only an administrator can undo its wording.`,
  undoThisWordingTitle: 'See this verse before and now, and undo its wording',
  undoChangeHelp:
    'Brings back the verse’s text from before this version, and saves that as a new version. Later edits to other verses stay.',
  alreadyUndone: 'The verse already has its text from before this version.',
  beforeThisVersion: 'Before this version',
  now: 'Now',
  noText: '(no text)',
  undoneChangeName: (reference: string, when: string) =>
    `Undid the change of ${when} in ${reference}`,
  undoneChangeToast: (reference: string) => `Change in ${reference} undone`,
  backToList: 'Back to the list',
  pickVersion: 'Select a version to see what it changed.',
};
const STRINGS = VERSION_HISTORY_STRINGS;

/** How much of the book a version's view covers: Simple's chapter, or the whole book. */
export type ViewSpan = 'chapter' | 'book';

export function findVersion(state: HistoryState, versionId: string | undefined) {
  return state.versions.find((version) => version.id === versionId);
}

export function isLatestVersion(state: HistoryState, version: Version) {
  return state.versions[state.versions.length - 1] === version;
}

/** Text runs, with removed and added words marked in the window's diff style. */
export function SegmentsText({ segments }: { segments: readonly Segment[] }) {
  const classes = useDiffClasses();
  const { show } = useDiffTextDisplay();
  // Each run is keyed by where it starts in the verse.
  let offset = 0;
  return (
    <>
      {segments.map((segment) => {
        const key = offset;
        offset += segment.text.length;
        if (segment.kind === 'same') return <Fragment key={key}>{show(segment.text)}</Fragment>;
        if (segment.kind === 'added')
          return (
            <ins key={key} className={classes.ins}>
              {show(segment.text)}
            </ins>
          );
        return (
          <del key={key} className={classes.del}>
            {show(segment.text)}
          </del>
        );
      })}
    </>
  );
}

type ChangeItem = { key: string; node: ReactNode };

/**
 * One "Added: …", "Edited: …" or "Deleted: …" part of a version's change, its items joined by
 * commas.
 */
function ChangeGroup({
  label,
  items,
  isDeleted = false,
}: {
  label: string;
  items: readonly ChangeItem[];
  isDeleted?: boolean;
}) {
  if (items.length === 0) return undefined;
  return (
    <span className="tw:me-2 tw:last:me-0">
      <span className={isDeleted ? 'tw:text-destructive' : 'tw:text-muted-foreground'}>
        {label}{' '}
      </span>
      {items.map((item, index) => (
        <Fragment key={item.key}>
          {index > 0 && ', '}
          {item.node}
        </Fragment>
      ))}
    </span>
  );
}

/**
 * What a version changed, by book and chapter only, as plain text: "Added: GEN 1", "Edited: GEN 1,
 * 2", "Deleted: RUT" or no changes.
 */
function ChangeText({ version, className = '' }: { version: Version; className?: string }) {
  const history = useHistoryState();
  // Always the version's whole change: the scope decides which versions are listed, not this.
  const changes = changesOf(history.versions, version);
  const bookChanges = bookChangesOf(history.versions, version);
  const bookItems = (kind: BookChange['kind']): ChangeItem[] =>
    bookChanges
      .filter((change) => change.kind === kind)
      .map((change) => ({
        key: change.book,
        node: <span title={OTHER_BOOK_NAMES[change.book] ?? change.book}>{change.book}</span>,
      }));
  const { book } = history;
  const bookAdded: ChangeItem[] =
    history.versions[0] === version ? [{ key: book, node: `${book} 1` }] : [];
  const bookEdited: ChangeItem[] = byChapter(changes).map((group, index) => ({
    key: `${book} ${group.chapter}`,
    node: `${index === 0 ? `${book} ` : ''}${group.chapter}`,
  }));
  const added = [...bookAdded, ...bookItems('added')];
  const edited = [...bookEdited, ...bookItems('edited')];
  const deleted = bookItems('deleted');
  if (added.length + edited.length + deleted.length === 0)
    return (
      <span className={`tw:text-xs tw:text-muted-foreground ${className}`}>
        {STRINGS.noChanges}
      </span>
    );
  return (
    <span className={`tw:text-xs tw:break-words ${className}`}>
      <ChangeGroup label={STRINGS.added} items={added} />
      <ChangeGroup label={STRINGS.edited} items={edited} />
      <ChangeGroup label={STRINGS.deleted} items={deleted} isDeleted />
    </span>
  );
}

function CurrentVersionBadge() {
  return (
    <span className="tw:shrink-0 tw:rounded tw:bg-muted tw:px-1.5 tw:text-xs tw:text-muted-foreground">
      {STRINGS.currentVersion}
    </span>
  );
}

function PersonDot({ user }: { user: string }) {
  return (
    <span
      aria-hidden
      className="tw:size-2 tw:shrink-0 tw:rounded-full"
      style={{ backgroundColor: PERSON_COLORS[user] ?? '#64748b' }}
    />
  );
}

/** A version's date, person, changes and name, as one row of the history list. */
export function VersionSummary({
  version,
  isSelected = false,
}: {
  version: Version;
  isSelected?: boolean;
}) {
  const history = useHistoryState();
  return (
    <div className="tw:flex tw:min-w-0 tw:flex-1 tw:flex-wrap tw:items-start tw:gap-x-2 tw:gap-y-0.5 tw:text-sm tw:font-normal tw:whitespace-normal">
      {version.name && (
        <span
          className="tw:min-w-0 tw:basis-full tw:truncate tw:font-semibold"
          title={version.name}
        >
          {version.name}
        </span>
      )}
      <span
        className={`tw:w-[8.5rem] tw:shrink-0 tw:whitespace-nowrap tw:tabular-nums ${
          isSelected ? 'tw:font-semibold' : ''
        }`}
      >
        {formatWhen(version.time)}
      </span>
      <span className="tw:flex tw:w-[7.5rem] tw:shrink-0 tw:items-center tw:gap-1.5 tw:font-medium">
        <PersonDot user={version.user} />
        <span className="tw:truncate">{version.user}</span>
      </span>
      <span className="tw:flex tw:min-w-[10rem] tw:flex-1 tw:flex-wrap tw:items-start tw:gap-1.5">
        {isLatestVersion(history, version) && <CurrentVersionBadge />}
        <ChangeText version={version} />
      </span>
    </div>
  );
}

/**
 * Opens a version. In Simple it shows over the project text; in Power, in the full history beside
 * the list (or, when the window is narrow, instead of it).
 */
export function useSelectVersion() {
  const { showTakeover } = useCombinedEditor();
  const mode = useInterfaceMode();
  return useCallback(
    (versionId: string) => {
      if (mode === 'power') {
        setHistoryState(() => ({ windowSelected: versionId, isDrilledDown: true }));
        return;
      }
      showTakeover({
        owner: 'versionHistory',
        cardId: versionId,
        variant: 'history',
        middle: <FirstRowDate versionId={versionId} onFitChange={setIsBarDateInFirstRow} />,
        title: <VersionBarTitle versionId={versionId} />,
        actions: <VersionBarActions versionId={versionId} />,
        content: <PanelScopeChangeText versionId={versionId} />,
      });
    },
    [showTakeover, mode],
  );
}

/**
 * Newer or older version, as an outline button with an up or down arrow: in the Restore dialog's
 * header, among the versions the list shows.
 */
export function StepVersionButton({
  versionId,
  direction,
  onStep,
}: {
  versionId: string;
  direction: -1 | 1;
  onStep: (version: Version) => void;
}) {
  const history = useHistoryState();
  const { location } = useCombinedEditor();
  const neighbor = neighborVersion(history, location.chapter, versionId, direction);
  return (
    <BarStepButton
      direction={direction > 0 ? 'previous' : 'next'}
      label={direction > 0 ? STRINGS.newerVersion : STRINGS.olderVersion}
      isDisabled={!neighbor}
      disabledReason={direction > 0 ? STRINGS.newestVersion : STRINGS.oldestVersion}
      onClick={() => neighbor && onStep(neighbor)}
      list={VERSION_HISTORY_TAB_ID}
    />
  );
}

// #region What a version's change shows

/** A verse as the view shows it; `before` and `after` are its wording before and at the version. */
type VerseRow = {
  verse: number;
  segments: Segment[];
  isChanged: boolean;
  before: string;
  after: string;
};

type ShownChapter = { chapter: number; verseCount: number; rows: VerseRow[]; isHiding: boolean };

/** What a version's view shows, and its changes to step through. */
type VersionView = {
  version: Version;
  previous: Version | undefined;
  /** The verses the version changed, in the chapters the view covers, in book order. */
  changes: VerseRef[];
  /** The change Previous change and Next change last moved to. */
  selectedIndex: number | undefined;
  chapters: ShownChapter[];
  /** Said above the text when the version changed nothing there, so it shows in full. */
  note: string;
  /** A version that changed only another book (adding or deleting one) shows that book instead. */
  otherBook: BookChange | undefined;
};

/** One chapter's verses, each marked whether this version changed it. */
function rowsFor(
  mode: ViewMode,
  chapter: number,
  version: Version,
  previous: Version | undefined,
): VerseRow[] {
  const before = previous?.chapters[chapter - 1] ?? [];
  const after = version.chapters[chapter - 1] ?? [];
  return after.map((text, index) => {
    const segments = inlineDiff(before[index] ?? '', text);
    const isChanged = segments.some((segment) => segment.kind !== 'same');
    return {
      verse: index + 1,
      segments: mode === 'change' ? segments : [{ text, kind: 'same' }],
      isChanged,
      before: before[index] ?? '',
      after: text,
    };
  });
}

function useVersionView(versionId: string, span: ViewSpan): VersionView | undefined {
  const history = useHistoryState();
  const { location } = useCombinedEditor();
  const version = findVersion(history, versionId);
  if (!version) return undefined;
  const previous = history.versions[history.versions.indexOf(version) - 1];
  const mode = viewModeOf(history);
  const chapterNumbers =
    span === 'chapter' ? [location.chapter] : version.chapters.map((_, index) => index + 1);
  const changes = chapterNumbers.flatMap((chapter) =>
    changedRefs([previous?.chapters[chapter - 1] ?? []], [version.chapters[chapter - 1] ?? []]).map(
      (ref) => ({ chapter, verse: ref.verse }),
    ),
  );
  const selected = history.selectedChange;
  const selectedIndex =
    selected?.versionId === version.id && selected.index < changes.length
      ? selected.index
      : undefined;
  const build = (isHiding: boolean) =>
    chapterNumbers
      .map((chapter): ShownChapter => {
        const all = rowsFor(mode, chapter, version, previous);
        return {
          chapter,
          verseCount: all.length,
          rows: isHiding ? all.filter((row) => row.isChanged) : all,
          isHiding,
        };
      })
      .filter((chapter) => chapter.rows.length > 0);
  let chapters = build(history.isHidingUnchanged);
  let note = '';
  // The text always shows: when the version changed nothing here, it shows in full under a note.
  if (chapters.length === 0) {
    chapters = build(false);
    const bookName = bookNameOf(history.book);
    note = STRINGS.noChangedVerses(
      chapterNumbers.length === 1 ? `${bookName} ${chapterNumbers[0]}` : bookName,
    );
  }
  const otherBook =
    changesOf(history.versions, version).length === 0
      ? bookChangesOf(history.versions, version)[0]
      : undefined;
  return { version, previous, changes, selectedIndex, chapters, note, otherBook };
}

/** Moves to one of a version's changes: the editor's reference follows, and the text scrolls. */
function useSelectChange(view: VersionView | undefined) {
  const { goTo } = useCombinedEditor();
  const { book } = useHistoryState();
  return (index: number) => {
    const ref = view?.changes[index];
    if (!view || !ref) return;
    setHistoryState(() => ({ selectedChange: { versionId: view.version.id, index } }));
    goTo({ book, chapter: ref.chapter, verse: ref.verse });
  };
}

// #endregion

// #region The header

/** "1 of 17" with Previous change and Next change, as chevrons; nothing when nothing changed. */
function ChangeSteps({ versionId, span }: { versionId: string; span: ViewSpan }) {
  const view = useVersionView(versionId, span);
  const selectChange = useSelectChange(view);
  if (!view || view.changes.length === 0) return undefined;
  const count = view.changes.length;
  // Before stepping, the first change counts as the current one.
  const index = view.selectedIndex ?? 0;
  return (
    <div
      className="tw:ms-auto tw:flex tw:shrink-0 tw:items-center"
      role="group"
      aria-label={STRINGS.changes}
    >
      <span
        className="tw:me-1 tw:whitespace-nowrap tw:tabular-nums"
        title={STRINGS.changePositionTitle}
        aria-live="polite"
      >
        <span className="tw:sr-only">{STRINGS.changeWord} </span>
        {STRINGS.changePosition(index, count)}
      </span>
      <BarStepButton
        look="chevron"
        direction="previous"
        label={STRINGS.previousChange}
        isDisabled={index === 0}
        disabledReason={STRINGS.firstChange}
        onClick={() => selectChange(index - 1)}
      />
      <BarStepButton
        look="chevron"
        direction="next"
        label={STRINGS.nextChange}
        isDisabled={index === count - 1}
        disabledReason={STRINGS.lastChange}
        onClick={() => selectChange(index + 1)}
      />
    </div>
  );
}

type RestoreAction = {
  key: string;
  label: string;
  title: string;
  /** Why the version rules it out right now; an action the role rules out is not offered. */
  reason?: string;
  run: () => void;
};

/**
 * What the header offers for restoring, by what the list shows (`scope`): the Restore button
 * restores the chapter ("Restore chapter: Genesis 1") or the book ("Restore book: Genesis"); More
 * actions offers the other of those two, Undo this change and Restore other books. Only what the
 * role allows is offered: nothing for an observer or a consultant.
 */
function useRestoreActions(
  versionId: string,
  scope: ViewSpan,
): { primary: RestoreAction; others: RestoreAction[] } | undefined {
  const history = useHistoryState();
  const role = useRole();
  const mode = useInterfaceMode();
  const permissions = permissionsOf(role);
  const { location } = useCombinedEditor();
  const current = useCurrentBook();
  const version = findVersion(history, versionId);
  // Restoring writes the book's text, so it needs a book the role may edit: for a translator, only
  // the one assigned to them.
  if (!version || permissions.restoreGenesisReason || !canEditChapter(role, history.book, 1))
    return undefined;
  const bookName = bookNameOf(history.book);
  const index = history.versions.indexOf(version);
  const previous = history.versions[index - 1];
  const isLatest = isLatestVersion(history, version);
  const { chapter } = location;
  const place = `${bookName} ${chapter}`;
  const isSameNow =
    changedRefs([current[chapter - 1] ?? []], [version.chapters[chapter - 1] ?? []]).length === 0;
  const openRestore = (isBookPicked: boolean, choice: 'restore' | 'undo') =>
    setHistoryState(() => ({
      dialog: { kind: 'restore', versionId, choice, isBookPicked },
    }));

  let chapterReason: string | undefined;
  if (isLatest) chapterReason = STRINGS.isCurrent;
  else if (isSameNow) chapterReason = STRINGS.sameNow(place);
  const chapterAction: RestoreAction = {
    key: 'chapter',
    label: STRINGS.restoreChapter(place),
    title: STRINGS.restoreChapterTitle(place),
    reason: chapterReason,
    run: () => setHistoryState(() => ({ dialog: { kind: 'restoreChapter', versionId, chapter } })),
  };
  let bookReason: string | undefined;
  if (isLatest) bookReason = STRINGS.isCurrent;
  else if (changedRefs(current, version.chapters).length === 0)
    bookReason = STRINGS.sameNow(bookName);
  const bookAction: RestoreAction = {
    key: 'book',
    label: STRINGS.restoreBook(bookName),
    title: STRINGS.restoreBookTitle(bookName),
    reason: bookReason,
    run: () => setHistoryState(() => ({ dialog: { kind: 'restoreBook', versionId } })),
  };
  let undoReason: string | undefined;
  if (!previous) undoReason = STRINGS.isFirst;
  else if (undoableChanges(history.versions, version, current).undoable.length === 0)
    undoReason = STRINGS.nothingLeftToUndo;
  const undoAction: RestoreAction | undefined = permissions.undoReason
    ? undefined
    : {
        key: 'undo',
        label: STRINGS.undoVersionChange,
        title: STRINGS.undoVersionChange,
        reason: undoReason,
        run: () => setHistoryState(() => ({ dialog: { kind: 'undoVersion', versionId } })),
      };
  // Only an administrator may restore the books not assigned to them, and only in Power: Simple's
  // history does not show the other books.
  const otherBooksAction: RestoreAction | undefined =
    role === 'administrator' && mode === 'power' && history.book === COMBINED_BOOK
      ? {
          key: 'otherBooks',
          label: STRINGS.restoreOtherBooks,
          title: STRINGS.restoreOtherBooksTitle,
          reason: isLatest ? STRINGS.isCurrent : undefined,
          run: () => openRestore(false, 'restore'),
        }
      : undefined;
  const [primary, other] =
    scope === 'chapter' ? [chapterAction, bookAction] : [bookAction, chapterAction];
  // A translator restores only what the tab shows: the chapter, or the book, not the other one.
  const others = [role === 'translator' ? undefined : other, undoAction, otherBooksAction].filter(
    (action): action is RestoreAction => !!action,
  );
  return { primary, others };
}

/**
 * The header's first row, after Close (or Back to the list): the Restore button, a primary text
 * button that becomes a split button when its menu has something this role can do with this version
 * (only what it can do is listed), then View options (⋮): Show difference, Hide unchanged verses
 * and how changed words show.
 */
function HeaderActions({
  versionId,
  scope,
  isLayoutShown = false,
}: {
  versionId: string;
  scope: ViewSpan;
  /** Whether the view options offer Inline or Side by side. */
  isLayoutShown?: boolean;
}) {
  const restore = useRestoreActions(versionId, scope);
  const primary = restore?.primary;
  const others = restore?.others.filter((action) => !action.reason) ?? [];
  const isSplit = others.length > 0;
  const primaryButton = primary && (
    <Button
      size="sm"
      className={`tw:h-auto tw:min-h-8 tw:min-w-0 tw:shrink tw:py-1 tw:whitespace-normal ${
        isSplit ? 'tw:rounded-e-none' : ''
      }`}
      title={primary.reason ? undefined : primary.title}
      disabled={!!primary.reason}
      onClick={primary.run}
    >
      {primary.label}
    </Button>
  );
  return (
    <div className="tw:ms-auto tw:flex tw:min-w-0 tw:items-center tw:gap-1">
      {primary && (
        <div className="tw:flex tw:min-w-0 tw:items-stretch">
          {primary.reason ? (
            // A disabled button gets no pointer events, so the span carries the tooltip.
            <span className="tw:inline-flex tw:min-w-0" title={primary.reason}>
              {primaryButton}
            </span>
          ) : (
            primaryButton
          )}
          {isSplit && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="icon"
                  className="tw:h-auto tw:min-h-8 tw:w-8 tw:shrink-0 tw:rounded-s-none tw:border-s tw:border-s-primary-foreground/30"
                  aria-label={STRINGS.moreRestoreOptions}
                  title={STRINGS.moreRestoreOptions}
                >
                  <ChevronDown className="tw:size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="tw:w-64 tw:max-w-[calc(100vw-1rem)]">
                {others.map((action) => (
                  <DropdownMenuItem key={action.key} title={action.title} onSelect={action.run}>
                    {action.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}
      <ViewOptionsMenu isLayoutShown={isLayoutShown} />
    </div>
  );
}

/** View options (⋮): Show difference, Hide unchanged verses, and how changed words show. */
/** Keeps arrow keys in the layout toggle rather than letting the menu move its highlight. */
function keepKeysInGroup(event: KeyboardEvent) {
  if (event.key !== 'Escape' && event.key !== 'Tab') event.stopPropagation();
}

function ViewOptionsMenu({ isLayoutShown = false }: { isLayoutShown?: boolean }) {
  const history = useHistoryState();
  const layout = useDiffLayout();
  const layoutReason = history.isShowingDifference ? undefined : STRINGS.needsShowDifference;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="tw:size-8 tw:shrink-0"
          aria-label={STRINGS.viewOptions}
          title={STRINGS.viewOptions}
        >
          <EllipsisVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {isLayoutShown && (
          <>
            <DropdownMenuLabel>{STRINGS.layout}</DropdownMenuLabel>
            {/* A control, not a menu item: choosing a layout leaves the menu open. */}
            <div className="tw:px-2 tw:py-1" title={layoutReason}>
              <ToggleGroup
                onKeyDown={keepKeysInGroup}
                type="single"
                size="sm"
                variant="outline"
                aria-label={STRINGS.layout}
                className="tw:w-full"
                disabled={!!layoutReason}
                value={layout}
                onValueChange={(value) => {
                  if (value === 'inline' || value === 'sideBySide') setDiffLayout(value);
                }}
              >
                <ToggleGroupItem
                  value="inline"
                  className={`tw:flex-1 tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted ${TOGGLE_SELECTION_CLASS_NAME}`}
                >
                  {STRINGS.inline}
                </ToggleGroupItem>
                <ToggleGroupItem
                  value="sideBySide"
                  className={`tw:flex-1 tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted ${TOGGLE_SELECTION_CLASS_NAME}`}
                >
                  {STRINGS.sideBySide}
                </ToggleGroupItem>
              </ToggleGroup>
            </div>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuCheckboxItem
          checked={history.isShowingDifference}
          onCheckedChange={(checked) =>
            setHistoryState(() => ({ isShowingDifference: checked === true }))
          }
        >
          {STRINGS.showDifference}
        </DropdownMenuCheckboxItem>
        <DropdownMenuCheckboxItem
          checked={history.isHidingUnchanged}
          onCheckedChange={(checked) =>
            setHistoryState(() => ({ isHidingUnchanged: checked === true }))
          }
        >
          {STRINGS.hideUnchanged}
        </DropdownMenuCheckboxItem>
        <DiffTextOptionItems />
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{DIFF_STYLE_STRINGS.displayChangesAs}</DropdownMenuLabel>
        <DiffStyleRadioGroup />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The header under its first row: the date and the person (and, with `isNameShown`, the version's
 * name), then "Earlier version. You can't edit here." — cut short with an ellipsis when narrow —
 * with the change steps at the row's end.
 */
function HeaderVersion({
  versionId,
  span,
  isNameShown,
  isDateHidden = false,
}: {
  versionId: string;
  span: ViewSpan;
  isNameShown: boolean;
  /** Whether the date and the person are left out, shown on the first row by {@link FirstRowDate}. */
  isDateHidden?: boolean;
}) {
  const history = useHistoryState();
  const version = findVersion(history, versionId);
  if (!version) return undefined;
  const readOnly = isLatestVersion(history, version)
    ? STRINGS.currentVersionReadOnly
    : STRINGS.earlierVersion;
  return (
    <div className="tw:@container">
      {!isDateHidden && (
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-x-2">
          <h2 className="tw:font-semibold tw:tabular-nums">{formatWhen(version.time)}</h2>
          <span className="tw:flex tw:items-center tw:gap-1.5">
            <PersonDot user={version.user} />
            {version.user}
          </span>
        </div>
      )}
      {isNameShown && version.name && (
        <p
          className="tw:font-semibold tw:break-words tw:@max-[22rem]:line-clamp-2"
          title={version.name}
        >
          {version.name}
        </p>
      )}
      <div className="tw:flex tw:min-w-0 tw:items-center tw:gap-2">
        <p className="tw:flex tw:min-w-0 tw:items-center tw:gap-1.5" title={readOnly}>
          <Eye className="tw:size-4 tw:shrink-0" />
          <span className="tw:truncate">{readOnly}</span>
        </p>
        <ChangeSteps versionId={versionId} span={span} />
      </div>
    </div>
  );
}

/** A version's date and person on one line, as the first row of a history header shows them. */
function VersionDateAndPerson({ version }: { version: Version }) {
  return (
    <div className="tw:flex tw:items-center tw:gap-x-2 tw:whitespace-nowrap">
      <h2 className="tw:font-semibold tw:tabular-nums">{formatWhen(version.time)}</h2>
      <span className="tw:flex tw:items-center tw:gap-1.5">
        <PersonDot user={version.user} />
        {version.user}
      </span>
    </div>
  );
}

/**
 * The space between Close (or Back to the list) and the actions on a history header's first row.
 * The version's date and person move up into it only while the longest date and person of every
 * version in the history would fit, so stepping between versions never moves them back and forth.
 * Measured again whenever the space changes size; `onFitChange` tells the header to leave them out
 * below. Expects the actions to be its next sibling: if they have wrapped onto a line of their own,
 * the date stays below.
 */
function FirstRowDate({
  versionId,
  onFitChange,
}: {
  versionId: string;
  onFitChange: (isInFirstRow: boolean) => void;
}) {
  const history = useHistoryState();
  const version = findVersion(history, versionId);
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const slotRef = useRef<HTMLDivElement>(null);
  // Likewise for the measuring element.
  // eslint-disable-next-line no-null/no-null
  const measureRef = useRef<HTMLDivElement>(null);
  const [isFitting, setIsFitting] = useState(false);

  useEffect(() => {
    const slot = slotRef.current;
    const measure = measureRef.current;
    if (!slot || !measure) return undefined;
    const check = () => {
      const longest = Math.max(
        0,
        ...Array.from(measure.children, (child) => child.getBoundingClientRect().width),
      );
      const slotBox = slot.getBoundingClientRect();
      const actionsBox = slot.nextElementSibling?.getBoundingClientRect();
      const centre = (box: DOMRect) => box.top + box.height / 2;
      const isOnActionsLine = !actionsBox || Math.abs(centre(actionsBox) - centre(slotBox)) < 8;
      setIsFitting(longest > 0 && longest <= slot.clientWidth && isOnActionsLine);
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(slot);
    return () => observer.disconnect();
  }, [history.versions]);

  useEffect(() => onFitChange(isFitting), [isFitting, onFitChange]);
  useEffect(() => () => onFitChange(false), [onFitChange]);

  return (
    <div ref={slotRef} className="tw:relative tw:flex tw:min-w-0 tw:flex-1 tw:overflow-hidden">
      {/* Every version's date and person, unseen, for the widest of them. */}
      <div
        ref={measureRef}
        aria-hidden
        className="tw:invisible tw:absolute tw:start-0 tw:top-0 tw:flex tw:w-max tw:flex-col tw:items-start"
      >
        {history.versions.map((each) => (
          <VersionDateAndPerson key={each.id} version={each} />
        ))}
      </div>
      {isFitting && version && <VersionDateAndPerson version={version} />}
    </div>
  );
}

/** Whether Simple's bar over the text shows the date and person on its first row. */
let isBarDateInFirstRow = false;
const barDateListeners = new Set<() => void>();

function setIsBarDateInFirstRow(next: boolean) {
  if (next === isBarDateInFirstRow) return;
  isBarDateInFirstRow = next;
  barDateListeners.forEach((listener) => listener());
}

function subscribeToBarDate(listener: () => void) {
  barDateListeners.add(listener);
  return () => {
    barDateListeners.delete(listener);
  };
}

/** Simple's bar over the project text, under Close and its actions: the version and its steps. */
function VersionBarTitle({ versionId }: { versionId: string }) {
  const { panelScope } = useHistoryState();
  const isDateHidden = useSyncExternalStore(subscribeToBarDate, () => isBarDateInFirstRow);
  return (
    <HeaderVersion
      versionId={versionId}
      span={panelScope}
      isNameShown={false}
      isDateHidden={isDateHidden}
    />
  );
}

/** The actions on the first row of Simple's bar over the project text. */
function VersionBarActions({ versionId }: { versionId: string }) {
  const history = useHistoryState();
  return <HeaderActions versionId={versionId} scope={history.panelScope} />;
}

/**
 * The full history's right side: the selected version's header and its change to the whole book. In
 * a narrow window it replaces the list, with Back to the list.
 */
export function VersionDetail({ versionId }: { versionId: string | undefined }) {
  const history = useHistoryState();
  const layout = useDiffLayout();
  const [isDateInFirstRow, setIsDateInFirstRow] = useState(false);
  const version = findVersion(history, versionId);
  if (!version || !versionId)
    return <p className="tw:p-4 tw:text-sm tw:text-muted-foreground">{STRINGS.pickVersion}</p>;
  const scope = history.scope === 'chapter' ? 'chapter' : 'book';
  return (
    <>
      <header
        data-tool-header=""
        className="tw:shrink-0 tw:space-y-1.5 tw:border-b tw:border-primary/40 tw:bg-primary/10 tw:px-3 tw:py-2 tw:text-sm"
      >
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
          <Button
            size="sm"
            className="tw:h-7 tw:shrink-0 tw:px-3 tw:@min-[45rem]/window:hidden"
            onClick={() => setHistoryState(() => ({ isDrilledDown: false }))}
          >
            {STRINGS.backToList}
          </Button>
          <FirstRowDate versionId={versionId} onFitChange={setIsDateInFirstRow} />
          <HeaderActions versionId={versionId} scope={scope} isLayoutShown />
        </div>
        <HeaderVersion
          versionId={versionId}
          span="book"
          isNameShown
          isDateHidden={isDateInFirstRow}
        />
      </header>
      <div className="tw:min-h-0 tw:flex-1 tw:overflow-auto">
        <VersionChangeText versionId={versionId} span="book" layout={layout} />
      </div>
    </>
  );
}

/**
 * Name this version, for every role but an observer: saves the current text as a named version.
 * `labelClassName` can hide the label in a narrow toolbar, leaving the icon.
 */
export function NameVersionButton({ labelClassName = '' }: { labelClassName?: string }) {
  const permissions = permissionsOf(useRole());
  if (!permissions.canName) return undefined;
  return (
    <Button
      variant="outline"
      size="sm"
      className="tw:h-7 tw:shrink-0 tw:gap-1 tw:px-2 tw:text-xs"
      aria-haspopup="dialog"
      aria-label={STRINGS.nameThisVersion}
      title={STRINGS.nameThisVersion}
      onClick={() => setHistoryState(() => ({ dialog: { kind: 'name', name: '' } }))}
    >
      <Tag className="tw:size-3.5" />
      <span className={labelClassName}>{STRINGS.nameThisVersion}</span>
    </Button>
  );
}

/** For an observer: a quiet line saying why there is nothing to name or restore. */
export function ReadOnlyRoleLine() {
  const permissions = permissionsOf(useRole());
  if (!permissions.readOnlyLine) return undefined;
  return (
    <p className="tw:flex tw:shrink-0 tw:items-start tw:gap-2 tw:border-b tw:px-3 tw:py-1.5 tw:text-xs tw:text-muted-foreground">
      <Info className="tw:mt-px tw:size-3.5 tw:shrink-0" />
      {permissions.readOnlyLine}
    </p>
  );
}

// #endregion

// #region Undoing one changed verse

/** Undoing one change: the earlier text it brings back, the text now, and why it can't be done. */
type ChangeUndo = {
  reference: string;
  before: string;
  now: string;
  whyNot: string;
  run: () => void;
};

/**
 * Undoes one change of a version, in one verse: the verse gets back its text from before that
 * version, saved as a new version. An administrator may anywhere, a translator in the chapters
 * assigned to them.
 */
function useUndoChange() {
  const history = useHistoryState();
  const role = useRole();
  const permissions = permissionsOf(role);
  const current = useCurrentBook();
  const save = useSaveProjectText();
  return (version: Version, verseRef: VerseRef): ChangeUndo => {
    const previous = history.versions[history.versions.indexOf(version) - 1];
    const before = previous?.chapters[verseRef.chapter - 1]?.[verseRef.verse - 1] ?? '';
    const now = current[verseRef.chapter - 1]?.[verseRef.verse - 1] ?? '';
    const reference = bookRef(verseRef, history.book);
    let whyNot = permissions.undoReason ?? '';
    // A translator may undo a verse's wording where they may edit: their assigned chapters.
    if (role === 'translator')
      whyNot = canEditChapter(role, history.book, verseRef.chapter)
        ? ''
        : STRINGS.chapterNotYours(`${bookNameOf(history.book)} ${verseRef.chapter}`);
    if (!whyNot && before === now) whyNot = STRINGS.alreadyUndone;
    return {
      reference,
      before,
      now,
      whyNot,
      run: () => {
        save(
          STRINGS.undoneChangeName(reference, formatWhen(version.time)),
          withVerses(current, [{ ...verseRef, text: before }]),
        );
        sonner.success(STRINGS.undoneChangeToast(reference));
      },
    };
  };
}

/**
 * A changed verse: clicking it selects the change and opens a popover with the verse before this
 * version and now, side by side with their differences marked, and Undo this wording, which brings
 * back the earlier text.
 */
function UndoChangePopover({
  version,
  verseRef,
  onOpen,
  isBlock = false,
  children,
}: {
  version: Version;
  verseRef: VerseRef;
  onOpen: () => void;
  /** Whether the trigger is a block (a side-by-side row) rather than a run of text. */
  isBlock?: boolean;
  children: ReactNode;
}) {
  const undo = useUndoChange()(version, verseRef);
  const diff = sideBySideDiff(undo.before, undo.now);
  // The popover is portalled out of the text, so it applies the break the text applies itself.
  const { breakClass } = useDiffTextDisplay();
  const open = (event: KeyboardEvent<HTMLSpanElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    event.currentTarget.click();
  };
  return (
    <Popover onOpenChange={(isOpen) => isOpen && onOpen()}>
      <PopoverTrigger asChild>
        <span
          role="button"
          tabIndex={0}
          title={STRINGS.undoThisWordingTitle}
          className={`tw:cursor-pointer tw:rounded-sm tw:hover:bg-muted ${isBlock ? 'tw:block' : ''}`}
          onKeyDown={open}
        >
          {children}
        </span>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        collisionPadding={8}
        className="tw:w-[36rem] tw:max-w-[calc(100vw-1rem)] tw:space-y-2 tw:font-sans tw:text-sm"
      >
        <p className="tw:font-semibold">{undo.reference}</p>
        {/* The earlier wording and the wording now side by side, each marking what only it has. */}
        <div className={`tw:grid tw:grid-cols-2 tw:gap-3 ${breakClass}`}>
          <div className="tw:min-w-0">
            <p className="tw:text-xs tw:font-medium tw:text-muted-foreground">
              {STRINGS.beforeThisVersion}
            </p>
            <p>{diff.before.length ? <SegmentsText segments={diff.before} /> : STRINGS.noText}</p>
          </div>
          <div className="tw:min-w-0">
            <p className="tw:text-xs tw:font-medium tw:text-muted-foreground">{STRINGS.now}</p>
            <p>{diff.after.length ? <SegmentsText segments={diff.after} /> : STRINGS.noText}</p>
          </div>
        </div>
        <p className="tw:text-xs tw:text-muted-foreground">{STRINGS.undoChangeHelp}</p>
        <span className="tw:inline-flex" title={undo.whyNot || undefined}>
          <Button size="sm" disabled={!!undo.whyNot} onClick={undo.run}>
            {STRINGS.undoThisWording}
          </Button>
        </span>
      </PopoverContent>
    </Popover>
  );
}

// #endregion

// #region The text

/** One chapter: its number, then its verses (an undrafted verse shows its number only). */
function ChapterText({
  chapter,
  rows,
  verseCount,
  isHidingUnchanged,
  selectedVerse,
  changeClick,
}: {
  chapter: number;
  rows: readonly VerseRow[];
  verseCount: number;
  isHidingUnchanged: boolean;
  /** The verse of the selected change, outlined. */
  selectedVerse?: number;
  /** Clicking a changed verse selects its change and opens Undo this wording. */
  changeClick?: { version: Version; onSelect: (verse: number) => void };
}) {
  const { location } = useCombinedEditor();
  return (
    <p data-chapter={chapter} className="tw:mb-3 tw:cursor-default">
      <span className={`tw:block ${CHAPTER_HEADING_CLASS_NAME}`}>{chapter}</span>
      {rows.map((row, index) => {
        const previousShown = index > 0 ? rows[index - 1].verse : 0;
        const hasGapBefore = isHidingUnchanged && row.verse !== previousShown + 1;
        const hasGapAfter =
          isHidingUnchanged && index === rows.length - 1 && row.verse !== verseCount;
        const hasText = row.segments.some((segment) => segment.text);
        const isSelected = row.verse === selectedVerse;
        const verse = (
          <span
            data-ref={`${chapter}:${row.verse}`}
            className={`tw:scroll-mt-4 ${hasText ? '' : 'tw:me-3'} ${
              isSelected ? 'tw:rounded-sm tw:ring-2 tw:ring-primary' : ''
            }`}
          >
            {/* Every verse shows its number, so the text reads the same with unchanged verses hidden. */}
            <sup
              className={`tw:me-0.5 tw:text-xs ${verseNumberClassName(chapter === location.chapter && row.verse === location.verse)}`}
            >
              {row.verse}
            </sup>
            <SegmentsText segments={row.segments} />
          </span>
        );
        return (
          <Fragment key={row.verse}>
            {hasGapBefore && <Gap />}
            {row.isChanged && changeClick ? (
              <UndoChangePopover
                version={changeClick.version}
                verseRef={{ chapter, verse: row.verse }}
                onOpen={() => changeClick.onSelect(row.verse)}
              >
                {verse}
              </UndoChangePopover>
            ) : (
              verse
            )}
            {hasText && ' '}
            {hasGapAfter && <Gap />}
          </Fragment>
        );
      })}
    </p>
  );
}

/** Simple's view over the project text: the chapter, or all of Genesis when the tab shows Book. */
function PanelScopeChangeText({ versionId }: { versionId: string }) {
  const { panelScope } = useHistoryState();
  return <VersionChangeText versionId={versionId} span={panelScope} />;
}

/** Narrower than this, side by side falls back to inline: two columns would be too cramped. */
const SIDE_BY_SIDE_MIN_WIDTH = 480;

/**
 * The selected version's change (or, with Show difference off, its text), read-only: the chapters
 * {@link useVersionView} picks, the selected change outlined. A changed verse opens Undo this
 * wording. With `layout` `'sideBySide'`, the change shows as the earlier and the new wording in two
 * columns, when there is room.
 */
export function VersionChangeText({
  versionId,
  span,
  layout = 'inline',
}: {
  versionId: string;
  span: ViewSpan;
  layout?: DiffLayout;
}) {
  const history = useHistoryState();
  const { location } = useCombinedEditor();
  const view = useVersionView(versionId, span);
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const textRef = useRef<HTMLDivElement>(null);
  const shownKey = view?.chapters.map((chapter) => chapter.chapter).join(',');
  const [hasRoom, setHasRoom] = useState(true);
  useEffect(() => {
    const container = textRef.current?.parentElement;
    if (!container) return undefined;
    const observer = new ResizeObserver(() =>
      setHasRoom(container.clientWidth >= SIDE_BY_SIDE_MIN_WIDTH),
    );
    observer.observe(container);
    return () => observer.disconnect();
  }, []);
  const isSideBySide = layout === 'sideBySide' && hasRoom && viewModeOf(history) === 'change';
  const textDisplay = useDiffTextDisplay();

  // Follow the editor's reference: bring its verse into view (a change step, a version link or the
  // title bar).
  useEffect(() => {
    const container = textRef.current;
    if (!container) return;
    const target =
      location.verse <= 1
        ? container.querySelector(`[data-chapter="${location.chapter}"]`)
        : container.querySelector(`[data-ref="${location.chapter}:${location.verse}"]`);
    if (location.chapter === 1 && location.verse <= 1) container.scrollIntoView({ block: 'start' });
    else target?.scrollIntoView({ block: location.verse <= 1 ? 'start' : 'center' });
  }, [location, shownKey]);

  if (!view) return undefined;
  const selected = view.selectedIndex === undefined ? undefined : view.changes[view.selectedIndex];
  const changeClickIn = (chapter: number) => ({
    version: view.version,
    onSelect: (verse: number) => {
      const index = view.changes.findIndex(
        (change) => change.chapter === chapter && change.verse === verse,
      );
      if (index >= 0) setHistoryState(() => ({ selectedChange: { versionId, index } }));
    },
  });

  return (
    <div
      ref={textRef}
      className={`tw:mx-auto tw:w-full ${
        isSideBySide ? 'tw:max-w-[64rem]' : 'tw:max-w-[42rem]'
      } tw:px-6 tw:py-4 ${textDisplay.fontClass} ${textDisplay.breakClass} tw:text-base tw:leading-7`}
    >
      {view.otherBook ? (
        <OtherBookText
          book={view.otherBook.book}
          version={view.version}
          previous={view.previous}
          mode={viewModeOf(history)}
          isHidingUnchanged={history.isHidingUnchanged}
          isSideBySide={isSideBySide}
        />
      ) : (
        <>
          <h3 className="tw:mb-2 tw:text-center tw:text-lg tw:font-semibold">
            {bookNameOf(history.book)}
          </h3>
          {view.note && (
            <p className="tw:mb-3 tw:text-center tw:font-sans tw:text-sm tw:text-muted-foreground">
              {view.note}
            </p>
          )}
          {view.chapters.map((chapter) =>
            isSideBySide ? (
              <SideBySideChapter
                key={chapter.chapter}
                chapter={chapter.chapter}
                rows={chapter.rows}
                verseCount={chapter.verseCount}
                isHidingUnchanged={chapter.isHiding}
                selectedVerse={selected?.chapter === chapter.chapter ? selected.verse : undefined}
                changeClick={changeClickIn(chapter.chapter)}
              />
            ) : (
              <ChapterText
                key={chapter.chapter}
                chapter={chapter.chapter}
                rows={chapter.rows}
                verseCount={chapter.verseCount}
                isHidingUnchanged={chapter.isHiding}
                selectedVerse={selected?.chapter === chapter.chapter ? selected.verse : undefined}
                changeClick={changeClickIn(chapter.chapter)}
              />
            ),
          )}
        </>
      )}
    </div>
  );
}

/** The columns of the side-by-side view: one verse per row, its wording before and at the version. */
const SIDE_BY_SIDE_ROW_CLASS_NAME =
  'tw:grid tw:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)] tw:gap-x-4';

/**
 * One chapter side by side: each verse's earlier wording beside its wording at the version, each
 * marking the words only it has; a gap row stands for hidden unchanged verses.
 */
function SideBySideChapter({
  chapter,
  rows,
  verseCount,
  isHidingUnchanged,
  selectedVerse,
  changeClick,
}: {
  chapter: number;
  rows: readonly VerseRow[];
  verseCount: number;
  isHidingUnchanged: boolean;
  selectedVerse?: number;
  changeClick?: { version: Version; onSelect: (verse: number) => void };
}) {
  const { location } = useCombinedEditor();
  const gapRow = (
    <div className={SIDE_BY_SIDE_ROW_CLASS_NAME}>
      <span aria-hidden />
      <Gap />
    </div>
  );
  return (
    <section data-chapter={chapter} className="tw:mb-4 tw:cursor-default">
      {/* The chapter number, with the headings of the two columns beside it. */}
      <div className={`${SIDE_BY_SIDE_ROW_CLASS_NAME} tw:mb-1 tw:items-end`}>
        <span className="tw:text-2xl tw:font-bold">{chapter}</span>
        <span className="tw:font-sans tw:text-xs tw:font-medium tw:text-muted-foreground">
          {STRINGS.beforeThisVersion}
        </span>
        <span className="tw:font-sans tw:text-xs tw:font-medium tw:text-muted-foreground">
          {STRINGS.thisVersion}
        </span>
      </div>
      <div className="tw:space-y-2">
        {rows.map((row, index) => {
          const previousShown = index > 0 ? rows[index - 1].verse : 0;
          const hasGapBefore = isHidingUnchanged && row.verse !== previousShown + 1;
          const hasGapAfter =
            isHidingUnchanged && index === rows.length - 1 && row.verse !== verseCount;
          const diff = sideBySideDiff(row.before, row.after);
          const line = (
            <div
              data-ref={`${chapter}:${row.verse}`}
              className={`${SIDE_BY_SIDE_ROW_CLASS_NAME} tw:scroll-mt-4 tw:rounded-sm ${
                row.verse === selectedVerse ? 'tw:ring-2 tw:ring-primary' : ''
              }`}
            >
              <sup className="tw:pt-3 tw:text-xs tw:text-muted-foreground">
                <span
                  className={
                    chapter === location.chapter && row.verse === location.verse
                      ? verseNumberClassName(true)
                      : undefined
                  }
                >
                  {row.verse}
                </span>
              </sup>
              <span>
                <SegmentsText segments={diff.before} />
              </span>
              <span>
                <SegmentsText segments={diff.after} />
              </span>
            </div>
          );
          return (
            <Fragment key={row.verse}>
              {hasGapBefore && gapRow}
              {row.isChanged && changeClick ? (
                <UndoChangePopover
                  version={changeClick.version}
                  verseRef={{ chapter, verse: row.verse }}
                  onOpen={() => changeClick.onSelect(row.verse)}
                  isBlock
                >
                  {line}
                </UndoChangePopover>
              ) : (
                line
              )}
              {hasGapAfter && gapRow}
            </Fragment>
          );
        })}
      </div>
    </section>
  );
}

/**
 * Another book of the project at a version (chapter 1, the only one the sample has), with a note
 * when the version deleted it or the book is not there.
 */
function OtherBookText({
  book,
  version,
  previous,
  mode,
  isHidingUnchanged,
  isSideBySide,
}: {
  book: string;
  version: Version;
  previous: Version | undefined;
  mode: ViewMode;
  isHidingUnchanged: boolean;
  isSideBySide: boolean;
}) {
  const name = OTHER_BOOK_NAMES[book] ?? book;
  const atVersion = version.otherBooks[book];
  const before = previous?.otherBooks[book];
  let note = '';
  if (mode === 'change' && before && !atVersion) note = STRINGS.bookDeletedHere(name);
  else if (mode === 'version' && !atVersion) note = STRINGS.bookNotAtVersion(name);
  const left = (mode === 'change' ? before : atVersion) ?? [];
  const right = atVersion ?? (mode === 'change' ? [] : left);
  const all: VerseRow[] = Array.from(
    { length: Math.max(left.length, right.length) },
    (_, index) => {
      const segments = inlineDiff(left[index] ?? '', right[index] ?? '');
      return {
        verse: index + 1,
        segments,
        isChanged: segments.some((segment) => segment.kind !== 'same'),
        before: left[index] ?? '',
        after: right[index] ?? '',
      };
    },
  );
  // As for Genesis: the text shows in full when hiding would leave nothing.
  const changedRows = all.filter((row) => row.isChanged);
  const isHiding = isHidingUnchanged && changedRows.length > 0;
  const rows = isHiding ? changedRows : all;
  return (
    <>
      <h3 className="tw:mb-2 tw:text-center tw:text-lg tw:font-semibold">{name}</h3>
      {note && (
        <p className="tw:mb-3 tw:text-center tw:font-sans tw:text-sm tw:text-muted-foreground">
          {note}
        </p>
      )}
      {rows.length > 0 &&
        (isSideBySide ? (
          <SideBySideChapter
            chapter={1}
            rows={rows}
            verseCount={all.length}
            isHidingUnchanged={isHiding}
          />
        ) : (
          <ChapterText
            chapter={1}
            rows={rows}
            verseCount={all.length}
            isHidingUnchanged={isHiding}
          />
        ))}
    </>
  );
}

function Gap() {
  return (
    <>
      <span className="tw:mx-1 tw:text-muted-foreground" title={STRINGS.unchangedHidden}>
        …
      </span>{' '}
    </>
  );
}

// #endregion
