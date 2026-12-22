/**
 * The Checking Assistant tab's state. The tab owns one store for as long as it is mounted (a dock
 * tab stays mounted while hidden), and the question the tab puts under a verse in the project
 * editor subscribes to the same store, so an answer given in either place shows in both.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { setOtherDraftVerse, useOtherDraftVerses } from '../combined-chapter-editing';
import { useCombinedEditor } from '../combined-editor.context';
import { markProjectChanged } from '../combined-project-changes';
import { otherDraftedChapter } from '../combined-text.data';
import {
  ALL_RESULTS,
  type BasicCheckId,
  type CheckingResult,
  type ConfigureSectionId,
  INITIAL_ENABLED_CHECKS,
  OTHER_CHAPTER_FINDINGS,
  resultPlace,
  SETUP_ISSUES,
} from './checking-assistant-results.data';

/** The three answers a result takes, as in Paratext 9's Basic checks. */
export type ResultAnswer = 'notSure' | 'textIsCorrect' | 'needsChanging';

/** What putting a change back undoes. */
type ChangeUndo =
  | { kind: 'allow'; key: string }
  | { kind: 'check'; check: BasicCheckId; wasEnabled: boolean }
  | { kind: 'setup'; issueId: string };

export type CheckingChange = { id: number; what: string; undo: ChangeUndo; isPutBack: boolean };

export type CheckingState = {
  answers: Partial<Record<string, ResultAnswer>>;
  /** Results answered "No, only here": the rule stays as it is. */
  onlyHere: Partial<Record<string, boolean>>;
  /** Items allowed everywhere from a result (`BasicFinding['allow']['key']`). */
  allowed: readonly string[];
  enabledChecks: readonly BasicCheckId[];
  /** Setup issues decided, by issue id, to the chosen option id. */
  setupAnswers: Partial<Record<string, string>>;
  /** Checks waiting on a setup issue run anyway. */
  isRunAnyway: boolean;
  /** The Basic results or Meaning tile pressed, or neither. */
  kindFilter: 'all' | CheckingResult['kind'];
  scope: 'chapter' | 'book';
  /**
   * Answered results the user reopened from the list. An answered result shows collapsed and faint
   * in its place, unless it is reopened and open in the editor; answering it again collapses it.
   */
  reopened: readonly string[];
  /** Answered results go into a collapsed "Answered" section at the end of the list. */
  isAnsweredHidden: boolean;
  /** The "Answered" section is expanded. */
  isAnsweredOpen: boolean;
  /** Fixes applied from a result, with the verse text before, for Undo. */
  appliedFixes: Partial<Record<string, { verse: number; before: string }>>;
  changes: readonly CheckingChange[];
  configure: { isOpen: boolean; section: ConfigureSectionId };
};

const INITIAL_STATE: CheckingState = {
  answers: {},
  onlyHere: {},
  allowed: [],
  enabledChecks: INITIAL_ENABLED_CHECKS,
  setupAnswers: {},
  isRunAnyway: false,
  kindFilter: 'all',
  scope: 'chapter',
  reopened: [],
  isAnsweredHidden: false,
  isAnsweredOpen: false,
  appliedFixes: {},
  changes: [],
  configure: { isOpen: false, section: 'issues' },
};

export type CheckingStore = {
  get: () => CheckingState;
  update: (change: (state: CheckingState) => CheckingState) => void;
  subscribe: (listener: () => void) => () => void;
};

/** The parts of the checking state kept in the project; the rest is how the list is shown. */
const PROJECT_DATA_KEYS = [
  'answers',
  'onlyHere',
  'allowed',
  'enabledChecks',
  'setupAnswers',
] as const satisfies readonly (keyof CheckingState)[];

export function createCheckingStore(): CheckingStore {
  let state = INITIAL_STATE;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    update: (change) => {
      const before = state;
      state = change(state);
      listeners.forEach((listener) => listener());
      if (PROJECT_DATA_KEYS.some((key) => state[key] !== before[key])) markProjectChanged();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function useCheckingState(store: CheckingStore): CheckingState {
  return useSyncExternalStore(store.subscribe, store.get);
}

let mountedStore: CheckingStore | undefined;
const mountedStoreListeners = new Set<() => void>();

/**
 * For the Checking Assistant tab: the store it owns while mounted, so other tabs read and answer
 * the same results. Pass `undefined` when the tab unmounts.
 */
export function publishMountedCheckingStore(store: CheckingStore | undefined) {
  mountedStore = store;
  mountedStoreListeners.forEach((listener) => listener());
}

function subscribeToMountedStore(listener: () => void) {
  mountedStoreListeners.add(listener);
  return () => {
    mountedStoreListeners.delete(listener);
  };
}

/** The Checking Assistant tab's store while the tab is mounted, otherwise `undefined`. */
export function useMountedCheckingStore(): CheckingStore | undefined {
  return useSyncExternalStore(subscribeToMountedStore, () => mountedStore);
}

/** Records a change for "Changes to checking", newest first. */
export function withChange(
  state: CheckingState,
  what: string,
  undo: ChangeUndo,
): Pick<CheckingState, 'changes'> {
  const id = (state.changes[0]?.id ?? 0) + 1;
  return { changes: [{ id, what, undo, isPutBack: false }, ...state.changes] };
}

/** Puts a logged change back. */
export function putBack(state: CheckingState, changeId: number): CheckingState {
  const change = state.changes.find((entry) => entry.id === changeId);
  if (!change || change.isPutBack) return state;
  const changes = state.changes.map((entry) =>
    entry.id === changeId ? { ...entry, isPutBack: true } : entry,
  );
  const { undo } = change;
  if (undo.kind === 'allow')
    return { ...state, changes, allowed: state.allowed.filter((key) => key !== undo.key) };
  if (undo.kind === 'check')
    return {
      ...state,
      changes,
      enabledChecks: undo.wasEnabled
        ? [...state.enabledChecks, undo.check]
        : state.enabledChecks.filter((id) => id !== undo.check),
    };
  return { ...state, changes, setupAnswers: withoutKey(state.setupAnswers, undo.issueId) };
}

/** A copy of `record` without `key`. */
export function withoutKey<T>(
  record: Partial<Record<string, T>>,
  key: string,
): Partial<Record<string, T>> {
  return Object.fromEntries(Object.entries(record).filter(([entryKey]) => entryKey !== key));
}

export function isOpenResult(state: CheckingState, id: string): boolean {
  const answer = state.answers[id];
  return !answer || answer === 'notSure';
}

/** Setup issues not decided yet. */
export function openSetupIssues(state: CheckingState) {
  return SETUP_ISSUES.filter((issue) => !state.setupAnswers[issue.id]);
}

/** Checks that are on but wait for an open setup issue. */
export function waitingChecks(state: CheckingState): BasicCheckId[] {
  if (state.isRunAnyway) return [];
  return openSetupIssues(state)
    .map((issue) => issue.waitingCheck)
    .filter((id) => state.enabledChecks.includes(id));
}

/** The results the checks find in the current text, before the tiles' filter. */
export function currentResults(verses: readonly string[], state: CheckingState): CheckingResult[] {
  const waiting = waitingChecks(state);
  return ALL_RESULTS.filter((result) => {
    if (result.kind === 'meaning') return true;
    return (
      state.enabledChecks.includes(result.check) &&
      !waiting.includes(result.check) &&
      !state.allowed.includes(result.allow.key) &&
      result.isFoundIn(verses[result.verse - 1] ?? '')
    );
  });
}

/**
 * What the Basic checks find in a drafted chapter other than Genesis 1 (`verses`, its text as
 * edited), before the tiles' filter. The AI checks have not run there, so it has no questions.
 */
export function otherChapterResults(
  book: string,
  chapter: number,
  verses: readonly string[],
  state: CheckingState,
): CheckingResult[] {
  const waiting = waitingChecks(state);
  return OTHER_CHAPTER_FINDINGS.filter(
    (finding) =>
      finding.place?.book === book &&
      finding.place.chapter === chapter &&
      state.enabledChecks.includes(finding.check) &&
      !waiting.includes(finding.check) &&
      !state.allowed.includes(finding.allow.key) &&
      finding.isFoundIn(verses[finding.verse - 1] ?? ''),
  );
}

export type CheckingLists = {
  /** Every result found, before the tiles' filter. */
  all: CheckingResult[];
  /** Every result found, after the tiles' filter: answered ones stay in their place. */
  shown: CheckingResult[];
  openBasicCount: number;
  openMeaningCount: number;
};

/**
 * The drafted chapter other than Genesis 1 the editor shows (Exodus 1, John 1), with its text as
 * edited; undefined in Genesis 1 and in chapters with no draft.
 */
export function useOtherCheckedChapter() {
  const { location } = useCombinedEditor();
  const draft = otherDraftedChapter(location.book, location.chapter);
  const verses = useOtherDraftVerses(location.book, location.chapter, draft?.verses);
  return useMemo(
    () => (verses ? { book: location.book, chapter: location.chapter, verses } : undefined),
    [location.book, location.chapter, verses],
  );
}

/** A result's verse text, and how to change it, in whichever chapter the result is in. */
export function useResultVerse(result: CheckingResult | undefined) {
  const { verses, setVerseText } = useCombinedEditor();
  const place = result ? resultPlace(result) : undefined;
  const otherDraft = place ? otherDraftedChapter(place.book, place.chapter) : undefined;
  const otherVerses = useOtherDraftVerses(
    place?.book ?? '',
    place?.chapter ?? 0,
    otherDraft?.verses,
  );
  const verse = result?.verse ?? 0;
  return {
    text: (place ? otherVerses : verses)?.[verse - 1] ?? '',
    setText: (atVerse: number, text: string) => {
      if (place) setOtherDraftVerse(place.book, place.chapter, atVerse, text);
      else setVerseText(atVerse, text);
    },
  };
}

/**
 * The tab's lists, in reading order, for the chapter the editor shows: Exodus 1 and John 1 have
 * their own Basic results (the AI checks have not run there); every other chapter shows Genesis
 * 1's.
 */
export function useCheckingLists(store: CheckingStore): CheckingLists {
  const { verses } = useCombinedEditor();
  const state = useCheckingState(store);
  const other = useOtherCheckedChapter();
  return useMemo(() => {
    const all = other
      ? otherChapterResults(other.book, other.chapter, other.verses, state)
      : currentResults(verses, state);
    const shown = all.filter(
      (result) => state.kindFilter === 'all' || result.kind === state.kindFilter,
    );
    const countOpen = (kind: CheckingResult['kind']) =>
      all.filter((result) => result.kind === kind && isOpenResult(state, result.id)).length;
    return {
      all,
      shown,
      openBasicCount: countOpen('basic'),
      openMeaningCount: countOpen('meaning'),
    };
  }, [verses, state, other]);
}
