/**
 * The books each project and resource in the combined window has, for the book/chapter/verse
 * control's list. The current project, HPB, is a young draft with only four books.
 */

/** The books of the current project, HPB - Hawaiʻi Pidgin Bible — Working Draft (id `p-nnb`). */
export const PROJECT_BOOK_IDS: readonly string[] = ['GEN', 'EXO', '1CH', 'JHN'];

const OLD_TESTAMENT_BOOK_IDS: readonly string[] = (
  'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ' +
  'ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL'
).split(' ');

const NEW_TESTAMENT_BOOK_IDS: readonly string[] = (
  'MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS ' +
  '1PE 2PE 1JN 2JN 3JN JUD REV'
).split(' ');

/** The 66 books of a whole Protestant Bible. */
export const WHOLE_BIBLE_BOOK_IDS: readonly string[] = [
  ...OLD_TESTAMENT_BOOK_IDS,
  ...NEW_TESTAMENT_BOOK_IDS,
];

/** The books of each project and resource, by its id in the story's catalog. */
const BOOK_IDS_BY_ITEM_ID: Readonly<Record<string, readonly string[]>> = {
  'p-nnb': PROJECT_BOOK_IDS,
  'p-hnf': NEW_TESTAMENT_BOOK_IDS,
  'p-tpts': ['GEN', 'RUT', 'JON', ...NEW_TESTAMENT_BOOK_IDS],
  'p-web': WHOLE_BIBLE_BOOK_IDS,
  'p-mrsyr': ['MRK', 'LUK', 'ACT'],
  'r-esv': WHOLE_BIBLE_BOOK_IDS,
  'r-kjv': WHOLE_BIBLE_BOOK_IDS,
  'r-bsb': WHOLE_BIBLE_BOOK_IDS,
  'r-lsg': WHOLE_BIBLE_BOOK_IDS,
  'r-nt-comm': NEW_TESTAMENT_BOOK_IDS,
  'r-ot-comm': OLD_TESTAMENT_BOOK_IDS,
};

/** The books of the project or resource with this catalog id; undefined when it is not known. */
export function getItemBookIds(itemId: string): readonly string[] | undefined {
  return BOOK_IDS_BY_ITEM_ID[itemId];
}
