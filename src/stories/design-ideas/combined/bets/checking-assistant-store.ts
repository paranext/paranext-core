/**
 * The Checking Assistant tab's state. The tab owns one store for as long as it is mounted (a dock
 * tab stays mounted while hidden), and the question the tab puts under a verse in the project
 * editor subscribes to the same store, so an answer given in either place shows in both.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { useCombinedEditor } from '../combined-editor.context';
import {
  ALL_RESULTS,
  type BasicCheckId,
  type CheckingResult,
  type ConfigureSectionId,
  INITIAL_ENABLED_CHECKS,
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

export function createCheckingStore(): CheckingStore {
  let state = INITIAL_STATE;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    update: (change) => {
      state = change(state);
      listeners.forEach((listener) => listener());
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

export type CheckingLists = {
  /** Every result found, before the tiles' filter. */
  all: CheckingResult[];
  /** Every result found, after the tiles' filter: answered ones stay in their place. */
  shown: CheckingResult[];
  openBasicCount: number;
  openMeaningCount: number;
};

/** The tab's lists, in reading order. */
export function useCheckingLists(store: CheckingStore): CheckingLists {
  const { verses } = useCombinedEditor();
  const state = useCheckingState(store);
  return useMemo(() => {
    const all = currentResults(verses, state);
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
  }, [verses, state]);
}
