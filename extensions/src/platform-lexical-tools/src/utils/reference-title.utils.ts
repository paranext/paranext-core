import { Canon } from '@sillsdev/scripture';
import type { LibraryOccurrence } from 'platform-lexical-tools';
import { groupVerseRanges } from './occurrence-groups.utils';

/**
 * The book abbreviations of Biblica's map titles ("Gen. 37:12-36"), which follow the SBL style. A
 * full English book name is understood too.
 */
const BOOK_ABBREVIATIONS: { [abbreviation: string]: string } = {
  'Gen.': 'GEN',
  'Exod.': 'EXO',
  'Lev.': 'LEV',
  'Num.': 'NUM',
  'Deut.': 'DEU',
  'Josh.': 'JOS',
  'Judg.': 'JDG',
  '1 Sam.': '1SA',
  '2 Sam.': '2SA',
  '1 Kgs.': '1KI',
  '2 Kgs.': '2KI',
  '1 Chr.': '1CH',
  '2 Chr.': '2CH',
  'Neh.': 'NEH',
  'Esth.': 'EST',
  'Ps.': 'PSA',
  'Prov.': 'PRO',
  'Eccl.': 'ECC',
  'Isa.': 'ISA',
  'Jer.': 'JER',
  'Lam.': 'LAM',
  'Ezek.': 'EZK',
  'Dan.': 'DAN',
  'Matt.': 'MAT',
  'Rom.': 'ROM',
  '1 Cor.': '1CO',
  '2 Cor.': '2CO',
  'Gal.': 'GAL',
  'Eph.': 'EPH',
  'Phil.': 'PHP',
  'Col.': 'COL',
  '1 Thess.': '1TH',
  '2 Thess.': '2TH',
  'Heb.': 'HEB',
  'Rev.': 'REV',
};

function toBookId(name: string): string | undefined {
  if (BOOK_ABBREVIATIONS[name]) return BOOK_ABBREVIATIONS[name];
  const bookId = Canon.allBookIds.find((id) => Canon.bookIdToEnglishName(id) === name);
  return bookId;
}

/** "Gen. 46:28-47:12", "Mark 6:1-6a" or "Acts 9:19b-30"; a half verse counts as the whole verse */
const REFERENCE = /^((?:[1-3] )?[A-Z][A-Za-z]*\.?) (\d+):(\d+)[ab]?(?:[-–](?:(\d+):)?(\d+)[ab]?)?$/;

/**
 * A title that is nothing but Bible references, as Biblica's map titles are ("Gen. 37:12-36, Gen.
 * 39:1-23, Gen. 42:1-26, Gen. 42:27-38"), written as compactly as the Library's reference lists:
 * "Genesis 37:12–36; 39:1–23; 42:1–38". Any other title gives `undefined`.
 */
export function compactReferenceTitle(title: string): string | undefined {
  const ranges: { first: LibraryOccurrence; last: LibraryOccurrence }[] = [];
  const isAllReferences = title.split(/\s*[,;]\s*/).every((part) => {
    const match = REFERENCE.exec(part.trim());
    const book = match && toBookId(match[1]);
    if (!match || !book) return false;
    const chapter = parseInt(match[2], 10);
    const first = { book, chapter, verse: parseInt(match[3], 10) };
    const lastChapter = match[4] ? parseInt(match[4], 10) : chapter;
    const last = {
      book,
      chapter: lastChapter,
      verse: match[5] ? parseInt(match[5], 10) : first.verse,
    };
    ranges.push({ first, last });
    return true;
  });
  if (!isAllReferences || ranges.length === 0) return undefined;

  return groupVerseRanges(ranges)
    .map(({ book, chapters }) => {
      const list = chapters
        .map(({ chapter, runs }) =>
          runs
            .map(({ first, last }, runIndex) => {
              const start = runIndex === 0 ? `${chapter}:${first.verse}` : `${first.verse}`;
              if (!last) return start;
              if (last.chapter !== chapter) return `${start}–${last.chapter}:${last.verse}`;
              return `${start}–${last.verse}`;
            })
            .join(', '),
        )
        .join('; ');
      return `${Canon.bookIdToEnglishName(book)} ${list}`;
    })
    .join('; ');
}
