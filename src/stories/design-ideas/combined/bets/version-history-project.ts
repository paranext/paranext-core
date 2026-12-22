/**
 * The Version history bet's view of the project text now, and the one way it writes to it: every
 * restore, undo or brought-back change writes the new text and saves it as a version.
 */
import { useCallback } from 'react';
import { setOtherDraftVerse, useOtherDraftVerses } from '../combined-chapter-editing';
import { useCombinedEditor } from '../combined-editor.context';
import { COMBINED_BOOK, otherDraftedChapter } from '../combined-text.data';
import {
  type BookText,
  changedRefs,
  type OtherBooks,
  stampNow,
  textAt,
  versionIdOf,
} from './version-history-data';
import { markProjectChanged } from '../combined-project-changes';
import { setHistoryState, useHistoryState } from './version-history-store';

/**
 * The history's book now: chapter 1 from the editor (Genesis 1 from its own verses, Exodus 1 and
 * John 1 with the edits made to them), the later chapters from the history.
 */
export function useCurrentBook(): BookText {
  const { verses } = useCombinedEditor();
  const { book, laterChapters } = useHistoryState();
  const otherVerses = useOtherDraftVerses(book, 1, otherDraftedChapter(book, 1)?.verses);
  return [book === COMBINED_BOOK ? verses : (otherVerses ?? []), ...laterChapters];
}

/**
 * Writes new text of the history's book (and, from Genesis, the other books) to the project and
 * saves it as a version by the person signed in. Chapter 1 goes to the editor verse by verse; the
 * later chapters and the other books live in the history's store. Returns the new version's id.
 */
export function useSaveProjectText() {
  const { setVerseText } = useCombinedEditor();
  const { book } = useHistoryState();
  const current = useCurrentBook();
  return useCallback(
    (name: string, chapters: BookText, otherBooks?: OtherBooks): string => {
      changedRefs(current, chapters)
        .filter((ref) => ref.chapter === 1)
        .forEach((ref) =>
          book === COMBINED_BOOK
            ? setVerseText(ref.verse, textAt(chapters, ref))
            : setOtherDraftVerse(book, 1, ref.verse, textAt(chapters, ref)),
        );
      // A version saved or restored changes the project even where chapter 1's verses stay the same.
      markProjectChanged();
      let id = '';
      setHistoryState((state) => {
        id = versionIdOf(state.book, state.versions.length + 1);
        const books = otherBooks ?? state.otherBooks;
        // Another book's versions keep the other books as its own history has them.
        const versionBooks =
          state.book === COMBINED_BOOK
            ? books
            : (state.versions[state.versions.length - 1]?.otherBooks ?? {});
        return {
          versions: [
            ...state.versions,
            { id, time: stampNow(), user: state.me, name, chapters, otherBooks: versionBooks },
          ],
          laterChapters: chapters.slice(1),
          otherBooks: books,
          dialog: undefined,
        };
      });
      return id;
    },
    [book, current, setVerseText],
  );
}
