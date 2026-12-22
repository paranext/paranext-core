/**
 * Whether the combined window fills the canvas (maximized, as it opens) or is a 1280 × 720 window
 * on a desktop. The window's maximize or green button and a double-click on its title bar toggle
 * it. Kept for the browser tab's session, so it holds across stories and reloads.
 */
import { useSyncExternalStore } from 'react';

const STORAGE_KEY = 'combined-designs.windowMaximized';

function readStored(): boolean {
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
}

let isMaximized = readStored();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useIsWindowMaximized(): boolean {
  return useSyncExternalStore(subscribe, () => isMaximized);
}

export function toggleWindowMaximized() {
  isMaximized = !isMaximized;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, String(isMaximized));
  } catch {
    // Without session storage the choice lasts until the page reloads.
  }
  listeners.forEach((listener) => listener());
}
