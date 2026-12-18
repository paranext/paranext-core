/**
 * Sample text beyond Genesis 1 for the design stories' text panels: Exodus 1:1–5 and John 1:1–5 of
 * the two public-domain Bibles the stories list, KJV and WEB. Every other text has no sample text
 * in those chapters, and no text has any in other chapters, so the panels say so.
 */
import { Canon } from '@sillsdev/scripture';
import { useScrollGroupScrRef } from '@renderer/hooks/papi-hooks';
import type { ScrollGroupScrRef } from '@shared/services/scroll-group.service-model';

const SAMPLE_VERSES: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = {
  'EXO 1': {
    KJV: [
      'Now these are the names of the children of Israel, which came into Egypt; every man and his household came with Jacob.',
      'Reuben, Simeon, Levi, and Judah,',
      'Issachar, Zebulun, and Benjamin,',
      'Dan, and Naphtali, Gad, and Asher.',
      'And all the souls that came out of the loins of Jacob were seventy souls: for Joseph was in Egypt already.',
    ],
    WEB: [
      'Now these are the names of the sons of Israel, who came into Egypt (every man and his household came with Jacob):',
      'Reuben, Simeon, Levi, and Judah,',
      'Issachar, Zebulun, and Benjamin,',
      'Dan and Naphtali, Gad and Asher.',
      'All the souls who came out of Jacob’s body were seventy souls, and Joseph was in Egypt already.',
    ],
  },
  'JHN 1': {
    KJV: [
      'In the beginning was the Word, and the Word was with God, and the Word was God.',
      'The same was in the beginning with God.',
      'All things were made by him; and without him was not any thing made that was made.',
      'In him was life; and the life was the light of men.',
      'And the light shineth in darkness; and the darkness comprehended it not.',
    ],
    WEB: [
      'In the beginning was the Word, and the Word was with God, and the Word was God.',
      'The same was in the beginning with God.',
      'All things were made through him. Without him, nothing was made that has been made.',
      'In him was life, and the life was the light of men.',
      'The light shines in the darkness, and the darkness hasn’t overcome it.',
    ],
  },
};

/** A chapter of Scripture, as the title bar's reference names it. */
export type SampleChapter = { book: string; chapter: number };

export const isGenesis1 = ({ book, chapter }: SampleChapter) => book === 'GEN' && chapter === 1;

/**
 * The sample verses of a text other than Genesis 1, verse 1 first; undefined when the text has none
 * there. `shortName` is the text's short name, such as "KJV".
 */
export function sampleChapterVerses(
  shortName: string,
  { book, chapter }: SampleChapter,
): readonly string[] | undefined {
  return SAMPLE_VERSES[`${book} ${chapter}`]?.[shortName];
}

/** The book's English name, such as "Exodus". */
export const bookName = (book: string) => Canon.bookIdToEnglishName(book);

/** The chapter's English name, such as "Exodus 1". */
export function chapterName({ book, chapter }: SampleChapter): string {
  return `${bookName(book)} ${chapter}`;
}

export const noSampleText = (where: SampleChapter) => `No sample text for ${chapterName(where)}`;

/** The text panels follow scroll group A, the group the title bar's reference control drives. */
const SCROLL_GROUP_A: ScrollGroupScrRef = 0;
const ignoreScrollGroupChange = () => true;

/**
 * The chapter the title bar's reference is in, for a text panel to show.
 *
 * Hidden case: the panels only render text from it, nothing that needs layout, so a panel in an
 * inactive tab re-renders while hidden and already shows the current chapter when activated.
 */
export function useSampleChapter(): SampleChapter {
  const [scrRef] = useScrollGroupScrRef(SCROLL_GROUP_A, ignoreScrollGroupChange);
  return { book: scrRef.book, chapter: scrRef.chapterNum };
}
