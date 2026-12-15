/**
 * A Biblical term's occurrences, shown in the project editor's place: each verse of the chapter
 * that has the term, with its status (rendering found, missing, or denied), its reference and its
 * text with the renderings marked. Words selected in a verse can be added as a rendering, and a
 * missing verse can be denied as not needing the term. Right-clicking a verse inserts a note on it,
 * or shows its comments, in Comments.
 */
import {
  Badge,
  Button,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  sonner,
} from 'platform-bible-react';
import { ArrowLeft, Ban, Check, CircleCheck, CircleX, Plus } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { useCombinedEditor } from '../combined-editor.context';
import { requestComments, threadsOnVerse, useCommentSummaries } from '../combined-comments.store';
import { COMBINED_BOOK_NAME, COMBINED_CHAPTER, verseRef } from '../combined-text.data';
import {
  BIBLICAL_TERMS_OWNER,
  findRenderings,
  findTerm,
  occurrenceStatus,
  openVerseComments,
  requestOpenTerm,
  termCounts,
  termsStore,
  type TermsSnapshot,
  useTermsStore,
} from './biblical-terms-data';

const STRINGS = {
  occurrences: 'Occurrences',
  summary: '{count} {verses} in {book} {chapter} · {ok} with a rendering',
  verse: 'verse',
  verses: 'verses',
  missingCount: ' · {count} missing',
  renderingsLabel: ' · Renderings: ',
  noRenderingsYet: 'none yet',
  addRendering: 'Add rendering',
  addRenderingTooltip: 'Add “{text}” as a rendering',
  selectWordsFirst: 'Select words in a verse below first',
  renderingAdded: 'Rendering “{text}” added to {gloss}.',
  alreadyRendering: '“{text}” is already a rendering of {gloss}.',
  found: 'Rendering found',
  foundCantDeny: 'Rendering found: only a verse with a missing rendering can be denied',
  missing: 'Rendering missing. Click to deny that this verse needs the term',
  denied: 'Denied: this verse doesn’t need the term. Click to show it as missing again',
  deniedTag: 'Denied',
  markedDenied: '{ref} marked as not needing “{gloss}”.',
  noLongerDenied: '{ref} no longer denied.',
  goToVerse: 'Show {ref} in the text',
  backToOccurrences: 'Back to occurrences',
  help:
    'Click a verse to select it, or use the arrow keys. Select words in a verse, then Add ' +
    'rendering. A red cross marks a verse with no rendering; click it to deny that the verse ' +
    'needs the term, and click again to undo. Click a reference to go to that verse in the text. ' +
    'Right-click a verse to insert a note on it.',
  approveGuessed: 'Approve guessed renderings',
  approveGuessedTooltip:
    'Approves all of this term’s guessed renderings. Guesses can’t be approved one at a time.',
  guessesApproved: 'Guessed renderings of {gloss} approved.',
  insertNote: 'Insert note…',
  showComments: 'Show comments ({count})',
  noteDraft: '{gloss} ({lemma}): ',
};

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));

/** The verse text with each rendering in a `mark`. */
function MarkedVerse({ text, renderings }: { text: string; renderings: readonly string[] }) {
  const spans = findRenderings(text, renderings);
  const parts: ReactNode[] = [];
  let at = 0;
  spans.forEach((span) => {
    if (span.start > at) parts.push(text.slice(at, span.start));
    parts.push(
      <mark
        key={span.start}
        className="tw:rounded-sm tw:bg-yellow-200 tw:px-0.5 tw:text-inherit tw:dark:bg-yellow-700/60"
      >
        {text.slice(span.start, span.end)}
      </mark>,
    );
    at = span.end;
  });
  if (at < text.length) parts.push(text.slice(at));
  return parts;
}

/**
 * Add rendering: the words selected in a verse of the occurrences become a rendering of the term,
 * unless they already are one.
 */
export function addPendingRendering(snap: TermsSnapshot, termId: string) {
  const term = findTerm(termId);
  const text = snap.pendingRendering;
  if (!term || !text) return;
  const existing = snap.renderings[termId] ?? [];
  if (existing.some((rendering) => rendering.toLowerCase() === text.toLowerCase())) {
    sonner(fill(STRINGS.alreadyRendering, { text, gloss: term.gloss }));
    return;
  }
  termsStore.addRendering(termId, text);
  termsStore.setPendingRendering('');
  sonner(fill(STRINGS.renderingAdded, { text, gloss: term.gloss }));
}

/** The takeover bar's heading for a term. */
export function OccurrencesTitle({ termId }: { termId: string }) {
  const term = findTerm(termId);
  if (!term) return undefined;
  return (
    <span className="tw:flex tw:items-baseline tw:gap-2">
      <span lang="hbo" dir="rtl" className="tw:font-semibold">
        {term.lemma}
      </span>
      <span className="tw:font-normal tw:text-muted-foreground">{term.gloss}</span>
    </span>
  );
}

/**
 * Approve guessed renderings (while the term has guesses) and Add rendering, at the end of the
 * takeover bar before its close button.
 */
export function OccurrencesActions({ termId }: { termId: string }) {
  const snap = useTermsStore();
  const text = snap.pendingRendering;
  const add = () => addPendingRendering(snap, termId);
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
      {/* The span carries the tooltip while the button is disabled. */}
      <span
        className="tw:inline-flex"
        title={text ? fill(STRINGS.addRenderingTooltip, { text }) : STRINGS.selectWordsFirst}
      >
        <Button
          size="sm"
          className="tw:h-7"
          disabled={!text}
          // Keep the verse selection: a mouse-down on the button would otherwise clear it first.
          onMouseDown={(event) => event.preventDefault()}
          onClick={add}
        >
          <Plus />
          {STRINGS.addRendering}
        </Button>
      </span>
    </>
  );
}

/** Words selected inside one verse's text, without surrounding punctuation. */
function selectedVerseWords(): string {
  const selection = document.getSelection();
  if (!selection || selection.isCollapsed || !selection.anchorNode || !selection.focusNode)
    return '';
  const elementOf = (node: Node) => (node instanceof Element ? node : node.parentElement);
  const verseText = elementOf(selection.anchorNode)?.closest('[data-occurrence-text]');
  if (!verseText || !verseText.contains(selection.focusNode)) return '';
  return selection
    .toString()
    .replace(/[“”"’‘,.;:!?]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Shown under the verse while the project text is focused on one occurrence: the term, the verse's
 * status (with the deny control while no rendering is found) and Back to occurrences.
 */
function TermFocusNote({ termId, verse }: { termId: string; verse: number }) {
  const { verses } = useCombinedEditor();
  const snap = useTermsStore();
  const term = findTerm(termId);
  if (!term) return undefined;
  const status = occurrenceStatus(snap, termId, verse, verses[verse - 1] ?? '');
  let statusIcon = <CircleCheck className="tw:size-4 tw:text-green-700" />;
  if (status === 'missing') statusIcon = <CircleX className="tw:size-4 tw:text-destructive" />;
  if (status === 'denied') statusIcon = <Ban className="tw:size-4 tw:text-muted-foreground" />;
  return (
    <span className="tw:flex tw:items-center tw:gap-3 tw:rounded-lg tw:border tw:bg-muted/40 tw:px-3 tw:py-2 tw:font-sans">
      {status === 'found' ? (
        <span
          className="tw:flex tw:size-8 tw:shrink-0 tw:items-center tw:justify-center"
          role="img"
          aria-label={STRINGS.found}
          title={STRINGS.found}
        >
          {statusIcon}
        </span>
      ) : (
        <Button
          variant="outline"
          size="icon"
          className="tw:size-8 tw:shrink-0"
          aria-label={STRINGS[status]}
          title={STRINGS[status]}
          onClick={(event) => {
            // The click must not reach the project text, where it would end the focus.
            event.stopPropagation();
            termsStore.toggleDenied(termId, verse);
          }}
        >
          {statusIcon}
        </Button>
      )}
      <span lang="hbo" dir="rtl" className="tw:text-lg tw:font-semibold">
        {term.lemma}
      </span>
      <span className="tw:min-w-0 tw:flex-1 tw:text-muted-foreground">
        {term.transliteration} · {term.gloss}
        {status === 'denied' && ` · ${STRINGS.deniedTag}`}
      </span>
      <Button
        variant="outline"
        size="sm"
        onClick={(event) => {
          event.stopPropagation();
          requestOpenTerm(termId);
        }}
      >
        <ArrowLeft className="tw:size-4" />
        {STRINGS.backToOccurrences}
      </Button>
    </span>
  );
}

/** The occurrences list for one term. Mount it with `key={termId}` so each term starts fresh. */
export function BiblicalTermOccurrences({
  termId,
  canDrillIn = true,
}: {
  termId: string;
  /**
   * Whether clicking a verse (or its reference, or Enter) shows it in the project text. The
   * full-screen dialog turns it off: the project text is behind the dialog there.
   */
  canDrillIn?: boolean;
}) {
  const { verses, showProjectText, showFocus } = useCombinedEditor();
  const snap = useTermsStore();
  const term = findTerm(termId);
  const [currentVerse, setCurrentVerse] = useState(term?.verses[0] ?? 1);
  const commentSummaries = useCommentSummaries();
  // The words selected in the verse that was right-clicked, for its new note.
  const [noteAnchor, setNoteAnchor] = useState('');
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const listRef = useRef<HTMLDivElement>(null);

  // Add rendering follows the words selected in a verse.
  useEffect(() => {
    const update = () => termsStore.setPendingRendering(selectedVerseWords());
    document.addEventListener('selectionchange', update);
    return () => {
      document.removeEventListener('selectionchange', update);
      termsStore.setPendingRendering('');
    };
  }, []);

  if (!term) return undefined;
  const renderings = snap.renderings[term.id] ?? [];
  const counts = termCounts(snap, term, verses);
  const missingCount = counts.all - counts.ok;

  const selectVerse = (verse: number, shouldScroll: boolean) => {
    setCurrentVerse(verse);
    if (shouldScroll)
      listRef.current
        ?.querySelector(`[data-occurrence="${verse}"]`)
        ?.scrollIntoView({ block: 'nearest' });
  };

  /**
   * Drills into the project text, as the dictionary's occurrences do: the verse in context with the
   * renderings marked, and a note under it with the term, the verse's status and the way back.
   */
  const drillIn = (verse: number) => {
    if (!canDrillIn) return;
    const text = verses[verse - 1] ?? '';
    showFocus({
      owner: BIBLICAL_TERMS_OWNER,
      cardId: term.id,
      range: { start: verse, end: verse },
      marks: findRenderings(text, renderings).map((span) => ({
        verse,
        text: text.slice(span.start, span.end),
        start: span.start,
      })),
      annotation: <TermFocusNote termId={term.id} verse={verse} />,
      isUndimmedOnHover: true,
      endsOnClick: 'anywhere',
    });
  };

  const toggleDenied = (verse: number) => {
    const ref = verseRef(verse);
    const wasDenied = snap.denied.includes(`${term.id}:${verse}`);
    termsStore.toggleDenied(term.id, verse);
    sonner(
      wasDenied
        ? fill(STRINGS.noLongerDenied, { ref })
        : fill(STRINGS.markedDenied, { ref, gloss: term.gloss }),
    );
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      showProjectText();
      return;
    }
    if (event.key === 'Enter' && event.target === event.currentTarget) {
      event.preventDefault();
      drillIn(currentVerse);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const index = term.verses.indexOf(currentVerse);
    const next =
      index < 0
        ? 0
        : Math.max(
            0,
            Math.min(term.verses.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)),
          );
    selectVerse(term.verses[next], true);
  };

  return (
    <div className="tw:flex tw:h-full tw:flex-col tw:font-sans">
      <div
        ref={listRef}
        role="listbox"
        tabIndex={0}
        aria-label={STRINGS.occurrences}
        aria-activedescendant={`biblical-terms-occurrence-${currentVerse}`}
        onKeyDown={handleKeyDown}
        className="tw:group/occurrences tw:min-h-0 tw:flex-1 tw:overflow-auto tw:outline-none"
      >
        <div className="tw:mx-auto tw:max-w-[48rem] tw:space-y-1 tw:px-3 tw:py-3">
          <p className="tw:m-0 tw:px-3 tw:pb-2 tw:text-xs tw:text-muted-foreground">
            {fill(STRINGS.summary, {
              count: term.verses.length,
              verses: term.verses.length === 1 ? STRINGS.verse : STRINGS.verses,
              book: COMBINED_BOOK_NAME,
              chapter: COMBINED_CHAPTER,
              ok: counts.ok,
            })}
            {missingCount > 0 && fill(STRINGS.missingCount, { count: missingCount })}
            {STRINGS.renderingsLabel}
            {renderings.length ? renderings.join('; ') : STRINGS.noRenderingsYet}
          </p>
          {term.verses.map((verse) => {
            const text = verses[verse - 1] ?? '';
            const status = occurrenceStatus(snap, term.id, verse, text);
            const isCurrent = verse === currentVerse;
            const ref = verseRef(verse);
            let statusIcon = <CircleCheck className="tw:size-4 tw:text-green-700" />;
            if (status === 'missing')
              statusIcon = <CircleX className="tw:size-4 tw:text-destructive" />;
            if (status === 'denied')
              statusIcon = <Ban className="tw:size-4 tw:text-muted-foreground" />;
            const threadCount = threadsOnVerse(commentSummaries, COMBINED_CHAPTER, verse).length;
            const renderingInVerse = findRenderings(text, renderings)[0];
            return (
              <ContextMenu key={verse}>
                <ContextMenuTrigger asChild>
                  {/* Keyboard selection is the listbox's (arrow keys); a click selects the verse too. */}
                  {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events */}
                  <div
                    id={`biblical-terms-occurrence-${verse}`}
                    data-occurrence={verse}
                    role="option"
                    tabIndex={-1}
                    aria-selected={isCurrent}
                    // A click shows the verse in the project text; words selected by dragging stay
                    // for Add rendering instead.
                    onClick={() => {
                      if (!document.getSelection()?.isCollapsed) return;
                      selectVerse(verse, false);
                      drillIn(verse);
                    }}
                    onContextMenu={(event) => {
                      const selection = document.getSelection();
                      const isInThisVerse =
                        !!selection?.anchorNode &&
                        event.currentTarget.contains(selection.anchorNode);
                      setNoteAnchor(isInThisVerse ? selectedVerseWords() : '');
                      setCurrentVerse(verse);
                    }}
                    title={canDrillIn ? fill(STRINGS.goToVerse, { ref }) : undefined}
                    className={`tw:flex tw:items-start tw:gap-3 tw:rounded-lg tw:px-3 tw:py-2 ${
                      canDrillIn ? 'tw:cursor-pointer' : ''
                    } ${
                      isCurrent
                        ? 'tw:bg-muted tw:group-focus-within/occurrences:ring-2 tw:group-focus-within/occurrences:ring-ring/60 tw:group-focus-within/occurrences:ring-inset'
                        : 'tw:hover:bg-muted/60'
                    }`}
                  >
                    <span className="tw:w-20 tw:shrink-0 tw:pt-0.5 tw:text-xs tw:font-medium tw:text-muted-foreground">
                      {ref}
                    </span>
                    <p
                      data-occurrence-text
                      className="tw:m-0 tw:min-w-0 tw:flex-1 tw:font-serif tw:text-sm tw:leading-6 tw:select-text"
                    >
                      <MarkedVerse text={text} renderings={renderings} />
                      {status === 'denied' && (
                        <Badge variant="muted" className="tw:ms-2 tw:align-middle tw:font-sans">
                          {STRINGS.deniedTag}
                        </Badge>
                      )}
                    </p>
                    {/* A found verse can't be denied: its ✓ is a status, in the same box as the
                        outline deny buttons so the column stays aligned. */}
                    {status === 'found' ? (
                      <span
                        className="tw:-my-1 tw:flex tw:size-8 tw:shrink-0 tw:items-center tw:justify-center"
                        role="img"
                        aria-label={STRINGS.found}
                        title={STRINGS.foundCantDeny}
                      >
                        {statusIcon}
                      </span>
                    ) : (
                      <Button
                        variant="outline"
                        size="icon"
                        className="tw:-my-1 tw:size-8 tw:shrink-0"
                        aria-label={STRINGS[status]}
                        title={STRINGS[status]}
                        onClick={(event) => {
                          // The deny button is the verse's own control, not a way into the text.
                          event.stopPropagation();
                          setCurrentVerse(verse);
                          toggleDenied(verse);
                        }}
                      >
                        {statusIcon}
                      </Button>
                    )}
                  </div>
                </ContextMenuTrigger>
                <ContextMenuContent>
                  <ContextMenuItem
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
                        draft: fill(STRINGS.noteDraft, { gloss: term.gloss, lemma: term.lemma }),
                        returnTo: { tabId: 'combined-biblical-terms-tab', label: 'Biblical terms' },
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
