import { Canon } from '@sillsdev/scripture';
import { getBooksPresentFromBookIds } from 'platform-bible-utils/experimental';

/**
 * Builds a `booksPresent` flag string of full canon length with the given books flagged present.
 *
 * Throws on an id the canon does not recognize, where `getBooksPresentFromBookIds` ignores it. A
 * silent no-op would hollow out whichever test used it: the book would go unflagged, the assertion
 * would pass for the wrong reason, and the behavior under test would go uncovered.
 */
export function booksPresentFor(bookIds: string[]): string {
  bookIds.forEach((bookId) => {
    if (Canon.bookIdToNumber(bookId) <= 0)
      throw new Error(`booksPresentFor: '${bookId}' is not a canon book id`);
  });
  return getBooksPresentFromBookIds(bookIds);
}
