import { describe, expect, it } from 'vitest';
import {
  parseArticleMarkup,
  wordIdToOccurrence,
  wordIdsToOccurrences,
} from './article-markup.utils';

describe('wordIdToOccurrence', () => {
  it('reads the book, chapter and verse of a MARBLE word id', () => {
    expect(wordIdToOccurrence('00501400500018')).toEqual({ book: 'DEU', chapter: 14, verse: 5 });
    expect(wordIdToOccurrence('04000100100002')).toEqual({ book: 'MAT', chapter: 1, verse: 1 });
  });

  it('gives nothing for a malformed id or an unknown book', () => {
    expect(wordIdToOccurrence('H00501400500018')).toBeUndefined();
    expect(wordIdToOccurrence('99901400500018')).toBeUndefined();
  });
});

describe('wordIdsToOccurrences', () => {
  it('lists each verse once, in order', () => {
    expect(
      wordIdsToOccurrences(['00501400500018', '00501400500020', 'bad', '00101000100002']),
    ).toEqual([
      { book: 'DEU', chapter: 14, verse: 5 },
      { book: 'GEN', chapter: 10, verse: 1 },
    ]);
  });
});

describe('parseArticleMarkup', () => {
  it('reads styles, abbreviations and entities', () => {
    expect(parseArticleMarkup('The <i>dishon</i> (<a>KJV</a>) &amp; <b>ox</b>')).toEqual([
      { kind: 'text', text: 'The ' },
      { kind: 'style', style: 'i', children: [{ kind: 'text', text: 'dishon' }] },
      { kind: 'text', text: ' (' },
      { kind: 'style', style: 'a', children: [{ kind: 'text', text: 'KJV' }] },
      { kind: 'text', text: ') & ' },
      { kind: 'style', style: 'b', children: [{ kind: 'text', text: 'ox' }] },
    ]);
  });

  it('reads the runs of Hebrew and Greek in a Textual note', () => {
    expect(parseArticleMarkup('by <heb>וְלָאָדָם</heb> and <grk>και</grk>')).toEqual([
      { kind: 'text', text: 'by ' },
      { kind: 'language', language: 'hbo', children: [{ kind: 'text', text: 'וְלָאָדָם' }] },
      { kind: 'text', text: ' and ' },
      { kind: 'language', language: 'grc', children: [{ kind: 'text', text: 'και' }] },
    ]);
  });

  it('reads a Scripture reference and a range', () => {
    expect(parseArticleMarkup('<s>00501400501000</s>')).toEqual([
      { kind: 'scripture', first: { book: 'DEU', chapter: 14, verse: 5 } },
    ]);
    expect(parseArticleMarkup('<s>00501400401000-00501400601000</s>')).toEqual([
      {
        kind: 'scripture',
        first: { book: 'DEU', chapter: 14, verse: 4 },
        last: { book: 'DEU', chapter: 14, verse: 6 },
      },
    ]);
  });

  it('reads several references in one element', () => {
    expect(parseArticleMarkup('<s>00100101101000 00100101201000-00100101301000</s>')).toEqual([
      { kind: 'scripture', first: { book: 'GEN', chapter: 1, verse: 11 } },
      { kind: 'text', text: '; ' },
      {
        kind: 'scripture',
        first: { book: 'GEN', chapter: 1, verse: 12 },
        last: { book: 'GEN', chapter: 1, verse: 13 },
      },
    ]);
  });

  it('keeps an unreadable reference as text', () => {
    expect(parseArticleMarkup('<s>Deut14</s>')).toEqual([{ kind: 'text', text: 'Deut14' }]);
  });

  it('reads links to other articles and images', () => {
    expect(
      parseArticleMarkup(
        '<img id="WEB-0006_addax"/>See <l target="FAUNA:2.3.1"><i>Baboon</i></l>.',
      ),
    ).toEqual([
      { kind: 'image', imageId: 'WEB-0006_addax' },
      { kind: 'text', text: 'See ' },
      {
        kind: 'articleLink',
        handbook: 'FAUNA',
        articleKey: '2.3.1',
        children: [{ kind: 'style', style: 'i', children: [{ kind: 'text', text: 'Baboon' }] }],
      },
      { kind: 'text', text: '.' },
    ]);
  });

  it('never loses text to broken markup', () => {
    expect(parseArticleMarkup('a <i>b</b> c')).toEqual([
      { kind: 'text', text: 'a ' },
      { kind: 'style', style: 'i', children: [{ kind: 'text', text: 'b c' }] },
    ]);
    expect(parseArticleMarkup('a <x>b</x> c')).toEqual([{ kind: 'text', text: 'a b c' }]);
  });
});
