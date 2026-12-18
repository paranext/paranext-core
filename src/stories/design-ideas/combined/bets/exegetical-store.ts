/**
 * State the Exegetical research bet's two tabs share: the Source Language Tools (column 1) and the
 * Dictionary (column 3) are separate dock tabs, so the word clicked in one reaches the other
 * through this small external store rather than through React context.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { useCombinedEditor } from '../combined-editor.context';
import { COMBINED_BOOK, COMBINED_CHAPTER } from '../combined-text.data';
import { SOURCE_VERSES, type WordLocation } from './exegetical-hebrew.data';

/** Which occurrences of a sense the project window lists. */
export type OccurrenceScope = 'chapter' | 'all';

export type ExegeticalState = {
  /**
   * The word whose entry the Dictionary shows. It is in the editor's current verse, and undefined
   * when that verse has no tagged words.
   */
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

export function selectWord(selectedWord: WordLocation | undefined) {
  update({ selectedWord });
}

/**
 * The word to show when the editor moves to `verse`: the same entry's first word there if the verse
 * has it (so a sense's occurrences stay listed while the editor steps through them), else the
 * verse's first word with an entry; undefined when the verse has no tagged words.
 */
function wordInVerse(verse: number | undefined, current: WordLocation | undefined) {
  const words = SOURCE_VERSES.find((candidate) => candidate.verse === verse)?.words;
  if (verse === undefined || !words) return undefined;
  const lemmaId = current
    ? SOURCE_VERSES.find((candidate) => candidate.verse === current.verse)?.words[current.index]
        ?.lemmaId
    : undefined;
  const sameEntry = lemmaId ? words.findIndex((word) => word.lemmaId === lemmaId) : -1;
  const index = sameEntry >= 0 ? sameEntry : words.findIndex((word) => !!word.lemmaId);
  return index >= 0 ? { verse, index } : undefined;
}

/**
 * Keeps the selected word in the editor's current verse, however the verse changes: a click in the
 * text, the caret, the reference control and its keys, or a sense's occurrences. Every tab that
 * shows the selected word calls this, so whichever is mounted keeps it current; a tab mounted later
 * catches up on mount.
 *
 * It reacts to the verse only, not to the selected word: a word clicked in the Source Language
 * Tools is selected before the editor moves to its verse, and must not be undone in between.
 */
export function useFollowEditorVerse() {
  const { location } = useCombinedEditor();
  const verse =
    location.book === COMBINED_BOOK && location.chapter === COMBINED_CHAPTER
      ? location.verse
      : undefined;
  useEffect(() => {
    const current = state.selectedWord;
    if (current && current.verse === verse) return;
    const next = wordInVerse(verse, current);
    if (next?.verse !== current?.verse || next?.index !== current?.index)
      update({ selectedWord: next });
  }, [verse]);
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
