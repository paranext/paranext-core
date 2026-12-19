import { DataProviderEngine } from '@papi/backend';
import type { DataProviderUpdateInstructions, IDataProviderEngine } from '@papi/core';
import type {
  EncyclopediaArticle,
  EncyclopediaArticleKey,
  EncyclopediaArticleRequest,
  EncyclopediaContentsItem,
  EncyclopediaGroups,
  EncyclopediaGroupsSelector,
  EncyclopediaInfo,
  LibraryDataTypes,
  LibraryDomainMeanings,
  LibraryDomainMeaningsSelector,
  LibraryDomainSummary,
  LibraryLexicon,
  LibraryEntry,
  LibraryEntryKey,
  LibraryEntryList,
  LibraryEntryListSelector,
  LibraryEntrySummary,
  LibraryFocusedWords,
  LibraryOccurrenceSelector,
  LibraryPackageInfo,
  LibraryVerseSelector,
  LibraryWordOccurrence,
  LibraryWordRequest,
  LibraryWordTarget,
} from 'platform-lexical-tools';
import { LibraryDictionary } from './library-dictionary.model';
import { LibraryEncyclopedia } from './library-encyclopedia.model';

const READ_ONLY_MESSAGE = 'The Library is read-only';

/**
 * Serves the Library's dictionary and encyclopedia data, the word most recently handed to the
 * Library, the Handbook article most recently asked for, and the words of the occurrence most
 * recently picked in it. The word reaches the Library's web view through a subscription to
 * `WordRequest` rather than through web view state, so handing over a word never reloads the tab or
 * loses its Back/Forward history. The picked occurrence's words reach other windows, such as Source
 * Language Tools, the same way, through `FocusedWords`, so the Library needs to know nothing about
 * them. The floating article window gets its articles through `ArticleRequest` for the same reason:
 * showing another article keeps the window and its history.
 */
export class LibraryService
  extends DataProviderEngine<LibraryDataTypes>
  implements IDataProviderEngine<LibraryDataTypes>
{
  #wordRequest: LibraryWordRequest | undefined;

  #focusedWords: LibraryFocusedWords | undefined;

  #articleRequest: EncyclopediaArticleRequest | undefined;

  constructor(
    private dictionary: LibraryDictionary,
    private encyclopedia: LibraryEncyclopedia,
  ) {
    super();
  }

  /** Records an article asked for in the Library and tells the article window about it */
  requestArticle(article: EncyclopediaArticleKey): void {
    this.#articleRequest = {
      requestNumber: (this.#articleRequest?.requestNumber ?? 0) + 1,
      article,
    };
    this.notifyUpdate('ArticleRequest');
  }

  /** Records a word handed over by another window and tells the Library's web views about it */
  requestWord(occurrence: LibraryWordOccurrence): void {
    this.#wordRequest = {
      requestNumber: (this.#wordRequest?.requestNumber ?? 0) + 1,
      occurrence,
    };
    this.notifyUpdate('WordRequest');
  }

  async getPackageInfo(): Promise<LibraryPackageInfo> {
    return this.dictionary.getPackageInfo();
  }

  async getEntry(key: LibraryEntryKey): Promise<LibraryEntry | undefined> {
    return this.dictionary.getEntry(key);
  }

  async getEntryByLemma(selector: {
    lexicon: LibraryLexicon;
    lemma: string;
  }): Promise<LibraryEntryKey | undefined> {
    return this.dictionary.getEntryByLemma(selector);
  }

  async getEntryList(selector: LibraryEntryListSelector): Promise<LibraryEntryList> {
    return this.dictionary.getEntryList(selector);
  }

  async getDomains(selector: { lexicon: LibraryLexicon }): Promise<LibraryDomainSummary[]> {
    return this.dictionary.getDomains(selector);
  }

  async getDomainMeanings(selector: LibraryDomainMeaningsSelector): Promise<LibraryDomainMeanings> {
    return this.dictionary.getDomainMeanings(selector);
  }

  async getVerseEntries(selector: LibraryVerseSelector): Promise<LibraryEntrySummary[]> {
    return this.dictionary.getVerseEntries(selector);
  }

  async getWordTarget(occurrence: LibraryWordOccurrence): Promise<LibraryWordTarget | undefined> {
    return this.dictionary.getWordTarget(occurrence);
  }

  async getEncyclopediaInfo(): Promise<EncyclopediaInfo> {
    return this.encyclopedia.getInfo();
  }

  async getEncyclopediaGroups(selector: EncyclopediaGroupsSelector): Promise<EncyclopediaGroups> {
    return this.encyclopedia.getGroups(selector);
  }

  async getEncyclopediaArticle(
    key: EncyclopediaArticleKey,
  ): Promise<EncyclopediaArticle | undefined> {
    return this.encyclopedia.getArticle(key);
  }

  async getEncyclopediaContents(selector: {
    handbook: string;
  }): Promise<EncyclopediaContentsItem[]> {
    return this.encyclopedia.getContents(selector);
  }

  async getArticleRequest(): Promise<EncyclopediaArticleRequest | undefined> {
    return this.#articleRequest;
  }

  async getWordRequest(): Promise<LibraryWordRequest | undefined> {
    return this.#wordRequest;
  }

  async getFocusedWords(): Promise<LibraryFocusedWords | undefined> {
    return this.#focusedWords;
  }

  /** Records an occurrence picked in the Library with its words, for every subscriber */
  async setFocusedWords(
    _selector: undefined,
    occurrence: LibraryOccurrenceSelector,
  ): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    const marbleWordIds = await this.dictionary.getOccurrenceWords(occurrence);
    this.#focusedWords = {
      requestNumber: (this.#focusedWords?.requestNumber ?? 0) + 1,
      occurrence,
      marbleWordIds,
    };
    return 'FocusedWords';
  }

  // The set methods are required by IDataProviderEngine; they use no instance state
  /* eslint-disable @typescript-eslint/class-methods-use-this */
  setPackageInfo(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setEntry(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setEntryByLemma(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setEntryList(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setDomains(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setDomainMeanings(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setVerseEntries(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setWordTarget(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setEncyclopediaInfo(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setEncyclopediaGroups(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setEncyclopediaArticle(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setEncyclopediaContents(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setArticleRequest(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(
      'An article is shown in the article window with platformLexicalTools.showEncyclopediaArticle',
    );
  }

  setWordRequest(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error('A word is handed to the Library with platformLexicalTools.showWord');
  }
  /* eslint-enable @typescript-eslint/class-methods-use-this */
}
