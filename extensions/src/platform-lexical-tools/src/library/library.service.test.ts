import type { LibraryOccurrenceSelector } from 'platform-lexical-tools';
import { describe, expect, it, vi } from 'vitest';
import { LibraryDictionary } from './library-dictionary.model';
import { LibraryEncyclopedia } from './library-encyclopedia.model';
import { LibraryImageSet } from './library-image-set.model';
import { LibraryTextualNotes } from './library-textual-notes.model';
import { LibraryService } from './library.service';

const THIGH_IN_PSALM_45_4: LibraryOccurrenceSelector = {
  lexicon: 'SDBH',
  meaningId: '003121001001000',
  book: 'PSA',
  chapter: 45,
  verse: 4,
};

function createService(words: string[], noteWords: string[] = []) {
  const dictionary = new LibraryDictionary();
  const getOccurrenceWords = vi.spyOn(dictionary, 'getOccurrenceWords').mockResolvedValue(words);
  const textualNotes = new LibraryTextualNotes();
  const getNoteWords = vi.spyOn(textualNotes, 'getNoteWords').mockResolvedValue(noteWords);
  const encyclopedia = new LibraryEncyclopedia();
  const getArticleVerseWords = vi
    .spyOn(encyclopedia, 'getArticleVerseWords')
    .mockResolvedValue(['00501400500018']);
  return {
    service: new LibraryService(dictionary, encyclopedia, new LibraryImageSet(), textualNotes),
    getOccurrenceWords,
    getNoteWords,
    getArticleVerseWords,
  };
}

describe('LibraryService', () => {
  it('has no focused words until an occurrence is picked', async () => {
    const { service } = createService([]);

    expect(await service.getFocusedWords()).toBeUndefined();
  });

  it("finds a picked occurrence's words and tells subscribers to focused words", async () => {
    const { service, getOccurrenceWords } = createService(['01904500400008']);

    const update = await service.setFocusedWords(undefined, THIGH_IN_PSALM_45_4);

    expect(update).toBe('FocusedWords');
    expect(getOccurrenceWords).toHaveBeenCalledWith(THIGH_IN_PSALM_45_4);
    expect(await service.getFocusedWords()).toEqual({
      requestNumber: 1,
      occurrence: THIGH_IN_PSALM_45_4,
      marbleWordIds: ['01904500400008'],
    });
  });

  it('numbers each pick, so picking the same occurrence again counts', async () => {
    const { service } = createService(['01904500400008']);

    await service.setFocusedWords(undefined, THIGH_IN_PSALM_45_4);
    await service.setFocusedWords(undefined, THIGH_IN_PSALM_45_4);

    expect((await service.getFocusedWords())?.requestNumber).toBe(2);
  });

  it("finds a picked Textual note's words, numbered with the occurrences", async () => {
    const { service, getOccurrenceWords, getNoteWords } = createService(
      ['01904500400008'],
      ['00100202000004'],
    );

    await service.setFocusedWords(undefined, THIGH_IN_PSALM_45_4);
    await service.setFocusedWords(undefined, { noteId: '00012' });

    expect(getNoteWords).toHaveBeenCalledWith('00012');
    expect(getOccurrenceWords).toHaveBeenCalledTimes(1);
    expect(await service.getFocusedWords()).toEqual({
      requestNumber: 2,
      noteId: '00012',
      marbleWordIds: ['00100202000004'],
    });
  });

  it('finds the words of a verse link picked in a Handbook article', async () => {
    const { service, getArticleVerseWords } = createService([]);
    const request = {
      handbook: 'FAUNA',
      articleKey: '2.2',
      first: { book: 'DEU', chapter: 14, verse: 5 },
    };

    await service.setFocusedWords(undefined, request);

    expect(getArticleVerseWords).toHaveBeenCalledWith(request);
    expect(await service.getFocusedWords()).toEqual({
      requestNumber: 1,
      article: { handbook: 'FAUNA', articleKey: '2.2' },
      marbleWordIds: ['00501400500018'],
    });
  });
});
