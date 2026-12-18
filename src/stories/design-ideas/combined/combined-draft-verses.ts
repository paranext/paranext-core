/**
 * The draft verses of any drafted chapter as the editor shows them, with the user's edits, for the
 * bets that find words in chapters other than Genesis 1 (Exodus 1, 1 Chronicles 29, John 1).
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

/**
 * Every drafted chapter's verses (Genesis 1, Exodus 1, 1 Chronicles 29 and John 1), for a list
 * across books: a lookup by book and chapter, with none for an undrafted chapter.
 */
export function useDraftedVersesOf(): (book: string, chapter: number) => readonly string[] {
  const genesis = useDraftVerses(COMBINED_BOOK, COMBINED_CHAPTER);
  const exodus = useDraftVerses('EXO', 1);
  const chronicles = useDraftVerses('1CH', 29);
  const john = useDraftVerses('JHN', 1);
  return (book, chapter) => {
    if (book === COMBINED_BOOK && chapter === COMBINED_CHAPTER) return genesis;
    if (book === 'EXO' && chapter === 1) return exodus;
    if (book === '1CH' && chapter === 29) return chronicles;
    if (book === 'JHN' && chapter === 1) return john;
    return NO_VERSES;
  };
}
