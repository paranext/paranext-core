import type { LibraryOccurrence } from 'platform-lexical-tools';
import { SerializedVerseRef } from '@sillsdev/scripture';
import { formatScrRef } from 'platform-bible-utils';

export function toVerseRef({ book, chapter, verse }: LibraryOccurrence): SerializedVerseRef {
  return { book, chapterNum: chapter, verseNum: verse };
}

/** "Deuteronomy 14:4–6", "Genesis 1:1–2:3" or "Genesis 1:1–Exodus 2:3" */
export function formatRange(first: LibraryOccurrence, last?: LibraryOccurrence): string {
  const start = formatScrRef(toVerseRef(first), 'English');
  if (!last) return start;
  if (last.book !== first.book) return `${start}–${formatScrRef(toVerseRef(last), 'English')}`;
  if (last.chapter !== first.chapter) return `${start}–${last.chapter}:${last.verse}`;
  if (last.verse === first.verse) return start;
  return `${start}–${last.verse}`;
}
