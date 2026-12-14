/**
 * The Version history bet's own state, shared by its tab (column 3) and the editor takeover it
 * shows (column 2). The two are rendered in different dock panels, so they share a small store
 * rather than React state.
 */
import { useSyncExternalStore } from 'react';
import {
  addDays,
  type BookText,
  buildHistory,
  changesOf,
  ME,
  TODAY,
  type Version,
} from './version-history-data';

/** What the editor shows for the selected version. */
export type ViewMode = 'current' | 'since' | 'version' | 'change';

/** Whether the list and the editor cover the chapter the editor is in, or all of Genesis. */
export type HistoryScope = 'chapter' | 'book';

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
  /**
   * The project's text of Genesis 2–50. Chapter 1's is the editor's own (`useCombinedEditor`); the
   * later chapters change only by restoring or undoing here.
   */
  laterChapters: BookText;
  scope: HistoryScope;
  who: WhoFilter;
  when: WhenFilter;
  /** Searches version names. */
  query: string;
  mode: ViewMode;
  isHidingUnchanged: boolean;
  dialog: HistoryDialog | undefined;
};

function initialState(): HistoryState {
  const versions = buildHistory();
  return {
    versions,
    laterChapters: versions[versions.length - 1].chapters.slice(1),
    scope: 'chapter',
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

/**
 * The versions the list shows, newest first. In chapter scope, a version that changed text shows
 * only if it changed the editor's chapter; a version that changed nothing (a named checkpoint)
 * shows in every chapter.
 */
export function listedVersions(current: HistoryState, chapter: number): Version[] {
  const from = startOfWhen(current.when);
  const query = current.query.trim().toLowerCase();
  return current.versions
    .filter((version, index) => {
      if (current.scope === 'chapter' && index > 0) {
        const changes = changesOf(current.versions, version);
        if (changes.length > 0 && !changes.some((ref) => ref.chapter === chapter)) return false;
      }
      if (current.scope === 'chapter' && index === 0 && chapter !== 1) return false;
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
  chapter: number,
  versionId: string,
  direction: -1 | 1,
): Version | undefined {
  const listed = listedVersions(current, chapter);
  const index = listed.findIndex((version) => version.id === versionId);
  if (index < 0) return undefined;
  // The list is newest first, so older is further down.
  return listed[index - direction];
}
