/**
 * The Version history bet's dialogs: Restore (restore the project to a version, or undo only one
 * version's change, chosen in a sidebar) and Name this version.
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
import { COMBINED_BOOK_NAME } from '../combined-text.data';
import { useCombinedEditor } from '../combined-editor.context';
import {
  type BookText,
  bookRef,
  changedRefs,
  changesOf,
  isSameRef,
  formatWhen,
  formatWhenShort,
  ME,
  PERSON_COLORS,
  PROJECT_SHORT_NAME,
  type Segment,
  sideBySideDiff,
  stampNow,
  textAt,
  type VerseRef,
  type Version,
  withVerses,
} from './version-history-data';
import {
  findVersion,
  isLatestVersion,
  SegmentsText,
  StepVersionButton,
  useCurrentBook,
  useSelectVersion,
  VersionSummary,
} from './version-history-editor';
import {
  type HistoryState,
  neighborVersion,
  type RestoreChoice,
  setHistoryState,
  useHistoryState,
} from './version-history-store';

const PROJECT = PROJECT_SHORT_NAME;

const STRINGS = {
  restoreTitle: 'Restore',
  restoreDescription: 'Restore the project to this version, or undo only this change.',
  choicesLabel: 'Restore or undo',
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
  youWillLose: (count: number, who: string) =>
    `You'll lose ${count} later change${count === 1 ? '' : 's'} by ${who}`,
  changesYouWillLose: `Changes you'll lose in ${COMBINED_BOOK_NAME}`,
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
  nameTitle: 'Name this version',
  nameIntro: 'Save the current text as a new version',
  nameSince: (when: string, changed: boolean) =>
    `Since the last version (${when}): ${changed ? `${COMBINED_BOOK_NAME} changed.` : 'no changes.'}`,
  nameAfter: 'After saving, the new version is at the top of the list with this name.',
  nameLabel: 'Name',
  nameHelp:
    'Enter a name below and click Name version. All changes to the current project will be saved, and the current state of the project will be recorded as a version with this name. You can later restore books from this version.',
  nameVersion: 'Name version',
  namedToast: 'Version named',
};

type Choice = { key: RestoreChoice; label: string; icon: ReactNode; whyNot: string };

/** The restore and undo choices for a version; a choice that can't be used says why. */
function choicesFor(history: HistoryState, version: Version, current: BookText): Choice[] {
  const choices: Choice[] = [];
  if (!isLatestVersion(history, version))
    choices.push({
      key: 'restore',
      label: STRINGS.restoreToThisVersion,
      icon: <RotateCcw className="tw:mt-0.5 tw:size-4" />,
      whyNot:
        changedRefs(version.chapters, current).length === 0
          ? STRINGS.nothingSince.replace('this version', formatWhen(version.time))
          : '',
    });
  if (history.versions.indexOf(version) > 0)
    choices.push({
      key: 'undo',
      label: STRINGS.undoOnlyThisChange,
      icon: <Undo2 className="tw:mt-0.5 tw:size-4" />,
      whyNot: changesOf(history.versions, version).length === 0 ? STRINGS.nothingChanged : '',
    });
  return choices;
}

function laterVersions(history: HistoryState, version: Version) {
  return history.versions.slice(history.versions.indexOf(version) + 1);
}

/** The newest later version that changed a verse, as "Samuel · 2 Dec, 15:45". */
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

type DiffRow = { ref: VerseRef; before: string; after: string; who?: string };

/** Verses side by side: now on the left, after the action on the right. */
function SideBySide({ rows, rightLabel }: { rows: readonly DiffRow[]; rightLabel: string }) {
  const grid = 'tw:grid tw:grid-cols-[3.5rem_minmax(0,1fr)_minmax(0,1fr)] tw:gap-x-3';
  const cell = (segments: Segment[]) =>
    segments.length ? (
      <SegmentsText segments={segments} />
    ) : (
      <span className="tw:text-muted-foreground">{STRINGS.noVerse}</span>
    );
  return (
    <div className="tw:text-sm" role="table" aria-label={STRINGS.versesSideBySide}>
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
          return (
            <div key={bookRef(row.ref)} className="tw:contents" role="row">
              <span className="tw:text-xs tw:text-muted-foreground" role="rowheader">
                {bookRef(row.ref)}
              </span>
              <div role="cell">
                <p>{cell(diff.before)}</p>
                {row.who && <p className="tw:text-xs tw:text-muted-foreground">{row.who}</p>}
              </div>
              <p role="cell">{cell(diff.after)}</p>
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
}: {
  versionId: string;
  choice: RestoreChoice | undefined;
  isBookPicked: boolean;
}) {
  const history = useHistoryState();
  const { setVerseText, showProjectText, location } = useCombinedEditor();
  const current = useCurrentBook();
  const selectVersion = useSelectVersion();
  const version = findVersion(history, versionId);
  if (!version) return undefined;
  const choices = choicesFor(history, version, current);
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
  /** Writes the new text of Genesis to the project and saves it as a version. */
  const finish = (name: string, chapters: BookText, message: string) => {
    changedRefs(current, chapters)
      .filter((ref) => ref.chapter === 1)
      .forEach((ref) => setVerseText(ref.verse, textAt(chapters, ref)));
    setHistoryState((state) => ({
      versions: [
        ...state.versions,
        { id: `v${state.versions.length + 1}`, time: stampNow(), user: ME, name, chapters },
      ],
      laterChapters: chapters.slice(1),
      dialog: undefined,
    }));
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
                    },
                  }))
                }
              />
              <div className="tw:flex tw:min-w-0 tw:flex-col">
                <Label htmlFor="combined-version-history-pick-book" className="tw:font-normal">
                  <span>
                    <span className="tw:font-medium">{COMBINED_BOOK_NAME}</span>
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
                      <p className="tw:text-sm tw:font-semibold">{STRINGS.changesYouWillLose}</p>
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
                                .map((ref) => `${COMBINED_BOOK_NAME} ${ref.chapter}:${ref.verse}`)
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
          </fieldset>
          {isBookPicked && (
            <div>
              <p className="tw:mb-1 tw:text-sm tw:font-medium">{COMBINED_BOOK_NAME}</p>
              <SideBySide rows={rows} rightLabel={STRINGS.afterRestoring} />
            </div>
          )}
          <InfoLine>{STRINGS.restoreInfo}</InfoLine>
        </>
      ),
      footer: (
        <>
          {cancelButton}
          <Button
            disabled={!isBookPicked}
            onClick={() => {
              finish(
                STRINGS.restoredVersionName(when),
                version.chapters,
                STRINGS.restoredToast(when),
              );
            }}
          >
            {STRINGS.restoreHeading}
          </Button>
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
          <li key={bookRef(ref)}>
            {bookRef(ref)}
            {changedAgainBy(ref)}
          </li>
        ))}
      </ul>
    );
    const after = withVerses(
      current,
      undoable.map((ref) => ({ ...ref, text: textAt(previous.chapters, ref) })),
    );
    content = {
      heading: STRINGS.undoHeading,
      body:
        undoable.length === 0 ? (
          <div className="tw:space-y-3 tw:text-sm">
            <p className="tw:font-medium">{STRINGS.nothingLeftHeading}</p>
            <p>{STRINGS.nothingLeftBody}</p>
            {againList}
          </div>
        ) : (
          <>
            <div>
              <p className="tw:mb-1 tw:text-sm tw:font-medium">{COMBINED_BOOK_NAME}</p>
              <SideBySide
                rows={undoable.map((ref) => ({
                  ref,
                  before: textAt(current, ref),
                  after: textAt(previous.chapters, ref),
                }))}
                rightLabel={STRINGS.afterUndoing}
              />
            </div>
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
          <Button
            disabled={undoable.length === 0}
            title={undoable.length === 0 ? STRINGS.nothingLeftReason : undefined}
            onClick={() => {
              finish(
                STRINGS.undidVersionName(formatWhen(version.time)),
                after,
                STRINGS.undoneToast,
              );
            }}
          >
            {STRINGS.undoOnlyThisChange}
          </Button>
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
        <div className="tw:flex tw:shrink-0 tw:items-center tw:gap-2 tw:border-s-[3px] tw:border-b tw:border-s-primary tw:bg-primary/10 tw:px-2 tw:py-1.5">
          <StepVersionButton versionId={versionId} direction={1} onStep={stepTo} />
          <VersionSummary version={version} />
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
                  onClick={() =>
                    !option.whyNot &&
                    setHistoryState(() => ({
                      dialog: { kind: 'restore', versionId, choice: option.key, isBookPicked },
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
              changedRefs(latest.chapters, current).length > 0,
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
              const id = `v${history.versions.length + 1}`;
              setHistoryState((state) => ({
                versions: [
                  ...state.versions,
                  {
                    id,
                    time: stampNow(),
                    user: ME,
                    name: name.trim() || undefined,
                    chapters: current,
                  },
                ],
                dialog: undefined,
              }));
              selectVersion(id);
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

/** Whichever of the bet's dialogs is open. */
export function VersionHistoryDialogs() {
  const { dialog } = useHistoryState();
  if (!dialog) return undefined;
  if (dialog.kind === 'name') return <NameDialog name={dialog.name} />;
  return (
    <RestoreDialog
      versionId={dialog.versionId}
      choice={dialog.choice}
      isBookPicked={dialog.isBookPicked}
    />
  );
}
