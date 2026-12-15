/**
 * State the "This verse" tab shares with the bar it puts over the project text: whether the list is
 * filtered by the chapter's plan stage. The bar renders outside the tab's React tree, so it reads
 * this module store rather than the tab's state.
 */
import { useSyncExternalStore } from 'react';
import { createCheckingStore } from './checking-assistant-store';

export const VERSE_OVERVIEW_TAB_ID = 'combined-verse-overview-tab';
export const VERSE_OVERVIEW_TAB_LABEL = 'This verse';

let isStageFiltered = true;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Whether the tab shows only what the chapter's plan stage is about. On when the window opens. */
export function useIsStageFiltered(): boolean {
  return useSyncExternalStore(subscribe, () => isStageFiltered);
}

export function setIsStageFiltered(next: boolean) {
  if (next === isStageFiltered) return;
  isStageFiltered = next;
  listeners.forEach((listener) => listener());
}

/**
 * Stands in for the Checking Assistant tab's store until that tab mounts (or when the window has no
 * Checking Assistant): one for the whole window, so the tab and its bar see the same answers.
 */
export const FALLBACK_CHECKING_STORE = createCheckingStore();
