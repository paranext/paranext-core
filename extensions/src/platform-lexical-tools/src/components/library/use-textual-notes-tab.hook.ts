import { useCallback, useEffect, useState } from 'react';
import type {
  TextualNote,
  TextualNoteGroups,
  TextualNoteGroupsSelector,
  TextualNoteGuide,
} from 'platform-lexical-tools';
import {
  createHistory,
  currentView,
  LibraryHistory,
  pushView,
} from '../../utils/library-history.utils';

/** Which part of the report's introduction the guide view shows */
export type TextualNoteGuideDocument = 'ratings' | 'factors';

/** What the Textual notes tab shows; its own Back and Forward move between these */
export type TextualNotesView =
  | { kind: 'passage' }
  | { kind: 'note'; noteId: string }
  /** The explanation of the ratings or the factors, scrolled to `key` when there is one */
  | { kind: 'guide'; document: TextualNoteGuideDocument; key?: string };

const NO_GROUPS: TextualNoteGroups = { word: [], verse: [], chapter: [], book: [] };

export type TextualNotesTabInput = {
  isAvailable: boolean;
  /** The verse, in the Source text's versification; chapter and verse are unknown until converted */
  book: string;
  chapter: number | undefined;
  verse: number | undefined;
  /** MARBLE word id of the word clicked in Source Language Tools, when it is in this verse */
  marbleWordId: string | undefined;
  /** The interface languages, most preferred first */
  languages: string[];
  getTextualNoteGroups: (selector: TextualNoteGroupsSelector) => Promise<TextualNoteGroups>;
  getTextualNote: (noteId: string, languages: string[]) => Promise<TextualNote | undefined>;
  getTextualNoteGuide: (languages: string[]) => Promise<TextualNoteGuide | undefined>;
  /** Tells the windows that show the Source text to point out a note's words */
  onPickNote: (noteId: string) => void;
};

export type TextualNotesTabState = {
  /** `undefined` while they are being read */
  groups: TextualNoteGroups | undefined;
  /** The count the tab shows: the notes on the word and the verse */
  count: number;
  history: LibraryHistory<TextualNotesView>;
  setHistory: (
    update: (history: LibraryHistory<TextualNotesView>) => LibraryHistory<TextualNotesView>,
  ) => void;
  view: TextualNotesView;
  /** Opens a note in Details and points out its words */
  openNote: (noteId: string) => void;
  /** Opens the explanation of the ratings or the factors */
  openGuide: (document: TextualNoteGuideDocument, key?: string) => void;
  /** The note opened last, which Details returns to */
  lastNoteId: string | undefined;
  /** The note Details shows; `undefined` while it is being read */
  note: TextualNote | 'notFound' | undefined;
  /** The explanation of the ratings and factors; `undefined` while it is read or if missing */
  guide: TextualNoteGuide | undefined;
};

/**
 * The state of the Textual notes tab, kept by the Library so it survives switching tabs: the notes
 * on the clicked word and the passage (read whether or not the tab is visible, like the other tabs'
 * counts), the tab's own history, the note shown in Details, and the report's explanation of its
 * ratings and factors, which Details uses to explain them.
 */
export function useTextualNotesTab({
  isAvailable,
  book,
  chapter,
  verse,
  marbleWordId,
  languages,
  getTextualNoteGroups,
  getTextualNote,
  getTextualNoteGuide,
  onPickNote,
}: TextualNotesTabInput): TextualNotesTabState {
  // The languages arrive as a new array on each render; their text is what matters
  const languageList = languages.join(',');

  const [groups, setGroups] = useState<TextualNoteGroups | undefined>(undefined);
  useEffect(() => {
    setGroups(undefined);
    if (!isAvailable || chapter === undefined || verse === undefined) return undefined;
    let isCurrent = true;
    const load = async () => {
      try {
        const loaded = await getTextualNoteGroups({
          book,
          chapter,
          verse,
          languages: languageList.split(','),
          ...(marbleWordId && { marbleWordId }),
        });
        if (isCurrent) setGroups(loaded);
      } catch {
        // Logged by the reader; the tab shows no notes
        if (isCurrent) setGroups(NO_GROUPS);
      }
    };
    load();
    return () => {
      isCurrent = false;
    };
  }, [isAvailable, book, chapter, verse, marbleWordId, languageList, getTextualNoteGroups]);

  const [guide, setGuide] = useState<TextualNoteGuide | undefined>(undefined);
  useEffect(() => {
    setGuide(undefined);
    if (!isAvailable) return undefined;
    let isCurrent = true;
    const load = async () => {
      try {
        const loaded = await getTextualNoteGuide(languageList.split(','));
        if (isCurrent) setGuide(loaded);
      } catch {
        // Logged by the reader; ratings and factors are then shown without an explanation
      }
    };
    load();
    return () => {
      isCurrent = false;
    };
  }, [isAvailable, languageList, getTextualNoteGuide]);

  const [history, setHistory] = useState<LibraryHistory<TextualNotesView>>(() =>
    createHistory<TextualNotesView>({ kind: 'passage' }),
  );
  const view = currentView(history);
  const openNote = useCallback(
    (noteId: string) => {
      onPickNote(noteId);
      setHistory((previous) => pushView(previous, { kind: 'note', noteId }));
    },
    [onPickNote],
  );
  const openGuide = useCallback(
    (document: TextualNoteGuideDocument, key?: string) =>
      setHistory((previous) =>
        pushView(previous, { kind: 'guide', document, ...(key && { key }) }),
      ),
    [],
  );

  const [lastNoteId, setLastNoteId] = useState<string | undefined>(undefined);
  const [note, setNote] = useState<TextualNote | 'notFound' | undefined>(undefined);
  const shownNoteId = view.kind === 'note' ? view.noteId : undefined;
  useEffect(() => {
    if (!shownNoteId) return undefined;
    setLastNoteId(shownNoteId);
    setNote(undefined);
    let isCurrent = true;
    const load = async () => {
      let loaded: TextualNote | undefined;
      try {
        loaded = await getTextualNote(shownNoteId, languageList.split(','));
      } catch {
        // Logged by the reader; Details says the note was not found
      }
      if (isCurrent) setNote(loaded ?? 'notFound');
    };
    load();
    return () => {
      isCurrent = false;
    };
  }, [shownNoteId, languageList, getTextualNote]);

  return {
    groups,
    count: groups ? groups.word.length + groups.verse.length : 0,
    history,
    setHistory,
    view,
    openNote,
    openGuide,
    lastNoteId,
    note,
    guide,
  };
}
