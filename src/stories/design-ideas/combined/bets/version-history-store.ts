/**
 * The Version history bet's own state, shared by its tabs and the editor takeover it shows (column
 * 2). They are rendered in different dock panels, so they share a small store rather than React
 * state. Also what each Paratext role may do in the history.
 */
import { useSyncExternalStore } from 'react';
import type { Role } from '../combined-design-options';
import { COMBINED_BOOK } from '../combined-text.data';
import { setDiffViewOptions, useDiffViewOptions } from '../combined-diff-style';
import {
  addDays,
  type BookText,
  type OtherBooks,
  buildBookHistory,
  bookChangesOf,
  changesOf,
  TODAY,
  type Version,
} from './version-history-data';

/**
 * What the editor shows for the selected version: its change (the version compared with the one
 * before it), or its plain text.
 */
export type ViewMode = 'version' | 'change';

/**
 * What the list covers: the chapter the editor is in, all of Genesis, or every book of the project
 * (versions that only changed other books, such as deleting one, show only there).
 */
export type HistoryScope = 'chapter' | 'book' | 'project';

export type WhoFilter = 'all' | 'me' | `user:${string}`;
export type WhenFilter = 'any' | 'today' | '7' | '30';

/** The restore dialog's two choices. */
export type RestoreChoice = 'restore' | 'undo';

export type HistoryDialog =
  | {
      kind: 'restore';
      versionId: string;
      choice: RestoreChoice | undefined;
      /** Whether Genesis is restored. */
      isBookPicked: boolean;
      /** Other books listed for restoring that the user unticked, by book code. */
      unpickedBooks?: readonly string[];
    }
  | { kind: 'name'; name: string }
  /** Restores one chapter to a version, as the minimal restore offers. */
  | { kind: 'restoreChapter'; versionId: string; chapter: number }
  /** Restores all of Genesis to a version, the same way. */
  | { kind: 'restoreBook'; versionId: string }
  /** Undoes only a version's own change to Genesis, the same way, keeping later edits. */
  | { kind: 'undoVersion'; versionId: string };

export type HistoryState = {
  /** The book the history is of: the editor's book, by code (Genesis, Exodus or John). */
  book: string;
  /** The book's versions, oldest first; the last is the current version. */
  versions: readonly Version[];
  /**
   * The project's text of the book's chapters after the first. Chapter 1's is the editor's own
   * (`useCurrentBook`); the later chapters change only by restoring or undoing here.
   */
  laterChapters: BookText;
  /** The project's other books now; they change only by restoring or undoing here. */
  otherBooks: OtherBooks;
  scope: HistoryScope;
  /** Simple's tab: whether it lists the versions of the editor's chapter or of the whole book. */
  panelScope: 'chapter' | 'book';
  who: WhoFilter;
  when: WhenFilter;
  /** Searches version names. */
  query: string;
  /** The person signed in: a translator on the team. */
  me: string;
  /** On, the editor shows the selected version's change; off, its plain text. */
  isShowingDifference: boolean;
  isHidingUnchanged: boolean;
  /** The version selected in the full window (versions beside the selected one's changes). */
  windowSelected: string | undefined;
  /** In a narrow full window, whether the selected version's changes show instead of the list. */
  isDrilledDown: boolean;
  /** Whether Simple's full history dialog is open. */
  isFullHistoryOpen: boolean;
  /** The change Previous change and Next change last moved to, in the version shown. */
  selectedChange: { versionId: string; index: number } | undefined;
  dialog: HistoryDialog | undefined;
};

/** Who is signed in: Saroj, a translator, whether working in Simple or Power. */
const SIGNED_IN_USER = 'Saroj';

function initialState(): HistoryState {
  const versions = buildBookHistory(COMBINED_BOOK);
  return {
    book: COMBINED_BOOK,
    versions,
    laterChapters: versions[versions.length - 1].chapters.slice(1),
    otherBooks: versions[versions.length - 1].otherBooks,
    scope: 'chapter',
    panelScope: 'chapter',
    who: 'all',
    when: 'any',
    query: '',
    me: SIGNED_IN_USER,
    isShowingDifference: true,
    isHidingUnchanged: true,
    selectedChange: undefined,
    windowSelected: undefined,
    isDrilledDown: false,
    isFullHistoryOpen: false,
    dialog: undefined,
  };
}

let state = initialState();
const listeners = new Set<() => void>();

export function setHistoryState(update: (current: HistoryState) => Partial<HistoryState>) {
  state = { ...state, ...update(state) };
  listeners.forEach((listener) => listener());
}

/** Each book's versions and later chapters, kept while another book's history shows. */
const otherBookStates = new Map<string, Pick<HistoryState, 'versions' | 'laterChapters'>>();

/** Back to the sample history, as when the window opens again. */
export function resetHistoryState() {
  otherBookStates.clear();
  state = initialState();
  listeners.forEach((listener) => listener());
}

/**
 * Shows the history of another book, as the editor moves to it: the book's versions (as they were
 * left, or its sample history) replace the shown book's, which are kept for its return. A selected
 * change and an open dialog belong to the book left, so they close.
 */
export function showHistoryOfBook(book: string) {
  if (state.book === book) return;
  otherBookStates.set(state.book, { versions: state.versions, laterChapters: state.laterChapters });
  const kept = otherBookStates.get(book);
  const versions = kept?.versions ?? buildBookHistory(book);
  setHistoryState(() => ({
    book,
    versions,
    laterChapters: kept?.laterChapters ?? versions[versions.length - 1].chapters.slice(1),
    selectedChange: undefined,
    dialog: undefined,
  }));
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

/** The tab in Simple's third column, which floats in Power as the full history. */
export const VERSION_HISTORY_TAB_ID = 'combined-version-history-tab';

/**
 * What a role may do in the history, as Paratext 9 allows it: everyone but an observer names
 * versions; a translator restores Genesis, the book assigned to them; an administrator restores any
 * book, brings back a deleted one and undoes a version's changes.
 */
export type HistoryPermissions = {
  canName: boolean;
  /** Restore Genesis (or a chapter of it); the reason when not. */
  restoreGenesisReason: string | undefined;
  /** Restore or bring back another book, such as Ruth; the reason when not. */
  restoreOtherBooksReason: (bookName: string) => string | undefined;
  /** Undo one version's changes, or one changed verse; the reason when not. */
  undoReason: string | undefined;
  /** Shown above the list when the role can do nothing but look. */
  readOnlyLine: string | undefined;
};

const ROLE_REASONS = {
  consultantRestore: 'A consultant can see and name versions, but can’t restore them.',
  observerRestore: 'An observer can see versions, but can’t restore them.',
  notAssigned: (bookName: string) =>
    `${bookName} isn’t assigned to you: only an administrator can restore it.`,
  undoAdminOnly: 'Only an administrator can undo a version’s changes.',
  observerLine:
    'You are an observer on this project: you can see every version, but you can’t name versions or restore them.',
};

export function permissionsOf(role: Role): HistoryPermissions {
  let restoreReason: string | undefined;
  if (role === 'consultant') restoreReason = ROLE_REASONS.consultantRestore;
  else if (role === 'observer') restoreReason = ROLE_REASONS.observerRestore;
  return {
    canName: role !== 'observer',
    restoreGenesisReason: restoreReason,
    restoreOtherBooksReason: (bookName) => {
      if (restoreReason) return restoreReason;
      return role === 'administrator' ? undefined : ROLE_REASONS.notAssigned(bookName);
    },
    undoReason: role === 'administrator' ? undefined : ROLE_REASONS.undoAdminOnly,
    readOnlyLine: role === 'observer' ? ROLE_REASONS.observerLine : undefined,
  };
}

/** What the editor shows for the selected version, by the Show difference toggle. */
export function viewModeOf(current: HistoryState): ViewMode {
  return current.isShowingDifference ? 'change' : 'version';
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
 * The versions the list shows, newest first. In chapter scope a version shows if it changed the
 * editor's chapter, in book scope if it changed the book, in project scope always; a version that
 * changed nothing (a named checkpoint) shows in every scope.
 */
export function listedVersions(current: HistoryState, chapter: number): Version[] {
  const from = startOfWhen(current.when);
  const query = current.query.trim().toLowerCase();
  return current.versions
    .filter((version, index) => {
      if (current.scope !== 'project' && index > 0) {
        const changes = changesOf(current.versions, version);
        const isCheckpoint =
          changes.length === 0 && bookChangesOf(current.versions, version).length === 0;
        const isInScope =
          current.scope === 'book'
            ? changes.length > 0
            : changes.some((ref) => ref.chapter === chapter);
        if (!isCheckpoint && !isInScope) return false;
      }
      if (current.scope === 'chapter' && index === 0 && chapter !== 1) return false;
      if (current.who === 'me' && version.user !== current.me) return false;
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

/**
 * How Power's history (and Simple's full history dialog) shows a version's change: one text with
 * the removed and added words marked, or the earlier and the new wording side by side. It is the
 * window's shared diff layout (`combined-diff-style.tsx`), so Find's Replace preview follows it:
 * Side by side is Block there, and Find's Arrow shows here as Inline.
 */
export type DiffLayout = 'inline' | 'sideBySide';

export function useDiffLayout(): DiffLayout {
  return useDiffViewOptions().layout === 'block' ? 'sideBySide' : 'inline';
}

export function setDiffLayout(next: DiffLayout) {
  setDiffViewOptions({ layout: next === 'sideBySide' ? 'block' : 'inline' });
}
