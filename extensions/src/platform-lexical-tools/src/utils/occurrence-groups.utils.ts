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
 * overlaps the run before it, or starts on the verse after it, joins that run, even where the run
 * began in an earlier chapter ("49:29–50:14" and "50:15–26" make "49:29–50:26"). A range of a whole
 * book (chapter 0) or a whole chapter (verse 0) is listed once and takes in the other ranges inside
 * it. The order of the ranges is kept.
 */
export function groupVerseRanges(
  ranges: { first: LibraryOccurrence; last?: LibraryOccurrence }[],
): OccurrenceBook[] {
  const wholeBooks = new Set(
    ranges.filter(({ first }) => first.chapter === 0).map(({ first }) => first.book),
  );
  const chapterKey = ({ book, chapter }: LibraryOccurrence) => `${book} ${chapter}`;
  const wholeChapters = new Set(
    ranges
      .filter(({ first }) => first.chapter > 0 && first.verse === 0)
      .map(({ first }) => chapterKey(first)),
  );
  const listedWholes = new Set<string>();
  const books: OccurrenceBook[] = [];
  ranges.forEach(({ first, last: rangeLast }) => {
    const isWholeBook = first.chapter === 0;
    const isWholeChapter = !isWholeBook && first.verse === 0;
    if (isWholeBook || isWholeChapter) {
      const key = isWholeBook ? first.book : chapterKey(first);
      if (listedWholes.has(key) || (isWholeChapter && wholeBooks.has(first.book))) return;
      listedWholes.add(key);
    } else if (wholeBooks.has(first.book) || wholeChapters.has(chapterKey(first))) return;

    const last = rangeLast ?? first;
    const run = books.at(-1)?.chapters.at(-1)?.runs.at(-1);
    const end = run?.last ?? run?.first;
    if (
      run &&
      end &&
      !isWholeChapter &&
      end.verse > 0 &&
      end.book === first.book &&
      end.chapter === first.chapter &&
      first.verse <= end.verse + 1 &&
      !isBefore(first, run.first)
    ) {
      if (last.book !== first.book || isBefore(end, last)) run.last = last;
      return;
    }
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
    const isInChapter = last.book === first.book && last.chapter === first.chapter;
    chapter.runs.push(isInChapter && last.verse === first.verse ? { first } : { first, last });
  });
  return books;
}
