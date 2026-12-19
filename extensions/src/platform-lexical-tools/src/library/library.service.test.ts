import type { LibraryOccurrenceSelector } from 'platform-lexical-tools';
import { describe, expect, it, vi } from 'vitest';
import { LibraryDictionary } from './library-dictionary.model';
import { LibraryEncyclopedia } from './library-encyclopedia.model';
import { LibraryService } from './library.service';

const THIGH_IN_PSALM_45_4: LibraryOccurrenceSelector = {
  lexicon: 'SDBH',
  meaningId: '003121001001000',
  book: 'PSA',
  chapter: 45,
  verse: 4,
};

function createService(words: string[]) {
  const dictionary = new LibraryDictionary();
  const getOccurrenceWords = vi.spyOn(dictionary, 'getOccurrenceWords').mockResolvedValue(words);
  return {
    service: new LibraryService(dictionary, new LibraryEncyclopedia()),
    getOccurrenceWords,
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

  it('has no article request until an article is asked for', async () => {
    const { service } = createService([]);

    expect(await service.getArticleRequest()).toBeUndefined();
  });

  it('numbers each article request, so asking for the same article again counts', async () => {
    const { service } = createService([]);
    const notifyUpdate = vi.spyOn(service, 'notifyUpdate').mockImplementation(() => {});

    service.requestArticle({ handbook: 'FAUNA', articleKey: '2.2' });
    service.requestArticle({ handbook: 'FAUNA', articleKey: '2.2' });

    expect(await service.getArticleRequest()).toEqual({
      requestNumber: 2,
      article: { handbook: 'FAUNA', articleKey: '2.2' },
    });
    expect(notifyUpdate).toHaveBeenCalledWith('ArticleRequest');
  });
});
