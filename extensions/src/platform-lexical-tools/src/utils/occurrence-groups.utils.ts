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
