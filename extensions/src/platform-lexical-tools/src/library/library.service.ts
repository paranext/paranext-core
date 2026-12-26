import { DataProviderEngine } from '@papi/backend';
import type { DataProviderUpdateInstructions, IDataProviderEngine } from '@papi/core';
import type {
  EncyclopediaArticle,
  EncyclopediaArticleKey,
  EncyclopediaContentsItem,
  EncyclopediaGroups,
  EncyclopediaGroupsSelector,
  EncyclopediaInfo,
  ImageDetails,
  ImageGroups,
  ImageGroupsSelector,
  ImageSetInfo,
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
  LibraryPackageInfo,
  LibraryVerseSelector,
  LibraryWordOccurrence,
  LibraryWordRequest,
  LibraryWordTarget,
  LibraryFocusRequest,
  TextualNote,
  TextualNoteGroups,
  TextualNoteGroupsSelector,
  TextualNoteGuide,
  TextualNotesInfo,
} from 'platform-lexical-tools';
import { LibraryDictionary } from './library-dictionary.model';
import { LibraryEncyclopedia } from './library-encyclopedia.model';
import { LibraryImageSet } from './library-image-set.model';
import { LibraryTextualNotes } from './library-textual-notes.model';

const READ_ONLY_MESSAGE = 'The Library is read-only';

/**
 * Serves the Library's dictionary, encyclopedia, image set and textual notes data, the word most
 * recently handed to the Library, and the words of the occurrence or note most recently picked in
 * it. The word reaches the Library's web view through a subscription to `WordRequest` rather than
 * through web view state, so handing over a word never reloads the tab or loses its Back/Forward
 * history. The picked occurrence's words reach other windows, such as Source Language Tools, the
 * same way, through `FocusedWords`, so the Library needs to know nothing about them.
 */
export class LibraryService
  extends DataProviderEngine<LibraryDataTypes>
  implements IDataProviderEngine<LibraryDataTypes>
{
  #wordRequest: LibraryWordRequest | undefined;

  #focusedWords: LibraryFocusedWords | undefined;

  constructor(
    private dictionary: LibraryDictionary,
    private encyclopedia: LibraryEncyclopedia,
    private imageSet: LibraryImageSet,
    private textualNotes: LibraryTextualNotes,
  ) {
    super();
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

  async getImageSetInfo(): Promise<ImageSetInfo> {
    return this.imageSet.getInfo();
  }

  async getImageGroups(selector: ImageGroupsSelector): Promise<ImageGroups> {
    return this.imageSet.getGroups(selector);
  }

  async getImageDetails(selector: {
    marbleImageId: string;
    languages?: string[];
  }): Promise<ImageDetails | undefined> {
    return this.imageSet.getDetails(selector);
  }

  async getTextualNotesInfo(): Promise<TextualNotesInfo> {
    return this.textualNotes.getInfo();
  }

  async getTextualNoteGroups(selector: TextualNoteGroupsSelector): Promise<TextualNoteGroups> {
    return this.textualNotes.getGroups(selector);
  }

  async getTextualNote(selector: {
    noteId: string;
    languages?: string[];
  }): Promise<TextualNote | undefined> {
    return this.textualNotes.getNote(selector);
  }

  async getTextualNoteGuide(selector: {
    languages?: string[];
  }): Promise<TextualNoteGuide | undefined> {
    return this.textualNotes.getGuide(selector);
  }

  async getWordRequest(): Promise<LibraryWordRequest | undefined> {
    return this.#wordRequest;
  }

  async getFocusedWords(): Promise<LibraryFocusedWords | undefined> {
    return this.#focusedWords;
  }

  /**
   * Records an occurrence or Textual note picked in the Library with its words, for every
   * subscriber
   */
  async setFocusedWords(
    _selector: undefined,
    request: LibraryFocusRequest,
  ): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    const requestNumber = (this.#focusedWords?.requestNumber ?? 0) + 1;
    if ('noteId' in request) {
      const marbleWordIds = await this.textualNotes.getNoteWords(request.noteId);
      this.#focusedWords = { requestNumber, noteId: request.noteId, marbleWordIds };
    } else if ('articleKey' in request) {
      const marbleWordIds = await this.encyclopedia.getArticleVerseWords(request);
      const article = { handbook: request.handbook, articleKey: request.articleKey };
      this.#focusedWords = { requestNumber, article, marbleWordIds };
    } else {
      const marbleWordIds = await this.dictionary.getOccurrenceWords(request);
      this.#focusedWords = { requestNumber, occurrence: request, marbleWordIds };
    }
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

  setImageSetInfo(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setImageGroups(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setImageDetails(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setTextualNotesInfo(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setTextualNoteGroups(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setTextualNote(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setTextualNoteGuide(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error(READ_ONLY_MESSAGE);
  }

  setWordRequest(): Promise<DataProviderUpdateInstructions<LibraryDataTypes>> {
    throw new Error('A word is handed to the Library with platformLexicalTools.showWord');
  }
  /* eslint-enable @typescript-eslint/class-methods-use-this */
}
