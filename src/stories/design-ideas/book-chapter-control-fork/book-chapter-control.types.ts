/**
 * Design-ideas fork: the two types the forked book/chapter/verse control needs from
 * lib/platform-bible-react/src/components/advanced/book-chapter-control/book-chapter-control.types.ts,
 * which `platform-bible-react` does not export. Unchanged; the props and handle types come from the
 * package.
 */
import type { SerializedVerseRef } from '@sillsdev/scripture';

export type BookWithOptionalChapterAndVerse = Omit<SerializedVerseRef, 'chapterNum' | 'verseNum'> &
  Partial<Pick<SerializedVerseRef, 'chapterNum' | 'verseNum'>>;

export type ViewMode = 'books' | 'chapters' | 'verses';
