/**
 * A Biblical term's occurrences, listed in a panel beside the project text while the project text
 * highlights them: each rendering found in the chapter on its own row, and each verse with no
 * rendering (missing, or denied), with its status, its reference and the words around that
 * occurrence, marked. Words selected in a verse can be added as a rendering; a missing verse has
 * Add rendering, to mark its rendering in Edit renderings, and Deny, for a verse not needing the
 * term. Right-clicking a verse inserts a note on it, or shows its comments, in Comments.
 */
import {
  Badge,
  Button,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  sonner,
  ToggleGroup,
  ToggleGroupItem,
} from 'platform-bible-react';
import { Ban, Check, CircleCheck, CircleX, Plus } from 'lucide-react';
import {
  Fragment,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { BarStepButton } from '../combined-project-text.component';
import { useCombinedEditor } from '../combined-editor.context';
import { OccurrenceSnippet } from '../combined-occurrence-snippet.component';
import { requestComments, threadsOnVerse, useCommentSummaries } from '../combined-comments.store';
import { COMBINED_BOOK, COMBINED_CHAPTER } from '../combined-text.data';
import { useDraftedVersesOf } from '../combined-draft-verses';
import {
  CollapsibleGroupHeading,
  OccurrencesOverList,
  useCollapsibleGroups,
} from '../combined-occurrences-over-list.component';
import {
  BIBLICAL_TERMS_OWNER,
  type BiblicalTerm,
  findRenderings,
  findTerm,
  isGenesisTerm,
  openVerseComments,
  termChapter,
  termCounterparts,
  sumOfTermCounts,
  termOccurrences,
  termScript,
  termsStore,
  type TermsSnapshot,
  useTermsStore,
} from './biblical-terms-data';
import { chapterName } from './exegetical-chapters';
import { CARD_SELECTION_CLASS_NAME, TOGGLE_SELECTION_CLASS_NAME } from '../combined-selection';

const STRINGS = {
  occurrences: 'Occurrences',
  addRendering: 'Add rendering',
  addRenderingTooltip: 'Add “{text}” as a rendering',
  selectWordsFirst: 'Select words within one verse, in the project text or an occurrence, first',
  alreadyRendering: '“{text}” is already a rendering of {gloss}.',
  found: 'Rendering found',
  foundCantDeny: 'Rendering found: only a verse with a missing rendering can be denied',
  missing: 'Deny that this verse needs the term',
  addVerseRendering: 'Add rendering: mark the words that render the term in {ref}',
  denied: 'Denied: this verse doesn’t need the term. Click to show it as missing again',
  deniedTag: 'Denied',
  markedDenied: '{ref} marked as not needing “{gloss}”.',
  noLongerDenied: '{ref} no longer denied.',
  goToVerse: 'Show {ref} in the text',
  help: 'Select words in a verse to add a rendering.',
  filter: 'Occurrences to show',
  filterAll: 'All',
  filterMissing: 'Missing',
  noMissing: 'No missing renderings',
  summary: '{category} · {ok}/{all} found',
  summaryTooltip: '{ok} of {all} occurrences have a rendering or were denied',
  previousOccurrence: 'Previous occurrence',
  nextOccurrence: 'Next occurrence',
  position: '{index} of {count}',
  notInChapter: '{gloss} does not occur in {ref} in the sample data.',
  deny: 'Deny',
  undoDenial: 'Undo denial',
  approveGuessed: 'Approve guessed renderings',
  approveGuessedTooltip:
    'Approves all of this term’s guessed renderings. Guesses can’t be approved one at a time.',
  guessesApproved: 'Guessed renderings of {gloss} approved.',
  insertNote: 'Insert note…',
  showComments: 'Show comments ({count})',
  noteDraft: '{gloss} ({lemma}): ',
  drilledRegion: 'Occurrences of {gloss}',
  renderingsLine: 'Renderings: {renderings}',
  guessedSuffix: ' (guessed)',
  noRenderings: 'No renderings yet',
  backToTerms: 'Back to term list',
  deniedStatus: 'Denied: this verse doesn’t need the term',
  missingStatus: 'Rendering missing',
};

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));

/**
 * Add rendering: the words selected in a verse of the occurrences, unless they already are a
 * rendering of the term. Returns the words to add, and clears the selection's pending rendering.
 */
export function takePendingRendering(snap: TermsSnapshot, termId: string): string | undefined {
  const term = findTerm(termId);
  const text = snap.pendingRendering;
  if (!term || !text) return undefined;
  const existing = snap.renderings[termId] ?? [];
  if (existing.some((rendering) => rendering.toLowerCase() === text.toLowerCase())) {
    sonner(fill(STRINGS.alreadyRendering, { text, gloss: term.gloss }));
    return undefined;
  }
  termsStore.setPendingRendering('');
  return text;
}

/** The term, as the editor's bar names it: its lemma and gloss. */
export function TermTitle({ termId }: { termId: string }) {
  const term = findTerm(termId);
  if (!term) return undefined;
  return (
    // Narrow, the gloss wraps below the term.
    <span className="tw:flex tw:flex-wrap tw:items-baseline tw:gap-x-2">
      <span lang={termScript(term).lang} dir={termScript(term).dir} className="tw:font-semibold">
        {term.lemma}
      </span>
      <span className="tw:font-normal tw:text-muted-foreground">{term.gloss}</span>
    </span>
  );
}

/**
 * Add rendering: takes the words selected in a verse of the occurrences and hands them to
 * `onAddRendering`, which opens Edit renderings with them added. Disabled, with the reason, until
 * words are selected. `labelClassName` lets the editor's bar hide the label while it is narrow.
 */
export function AddRenderingButton({
  termId,
  onAddRendering,
  variant,
  labelClassName,
}: {
  termId: string;
  onAddRendering: (text: string) => void;
  variant?: 'default' | 'outline';
  labelClassName?: string;
}) {
  const snap = useTermsStore();
  const text = snap.pendingRendering;
  const add = () => {
    const added = takePendingRendering(snap, termId);
    if (added) onAddRendering(added);
  };
  return (
    // The span carries the tooltip while the button is disabled.
    <span
      className="tw:inline-flex tw:shrink-0"
      title={text ? fill(STRINGS.addRenderingTooltip, { text }) : STRINGS.selectWordsFirst}
    >
      <Button
        variant={variant}
        size="sm"
        className="tw:h-7"
        aria-label={STRINGS.addRendering}
        disabled={!text}
        // Keep the verse selection: a mouse-down on the button would otherwise clear it first.
        onMouseDown={(event) => event.preventDefault()}
        onClick={add}
      >
        <Plus />
        <span className={labelClassName}>{STRINGS.addRendering}</span>
      </Button>
    </span>
  );
}

/**
 * Approve guessed renderings (while the term has guesses) over the occurrences, and in the
 * full-screen dialog's header Add rendering too: the editor's bar, which has it otherwise, is
 * behind the dialog there.
 */
export function OccurrencesActions({
  termId,
  onAddRendering,
}: {
  termId: string;
  /** Shows Add rendering, which hands the words it takes to this. */
  onAddRendering?: (text: string) => void;
}) {
  const snap = useTermsStore();
  const term = findTerm(termId);
  const isGuessed = snap.guessedTermIds.includes(termId);
  return (
    <>
      {isGuessed && term && (
        <Button
          variant="outline"
          size="sm"
          className="tw:h-7"
          title={STRINGS.approveGuessedTooltip}
          onClick={() => {
            termsStore.approveGuesses(termId);
            sonner(fill(STRINGS.guessesApproved, { gloss: term.gloss }));
          }}
        >
          <Check />
          {STRINGS.approveGuessed}
        </Button>
      )}
      {onAddRendering && <AddRenderingButton termId={termId} onAddRendering={onAddRendering} />}
    </>
  );
}

/**
 * The occurrences a list shows: all of them, or only the verses with no rendering (missing or
 * denied).
 */
export type OccurrenceFilter = 'all' | 'missing';

/**
 * The term's occurrences that `filter` keeps. Missing keeps denied verses too, so a denial can be
 * undone there.
 */
export function filteredOccurrences(
  snap: TermsSnapshot,
  term: BiblicalTerm,
  verses: readonly string[],
  filter: OccurrenceFilter,
) {
  const occurrences = termOccurrences(snap, term, verses);
  return filter === 'missing'
    ? occurrences.filter((occurrence) => occurrence.status !== 'found')
    : occurrences;
}

/** All or Missing, beside the occurrences' heading. */
export function OccurrenceFilterToggle({
  value,
  onChange,
}: {
  value: OccurrenceFilter;
  onChange: (value: OccurrenceFilter) => void;
}) {
  return (
    <ToggleGroup
      type="single"
      size="sm"
      variant="outline"
      aria-label={STRINGS.filter}
      value={value}
      onValueChange={(next) => {
        if (next === 'all' || next === 'missing') onChange(next);
      }}
    >
      <ToggleGroupItem
        value="all"
        className={`tw:h-7 tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted ${TOGGLE_SELECTION_CLASS_NAME}`}
      >
        {STRINGS.filterAll}
      </ToggleGroupItem>
      <ToggleGroupItem
        value="missing"
        className={`tw:h-7 tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted ${TOGGLE_SELECTION_CLASS_NAME}`}
      >
        {STRINGS.filterMissing}
      </ToggleGroupItem>
    </ToggleGroup>
  );
}

/**
 * Words selected inside one verse's text, of an occurrence or of the project text, without
 * surrounding punctuation. A selection across verses gives none: a rendering is words of one
 * verse.
 */
function selectedVerseWords(): string {
  const selection = document.getSelection();
  if (!selection || selection.isCollapsed || !selection.anchorNode || !selection.focusNode)
    return '';
  const elementOf = (node: Node) => (node instanceof Element ? node : node.parentElement);
  const verseText = elementOf(selection.anchorNode)?.closest(
    '[data-occurrence-text], [data-project-text] [data-verse]',
  );
  if (!verseText || !verseText.contains(selection.focusNode)) return '';
  return selection
    .toString()
    .replace(/[“”"’‘,.;:!?]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** A verse with a missing rendering, for Edit renderings to mark its rendering in. */
export type VerseToMark = { reference: string; text: string };

/** The occurrences list for one term. Mount it with `key={termId}` so each term starts fresh. */
export function BiblicalTermOccurrences({
  termId,
  onAddVerseRendering,
  canDrillIn = true,
  filter = 'all',
  isAllBooks = false,
  isWholeVerse = false,
  isReferenceBeside = false,
  stepsContainer,
  summaryContainer,
  bookOnly,
  verseOnly,
  isStatusLeading = false,
  isWordOnly = false,
  isUnfoundActionOnly = false,
}: {
  termId: string;
  /**
   * Add rendering on a verse with a missing rendering: opens Edit renderings for the occurrence's
   * term (the same lemma's in its own chapter, with All books) with the verse to mark it in.
   */
  onAddVerseRendering: (termId: string, verse: VerseToMark) => void;
  /** Whether a found occurrence shows its found words alone, without its verse around them. */
  isWordOnly?: boolean;
  /**
   * Whether a missing or denied occurrence shows its status, its reference and its actions (Add
   * rendering and Deny, or Undo denial), without its verse: as in the narrow drawer.
   */
  isUnfoundActionOnly?: boolean;
  /** With `isAllBooks`, only this book's occurrences. */
  bookOnly?: string;
  /** Only this verse's occurrences, in the term's chapter. */
  verseOnly?: number;
  /**
   * Whether each occurrence's status (found, missing or denied) leads its row as a plain icon,
   * before its reference, with its actions (Add rendering and Deny, or Undo denial) floated at the
   * end of its verse, so the verse flows around it.
   */
  isStatusLeading?: boolean;
  /** Where to show the term's category and found count; without it they don't show. */
  summaryContainer?: HTMLElement;
  /**
   * Where to show the occurrences' position with Previous and Next occurrence, as the editor's bar
   * shows them for the highlight: the full view's occurrences row.
   */
  stepsContainer?: HTMLElement;
  /** Whether each occurrence's reference is in a column of its own, left of its verse. */
  isReferenceBeside?: boolean;
  /**
   * Whether each occurrence shows its whole verse, as while the list is expanded over the project
   * text; otherwise a few words before and after it.
   */
  isWholeVerse?: boolean;
  /**
   * Whether to list the term's lemma in every book with sample data, in canonical order under each
   * book's chapter, as the highlight's matches are with All books.
   */
  isAllBooks?: boolean;
  /** Which occurrences to list; the highlight's matches follow the same filter. */
  filter?: OccurrenceFilter;
  /**
   * Whether selecting an occurrence (a click, or the arrow keys) shows it in the project text's
   * highlight. The full-screen dialog turns it off: the project text is behind the dialog there.
   */
  canDrillIn?: boolean;
}) {
  const { highlight, showProjectText, selectHighlightMatch } = useCombinedEditor();
  const snap = useTermsStore();
  const term = findTerm(termId);
  // The term's chapter; every chapter's draft.
  const chapter = term ? termChapter(term) : { book: '', chapter: 0 };
  const draftOf = useDraftedVersesOf();
  const [localIndex, setLocalIndex] = useState(0);
  const commentSummaries = useCommentSummaries();
  // The words selected in the verse that was right-clicked, for its new note.
  const [noteAnchor, setNoteAnchor] = useState('');
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const listRef = useRef<HTMLDivElement>(null);

  // Add rendering follows the words selected in a verse, here or in the project text.
  useEffect(() => {
    const update = () => termsStore.setPendingRendering(selectedVerseWords());
    document.addEventListener('selectionchange', update);
    return () => {
      document.removeEventListener('selectionchange', update);
      termsStore.setPendingRendering('');
    };
  }, []);

  // The selected occurrence stays in view as it changes, from the list or the bar's steps.
  const selectedMatch = highlight?.selectedMatch;
  useEffect(() => {
    listRef.current
      ?.querySelector('[role="option"][aria-selected="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [selectedMatch, localIndex]);
  // The chapters whose occurrences are collapsed under their heading; reaching an occurrence in a
  // collapsed chapter (a step, or the arrow keys) expands it.
  const groups = useCollapsibleGroups(`${selectedMatch}:${localIndex}`);

  if (!term) return undefined;
  // In the tab, the selected occurrence is the one emphasised in the project text's highlight.
  const isHighlighted = highlight?.owner === BIBLICAL_TERMS_OWNER && highlight.cardId === term.id;
  // In the tab, the occurrences are those in the chapter the highlight shows: none when the editor
  // has moved to a chapter without the term.
  const shownChapter =
    canDrillIn && isHighlighted
      ? { book: highlight.book ?? COMBINED_BOOK, chapter: highlight.chapter ?? COMBINED_CHAPTER }
      : chapter;
  const isInShownChapter =
    isAllBooks || (shownChapter.book === chapter.book && shownChapter.chapter === chapter.chapter);
  // The listed occurrences, each with its term (the same lemma's, in its chapter) and draft.
  const listedTerms = isAllBooks
    ? termCounterparts(term).filter((each) => !bookOnly || termChapter(each).book === bookOnly)
    : [term];
  const occurrences = isInShownChapter
    ? listedTerms.flatMap((each) => {
        const { book, chapter: number } = termChapter(each);
        const verses = draftOf(book, number);
        return filteredOccurrences(snap, each, verses, filter)
          .filter((occurrence) => verseOnly === undefined || occurrence.verse === verseOnly)
          .map((occurrence) => ({
            ...occurrence,
            term: each,
            book,
            chapter: number,
            verses,
          }));
      })
    : [];
  // The term's category and found count, counted as the terms list counts it.
  const counts = sumOfTermCounts(snap, listedTerms, draftOf);
  let currentIndex = localIndex;
  if (canDrillIn) currentIndex = isHighlighted ? (highlight.selectedMatch ?? -1) : -1;
  const groupOf = (occurrence: { book: string; chapter: number }) =>
    `${occurrence.book} ${occurrence.chapter}`;
  const currentOccurrence = occurrences[currentIndex];
  // The selected occurrence's chapter shows at once; the effect above keeps it expanded.
  groups.setSelectedGroup(isAllBooks && currentOccurrence ? groupOf(currentOccurrence) : undefined);

  const select = (index: number, shouldScroll: boolean) => {
    if (canDrillIn) selectHighlightMatch(index);
    else setLocalIndex(index);
    if (shouldScroll)
      listRef.current
        ?.querySelector(`[data-occurrence-index="${index}"]`)
        ?.scrollIntoView({ block: 'nearest' });
  };

  const summary = (
    <p
      title={fill(STRINGS.summaryTooltip, counts)}
      className="tw:m-0 tw:truncate tw:text-xs tw:text-muted-foreground tw:tabular-nums"
    >
      {fill(STRINGS.summary, { category: term.category, ...counts })}
    </p>
  );
  // As the editor bar's steps: from none, Next takes the first and Previous the last; both wrap.
  const stepOccurrence = (by: 1 | -1) => {
    const count = occurrences.length;
    if (count === 0) return;
    let next = by > 0 ? 0 : count - 1;
    if (currentIndex >= 0) next = (currentIndex + by + count) % count;
    select(next, true);
  };
  const steps =
    stepsContainer &&
    occurrences.length > 0 &&
    createPortal(
      <>
        <span className="tw:shrink-0 tw:text-xs tw:text-muted-foreground tw:tabular-nums">
          {currentIndex >= 0
            ? fill(STRINGS.position, { index: currentIndex + 1, count: occurrences.length })
            : occurrences.length}
        </span>
        <BarStepButton
          direction="previous"
          label={STRINGS.previousOccurrence}
          onClick={() => stepOccurrence(-1)}
          labelClassName="tw:hidden"
        />
        <BarStepButton
          direction="next"
          label={STRINGS.nextOccurrence}
          onClick={() => stepOccurrence(1)}
          labelClassName="tw:hidden"
        />
      </>,
      stepsContainer,
    );

  const toggleDenied = (each: BiblicalTerm, verse: number, ref: string) => {
    const wasDenied = snap.denied.includes(`${each.id}:${verse}`);
    termsStore.toggleDenied(each.id, verse);
    sonner(
      wasDenied
        ? fill(STRINGS.noLongerDenied, { ref })
        : fill(STRINGS.markedDenied, { ref, gloss: each.gloss }),
    );
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      showProjectText();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const next = Math.max(
      0,
      Math.min(occurrences.length - 1, currentIndex + (event.key === 'ArrowDown' ? 1 : -1)),
    );
    select(next, true);
  };

  return (
    <div className="tw:flex tw:h-full tw:flex-col tw:font-sans">
      {steps}
      <div
        ref={listRef}
        role="listbox"
        tabIndex={0}
        aria-label={STRINGS.occurrences}
        aria-activedescendant={
          currentIndex >= 0 ? `biblical-terms-occurrence-${currentIndex}` : undefined
        }
        onKeyDown={handleKeyDown}
        className="tw:group/occurrences tw:min-h-0 tw:flex-1 tw:overflow-auto tw:outline-none"
      >
        <div
          className={`tw:mx-auto tw:max-w-[48rem] tw:px-3 ${isReferenceBeside ? 'tw:py-1' : 'tw:space-y-1 tw:py-3'}`}
        >
          {/* Only the full view shows the summary, in its header; the tab's bar shows the term. */}
          {summaryContainer && createPortal(summary, summaryContainer)}
          {!isInShownChapter && (
            <p className="tw:m-0 tw:px-3 tw:py-2 tw:text-sm tw:text-muted-foreground">
              {fill(STRINGS.notInChapter, {
                gloss: `“${term.gloss}”`,
                ref: `${shownChapter.book} ${shownChapter.chapter}`,
              })}
            </p>
          )}
          {isInShownChapter && occurrences.length === 0 && filter === 'missing' && (
            <p className="tw:m-0 tw:px-3 tw:py-2 tw:text-sm tw:text-muted-foreground">
              {STRINGS.noMissing}
            </p>
          )}
          {occurrences.map((occurrence, index) => {
            const { verse, status, verses, term: each } = occurrence;
            const text = verses[verse - 1] ?? '';
            const isCurrent = index === currentIndex;
            const ref = `${occurrence.book} ${occurrence.chapter}:${verse}`;
            // With All books, each chapter's occurrences follow its heading.
            const isFirstInChapter = isAllBooks && occurrences[index - 1]?.term !== each;
            const renderings = snap.renderings[each.id] ?? [];
            // Comments in this sketch are on Genesis 1 only.
            const hasComments = isGenesisTerm(each);
            let statusIcon = <CircleCheck className="tw:size-4 tw:text-green-700" />;
            if (status === 'missing')
              statusIcon = <CircleX className="tw:size-4 tw:text-destructive" />;
            if (status === 'denied')
              statusIcon = <Ban className="tw:size-4 tw:text-muted-foreground" />;
            const threadCount = hasComments
              ? threadsOnVerse(commentSummaries, COMBINED_CHAPTER, verse).length
              : 0;
            const renderingInVerse = findRenderings(text, renderings)[0];
            const statusLabel = {
              found: STRINGS.found,
              missing: STRINGS.missingStatus,
              denied: STRINGS.deniedStatus,
            }[status];
            const leadingStatus = (
              <span
                className="tw:flex tw:size-6 tw:shrink-0 tw:items-center tw:justify-center"
                role="img"
                aria-label={statusLabel}
                title={status === 'found' ? STRINGS.foundCantDeny : statusLabel}
              >
                {statusIcon}
              </span>
            );
            // A missing verse's Add rendering, which opens Edit renderings to mark the rendering in
            // the verse, and its Deny (or Undo denial); the verse's own controls, not ways into the
            // text.
            const addVerseRendering = (event: MouseEvent) => {
              event.stopPropagation();
              onAddVerseRendering(each.id, { reference: ref, text });
            };
            const denyOrUndo = (event: MouseEvent) => {
              event.stopPropagation();
              toggleDenied(each, verse, ref);
            };
            const addVerseRenderingTitle = fill(STRINGS.addVerseRendering, { ref });
            // With the status leading the row, its actions: Add rendering and Deny on a missing
            // verse, Undo denial on a denied one, nothing on a found one.
            // Compact in the narrow drawer.
            const leadingButtonClassName = `tw:h-6 tw:shrink-0 tw:font-sans ${isUnfoundActionOnly ? 'tw:px-1.5 tw:text-xs' : 'tw:px-2'}`;
            const leadingAction = status !== 'found' && (
              // In the narrow drawer, Deny wraps under Add rendering when the two don't fit.
              <span
                className={`tw:gap-1 ${isUnfoundActionOnly ? 'tw:flex tw:min-w-0 tw:flex-wrap' : 'tw:inline-flex tw:shrink-0'}`}
              >
                {status === 'missing' && (
                  <Button
                    variant="outline"
                    size="sm"
                    className={leadingButtonClassName}
                    title={addVerseRenderingTitle}
                    onClick={addVerseRendering}
                  >
                    {STRINGS.addRendering}
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className={leadingButtonClassName}
                  title={STRINGS[status]}
                  onClick={denyOrUndo}
                >
                  {status === 'missing' ? STRINGS.deny : STRINGS.undoDenial}
                </Button>
              </span>
            );
            const statusButtonClassName = `tw:shrink-0 tw:px-2 ${isReferenceBeside ? 'tw:h-6' : 'tw:h-7'}`;
            const statusControls = isStatusLeading ? (
              leadingAction
            ) : (
              <>
                {status === 'denied' && (
                  <Badge variant="muted" className="tw:font-sans">
                    {STRINGS.deniedTag}
                  </Badge>
                )}
                {status === 'found' ? (
                  <span
                    className={`tw:ms-auto tw:flex tw:shrink-0 tw:items-center tw:justify-center ${isReferenceBeside ? 'tw:size-6' : 'tw:size-7'}`}
                    role="img"
                    aria-label={STRINGS.found}
                    title={STRINGS.foundCantDeny}
                  >
                    {statusIcon}
                  </span>
                ) : (
                  <span className="tw:ms-auto tw:flex tw:shrink-0 tw:gap-1">
                    {status === 'missing' && (
                      <Button
                        variant="outline"
                        size="sm"
                        className={statusButtonClassName}
                        title={addVerseRenderingTitle}
                        onClick={addVerseRendering}
                      >
                        <Plus />
                        {STRINGS.addRendering}
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      className={statusButtonClassName}
                      title={STRINGS[status]}
                      onClick={denyOrUndo}
                    >
                      {statusIcon}
                      {/* Named, so denying and undoing it read as actions, not a status. */}
                      {status === 'missing' ? STRINGS.deny : STRINGS.undoDenial}
                    </Button>
                  </span>
                )}
              </>
            );
            const verseText =
              // A verse with no rendering shows whole, to find the words to add.
              occurrence.start === undefined ? (
                text
              ) : (
                <OccurrenceSnippet
                  text={text}
                  start={occurrence.start}
                  end={occurrence.end}
                  wordsAround={isWholeVerse ? Number.POSITIVE_INFINITY : undefined}
                  isWordOnly={isWordOnly && status === 'found'}
                />
              );
            const group = groupOf(occurrence);
            const isShown = !isAllBooks || groups.isExpanded(group);
            const groupCount = isFirstInChapter
              ? occurrences.filter((other) => groupOf(other) === group).length
              : 0;
            return (
              <Fragment key={`${ref}:${occurrence.start ?? 'verse'}`}>
                {isFirstInChapter && (
                  // Each chapter's heading collapses its occurrences, with their number beside it.
                  <CollapsibleGroupHeading
                    label={chapterName(occurrence)}
                    count={groupCount}
                    isExpanded={groups.isExpanded(group)}
                    onToggle={() => groups.toggle(group)}
                  />
                )}
                {isShown && (
                  <ContextMenu>
                    <ContextMenuTrigger asChild>
                      {/* Keyboard selection is the listbox's (arrow keys); a click selects the occurrence too. */}
                      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events */}
                      <div
                        id={`biblical-terms-occurrence-${index}`}
                        data-occurrence={verse}
                        data-occurrence-index={index}
                        role="option"
                        tabIndex={-1}
                        aria-selected={isCurrent}
                        // A click shows the occurrence in the project text, and a click on the one
                        // shown clears the selection (the list stays open); words selected by
                        // dragging stay for Add rendering instead.
                        onClick={() => {
                          if (!document.getSelection()?.isCollapsed) return;
                          if (canDrillIn && isCurrent) selectHighlightMatch(undefined);
                          else select(index, false);
                        }}
                        onContextMenu={(event) => {
                          const selection = document.getSelection();
                          const isInThisVerse =
                            !!selection?.anchorNode &&
                            event.currentTarget.contains(selection.anchorNode);
                          setNoteAnchor(isInThisVerse ? selectedVerseWords() : '');
                        }}
                        title={canDrillIn ? fill(STRINGS.goToVerse, { ref }) : undefined}
                        className={`tw:flex tw:cursor-pointer tw:rounded-lg tw:px-3 ${isReferenceBeside ? 'tw:items-start tw:gap-3 tw:py-0.5' : 'tw:flex-col tw:gap-0.5 tw:py-2'} ${
                          isCurrent
                            ? `${CARD_SELECTION_CLASS_NAME} tw:group-focus-within/occurrences:ring-2 tw:group-focus-within/occurrences:ring-ring tw:group-focus-within/occurrences:ring-inset`
                            : 'tw:hover:bg-muted/50'
                        }`}
                      >
                        {isUnfoundActionOnly && status !== 'found' && (
                          // The status, the reference and the verse's actions, without the verse.
                          <>
                            {leadingStatus}
                            <span className="tw:shrink-0 tw:pt-1 tw:text-xs tw:font-medium tw:text-muted-foreground">
                              {ref}
                            </span>
                            {leadingAction}
                          </>
                        )}
                        {(!isUnfoundActionOnly || status === 'found') &&
                          (isReferenceBeside ? (
                            // The reference, the verse and the verse's status, side by side; or the
                            // status first, then the reference, the verse and the verse's actions.
                            <>
                              {isStatusLeading && leadingStatus}
                              <span className="tw:w-20 tw:shrink-0 tw:pt-1 tw:text-xs tw:font-medium tw:text-muted-foreground">
                                {ref}
                              </span>
                              <p
                                data-occurrence-text
                                className="tw:m-0 tw:min-w-0 tw:flex-1 tw:font-serif tw:text-sm tw:leading-6 tw:select-text"
                              >
                                {isStatusLeading && leadingAction && (
                                  // Floated at the verse's end, so the verse flows around it.
                                  <span className="tw:float-end tw:ms-2 tw:select-none">
                                    {leadingAction}
                                  </span>
                                )}
                                {verseText}
                              </p>
                              {!isStatusLeading && (
                                <div className="tw:flex tw:shrink-0 tw:items-center tw:gap-2">
                                  {statusControls}
                                </div>
                              )}
                            </>
                          ) : (
                            <>
                              {/* The reference line holds the status, the Denied badge and the verse's
                        actions, so the verse text below keeps the row's full width and never
                        reflows when they change. */}
                              <div className="tw:flex tw:min-h-7 tw:flex-wrap tw:items-center tw:gap-2">
                                <span className="tw:text-xs tw:font-medium tw:whitespace-nowrap tw:text-muted-foreground">
                                  {ref}
                                </span>
                                {statusControls}
                              </div>
                              <p
                                data-occurrence-text
                                className="tw:m-0 tw:min-w-0 tw:font-serif tw:text-sm tw:leading-6 tw:select-text"
                              >
                                {verseText}
                              </p>
                            </>
                          ))}
                      </div>
                    </ContextMenuTrigger>
                    <ContextMenuContent>
                      <ContextMenuItem
                        disabled={!hasComments}
                        onSelect={() =>
                          requestComments({
                            kind: 'new',
                            chapter: COMBINED_CHAPTER,
                            verse,
                            anchorText:
                              noteAnchor ||
                              (renderingInVerse
                                ? text.slice(renderingInVerse.start, renderingInVerse.end)
                                : undefined),
                            draft: fill(STRINGS.noteDraft, {
                              gloss: each.gloss,
                              lemma: each.lemma,
                            }),
                            returnTo: {
                              tabId: 'combined-biblical-terms-tab',
                              label: 'Biblical terms',
                            },
                          })
                        }
                      >
                        {STRINGS.insertNote}
                      </ContextMenuItem>
                      {threadCount > 0 && (
                        <ContextMenuItem
                          onSelect={() => openVerseComments(commentSummaries, verse, {})}
                        >
                          {fill(STRINGS.showComments, { count: threadCount })}
                        </ContextMenuItem>
                      )}
                    </ContextMenuContent>
                  </ContextMenu>
                )}
              </Fragment>
            );
          })}
        </div>
      </div>
      <div className="tw:shrink-0 tw:border-t tw:px-4 tw:py-1.5 tw:text-xs tw:text-muted-foreground">
        {STRINGS.help}
      </div>
    </div>
  );
}

/**
 * The selected term's occurrences over the tab's terms list, as Right column drilldown shows them:
 * a header with the term, its gloss and its renderings, Back to term list and ✕ (or Esc) to return
 * to the list, the occurrences' scope and actions, and the occurrences, each with its whole verse.
 * The terms list stays mounted underneath, so going back finds it as it was left.
 */
export function TermOccurrencesDrillDown({
  termId,
  toolbar,
  filter,
  isAllBooks,
  bookOnly,
  verseOnly,
  onBack,
  onAddVerseRendering,
  isDrawer = false,
}: {
  termId: string;
  /** Add rendering on a verse with a missing rendering, as `BiblicalTermOccurrences` has it. */
  onAddVerseRendering: (termId: string, verse: VerseToMark) => void;
  /** With `isAllBooks`, only this book's occurrences. */
  bookOnly?: string;
  /** Only this verse's occurrences. */
  verseOnly?: number;
  /** The occurrences' scope toggle and actions, in a row under the header. */
  toolbar?: ReactNode;
  filter: OccurrenceFilter;
  isAllBooks: boolean;
  onBack: () => void;
  /**
   * Whether the occurrences slide in from the right as a drawer over the list, resizable from its
   * start edge, leaving the rows' found marks and counts showing (and clickable) beside it, rather
   * than covering the whole list. ✕ or Esc closes it.
   */
  isDrawer?: boolean;
}) {
  const snap = useTermsStore();
  const term = findTerm(termId);
  if (!term) return undefined;
  const renderings = snap.renderings[termId] ?? [];
  const isGuessed = snap.guessedTermIds.includes(termId);
  return (
    <OccurrencesOverList
      label={fill(STRINGS.drilledRegion, { gloss: term.gloss })}
      title={<TermTitle termId={termId} />}
      subtitle={
        renderings.length > 0
          ? fill(STRINGS.renderingsLine, { renderings: renderings.join(', ') }) +
            (isGuessed ? STRINGS.guessedSuffix : '')
          : STRINGS.noRenderings
      }
      toolbar={toolbar}
      backLabel={STRINGS.backToTerms}
      isDrawer={isDrawer}
      onBack={onBack}
    >
      {({ summaryContainer, isWordOnly }) => (
        <BiblicalTermOccurrences
          key={termId}
          termId={termId}
          filter={filter}
          isAllBooks={isAllBooks}
          isWholeVerse
          isReferenceBeside
          isStatusLeading
          isWordOnly={isWordOnly}
          isUnfoundActionOnly={isWordOnly}
          onAddVerseRendering={onAddVerseRendering}
          bookOnly={bookOnly}
          verseOnly={verseOnly}
          summaryContainer={summaryContainer}
        />
      )}
    </OccurrencesOverList>
  );
}
