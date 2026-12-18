/**
 * The Version history bet's dialogs: Restore (restore the project to a version, or undo only one
 * version's change, chosen in a sidebar), Restore a chapter, and Name this version. What the role
 * may restore or undo is said where it is ruled out.
 */
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  sonner,
  Textarea,
} from 'platform-bible-react';
import { History, Info, RotateCcw, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useRole } from '../combined-design-options';
import { useDiffTextDisplay } from '../combined-diff-style';
import { useCombinedEditor } from '../combined-editor.context';
import {
  type BookChange,
  type BookText,
  bookChangesOf,
  bookNameOf,
  bookRef,
  changedRefs,
  changesOf,
  isSameRef,
  formatWhen,
  formatWhenShort,
  type OtherBooks,
  OTHER_BOOK_NAMES,
  otherBookChanges,
  PERSON_COLORS,
  PROJECT_SHORT_NAME,
  type Segment,
  sideBySideDiff,
  textAt,
  type VerseRef,
  type Version,
  undoableChanges,
  withVerses,
} from './version-history-data';
import {
  findVersion,
  isLatestVersion,
  SegmentsText,
  StepVersionButton,
  useSelectVersion,
  VersionSummary,
} from './version-history-editor';
import { useCurrentBook, useSaveProjectText } from './version-history-project';
import {
  type HistoryPermissions,
  type HistoryState,
  neighborVersion,
  permissionsOf,
  type RestoreChoice,
  setHistoryState,
  useHistoryState,
} from './version-history-store';

const PROJECT = PROJECT_SHORT_NAME;

const STRINGS = {
  restoreTitle: 'Restore',
  restoreDescription: 'Restore the project to this version, or undo only this change.',
  choicesLabel: 'Restore or undo',
  restoreChapterTitle: (reference: string) => `Restore ${reference} to this version`,
  restoreChapterIntro: (reference: string, when: string) =>
    `${reference} goes back to how it was on ${when}. The verses that change are listed; the rest of the project stays as it is.`,
  restoredChapterName: (reference: string, when: string) => `Restored ${reference} to ${when}`,
  restoredChapterToast: (reference: string, when: string) => `${reference} restored to ${when}`,
  nothingPicked: 'Tick at least one book to restore',
  restoreToThisVersion: 'Restore to this version',
  undoOnlyThisChange: 'Undo only this change',
  nothingSince: 'Nothing has changed since this version.',
  nothingChanged: 'Nothing changed in this version.',
  nothingToDo:
    'There is nothing you can restore or undo for this version. The reasons are listed on the left.',
  notRightVersion: 'Not the right version?',
  goToPreviousVersion: 'Go to previous version',
  restoreHeading: `Restore ${PROJECT} to this version`,
  restoreDescriptionFor: (when: string) =>
    `${PROJECT} goes back to how it was on ${when}. Only what has changed since then is listed.`,
  books: 'Books',
  bookGoesBack: (when: string) => ` goes back to how it was on ${when}.`,
  bookComesBack: (when: string, who: string) =>
    ` comes back as it was on ${when}. ${who} deleted it since.`,
  bookIsRemoved: (when: string) => ` is removed: it was not in the project on ${when}.`,
  bookComesBackUndo: ' comes back: this change deleted it.',
  bookIsRemovedUndo: ' is removed again: this change added it.',
  notInProject: '(not in the project)',
  youWillLose: (count: number, who: string) =>
    `You'll lose ${count} later change${count === 1 ? '' : 's'} by ${who}`,
  changesYouWillLose: (name: string) => `Changes you'll lose in ${name}`,
  verseCount: (count: number) => `${count} verse${count === 1 ? '' : 's'}`,
  now: 'Now',
  afterRestoring: 'After restoring',
  afterUndoing: 'After undoing',
  versesSideBySide: 'Verses side by side',
  noVerse: '(no verse)',
  restoreInfo:
    'Your current text is saved as a version first, so you can undo this by restoring that version. If teammates have edited these books, their changes may conflict the next time you send and receive.',
  undoInfo:
    'Your current text is saved as a version first, so you can undo this by restoring that version.',
  cancel: 'Cancel',
  restoredVersionName: (when: string) => `Restored ${PROJECT} to ${when}`,
  restoredToast: (when: string) => `${PROJECT} restored to ${when}`,
  undoHeading: 'Undo only this change, keep every later edit',
  nothingLeftHeading: 'There is nothing left to undo in this change.',
  nothingLeftBody:
    'Everything it changed has been edited again since, and undoing only this change never overwrites later edits:',
  nothingLeftReason: 'Nothing left to undo: it was all edited again since.',
  changedAgain: 'Changed again since: left as they are',
  changedBy: (who: string, when: string) => ` — changed by ${who} on ${when}`,
  editedSinceUnsaved: ' — edited since the last version',
  undidVersionName: (when: string) => `Undid the change of ${when}`,
  undoneToast: 'Change undone',
  undoTitle: 'Undo this change',
  undoIntro: (when: string) =>
    `The verses changed on ${when} go back to how they were before. Later edits stay as they are.`,
  nameTitle: 'Name this version',
  nameIntro: 'Save the current text as a new version',
  nameSince: (when: string, changedBook: string | undefined) =>
    `Since the last version (${when}): ${changedBook ? `${changedBook} changed.` : 'no changes.'}`,
  nameAfter: 'After saving, the new version is at the top of the list with this name.',
  nameLabel: 'Name',
  nameHelp:
    'Enter a name below and click Name version. All changes to the current project will be saved, and the current state of the project will be recorded as a version with this name. You can later restore books from this version.',
  nameVersion: 'Name version',
  namedToast: 'Version named',
};

/**
 * Gives a disabled button its reason as a tooltip: a disabled button gets no pointer events, so the
 * span around it carries the title.
 */
function DisabledReason({ reason, children }: { reason: string | undefined; children: ReactNode }) {
  if (!reason) return children;
  return (
    <span className="tw:inline-flex" title={reason}>
      {children}
    </span>
  );
}

type Choice = { key: RestoreChoice; label: string; icon: ReactNode; whyNot: string };

/** The restore and undo choices for a version; a choice that can't be used says why. */
function choicesFor(
  history: HistoryState,
  version: Version,
  current: BookText,
  currentOtherBooks: OtherBooks,
  permissions: HistoryPermissions,
): Choice[] {
  const choices: Choice[] = [];
  if (!isLatestVersion(history, version))
    choices.push({
      key: 'restore',
      label: STRINGS.restoreToThisVersion,
      icon: <RotateCcw className="tw:mt-0.5 tw:size-4" />,
      whyNot:
        permissions.restoreGenesisReason ??
        (changedRefs(version.chapters, current).length === 0 &&
        otherBookChanges(currentOtherBooks, version.otherBooks).length === 0
          ? STRINGS.nothingSince.replace('this version', formatWhen(version.time))
          : ''),
    });
  if (history.versions.indexOf(version) > 0)
    choices.push({
      key: 'undo',
      label: STRINGS.undoOnlyThisChange,
      icon: <Undo2 className="tw:mt-0.5 tw:size-4" />,
      whyNot:
        permissions.undoReason ??
        (changesOf(history.versions, version).length === 0 &&
        bookChangesOf(history.versions, version).length === 0
          ? STRINGS.nothingChanged
          : ''),
    });
  return choices;
}

function laterVersions(history: HistoryState, version: Version) {
  return history.versions.slice(history.versions.indexOf(version) + 1);
}

/** The newest later version that changed a verse, as "Saroj · 2 Dec, 15:45". */
function lastChangedBy(history: HistoryState, version: Version, ref: VerseRef): string {
  const changer = laterVersions(history, version)
    .reverse()
    .find((later) => changesOf(history.versions, later).some((each) => isSameRef(each, ref)));
  return changer ? `${changer.user} · ${formatWhenShort(changer.time)}` : '';
}

/** Later changes that restoring undoes: edits to verses whose text would change. */
function lostChanges(history: HistoryState, version: Version, current: BookText) {
  const differs = changedRefs(version.chapters, current);
  return laterVersions(history, version)
    .map((later) => ({
      later,
      refs: changesOf(history.versions, later).filter((ref) =>
        differs.some((each) => isSameRef(each, ref)),
      ),
    }))
    .filter(({ refs }) => refs.length > 0);
}

function joinAnd(items: readonly string[]): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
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

function InfoLine({ children }: { children: ReactNode }) {
  return (
    <p className="tw:flex tw:items-start tw:gap-2 tw:text-sm tw:text-muted-foreground">
      <Info className="tw:mt-0.5 tw:size-4 tw:shrink-0" />
      {children}
    </p>
  );
}

/** A verse's row; `label` names a verse outside Genesis, such as "RUT 1:1". */
type DiffRow = {
  ref: VerseRef;
  label?: string;
  before: string;
  after: string;
  who?: string;
  /** What an empty side says instead of "(no verse)". */
  emptyText?: string;
};

/**
 * Rows for another book that restoring or undoing adds back or removes; a side without the book
 * reads "(not in the project)".
 */
function otherBookRows(book: string, before?: readonly string[], after?: readonly string[]) {
  return Array.from(
    { length: Math.max(before?.length ?? 0, after?.length ?? 0) },
    (_, index): DiffRow => ({
      ref: { chapter: 1, verse: index + 1 },
      label: `${book} 1:${index + 1}`,
      before: before?.[index] ?? '',
      after: after?.[index] ?? '',
      emptyText: before && after ? undefined : STRINGS.notInProject,
    }),
  );
}

/** A heading and side-by-side table for one book. */
function BookTable({
  name,
  rows,
  rightLabel,
}: {
  name: string;
  rows: readonly DiffRow[];
  rightLabel: string;
}) {
  return (
    <div>
      <p className="tw:mb-1 tw:text-sm tw:font-medium">{name}</p>
      <SideBySide rows={rows} rightLabel={rightLabel} />
    </div>
  );
}

/** The later version that deleted a book, as "Saroj · 7 Dec, 16:05". */
function deletedBy(history: HistoryState, version: Version, book: string): string {
  const deleter = laterVersions(history, version).find((later) =>
    bookChangesOf(history.versions, later).some(
      (change) => change.book === book && change.kind === 'deleted',
    ),
  );
  return deleter ? `${deleter.user} (${formatWhenShort(deleter.time)})` : 'Someone';
}

function bookName(book: string) {
  return OTHER_BOOK_NAMES[book] ?? book;
}

/** Verses side by side: now on the left, after the action on the right. */
function SideBySide({ rows, rightLabel }: { rows: readonly DiffRow[]; rightLabel: string }) {
  const { book } = useHistoryState();
  // With invisible characters shown, a verse has no spaces left to wrap at.
  const { breakClass } = useDiffTextDisplay();
  const grid = 'tw:grid tw:grid-cols-[3.5rem_minmax(0,1fr)_minmax(0,1fr)] tw:gap-x-3';
  const cell = (segments: Segment[], emptyText = STRINGS.noVerse) =>
    segments.length ? (
      <SegmentsText segments={segments} />
    ) : (
      <span className="tw:text-muted-foreground">{emptyText}</span>
    );
  return (
    <div className={`tw:text-sm ${breakClass}`} role="table" aria-label={STRINGS.versesSideBySide}>
      <div className={grid} role="row">
        <span aria-hidden />
        <span className="tw:font-medium" role="columnheader">
          {STRINGS.now}
        </span>
        <span className="tw:font-medium" role="columnheader">
          {rightLabel}
        </span>
      </div>
      <div className={`${grid} tw:mt-2 tw:gap-y-2`}>
        {rows.map((row) => {
          const diff = sideBySideDiff(row.before, row.after);
          const label = row.label ?? bookRef(row.ref, book);
          return (
            <div key={label} className="tw:contents" role="row">
              <span className="tw:text-xs tw:text-muted-foreground" role="rowheader">
                {label}
              </span>
              <div role="cell">
                <p>{cell(diff.before, row.emptyText)}</p>
                {row.who && <p className="tw:text-xs tw:text-muted-foreground">{row.who}</p>}
              </div>
              <p role="cell">{cell(diff.after, row.emptyText)}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

type Content = {
  top?: ReactNode;
  heading?: string;
  description?: string;
  body: ReactNode;
  footer: ReactNode;
};

function RestoreDialog({
  versionId,
  choice,
  isBookPicked,
  unpickedBooks = [],
}: {
  versionId: string;
  choice: RestoreChoice | undefined;
  isBookPicked: boolean;
  unpickedBooks?: readonly string[];
}) {
  const history = useHistoryState();
  const { showProjectText, location } = useCombinedEditor();
  const current = useCurrentBook();
  const save = useSaveProjectText();
  const selectVersion = useSelectVersion();
  const permissions = permissionsOf(useRole());
  const version = findVersion(history, versionId);
  if (!version) return undefined;
  const choices = choicesFor(history, version, current, history.otherBooks, permissions);
  const chosen =
    choices.find((option) => option.key === choice && !option.whyNot) ??
    choices.find((option) => !option.whyNot);

  const close = () => setHistoryState(() => ({ dialog: undefined }));
  /** Moves the dialog (and the editor) to another version, keeping the dialog open. */
  const goTo = (next: Version, nextChoice: RestoreChoice | undefined) => {
    selectVersion(next.id);
    setHistoryState(() => ({
      dialog: { kind: 'restore', versionId: next.id, choice: nextChoice, isBookPicked: true },
    }));
  };
  /** Writes the new text of the project's books and saves it as a version. */
  const finish = (name: string, chapters: BookText, otherBooks: OtherBooks, message: string) => {
    save(name, chapters, otherBooks);
    showProjectText();
    sonner.success(message);
  };

  const cancelButton = (
    <Button variant="outline" onClick={close}>
      {STRINGS.cancel}
    </Button>
  );
  let content: Content = {
    body: <p className="tw:text-sm tw:text-muted-foreground">{STRINGS.nothingToDo}</p>,
    footer: cancelButton,
  };

  if (chosen?.key === 'restore') {
    const when = formatWhen(version.time);
    const lost = lostChanges(history, version, current);
    const lostBy = joinAnd([...new Set(lost.map(({ later }) => later.user))]);
    // From now to the version: "added" comes back, "deleted" is removed, "edited" goes back.
    const bookChanges = otherBookChanges(history.otherBooks, version.otherBooks);
    const bookReason = (change: BookChange) =>
      permissions.restoreOtherBooksReason(bookName(change.book));
    const isPicked = (change: BookChange) =>
      !bookReason(change) && !unpickedBooks.includes(change.book);
    const restoredOtherBooks: OtherBooks = Object.fromEntries(
      [...new Set([...Object.keys(history.otherBooks), ...Object.keys(version.otherBooks)])]
        .map((book): [string, readonly string[] | undefined] => [
          book,
          unpickedBooks.includes(book) || permissions.restoreOtherBooksReason(bookName(book))
            ? history.otherBooks[book]
            : version.otherBooks[book],
        ])
        .filter((entry): entry is [string, readonly string[]] => !!entry[1]),
    );
    const bookSentence = (change: BookChange) => {
      if (change.kind === 'added')
        return STRINGS.bookComesBack(when, deletedBy(history, version, change.book));
      if (change.kind === 'deleted') return STRINGS.bookIsRemoved(when);
      return STRINGS.bookGoesBack(when);
    };
    const isAnythingPicked = isBookPicked || bookChanges.some(isPicked);
    const rows: DiffRow[] = changedRefs(current, version.chapters).map((ref) => ({
      ref,
      before: textAt(current, ref),
      after: textAt(version.chapters, ref),
      who: lastChangedBy(history, version, ref),
    }));
    const older = neighborVersion(history, location.chapter, version.id, -1);
    content = {
      top: older && (
        <p className="tw:flex tw:flex-wrap tw:items-center tw:gap-x-1.5 tw:text-sm tw:text-muted-foreground">
          {STRINGS.notRightVersion}
          <Button
            variant="link"
            className="tw:h-auto tw:p-0"
            title={`Restore the version of ${formatWhen(older.time)} instead`}
            onClick={() => goTo(older, 'restore')}
          >
            {STRINGS.goToPreviousVersion}
          </Button>
        </p>
      ),
      heading: STRINGS.restoreHeading,
      description: STRINGS.restoreDescriptionFor(when),
      body: (
        <>
          <fieldset className="tw:space-y-2">
            <legend className="tw:mb-1 tw:text-xs tw:font-semibold tw:text-muted-foreground">
              {STRINGS.books}
            </legend>
            <div className="tw:flex tw:items-start tw:gap-2 tw:text-sm">
              <Checkbox
                id="combined-version-history-pick-book"
                className="tw:mt-0.5"
                checked={isBookPicked}
                onCheckedChange={(checked) =>
                  setHistoryState(() => ({
                    dialog: {
                      kind: 'restore',
                      versionId,
                      choice: 'restore',
                      isBookPicked: checked === true,
                      unpickedBooks,
                    },
                  }))
                }
              />
              <div className="tw:flex tw:min-w-0 tw:flex-col">
                <Label htmlFor="combined-version-history-pick-book" className="tw:font-normal">
                  <span>
                    <span className="tw:font-medium">{bookNameOf(history.book)}</span>
                    {STRINGS.bookGoesBack(when)}
                  </span>
                </Label>
                {lost.length > 0 && (
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="link" className="tw:h-auto tw:self-start tw:p-0 tw:text-xs">
                        {STRINGS.youWillLose(lost.length, lostBy)}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="tw:max-h-64 tw:w-96 tw:overflow-auto">
                      <p className="tw:text-sm tw:font-semibold">
                        {STRINGS.changesYouWillLose(bookNameOf(history.book))}
                      </p>
                      <ul className="tw:mt-2 tw:space-y-2">
                        {lost.map(({ later, refs }) => (
                          <li key={later.id} className="tw:text-sm">
                            <div className="tw:flex tw:items-center tw:gap-2">
                              <span className="tw:whitespace-nowrap tw:tabular-nums">
                                {formatWhen(later.time)}
                              </span>
                              <span className="tw:flex tw:items-center tw:gap-1.5 tw:font-medium">
                                <PersonDot user={later.user} />
                                {later.user}
                              </span>
                            </div>
                            {later.name && (
                              <p className="tw:truncate tw:font-semibold">{later.name}</p>
                            )}
                            <p className="tw:text-xs tw:text-muted-foreground">
                              {STRINGS.verseCount(refs.length)}:{' '}
                              {refs
                                .map(
                                  (ref) =>
                                    `${bookNameOf(history.book)} ${ref.chapter}:${ref.verse}`,
                                )
                                .join(', ')}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </PopoverContent>
                  </Popover>
                )}
              </div>
            </div>
            {bookChanges.map((change) => (
              <div key={change.book} className="tw:flex tw:items-start tw:gap-2 tw:text-sm">
                <Checkbox
                  id={`combined-version-history-pick-${change.book}`}
                  className="tw:mt-0.5"
                  checked={isPicked(change)}
                  disabled={!!bookReason(change)}
                  onCheckedChange={(checked) =>
                    setHistoryState(() => ({
                      dialog: {
                        kind: 'restore',
                        versionId,
                        choice: 'restore',
                        isBookPicked,
                        unpickedBooks:
                          checked === true
                            ? unpickedBooks.filter((book) => book !== change.book)
                            : [...unpickedBooks, change.book],
                      },
                    }))
                  }
                />
                <div className="tw:flex tw:min-w-0 tw:flex-col">
                  <Label
                    htmlFor={`combined-version-history-pick-${change.book}`}
                    className="tw:font-normal"
                  >
                    <span>
                      <span className="tw:font-medium">{bookName(change.book)}</span>
                      {bookSentence(change)}
                    </span>
                  </Label>
                  {bookReason(change) && (
                    <span className="tw:text-xs tw:text-muted-foreground">
                      {bookReason(change)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </fieldset>
          {isBookPicked && (
            <BookTable
              name={bookNameOf(history.book)}
              rows={rows}
              rightLabel={STRINGS.afterRestoring}
            />
          )}
          {bookChanges.filter(isPicked).map((change) => (
            <BookTable
              key={change.book}
              name={bookName(change.book)}
              rows={otherBookRows(
                change.book,
                history.otherBooks[change.book],
                version.otherBooks[change.book],
              )}
              rightLabel={STRINGS.afterRestoring}
            />
          ))}
          <InfoLine>{STRINGS.restoreInfo}</InfoLine>
        </>
      ),
      footer: (
        <>
          {cancelButton}
          <DisabledReason reason={isAnythingPicked ? undefined : STRINGS.nothingPicked}>
            <Button
              disabled={!isAnythingPicked}
              onClick={() => {
                finish(
                  STRINGS.restoredVersionName(when),
                  isBookPicked ? version.chapters : current,
                  restoredOtherBooks,
                  STRINGS.restoredToast(when),
                );
              }}
            >
              {STRINGS.restoreHeading}
            </Button>
          </DisabledReason>
        </>
      ),
    };
  } else if (chosen?.key === 'undo') {
    const previous = history.versions[history.versions.indexOf(version) - 1];
    const changed = changesOf(history.versions, version);
    const undoable = changed.filter(
      (ref) => textAt(current, ref) === textAt(version.chapters, ref),
    );
    const editedAgain = changed.filter((ref) => !undoable.includes(ref));
    const changedAgainBy = (ref: VerseRef) => {
      const later = laterVersions(history, version).find((candidate) =>
        changesOf(history.versions, candidate).some((each) => isSameRef(each, ref)),
      );
      return later
        ? STRINGS.changedBy(later.user, formatWhenShort(later.time))
        : STRINGS.editedSinceUnsaved;
    };
    const againList = (
      <ul className="tw:list-disc tw:ps-5 tw:text-muted-foreground">
        {editedAgain.map((ref) => (
          <li key={bookRef(ref, history.book)}>
            {bookRef(ref, history.book)}
            {changedAgainBy(ref)}
          </li>
        ))}
      </ul>
    );
    const after = withVerses(
      current,
      undoable.map((ref) => ({ ...ref, text: textAt(previous.chapters, ref) })),
    );
    // A deleted book comes back if it is still gone; an added one goes if it is still as added.
    const bookUndos = bookChangesOf(history.versions, version).filter((change) => {
      if (change.kind === 'deleted') return !history.otherBooks[change.book];
      if (change.kind === 'added')
        return (
          history.otherBooks[change.book]?.join('\n') ===
          version.otherBooks[change.book]?.join('\n')
        );
      return false;
    });
    const undoneOtherBooks: OtherBooks = Object.fromEntries(
      [...new Set([...Object.keys(history.otherBooks), ...bookUndos.map((change) => change.book)])]
        .map((book): [string, readonly string[] | undefined] => [
          book,
          bookUndos.some((change) => change.book === book)
            ? previous.otherBooks[book]
            : history.otherBooks[book],
        ])
        .filter((entry): entry is [string, readonly string[]] => !!entry[1]),
    );
    const isNothingLeft = undoable.length === 0 && bookUndos.length === 0;
    content = {
      heading: STRINGS.undoHeading,
      body: isNothingLeft ? (
        <div className="tw:space-y-3 tw:text-sm">
          <p className="tw:font-medium">{STRINGS.nothingLeftHeading}</p>
          <p>{STRINGS.nothingLeftBody}</p>
          {againList}
        </div>
      ) : (
        <>
          {undoable.length > 0 && (
            <BookTable
              name={bookNameOf(history.book)}
              rows={undoable.map((ref) => ({
                ref,
                before: textAt(current, ref),
                after: textAt(previous.chapters, ref),
              }))}
              rightLabel={STRINGS.afterUndoing}
            />
          )}
          {bookUndos.map((change) => (
            <div key={change.book} className="tw:space-y-1">
              <p className="tw:text-sm">
                <span className="tw:font-medium">{bookName(change.book)}</span>
                {change.kind === 'deleted' ? STRINGS.bookComesBackUndo : STRINGS.bookIsRemovedUndo}
              </p>
              <SideBySide
                rows={otherBookRows(
                  change.book,
                  history.otherBooks[change.book],
                  previous.otherBooks[change.book],
                )}
                rightLabel={STRINGS.afterUndoing}
              />
            </div>
          ))}
          {editedAgain.length > 0 && (
            <div className="tw:text-sm">
              <p className="tw:font-medium">{STRINGS.changedAgain}</p>
              {againList}
            </div>
          )}
          <InfoLine>{STRINGS.undoInfo}</InfoLine>
        </>
      ),
      footer: (
        <>
          {cancelButton}
          <DisabledReason reason={isNothingLeft ? STRINGS.nothingLeftReason : undefined}>
            <Button
              disabled={isNothingLeft}
              onClick={() => {
                finish(
                  STRINGS.undidVersionName(formatWhen(version.time)),
                  after,
                  undoneOtherBooks,
                  STRINGS.undoneToast,
                );
              }}
            >
              {STRINGS.undoOnlyThisChange}
            </Button>
          </DisabledReason>
        </>
      ),
    };
  }

  const stepTo = (next: Version) => goTo(next, chosen?.key);

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && close()}>
      <DialogContent className="tw:flex tw:h-[min(680px,calc(100vh-2rem))] tw:w-[min(60rem,calc(100vw-2rem))] tw:max-w-none tw:flex-col tw:gap-0 tw:p-0 tw:sm:max-w-none">
        <DialogHeader className="tw:border-b tw:px-4 tw:py-3">
          <DialogTitle className="tw:flex tw:items-center tw:gap-2">
            <History className="tw:size-4" />
            {STRINGS.restoreTitle}
          </DialogTitle>
          <DialogDescription className="tw:sr-only">{STRINGS.restoreDescription}</DialogDescription>
        </DialogHeader>
        {/* A container, so the step buttons show their labels when there is room. */}
        <div className="tw:@container tw:flex tw:shrink-0 tw:items-center tw:gap-2 tw:border-s-[3px] tw:border-b tw:border-s-primary tw:bg-primary/10 tw:px-2 tw:py-1.5">
          <VersionSummary version={version} />
          <StepVersionButton versionId={versionId} direction={1} onStep={stepTo} />
          <StepVersionButton versionId={versionId} direction={-1} onStep={stepTo} />
        </div>
        <div className="tw:flex tw:min-h-0 tw:flex-1">
          <nav
            aria-label={STRINGS.choicesLabel}
            className="tw:flex tw:w-60 tw:shrink-0 tw:flex-col tw:gap-1 tw:overflow-auto tw:border-e tw:p-2"
          >
            {choices.map((option) => {
              const isOn = option.key === chosen?.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  aria-current={isOn || undefined}
                  aria-disabled={!!option.whyNot || undefined}
                  title={option.whyNot || undefined}
                  onClick={() =>
                    !option.whyNot &&
                    setHistoryState(() => ({
                      dialog: {
                        kind: 'restore',
                        versionId,
                        choice: option.key,
                        isBookPicked,
                        unpickedBooks,
                      },
                    }))
                  }
                  className={`tw:flex tw:w-full tw:items-start tw:gap-1.5 tw:rounded-md tw:px-1.5 tw:py-1 tw:text-start tw:text-sm ${
                    isOn ? 'tw:bg-muted' : ''
                  } ${option.whyNot ? 'tw:cursor-not-allowed tw:opacity-60' : 'tw:hover:bg-muted'}`}
                >
                  {option.icon}
                  <span className="tw:flex tw:flex-col">
                    <span>{option.label}</span>
                    {option.whyNot && (
                      <span className="tw:text-xs tw:text-muted-foreground">{option.whyNot}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </nav>
          <div className="tw:flex tw:min-h-0 tw:min-w-0 tw:flex-1 tw:flex-col">
            <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:gap-3 tw:overflow-auto tw:p-4">
              {content.top}
              {content.heading && (
                <h3 className="tw:text-base tw:font-semibold">{content.heading}</h3>
              )}
              {content.description && (
                <p className="tw:text-sm tw:text-muted-foreground">{content.description}</p>
              )}
              {content.body}
            </div>
            <DialogFooter className="tw:m-0 tw:shrink-0 tw:border-t tw:px-3 tw:py-2">
              {content.footer}
            </DialogFooter>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NameDialog({ name }: { name: string }) {
  const history = useHistoryState();
  const current = useCurrentBook();
  const save = useSaveProjectText();
  const selectVersion = useSelectVersion();
  const latest = history.versions[history.versions.length - 1];
  const close = () => setHistoryState(() => ({ dialog: undefined }));
  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && close()}>
      <DialogContent className="tw:w-[min(30rem,calc(100vw-2rem))] tw:sm:max-w-none">
        <DialogHeader>
          <DialogTitle>{STRINGS.nameTitle}</DialogTitle>
          <DialogDescription>{STRINGS.nameIntro}</DialogDescription>
        </DialogHeader>
        <div className="tw:space-y-1 tw:text-sm">
          <p>
            {STRINGS.nameSince(
              formatWhen(latest.time),
              changedRefs(latest.chapters, current).length > 0
                ? bookNameOf(history.book)
                : undefined,
            )}
          </p>
          <p className="tw:text-xs tw:text-muted-foreground">{STRINGS.nameAfter}</p>
        </div>
        <div className="tw:space-y-2">
          <Label htmlFor="combined-version-history-name">{STRINGS.nameLabel}</Label>
          <p className="tw:text-xs tw:text-muted-foreground">{STRINGS.nameHelp}</p>
          <Textarea
            id="combined-version-history-name"
            rows={3}
            value={name}
            onChange={(event) =>
              setHistoryState(() => ({ dialog: { kind: 'name', name: event.target.value } }))
            }
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={close}>
            {STRINGS.cancel}
          </Button>
          <Button
            onClick={() => {
              selectVersion(save(name.trim(), current));
              sonner.success(STRINGS.namedToast);
            }}
          >
            {STRINGS.nameVersion}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Side-by-side rows under a heading per chapter, when they span more than one. */
function ChapterTables({ rows, rightLabel }: { rows: readonly DiffRow[]; rightLabel: string }) {
  const { book } = useHistoryState();
  const chapters = [...new Set(rows.map((row) => row.ref.chapter))];
  if (chapters.length < 2) return <SideBySide rows={rows} rightLabel={rightLabel} />;
  return (
    <div className="tw:space-y-4">
      {chapters.map((chapter) => (
        <BookTable
          key={chapter}
          name={`${bookNameOf(book)} ${chapter}`}
          rows={rows.filter((row) => row.ref.chapter === chapter)}
          rightLabel={rightLabel}
        />
      ))}
    </div>
  );
}

/**
 * The minimal restore, after a confirmation that lists the verses that change: one chapter (or,
 * with `action` `'book'`, all of Genesis) goes back to how it was at a version; with `'undo'`, only
 * the verses the version changed go back to how they were before it, where nobody has changed them
 * again since. The rest of the project stays as it is.
 */
function RestoreScopeDialog({
  versionId,
  action,
  chapter = 1,
}: {
  versionId: string;
  action: 'chapter' | 'book' | 'undo';
  chapter?: number;
}) {
  const history = useHistoryState();
  const { showProjectText } = useCombinedEditor();
  const current = useCurrentBook();
  const save = useSaveProjectText();
  const version = findVersion(history, versionId);
  if (!version) return undefined;
  const when = formatWhen(version.time);
  const close = () => setHistoryState(() => ({ dialog: undefined }));
  const shownBook = bookNameOf(history.book);
  const reference = action === 'chapter' ? `${shownBook} ${chapter}` : shownBook;

  let title = STRINGS.restoreChapterTitle(reference);
  let intro = STRINGS.restoreChapterIntro(reference, when);
  let rightLabel = STRINGS.afterRestoring;
  let rows: DiffRow[];
  let after: BookText;
  let name = STRINGS.restoredChapterName(reference, when);
  let toast = STRINGS.restoredChapterToast(reference, when);
  let editedAgain: VerseRef[] = [];
  if (action === 'undo') {
    const previous = history.versions[history.versions.indexOf(version) - 1];
    const plan = undoableChanges(history.versions, version, current);
    editedAgain = plan.editedAgain;
    const before = previous?.chapters ?? [];
    rows = plan.undoable.map((ref) => ({
      ref,
      before: textAt(current, ref),
      after: textAt(before, ref),
    }));
    after = withVerses(
      current,
      plan.undoable.map((ref) => ({ ...ref, text: textAt(before, ref) })),
    );
    title = STRINGS.undoTitle;
    intro = STRINGS.undoIntro(when);
    rightLabel = STRINGS.afterUndoing;
    name = STRINGS.undidVersionName(when);
    toast = STRINGS.undoneToast;
  } else {
    rows = changedRefs(current, version.chapters)
      .filter((ref) => action === 'book' || ref.chapter === chapter)
      .map((ref) => ({
        ref,
        before: textAt(current, ref),
        after: textAt(version.chapters, ref),
      }));
    after =
      action === 'book'
        ? version.chapters
        : current.map((verses, index) =>
            index === chapter - 1 ? version.chapters[index] : verses,
          );
  }
  const isNothingToDo = rows.length === 0;
  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && close()}>
      <DialogContent className="tw:flex tw:max-h-[min(640px,calc(100vh-2rem))] tw:w-[min(44rem,calc(100vw-2rem))] tw:flex-col tw:sm:max-w-none">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{intro}</DialogDescription>
        </DialogHeader>
        <div className="tw:min-h-0 tw:flex-1 tw:space-y-3 tw:overflow-auto">
          {isNothingToDo ? (
            <p className="tw:text-sm">
              {action === 'undo' ? STRINGS.nothingLeftHeading : STRINGS.nothingSince}
            </p>
          ) : (
            <ChapterTables rows={rows} rightLabel={rightLabel} />
          )}
          {editedAgain.length > 0 && (
            <div className="tw:text-sm">
              <p className="tw:font-medium">{STRINGS.changedAgain}</p>
              <ul className="tw:list-disc tw:ps-5 tw:text-muted-foreground">
                {editedAgain.map((ref) => (
                  <li key={bookRef(ref, history.book)}>{bookRef(ref, history.book)}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <InfoLine>{STRINGS.undoInfo}</InfoLine>
        <DialogFooter>
          <Button variant="outline" onClick={close}>
            {STRINGS.cancel}
          </Button>
          <Button
            disabled={isNothingToDo}
            onClick={() => {
              save(name, after);
              showProjectText();
              sonner.success(toast);
            }}
          >
            {action === 'undo' ? STRINGS.undoTitle : title}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Whichever of the bet's dialogs is open. */
export function VersionHistoryDialogs() {
  const { dialog } = useHistoryState();
  if (!dialog) return undefined;
  if (dialog.kind === 'name') return <NameDialog name={dialog.name} />;
  if (dialog.kind === 'restoreChapter')
    return (
      <RestoreScopeDialog versionId={dialog.versionId} action="chapter" chapter={dialog.chapter} />
    );
  if (dialog.kind === 'restoreBook')
    return <RestoreScopeDialog versionId={dialog.versionId} action="book" />;
  if (dialog.kind === 'undoVersion')
    return <RestoreScopeDialog versionId={dialog.versionId} action="undo" />;
  return (
    <RestoreDialog
      versionId={dialog.versionId}
      choice={dialog.choice}
      isBookPicked={dialog.isBookPicked}
      unpickedBooks={dialog.unpickedBooks}
    />
  );
}
