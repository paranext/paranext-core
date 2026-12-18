/**
 * What the "This verse" tab lists for the editor's current verse, section by section, after the
 * plan-stage filter; and how an entry opens: always in context, as a focus on the verse with the
 * entry's words marked and its card under the verse, never as a dialog or in the text's place. The
 * bar over the project text steps through the same entries, so it uses the same hook.
 */
import { useCallback } from 'react';
import {
  type CommentThreadSummary,
  threadsOnVerse,
  useCommentSummaries,
} from '../combined-comments.store';
import {
  type BetId,
  type EditorFocus,
  type TextMark,
  useCombinedEditor,
} from '../combined-editor.context';
import { BarStepButton, BarTitleButton } from '../combined-project-text.component';
import { COMBINED_BOOK, COMBINED_CHAPTER } from '../combined-text.data';
import {
  type BiblicalTerm,
  findRenderings,
  occurrenceStatus,
  type OccurrenceStatus,
  termsInChapter,
  useTermsStore,
} from './biblical-terms-data';
import type { CheckingResult } from './checking-assistant-results.data';
import {
  type CheckingStore,
  currentResults,
  isOpenResult,
  otherChapterResults,
  type ResultAnswer,
  useCheckingState,
  useMountedCheckingStore,
} from './checking-assistant-store';
import { CheckingQuestionCard } from './checking-assistant-question-card';
import { anchorStart, type Thread } from './comments-data';
import { InTextThreadCard } from './comments-in-text';
import { useCommentsLive } from './comments-live.store';
import { findPhrase, type HebrewWord } from './exegetical-hebrew.data';
import { sourceVerse } from './exegetical-chapters';
import { useDraftVerses } from '../combined-draft-verses';
import { selectWord } from './exegetical-store';
import type { PlanStage, VerseSectionId } from './verse-overview-plan.data';
import {
  FALLBACK_CHECKING_STORE,
  useIsStageFiltered,
  useStage,
  VERSE_OVERVIEW_TAB_ID,
  VERSE_OVERVIEW_TAB_LABEL,
} from './verse-overview-store';
import { TermAnnotation, type VerseLocation, WordAnnotation } from './verse-overview-annotations';

const STRINGS = {
  previous: 'Previous in this verse',
  next: 'Next in this verse',
  first: 'This is the first entry in this verse',
  last: 'This is the last entry in this verse',
  position: (at: number, count: number) => `${VERSE_OVERVIEW_TAB_LABEL} · ${at} of ${count}`,
  closeTerm: 'Close term',
  closeWord: 'Close word',
  closeComment: 'Close comment',
  closeResult: 'Close check result',
};

const OWNER: BetId = 'verseOverview';

// #region entries

type EntryBase = {
  /** `owner:cardId`, unique in the verse. */
  key: string;
  /** The bet whose card the focus shows: this tab's own, or the Comments or Checking Assistant's. */
  owner: BetId;
  cardId: string;
};

export type TermEntry = EntryBase & {
  kind: 'term';
  term: BiblicalTerm;
  status: OccurrenceStatus;
  renderings: readonly string[];
  isGuessed: boolean;
};
export type WordEntry = EntryBase & {
  kind: 'word';
  word: HebrewWord;
  /** The word's place in the verse's Hebrew. */
  index: number;
  lemmaId: string;
};
export type CommentEntry = EntryBase & {
  kind: 'comment';
  summary: CommentThreadSummary;
  /** The thread's text, when the Comments bet has published it. */
  thread?: Thread;
};
export type CheckEntry = EntryBase & {
  kind: 'check';
  result: CheckingResult;
  answer: ResultAnswer | undefined;
  isOpen: boolean;
};

export type VerseEntry = TermEntry | WordEntry | CommentEntry | CheckEntry;

export type VerseSection = {
  id: VerseSectionId;
  /** Whether the stage's work uses this section (always, without the filter). */
  isInStage: boolean;
  /** The stage's task for this section, while filtered. */
  task?: string;
  all: readonly VerseEntry[];
  /** The entries the filter keeps; all of them without the filter. */
  shown: readonly VerseEntry[];
};

export type VerseOverview = {
  stage: PlanStage | undefined;
  isFiltered: boolean;
  /** The stage's sections first, in its order; then the others. */
  sections: readonly VerseSection[];
  /** The entries Previous and Next step through: the shown entries of the stage's sections. */
  entries: readonly VerseEntry[];
  checkingStore: CheckingStore;
};

const SECTION_ORDER: readonly VerseSectionId[] = ['terms', 'dictionary', 'comments', 'checks'];

function keyOf(owner: BetId, cardId: string) {
  return `${owner}:${cardId}`;
}

function isKept(entry: VerseEntry, stage: PlanStage): boolean {
  const { sections } = stage;
  switch (entry.kind) {
    case 'term': {
      const rule = sections.terms?.rule;
      if (rule === 'toDo') return entry.status === 'missing' || entry.isGuessed;
      if (rule === 'notFound') return entry.status !== 'found';
      return !!rule;
    }
    case 'word':
      return !!sections.dictionary;
    case 'comment': {
      const rule = sections.comments?.rule;
      if (rule === 'open') return !entry.summary.isResolved;
      return !!rule;
    }
    default: {
      const rule = sections.checks?.rule;
      if (rule === 'openBasic') return entry.isOpen && entry.result.kind === 'basic';
      if (rule === 'open') return entry.isOpen;
      return !!rule;
    }
  }
}

/** The editor's current verse as the tab lists it. */
export function useVerseOverview(): VerseOverview {
  const { location } = useCombinedEditor();
  const { book, chapter, verse } = location;
  // Every section reads the editor's chapter: Genesis 1, Exodus 1 and John 1 have sample data.
  const verses = useDraftVerses(book, chapter);
  const isStageFiltered = useIsStageFiltered();
  const snap = useTermsStore();
  const summaries = useCommentSummaries();
  const live = useCommentsLive();
  const checkingStore = useMountedCheckingStore() ?? FALLBACK_CHECKING_STORE;
  const checkingState = useCheckingState(checkingStore);

  const isGenesis1 = book === COMBINED_BOOK && chapter === COMBINED_CHAPTER;
  const verseText = verses[verse - 1] ?? '';

  const terms: VerseEntry[] = termsInChapter(book, chapter)
    .filter((term) => term.verses.includes(verse))
    .map((term) => ({
      kind: 'term',
      key: keyOf(OWNER, `term:${term.id}`),
      owner: OWNER,
      cardId: `term:${term.id}`,
      term,
      status: occurrenceStatus(snap, term.id, verse, verseText),
      renderings: snap.renderings[term.id] ?? [],
      isGuessed: snap.guessedTermIds.includes(term.id),
    }));

  const source = sourceVerse({ book, chapter, verse });
  // One entry per dictionary entry, at the word that first uses it, as the Dictionary's buttons do.
  const seen = new Set<string>();
  const words: VerseEntry[] = (source?.words ?? []).flatMap((word, index) => {
    if (!word.lemmaId || seen.has(word.lemmaId)) return [];
    seen.add(word.lemmaId);
    const cardId = `word:${word.lemmaId}`;
    return [
      {
        kind: 'word',
        key: keyOf(OWNER, cardId),
        owner: OWNER,
        cardId,
        word,
        index,
        lemmaId: word.lemmaId,
      },
    ];
  });

  // The sample comments are all in Genesis.
  const genesisThreads = book === COMBINED_BOOK ? threadsOnVerse(summaries, chapter, verse) : [];
  const comments: VerseEntry[] = genesisThreads.map((summary) => ({
    kind: 'comment',
    key: keyOf('comments', summary.id),
    owner: 'comments',
    cardId: summary.id,
    summary,
    thread: live?.threads.find((candidate) => candidate.id === summary.id),
  }));

  // Genesis 1 has the Assistant's questions too; Exodus 1 and John 1 only Basic findings.
  const chapterResults = isGenesis1
    ? currentResults(verses, checkingState)
    : otherChapterResults(book, chapter, verses, checkingState);
  const checks: VerseEntry[] = chapterResults
    .filter((result) => result.verse === verse)
    .map((result) => ({
      kind: 'check',
      key: keyOf('checkingAssistant', result.id),
      owner: 'checkingAssistant',
      cardId: result.id,
      result,
      answer: checkingState.answers[result.id],
      isOpen: isOpenResult(checkingState, result.id),
    }));

  const stage = useStage(book, chapter);
  const isFiltered = isStageFiltered && !!stage;
  const all: Record<VerseSectionId, VerseEntry[]> = {
    terms,
    dictionary: words,
    comments,
    checks,
  };
  // The stage's own order, as its plan lists the sections.
  const stageOrder = stage
    ? Object.keys(stage.sections).flatMap((key) => SECTION_ORDER.filter((id) => id === key))
    : [];
  const order = isFiltered
    ? [...stageOrder, ...SECTION_ORDER.filter((id) => !stageOrder.includes(id))]
    : SECTION_ORDER;
  const sections = order.map((id): VerseSection => {
    const isInStage = !isFiltered || stageOrder.includes(id);
    return {
      id,
      isInStage,
      task: isFiltered && stage ? stage.sections[id]?.task : undefined,
      all: all[id],
      shown: isFiltered && stage ? all[id].filter((entry) => isKept(entry, stage)) : all[id],
    };
  });
  return {
    stage,
    isFiltered,
    sections,
    entries: sections.filter((section) => section.isInStage).flatMap((section) => section.shown),
    checkingStore,
  };
}

// #endregion

// #region opening an entry

/** The words an entry marks in its verse. */
function marksOf(entry: VerseEntry, verse: number, verseText: string) {
  const at = (start: number, end: number): TextMark => ({
    verse,
    text: verseText.slice(start, end),
    start,
  });
  switch (entry.kind) {
    case 'term':
      return findRenderings(verseText, entry.renderings).map((span) => at(span.start, span.end));
    case 'word': {
      const range = entry.word.draft ? findPhrase(verseText, entry.word.draft) : undefined;
      return range ? [at(range.start, range.end)] : [];
    }
    case 'comment':
      return entry.thread?.selectedText
        ? [
            {
              verse,
              text: entry.thread.selectedText,
              start: anchorStart(verseText, entry.thread),
            },
          ]
        : [];
    default:
      return [{ verse, text: entry.result.mark }];
  }
}

function annotationOf(entry: VerseEntry, at: VerseLocation, store: CheckingStore) {
  switch (entry.kind) {
    case 'term':
      return <TermAnnotation termId={entry.term.id} at={at} />;
    case 'word':
      return <WordAnnotation word={{ ...at, index: entry.index }} />;
    case 'comment':
      // The Comments bet's own card under the verse: reply, resolve or open the thread from it.
      return <InTextThreadCard key={`${entry.cardId}-${Date.now()}`} threadId={entry.cardId} />;
    default:
      return <CheckingQuestionCard store={store} resultId={entry.cardId} />;
  }
}

/** Opens an entry in context, or (`toggle`) closes it when it is the one showing. */
export function useOpenVerseEntry(checkingStore: CheckingStore) {
  const { location, focus, showFocus, showProjectText } = useCombinedEditor();
  const verses = useDraftVerses(location.book, location.chapter);
  const open = useCallback(
    (entry: VerseEntry) => {
      const { book, chapter, verse } = location;
      const verseText = verses[verse - 1] ?? '';
      // The Dictionary follows the word, without coming forward.
      if (entry.kind === 'word') selectWord({ book, chapter, verse, index: entry.index });
      const isGenesis1 = book === COMBINED_BOOK && chapter === COMBINED_CHAPTER;
      const next: EditorFocus = {
        owner: entry.owner,
        cardId: entry.cardId,
        // The focus stays in the editor's chapter.
        place: isGenesis1 ? undefined : { book, chapter },
        range: { start: verse, end: verse },
        marks: marksOf(entry, verse, verseText),
        annotation: annotationOf(entry, { book, chapter, verse }, checkingStore),
        toolbar: <VerseEntryStepper entryKey={entry.key} />,
        isUndimmedOnHover: true,
        endsOnClick: 'outsideRange',
      };
      showFocus(next);
    },
    [location, verses, checkingStore, showFocus],
  );
  const isShowing = useCallback(
    (entry: VerseEntry) => focus?.owner === entry.owner && focus.cardId === entry.cardId,
    [focus],
  );
  const toggle = useCallback(
    (entry: VerseEntry) => (isShowing(entry) ? showProjectText() : open(entry)),
    [isShowing, open, showProjectText],
  );
  return { open, toggle, isShowing };
}

/**
 * The project editor's bar while an entry shows: Previous and Next through the verse's entries,
 * then "This verse · n of m", which brings the tab forward.
 */
function VerseEntryStepper({ entryKey }: { entryKey: string }) {
  const overview = useVerseOverview();
  const { open } = useOpenVerseEntry(overview.checkingStore);
  const { entries } = overview;
  const at = entries.findIndex((entry) => entry.key === entryKey);
  // An entry the filter no longer keeps (just answered, say) steps to the list's ends.
  const previous = at >= 0 ? entries[at - 1] : entries[entries.length - 1];
  const next = at >= 0 ? entries[at + 1] : entries[0];
  return (
    <>
      <BarTitleButton
        tab={{ tabId: VERSE_OVERVIEW_TAB_ID, label: VERSE_OVERVIEW_TAB_LABEL }}
        className="tw:text-sm tw:font-medium tw:tabular-nums"
      >
        {at >= 0 ? STRINGS.position(at + 1, entries.length) : VERSE_OVERVIEW_TAB_LABEL}
      </BarTitleButton>
      <BarStepButton
        direction="previous"
        label={STRINGS.previous}
        isDisabled={!previous}
        disabledReason={STRINGS.first}
        onClick={() => previous && open(previous)}
        list={VERSE_OVERVIEW_TAB_ID}
      />
      <BarStepButton
        direction="next"
        label={STRINGS.next}
        isDisabled={!next}
        disabledReason={STRINGS.last}
        onClick={() => next && open(next)}
        list={VERSE_OVERVIEW_TAB_ID}
      />
    </>
  );
}

// #endregion
