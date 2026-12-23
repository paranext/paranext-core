import { Canon, SerializedVerseRef, VerseRef } from '@sillsdev/scripture';
import {
  MarkerContent,
  MarkerObject,
  Usj,
  USJ_TYPE,
} from '@eten-tech-foundation/scripture-utilities';
import { BookInfo, ScrollGroupId } from './scripture.model';
import { isWhiteSpace } from '../string-util';
import { GraphemeString } from '../grapheme-string';
import { LocalizeKey } from '../extension-contributions/menus.model';
import { isString } from '../util';

/**
 * All marker types that seem to be block-level according to `UsxFragmenter.AppendStartUsfm`. And
 * the `type` for USJ documents' top-level object because that is effectively a block
 *
 * Note: This "block-level" means the marker is in its own paragraph (a [CSS
 * Block](https://developer.mozilla.org/en-US/docs/Glossary/Block/CSS)) as opposed to being
 * in-line.
 */
const BLOCK_MARKER_TYPES = ['chapter', 'book', 'para', 'row', 'sidebar', USJ_TYPE];

const ZWSP = '\u200B';
const NBSP = '\u00A0';
/** The only characters Paratext 9 treats as direction marks when deciding whether text changed. */
const DIRECTION_MARKS_REGEX = /[\u200E\u200F]/g;

const scrBookData: BookInfo[] = [
  { shortName: 'ERR', fullNames: ['ERROR'], chapters: -1 },
  { shortName: 'GEN', fullNames: ['Genesis'], chapters: 50 },
  { shortName: 'EXO', fullNames: ['Exodus'], chapters: 40 },
  { shortName: 'LEV', fullNames: ['Leviticus'], chapters: 27 },
  { shortName: 'NUM', fullNames: ['Numbers'], chapters: 36 },
  { shortName: 'DEU', fullNames: ['Deuteronomy'], chapters: 34 },
  { shortName: 'JOS', fullNames: ['Joshua'], chapters: 24 },
  { shortName: 'JDG', fullNames: ['Judges'], chapters: 21 },
  { shortName: 'RUT', fullNames: ['Ruth'], chapters: 4 },
  { shortName: '1SA', fullNames: ['1 Samuel'], chapters: 31 },
  { shortName: '2SA', fullNames: ['2 Samuel'], chapters: 24 },
  { shortName: '1KI', fullNames: ['1 Kings'], chapters: 22 },
  { shortName: '2KI', fullNames: ['2 Kings'], chapters: 25 },
  { shortName: '1CH', fullNames: ['1 Chronicles'], chapters: 29 },
  { shortName: '2CH', fullNames: ['2 Chronicles'], chapters: 36 },
  { shortName: 'EZR', fullNames: ['Ezra'], chapters: 10 },
  { shortName: 'NEH', fullNames: ['Nehemiah'], chapters: 13 },
  { shortName: 'EST', fullNames: ['Esther'], chapters: 10 },
  { shortName: 'JOB', fullNames: ['Job'], chapters: 42 },
  { shortName: 'PSA', fullNames: ['Psalm', 'Psalms'], chapters: 150 },
  { shortName: 'PRO', fullNames: ['Proverbs'], chapters: 31 },
  { shortName: 'ECC', fullNames: ['Ecclesiastes'], chapters: 12 },
  { shortName: 'SNG', fullNames: ['Song of Solomon', 'Song of Songs'], chapters: 8 },
  { shortName: 'ISA', fullNames: ['Isaiah'], chapters: 66 },
  { shortName: 'JER', fullNames: ['Jeremiah'], chapters: 52 },
  { shortName: 'LAM', fullNames: ['Lamentations'], chapters: 5 },
  { shortName: 'EZK', fullNames: ['Ezekiel'], chapters: 48 },
  { shortName: 'DAN', fullNames: ['Daniel'], chapters: 12 },
  { shortName: 'HOS', fullNames: ['Hosea'], chapters: 14 },
  { shortName: 'JOL', fullNames: ['Joel'], chapters: 3 },
  { shortName: 'AMO', fullNames: ['Amos'], chapters: 9 },
  { shortName: 'OBA', fullNames: ['Obadiah'], chapters: 1 },
  { shortName: 'JON', fullNames: ['Jonah'], chapters: 4 },
  { shortName: 'MIC', fullNames: ['Micah'], chapters: 7 },
  { shortName: 'NAM', fullNames: ['Nahum'], chapters: 3 },
  { shortName: 'HAB', fullNames: ['Habakkuk'], chapters: 3 },
  { shortName: 'ZEP', fullNames: ['Zephaniah'], chapters: 3 },
  { shortName: 'HAG', fullNames: ['Haggai'], chapters: 2 },
  { shortName: 'ZEC', fullNames: ['Zechariah'], chapters: 14 },
  { shortName: 'MAL', fullNames: ['Malachi'], chapters: 4 },
  { shortName: 'MAT', fullNames: ['Matthew'], chapters: 28 },
  { shortName: 'MRK', fullNames: ['Mark'], chapters: 16 },
  { shortName: 'LUK', fullNames: ['Luke'], chapters: 24 },
  { shortName: 'JHN', fullNames: ['John'], chapters: 21 },
  { shortName: 'ACT', fullNames: ['Acts'], chapters: 28 },
  { shortName: 'ROM', fullNames: ['Romans'], chapters: 16 },
  { shortName: '1CO', fullNames: ['1 Corinthians'], chapters: 16 },
  { shortName: '2CO', fullNames: ['2 Corinthians'], chapters: 13 },
  { shortName: 'GAL', fullNames: ['Galatians'], chapters: 6 },
  { shortName: 'EPH', fullNames: ['Ephesians'], chapters: 6 },
  { shortName: 'PHP', fullNames: ['Philippians'], chapters: 4 },
  { shortName: 'COL', fullNames: ['Colossians'], chapters: 4 },
  { shortName: '1TH', fullNames: ['1 Thessalonians'], chapters: 5 },
  { shortName: '2TH', fullNames: ['2 Thessalonians'], chapters: 3 },
  { shortName: '1TI', fullNames: ['1 Timothy'], chapters: 6 },
  { shortName: '2TI', fullNames: ['2 Timothy'], chapters: 4 },
  { shortName: 'TIT', fullNames: ['Titus'], chapters: 3 },
  { shortName: 'PHM', fullNames: ['Philemon'], chapters: 1 },
  { shortName: 'HEB', fullNames: ['Hebrews'], chapters: 13 },
  { shortName: 'JAS', fullNames: ['James'], chapters: 5 },
  { shortName: '1PE', fullNames: ['1 Peter'], chapters: 5 },
  { shortName: '2PE', fullNames: ['2 Peter'], chapters: 3 },
  { shortName: '1JN', fullNames: ['1 John'], chapters: 5 },
  { shortName: '2JN', fullNames: ['2 John'], chapters: 1 },
  { shortName: '3JN', fullNames: ['3 John'], chapters: 1 },
  { shortName: 'JUD', fullNames: ['Jude'], chapters: 1 },
  { shortName: 'REV', fullNames: ['Revelation'], chapters: 22 },
  // DC and other - TJ got book names from Canon.ts and chapter numbers from finding the largest
  // number among all the `.vrs` files in `Paratext/My Paratext Projects`. There were a few books
  // that had varying chapter numbers, and some books that had skipped chapter numbers. This model
  // is just not good enough; we need versification to make a perfect model.
  { shortName: 'TOB', fullNames: ['Tobit'], chapters: 14 },
  { shortName: 'JDT', fullNames: ['Judith'], chapters: 16 },
  { shortName: 'ESG', fullNames: ['Esther Greek'], chapters: 11 },
  { shortName: 'WIS', fullNames: ['Wisdom of Solomon'], chapters: 19 },
  { shortName: 'SIR', fullNames: ['Sirach (Ecclesiasticus)'], chapters: 52 },
  { shortName: 'BAR', fullNames: ['Baruch'], chapters: 6 },
  { shortName: 'LJE', fullNames: ['Letter of Jeremiah'], chapters: 1 },
  { shortName: 'S3Y', fullNames: ['Song of 3 Young Men'], chapters: 1 },
  { shortName: 'SUS', fullNames: ['Susanna'], chapters: 1 },
  { shortName: 'BEL', fullNames: ['Bel and the Dragon'], chapters: 1 },
  { shortName: '1MA', fullNames: ['1 Maccabees'], chapters: 16 },
  { shortName: '2MA', fullNames: ['2 Maccabees'], chapters: 15 },
  { shortName: '3MA', fullNames: ['3 Maccabees'], chapters: 7 },
  { shortName: '4MA', fullNames: ['4 Maccabees'], chapters: 18 },
  { shortName: '1ES', fullNames: ['1 Esdras (Greek)'], chapters: 9 },
  { shortName: '2ES', fullNames: ['2 Esdras (Latin)'], chapters: 16 },
  { shortName: 'MAN', fullNames: ['Prayer of Manasseh'], chapters: 1 },
  { shortName: 'PS2', fullNames: ['Psalm 151'], chapters: 1 },
  { shortName: 'ODA', fullNames: ['Odes'], chapters: 14 },
  { shortName: 'PSS', fullNames: ['Psalms of Solomon'], chapters: 18 },
  { shortName: 'JSA', fullNames: ['Joshua A. *obsolete*'], chapters: 24 },
  { shortName: 'JDB', fullNames: ['Judges B. *obsolete*'], chapters: 21 },
  { shortName: 'TBS', fullNames: ['Tobit S. *obsolete*'], chapters: 14 },
  { shortName: 'SST', fullNames: ['Susanna Th. *obsolete*'], chapters: 1 },
  { shortName: 'DNT', fullNames: ['Daniel Th. *obsolete*'], chapters: 12 },
  { shortName: 'BLT', fullNames: ['Bel Th. *obsolete*'], chapters: 1 },
  // TJ could not find a number of chapters for these books, so he just set it to 1
  { shortName: 'XXA', fullNames: ['Extra A'], chapters: 1 },
  { shortName: 'XXB', fullNames: ['Extra B'], chapters: 1 },
  { shortName: 'XXC', fullNames: ['Extra C'], chapters: 1 },
  { shortName: 'XXD', fullNames: ['Extra D'], chapters: 1 },
  { shortName: 'XXE', fullNames: ['Extra E'], chapters: 1 },
  { shortName: 'XXF', fullNames: ['Extra F'], chapters: 1 },
  { shortName: 'XXG', fullNames: ['Extra G'], chapters: 1 },
  { shortName: 'FRT', fullNames: ['Front Matter'], chapters: 1 },
  { shortName: 'BAK', fullNames: ['Back Matter'], chapters: 1 },
  { shortName: 'OTH', fullNames: ['Other Matter'], chapters: 1 },
  { shortName: '3ES', fullNames: ['3 Ezra *obsolete*'], chapters: 1 },
  // End of books TJ set to 1 chapter
  { shortName: 'EZA', fullNames: ['Apocalypse of Ezra'], chapters: 12 },
  { shortName: '5EZ', fullNames: ['5 Ezra (Latin Prologue)'], chapters: 2 },
  { shortName: '6EZ', fullNames: ['6 Ezra (Latin Epilogue)'], chapters: 12 },
  // TJ could not find a number of chapters for these books, so he just set it to 1
  { shortName: 'INT', fullNames: ['Introduction'], chapters: 1 },
  { shortName: 'CNC', fullNames: ['Concordance '], chapters: 1 },
  { shortName: 'GLO', fullNames: ['Glossary '], chapters: 1 },
  { shortName: 'TDX', fullNames: ['Topical Index'], chapters: 1 },
  { shortName: 'NDX', fullNames: ['Names Index'], chapters: 1 },
  // End of books TJ set to 1 chapter
  { shortName: 'DAG', fullNames: ['Daniel Greek'], chapters: 14 },
  { shortName: 'PS3', fullNames: ['Psalms 152-155'], chapters: 4 },
  { shortName: '2BA', fullNames: ['2 Baruch (Apocalypse)'], chapters: 77 },
  { shortName: 'LBA', fullNames: ['Letter of Baruch'], chapters: 86 },
  { shortName: 'JUB', fullNames: ['Jubilees'], chapters: 34 },
  { shortName: 'ENO', fullNames: ['Enoch'], chapters: 42 },
  { shortName: '1MQ', fullNames: ['1 Meqabyan'], chapters: 36 },
  { shortName: '2MQ', fullNames: ['2 Meqabyan'], chapters: 20 },
  { shortName: '3MQ', fullNames: ['3 Meqabyan'], chapters: 10 },
  { shortName: 'REP', fullNames: ['Reproof (Proverbs 25-31)'], chapters: 6 },
  { shortName: '4BA', fullNames: ['4 Baruch (Rest of Baruch)'], chapters: 5 },
  { shortName: 'LAO', fullNames: ['Laodiceans'], chapters: 1 },
];

/** The first book number */
export const FIRST_SCR_BOOK_NUM = 1;
/** The last book number */
export const LAST_SCR_BOOK_NUM = scrBookData.length - 1;
/** The first chapter number */
export const FIRST_SCR_CHAPTER_NUM = 1;
/** The first verse number */
export const FIRST_SCR_VERSE_NUM = 1;

/** The default Scripture reference, representing the first chapter and verse of the first book. */
export const defaultScrRef: SerializedVerseRef = {
  book: 'GEN',
  chapterNum: 1,
  verseNum: 1,
};

/**
 * Retrieves the number of chapters for a given book number.
 *
 * @param bookNum The number representing the book.
 * @returns The number of chapters in the book, or -1 if the book number is invalid.
 */
export const getChaptersForBook = (bookNum: number): number => {
  return scrBookData[bookNum]?.chapters ?? -1;
};

/**
 * Default `platformScripture.booksPresent` project setting value to use while loading or on error:
 * no books present
 *
 * @experimental This export is unstable and may change shape or disappear without notice
 */
export const BOOKS_PRESENT_DEFAULT = '';

/**
 * Book ids for all books that are not considered obsolete in the SIL Canon library, in canonical
 * order.
 *
 * The list to fall back on when a project cannot say which books it has (see
 * {@link getBookIdsFromBooksPresent}). It lives here rather than beside the book-picking UI because
 * the navigation commands that share it run in the main process, which cannot import a React
 * library.
 *
 * @experimental This export is unstable and may change shape or disappear without notice
 */
export const ALL_BOOK_IDS: readonly string[] = Canon.allBookIds.filter(
  (bookId) => !Canon.isObsolete(Canon.bookIdToNumber(bookId)),
);

/**
 * Converts a `platformScripture.booksPresent` flag string ('1' per present book, indexed by
 * canonical book number) into the list of present book ids
 *
 * @param booksPresent The `platformScripture.booksPresent` project setting value
 * @returns The three-letter ids of the books flagged as present, in canonical order
 * @experimental This export is unstable and may change shape or disappear without notice
 */
export function getBookIdsFromBooksPresent(booksPresent: string): string[] {
  const ids: string[] = [];
  // Bound to the canon length. A '1' past the last canonical book would make Canon.bookNumberToId
  // return the '***' placeholder id, which downstream Canon.isObsolete/bookIdToNumber calls choke on
  // (a TypeError that crashes the book-list build). The provider always emits exactly
  // Canon.allBookIds.length flags, so any extra characters are never meaningful — ignore them.
  const bookCount = Math.min(booksPresent.length, Canon.allBookIds.length);
  for (let index = 0; index < bookCount; index += 1) {
    if (booksPresent[index] === '1') ids.push(Canon.bookNumberToId(index + 1));
  }
  return ids;
}

/**
 * Builds a `platformScripture.booksPresent` flag string from a list of book ids: the inverse of
 * {@link getBookIdsFromBooksPresent}. Useful for handing a list of books to a component that takes
 * the flag string, such as one offering a choice of books that are not a project's.
 *
 * @example
 *
 * ```ts
 * getBooksPresentFromBookIds(['LEV', 'GEN']); // '101' followed by 120 '0's
 * ```
 *
 * @param bookIds Three-letter book ids, in any order. Ids that name no canonical book are ignored.
 * @returns A flag string of full canon length, '1' at each listed book's position and '0' elsewhere
 * @experimental This export is unstable and may change shape or disappear without notice
 */
export function getBooksPresentFromBookIds(bookIds: readonly string[]): string {
  const flags = Array.from({ length: Canon.allBookIds.length }, () => '0');
  bookIds.forEach((bookId) => {
    const bookNumber = Canon.bookIdToNumber(bookId);
    if (bookNumber > 0 && bookNumber <= flags.length) flags[bookNumber - 1] = '1';
  });
  return flags.join('');
}

/**
 * Adjusts the book of a Scripture reference by a specified offset.
 *
 * @param scrRef The Scripture reference whose book is to be adjusted.
 * @param offset The number of books to offset the current book by. Positive values move forward,
 *   negative values move backward.
 * @returns A new Scripture reference with the adjusted book. The chapter and verse numbers are
 *   reset to 1. If the resulting book number exceeds the bounds of available books, it is clamped
 *   to the nearest valid book. For books-present-aware stepping that rolls across chapter/book
 *   boundaries (Paratext 9 style), see the `get*Ref` navigation functions in
 *   `platform-bible-react/experimental`.
 */
export const offsetBook = (scrRef: SerializedVerseRef, offset: number): SerializedVerseRef => ({
  book: Canon.bookNumberToId(
    Math.max(
      FIRST_SCR_BOOK_NUM,
      Math.min(Canon.bookIdToNumber(scrRef.book) + offset, LAST_SCR_BOOK_NUM),
    ),
  ),
  chapterNum: 1,
  verseNum: 1,
});

/**
 * Adjusts the chapter of a Scripture reference by a specified offset.
 *
 * @param scrRef The Scripture reference whose chapter is to be adjusted.
 * @param offset The number of chapters to offset the current chapter by. Positive values move
 *   forward, negative values move backward.
 * @returns A new Scripture reference with the adjusted chapter. The verse number is reset to 1. The
 *   chapter number is clamped to stay within valid bounds for the book. For books-present-aware
 *   stepping that rolls across chapter/book boundaries (Paratext 9 style), see the `get*Ref`
 *   navigation functions in `platform-bible-react/experimental`.
 */
export const offsetChapter = (scrRef: SerializedVerseRef, offset: number): SerializedVerseRef => ({
  ...scrRef,
  chapterNum: Math.min(
    Math.max(FIRST_SCR_CHAPTER_NUM, scrRef.chapterNum + offset),
    getChaptersForBook(Canon.bookIdToNumber(scrRef.book)),
  ),
  verseNum: 1,
});

/**
 * Adjusts the verse of a Scripture reference by a specified offset.
 *
 * @param scrRef The Scripture reference whose verse is to be adjusted.
 * @param offset The number of verses to offset the current verse by. Positive values move forward,
 *   negative values move backward.
 * @returns A new Scripture reference with the adjusted verse. The verse number is clamped to stay
 *   within valid bounds for the chapter. For books-present-aware stepping that rolls across
 *   chapter/book boundaries (Paratext 9 style), see the `get*Ref` navigation functions in
 *   `platform-bible-react/experimental`.
 */
export const offsetVerse = (scrRef: SerializedVerseRef, offset: number): SerializedVerseRef => ({
  ...scrRef,
  verseNum: Math.max(FIRST_SCR_VERSE_NUM, scrRef.verseNum + offset),
});

/**
 * https://github.com/ubsicap/Paratext/blob/master/ParatextData/SILScriptureExtensions.cs#L72
 *
 * Convert book number to a localized Id (a short description of the book). This should be used
 * whenever a book ID (short code) is shown to the user. It is primarily needed for people who do
 * not read Roman script well and need to have books identified in a alternate script (e.g. Chinese
 * or Russian)
 *
 * @param bookNumber
 * @param localizationLanguage In BCP 47 format
 * @param getLocalizedString Function that provides the localized versions of the book ids and names
 *   asynchronously.
 * @returns
 */
export async function getLocalizedIdFromBookNumber(
  bookNumber: number,
  localizationLanguage: string,
  getLocalizedString: (item: {
    localizeKey: string;
    languagesToSearch?: string[];
  }) => Promise<string>,
) {
  const id = Canon.bookNumberToId(bookNumber);

  if (!Intl.getCanonicalLocales(localizationLanguage)[0].startsWith('zh'))
    return getLocalizedString({
      localizeKey: `LocalizedId.${id}`,
      languagesToSearch: [localizationLanguage],
    });

  // For Chinese the normal book name is already fairly short.
  const bookName = await getLocalizedString({
    localizeKey: `Book.${id}`,
    languagesToSearch: [localizationLanguage],
  });
  // Grapheme-aware splitting, deliberately, even though both separators are single characters.
  // These are localized book names, so a separator can carry a combining mark — and a decorated
  // separator is part of a larger cluster, which means it is not a separator. Native splits there
  // anyway and orphans the mark onto the front of the next piece. Keep this off native.
  //
  // Split the instance rather than calling the free function twice: the pieces carry the parent's
  // segmentation, so the second split reuses it. The free function takes a bare string and would
  // segment again — the same text again, whenever the name has no hyphen.
  const graphemeName = new GraphemeString(bookName);
  // Some entries carry a second name inside ideographic parentheses. That is the fullwidth left
  // parenthesis U+FF08, which needs the four-digit `\u` escape: `\xff08` takes only the first two
  // hex digits and yields the three characters `ÿ08`, which no book name contains.
  const beforeParenthesis = graphemeName.split('-')[0].split('\uff08')[0];
  return beforeParenthesis.toString().trim();
}

/**
 * Get the Scripture reference as an easily comparable/sortable integer, without considering the
 * verse.
 *
 * @param scrRef The Scripture reference.
 * @returns An integer where the first three digits represent the book, the next three represent the
 *   chapter and the last three represent the verse.
 */
export function scrRefToBBBCCC(scrRef: SerializedVerseRef): number {
  return new VerseRef(Canon.bookIdToNumber(scrRef.book), scrRef.chapterNum, scrRef.verseNum).BBBCCC;
}

/**
 * Get the Scripture reference as an easily comparable/sortable integer.
 *
 * @param scrRef The Scripture reference.
 * @returns An integer where the first three digits represent the book, the next three represent the
 *   chapter and the last three represent the verse.
 */
export function scrRefToBBBCCCVVV(scrRef: SerializedVerseRef): number {
  return new VerseRef(Canon.bookIdToNumber(scrRef.book), scrRef.chapterNum, scrRef.verseNum)
    .BBBCCCVVV;
}

/**
 * Compares two Scripture references canonically.
 *
 * @param scrRef1 The first Scripture reference to compare.
 * @param scrRef2 The second Scripture reference to compare.
 * @returns A number indicating the result of the comparison: - Negative value if scrRef1 precedes
 *   scrRef2 in sorting order. - Zero if scrRef1 and scrRef2 are equivalent in sorting order. -
 *   Positive value if scrRef1 follows scrRef2 in sorting order.
 */
export function compareScrRefs(scrRef1: SerializedVerseRef, scrRef2: SerializedVerseRef): number {
  // TODO: consider edge cases for invalid references (current implementation should suffice for
  // all but the most extreme cases)
  return scrRefToBBBCCCVVV(scrRef1) - scrRefToBBBCCCVVV(scrRef2);
}

/** Get the localized string key for a given scroll group Id (or no scroll group if `undefined`) */
export function getLocalizeKeyForScrollGroupId(
  scrollGroupId: ScrollGroupId | undefined | 'undefined',
): LocalizeKey {
  return `%scrollGroup_${scrollGroupId}%`;
}

/**
 * Default English localizations for scroll group ids: `'Ø'` for `undefined` and `'A'`–`'Z'` for ids
 * 0–25. Keyed by {@link getLocalizeKeyForScrollGroupId}. Used as the fallback map for
 * scroll-group-aware UI (selectors, badges, chips) before user-supplied localized strings load and
 * as a stable lookup table for code that only needs the letter representation.
 */
export const DEFAULT_SCROLL_GROUP_LOCALIZED_STRINGS = {
  [getLocalizeKeyForScrollGroupId('undefined')]: 'Ø',
  [getLocalizeKeyForScrollGroupId(0)]: 'A',
  [getLocalizeKeyForScrollGroupId(1)]: 'B',
  [getLocalizeKeyForScrollGroupId(2)]: 'C',
  [getLocalizeKeyForScrollGroupId(3)]: 'D',
  [getLocalizeKeyForScrollGroupId(4)]: 'E',
  [getLocalizeKeyForScrollGroupId(5)]: 'F',
  [getLocalizeKeyForScrollGroupId(6)]: 'G',
  [getLocalizeKeyForScrollGroupId(7)]: 'H',
  [getLocalizeKeyForScrollGroupId(8)]: 'I',
  [getLocalizeKeyForScrollGroupId(9)]: 'J',
  [getLocalizeKeyForScrollGroupId(10)]: 'K',
  [getLocalizeKeyForScrollGroupId(11)]: 'L',
  [getLocalizeKeyForScrollGroupId(12)]: 'M',
  [getLocalizeKeyForScrollGroupId(13)]: 'N',
  [getLocalizeKeyForScrollGroupId(14)]: 'O',
  [getLocalizeKeyForScrollGroupId(15)]: 'P',
  [getLocalizeKeyForScrollGroupId(16)]: 'Q',
  [getLocalizeKeyForScrollGroupId(17)]: 'R',
  [getLocalizeKeyForScrollGroupId(18)]: 'S',
  [getLocalizeKeyForScrollGroupId(19)]: 'T',
  [getLocalizeKeyForScrollGroupId(20)]: 'U',
  [getLocalizeKeyForScrollGroupId(21)]: 'V',
  [getLocalizeKeyForScrollGroupId(22)]: 'W',
  [getLocalizeKeyForScrollGroupId(23)]: 'X',
  [getLocalizeKeyForScrollGroupId(24)]: 'Y',
  [getLocalizeKeyForScrollGroupId(25)]: 'Z',
};

/**
 * Gets a list of localized string keys for provided scroll group Ids. Uses
 * {@link getLocalizeKeyForScrollGroupId} internally
 *
 * @example
 *
 * ```typescript
 * getLocalizeKeysForScrollGroupIds([undefined, 0, 1, 2, 3, 4]);
 * // Gives localized string keys for the provided scroll group ids in an array
 * ```
 *
 * @param scrollGroupIds Scroll group ids to include
 * @returns List of localized string keys for scroll group Ids
 */
export function getLocalizeKeysForScrollGroupIds(scrollGroupIds: (ScrollGroupId | undefined)[]) {
  return scrollGroupIds.map((scrollGroupId) => getLocalizeKeyForScrollGroupId(scrollGroupId));
}

/**
 * Get the formatted or provided book name of a Scripture reference
 *
 * @param scrRef The Scripture reference to format.
 * @param optionOrLocalizedBookName Either 'id' (the default) to format using the "standard" (as
 *   defined by SIL/UBS) 3-letter book ID, 'English' to format using the English book name spelled
 *   out, or some other string (e.g., a localized book name, vernacular abbreviation, FCBH book id,
 *   etc.) to use.
 * @returns The formatted or provided book name of a Scripture reference
 */
export function getBookNameFromVerseRef(
  scrRef: SerializedVerseRef,
  optionOrLocalizedBookName?: 'id' | 'English' | string,
): string {
  switch (optionOrLocalizedBookName) {
    case 'English':
      return Canon.bookIdToEnglishName(scrRef.book);
    case 'id':
    case undefined:
      return scrRef.book;
    default:
      return optionOrLocalizedBookName;
  }
}

/** Formatting options for formatScrRef */
export type FormatScrRefOptions = {
  /**
   * Either 'id' (the default) to format using the "standard" (as defined by SIL/UBS) 3-letter book
   * ID, 'English' to format using the English book name spelled out, or some other string (e.g., a
   * localized book name, vernacular abbreviation, FCBH book id, etc.) to use.
   */
  optionOrLocalizedBookName?: 'id' | 'English' | string;
  /** The character(s) used to separate the chapter number from the verse number. */
  chapterVerseSeparator?: string;
  /** The character(s) used to separate the book from the chapter number. */
  bookChapterSeparator?: string;
};

/**
 * Formats a Scripture reference
 *
 * @param scrRef The Scripture reference to format.
 * @param formatScrRefOptions Optional FormatScrRefOptions to format the scripture reference.
 *   Default chapterVerseSepator is a colon (:). Default chapterVerseSeparator is a single space.
 * @returns The formatted reference.
 */
export function formatScrRefWithOptions(
  scrRef: SerializedVerseRef,
  formatScrRefOptions?: FormatScrRefOptions,
) {
  const bookName = getBookNameFromVerseRef(scrRef, formatScrRefOptions?.optionOrLocalizedBookName);
  const bookChapterSeparator = formatScrRefOptions?.bookChapterSeparator ?? ' ';
  const chapterVerseSeparator = formatScrRefOptions?.chapterVerseSeparator ?? ':';
  return `${bookName}${bookChapterSeparator}${scrRef.chapterNum}${chapterVerseSeparator}${scrRef.verseNum}`;
}

/**
 * Formats a Scripture reference
 *
 * @param scrRef The Scripture reference to format.
 * @param optionOrLocalizedBookName Either 'id' (the default) to format using the "standard" (as
 *   defined by SIL/UBS) 3-letter book ID, 'English' to format using the English book name spelled
 *   out, or some other string (e.g., a localized book name, vernacular abbreviation, FCBH book id,
 *   etc.) to use.
 * @param chapterVerseSeparator The character(s) used to separate the chapter number from the verse
 *   number. Default is a colon (:).
 * @param bookChapterSeparator The character(s) used to separate the book from the chapter number.
 *   Default is a single space.
 * @returns The formatted reference.
 */
export function formatScrRef(
  scrRef: SerializedVerseRef,
  optionOrLocalizedBookName?: 'id' | 'English' | string,
  chapterVerseSeparator?: string,
  bookChapterSeparator?: string,
): string {
  return formatScrRefWithOptions(scrRef, {
    optionOrLocalizedBookName,
    chapterVerseSeparator,
    bookChapterSeparator,
  });
}

/**
 * Formats chapter and/or verse number of a Scripture reference. Negative chapter or verse results
 * in omitting that part.
 *
 * @param scrRef The Scripture reference to format.
 * @param chapterVerseSeparator The characters(s) used to separate the chapter number from the verse
 *   number. Default is a colon (:).
 * @returns The formatted chapter and/or verse.
 */
export function formatChapterAndVerseWithOptionalParts(
  scrRef: SerializedVerseRef,
  chapterVerseSeparator?: string,
): string {
  const formattedVerse =
    scrRef.verseNum < 0 ? '' : `${chapterVerseSeparator ?? ':'}${scrRef.verseNum}`;
  return scrRef.chapterNum < 0 ? '' : `${scrRef.chapterNum}${formattedVerse}`;
}

/**
 * Formats a Scripture reference, leaving out the parts it doesn't have: an empty book name, a
 * negative chapter (which leaves out the verse too) or a negative verse.
 *
 * TODO: handle positive verse number, when chapter is negative, like `Romans -1:5`
 *
 * TODO: handle books without chapters, like `Jude 5`
 *
 * @example
 *
 * ```ts
 * formatScrRefWithOptionalParts(
 *   { book: 'GEN', chapterNum: 1, verseNum: -1 },
 *   { optionOrLocalizedBookName: 'English' },
 * ); // 'Genesis 1'
 * formatScrRefWithOptionalParts({ book: 'GEN', chapterNum: 1, verseNum: 2 }); // 'GEN 1:2'
 * ```
 *
 * @param scrRef The Scripture reference to format.
 * @param options Optional FormatScrRefOptions to format the scripture reference. By default the
 *   book is its 3-letter ID, the book and chapter are separated by a single space, and the chapter
 *   and verse by a colon (:).
 * @returns The formatted reference: the book, chapter and verse, or the parts of them that are
 *   present. A verse is only ever shown after its chapter. Empty if no part is present.
 * @experimental This export is unstable and may change shape or disappear without notice
 */
export function formatScrRefWithOptionalParts(
  scrRef: SerializedVerseRef,
  options?: FormatScrRefOptions,
): string {
  const book = getBookNameFromVerseRef(scrRef, options?.optionOrLocalizedBookName);
  const chapterAndVerse = formatChapterAndVerseWithOptionalParts(
    scrRef,
    options?.chapterVerseSeparator,
  );
  return `${book}${book && chapterAndVerse ? (options?.bookChapterSeparator ?? ' ') : ''}${chapterAndVerse}`;
}

/**
 * Options to format a scripture reference or range
 *
 * Extends FormatScrRefOptions
 */
export type FormatScrRefRangeOptions = FormatScrRefOptions & {
  /** See optionOrLocalizedBookName */
  endRefOptionOrLocalizedBookName?: 'id' | 'English' | string;
  /** The character(s) used to separate the two references. */
  rangeSeparator?: string;
  /** Wether or not to repeat the book name in the end reference if it is the same. Default false. */
  repeatBookName?: boolean;
};

/**
 * Formats a range of two Scripture references. Empty book, negative chapter or verse results in
 * omitting that part.
 *
 * @param startScrRef The Scripture reference to format at the start of the range.
 * @param endScrRef The Scripture reference to format at the end of the range.
 * @param options Optional FormatScrRefRangeOptions to format the scripture reference range. Default
 *   range separator is a hyphen surrounded by two spaces. Default book name options for the end ref
 *   are the book name options for the start ref. The book name is not repeated by default.
 * @returns The formatted range.
 */
export function formatScrRefRange(
  startScrRef: SerializedVerseRef,
  endScrRef: SerializedVerseRef,
  options?: FormatScrRefRangeOptions,
): string {
  const formattedStartRef = formatScrRefWithOptionalParts(startScrRef, options);
  if (compareScrRefs(startScrRef, endScrRef) === 0) return formattedStartRef;

  const endRefBookName =
    startScrRef.book === endScrRef.book && !options?.repeatBookName
      ? ''
      : (options?.endRefOptionOrLocalizedBookName ?? options?.optionOrLocalizedBookName);
  const formattedEndRef = formatScrRefWithOptionalParts(endScrRef, {
    ...options,
    optionOrLocalizedBookName: endRefBookName,
  });

  return `${formattedStartRef}${options?.rangeSeparator ?? ' - '}${formattedEndRef}`;
}

/**
 * Represents the major sections of the Bible and extra materials. Used for grouping and filtering
 * books in the book selector.
 */
export enum Section {
  /** Old Testament books (Genesis through Malachi) */
  OT = 'OT',
  /** New Testament books (Matthew through Revelation) */
  NT = 'NT',
  /** Deuterocanonical books (e.g. Tobit, Judith, 1-2 Maccabees) */
  DC = 'DC',
  /** Additional materials not part of the biblical canon (e.g. XXA, XXB etc.) */
  Extra = 'Extra',
}

/**
 * Determines which section a book belongs to based on its ID
 *
 * @param bookId The ID of the book (e.g., 'GEN', 'MAT')
 * @returns The section (OT, NT, DC, or Extra) that the book belongs to
 * @throws Error if the book ID is not recognized or cannot be categorized
 */
export const getSectionForBook = (bookId: string): Section => {
  if (Canon.isBookOT(bookId)) return Section.OT;
  if (Canon.isBookNT(bookId)) return Section.NT;
  if (Canon.isBookDC(bookId)) return Section.DC;
  if (Canon.isExtraMaterial(bookId)) return Section.Extra;

  throw new Error(`Unknown section for book: ${bookId}`);
};

// #region white space functions

const nonSemanticWhiteSpaceRegex =
  // Using unicode control characters to be very explicit about which characters we are using.
  // The first 6 characters are the control characters \f\n\r\t\v.
  // eslint-disable-next-line no-control-regex
  /^[\u000C\u000A\u000D\u0009\u000B\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u200B\u0085]+$/;
/**
 * Determines whether a string contains one or more "non-meaningful" white space characters
 * according to `ParatextData.dll` and no other characters.
 *
 * "Non-meaningful" white space according to `ParatextData.dll` is white space (according to
 * {@link isWhiteSpace}) other than IDEOGRAPHIC SPACE (U+3000) and also includes ZWSP (U+200B)
 *
 * This function is a direct translation of `UsfmToken.IsNonSemanticWhiteSpace` from
 * `ParatextData.dll`
 *
 * @param ch Single character or a string of characters
 * @returns `true` if the string consists of one or more "non-meaningful" white space characters and
 *   no other characters, `false` otherwise
 */
function isNonSemanticWhiteSpace(ch: string) {
  return nonSemanticWhiteSpaceRegex.test(ch);
}

/**
 * The contents (without surrounding `[` `]`) of a regex character class matching
 * Paratext-9-selectable invisible characters and white space characters.
 *
 * These are the characters listed in [Paratext 9's "Whitespace and invisible characters
 * drop-down"](https://vimeo.com/1065977349) that the user can insert into the text:
 *
 * | Code point | Name                  |
 * | ---------- | --------------------- |
 * | U+200D     | Zero-width joiner     |
 * | U+2003     | Em space              |
 * | U+2002     | En space              |
 * | U+0020     | Space                 |
 * | U+00A0     | No-break space        |
 * | U+202F     | Narrow no-break space |
 * | U+2009     | Thin space            |
 * | U+200A     | Hair space            |
 * | U+3000     | Ideographic space     |
 * | U+200B     | Zero-width space      |
 * | U+200C     | Zero-width non-joiner |
 * | U+2060     | Word joiner           |
 * | U+200E     | Left-to-right mark    |
 * | U+200F     | Right-to-left mark    |
 *
 * **Usage in regex character classes:** wrap this in `[` `]` to create a character class, e.g.:
 *
 * ```ts
 * const regex = new RegExp(`[${SELECTABLE_INVISIBLE_CHAR_OR_WHITESPACE_CLASS}]`);
 * ```
 *
 * Note: more white space characters are allowed in Paratext 9 but are not selectable in the UI and
 * are not supported as thoroughly as these characters are. See {@link isWhiteSpace} for more
 * information.
 *
 * This corresponds to the character set used by `CharExtensions.IsInvisibleCharOrWhitespace` from
 * `ParatextData.dll`
 */
export const SELECTABLE_INVISIBLE_CHAR_OR_WHITESPACE_CLASS =
  '\u200d\u2003\u2002\u0020\u00a0\u202f\u2009\u200a\u3000\u200b\u200c\u2060\u200e\u200f';

const invisibleCharOrWhiteSpaceRegex = new RegExp(
  `^[${SELECTABLE_INVISIBLE_CHAR_OR_WHITESPACE_CLASS}]+$`,
  'u',
);
/**
 * Determines whether a string contains one or more Paratext-9-selectable invisible characters or
 * white space characters and no other characters.
 *
 * The set of characters tested is {@link SELECTABLE_INVISIBLE_CHAR_OR_WHITESPACE_CLASS}.
 *
 * Note: more white space characters are allowed in Paratext 9 but are not selectable in the UI and
 * are not supported as thoroughly as these characters are. See {@link isWhiteSpace} for more
 * information.
 *
 * This function is a direct translation of `CharExtensions.IsInvisibleCharOrWhitespace` from
 * `ParatextData.dll`
 *
 * @param ch Single character or a string of characters
 * @returns `true` if the string consists of one or more Paratext-9-selectable invisible characters
 *   or white space characters and no other characters, `false` otherwise
 */
export function isSelectableInvisibleCharOrWhiteSpace(ch: string) {
  return invisibleCharOrWhiteSpaceRegex.test(ch);
}

/**
 * Converts all control characters, carriage returns, and tabs into spaces and then strips duplicate
 * spaces.
 *
 * This is mainly intended for use with individual Scripture strings in USFM, USX, USJ, etc. format.
 * It is not intended to implement the [USFM white space definition or reduction
 * rules](https://docs.usfm.bible/usfm/3.1/whitespace.html) but strictly follows Paratext 9's white
 * space rules. It is generally best suited to normalizing spaces within a Scripture marker as it
 * removes all newlines.
 *
 * This function is a direct translation of `UsfmToken.RegularizeSpaces` from `ParatextData.dll`
 */
export function normalizeScriptureSpaces(str: string): string {
  let result = '';
  let lastCharWasSpace = false;
  // Initialized to placeholder previous character
  let prevCh = '\0';
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    // Control characters, CR/LF, and TAB become spaces
    if (ch.charCodeAt(0) < 32) {
      if (!lastCharWasSpace) result += ' ';
      lastCharWasSpace = true;
    } else if (
      !lastCharWasSpace &&
      ch === ZWSP &&
      i + 1 < str.length &&
      isNonSemanticWhiteSpace(str[i + 1])
    ) {
      // ZWSP is redundant if followed by a space
    } else if (isNonSemanticWhiteSpace(ch)) {
      // Keep other kinds of spaces
      if (!lastCharWasSpace) result += ch;
      lastCharWasSpace = true;
    } else if (isSelectableInvisibleCharOrWhiteSpace(ch) && prevCh === ch) {
      // If the char is a whitespace or invisible char that has not already been handled and is a
      // duplicate, remove the duplicate
    } else {
      result += ch;
      lastCharWasSpace = false;
    }

    prevCh = ch;
  }

  return result;
}

/**
 * Determines whether the array of marker contents is "empty" meaning it is undefined, is an empty
 * array, or has just `undefined` or `''` in it
 *
 * Paratext passed up "\va \va*" which had no content array coming in translated to USJ, but the
 * editor put a content array with an empty string. So this will help them be considered equal.
 */
function isUsjContentEmpty(content: MarkerContent[] | undefined) {
  if (!content) return true;
  if (content.length === 0) return true;
  return content.length === 1 && (content[0] === undefined || content[0] === '');
}

/**
 * The text of `graphemeString` with trailing whitespace graphemes removed. Scans the existing
 * segmentation for the cut point and then slices once, so it costs a single pass over the text.
 *
 * Not a `/\s+$/` replace, which would be faster: `isWhiteSpace` is not JavaScript's `\s`. It
 * includes NEXT LINE (U+0085), which `\s` does not, and excludes ZWNBSP (U+FEFF), which `\s`
 * matches — so a regex would trim a byte-order mark and leave a NEL. Working in clusters is
 * incidental rather than load-bearing: no cluster can end in a whitespace character without being
 * entirely whitespace, since whitespace is never an Extend, so this agrees with a character-wise
 * scan using the same predicate on every input.
 */
function trimEndOfGraphemes(graphemeString: GraphemeString): string {
  const { length } = graphemeString;
  let end = length;
  while (end > 0 && isWhiteSpace(graphemeString.charAt(end - 1))) end -= 1;
  // Slicing would copy the grapheme array to reach the same text. Roughly half the calls here trim
  // nothing, so answer those without the copy.
  if (end === length) return graphemeString.toString();
  return graphemeString.slice(0, end).toString();
}

/**
 * Determines if the content object is the final child of a parent that is a block-level marker.
 *
 * We do not need to walk up the ancestors to the _closest_ block marker because spaces are
 * preserved at the end of in-line markers even at the end of a paragraph. We just need to know if
 * the parent is a block marker because space at the end of a block marker is not preserved.
 *
 * @param contentObject USJ document or marker to check
 * @param parent Parent object of `contentObject`. If `contentObject` is a USJ document, this should
 *   be `undefined`.
 * @returns `true` if `contentObject` is the final child of the closest block-level marker; `false`
 *   otherwise
 */
function isAtEndOfBlockMarker(
  contentObject: MarkerContent | Usj,
  parent: MarkerObject | Usj | undefined,
) {
  if (!parent) return false;
  // If the parent is not a block-level marker, the content object is not at the end of a block-level marker
  if (!BLOCK_MARKER_TYPES.includes(parent.type)) return false;

  if (!parent.content)
    throw new Error(
      `Parent ${JSON.stringify(parent)} of ${JSON.stringify(contentObject)} does not have a content array! This should not happen!`,
    );
  // If the content object is not the last in its parent, it is not at the end of a block-level marker
  if (contentObject !== parent.content[parent.content.length - 1]) return false;

  return true;
}

/**
 * {@link normalizeScriptureSpaces}, except a non-breaking space counts as content rather than as
 * spacing.
 *
 * Paratext regularizes spaces while TOKENIZING USFM, where a non-breaking space is still the escape
 * `~` — an ordinary, non-whitespace byte — so a `~` beside a space always survives into the tokens.
 * By the time the text is USJ that escape has already become U+00A0, so running the tokenizer's
 * rule a second time would fold it into the neighbouring space. Comparing USJ that way reports "no
 * difference" for an edit that added a `~`, which is why this variant exists: normalize each
 * NBSP-delimited segment on its own and put the NBSPs back, which is exactly what Paratext's own
 * pass does when it walks over a `~`.
 *
 * @param str String to normalize
 * @returns The normalized string
 */
function normalizeScriptureSpacesTreatingNbspAsContent(str: string): string {
  return str.split(NBSP).map(normalizeScriptureSpaces).join(NBSP);
}

/**
 * Determines if the USJ documents or markers (and all contents) are equivalent after regularizing
 * spaces according to the way `ParatextData.dll` does.
 *
 * Note that this will not work properly if there ever exist any properties of USJ document or USJ
 * markers other than `content` that are complex objects like arrays or objects as the properties
 * are shallow equaled.
 *
 * @param a First USJ document or marker to compare
 * @param aParent Parent object of `a`. If `a` is a USJ document, this should be `undefined`.
 * @param b Second USJ document or marker to compare
 * @param bParent Parent object of `b`. If `b` is a USJ document, this should be `undefined`.
 * @param ignoreDirectionMarks Whether LRM/RLM characters are dropped from text before comparing
 */
function areUsjContentsEqualExceptWhitespaceInternal(
  a: MarkerContent | Usj | undefined,
  aParent: MarkerObject | Usj | undefined,
  b: MarkerContent | Usj | undefined,
  bParent: MarkerObject | Usj | undefined,
  ignoreDirectionMarks: boolean,
) {
  if (!a && !b) return true;
  if (!a || !b) return false;

  const aIsString = isString(a);
  const bIsString = isString(b);
  if (aIsString && bIsString) {
    const aNormalized = normalizeScriptureSpacesTreatingNbspAsContent(
      ignoreDirectionMarks ? a.replace(DIRECTION_MARKS_REGEX, '') : a,
    );
    const bNormalized = normalizeScriptureSpacesTreatingNbspAsContent(
      ignoreDirectionMarks ? b.replace(DIRECTION_MARKS_REGEX, '') : b,
    );
    // Check to see if their regularized forms are equal. If so, they're equal. If not, they may still
    // be equal if they are at the end of a block-level marker and the only difference is space at the end.
    // If at the end of a block-level marker with space at the end, take off the final space and compare again
    if (aNormalized !== bNormalized) {
      // Segment `a` once: both the whitespace check and the trim below reuse that work instead of
      // re-segmenting.
      const aGraphemes = new GraphemeString(aNormalized);
      // PERF: `b` is segmented only if something actually reads it. The check below short-circuits
      // whenever `a` ends in whitespace, and either block-marker guard can return first.
      let bGraphemesCache: GraphemeString | undefined;
      const bGraphemes = () => {
        bGraphemesCache ??= new GraphemeString(bNormalized);
        return bGraphemesCache;
      };

      // If neither ends in whitespace, they are not equal
      if (!isWhiteSpace(aGraphemes.at(-1) ?? '') && !isWhiteSpace(bGraphemes().at(-1) ?? ''))
        return false;

      // If either is not at the end of a block-level marker, they are not equal
      if (!isAtEndOfBlockMarker(a, aParent)) return false;
      if (!isAtEndOfBlockMarker(b, bParent)) return false;

      // If they are not equal after trimming, they are not equal. Compare the text: `===` on two
      // instances asks whether they are the same object, which is not the question here.
      if (trimEndOfGraphemes(aGraphemes) !== trimEndOfGraphemes(bGraphemes())) return false;
    }
  } else if (!aIsString && !bIsString) {
    // We have determined they are not strings, so they must be objects with various simple properties and possibly a `content` array
    const aObject: MarkerObject | Usj = a;
    const bObject: MarkerObject | Usj = b;
    // Check if all properties are present and equal. We will check `content` separately
    // Seems Object.keys doesn't support proper key typing? Asserting to the key types
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    const aKeys = Object.keys(aObject).filter(
      (key) => key !== 'content',
    ) as (keyof typeof aObject)[];
    if (aKeys.length !== Object.keys(bObject).filter((key) => key !== 'content').length)
      return false;
    if (aKeys.some((key) => !(key in bObject) || aObject[key] !== bObject[key])) return false;

    // Check that both `content`s are equal
    const isAContentEmpty = isUsjContentEmpty(aObject.content);
    const isBContentEmpty = isUsjContentEmpty(bObject.content);
    // If one is empty and the other is not, they are not equal
    if (isAContentEmpty !== isBContentEmpty) return false;
    // If both are empty, they are equal. If neither is empty, do more testing
    if (!isAContentEmpty && !isBContentEmpty) {
      // Although TypeScript doesn't realize `!isUsjContentEmpty(a)` means a is an array, we know
      // they are both arrays, so we can access the content with a bang.
      /* eslint-disable no-type-assertion/no-type-assertion */
      let aContent: MarkerContent[] = aObject.content!;
      let bContent: MarkerContent[] = bObject.content!;
      /* eslint-enable no-type-assertion/no-type-assertion */

      // If either of the two contents is block-level and has an extra whitespace string at the end, remove it
      const aLast = aContent[aContent.length - 1];
      if (BLOCK_MARKER_TYPES.includes(aObject.type) && isString(aLast) && isWhiteSpace(aLast))
        aContent = aContent.slice(0, -1);

      // If either of the two contents is block-level and has an extra whitespace string at the end, remove it
      const bLast = bContent[bContent.length - 1];
      if (BLOCK_MARKER_TYPES.includes(bObject.type) && isString(bLast) && isWhiteSpace(bLast))
        bContent = bContent.slice(0, -1);

      if (aContent.length !== bContent.length) return false;
      for (let i = 0; i < aContent.length; i += 1) {
        if (
          !areUsjContentsEqualExceptWhitespaceInternal(
            aContent[i],
            aObject,
            bContent[i],
            bObject,
            ignoreDirectionMarks,
          )
        )
          return false;
      }
    }
  } else {
    return false;
  }

  return true;
}

/**
 * Determines if the USJ documents or markers (and all contents) are equivalent after regularizing
 * spaces according to the way `ParatextData.dll` does.
 *
 * Note that this will not work properly if there ever exist any properties of USJ document or USJ
 * markers other than `content` that are complex objects like arrays or objects as the properties
 * are shallow equaled.
 *
 * @param options `ignoreDirectionMarks`: also treat text that differs only by left-to-right
 *   (U+200E) or right-to-left (U+200F) marks as equal, as Paratext 9 does when deciding whether a
 *   save changed anything. Off by default because a sync that adopts incoming text must still see
 *   an added direction mark.
 */
export function areUsjContentsEqualExceptWhitespace(
  a: Usj | undefined,
  b: Usj | undefined,
  options?: { ignoreDirectionMarks?: boolean },
) {
  return areUsjContentsEqualExceptWhitespaceInternal(
    a,
    undefined,
    b,
    undefined,
    options?.ignoreDirectionMarks ?? false,
  );
}

// #endregion

/**
 * Collects the distinct markers actually present in a USJ document.
 *
 * The scripture editor warns "Unexpected <kind> marker" for any marker in the USJ it doesn't
 * recognize as a built-in USFM marker. Handbook/commentary resources use extra markers (e.g. `pn`,
 * `jmp`, `xtSee`) that aren't built-ins, so a consumer can pass this document-derived set to the
 * editor as `options.nodes.extraValidMarkers` to suppress those warnings — scoped to the resource
 * actually being displayed, never a global list.
 *
 * The editor's `isValidMarker` is additive (a marker is valid if it is built-in OR listed in
 * `extraValidMarkers`), so returning markers that are already built-in valid is a harmless no-op;
 * callers therefore don't need the editor's internal built-in list (which it doesn't export) to
 * compute a "delta". `z`-prefixed markers are omitted because the editor already treats every
 * `z...` custom marker as unconditionally valid.
 *
 * Because this returns every marker the document uses, the editor will not warn about any marker in
 * these panels — including genuine typos or bad data in the resource. That is an accepted
 * trade-off: the warning is a `logger.warn` diagnostic (warn-and-continue; rendering is identical
 * whether or not it fires), and these consumers are read-only resource viewers (`isReadonly:
 * true`), not the editable authoring editor — so typo-catching still works where authors actually
 * edit. Do not narrow this to an "extra-only" delta: that would require the editor's internal
 * built-in marker lists, which it deliberately doesn't export, forcing either a re-coupling to the
 * editor package or a duplicated list that drifts. Passing everything the document uses is the
 * correct consequence of core not owning the editor's marker definitions.
 *
 * @param usj The USJ document being displayed (e.g. the chapter USJ handed to the editor).
 * @returns The distinct non-`z` markers found anywhere in the document, in first-seen order. Empty
 *   when `usj` is undefined or contains no markers, so callers can omit the option (opt-in, no
 *   behavior change) for content that needs nothing extra.
 */
export function collectUsjMarkers(usj: Usj | undefined): string[] {
  const markers: string[] = [];
  const seen = new Set<string>();

  const visit = (content: MarkerContent[] | undefined): void => {
    if (!content) return;
    content.forEach((node) => {
      // String nodes are text runs, not markers.
      if (isString(node)) return;
      const { marker } = node;
      if (marker && !marker.startsWith('z') && !seen.has(marker)) {
        seen.add(marker);
        markers.push(marker);
      }
      visit(node.content);
    });
  };

  visit(usj?.content);
  return markers;
}
