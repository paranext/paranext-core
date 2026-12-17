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
} from 'platform-bible-react';
import {
  ArrowLeft,
  ChevronDown,
  EllipsisVertical,
  Info,
  RotateCcw,
  Tag,
  Undo2,
} from 'lucide-react';
import {
  Fragment,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import { useRole } from '../combined-design-options';
import { useInterfaceMode } from '../combined-interface-mode';
import { DIFF_STYLE_STRINGS, DiffStyleRadioGroup, useDiffClasses } from '../combined-diff-style';
import { COMBINED_BOOK, COMBINED_BOOK_NAME } from '../combined-text.data';
import { useCombinedEditor } from '../combined-editor.context';
import { BarStepButton, BarTitleButton } from '../combined-project-text.component';
import {
  type BookChange,
  bookChangesOf,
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
  withVerses,
} from './version-history-data';
import { useCurrentBook, useSaveProjectText } from './version-history-project';
import {
  type HistoryState,
  neighborVersion,
  permissionsOf,
  setHistoryState,
  useHistoryState,
  VERSION_HISTORY_TAB_ID,
  type ViewMode,
  viewModeOf,
} from './version-history-store';

export const VERSION_HISTORY_STRINGS = {
  newerVersion: 'Newer version',
  newestVersion: 'This is the newest version in the list',
  oldestVersion: 'This is the oldest version in the list',
  olderVersion: 'Older version',
  currentVersion: 'Current version',
  added: 'Added:',
  deleted: 'Deleted:',
  openBook: (book: string) => `Show this version's change to ${book}`,
  bookDeletedHere: (book: string) =>
    `${book} was deleted in this version. Its last text is shown as removed.`,
  bookNotAtVersion: (book: string) => `${book} is not in the project at this version.`,
  edited: 'Edited:',
  noChanges: 'No changes since the last version',
  nameThisVersion: 'Name this version',
  hideUnchanged: 'Hide unchanged verses',
  showDifference: 'Show difference',
  viewOptions: 'View options',
  unchangedHidden: 'Unchanged verses hidden',
  noChangedVerses: (where: string) =>
    `This version changed nothing in ${where}. Its text is shown in full.`,
  openRef: (ref: string) => `Show this version at ${ref}`,
  openHistory: 'Version history',
  previousChange: 'Previous change',
  nextChange: 'Next change',
  firstChange: 'This is the first change',
  lastChange: 'This is the last change',
  noChangesHere: 'This version changed nothing here',
  changeCount: (count: number) => `${count} change${count === 1 ? '' : 's'}`,
  changePosition: (index: number, count: number) => `${index + 1} of ${count}`,
  changePositionTitle:
    'Changed verses in this version: Previous change and Next change step through them',
  restoreChapter: (reference: string) => `Restore ${reference}`,
  restoreChapterTitle: (reference: string) => `Restore ${reference} to this version`,
  restoreBook: `Restore ${COMBINED_BOOK_NAME}…`,
  restoreBookTitle: `Restore ${COMBINED_BOOK_NAME} and the project’s other books to this version`,
  restoreBookItem: `Restore ${COMBINED_BOOK_NAME} to this version…`,
  restoreBeforeChange: 'Restore to before this change…',
  undoVersionChange: 'Undo this change',
  moreRestoreOptions: 'More ways to restore',
  isCurrent: 'This is the current version.',
  isFirst: 'This is the first version: there is nothing before it.',
  sameNow: (reference: string) => `${reference} is the same now as in this version.`,
  undoThisChange: 'Bring back the earlier text',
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
  // Each run is keyed by where it starts in the verse.
  let offset = 0;
  return (
    <>
      {segments.map((segment) => {
        const key = offset;
        offset += segment.text.length;
        if (segment.kind === 'same') return <Fragment key={key}>{segment.text}</Fragment>;
        if (segment.kind === 'added')
          return (
            <ins key={key} className={classes.ins}>
              {segment.text}
            </ins>
          );
        return (
          <del key={key} className={classes.del}>
            {segment.text}
          </del>
        );
      })}
    </>
  );
}

/** A changed chapter as "GEN 1" (or "2" after the first), a link when it opens. */
function ChapterRefs({
  text,
  target,
  title,
  onOpenRef,
}: {
  text: string;
  /** The verse the link goes to; a link to another book only selects the version. */
  target?: VerseRef;
  title: string;
  onOpenRef: ((ref?: VerseRef) => void) | undefined;
}) {
  if (!onOpenRef) return <span className="tw:font-mono">{text}</span>;
  return (
    <button
      type="button"
      className="tw:cursor-pointer tw:font-mono tw:underline tw:decoration-current tw:underline-offset-2 tw:hover:text-primary"
      title={title}
      onClick={(event: MouseEvent) => {
        // The link selects the version itself; the row's own click would toggle it.
        event.stopPropagation();
        onOpenRef(target);
      }}
    >
      {text}
    </button>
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
 * What a version changed, by book and chapter only: "Added: GEN 1", "Edited: GEN 1, 2", "Deleted:
 * RUT" or no changes. A chapter's link goes to its first changed verse; another book's link selects
 * the version.
 */
function ChangeText({
  version,
  onOpenRef,
  className = '',
}: {
  version: Version;
  onOpenRef?: (ref?: VerseRef) => void;
  className?: string;
}) {
  const history = useHistoryState();
  // Always the version's whole change: the scope decides which versions are listed, not this.
  const changes = changesOf(history.versions, version);
  const bookChanges = bookChangesOf(history.versions, version);
  const bookItems = (kind: BookChange['kind']): ChangeItem[] =>
    bookChanges
      .filter((change) => change.kind === kind)
      .map((change) => ({
        key: change.book,
        node: (
          <ChapterRefs
            text={change.book}
            title={STRINGS.openBook(OTHER_BOOK_NAMES[change.book] ?? change.book)}
            onOpenRef={onOpenRef}
          />
        ),
      }));
  const genesisAdded: ChangeItem[] =
    history.versions[0] === version
      ? [
          {
            key: COMBINED_BOOK,
            node: (
              <ChapterRefs
                text={`${COMBINED_BOOK} 1`}
                target={{ chapter: 1, verse: 1 }}
                title={STRINGS.openRef(`${COMBINED_BOOK_NAME} 1:1`)}
                onOpenRef={onOpenRef}
              />
            ),
          },
        ]
      : [];
  const genesisEdited: ChangeItem[] = byChapter(changes).map((group, index) => ({
    key: `${COMBINED_BOOK} ${group.chapter}`,
    node: (
      <ChapterRefs
        text={`${index === 0 ? `${COMBINED_BOOK} ` : ''}${group.chapter}`}
        target={{ chapter: group.chapter, verse: group.verses[0] }}
        title={STRINGS.openRef(`${COMBINED_BOOK_NAME} ${group.chapter}:${group.verses[0]}`)}
        onOpenRef={onOpenRef}
      />
    ),
  }));
  const added = [...genesisAdded, ...bookItems('added')];
  const edited = [...genesisEdited, ...bookItems('edited')];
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

/**
 * A version's date, person, changes and name, as one row of the history list. With `onOpenRef`, the
 * changed chapters are links.
 */
export function VersionSummary({
  version,
  onOpenRef,
}: {
  version: Version;
  onOpenRef?: (ref?: VerseRef) => void;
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
      <span className="tw:w-[8.5rem] tw:shrink-0 tw:whitespace-nowrap tw:tabular-nums">
        {formatWhen(version.time)}
      </span>
      <span className="tw:flex tw:w-[7.5rem] tw:shrink-0 tw:items-center tw:gap-1.5 tw:font-medium">
        <PersonDot user={version.user} />
        <span className="tw:truncate">{version.user}</span>
      </span>
      <span className="tw:flex tw:min-w-[10rem] tw:flex-1 tw:flex-wrap tw:items-start tw:gap-1.5">
        {isLatestVersion(history, version) && <CurrentVersionBadge />}
        <ChangeText version={version} onOpenRef={onOpenRef} />
      </span>
    </div>
  );
}

/**
 * The version in a header, in two lines: the name (one line, cut short with an ellipsis), the date
 * and the person (the person's name drops out, leaving the dot, when there is no room); then the
 * changes with the Current version badge after them.
 */
function HeadlineSummary({
  version,
  isCentered = true,
}: {
  version: Version;
  isCentered?: boolean;
}) {
  const history = useHistoryState();
  const justify = isCentered ? 'tw:justify-center' : 'tw:justify-start';
  return (
    <div
      className={`tw:flex tw:min-w-0 tw:flex-1 tw:flex-col tw:items-stretch tw:text-sm tw:font-normal ${
        isCentered ? 'tw:text-center' : 'tw:text-start'
      }`}
    >
      <span
        className={`tw:@container tw:flex tw:min-w-0 tw:items-center tw:gap-2 tw:whitespace-nowrap ${justify}`}
      >
        {version.name && (
          <span className="tw:min-w-12 tw:truncate tw:font-semibold" title={version.name}>
            {version.name}
          </span>
        )}
        {/* Below 14rem the user's name hides; below 10rem the time does too, leaving the date. */}
        <span className="tw:shrink-0 tw:tabular-nums" title={formatWhen(version.time)}>
          {formatWhen(version.time).split(', ')[0]}
          <span className="tw:hidden tw:@min-[10rem]:inline">
            , {formatWhen(version.time).split(', ')[1]}
          </span>
        </span>
        <span
          className="tw:flex tw:shrink-0 tw:items-center tw:gap-1.5 tw:font-medium"
          title={version.user}
        >
          <PersonDot user={version.user} />
          <span className="tw:hidden tw:@min-[14rem]:inline">{version.user}</span>
        </span>
      </span>
      <span
        className={`tw:flex tw:min-w-0 tw:items-center tw:gap-1.5 tw:whitespace-nowrap ${justify}`}
      >
        <ChangeText version={version} className="tw:min-w-0 tw:truncate" />
        {isLatestVersion(history, version) && <CurrentVersionBadge />}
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
        title: <VersionBar versionId={versionId} />,
        content: <VersionChangeText versionId={versionId} span="chapter" />,
        // The history has its own bar; the project's toolbar would edit text it doesn't show.
        hidesProjectToolbar: true,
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
    />
  );
}

// #region What a version's change shows

type VerseRow = { verse: number; segments: Segment[]; isChanged: boolean };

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
    note = STRINGS.noChangedVerses(
      chapterNumbers.length === 1
        ? `${COMBINED_BOOK_NAME} ${chapterNumbers[0]}`
        : COMBINED_BOOK_NAME,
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
  return (index: number) => {
    const ref = view?.changes[index];
    if (!view || !ref) return;
    setHistoryState(() => ({ selectedChange: { versionId: view.version.id, index } }));
    goTo({ book: COMBINED_BOOK, chapter: ref.chapter, verse: ref.verse });
  };
}

// #endregion

// #region The header

/**
 * The ⋮ menu at the header's end: Show difference, Hide unchanged verses, and how changed words
 * show (the window's shared diff style).
 */
function ViewOptionsMenu() {
  const history = useHistoryState();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="tw:size-7 tw:shrink-0"
          aria-label={STRINGS.viewOptions}
          title={STRINGS.viewOptions}
        >
          <EllipsisVertical className="tw:size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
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
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{DIFF_STYLE_STRINGS.displayChangesAs}</DropdownMenuLabel>
        <DiffStyleRadioGroup />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** "3 of 17" (or "17 changes" before stepping), Previous change and Next change. */
function ChangeSteps({ versionId, span }: { versionId: string; span: ViewSpan }) {
  const view = useVersionView(versionId, span);
  const selectChange = useSelectChange(view);
  if (!view) return undefined;
  const count = view.changes.length;
  const index = view.selectedIndex;
  const previousReason = count === 0 ? STRINGS.noChangesHere : STRINGS.firstChange;
  const nextReason = count === 0 ? STRINGS.noChangesHere : STRINGS.lastChange;
  return (
    <>
      <span
        className="tw:shrink-0 tw:text-xs tw:whitespace-nowrap tw:text-muted-foreground tw:tabular-nums"
        title={STRINGS.changePositionTitle}
        aria-live="polite"
      >
        {index === undefined ? STRINGS.changeCount(count) : STRINGS.changePosition(index, count)}
      </span>
      <BarStepButton
        direction="previous"
        label={STRINGS.previousChange}
        isDisabled={index === undefined || index === 0}
        disabledReason={previousReason}
        onClick={() => index !== undefined && selectChange(index - 1)}
      />
      <BarStepButton
        direction="next"
        label={STRINGS.nextChange}
        isDisabled={count === 0 || index === count - 1}
        disabledReason={nextReason}
        onClick={() => selectChange(index === undefined ? 0 : index + 1)}
      />
    </>
  );
}

type RestoreAction = {
  key: string;
  label: string;
  title: string;
  reason?: string;
  run: () => void;
};

/**
 * Restore as a split button: in Simple it restores the editor's chapter, in Power the book (the
 * Restore dialog); the chevron lists the other ways — the other of those two, Restore to before
 * this change… and Undo this change. Each says why when the role or the version rules it out. An
 * observer sees none of it.
 */
function RestoreSplitButton({ versionId }: { versionId: string }) {
  const history = useHistoryState();
  const mode = useInterfaceMode();
  const permissions = permissionsOf(useRole());
  const { location } = useCombinedEditor();
  const current = useCurrentBook();
  const version = findVersion(history, versionId);
  if (!version || permissions.readOnlyLine) return undefined;
  const index = history.versions.indexOf(version);
  const previous = history.versions[index - 1];
  const isLatest = isLatestVersion(history, version);
  const { chapter } = location;
  const reference = `${COMBINED_BOOK} ${chapter}`;
  const isSameNow =
    changedRefs([current[chapter - 1] ?? []], [version.chapters[chapter - 1] ?? []]).length === 0;
  const roleReason = permissions.restoreGenesisReason;
  const openRestore = (id: string, choice: 'restore' | 'undo') =>
    setHistoryState(() => ({
      dialog: { kind: 'restore', versionId: id, choice, isBookPicked: true },
    }));

  let chapterReason = roleReason;
  if (!chapterReason && isLatest) chapterReason = STRINGS.isCurrent;
  else if (!chapterReason && isSameNow) chapterReason = STRINGS.sameNow(reference);
  const chapterAction: RestoreAction = {
    key: 'chapter',
    label: STRINGS.restoreChapter(reference),
    title: STRINGS.restoreChapterTitle(reference),
    reason: chapterReason,
    run: () => setHistoryState(() => ({ dialog: { kind: 'restoreChapter', versionId, chapter } })),
  };
  const bookAction: RestoreAction = {
    key: 'book',
    label: mode === 'power' ? STRINGS.restoreBook : STRINGS.restoreBookItem,
    title: STRINGS.restoreBookTitle,
    reason: roleReason ?? (isLatest ? STRINGS.isCurrent : undefined),
    run: () => openRestore(versionId, 'restore'),
  };
  const beforeAction: RestoreAction = {
    key: 'before',
    label: STRINGS.restoreBeforeChange,
    title: STRINGS.restoreBeforeChange,
    reason: roleReason ?? (previous ? undefined : STRINGS.isFirst),
    run: () => previous && openRestore(previous.id, 'restore'),
  };
  const undoAction: RestoreAction = {
    key: 'undo',
    label: STRINGS.undoVersionChange,
    title: STRINGS.undoVersionChange,
    reason: permissions.undoReason ?? (previous ? undefined : STRINGS.isFirst),
    run: () => openRestore(versionId, 'undo'),
  };
  const [primary, ...others] =
    mode === 'power'
      ? [bookAction, chapterAction, beforeAction, undoAction]
      : [chapterAction, bookAction, beforeAction, undoAction];

  const primaryButton = (
    <Button
      size="sm"
      className="tw:h-7 tw:gap-1 tw:rounded-e-none tw:px-2 tw:text-xs"
      title={primary.reason ? undefined : primary.title}
      disabled={!!primary.reason}
      onClick={primary.run}
    >
      <RotateCcw className="tw:size-3.5" />
      {primary.label}
    </Button>
  );
  return (
    <div className="tw:flex tw:shrink-0 tw:items-center">
      {primary.reason ? (
        // A disabled button gets no pointer events, so the span carries the tooltip.
        <span className="tw:inline-flex" title={primary.reason}>
          {primaryButton}
        </span>
      ) : (
        primaryButton
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            size="icon"
            className="tw:size-7 tw:rounded-s-none tw:border-s tw:border-s-primary-foreground/30"
            aria-label={STRINGS.moreRestoreOptions}
            title={STRINGS.moreRestoreOptions}
          >
            <ChevronDown className="tw:size-3.5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="tw:max-w-80">
          {others.map((action) => (
            <DropdownMenuItem
              key={action.key}
              disabled={!!action.reason}
              onSelect={action.run}
              className="tw:flex-col tw:items-start tw:gap-0"
            >
              <span>{action.label}</span>
              {action.reason && (
                <span className="tw:text-xs tw:text-muted-foreground">{action.reason}</span>
              )}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/**
 * Simple's bar over the project text: the version (a button back to the history tab), the change
 * steps, the Restore split button and the ⋮ menu at the far end.
 */
function VersionBar({ versionId }: { versionId: string }) {
  const history = useHistoryState();
  const version = findVersion(history, versionId);
  if (!version) return undefined;
  return (
    <div className="tw:flex tw:w-full tw:items-center tw:gap-2">
      <BarTitleButton tab={{ tabId: VERSION_HISTORY_TAB_ID, label: STRINGS.openHistory }}>
        <HeadlineSummary version={version} />
      </BarTitleButton>
      <ChangeSteps versionId={versionId} span="chapter" />
      <RestoreSplitButton versionId={versionId} />
      <ViewOptionsMenu />
    </div>
  );
}

/**
 * The full history's right side: the selected version's header and its change to the whole book. In
 * a narrow window it replaces the list, with Back to the list.
 */
export function VersionDetail({ versionId }: { versionId: string | undefined }) {
  const history = useHistoryState();
  const version = findVersion(history, versionId);
  if (!version || !versionId)
    return <p className="tw:p-4 tw:text-sm tw:text-muted-foreground">{STRINGS.pickVersion}</p>;
  return (
    <>
      {/* The controls wrap below the version when there is no room for both on one row. */}
      <div className="tw:@container tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-x-2 tw:gap-y-1 tw:border-b tw:px-2 tw:py-1.5">
        <div className="tw:flex tw:min-w-[14rem] tw:flex-1 tw:items-center tw:gap-2">
          <Button
            size="icon"
            className="tw:size-7 tw:shrink-0 tw:@min-[45rem]/window:hidden"
            aria-label={STRINGS.backToList}
            title={STRINGS.backToList}
            onClick={() => setHistoryState(() => ({ isDrilledDown: false }))}
          >
            <ArrowLeft className="tw:size-4" />
          </Button>
          <HeadlineSummary version={version} isCentered={false} />
        </div>
        <div className="tw:ms-auto tw:flex tw:shrink-0 tw:items-center tw:gap-2">
          <ChangeSteps versionId={versionId} span="book" />
          <RestoreSplitButton versionId={versionId} />
          <ViewOptionsMenu />
        </div>
      </div>
      <div className="tw:min-h-0 tw:flex-1 tw:overflow-auto">
        <VersionChangeText versionId={versionId} span="book" />
      </div>
    </>
  );
}

/** Name this version, for every role but an observer: saves the current text as a named version. */
export function NameVersionButton() {
  const permissions = permissionsOf(useRole());
  if (!permissions.canName) return undefined;
  return (
    <Button
      variant="outline"
      size="sm"
      className="tw:h-7 tw:shrink-0 tw:gap-1 tw:px-2 tw:text-xs"
      aria-haspopup="dialog"
      onClick={() => setHistoryState(() => ({ dialog: { kind: 'name', name: '' } }))}
    >
      <Tag className="tw:size-3.5" />
      {STRINGS.nameThisVersion}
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
 * version, saved as a new version. Only an administrator may.
 */
function useUndoChange() {
  const history = useHistoryState();
  const permissions = permissionsOf(useRole());
  const current = useCurrentBook();
  const save = useSaveProjectText();
  return (version: Version, verseRef: VerseRef): ChangeUndo => {
    const previous = history.versions[history.versions.indexOf(version) - 1];
    const before = previous?.chapters[verseRef.chapter - 1]?.[verseRef.verse - 1] ?? '';
    const now = current[verseRef.chapter - 1]?.[verseRef.verse - 1] ?? '';
    const reference = `${COMBINED_BOOK} ${verseRef.chapter}:${verseRef.verse}`;
    let whyNot = permissions.undoReason ?? '';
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
 * A changed verse: clicking it selects the change and opens a popover that brings back the verse's
 * text from before this version.
 */
function UndoChangePopover({
  version,
  verseRef,
  onOpen,
  children,
}: {
  version: Version;
  verseRef: VerseRef;
  onOpen: () => void;
  children: ReactNode;
}) {
  const undo = useUndoChange()(version, verseRef);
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
          title={STRINGS.undoThisChange}
          className="tw:cursor-pointer tw:rounded-sm tw:hover:bg-muted"
          onKeyDown={open}
        >
          {children}
        </span>
      </PopoverTrigger>
      <PopoverContent align="start" className="tw:w-96 tw:space-y-2 tw:font-sans tw:text-sm">
        <p className="tw:font-semibold">{undo.reference}</p>
        <div>
          <p className="tw:text-xs tw:font-medium tw:text-muted-foreground">
            {STRINGS.beforeThisVersion}
          </p>
          <p>{undo.before || STRINGS.noText}</p>
        </div>
        <div>
          <p className="tw:text-xs tw:font-medium tw:text-muted-foreground">{STRINGS.now}</p>
          <p>{undo.now || STRINGS.noText}</p>
        </div>
        <p className="tw:text-xs tw:text-muted-foreground">{STRINGS.undoChangeHelp}</p>
        <span className="tw:inline-flex" title={undo.whyNot || undefined}>
          <Button size="sm" className="tw:gap-1" disabled={!!undo.whyNot} onClick={undo.run}>
            <Undo2 className="tw:size-3.5" />
            {STRINGS.undoThisChange}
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
  /** Clicking a changed verse selects its change and opens "Bring back the earlier text". */
  changeClick?: { version: Version; onSelect: (verse: number) => void };
}) {
  return (
    <p data-chapter={chapter} className="tw:mb-3 tw:cursor-default">
      <span className="tw:me-1 tw:align-top tw:text-2xl tw:font-bold">{chapter}</span>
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
              isSelected ? 'tw:rounded-sm tw:bg-primary/10 tw:ring-2 tw:ring-primary' : ''
            }`}
          >
            {/* Every verse shows its number, so the text reads the same with unchanged verses hidden. */}
            <sup className="tw:me-0.5 tw:text-xs tw:text-muted-foreground">{row.verse}</sup>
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

/**
 * The selected version's change (or, with Show difference off, its text), read-only: the chapters
 * {@link useVersionView} picks, the selected change outlined. A changed verse opens "Bring back the
 * earlier text".
 */
export function VersionChangeText({ versionId, span }: { versionId: string; span: ViewSpan }) {
  const history = useHistoryState();
  const { location } = useCombinedEditor();
  const view = useVersionView(versionId, span);
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const textRef = useRef<HTMLDivElement>(null);
  const shownKey = view?.chapters.map((chapter) => chapter.chapter).join(',');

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
      className="tw:mx-auto tw:w-full tw:max-w-[42rem] tw:px-6 tw:py-4 tw:font-serif tw:text-base tw:leading-7"
    >
      {view.otherBook ? (
        <OtherBookText
          book={view.otherBook.book}
          version={view.version}
          previous={view.previous}
          mode={viewModeOf(history)}
          isHidingUnchanged={history.isHidingUnchanged}
        />
      ) : (
        <>
          <h3 className="tw:mb-2 tw:text-center tw:text-lg tw:font-semibold">
            {COMBINED_BOOK_NAME}
          </h3>
          {view.note && (
            <p className="tw:mb-3 tw:text-center tw:font-sans tw:text-sm tw:text-muted-foreground">
              {view.note}
            </p>
          )}
          {view.chapters.map((chapter) => (
            <ChapterText
              key={chapter.chapter}
              chapter={chapter.chapter}
              rows={chapter.rows}
              verseCount={chapter.verseCount}
              isHidingUnchanged={chapter.isHiding}
              selectedVerse={selected?.chapter === chapter.chapter ? selected.verse : undefined}
              changeClick={changeClickIn(chapter.chapter)}
            />
          ))}
        </>
      )}
    </div>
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
}: {
  book: string;
  version: Version;
  previous: Version | undefined;
  mode: ViewMode;
  isHidingUnchanged: boolean;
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
      {rows.length > 0 && (
        <ChapterText chapter={1} rows={rows} verseCount={all.length} isHidingUnchanged={isHiding} />
      )}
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
