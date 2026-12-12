/**
 * The Version history bet's own state, shared by its tab (column 3) and the editor takeover it
 * shows (column 2). The two are rendered in different dock panels, so they share a small store
 * rather than React state.
 */
import { useSyncExternalStore } from 'react';
import { addDays, buildHistory, ME, TODAY, type Version } from './version-history-data';

/** What the editor shows for the selected version. */
export type ViewMode = 'current' | 'since' | 'version' | 'change';

export type WhoFilter = 'all' | 'me' | `user:${string}`;
export type WhenFilter = 'any' | 'today' | '7' | '30';

/** The restore dialog's two choices. */
export type RestoreChoice = 'restore' | 'undo';

export type HistoryDialog =
  | { kind: 'restore'; versionId: string; choice: RestoreChoice | undefined; isBookPicked: boolean }
  | { kind: 'name'; name: string };

export type HistoryState = {
  /** Oldest first; the last is the current version. */
  versions: readonly Version[];
  who: WhoFilter;
  when: WhenFilter;
  /** Searches version names. */
  query: string;
  mode: ViewMode;
  isHidingUnchanged: boolean;
  dialog: HistoryDialog | undefined;
};

function initialState(): HistoryState {
  return {
    versions: buildHistory(),
    who: 'all',
    when: 'any',
    query: '',
    mode: 'change',
    isHidingUnchanged: false,
    dialog: undefined,
  };
}

let state = initialState();
const listeners = new Set<() => void>();

export function setHistoryState(update: (current: HistoryState) => Partial<HistoryState>) {
  state = { ...state, ...update(state) };
  listeners.forEach((listener) => listener());
}

/** Back to the sample history, as when the window opens again. */
export function resetHistoryState() {
  state = initialState();
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useHistoryState(): HistoryState {
  return useSyncExternalStore(subscribe, () => state);
}

export function activeFilterCount(current: HistoryState): number {
  return (current.who !== 'all' ? 1 : 0) + (current.when !== 'any' ? 1 : 0);
}

function startOfWhen(when: WhenFilter): string {
  if (when === 'today') return TODAY;
  if (when === '7') return addDays(TODAY, -6);
  if (when === '30') return addDays(TODAY, -29);
  return '';
}

/** The versions the list shows, newest first. */
export function listedVersions(current: HistoryState): Version[] {
  const from = startOfWhen(current.when);
  const query = current.query.trim().toLowerCase();
  return current.versions
    .filter((version) => {
      if (current.who === 'me' && version.user !== ME) return false;
      if (current.who.startsWith('user:') && version.user !== current.who.slice(5)) return false;
      if (from && version.time.slice(0, 10) < from) return false;
      if (query && !version.name?.toLowerCase().includes(query)) return false;
      return true;
    })
    .reverse();
}

/** The listed version just older (`-1`) or newer (`1`) than a version; undefined at either end. */
export function neighborVersion(
  current: HistoryState,
  versionId: string,
  direction: -1 | 1,
): Version | undefined {
  const listed = listedVersions(current);
  const index = listed.findIndex((version) => version.id === versionId);
  if (index < 0) return undefined;
  // The list is newest first, so older is further down.
  return listed[index - direction];
}
