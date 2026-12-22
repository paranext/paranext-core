/**
 * State the Exegetical research bet's two tabs share: the Source Language Tools (column 1) and the
 * Dictionary (column 3) are separate dock tabs, so the word clicked in one reaches the other
 * through this small external store rather than through React context.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useCombinedEditor } from '../combined-editor.context';
import {
  type ChapterKey,
  isSameChapter,
  sourceVerse,
  wordAt,
  type WordLocation,
} from './exegetical-chapters';

/** Which occurrences of a sense the project window lists. */
export type OccurrenceScope = 'chapter' | 'all';

/**
 * Where the Dictionary's occurrences drawer (the Occurrences option's Drawer over the list) lists
 * them from: the editor's verse, chapter or book, or every book.
 */
export type DrawerRange = 'verse' | 'chapter' | 'book' | 'all';

export type ExegeticalState = {
  /**
   * The word whose entry the Dictionary shows. It follows the editor's current verse (see
   * {@link useFollowEditorVerse}); undefined when that verse has no tagged words.
   */
  selectedWord: WordLocation | undefined;
  occurrenceScope: OccurrenceScope;
  drawerRange: DrawerRange;
};

// Opens on בָּרָא "created" in GEN 1:1, so the Dictionary has an entry to show from the start.
let state: ExegeticalState = {
  selectedWord: { book: 'GEN', chapter: 1, verse: 1, index: 1 },
  occurrenceScope: 'chapter',
  drawerRange: 'chapter',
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

/** A verse of a chapter, as the editor shows it. */
type VerseKey = ChapterKey & { verse: number };

/**
 * The word to show when the editor moves to `verse`: the same entry's first word there if the verse
 * has it, else the verse's first word with an entry; undefined when the verse has no tagged words.
 */
function wordInVerse(verse: VerseKey, current: WordLocation | undefined) {
  const words = sourceVerse(verse)?.words;
  if (!words) return undefined;
  const lemmaId = wordAt(current)?.lemmaId;
  const sameEntry = lemmaId ? words.findIndex((word) => word.lemmaId === lemmaId) : -1;
  const index = sameEntry >= 0 ? sameEntry : words.findIndex((word) => !!word.lemmaId);
  return index >= 0 ? { ...verse, index } : undefined;
}

const isSameVerse = (a: VerseKey | undefined, b: VerseKey | undefined) =>
  isSameChapter(a, b) && a?.verse === b?.verse;

/**
 * Keeps the selected word in the editor's current verse, however the verse changes: a click in the
 * text, the caret, the reference control and its keys, or a sense's occurrences. Every tab that
 * shows the selected word calls this, so whichever is mounted keeps it current; a tab mounted later
 * catches up on mount.
 *
 * While the Dictionary lists an entry's occurrences, the entry stays: its word in the new verse is
 * selected if the verse has it, and otherwise the word stays where it was, so the list stays open.
 *
 * It reacts to the verse only, not to the selected word: a word clicked in the Source Language
 * Tools is selected before the editor moves to its verse, and must not be undone in between.
 */
export function useFollowEditorVerse() {
  const { location, highlight } = useCombinedEditor();
  const isListing = highlight?.owner === 'exegetical';
  const isListingRef = useRef(isListing);
  isListingRef.current = isListing;
  const { book, chapter, verse } = location;
  useEffect(() => {
    const current = state.selectedWord;
    const here = { book, chapter, verse };
    if (isSameVerse(current, here)) return;
    const next = wordInVerse(here, current);
    if (isListingRef.current && wordAt(next)?.lemmaId !== wordAt(current)?.lemmaId) return;
    if (!isSameVerse(next, current) || next?.index !== current?.index)
      update({ selectedWord: next });
  }, [book, chapter, verse]);
}

export function setOccurrenceScope(occurrenceScope: OccurrenceScope) {
  update({ occurrenceScope });
}

export function setDrawerRange(drawerRange: DrawerRange) {
  update({ drawerRange });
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
