/**
 * State the Exegetical research bet's two tabs share: the Source Language Tools (column 1) and the
 * Dictionary (column 3) are separate dock tabs, so the word clicked in one reaches the other
 * through this small external store rather than through React context.
 */
import { useSyncExternalStore } from 'react';
import type { WordLocation } from './exegetical-hebrew.data';

/** Which occurrences of a sense the project window lists. */
export type OccurrenceScope = 'chapter' | 'all';

export type ExegeticalState = {
  /** The word whose entry the Dictionary shows. */
  selectedWord: WordLocation | undefined;
  occurrenceScope: OccurrenceScope;
};

// Opens on בָּרָא "created" in GEN 1:1, so the Dictionary has an entry to show from the start.
let state: ExegeticalState = {
  selectedWord: { verse: 1, index: 1 },
  occurrenceScope: 'chapter',
};
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function update(change: Partial<ExegeticalState>) {
  state = { ...state, ...change };
  listeners.forEach((listener) => listener());
}

export function useExegeticalState(): ExegeticalState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  );
}

export function selectWord(selectedWord: WordLocation) {
  update({ selectedWord });
}

export function setOccurrenceScope(occurrenceScope: OccurrenceScope) {
  update({ occurrenceScope });
}

/**
 * How the Dictionary writes a Hebrew word, in its tab and in the project editor's bar: in Hebrew,
 * transliterated, or both.
 */
export type WordScript = 'original' | 'transliteration' | 'both';

export const WORD_SCRIPTS: readonly { id: WordScript; label: string }[] = [
  { id: 'original', label: 'Original' },
  { id: 'transliteration', label: 'Transliteration' },
  { id: 'both', label: 'Both' },
];

let wordScript: WordScript = 'both';
const wordScriptListeners = new Set<() => void>();

function subscribeToWordScript(listener: () => void) {
  wordScriptListeners.add(listener);
  return () => {
    wordScriptListeners.delete(listener);
  };
}

export function setWordScript(next: WordScript) {
  wordScript = next;
  wordScriptListeners.forEach((listener) => listener());
}

export function useWordScript() {
  return useSyncExternalStore(subscribeToWordScript, () => wordScript);
}
