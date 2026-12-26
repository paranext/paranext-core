import { describe, expect, it } from 'vitest';
import { groupOccurrences, groupVerseRanges } from './occurrence-groups.utils';

const occ = (book: string, chapter: number, verse: number, noteCaller?: string) => ({
  book,
  chapter,
  verse,
  ...(noteCaller ? { noteCaller } : {}),
});

describe('groupOccurrences', () => {
  it('names each book once and each chapter once, joining consecutive verses', () => {
    expect(
      groupOccurrences([
        occ('GEN', 32, 26),
        occ('GEN', 32, 32),
        occ('GEN', 32, 33),
        occ('EXO', 28, 42),
        occ('EXO', 32, 27),
      ]),
    ).toEqual([
      {
        book: 'GEN',
        chapters: [
          {
            chapter: 32,
            runs: [
              { first: occ('GEN', 32, 26) },
              { first: occ('GEN', 32, 32), last: occ('GEN', 32, 33) },
            ],
          },
        ],
      },
      {
        book: 'EXO',
        chapters: [
          { chapter: 28, runs: [{ first: occ('EXO', 28, 42) }] },
          { chapter: 32, runs: [{ first: occ('EXO', 32, 27) }] },
        ],
      },
    ]);
  });

  it('joins three or more consecutive verses into one run', () => {
    expect(groupOccurrences([occ('PSA', 1, 1), occ('PSA', 1, 2), occ('PSA', 1, 3)])).toEqual([
      {
        book: 'PSA',
        chapters: [{ chapter: 1, runs: [{ first: occ('PSA', 1, 1), last: occ('PSA', 1, 3) }] }],
      },
    ]);
  });

  it('keeps a verse with a note caller on its own, so its caller shows', () => {
    const { runs } = groupOccurrences([
      occ('RUT', 1, 1),
      occ('RUT', 1, 2, 'a'),
      occ('RUT', 1, 3),
    ])[0].chapters[0];
    expect(runs).toEqual([
      { first: occ('RUT', 1, 1) },
      { first: occ('RUT', 1, 2, 'a') },
      { first: occ('RUT', 1, 3) },
    ]);
  });

  it('lists a verse that occurs twice once', () => {
    const { runs } = groupOccurrences([occ('RUT', 1, 1), occ('RUT', 1, 1)])[0].chapters[0];
    expect(runs).toEqual([{ first: occ('RUT', 1, 1) }]);
  });

  it('returns nothing for no occurrences', () => {
    expect(groupOccurrences([])).toEqual([]);
  });
});

describe('groupVerseRanges', () => {
  const range = (first: ReturnType<typeof occ>, last?: ReturnType<typeof occ>) =>
    last ? { first, last } : { first };

  it('lists one book and chapter once, joining ranges that overlap or follow on', () => {
    expect(
      groupVerseRanges([
        range(occ('GEN', 1, 1), occ('GEN', 1, 3)),
        range(occ('GEN', 1, 2)),
        range(occ('GEN', 1, 4), occ('GEN', 1, 5)),
        range(occ('GEN', 1, 9)),
        range(occ('GEN', 1, 9)),
        range(occ('GEN', 2, 4)),
        range(occ('EXO', 3, 1), occ('EXO', 3, 1)),
      ]),
    ).toEqual([
      {
        book: 'GEN',
        chapters: [
          {
            chapter: 1,
            runs: [
              { first: occ('GEN', 1, 1), last: occ('GEN', 1, 5) },
              { first: occ('GEN', 1, 9) },
            ],
          },
          { chapter: 2, runs: [{ first: occ('GEN', 2, 4) }] },
        ],
      },
      { book: 'EXO', chapters: [{ chapter: 3, runs: [{ first: occ('EXO', 3, 1) }] }] },
    ]);
  });

  it('keeps a range that ends in another chapter as one run, listing a later verse of that chapter under it', () => {
    expect(
      groupVerseRanges([range(occ('GEN', 1, 31), occ('GEN', 2, 3)), range(occ('GEN', 2, 9))]),
    ).toEqual([
      {
        book: 'GEN',
        chapters: [
          { chapter: 1, runs: [{ first: occ('GEN', 1, 31), last: occ('GEN', 2, 3) }] },
          { chapter: 2, runs: [{ first: occ('GEN', 2, 9) }] },
        ],
      },
    ]);
  });

  it('joins a range that follows on from a run begun in the chapter before', () => {
    expect(
      groupVerseRanges([
        range(occ('GEN', 49, 29), occ('GEN', 50, 14)),
        range(occ('GEN', 50, 15), occ('GEN', 50, 26)),
        range(occ('GEN', 50, 28)),
      ]),
    ).toEqual([
      {
        book: 'GEN',
        chapters: [
          { chapter: 49, runs: [{ first: occ('GEN', 49, 29), last: occ('GEN', 50, 26) }] },
          { chapter: 50, runs: [{ first: occ('GEN', 50, 28) }] },
        ],
      },
    ]);
  });

  it('lists a whole book or chapter once, taking in the ranges inside it', () => {
    expect(
      groupVerseRanges([
        range(occ('NUM', 8, 0)),
        range(occ('NUM', 8, 4)),
        range(occ('NUM', 8, 0)),
        range(occ('NUM', 9, 1)),
        range(occ('ROM', 0, 0)),
        range(occ('ROM', 3, 2)),
        range(occ('ROM', 4, 0)),
      ]),
    ).toEqual([
      {
        book: 'NUM',
        chapters: [
          { chapter: 8, runs: [{ first: occ('NUM', 8, 0) }] },
          { chapter: 9, runs: [{ first: occ('NUM', 9, 1) }] },
        ],
      },
      { book: 'ROM', chapters: [{ chapter: 0, runs: [{ first: occ('ROM', 0, 0) }] }] },
    ]);
  });
});
