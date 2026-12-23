import type { LibraryOccurrence } from 'platform-lexical-tools';

/** One verse, or a stretch of consecutive verses from `first` to `last` */
export type OccurrenceRun = { first: LibraryOccurrence; last?: LibraryOccurrence };

/** The verses of one chapter */
export type OccurrenceChapter = { chapter: number; runs: OccurrenceRun[] };

/** The chapters of one book */
export type OccurrenceBook = { book: string; chapters: OccurrenceChapter[] };

/**
 * Groups occurrences for a compact reference list ("Genesis 32:26, 32–33; Exodus 28:42; 32:27"): by
 * book and chapter as they follow each other, with consecutive verses joined into a run. A verse
 * with a note caller stays on its own so its caller can show, and a repeated verse is listed once.
 * The order of the occurrences is kept.
 */
export function groupOccurrences(occurrences: LibraryOccurrence[]): OccurrenceBook[] {
  const books: OccurrenceBook[] = [];
  occurrences.forEach((occurrence) => {
    let book = books.at(-1);
    if (book?.book !== occurrence.book) {
      book = { book: occurrence.book, chapters: [] };
      books.push(book);
    }
    let chapter = book.chapters.at(-1);
    if (chapter?.chapter !== occurrence.chapter) {
      chapter = { chapter: occurrence.chapter, runs: [] };
      book.chapters.push(chapter);
    }
    const run = chapter.runs.at(-1);
    const end = run?.last ?? run?.first;
    if (end?.verse === occurrence.verse) return;
    const continuesRun =
      run && end && !end.noteCaller && !occurrence.noteCaller && occurrence.verse === end.verse + 1;
    if (continuesRun) run.last = occurrence;
    else chapter.runs.push({ first: occurrence });
  });
  return books;
}

/** Whether `a` comes before `b` in the same book */
function isBefore(a: LibraryOccurrence, b: LibraryOccurrence): boolean {
  return a.chapter < b.chapter || (a.chapter === b.chapter && a.verse < b.verse);
}

/**
 * Groups verse ranges for the same compact reference list as {@link groupOccurrences}: a range that
 * overlaps the run before it, or starts on the verse after it, joins that run. A range that ends in
 * another chapter or book keeps its end as is and is not joined by the ranges after it. The order
 * of the ranges is kept.
 */
export function groupVerseRanges(
  ranges: { first: LibraryOccurrence; last?: LibraryOccurrence }[],
): OccurrenceBook[] {
  const books: OccurrenceBook[] = [];
  ranges.forEach(({ first, last: rangeLast }) => {
    const last = rangeLast ?? first;
    let book = books.at(-1);
    if (book?.book !== first.book) {
      book = { book: first.book, chapters: [] };
      books.push(book);
    }
    let chapter = book.chapters.at(-1);
    if (chapter?.chapter !== first.chapter) {
      chapter = { chapter: first.chapter, runs: [] };
      book.chapters.push(chapter);
    }
    const run = chapter.runs.at(-1);
    const end = run?.last ?? run?.first;
    const isInChapter = last.book === first.book && last.chapter === first.chapter;
    const endIsInChapter = end && end.book === first.book && end.chapter === first.chapter;
    if (
      run &&
      end &&
      endIsInChapter &&
      first.verse <= end.verse + 1 &&
      first.verse >= run.first.verse
    ) {
      if (last.book !== first.book || isBefore(end, last)) run.last = last;
      return;
    }
    chapter.runs.push(isInChapter && last.verse === first.verse ? { first } : { first, last });
  });
  return books;
}
