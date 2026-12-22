/**
 * Edit renderings, as in the original Biblical terms sketch: a modal with the term and its
 * definition, the renderings one per line, approving guessed renderings, a description, and
 * Renderings history stacked on top. Closing with unsaved changes asks first, except when opened
 * from an occurrence's Add rendering: then the occurrence's verse is beside the fields, to mark the
 * rendering in with the mouse, and Cancel closes at once.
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
  Input,
  Label,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  Textarea,
  Z_INDEX_NESTED_MODAL,
  Z_INDEX_NESTED_MODAL_BACKDROP,
} from 'platform-bible-react';
import { TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  type BiblicalTerm,
  findRenderings,
  findTerm,
  termScript,
  type RenderingsHistoryRow,
  termsStore,
  useTermsStore,
} from './biblical-terms-data';
import { COMBINED_PROJECT_SHORT_NAME } from '../combined-text.data';
import type { VerseToMark } from './biblical-terms-occurrences';

const PROJECT_NAME = COMBINED_PROJECT_SHORT_NAME;

const STRINGS = {
  title: 'Edit renderings: {project}',
  description: 'Enter or edit renderings for this term.',
  termDefinition: 'Term/Definition',
  renderings: 'Renderings',
  warning: 'Warning',
  warningTooltip:
    'If this is a major change to an important term, use the History button to record why you are making the change.',
  history: 'History…',
  historyDisabled: 'No history yet: change the renderings first',
  approveGuessed: 'Approve guessed renderings',
  approveGuessedHelp:
    'Approves all of this term’s guessed renderings. Guesses can’t be approved one at a time.',
  descriptionLabel: 'Description',
  cancel: 'Cancel',
  saveChanges: 'Save changes',
  nothingChanged: 'Nothing has changed yet',
  markFirst: 'Mark the rendering in the verse first',
  verseLabel: 'Verse {ref}',
  verseHelp: 'Select the words that render the term; they are added to the renderings.',
  fixFirst: 'Fix this first: {error}',
  discardQuestion: 'Discard your changes to these renderings?',
  discardLabel: 'Discard changes',
  keepEditing: 'Keep editing',
  discardChanges: 'Discard changes',
  errorBars: '“||” can’t be used in renderings or descriptions.',
  errorTooManyRight: 'Too many right parentheses.',
  errorUnbalanced: 'Unbalanced parentheses.',
  historyTitle: 'Renderings history',
  historyDescription: 'Changes to the renderings of this term, newest first.',
  dateOfChange: 'Date of change',
  user: 'User',
  term: 'Term',
  whyChanged: 'Why changed?',
  now: '(now)',
  you: 'You',
  whyPlaceholder: 'Why are you making this change?',
  noHistory: 'No changes to the renderings of this term yet.',
  revert: 'Revert',
  revertDisabled: 'Select an earlier version first',
  ok: 'OK',
};

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);

/** The first problem in a renderings or description text, if any. */
function check(text: string): string | undefined {
  if (text.includes('||')) return STRINGS.errorBars;
  let depth = 0;
  const isTooManyRight = Array.from(text).some((character) => {
    if (character === '(') depth += 1;
    if (character === ')') depth -= 1;
    return depth < 0;
  });
  if (isTooManyRight) return STRINGS.errorTooManyRight;
  return depth === 0 ? undefined : STRINGS.errorUnbalanced;
}

const toLines = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

type HistoryDialogProps = {
  term: BiblicalTerm;
  rows: readonly RenderingsHistoryRow[];
  /** The edited renderings when they differ from the saved ones; shows as the "(now)" row. */
  pendingRenderings: string | undefined;
  why: string;
  onOk: (why: string) => void;
  onCancel: () => void;
  onRevert: (row: RenderingsHistoryRow) => void;
};

/** Renderings history, stacked on Edit renderings so the editor keeps its edits. */
function RenderingsHistoryDialog({
  term,
  rows,
  pendingRenderings,
  why,
  onOk,
  onCancel,
  onRevert,
}: HistoryDialogProps) {
  const [draftWhy, setDraftWhy] = useState(why);
  // Index into rows, or -1 for the "(now)" row.
  const [selected, setSelected] = useState(pendingRenderings !== undefined ? -1 : 0);
  const selectedRow = selected >= 0 ? rows[selected] : undefined;
  const rowClass = (isSelected: boolean) =>
    `tw:cursor-default tw:border-b ${isSelected ? 'tw:bg-muted' : 'tw:hover:bg-muted/50'}`;
  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent
        className="tw:max-h-[90vh] tw:max-w-[min(52rem,94vw)] tw:overflow-auto tw:sm:max-w-[min(52rem,94vw)]"
        style={{ zIndex: Z_INDEX_NESTED_MODAL }}
        overlayStyle={{ zIndex: Z_INDEX_NESTED_MODAL_BACKDROP }}
        showCloseButton={false}
        onInteractOutside={(event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{STRINGS.historyTitle}</DialogTitle>
          <DialogDescription>{STRINGS.historyDescription}</DialogDescription>
        </DialogHeader>
        {rows.length === 0 && pendingRenderings === undefined ? (
          <p className="tw:text-sm tw:text-muted-foreground">{STRINGS.noHistory}</p>
        ) : (
          <Table aria-label={STRINGS.historyTitle} aria-labelledby={undefined}>
            <TableHeader>
              <tr className="tw:border-b">
                <TableHead>{STRINGS.dateOfChange}</TableHead>
                <TableHead>{STRINGS.user}</TableHead>
                <TableHead>{STRINGS.term}</TableHead>
                <TableHead>{STRINGS.renderings}</TableHead>
                <TableHead>{STRINGS.whyChanged}</TableHead>
              </tr>
            </TableHeader>
            <TableBody>
              {pendingRenderings !== undefined && (
                // Rows are picked with the mouse, as in the sketch; Revert is the only action.
                // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
                <tr className={rowClass(selected === -1)} onClick={() => setSelected(-1)}>
                  <TableCell>{STRINGS.now}</TableCell>
                  <TableCell>{STRINGS.you}</TableCell>
                  <TableCell {...termScript(term)}>{term.lemma}</TableCell>
                  <TableCell>{pendingRenderings}</TableCell>
                  <TableCell className="tw:min-w-56">
                    <Input
                      className="tw:h-7"
                      aria-label={STRINGS.whyChanged}
                      placeholder={STRINGS.whyPlaceholder}
                      value={draftWhy}
                      onChange={(event) => setDraftWhy(event.target.value)}
                    />
                  </TableCell>
                </tr>
              )}
              {rows.map((row, index) => (
                // Rows are picked with the mouse, as in the sketch; Revert is the only action.
                // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
                <tr
                  key={`${row.date}-${row.user}`}
                  className={rowClass(selected === index)}
                  onClick={() => setSelected(index)}
                >
                  <TableCell className="tw:tabular-nums">{row.date}</TableCell>
                  <TableCell>{row.user}</TableCell>
                  <TableCell {...termScript(term)}>{term.lemma}</TableCell>
                  <TableCell>{row.renderings}</TableCell>
                  <TableCell className="tw:whitespace-normal">{row.why}</TableCell>
                </tr>
              ))}
            </TableBody>
          </Table>
        )}
        <DialogFooter>
          <span
            className="tw:inline-flex tw:sm:me-auto"
            title={selectedRow ? undefined : STRINGS.revertDisabled}
          >
            <Button
              variant="outline"
              disabled={!selectedRow}
              onClick={() => selectedRow && onRevert(selectedRow)}
            >
              {STRINGS.revert}
            </Button>
          </span>
          <Button variant="outline" onClick={onCancel}>
            {STRINGS.cancel}
          </Button>
          <Button onClick={() => onOk(draftWhy)}>{STRINGS.ok}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Selected words inside `container`, without surrounding punctuation; none outside it. */
function selectedWordsIn(container: HTMLElement): string {
  const selection = document.getSelection();
  if (!selection || selection.isCollapsed || !selection.anchorNode || !selection.focusNode)
    return '';
  if (!container.contains(selection.anchorNode) || !container.contains(selection.focusNode))
    return '';
  return selection
    .toString()
    .replace(/[“”"’‘,.;:!?]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The verse an occurrence's Add rendering opened the dialog with: the words selected in it with the
 * mouse become the new rendering, and the renderings being edited are marked in it as they change.
 */
function VerseToMarkPanel({
  verse,
  renderings,
  onMark,
}: {
  verse: VerseToMark;
  renderings: readonly string[];
  onMark: (words: string) => void;
}) {
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const verseRef = useRef<HTMLParagraphElement>(null);
  const onMarkRef = useRef(onMark);
  onMarkRef.current = onMark;
  // Marking is a mouse selection in the verse's text, read when the button is released.
  useEffect(() => {
    const element = verseRef.current;
    if (!element) return undefined;
    const handleMouseUp = () => {
      const words = selectedWordsIn(element);
      if (!words) return;
      onMarkRef.current(words);
      document.getSelection()?.removeAllRanges();
    };
    element.addEventListener('mouseup', handleMouseUp);
    return () => element.removeEventListener('mouseup', handleMouseUp);
  }, []);
  const parts: { start: number; text: string; isMarked: boolean }[] = [];
  let at = 0;
  findRenderings(verse.text, renderings).forEach(({ start, end }) => {
    if (start > at) parts.push({ start: at, text: verse.text.slice(at, start), isMarked: false });
    parts.push({ start, text: verse.text.slice(start, end), isMarked: true });
    at = end;
  });
  if (at < verse.text.length)
    parts.push({ start: at, text: verse.text.slice(at), isMarked: false });
  return (
    <div className="tw:grid tw:content-start tw:gap-1.5">
      <Label id="biblical-terms-verse-to-mark">
        {fill(STRINGS.verseLabel, { ref: verse.reference })}
      </Label>
      <p
        id="biblical-terms-verse-to-mark-help"
        className="tw:m-0 tw:text-xs tw:text-muted-foreground"
      >
        {STRINGS.verseHelp}
      </p>
      <p
        ref={verseRef}
        aria-labelledby="biblical-terms-verse-to-mark"
        aria-describedby="biblical-terms-verse-to-mark-help"
        className="tw:m-0 tw:rounded tw:border tw:p-3 tw:font-serif tw:text-base tw:leading-7 tw:select-text"
      >
        {parts.map((part) =>
          part.isMarked ? (
            <mark key={part.start} className="tw:rounded-sm tw:bg-primary/30 tw:text-inherit">
              {part.text}
            </mark>
          ) : (
            <span key={part.start}>{part.text}</span>
          ),
        )}
      </p>
    </div>
  );
}

/** The dialog's body for one term, mounted fresh each time the dialog opens. */
function EditRenderingsContent({
  term,
  addedRendering,
  verseToMark,
  onClose,
}: {
  term: BiblicalTerm;
  addedRendering?: string;
  verseToMark?: VerseToMark;
  onClose: () => void;
}) {
  const snap = useTermsStore();
  const saved = snap.renderings[term.id] ?? [];
  const savedDescription = snap.descriptions[term.id] ?? '';
  const isGuessed = snap.guessedTermIds.includes(term.id);
  const termHistory = snap.history.filter((row) => row.termId === term.id);

  const [renderingsText, setRenderingsText] = useState(
    (addedRendering ? [...saved, addedRendering] : saved).join('\n'),
  );
  const [description, setDescription] = useState(savedDescription);
  const [isApproved, setIsApproved] = useState(false);
  const [why, setWhy] = useState('');
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  // The words last marked in the verse to mark: marking again replaces their line.
  const [marked, setMarked] = useState('');
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const renderingsRef = useRef<HTMLTextAreaElement>(null);

  const lines = toLines(renderingsText);
  const isRenderingsChanged = lines.join('\n') !== saved.join('\n');
  const isChanged = isRenderingsChanged || description !== savedDescription || isApproved;
  const error = check(renderingsText) ?? check(description);
  const canOpenHistory = isChanged || termHistory.length > 0;
  // Save waits for a change from what is saved; an added rendering not yet saved is one.
  let saveDisabledReason: string | undefined;
  if (error) saveDisabledReason = fill(STRINGS.fixFirst, { error });
  else if (!isChanged)
    saveDisabledReason = verseToMark ? STRINGS.markFirst : STRINGS.nothingChanged;

  // Opened from an occurrence's Add rendering, Cancel and Esc close at once, without asking.
  const requestClose = () => {
    if (isChanged && !verseToMark) setIsConfirmingDiscard(true);
    else onClose();
  };
  const mark = (words: string) => {
    setRenderingsText((text) => {
      const current = text.split('\n');
      const index = marked ? current.lastIndexOf(marked) : -1;
      if (index >= 0) current[index] = words;
      else current.push(words);
      return current.filter((line) => line.trim().length > 0).join('\n');
    });
    setMarked(words);
  };
  const save = () => {
    if (error) return;
    termsStore.saveRenderings(term.id, { renderings: lines, description, isApproved, why });
    onClose();
  };

  return (
    <DialogContent
      className={`tw:max-h-[90vh] tw:overflow-auto ${verseToMark ? 'tw:max-w-[min(56rem,94vw)] tw:sm:max-w-[min(56rem,94vw)]' : 'tw:max-w-[min(34rem,94vw)] tw:sm:max-w-[min(34rem,94vw)]'}`}
      showCloseButton={false}
      onInteractOutside={(event) => event.preventDefault()}
      // Opened with a rendering added: the caret goes to Renderings with that rendering selected, to
      // adjust it right away.
      // From an occurrence's Add rendering, the verse to mark is what to use first: nothing is
      // focused, so a first Tab reaches the fields.
      onOpenAutoFocus={(event) => {
        if (verseToMark) {
          event.preventDefault();
          return;
        }
        const field = renderingsRef.current;
        if (!addedRendering || !field) return;
        event.preventDefault();
        const end = field.value.length;
        field.focus();
        field.setSelectionRange(end - addedRendering.length, end);
      }}
      onEscapeKeyDown={(event) => {
        event.preventDefault();
        requestClose();
      }}
    >
      <DialogHeader>
        <DialogTitle>{fill(STRINGS.title, { project: PROJECT_NAME })}</DialogTitle>
        <DialogDescription>{STRINGS.description}</DialogDescription>
      </DialogHeader>
      {/* With a verse to mark, the verse is on the left and the fields on the right. */}
      <div className={verseToMark ? 'tw:grid tw:gap-4 tw:sm:grid-cols-2' : 'tw:contents'}>
        {verseToMark && <VerseToMarkPanel verse={verseToMark} renderings={lines} onMark={mark} />}
        <div className={verseToMark ? 'tw:grid tw:content-start tw:gap-4' : 'tw:contents'}>
          <div className="tw:grid tw:gap-1.5">
            <Label>{STRINGS.termDefinition}</Label>
            <div className="tw:rounded tw:border tw:bg-muted/40 tw:p-2 tw:text-sm">
              <b lang={termScript(term).lang} dir={termScript(term).dir}>
                {term.lemma}
              </b>{' '}
              ({term.transliteration}) — {term.gloss}. {term.definition}
            </div>
          </div>
          <div className="tw:grid tw:gap-1.5">
            <div className="tw:flex tw:items-center tw:gap-2">
              <Label htmlFor="biblical-terms-edit-renderings">{STRINGS.renderings}</Label>
              <span className="tw:flex-1" />
              {canOpenHistory && (
                <span title={STRINGS.warningTooltip} className="tw:inline-flex">
                  <TriangleAlert
                    className="tw:size-4 tw:text-amber-600"
                    aria-label={STRINGS.warning}
                  />
                </span>
              )}
              <span
                className="tw:inline-flex"
                title={canOpenHistory ? undefined : STRINGS.historyDisabled}
              >
                <Button
                  variant="outline"
                  size="sm"
                  className="tw:h-7"
                  disabled={!canOpenHistory}
                  onClick={() => setIsHistoryOpen(true)}
                >
                  {STRINGS.history}
                </Button>
              </span>
            </div>
            <Textarea
              ref={renderingsRef}
              id="biblical-terms-edit-renderings"
              className="tw:min-h-24 tw:font-serif"
              value={renderingsText}
              onChange={(event) => setRenderingsText(event.target.value)}
            />
          </div>
          {isGuessed && (
            <div className="tw:grid tw:gap-1">
              <div className="tw:flex tw:items-center tw:gap-2">
                <Checkbox
                  id="biblical-terms-approve-guessed"
                  checked={isApproved}
                  onCheckedChange={(checked) => setIsApproved(checked === true)}
                />
                <Label htmlFor="biblical-terms-approve-guessed">{STRINGS.approveGuessed}</Label>
              </div>
              <p className="tw:ms-6 tw:mb-0 tw:text-xs tw:text-muted-foreground">
                {STRINGS.approveGuessedHelp}
              </p>
            </div>
          )}
          <div className="tw:grid tw:gap-1.5">
            <Label htmlFor="biblical-terms-edit-description">{STRINGS.descriptionLabel}</Label>
            <Textarea
              id="biblical-terms-edit-description"
              className="tw:min-h-16"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="tw:mb-0 tw:text-sm tw:text-destructive">
              {error}
            </p>
          )}
        </div>
      </div>
      {isConfirmingDiscard ? (
        <DialogFooter
          role="alertdialog"
          aria-label={STRINGS.discardLabel}
          className="tw:items-center"
        >
          <span className="tw:text-sm tw:sm:me-auto">{STRINGS.discardQuestion}</span>
          <Button variant="outline" onClick={() => setIsConfirmingDiscard(false)}>
            {STRINGS.keepEditing}
          </Button>
          <Button variant="destructive" onClick={onClose}>
            {STRINGS.discardChanges}
          </Button>
        </DialogFooter>
      ) : (
        <DialogFooter>
          <Button variant="outline" onClick={requestClose}>
            {STRINGS.cancel}
          </Button>
          <span className="tw:inline-flex" title={saveDisabledReason}>
            <Button disabled={!!saveDisabledReason} onClick={save}>
              {STRINGS.saveChanges}
            </Button>
          </span>
        </DialogFooter>
      )}
      {isHistoryOpen && (
        <RenderingsHistoryDialog
          term={term}
          rows={termHistory}
          pendingRenderings={isRenderingsChanged ? lines.join('; ') : undefined}
          why={why}
          onOk={(nextWhy) => {
            setWhy(nextWhy);
            setIsHistoryOpen(false);
          }}
          onCancel={() => setIsHistoryOpen(false)}
          onRevert={(row) => {
            termsStore.revertRenderings(row);
            setIsHistoryOpen(false);
            onClose();
          }}
        />
      )}
    </DialogContent>
  );
}

/**
 * Edit renderings for `termId`; closed when it is undefined. `addedRendering` starts the dialog
 * with that rendering added to the list, unsaved.
 */
export function EditRenderingsDialog({
  termId,
  addedRendering,
  verseToMark,
  onClose,
}: {
  termId: string | undefined;
  addedRendering?: string;
  /** Opened from an occurrence's Add rendering: the verse to mark the rendering in. */
  verseToMark?: VerseToMark;
  onClose: () => void;
}) {
  const term = termId ? findTerm(termId) : undefined;
  return (
    <Dialog open={!!term} onOpenChange={(open) => !open && onClose()}>
      {term && (
        <EditRenderingsContent
          key={term.id}
          term={term}
          addedRendering={addedRendering}
          verseToMark={verseToMark}
          onClose={onClose}
        />
      )}
    </Dialog>
  );
}
