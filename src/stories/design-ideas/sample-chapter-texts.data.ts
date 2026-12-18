/**
 * Sample text beyond Genesis 1 for the design stories' text panels: Exodus 1:1–5, 1 Chronicles
 * 29:1–5 and John 1:1–5 of the two public-domain Bibles the stories list, KJV and WEB. Every other
 * text has no sample text in those chapters, and no text has any in other chapters, so the panels
 * say so.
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
  '1CH 29': {
    KJV: [
      'Furthermore David the king said unto all the congregation, Solomon my son, whom alone God hath chosen, is yet young and tender, and the work is great: for the palace is not for man, but for the LORD God.',
      'Now I have prepared with all my might for the house of my God the gold for things to be made of gold, and the silver for things of silver, and the brass for things of brass, the iron for things of iron, and wood for things of wood; onyx stones, and stones to be set, glistering stones, and of divers colours, and all manner of precious stones, and marble stones in abundance.',
      'Moreover, because I have set my affection to the house of my God, I have of mine own proper good, of gold and silver, which I have given to the house of my God, over and above all that I have prepared for the holy house,',
      'Even three thousand talents of gold, of the gold of Ophir, and seven thousand talents of refined silver, to overlay the walls of the houses withal:',
      'The gold for things of gold, and the silver for things of silver, and for all manner of work to be made by the hands of artificers. And who then is willing to consecrate his service this day unto the LORD?',
    ],
    WEB: [
      'David the king said to all the assembly, “Solomon my son, whom alone God has chosen, is yet young and tender, and the work is great; for the palace is not for man, but for Yahweh God.',
      'Now I have prepared with all my might for the house of my God the gold for the things of gold, the silver for the things of silver, the bronze for the things of bronze, iron for the things of iron, and wood for the things of wood; also onyx stones, stones to be set, stones for inlaid work, of various colors, all kinds of precious stones, and marble stones in abundance.',
      'In addition, because I have set my affection on the house of my God, since I have a treasure of my own of gold and silver, I give it to the house of my God, over and above all that I have prepared for the holy house:',
      'even three thousand talents of gold, of the gold of Ophir, and seven thousand talents of refined silver, with which to overlay the walls of the houses;',
      'of gold for the things of gold, and of silver for the things of silver, and for all kinds of work to be made by the hands of artisans. Who then offers willingly to consecrate himself today to Yahweh?”',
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
