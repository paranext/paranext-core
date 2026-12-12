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

export type BiblicalTerm = {
  id: string;
  /** The Hebrew lemma, shown right to left. */
  lemma: string;
  gloss: string;
  category: string;
  /** Verses of Genesis 1 where the source text has the term. */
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
    gloss: 'God',
    category: 'Deity',
    verses: [
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 17, 18, 20, 21, 22, 24, 25, 26, 27, 28, 29, 31,
    ],
    renderings: ['God'],
  },
  {
    id: 'bara',
    lemma: 'בָּרָא',
    gloss: 'create',
    category: 'Actions',
    verses: [1, 21, 27],
    renderings: ['created'],
  },
  {
    id: 'shamayim',
    lemma: 'שָׁמַיִם',
    gloss: 'heavens, sky',
    category: 'Places',
    verses: [1, 8, 9, 14, 15, 17, 20, 26, 28, 30],
    renderings: ['heavens', 'sky'],
  },
  {
    id: 'erets',
    lemma: 'אֶרֶץ',
    gloss: 'earth, land',
    category: 'Places',
    verses: [1, 2, 10, 11, 12, 15, 17, 20, 22, 24, 25, 26, 28, 29, 30],
    renderings: ['earth', 'land'],
  },
  {
    id: 'tohu-vavohu',
    lemma: 'תֹהוּ וָבֹהוּ',
    gloss: 'formless and empty',
    category: 'States',
    verses: [2],
    renderings: [],
  },
  {
    id: 'ruach',
    lemma: 'רוּחַ',
    gloss: 'Spirit, wind, breath',
    category: 'Deity',
    verses: [2],
    renderings: ['Spirit'],
    hasNote: true,
  },
  {
    id: 'or',
    lemma: 'אוֹר',
    gloss: 'light',
    category: 'Creation',
    verses: [3, 4, 5, 18],
    renderings: ['light'],
  },
  {
    id: 'yom',
    lemma: 'יוֹם',
    gloss: 'day',
    category: 'Time',
    verses: [5, 8, 13, 14, 16, 18, 19, 23, 31],
    renderings: ['day'],
  },
  {
    id: 'min',
    lemma: 'מִין',
    gloss: 'kind, species',
    category: 'Creation',
    verses: [11, 12, 21, 24, 25],
    renderings: ['kind', 'kinds'],
    isGuessed: true,
  },
  {
    id: 'nefesh-chayah',
    lemma: 'נֶפֶשׁ חַיָּה',
    gloss: 'living creature',
    category: 'Animals',
    verses: [20, 21, 24, 30],
    renderings: ['living creatures'],
  },
  {
    id: 'barak',
    lemma: 'בָּרַךְ',
    gloss: 'bless',
    category: 'Actions',
    verses: [22, 28],
    renderings: ['blessed'],
  },
  {
    id: 'tselem',
    lemma: 'צֶלֶם',
    gloss: 'image, likeness',
    category: 'Concepts',
    verses: [26, 27],
    renderings: ['image'],
    hasNote: true,
  },
];

export const BIBLICAL_TERMS_OWNER: BetId = 'biblicalTerms';

export function findTerm(termId: string): BiblicalTerm | undefined {
  return BIBLICAL_TERMS.find((term) => term.id === termId);
}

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

type TermsState = {
  renderings: Readonly<Record<string, readonly string[]>>;
  guessedTermIds: readonly string[];
  /** `termId:verse` of each verse denied as not needing its term. */
  denied: readonly string[];
};

export type TermsSnapshot = TermsState & {
  canUndo: boolean;
  canRedo: boolean;
  /** Words selected in one of the occurrences' verses, ready for Add rendering. */
  pendingRendering: string;
};

function initialState(): TermsState {
  return {
    renderings: Object.fromEntries(BIBLICAL_TERMS.map((term) => [term.id, term.renderings])),
    guessedTermIds: BIBLICAL_TERMS.filter((term) => term.isGuessed).map((term) => term.id),
    denied: [],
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

/** Verses with a rendering or denied, out of all the term's verses. */
export function termCounts(
  snap: TermsSnapshot,
  term: BiblicalTerm,
  verses: readonly string[],
): { ok: number; all: number; denied: number } {
  const statuses = term.verses.map((verse) =>
    occurrenceStatus(snap, term.id, verse, verses[verse - 1] ?? ''),
  );
  return {
    ok: statuses.filter((status) => status !== 'missing').length,
    all: term.verses.length,
    denied: statuses.filter((status) => status === 'denied').length,
  };
}
