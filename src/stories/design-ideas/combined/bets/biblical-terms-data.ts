/**
 * Sample data and shared state for the Biblical terms bet: the Major Biblical Terms of Genesis 1,
 * the renderings the project has for them, and the verses the user has denied.
 *
 * The state lives in a small module store rather than React state because two separate trees read
 * it: the Biblical terms tab in the right-hand column and the occurrences the tab shows in the
 * project editor's place.
 */
import { useSyncExternalStore } from 'react';
import type { BetId } from '../combined-editor.context';
import type { DesignOption } from '../combined-design-options';
import {
  type CommentThreadSummary,
  requestComments,
  threadsOnVerse,
} from '../combined-comments.store';
import { COMBINED_BOOK, COMBINED_CHAPTER } from '../combined-text.data';
import {
  EXODUS_1_TERMS,
  FIRST_CHRONICLES_29_TERMS,
  JOHN_1_TERMS,
} from './biblical-terms-other-chapters.data';

export type BiblicalTerm = {
  id: string;
  /** The chapter whose terms it is in, when not Genesis 1 (Exodus 1, 1 Chronicles 29, John 1). */
  book?: string;
  chapter?: number;
  /** The Hebrew lemma, shown right to left, or the Greek lemma, left to right. */
  lemma: string;
  /** The lemma in Latin letters. */
  transliteration: string;
  gloss: string;
  /** What Edit renderings shows after the gloss. */
  definition: string;
  category: string;
  /** Verses of its chapter where the source text has the term. */
  verses: readonly number[];
  /** Renderings when the story starts. Each is matched as whole words, case ignored. */
  renderings: readonly string[];
  /** The renderings are Paratext's guesses, not yet approved. */
  isGuessed?: boolean;
  /** The term has a rendering discussion note. */
  hasNote?: boolean;
};

export const BIBLICAL_TERMS: readonly BiblicalTerm[] = [
  {
    id: 'elohim',
    lemma: 'אֱלֹהִים',
    transliteration: 'ʾĕlōhîm',
    gloss: 'God',
    definition: 'the God of Israel; also gods, divine beings.',
    category: 'Deity',
    verses: [
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 17, 18, 20, 21, 22, 24, 25, 26, 27, 28, 29, 31,
    ],
    renderings: ['God'],
  },
  {
    id: 'bara',
    lemma: 'בָּרָא',
    transliteration: 'bārāʾ',
    gloss: 'create',
    definition: 'to create; only God is its subject.',
    category: 'Actions',
    verses: [1, 21, 27],
    renderings: ['wen make'],
  },
  {
    id: 'shamayim',
    lemma: 'שָׁמַיִם',
    transliteration: 'šāmayim',
    gloss: 'heavens, sky',
    definition: 'the sky above the earth, and the heavens where God is.',
    category: 'Places',
    verses: [1, 8, 9, 14, 15, 17, 20, 26, 28, 30],
    renderings: ['heavens', 'sky'],
  },
  {
    id: 'erets',
    lemma: 'אֶרֶץ',
    transliteration: 'ʾereṣ',
    gloss: 'earth, land',
    definition: 'the earth as a whole; a land or country; the ground.',
    category: 'Places',
    verses: [1, 2, 10, 11, 12, 15, 17, 20, 22, 24, 25, 26, 28, 29, 30],
    renderings: ['earth', 'land'],
  },
  {
    id: 'tohu-vavohu',
    lemma: 'תֹהוּ וָבֹהוּ',
    transliteration: 'tōhû wābōhû',
    gloss: 'formless and empty',
    definition: 'without form and empty: the earth before God ordered it.',
    category: 'States',
    verses: [2],
    renderings: [],
  },
  {
    id: 'ruach',
    lemma: 'רוּחַ',
    transliteration: 'rûaḥ',
    gloss: 'Spirit, wind, breath',
    definition: 'wind, breath; the Spirit of God.',
    category: 'Deity',
    verses: [2],
    renderings: ['Spirit'],
    hasNote: true,
  },
  {
    id: 'or',
    lemma: 'אוֹר',
    transliteration: 'ʾôr',
    gloss: 'light',
    definition: 'light, daylight.',
    category: 'Creation',
    verses: [3, 4, 5, 18],
    renderings: ['light'],
  },
  {
    id: 'yom',
    lemma: 'יוֹם',
    transliteration: 'yôm',
    gloss: 'day',
    definition: 'day: the daylight hours, or a whole day of evening and morning.',
    category: 'Time',
    verses: [5, 8, 13, 14, 16, 18, 19, 23, 31],
    renderings: ['day'],
    isGuessed: true,
  },
  {
    id: 'min',
    lemma: 'מִין',
    transliteration: 'mîn',
    gloss: 'kind, species',
    definition: 'kind, species: a group of plants or animals that reproduce together.',
    category: 'Creation',
    verses: [11, 12, 21, 24, 25],
    renderings: ['kine'],
    isGuessed: true,
  },
  {
    id: 'nefesh-chayah',
    lemma: 'נֶפֶשׁ חַיָּה',
    transliteration: 'nepeš ḥayyâ',
    gloss: 'living creature',
    definition: 'living being, creature that breathes.',
    category: 'Animals',
    verses: [20, 21, 24, 30],
    renderings: ['living tings'],
  },
  {
    id: 'barak',
    lemma: 'בָּרַךְ',
    transliteration: 'bārak',
    gloss: 'bless',
    definition: 'to bless: to give good things, fruitfulness and life.',
    category: 'Actions',
    verses: [22, 28],
    renderings: ['bless'],
    isGuessed: true,
  },
  {
    id: 'tselem',
    lemma: 'צֶלֶם',
    transliteration: 'ṣelem',
    gloss: 'image, likeness',
    definition: 'image, likeness; a statue that represents someone.',
    category: 'Concepts',
    verses: [26, 27],
    renderings: ['look jalike'],
    isGuessed: true,
    hasNote: true,
  },
];

/** A text that can be compared with the project: another project or a resource. */
export type ComparativeText = {
  /** The short name, as the "Renderings <short name>" column heading shows it. */
  shortName: string;
  fullName: string;
  type: 'Resource' | 'Project';
  language: string;
  /** The text's renderings for each term, by term id; a term missing here has none. */
  renderings: Readonly<Record<string, readonly string[]>>;
};

export const COMPARATIVE_TEXTS: readonly ComparativeText[] = [
  {
    shortName: 'NIV',
    fullName: 'New International Version',
    type: 'Resource',
    language: 'English',
    renderings: {
      elohim: ['God'],
      bara: ['created'],
      shamayim: ['heavens', 'sky', 'vault'],
      erets: ['earth', 'land', 'ground'],
      'tohu-vavohu': ['formless and empty'],
      ruach: ['Spirit'],
      or: ['light'],
      yom: ['day'],
      min: ['kind', 'kinds'],
      'nefesh-chayah': ['living creatures', 'living thing'],
      barak: ['blessed'],
      tselem: ['image'],
    },
  },
  {
    shortName: 'WEB',
    fullName: 'World English Bible',
    type: 'Resource',
    language: 'English',
    renderings: {
      elohim: ['God'],
      bara: ['created'],
      shamayim: ['heavens', 'sky', 'expanse'],
      erets: ['earth', 'land'],
      'tohu-vavohu': ['formless and empty'],
      ruach: ['Spirit'],
      or: ['light'],
      yom: ['day'],
      min: ['kind', 'kinds'],
      'nefesh-chayah': ['living creatures'],
      barak: ['blessed'],
      tselem: ['image', 'likeness'],
    },
  },
  {
    shortName: 'HPB-BT',
    fullName: 'Hawaiʻi Pidgin Bible — Back Translation',
    type: 'Project',
    language: 'English',
    renderings: {
      elohim: ['God'],
      bara: ['made'],
      shamayim: ['sky'],
      erets: ['ground', 'world'],
      ruach: ['Breath of God'],
      or: ['light', 'brightness'],
      yom: ['day'],
      min: ['family'],
      'nefesh-chayah': ['animals that breathe'],
      barak: ['spoke good words over'],
      tselem: ['picture'],
    },
  },
];

export const BIBLICAL_TERMS_OWNER: BetId = 'biblicalTerms';

/**
 * Where a selected term's occurrences show: listed in a panel beside the project text, or only
 * highlighted in the text, where the bar's Previous and Next and a click on one select it, with the
 * list in the full view alone.
 */
export const OCCURRENCES_PLACE_OPTION: DesignOption = {
  id: 'biblicalTerms.occurrencesPlace',
  label: 'Term occurrences',
  question:
    'Where a selected term’s occurrences show: listed in a panel beside the project text, or only highlighted in the text (step with the bar’s arrows or click one), with the list in the full view only.',
  choices: [
    { value: 'panel', label: 'Panel beside text' },
    { value: 'textOnly', label: 'In the text only' },
  ],
  defaultValue: 'panel',
};

/** Every chapter's terms. */
const ALL_TERMS: readonly BiblicalTerm[] = [
  ...BIBLICAL_TERMS,
  ...EXODUS_1_TERMS,
  ...FIRST_CHRONICLES_29_TERMS,
  ...JOHN_1_TERMS,
];

export function findTerm(termId: string): BiblicalTerm | undefined {
  return ALL_TERMS.find((term) => term.id === termId);
}

/** The chapter a term is in. */
export const termChapter = (term: BiblicalTerm) => ({
  book: term.book ?? COMBINED_BOOK,
  chapter: term.chapter ?? COMBINED_CHAPTER,
});

/** Whether a term is Genesis 1's, the only chapter with comments in this sketch. */
export const isGenesisTerm = (term: BiblicalTerm) => {
  const { book, chapter } = termChapter(term);
  return book === COMBINED_BOOK && chapter === COMBINED_CHAPTER;
};

/** The terms of a chapter; none for a chapter with no sample terms. */
export function termsInChapter(book: string, chapter: number): readonly BiblicalTerm[] {
  return ALL_TERMS.filter((term) => {
    const where = termChapter(term);
    return where.book === book && where.chapter === chapter;
  });
}

/**
 * A term and the same lemma's terms in the other chapters with sample data, in canonical order: the
 * term across all books.
 */
export function termCounterparts(term: BiblicalTerm): readonly BiblicalTerm[] {
  return ALL_TERMS.filter((candidate) => candidate.lemma === term.lemma);
}

/** Every book's terms, one per lemma (its first in canonical order), for All books. */
export function termsInAllBooks(): readonly BiblicalTerm[] {
  return ALL_TERMS.filter((term) => termCounterparts(term)[0] === term);
}

/** The terms of a book, in its chapters' order; none for a book with no sample terms. */
export function termsInBook(book: string): readonly BiblicalTerm[] {
  return ALL_TERMS.filter((term) => termChapter(term).book === book);
}

/** The `lang` and `dir` to write a term's lemma with: Greek left to right, Hebrew right to left. */
export const termScript = (term: BiblicalTerm | undefined): { lang: string; dir: 'ltr' | 'rtl' } =>
  term && termChapter(term).book === 'JHN'
    ? { lang: 'grc', dir: 'ltr' }
    : { lang: 'hbo', dir: 'rtl' };

// #region matching

function renderingPattern(rendering: string): RegExp {
  const words = rendering
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`(?<![\\p{L}\\p{M}])${words.join('\\s+')}(?![\\p{L}\\p{M}])`, 'giu');
}

/** Where the renderings occur in a verse, in order and without overlaps. */
export function findRenderings(
  text: string,
  renderings: readonly string[],
): { start: number; end: number }[] {
  const spans: { start: number; end: number }[] = [];
  renderings.forEach((rendering) => {
    if (!rendering.trim()) return;
    Array.from(text.matchAll(renderingPattern(rendering))).forEach((match) =>
      spans.push({ start: match.index, end: match.index + match[0].length }),
    );
  });
  spans.sort((a, b) => a.start - b.start);
  let end = 0;
  return spans.filter((span) => {
    if (span.start < end) return false;
    end = span.end;
    return true;
  });
}

// #endregion

// #region store

export type OccurrenceStatus = 'found' | 'missing' | 'denied';

/** One change to a term's renderings, as Renderings history lists it. */
export type RenderingsHistoryRow = {
  /** `YYYY-MM-DD HH:mm`. */
  date: string;
  user: string;
  termId: string;
  /** The renderings after the change, joined with `; `. */
  renderings: string;
  why: string;
};

const SAMPLE_HISTORY: readonly RenderingsHistoryRow[] = [
  {
    date: '2026-11-30 09:12',
    user: 'Ana',
    termId: 'ruach',
    renderings: 'Spirit',
    why: 'Agreed with the consultant: the Spirit of God here, not a wind.',
  },
  {
    date: '2026-11-02 15:40',
    user: 'Ben',
    termId: 'ruach',
    renderings: 'wind',
    why: '',
  },
];

/** Now as Renderings history shows dates. */
function historyDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

type TermsState = {
  renderings: Readonly<Record<string, readonly string[]>>;
  guessedTermIds: readonly string[];
  /** `termId:verse` of each verse denied as not needing its term. */
  denied: readonly string[];
  /** Each term's description, from Edit renderings. */
  descriptions: Readonly<Record<string, string>>;
  /** Changes to renderings, newest first. */
  history: readonly RenderingsHistoryRow[];
};

export type TermsSnapshot = TermsState & {
  canUndo: boolean;
  canRedo: boolean;
  /** Words selected in one of the occurrences' verses, ready for Add rendering. */
  pendingRendering: string;
};

function initialState(): TermsState {
  return {
    renderings: Object.fromEntries(ALL_TERMS.map((term) => [term.id, term.renderings])),
    guessedTermIds: ALL_TERMS.filter((term) => term.isGuessed).map((term) => term.id),
    denied: [],
    descriptions: {},
    history: SAMPLE_HISTORY,
  };
}

let state = initialState();
let undoStack: TermsState[] = [];
let redoStack: TermsState[] = [];
let pendingRendering = '';
let snapshot: TermsSnapshot = makeSnapshot();
const listeners = new Set<() => void>();

function makeSnapshot(): TermsSnapshot {
  return {
    ...state,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    pendingRendering,
  };
}

function publish() {
  snapshot = makeSnapshot();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** An undoable change to the renderings or denials. */
function change(next: TermsState) {
  undoStack = [...undoStack, state];
  redoStack = [];
  state = next;
  publish();
}

export const termsStore = {
  /**
   * Edit renderings' Save changes. Changing the renderings or approving clears the term's guessed
   * state, and a change to the renderings is added to Renderings history with its reason.
   */
  saveRenderings(
    termId: string,
    edit: { renderings: readonly string[]; description: string; isApproved: boolean; why: string },
  ) {
    const before = state.renderings[termId] ?? [];
    const isRenderingsChanged = before.join('\n') !== edit.renderings.join('\n');
    const isStillGuessed =
      state.guessedTermIds.includes(termId) && !edit.isApproved && !isRenderingsChanged;
    change({
      ...state,
      renderings: { ...state.renderings, [termId]: edit.renderings },
      guessedTermIds: isStillGuessed
        ? state.guessedTermIds
        : state.guessedTermIds.filter((id) => id !== termId),
      descriptions: { ...state.descriptions, [termId]: edit.description },
      history: isRenderingsChanged
        ? [
            {
              date: historyDate(new Date()),
              user: 'You',
              termId,
              renderings: edit.renderings.join('; '),
              why: edit.why,
            },
            ...state.history,
          ]
        : state.history,
    });
  },
  /** Renderings history's Revert: back to an earlier row's renderings, recorded as a change. */
  revertRenderings(row: RenderingsHistoryRow) {
    const renderings = row.renderings ? row.renderings.split('; ') : [];
    change({
      ...state,
      renderings: { ...state.renderings, [row.termId]: renderings },
      guessedTermIds: state.guessedTermIds.filter((id) => id !== row.termId),
      history: [
        {
          date: historyDate(new Date()),
          user: 'You',
          termId: row.termId,
          renderings: row.renderings,
          why: `Reverted change made by ${row.user} on ${row.date}`,
        },
        ...state.history,
      ],
    });
  },
  addRendering(termId: string, rendering: string) {
    change({
      ...state,
      renderings: {
        ...state.renderings,
        [termId]: [...(state.renderings[termId] ?? []), rendering],
      },
      guessedTermIds: state.guessedTermIds.filter((id) => id !== termId),
    });
  },
  /** Approve guessed renderings in selected terms: the term's guesses become its renderings. */
  approveGuesses(termId: string) {
    if (!state.guessedTermIds.includes(termId)) return;
    change({ ...state, guessedTermIds: state.guessedTermIds.filter((id) => id !== termId) });
  },
  toggleDenied(termId: string, verse: number) {
    const key = `${termId}:${verse}`;
    change({
      ...state,
      denied: state.denied.includes(key)
        ? state.denied.filter((denied) => denied !== key)
        : [...state.denied, key],
    });
  },
  undo() {
    const previous = undoStack.at(-1);
    if (!previous) return;
    undoStack = undoStack.slice(0, -1);
    redoStack = [...redoStack, state];
    state = previous;
    publish();
  },
  redo() {
    const next = redoStack.at(-1);
    if (!next) return;
    redoStack = redoStack.slice(0, -1);
    undoStack = [...undoStack, state];
    state = next;
    publish();
  },
  setPendingRendering(text: string) {
    if (text === pendingRendering) return;
    pendingRendering = text;
    publish();
  },
};

export function useTermsStore(): TermsSnapshot {
  return useSyncExternalStore(subscribe, () => snapshot);
}

// #endregion

/** Found when a rendering is in the verse; otherwise denied or missing. */
export function occurrenceStatus(
  snap: TermsSnapshot,
  termId: string,
  verse: number,
  verseText: string,
): OccurrenceStatus {
  if (findRenderings(verseText, snap.renderings[termId] ?? []).length > 0) return 'found';
  return snap.denied.includes(`${termId}:${verse}`) ? 'denied' : 'missing';
}

/**
 * One occurrence of a term in the chapter: each rendering found in a verse (`start` and `end` in
 * the verse's text), or the verse itself when none is found there (missing, or denied).
 */
export type TermOccurrence = {
  verse: number;
  status: OccurrenceStatus;
  start?: number;
  end?: number;
};

/** A term's occurrences in its verses' order, each found rendering on its own. */
export function termOccurrences(
  snap: TermsSnapshot,
  term: BiblicalTerm,
  verses: readonly string[],
): TermOccurrence[] {
  const renderings = snap.renderings[term.id] ?? [];
  return term.verses.flatMap((verse) => {
    const text = verses[verse - 1] ?? '';
    const spans = findRenderings(text, renderings);
    if (spans.length > 0)
      return spans.map((span) => ({ verse, status: 'found' as const, ...span }));
    return [{ verse, status: occurrenceStatus(snap, term.id, verse, text) }];
  });
}

/**
 * A term's occurrences (as {@link termOccurrences} lists them, so a verse with a rendering twice
 * counts twice) found or denied, out of all of them, and those denied. Counted the same way as the
 * occurrences listed and stepped through, so the list's count and the occurrences' agree.
 */
export function termCounts(
  snap: TermsSnapshot,
  term: BiblicalTerm,
  verses: readonly string[],
): { ok: number; all: number; denied: number } {
  const statuses = termOccurrences(snap, term, verses).map((occurrence) => occurrence.status);
  return {
    ok: statuses.filter((status) => status !== 'missing').length,
    all: statuses.length,
    denied: statuses.filter((status) => status === 'denied').length,
  };
}

/**
 * The counts of the terms listed together, summed: one term in its chapter, or a lemma's terms in
 * every book. The terms list and the occurrences' header both count with it.
 */
export function sumOfTermCounts(
  snap: TermsSnapshot,
  terms: readonly BiblicalTerm[],
  draftOf: (book: string, chapter: number) => readonly string[],
): { ok: number; all: number; denied: number } {
  return terms
    .map((each) =>
      termCounts(snap, each, draftOf(termChapter(each).book, termChapter(each).chapter)),
    )
    .reduce(
      (sum, counts) => ({
        ok: sum.ok + counts.ok,
        all: sum.all + counts.all,
        denied: sum.denied + counts.denied,
      }),
      { ok: 0, all: 0, denied: 0 },
    );
}

/**
 * Opens Comments on a verse of the chapter: its comments when it has threads (the first unresolved
 * one, if any), otherwise a new comment on `anchorText` started with `draft`.
 */
export function openVerseComments(
  summaries: readonly CommentThreadSummary[],
  verse: number,
  newComment: { anchorText?: string; draft?: string },
) {
  const threads = threadsOnVerse(summaries, COMBINED_CHAPTER, verse);
  if (threads.length > 0) {
    const thread = threads.find((candidate) => !candidate.isResolved) ?? threads[0];
    requestComments({
      kind: 'show',
      chapter: COMBINED_CHAPTER,
      verse,
      threadId: thread.id,
      returnTo: { tabId: 'combined-biblical-terms-tab', label: 'Biblical terms' },
    });
    return;
  }
  requestComments({
    kind: 'new',
    chapter: COMBINED_CHAPTER,
    verse,
    ...newComment,
    returnTo: { tabId: 'combined-biblical-terms-tab', label: 'Biblical terms' },
  });
}
