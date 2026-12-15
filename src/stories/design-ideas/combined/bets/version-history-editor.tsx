/**
 * What the Version history bet shows in the project editor while a version is selected: the version
 * line with its Restore… action and up/down arrows to step to the newer or older version, and the
 * chapter — or in book scope all of Genesis — at that version, read-only, under a switch for what
 * to show (Current, Diff to current, Version, Change).
 */
import { Button, Checkbox, Label, ToggleGroup, ToggleGroupItem } from 'platform-bible-react';
import { History, RotateCcw, Tag } from 'lucide-react';
import { Fragment, type MouseEvent, type ReactNode, useCallback, useEffect, useRef } from 'react';
import { COMBINED_BOOK, COMBINED_BOOK_NAME } from '../combined-text.data';
import { useCombinedEditor } from '../combined-editor.context';
import { BarStepButton, BarTitleButton } from '../combined-project-text.component';
import {
  type BookChange,
  bookChangesOf,
  type BookText,
  byChapter,
  changedRefs,
  changesOf,
  formatWhen,
  inlineDiff,
  type OtherBooks,
  OTHER_BOOK_NAMES,
  PERSON_COLORS,
  type Segment,
  type VerseRef,
  type Version,
} from './version-history-data';
import {
  type HistoryState,
  neighborVersion,
  setHistoryState,
  useHistoryState,
  type ViewMode,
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
  bookNotNow: (book: string) => `${book} is not in the project now.`,
  bookNotThenOrNow: (book: string) => `${book} was not in the project then and is not now.`,
  edited: 'Edited:',
  noChanges: 'No changes since the last version',
  restore: 'Restore…',
  nameThisVersion: 'Name this version',
  whatTheEditorShows: 'What the editor shows',
  hideUnchanged: 'Hide unchanged verses',
  unchangedHidden: 'Unchanged verses hidden',
  noChangedVerses: (where: string) => `No changed verses in ${where}.`,
  isCurrentVersion: 'This is the current version.',
  openRef: (ref: string) => `Show this version at ${ref}`,
  modes: {
    current: 'Current',
    since: 'Diff to current',
    // Shown after the history icon, which stands for "this".
    version: 'Version',
    change: 'Change',
  } satisfies Record<ViewMode, string>,
};
const STRINGS = VERSION_HISTORY_STRINGS;

const MODES: readonly ViewMode[] = ['current', 'since', 'version', 'change'];

/** The full names of the view modes, for the toggle buttons' tooltips. */
const MODE_TOOLTIPS: Record<ViewMode, string> = {
  current: 'Current',
  since: 'Diff to current',
  version: 'This version',
  change: 'This change',
};

const MARK_CLASS: Record<Segment['kind'], string> = {
  same: '',
  added: 'tw:rounded-sm tw:bg-green-100 tw:px-0.5 tw:text-inherit tw:dark:bg-green-900/50',
  removed: 'tw:rounded-sm tw:bg-destructive/20 tw:px-0.5 tw:text-inherit tw:line-through',
};

export function findVersion(state: HistoryState, versionId: string | undefined) {
  return state.versions.find((version) => version.id === versionId);
}

export function isLatestVersion(state: HistoryState, version: Version) {
  return state.versions[state.versions.length - 1] === version;
}

/** The project's Genesis now: chapter 1 from the editor, the later chapters from the history. */
export function useCurrentBook(): BookText {
  const { verses } = useCombinedEditor();
  const { laterChapters } = useHistoryState();
  return [verses, ...laterChapters];
}

/** Text runs, with removed and added words marked. */
export function SegmentsText({ segments }: { segments: readonly Segment[] }) {
  // Each run is keyed by where it starts in the verse.
  let offset = 0;
  return (
    <>
      {segments.map((segment) => {
        const key = offset;
        offset += segment.text.length;
        return segment.kind === 'same' ? (
          <Fragment key={key}>{segment.text}</Fragment>
        ) : (
          <mark key={key} className={MARK_CLASS[segment.kind]}>
            {segment.text}
          </mark>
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
 * The version in the middle column's bar, in three lines at most: the name (its line kept even
 * without a name, so stepping between versions does not move the others), the date and person on
 * one line (the person's name drops out, leaving the dot, when there is no room), and the changes
 * with the Current version badge after them.
 */
function HeadlineSummary({ version }: { version: Version }) {
  const history = useHistoryState();
  return (
    <div className="tw:flex tw:min-w-0 tw:flex-1 tw:flex-col tw:items-stretch tw:text-center tw:text-sm tw:font-normal">
      <span className="tw:min-h-5 tw:truncate tw:font-semibold" title={version.name}>
        {version.name}
      </span>
      <span className="tw:@container tw:flex tw:min-w-0 tw:items-center tw:justify-center tw:gap-2 tw:whitespace-nowrap">
        {/* Below 14rem the user's name hides; below 10rem the time does too, leaving the date. */}
        <span className="tw:shrink-0 tw:tabular-nums" title={formatWhen(version.time)}>
          {formatWhen(version.time).split(', ')[0]}
          <span className="tw:hidden tw:@min-[10rem]:inline">
            , {formatWhen(version.time).split(', ')[1]}
          </span>
        </span>
        <span
          className="tw:flex tw:min-w-0 tw:items-center tw:gap-1.5 tw:font-medium"
          title={version.user}
        >
          <PersonDot user={version.user} />
          <span className="tw:hidden tw:truncate tw:@min-[14rem]:inline">{version.user}</span>
        </span>
      </span>
      <span className="tw:flex tw:min-w-0 tw:items-center tw:justify-center tw:gap-1.5 tw:whitespace-nowrap">
        <ChangeText version={version} className="tw:min-w-0 tw:truncate" />
        {isLatestVersion(history, version) && <CurrentVersionBadge />}
      </span>
    </div>
  );
}

/** Selects a version: the editor shows it in place of the project text. */
export function useSelectVersion() {
  const { showTakeover } = useCombinedEditor();
  return useCallback(
    (versionId: string) =>
      showTakeover({
        owner: 'versionHistory',
        cardId: versionId,
        title: <VersionHeadline versionId={versionId} />,
        content: <VersionText versionId={versionId} />,
        // The history has its own switch row; the project's toolbar would edit text it doesn't show.
        hidesProjectToolbar: true,
      }),
    [showTakeover],
  );
}

/**
 * The Restore dialog's step buttons, the same as the takeover header's: "Newer version" on the
 * left, "Older version" on the right, among the versions the list shows.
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

/** The takeover's heading: the selected version, its actions, then the two big arrows. */
function VersionHeadline({ versionId }: { versionId: string }) {
  const history = useHistoryState();
  const { location } = useCombinedEditor();
  const selectVersion = useSelectVersion();
  const version = findVersion(history, versionId);
  if (!version) return undefined;
  const newer = neighborVersion(history, location.chapter, versionId, 1);
  const older = neighborVersion(history, location.chapter, versionId, -1);
  return (
    <div className="tw:flex tw:w-full tw:items-center tw:gap-2">
      <BarTitleButton tab={{ tabId: 'combined-version-history-tab', label: 'History' }}>
        <HeadlineSummary version={version} />
      </BarTitleButton>
      <BarStepButton
        direction="previous"
        label={STRINGS.newerVersion}
        isDisabled={!newer}
        disabledReason={STRINGS.newestVersion}
        onClick={() => newer && selectVersion(newer.id)}
      />
      <BarStepButton
        direction="next"
        label={STRINGS.olderVersion}
        isDisabled={!older}
        disabledReason={STRINGS.oldestVersion}
        onClick={() => older && selectVersion(older.id)}
      />
    </div>
  );
}

/** A primary action button: icon and label. */
function ActionButton({
  icon,
  label,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      size="sm"
      className="tw:h-7 tw:gap-1 tw:px-2 tw:text-xs"
      aria-haspopup="dialog"
      onClick={onClick}
    >
      {icon}
      {label}
    </Button>
  );
}

/** Restore… and, on an unnamed current version, Name this version. */
export function VersionActions({ versionId }: { versionId: string }) {
  const history = useHistoryState();
  const version = findVersion(history, versionId);
  if (!version) return undefined;
  const canName = isLatestVersion(history, version) && !version.name;
  return (
    <div className="tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-1">
      <ActionButton
        icon={<RotateCcw className="tw:size-3.5" />}
        label={STRINGS.restore}
        onClick={() =>
          setHistoryState(() => ({
            dialog: { kind: 'restore', versionId, choice: undefined, isBookPicked: true },
          }))
        }
      />
      {canName && (
        <ActionButton
          icon={<Tag className="tw:size-3.5" />}
          label={STRINGS.nameThisVersion}
          onClick={() => setHistoryState(() => ({ dialog: { kind: 'name', name: '' } }))}
        />
      )}
    </div>
  );
}

type VerseRow = { verse: number; segments: Segment[]; isChanged: boolean };

/** One chapter's verses for a view mode, each marked whether it counts as changed. */
function rowsFor(
  mode: ViewMode,
  chapter: number,
  version: Version,
  previous: Version | undefined,
  current: BookText,
): VerseRow[] {
  const atVersion = version.chapters[chapter - 1] ?? [];
  const now = current[chapter - 1] ?? [];
  // The Current and Version views show plain text; a verse counts as changed if this version's
  // change touched it, so hiding unchanged verses keeps what this version did.
  const changedHere = new Set(
    changedRefs([previous?.chapters[chapter - 1] ?? []], [atVersion]).map((ref) => ref.verse),
  );
  const plain = (texts: readonly string[]) =>
    texts.map((text, index) => ({
      verse: index + 1,
      segments: [{ text, kind: 'same' as const }],
      isChanged: changedHere.has(index + 1),
    }));
  const diff = (before: readonly string[], after: readonly string[]) =>
    after.map((text, index) => {
      const segments = inlineDiff(before[index] ?? '', text);
      return {
        verse: index + 1,
        segments,
        isChanged: segments.some((segment) => segment.kind !== 'same'),
      };
    });
  if (mode === 'current') return plain(now);
  if (mode === 'version') return plain(atVersion);
  if (mode === 'since') return diff(atVersion, now);
  return diff(previous?.chapters[chapter - 1] ?? [], atVersion);
}

/** One chapter: its number, then its verses (an undrafted verse shows its number only). */
function ChapterText({
  chapter,
  rows,
  verseCount,
  isHidingUnchanged,
}: {
  chapter: number;
  rows: readonly VerseRow[];
  verseCount: number;
  isHidingUnchanged: boolean;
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
        return (
          <Fragment key={row.verse}>
            {hasGapBefore && <Gap />}
            {/* The scroll margin keeps a verse scrolled to the top clear of the sticky switch row. */}
            <span
              data-ref={`${chapter}:${row.verse}`}
              className={`tw:scroll-mt-24 ${hasText ? '' : 'tw:me-3'}`}
            >
              {/* Every verse shows its number, so the text reads the same with unchanged verses hidden. */}
              <sup className="tw:me-0.5 tw:text-xs tw:text-muted-foreground">{row.verse}</sup>
              <SegmentsText segments={row.segments} />
              {hasText && ' '}
            </span>
            {hasGapAfter && <Gap />}
          </Fragment>
        );
      })}
    </p>
  );
}

/**
 * The selected version, read-only, under the view switch: the editor's chapter, or in book scope
 * all of Genesis.
 */
function VersionText({ versionId }: { versionId: string }) {
  const history = useHistoryState();
  const { location } = useCombinedEditor();
  const current = useCurrentBook();
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const textRef = useRef<HTMLDivElement>(null);
  // Same as above: a DOM ref starts as null.
  // eslint-disable-next-line no-null/no-null
  const rootRef = useRef<HTMLDivElement>(null);
  const isBook = history.scope !== 'chapter';

  // Follow the editor's reference: bring its verse into view (a version link or the title bar).
  useEffect(() => {
    const container = textRef.current;
    if (!container) return;
    if (location.chapter === 1 && location.verse <= 1) {
      rootRef.current?.scrollIntoView({ block: 'start' });
      return;
    }
    container
      .querySelector(`[data-ref="${location.chapter}:${location.verse}"]`)
      ?.scrollIntoView({ block: location.verse <= 1 ? 'start' : 'center' });
  }, [location, isBook]);

  const version = findVersion(history, versionId);
  if (!version) return undefined;
  const previous = history.versions[history.versions.indexOf(version) - 1];
  const { mode, isHidingUnchanged } = history;
  const chapters = isBook ? version.chapters.map((_, index) => index + 1) : [location.chapter];
  const showChapters = (isHiding: boolean) =>
    chapters
      .map((chapter) => {
        const all = rowsFor(mode, chapter, version, previous, current);
        return {
          chapter,
          verseCount: all.length,
          rows: isHiding ? all.filter((row) => row.isChanged) : all,
        };
      })
      .filter((chapter) => chapter.rows.length > 0);
  // Current and Version always show text: when this version changed nothing here, hiding
  // unchanged verses would leave nothing, so they show the whole text instead.
  const isPlainMode = mode === 'current' || mode === 'version';
  let isHiding = isHidingUnchanged;
  let shown = showChapters(isHiding);
  if (shown.length === 0 && isHiding && isPlainMode) {
    isHiding = false;
    shown = showChapters(false);
  }
  const emptyMessage =
    mode === 'since' && isLatestVersion(history, version)
      ? STRINGS.isCurrentVersion
      : STRINGS.noChangedVerses(
          isBook ? COMBINED_BOOK_NAME : `${COMBINED_BOOK_NAME} ${location.chapter}`,
        );
  // A version that changed only another book (adding or deleting one) shows that book instead.
  const otherBook =
    changesOf(history.versions, version).length === 0
      ? bookChangesOf(history.versions, version)[0]
      : undefined;

  return (
    <div ref={rootRef} className="tw:flex tw:min-h-full tw:flex-col">
      {/* Sticky, so the view switch stays at hand while the text scrolls under it. */}
      <div className="tw:sticky tw:top-0 tw:z-10 tw:flex tw:flex-wrap tw:items-center tw:gap-x-4 tw:gap-y-2 tw:border-b tw:bg-background tw:px-4 tw:py-2">
        <ToggleGroup
          type="single"
          variant="outline"
          aria-label={STRINGS.whatTheEditorShows}
          value={mode}
          onValueChange={(value) => {
            const next = MODES.find((candidate) => candidate === value);
            if (next) setHistoryState(() => ({ mode: next }));
          }}
          className="tw:flex-wrap"
        >
          {MODES.map((key) => (
            <ToggleGroupItem key={key} value={key} title={MODE_TOOLTIPS[key]}>
              {(key === 'version' || key === 'change') && <History />}
              {STRINGS.modes[key]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="tw:flex tw:items-center tw:gap-2">
          <Checkbox
            id="combined-version-history-hide-unchanged"
            checked={isHidingUnchanged}
            onCheckedChange={(checked) =>
              setHistoryState(() => ({ isHidingUnchanged: checked === true }))
            }
          />
          <Label htmlFor="combined-version-history-hide-unchanged" className="tw:font-normal">
            {STRINGS.hideUnchanged}
          </Label>
        </div>
      </div>
      <div
        ref={textRef}
        className="tw:mx-auto tw:w-full tw:max-w-[42rem] tw:px-6 tw:py-4 tw:font-serif tw:text-base tw:leading-7"
      >
        {otherBook ? (
          <OtherBookText
            book={otherBook.book}
            version={version}
            previous={previous}
            current={history.otherBooks}
            mode={mode}
            isHidingUnchanged={isHidingUnchanged}
          />
        ) : (
          <>
            <h3 className="tw:mb-2 tw:text-center tw:text-lg tw:font-semibold">
              {COMBINED_BOOK_NAME}
            </h3>
            {shown.length === 0 ? (
              <p className="tw:p-6 tw:text-center tw:font-sans tw:text-sm tw:text-muted-foreground">
                {emptyMessage}
              </p>
            ) : (
              shown.map((chapter) => (
                <ChapterText
                  key={chapter.chapter}
                  chapter={chapter.chapter}
                  rows={chapter.rows}
                  verseCount={chapter.verseCount}
                  isHidingUnchanged={isHiding}
                />
              ))
            )}
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Another book of the project at a version (chapter 1, the only one the sample has), with a note
 * when the book is missing on the side the view shows — as for a version that deleted it.
 */
function OtherBookText({
  book,
  version,
  previous,
  current,
  mode,
  isHidingUnchanged,
}: {
  book: string;
  version: Version;
  previous: Version | undefined;
  current: OtherBooks;
  mode: ViewMode;
  isHidingUnchanged: boolean;
}) {
  const name = OTHER_BOOK_NAMES[book] ?? book;
  const atVersion = version.otherBooks[book];
  const before: Record<ViewMode, readonly string[] | undefined> = {
    current: current[book],
    version: atVersion,
    since: atVersion,
    change: previous?.otherBooks[book],
  };
  const after: Record<ViewMode, readonly string[] | undefined> = {
    current: current[book],
    version: atVersion,
    since: current[book],
    change: atVersion,
  };
  let note = '';
  if (mode === 'change' && before.change && !after.change) note = STRINGS.bookDeletedHere(name);
  else if (mode === 'version' && !atVersion) note = STRINGS.bookNotAtVersion(name);
  else if (mode === 'current' && !current[book]) note = STRINGS.bookNotNow(name);
  else if (mode === 'since' && !atVersion && !current[book]) note = STRINGS.bookNotThenOrNow(name);
  const left = before[mode] ?? [];
  const right = after[mode] ?? [];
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
  // As for Genesis: Current and Version show the whole text when hiding would leave nothing.
  const changedRows = all.filter((row) => row.isChanged);
  const isHiding =
    isHidingUnchanged && (changedRows.length > 0 || (mode !== 'current' && mode !== 'version'));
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
