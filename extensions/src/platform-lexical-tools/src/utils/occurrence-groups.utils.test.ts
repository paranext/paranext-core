import { describe, expect, it } from 'vitest';
import { groupOccurrences } from './occurrence-groups.utils';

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
