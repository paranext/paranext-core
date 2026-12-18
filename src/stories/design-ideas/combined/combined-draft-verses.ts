/**
 * The draft verses of any drafted chapter as the editor shows them, with the user's edits, for the
 * bets that find words in chapters other than Genesis 1 (Exodus 1, John 1).
 */
import { useCombinedEditor } from './combined-editor.context';
import { useOtherDraftVerses } from './combined-chapter-editing';
import { COMBINED_BOOK, COMBINED_CHAPTER, otherDraftedChapter } from './combined-text.data';

const NO_VERSES: readonly string[] = [];

/** A chapter's verses, verse 1 first: Genesis 1 from the editor; none for an undrafted chapter. */
export function useDraftVerses(book: string, chapter: number): readonly string[] {
  const { verses } = useCombinedEditor();
  const isGenesis = book === COMBINED_BOOK && chapter === COMBINED_CHAPTER;
  const other = useOtherDraftVerses(
    book,
    chapter,
    isGenesis ? undefined : otherDraftedChapter(book, chapter)?.verses,
  );
  return isGenesis ? verses : (other ?? NO_VERSES);
}
