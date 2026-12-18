/**
 * The chapters the Exegetical research bet has source text for — Genesis 1, Exodus 1 and 1
 * Chronicles 29 in Hebrew, John 1 in Greek — and the one dictionary their words share, so an
 * entry's occurrences reach across the chapters where its lemma recurs.
 */
import {
  LEXICON as GENESIS_1_LEXICON,
  type HebrewWord,
  type LexicalEntry,
  SOURCE_VERSES as GENESIS_1_VERSES,
  type SourceVerse,
} from './exegetical-hebrew.data';
import { bookInfo } from '../combined-text.data';
import { EXODUS_1_LEXICON, EXODUS_1_VERSES } from './exegetical-exodus-1.data';
import {
  FIRST_CHRONICLES_29_LEXICON,
  FIRST_CHRONICLES_29_VERSES,
} from './exegetical-1-chronicles-29.data';
import { JOHN_1_LEXICON, JOHN_1_VERSES } from './exegetical-john-1.data';

/** The original language of a chapter: Biblical Hebrew or Koine Greek. */
export type SourceLanguage = 'hbo' | 'grc';

export type SourceChapter = {
  book: string;
  bookName: string;
  chapter: number;
  language: SourceLanguage;
  /** The English translation beside the source text, which the words' `english` phrases mark. */
  english: { label: string; name: string };
  verses: readonly SourceVerse[];
  /** The verses tagged, for the sample note, e.g. "1–5, 21 and 26–27". */
  coverage: string;
};

const BSB = { label: 'BSB+', name: 'Berean Standard Bible' };
const KJV = { label: 'KJV', name: 'King James Version' };

export const SOURCE_CHAPTERS: readonly SourceChapter[] = [
  {
    book: 'GEN',
    bookName: 'Genesis',
    chapter: 1,
    language: 'hbo',
    english: BSB,
    verses: GENESIS_1_VERSES,
    coverage: '1–5, 21 and 26–27',
  },
  {
    book: 'EXO',
    bookName: 'Exodus',
    chapter: 1,
    language: 'hbo',
    english: KJV,
    verses: EXODUS_1_VERSES,
    coverage: '1–22',
  },
  {
    book: '1CH',
    bookName: '1 Chronicles',
    chapter: 29,
    language: 'hbo',
    english: KJV,
    verses: FIRST_CHRONICLES_29_VERSES,
    coverage: '10–13',
  },
  {
    book: 'JHN',
    bookName: 'John',
    chapter: 1,
    language: 'grc',
    english: KJV,
    verses: JOHN_1_VERSES,
    coverage: '1–51',
  },
];

/** Every entry of the tagged chapters, Hebrew and Greek (whose ids start with `g-`). */
export const LEXICON: Readonly<Record<string, LexicalEntry>> = {
  ...GENESIS_1_LEXICON,
  ...EXODUS_1_LEXICON,
  ...FIRST_CHRONICLES_29_LEXICON,
  ...JOHN_1_LEXICON,
};

/** A chapter, by book and chapter number. */
export type ChapterKey = { book: string; chapter: number };

export function sourceChapter({ book, chapter }: ChapterKey): SourceChapter | undefined {
  return SOURCE_CHAPTERS.find(
    (candidate) => candidate.book === book && candidate.chapter === chapter,
  );
}

export function isSameChapter(a: ChapterKey | undefined, b: ChapterKey | undefined) {
  return !!a && !!b && a.book === b.book && a.chapter === b.chapter;
}

/** "GEN 1:3". */
export function chapterVerseRef({ book, chapter }: ChapterKey, verse: number) {
  return `${book} ${chapter}:${verse}`;
}

/** The books of the Bible in canonical order, by their codes. */
const BOOK_ORDER = (
  'GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA ' +
  'JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO ' +
  '2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV'
).split(' ');

/** A verse of a chapter. */
export type VerseKey = ChapterKey & { verse: number };

/** Compares two verses in canonical order: by book, then chapter, then verse. */
export function canonicalOrder(a: VerseKey, b: VerseKey) {
  return (
    BOOK_ORDER.indexOf(a.book) - BOOK_ORDER.indexOf(b.book) ||
    a.chapter - b.chapter ||
    a.verse - b.verse
  );
}

/** "GEN 2:3" as a verse; undefined for anything else. */
export function parseVerseRef(ref: string): VerseKey | undefined {
  const match = /^([1-3A-Z]{3}) (\d+):(\d+)$/.exec(ref);
  if (!match) return undefined;
  return { book: match[1], chapter: Number(match[2]), verse: Number(match[3]) };
}

/** "Genesis 1". */
export function chapterName(key: ChapterKey) {
  return `${bookInfo(key.book)?.name ?? key.book} ${key.chapter}`;
}

/** Whether an entry is Greek (written left to right) rather than Hebrew. */
export const isGreekEntry = (lemmaId: string) => lemmaId.startsWith('g-');

/** The `lang` and `dir` to write a chapter's words, or an entry's, with. */
export function scriptOf(language: SourceLanguage): { lang: string; dir: 'rtl' | 'ltr' } {
  return language === 'grc' ? { lang: 'grc', dir: 'ltr' } : { lang: 'hbo', dir: 'rtl' };
}

export const entryScript = (lemmaId: string) => scriptOf(isGreekEntry(lemmaId) ? 'grc' : 'hbo');

/** Where one word of the tagged chapters is. */
export type WordLocation = ChapterKey & { verse: number; index: number };

/** One place in the tagged chapters that uses an entry. */
export type ChapterOccurrence = WordLocation & { word: HebrewWord };

export function sourceVerse(location: ChapterKey & { verse: number }): SourceVerse | undefined {
  return sourceChapter(location)?.verses.find((candidate) => candidate.verse === location.verse);
}

export function wordAt(location: WordLocation | undefined): HebrewWord | undefined {
  return location ? sourceVerse(location)?.words[location.index] : undefined;
}

/**
 * The words that use an entry (in one sense, if given), in text order: in one chapter, or in every
 * tagged chapter when `chapter` is undefined.
 */
export function chapterOccurrences(
  lemmaId: string,
  sense?: number,
  chapter?: ChapterKey,
): ChapterOccurrence[] {
  return SOURCE_CHAPTERS.filter(
    (candidate) => !chapter || isSameChapter(candidate, chapter),
  ).flatMap(({ book, chapter: number, verses }) =>
    verses.flatMap(({ verse, words }) =>
      words.flatMap((word, index) =>
        word.lemmaId === lemmaId && (sense === undefined || word.sense === sense)
          ? [{ book, chapter: number, verse, index, word }]
          : [],
      ),
    ),
  );
}
