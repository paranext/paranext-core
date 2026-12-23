import { ALL_BOOK_IDS, ALL_ENGLISH_BOOK_NAMES } from '@/components/shared/book.utils';
import { Section } from 'platform-bible-utils';
import {
  computeTargetGridItem,
  fetchEndChapter,
  calculateTopMatch,
  getChapterVerseSeparator,
  deriveBookChapterControlBookLists,
  GRID_COLUMNS,
  SCRIPTURE_REGEX_PATTERNS,
} from './book-chapter-control.utils';

describe('book-chapter-control.utils', () => {
  describe('fetchEndChapter', () => {
    test('Returns correct chapter count for Genesis', () => {
      const chapters = fetchEndChapter('GEN');
      expect(chapters).toBe(50);
    });

    test('Returns correct chapter count for Psalm', () => {
      const chapters = fetchEndChapter('PSA');
      expect(chapters).toBe(150);
    });

    test('Returns correct chapter count for Matthew', () => {
      const chapters = fetchEndChapter('MAT');
      expect(chapters).toBe(28);
    });

    test('Returns correct chapter count for Philemon (single chapter)', () => {
      const chapters = fetchEndChapter('PHM');
      expect(chapters).toBe(1);
    });

    test('Returns 1 for Deuterocanonical book with unknown chapters', () => {
      const chapters = fetchEndChapter('3ES');
      expect(chapters).toBe(1);
    });

    test('Returns -1 for invalid book ID', () => {
      const chapters = fetchEndChapter('INVALID');
      expect(chapters).toBe(-1);
    });
  });

  describe('calculateTopMatch', () => {
    const availableBooks = ['GEN', 'EXO', 'LEV', 'MAT', 'MRK', 'LUK', '1JN', '2JN', '3JN', 'REV'];

    describe('empty or invalid input', () => {
      test('Returns undefined for empty string', () => {
        const result = calculateTopMatch('', availableBooks);
        expect(result).toBeUndefined();
      });

      test('Returns undefined for whitespace only', () => {
        const result = calculateTopMatch('   ', availableBooks);
        expect(result).toBeUndefined();
      });

      test('Returns undefined for unrecognized input', () => {
        const result = calculateTopMatch('XYZ NotABook', availableBooks);
        expect(result).toBeUndefined();
      });
    });

    describe('exact book ID matching', () => {
      test('Matches exact book ID (uppercase)', () => {
        const result = calculateTopMatch('GEN', availableBooks);
        expect(result).toEqual({
          book: 'GEN',
          chapterNum: undefined,
          verseNum: undefined,
        });
      });

      test('Matches exact book ID (lowercase)', () => {
        const result = calculateTopMatch('gen', availableBooks);
        expect(result).toEqual({
          book: 'GEN',
          chapterNum: undefined,
          verseNum: undefined,
        });
      });

      test('Matches exact book ID (mixed case)', () => {
        const result = calculateTopMatch('GeN', availableBooks);
        expect(result).toEqual({
          book: 'GEN',
          chapterNum: undefined,
          verseNum: undefined,
        });
      });
    });

    describe('exact book name matching', () => {
      test('Matches exact English book name', () => {
        const result = calculateTopMatch('Genesis', availableBooks);
        expect(result).toEqual({
          book: 'GEN',
          chapterNum: undefined,
          verseNum: undefined,
        });
      });

      test('Matches exact English book name (case insensitive)', () => {
        const result = calculateTopMatch('genesis', availableBooks);
        expect(result).toEqual({
          book: 'GEN',
          chapterNum: undefined,
          verseNum: undefined,
        });
      });

      test('Matches exact English book name (mixed case)', () => {
        const result = calculateTopMatch('GeNeSiS', availableBooks);
        expect(result).toEqual({
          book: 'GEN',
          chapterNum: undefined,
          verseNum: undefined,
        });
      });

      test('Matches multi-word book name', () => {
        const result = calculateTopMatch('3 jo', availableBooks);
        expect(result).toEqual({
          book: '3JN',
          chapterNum: undefined,
          verseNum: undefined,
        });
      });
    });

    describe('partial matching', () => {
      test('Matches partial book name with single result', () => {
        const result = calculateTopMatch('Gen', availableBooks);
        expect(result).toEqual({
          book: 'GEN',
          chapterNum: undefined,
          verseNum: undefined,
        });
      });

      test('Does not match partial book name with multiple results', () => {
        // Both "Mark" and "Matthew" contain "M"
        const result = calculateTopMatch('M', availableBooks);
        expect(result).toBeUndefined();
      });

      test('Matches partial book ID with single result', () => {
        const result = calculateTopMatch('RE', availableBooks);
        expect(result).toEqual({
          book: 'REV',
          chapterNum: undefined,
          verseNum: undefined,
        });
      });
    });

    describe('book with chapter', () => {
      test('Parses book and valid chapter', () => {
        const result = calculateTopMatch('Genesis 1', availableBooks);
        expect(result).toEqual({
          book: 'GEN',
          chapterNum: 1,
          verseNum: undefined,
        });
      });

      test('Parses book ID and valid chapter', () => {
        const result = calculateTopMatch('GEN 50', availableBooks);
        expect(result).toEqual({
          book: 'GEN',
          chapterNum: 50,
          verseNum: undefined,
        });
      });

      test('Caps chapter number to book maximum', () => {
        const result = calculateTopMatch('GEN 999', availableBooks);
        expect(result).toEqual({
          book: 'GEN',
          chapterNum: 50, // Genesis has 50 chapters
          verseNum: undefined,
        });
      });

      test('Handles chapter 0', () => {
        const result = calculateTopMatch('GEN 0', availableBooks);
        expect(result).toEqual({
          book: 'GEN',
          chapterNum: 0,
          verseNum: undefined,
        });
      });

      test('Handles DC book with invalid chapter data', () => {
        const dcBooks = ['3ES', 'JDT', 'ESG'];
        const result = calculateTopMatch('3ES 999', dcBooks);
        expect(result).toEqual({
          book: '3ES',
          chapterNum: 1, // Falls back to 1 when fetchEndChapter returns -1
          verseNum: undefined,
        });
      });
    });

    describe('book with chapter and verse', () => {
      test('Parses book, chapter, and verse', () => {
        const result = calculateTopMatch('Genesis 1:1', availableBooks);
        expect(result).toEqual({
          book: 'GEN',
          chapterNum: 1,
          verseNum: 1,
        });
      });

      test('Parses with book ID', () => {
        const result = calculateTopMatch('GEN 1:1', availableBooks);
        expect(result).toEqual({
          book: 'GEN',
          chapterNum: 1,
          verseNum: 1,
        });
      });

      test('Handles verse number 0', () => {
        const result = calculateTopMatch('GEN 1:0', availableBooks);
        expect(result).toEqual({
          book: 'GEN',
          chapterNum: 1,
          verseNum: 0,
        });
      });

      test('Handles missing verse number after colon', () => {
        const result = calculateTopMatch('GEN 1:', availableBooks);
        expect(result).toEqual({
          book: 'GEN',
          chapterNum: 1,
          verseNum: undefined,
        });
      });

      test.each(['MAT 1.2', 'MAT 1 2', 'mat 1 . 2', 'MAT  1   2', 'Matthew 1.2'])(
        'Parses the Paratext 9 format "%s"',
        (query) => {
          expect(calculateTopMatch(query, ['GEN', 'MAT', 'JHN', '1JN'])).toEqual({
            book: 'MAT',
            chapterNum: 1,
            verseNum: 2,
          });
        },
      );

      test('Parses a numbered book followed by a chapter and verse', () => {
        const books = ['JHN', '1JN', '2JN'];
        expect(calculateTopMatch('1 John 2 3', books)).toEqual({
          book: '1JN',
          chapterNum: 2,
          verseNum: 3,
        });
        expect(calculateTopMatch('1 John 2', books)).toEqual({
          book: '1JN',
          chapterNum: 2,
          verseNum: undefined,
        });
      });

      test('Reads the last number as a chapter when the book name ends in a number', () => {
        const names = new Map([
          ['1CO', { localizedId: '1KO', localizedName: 'Korintus 1' }],
          ['2CO', { localizedId: '2KO', localizedName: 'Korintus 2' }],
        ]);
        expect(calculateTopMatch('Korintus 1 5', ['1CO', '2CO'], names)).toEqual({
          book: '1CO',
          chapterNum: 5,
          verseNum: undefined,
        });
        expect(calculateTopMatch('Korintus 1 5 6', ['1CO', '2CO'], names)).toEqual({
          book: '1CO',
          chapterNum: 5,
          verseNum: 6,
        });
      });

      test.each(['-', '\u2013', ',', ';', '/', '_', '+', '\u060C', '\uFF1A'])(
        'Accepts "%s" between the chapter and verse',
        (separator) => {
          expect(calculateTopMatch(`MAT 1${separator}2`, ['GEN', 'MAT', 'JHN'])).toEqual({
            book: 'MAT',
            chapterNum: 1,
            verseNum: 2,
          });
        },
      );

      test.each(['MAT 1--2', 'MAT 1-2-3', 'MAT 1a2'])('Does not match "%s"', (query) => {
        expect(calculateTopMatch(query, ['GEN', 'MAT', 'JHN'])).toBeUndefined();
      });

      test('Prefers an exact book name over a partial match that includes the chapter', () => {
        // PS3 is named "Psalms 152-155", which contains "Psalms 1"
        expect(calculateTopMatch('Psalms 1 12', ['PSA', 'PS2', 'PS3'])).toEqual({
          book: 'PSA',
          chapterNum: 1,
          verseNum: 12,
        });
      });

      test.each([
        ['Psalms 1', { book: 'PSA', chapterNum: 1, verseNum: undefined }],
        ['Psalm 151', { book: 'PS2', chapterNum: undefined, verseNum: undefined }],
        // Could be any of the three
        ['Psalm 1 12', undefined],
        ['51 3', undefined],
      ])('Reads "%s" when several books are named Psalm', (query, expected) => {
        expect(calculateTopMatch(query, ['PSA', 'PS2', 'PS3'])).toEqual(expected);
      });

      test.each(['Psalms 1 2-3', 'Psalms 1 2:3'])(
        'Does not take the chapter in "%s" as part of a book name',
        (query) => {
          expect(calculateTopMatch(query, ['PSA', 'PS2', 'PS3'])).toBeUndefined();
        },
      );

      test('Does not separate chapter and verse at a reserved separator', () => {
        expect(calculateTopMatch('GEN 1-5', ['GEN'], undefined, ['-'])).toBeUndefined();
        expect(calculateTopMatch('GEN 1.5', ['GEN'], undefined, ['-'])).toEqual({
          book: 'GEN',
          chapterNum: 1,
          verseNum: 5,
        });
      });

      test('Finds a book whose name contains a reserved separator', () => {
        expect(
          calculateTopMatch('Psalms 152-155', ['PSA', 'PS2', 'PS3'], undefined, [' ', '-']),
        ).toEqual({ book: 'PS3', chapterNum: undefined, verseNum: undefined });
      });

      test('Parses a localized book name that contains a period', () => {
        const names = new Map([
          ['GEN', { localizedId: '1MO', localizedName: '1. Mose' }],
          ['EXO', { localizedId: '2MO', localizedName: '2. Mose' }],
        ]);
        expect(calculateTopMatch('1. Mose 3.4', ['GEN', 'EXO'], names)).toEqual({
          book: 'GEN',
          chapterNum: 3,
          verseNum: 4,
        });
      });

      test.each([
        ['MAT 1:', ':'],
        ['MAT 1.', '.'],
        ['MAT 1.2', '.'],
        ['MAT 1 - 2', '-'],
        ['MAT 1', undefined],
        ['Korintus 1 5', undefined],
        ['1. Mose 3', undefined],
      ])('Finds the separator after the chapter number in "%s"', (query, separator) => {
        expect(getChapterVerseSeparator(query)).toBe(separator);
      });

      test('Caps chapter number with verse', () => {
        const result = calculateTopMatch('GEN 999:1', availableBooks);
        expect(result).toEqual({
          book: 'GEN',
          chapterNum: 50, // Genesis has 50 chapters
          verseNum: 1,
        });
      });
    });

    describe('edge cases', () => {
      test('Handles book not in available books list', () => {
        const result = calculateTopMatch('ROM', availableBooks);
        expect(result).toBeUndefined();
      });

      test('Trims whitespace from input', () => {
        const result = calculateTopMatch('  GEN 1  ', availableBooks);
        expect(result).toEqual({
          book: 'GEN',
          chapterNum: 1,
          verseNum: undefined,
        });
      });

      test('Handles empty available books array', () => {
        const result = calculateTopMatch('GEN', []);
        expect(result).toBeUndefined();
      });
    });
  });

  describe('constants', () => {
    test('ALL_BOOK_IDS excludes obsolete books', () => {
      expect(ALL_BOOK_IDS).not.toContain('4ES'); // 4 Ezra is obsolete
      expect(ALL_BOOK_IDS).toContain('GEN');
      expect(ALL_BOOK_IDS).toContain('REV');
    });

    test('ALL_ENGLISH_BOOK_NAMES has entries for all book IDs', () => {
      ALL_BOOK_IDS.forEach((bookId) => {
        expect(ALL_ENGLISH_BOOK_NAMES[bookId]).toBeDefined();
        expect(typeof ALL_ENGLISH_BOOK_NAMES[bookId]).toBe('string');
      });
    });

    test('SCRIPTURE_REGEX_PATTERNS match expected formats', () => {
      // Book only
      expect(SCRIPTURE_REGEX_PATTERNS.BOOK_ONLY.test('Genesis')).toBe(true);
      expect(SCRIPTURE_REGEX_PATTERNS.BOOK_ONLY.test('GEN')).toBe(true);
      expect(SCRIPTURE_REGEX_PATTERNS.BOOK_ONLY.test('1 John')).toBe(true);

      // Book and chapter
      expect(SCRIPTURE_REGEX_PATTERNS.BOOK_CHAPTER.test('Genesis 1')).toBe(true);
      expect(SCRIPTURE_REGEX_PATTERNS.BOOK_CHAPTER.test('GEN 50')).toBe(true);
      expect(SCRIPTURE_REGEX_PATTERNS.BOOK_CHAPTER.test('Genesis')).toBe(false);
      expect(SCRIPTURE_REGEX_PATTERNS.BOOK_CHAPTER.test('Genesis 1:1')).toBe(false);

      // Book, chapter, and verse
      expect(SCRIPTURE_REGEX_PATTERNS.BOOK_CHAPTER_VERSE.test('Genesis 1:1')).toBe(true);
      expect(SCRIPTURE_REGEX_PATTERNS.BOOK_CHAPTER_VERSE.test('GEN 1:1')).toBe(true);
      expect(SCRIPTURE_REGEX_PATTERNS.BOOK_CHAPTER_VERSE.test('Genesis 1:')).toBe(true);
      expect(SCRIPTURE_REGEX_PATTERNS.BOOK_CHAPTER_VERSE.test('Genesis 1')).toBe(false);
    });
  });

  describe('deriveBookChapterControlBookLists', () => {
    test('Project books alone are both browsable and reachable, with nothing dimmed', () => {
      const {
        projectBooksBySection,
        reachableBooksBySection,
        reachableBooks,
        booksOutsideProject,
      } = deriveBookChapterControlBookLists(['GEN', 'MAT', 'REV'], []);

      expect(Object.values(projectBooksBySection).flat()).toEqual(['GEN', 'MAT', 'REV']);
      expect(Object.values(reachableBooksBySection).flat()).toEqual(['GEN', 'MAT', 'REV']);
      expect(reachableBooks).toEqual(['GEN', 'MAT', 'REV']);
      expect(booksOutsideProject.size).toBe(0);
    });

    test('An additional book outside the project is reachable, not browsable, and dimmed', () => {
      const { projectBooksBySection, reachableBooks, booksOutsideProject } =
        deriveBookChapterControlBookLists(['GEN', 'MAT'], ['TOB']);

      expect(reachableBooks).toContain('TOB');
      expect(Object.values(projectBooksBySection).flat()).not.toContain('TOB');
      expect(booksOutsideProject.has('TOB')).toBe(true);
    });

    test('An additional id the project already has is not dimmed', () => {
      const { reachableBooks, booksOutsideProject } = deriveBookChapterControlBookLists(
        ['GEN', 'MAT'],
        ['MAT'],
      );

      expect(reachableBooks).toEqual(['GEN', 'MAT']);
      expect(booksOutsideProject.has('MAT')).toBe(false);
      expect(booksOutsideProject.size).toBe(0);
    });

    test('A book the caller never passes is not reachable', () => {
      const { reachableBooks, booksOutsideProject } = deriveBookChapterControlBookLists(
        ['GEN', 'MAT'],
        [],
      );

      expect(reachableBooks).not.toContain('REV');
      expect(booksOutsideProject.size).toBe(0);
    });

    test('A book the caller passes as additional is reachable and dimmed', () => {
      const { reachableBooks, booksOutsideProject } = deriveBookChapterControlBookLists(
        ['GEN', 'MAT'],
        ['REV'],
      );

      expect(reachableBooks).toContain('REV');
      expect(booksOutsideProject.has('REV')).toBe(true);
    });

    // Guards against `reachableBooks` being "simplified" to the raw canon-filtered list: section
    // grouping drops the peripheral ids, so callers are never offered a book they cannot browse to.
    test('A peripheral additional id no section claims is not reachable', () => {
      const { reachableBooks, booksOutsideProject } = deriveBookChapterControlBookLists(
        ['GEN', 'MAT'],
        ['FRT'],
      );

      expect(reachableBooks).not.toContain('FRT');
      expect(reachableBooks).toEqual(['GEN', 'MAT']);
      expect(booksOutsideProject.has('FRT')).toBe(false);
    });

    test('Reachable books come back in canon order regardless of the project list order', () => {
      const { reachableBooks } = deriveBookChapterControlBookLists(['REV', 'GEN'], ['MAT']);

      expect(reachableBooks).toEqual(['GEN', 'MAT', 'REV']);
    });

    test('The collapsed navigation universe is the project list', () => {
      const { projectBooks } = deriveBookChapterControlBookLists(['GEN', 'MAT', 'REV'], ['TOB']);

      expect(projectBooks).toEqual(['GEN', 'MAT', 'REV']);
    });

    test('An additional book never joins the collapsed navigation universe', () => {
      const { projectBooks, reachableBooks } = deriveBookChapterControlBookLists(
        ['GEN', 'MAT'],
        ['TOB', 'REV'],
      );

      expect(projectBooks).toEqual(['GEN', 'MAT']);
      expect(reachableBooks).toContain('TOB');
      expect(reachableBooks).toContain('REV');
    });

    test('A peripheral project id no section claims is not in the collapsed navigation universe', () => {
      const { projectBooks } = deriveBookChapterControlBookLists(['GEN', 'MAT', 'FRT'], []);

      expect(projectBooks).toEqual(['GEN', 'MAT']);
    });

    // `booksPresent` can claim an id the Canon library marks obsolete, and the collapsed list
    // offers it. Guards against the widened list being ordered from a canon list that omits those
    // ids, which would make a project's own book vanish the moment anything widened the list.
    test('A project book the Canon library marks obsolete stays reachable once the list widens', () => {
      const { projectBooks, reachableBooks, booksOutsideProject } =
        deriveBookChapterControlBookLists(['GEN', 'JSA'], ['TOB']);

      expect(projectBooks).toContain('JSA');
      expect(reachableBooks).toContain('JSA');
      expect(booksOutsideProject.has('JSA')).toBe(false);
    });

    test('An obsolete book reachable only through an open resource is reachable and dimmed', () => {
      const { projectBooks, reachableBooks, booksOutsideProject } =
        deriveBookChapterControlBookLists(['GEN'], ['JSA']);

      expect(projectBooks).not.toContain('JSA');
      expect(reachableBooks).toContain('JSA');
      expect(booksOutsideProject.has('JSA')).toBe(true);
    });

    test('Every browsable book stays reachable when the list widens', () => {
      const projectBookIds = ['GEN', 'JSA', 'TOB', 'MAT'];
      const { projectBooks, reachableBooks } = deriveBookChapterControlBookLists(projectBookIds, [
        'REV',
      ]);

      projectBooks.forEach((bookId) => expect(reachableBooks).toContain(bookId));
    });

    test('With no extras, the project list is grouped as-is', () => {
      const { reachableBooksBySection } = deriveBookChapterControlBookLists(
        ['REV', 'GEN', 'TOB'],
        [],
      );

      expect(reachableBooksBySection[Section.OT]).toEqual(['GEN']);
      expect(reachableBooksBySection[Section.NT]).toEqual(['REV']);
      expect(reachableBooksBySection[Section.DC]).toEqual(['TOB']);
      expect(reachableBooksBySection[Section.Extra]).toEqual([]);
    });
  });

  describe('computeTargetGridItem', () => {
    // A Matthew-shaped grid: 28 items across 6 columns, so the last row is a partial row of 4.
    //   1  2  3  4  5  6
    //   7  8  9 10 11 12
    //  13 14 15 16 17 18
    //  19 20 21 22 23 24
    //  25 26 27 28
    const max = 28;

    describe('horizontal movement (LTR)', () => {
      test('ArrowLeft moves back one', () => {
        expect(computeTargetGridItem({ current: 5, key: 'ArrowLeft', max })).toBe(4);
      });

      test('ArrowRight moves forward one', () => {
        expect(computeTargetGridItem({ current: 5, key: 'ArrowRight', max })).toBe(6);
      });

      test('ArrowLeft wraps from the first item to the last', () => {
        expect(computeTargetGridItem({ current: 1, key: 'ArrowLeft', max })).toBe(28);
      });

      test('ArrowRight wraps from the last item to the first', () => {
        expect(computeTargetGridItem({ current: 28, key: 'ArrowRight', max })).toBe(1);
      });
    });

    describe('horizontal movement (RTL)', () => {
      // The grid flows right-to-left, so the cell drawn to the LEFT of item n is n + 1.
      test('ArrowLeft moves forward one', () => {
        expect(computeTargetGridItem({ current: 5, key: 'ArrowLeft', max, direction: 'rtl' })).toBe(
          6,
        );
      });

      test('ArrowRight moves back one', () => {
        expect(
          computeTargetGridItem({ current: 5, key: 'ArrowRight', max, direction: 'rtl' }),
        ).toBe(4);
      });

      test('ArrowLeft wraps from the last item to the first', () => {
        expect(
          computeTargetGridItem({ current: 28, key: 'ArrowLeft', max, direction: 'rtl' }),
        ).toBe(1);
      });
    });

    describe('vertical movement is not mirrored', () => {
      test('ArrowUp moves up one row in LTR and RTL alike', () => {
        expect(computeTargetGridItem({ current: 13, key: 'ArrowUp', max })).toBe(7);
        expect(computeTargetGridItem({ current: 13, key: 'ArrowUp', max, direction: 'rtl' })).toBe(
          7,
        );
      });

      test('ArrowDown moves down one row in LTR and RTL alike', () => {
        expect(computeTargetGridItem({ current: 7, key: 'ArrowDown', max })).toBe(13);
        expect(computeTargetGridItem({ current: 7, key: 'ArrowDown', max, direction: 'rtl' })).toBe(
          13,
        );
      });

      test('ArrowUp clamps at the first item rather than wrapping', () => {
        expect(computeTargetGridItem({ current: 3, key: 'ArrowUp', max })).toBe(1);
      });

      test('ArrowDown clamps at the last item rather than wrapping', () => {
        expect(computeTargetGridItem({ current: 25, key: 'ArrowDown', max })).toBe(28);
      });

      test('ArrowDown out of the partial last row clamps to the last item', () => {
        expect(computeTargetGridItem({ current: 24, key: 'ArrowDown', max })).toBe(28);
      });
    });

    describe('degenerate input', () => {
      test('an unseeded highlight lands on the first item instead of moving', () => {
        // Callers seed a valid highlight before any arrow key can arrive; this is the fallback.
        expect(computeTargetGridItem({ current: 0, key: 'ArrowUp', max })).toBe(1);
        expect(computeTargetGridItem({ current: 0, key: 'ArrowDown', max })).toBe(1);
        expect(computeTargetGridItem({ current: 0, key: 'ArrowLeft', max })).toBe(1);
        expect(computeTargetGridItem({ current: 0, key: 'ArrowRight', max })).toBe(1);
      });

      test('a highlight past the end lands on the first item', () => {
        expect(computeTargetGridItem({ current: 99, key: 'ArrowRight', max })).toBe(1);
      });

      test('a non-positive max leaves the highlight alone', () => {
        // fetchEndChapter returns -1 for deuterocanonical books.
        expect(computeTargetGridItem({ current: 3, key: 'ArrowRight', max: -1 })).toBe(3);
        expect(computeTargetGridItem({ current: 3, key: 'ArrowRight', max: 0 })).toBe(3);
      });

      test('a single-item grid stays put on every arrow', () => {
        expect(computeTargetGridItem({ current: 1, key: 'ArrowRight', max: 1 })).toBe(1);
        expect(computeTargetGridItem({ current: 1, key: 'ArrowLeft', max: 1 })).toBe(1);
        expect(computeTargetGridItem({ current: 1, key: 'ArrowDown', max: 1 })).toBe(1);
      });
    });

    describe('column count', () => {
      test('steps one row using the same constant the grids lay out with', () => {
        expect(computeTargetGridItem({ current: 1, key: 'ArrowDown', max })).toBe(1 + GRID_COLUMNS);
      });
    });
  });
});
