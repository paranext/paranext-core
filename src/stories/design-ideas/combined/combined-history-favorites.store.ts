/**
 * The places saved as favorites in the title bar's history menu, kept in `localStorage` so they
 * survive a reload, like the other choices the combined window remembers.
 */
import type { SerializedVerseRef } from '@sillsdev/scripture';
import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'combined-designs.historyFavorites';

function isVerseRef(value: unknown): value is SerializedVerseRef {
  if (!value || typeof value !== 'object') return false;
  const record: Partial<Record<keyof SerializedVerseRef, unknown>> = value;
  return (
    typeof record.book === 'string' &&
    typeof record.chapterNum === 'number' &&
    typeof record.verseNum === 'number'
  );
}

function readStoredFavorites(): readonly SerializedVerseRef[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(stored)
      ? stored
          .filter(isVerseRef)
          .map(({ book, chapterNum, verseNum }) => ({ book, chapterNum, verseNum }))
      : [];
  } catch {
    // Storage can be unavailable (a sandboxed frame), or hold something unreadable; the list
    // starts empty then.
    return [];
  }
}

let favorites: readonly SerializedVerseRef[] = readStoredFavorites();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useHistoryFavorites(): readonly SerializedVerseRef[] {
  return useSyncExternalStore(subscribe, () => favorites);
}

export function setHistoryFavorites(next: SerializedVerseRef[]) {
  favorites = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Without storage the favorites still hold until the page reloads.
  }
  listeners.forEach((listener) => listener());
}

/**
 * Gives a story favorites to show the first time it opens: `seed` becomes the list only while no
 * list was ever saved, so favorites the reviewer changed are kept.
 */
export function seedHistoryFavorites(seed: SerializedVerseRef[]) {
  let hasSaved = favorites.length > 0;
  try {
    hasSaved ||= typeof window.localStorage.getItem(STORAGE_KEY) === 'string';
  } catch {
    // Without storage, only the list in memory says whether one was saved.
  }
  if (!hasSaved) setHistoryFavorites(seed);
}
