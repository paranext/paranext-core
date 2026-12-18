/**
 * Design-ideas fork addition: tells the forked book/chapter/verse control which books the user can
 * edit no chapter of, so their rows carry a "read-only" badge. Without a provider no row does.
 */
import { createContext, useContext } from 'react';

/** Whether the user can edit no chapter of `bookId`. */
export type IsBookReadOnly = (bookId: string) => boolean;

export const BookReadOnlyContext = createContext<IsBookReadOnly | undefined>(undefined);

export function useIsBookReadOnly(bookId: string): boolean {
  return useContext(BookReadOnlyContext)?.(bookId) ?? false;
}
