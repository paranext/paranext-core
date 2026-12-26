declare module 'platform-lexical-tools' {
  import { SerializedVerseRef } from '@sillsdev/scripture';
  import { PlatformError, UnsubscriberAsync } from 'platform-bible-utils';
  import type {
    DataProviderDataType,
    DataProviderSubscriberOptions,
    DataProviderUpdateInstructions,
    IDataProvider,
    // @ts-ignore: TS2307 - Cannot find module '@papi/core' or its corresponding type declarations
  } from '@papi/core';
  import type { IProjectDataProvider } from 'papi-shared-types';

  // #region Lexical Reference Text types loosely following the LexicalReferenceText Relax NG Compact schema converted to lowerCamelCase https://github.com/paranext/marble-tools/blob/85a376dc024cf1d2c9eff9a5166825edbf9a03f1/xml/output.rnc

  /** Localized information about a lexical reference text */
  export interface LexicalReferenceTextLocalizedInfo {
    // ENHANCE: add titles into the database and provide titles here
    /* title: string; */
  }

  /** Information about a lexical reference text */
  export interface LexicalReferenceText {
    id: string;
    /**
     * Localized information about the lexical reference text in each language the lexical reference
     * text is supplied in. Each key is a BCP-47 language code for which the lexical reference text
     * has some information, and each value is the localized information about that lexical
     * reference text.
     *
     * Note: the localized information may be full of empty strings, which means the lexical
     * reference text supplies some data in that language but does not provide localized info about
     * itself in that language
     */
    localizedInfoByBCP47Code: {
      [bcp47Code: string]: LexicalReferenceTextLocalizedInfo | undefined;
    };
    /** The versions of the data content in the lexical reference text that are currently available */
    versions: string[];
  }

  // Currently unused, but we will probably need this when we want to show Taxonomies
  export interface Taxonomy {
    id: string;
    title: string;
    subDomains: SubDomain[];
  }

  // Currently unused, but we will probably need this when we want to show Taxonomies
  export interface SubDomain {
    code: string;
    name?: string;
    subDomains?: SubDomain[];
  }

  /**
   * Senses mapped by IDs. There may only be one sense per ID with this data structure because this
   * is scoped to a specific lexical reference text
   */
  export type SensesByIdForSpecificText = {
    [senseId: string]: Sense | undefined;
  };

  export interface Entry {
    id: string;
    lexicalReferenceTextId: string;
    lexicalReferenceTextVersion: string;
    lemma: string;
    senses: SensesByIdForSpecificText;
    strongsCodes: string[];
    occurrences: OccurrencesBySourceTextId;
    domains: Domain[];
  }

  export interface Sense {
    id: string;
    /** ID of the entry that contains this sense */
    entryId: string;
    lexicalReferenceTextId: string;
    lexicalReferenceTextVersion: string;
    bcp47Code: string;
    definition?: string;
    glosses: string[];
    strongsCodes: string[];
    occurrences: OccurrencesBySourceTextId;
    domains: Domain[];
  }

  export interface OccurrencesBySourceTextId {
    [sourceTextId: string]: Occurrence[] | undefined;
  }

  export interface Occurrence {
    verseRef: SerializedVerseRef;
    wordNum: number;
  }

  export interface Domain {
    taxonomy: string;
    code: string;
    label?: string;
  }

  // #endregion

  // #region Types relating to the lexical reference service and PDPs

  /**
   * Entries mapped by IDs. There may be multiple entries for one ID if there are multiple lexical
   * reference texts or versions of a lexical reference text that provide an entry with the same
   * ID.
   */
  export type LexicalEntriesById = {
    [entryId: string]: Entry[] | undefined;
  };

  /**
   * Entries mapped by their location in Scripture. There may be multiple entries for one location
   * even from the same version of a lexical reference text.
   */
  export type LexicalEntriesByOccurrence = {
    [book: string]:
      | {
          [chapterNum: number]:
            | {
                [verseNum: number]:
                  | {
                      /** U23003-defined word number */
                      [wordNum: string]: Entry[] | undefined;
                    }
                  | undefined;
              }
            | undefined;
        }
      | undefined;
  };

  /**
   * Senses mapped by IDs. There may be multiple senses for one ID if there are multiple lexical
   * reference texts or versions of a lexical reference text that provide a sense with the same ID.
   */
  export type LexicalSensesById = {
    [senseId: string]: Sense[] | undefined;
  };

  /**
   * Senses mapped by their location in Scripture. There may be multiple senses for one location
   * even from the same version of a lexical reference text.
   */
  export type LexicalSensesByOccurrence = {
    [book: string]:
      | {
          [chapterNum: number]:
            | {
                [verseNum: number]:
                  | {
                      /** U23003-defined word number */
                      [wordNum: string]: Sense[] | undefined;
                    }
                  | undefined;
              }
            | undefined;
        }
      | undefined;
  };

  // #endregion

  // #region Lexical Reference Project Data Provider Types

  /**
   * Selector to specify which lexical data to retrieve within a specific lexical reference text.
   * This essentially acts as a filter; every property supplied is ANDed together to filter all
   * entries/senses and return only those matching all conditions. It will return partial data if
   * only part of an entry/sense matches.
   *
   * For example, if you specify `entryId` as an entry's id and `book` as `GEN`, and there is an
   * entry with two senses but only one of those senses occurs in Genesis, only the sense that
   * occurs in Genesis will be returned. If you instead specify only `itemId` as that entry's id, it
   * will return the whole entry with all its contents.
   */
  export type LexicalReferenceProjectSelector = {
    /** Which version of a lexical reference text to filter by */
    lexicalReferenceTextVersion?: string;
    /**
     * ID of the Scripture text for which to match occurrences. This does nothing if you do not
     * specify an occurrence-related property like `book` or `wordNum`
     */
    sourceTextId?: string;
    book?: string;
    chapterNum?: number;
    verseNum?: number;
    /** U23003-defined word number */
    wordNum?: string;
    /**
     * BCP-47 language code to get language-specific info for e.g. definition. Will use `en` if not
     * specified
     */
    bcp47Code?: string;
    lemma?: string;
    /** Entry or sense id */
    itemId?: string;
  };

  /**
   * Provides lexical reference text data for a lexical reference project
   *
   * Setting is not allowed on this read-only project interface. If you think this data is
   * changeable for a particular lexical reference project, look for other project interfaces that
   * provide access to its data.
   */
  export type LexicalReferenceReadOnlyProjectDataTypes = {
    /**
     * Gets lexical reference text entries mapped by their IDs. This is close to how the data is
     * organized in the lexical reference text data format
     *
     * Setting is not allowed on this read-only project interface. If you think this data is
     * changeable for a particular lexical reference project, look for other project interfaces that
     * provide access to its data.
     */
    EntriesById: DataProviderDataType<LexicalReferenceProjectSelector, LexicalEntriesById, never>;
    /**
     * Gets lexical reference text entries mapped by their location in Scripture. The entries are
     * divided into the occurrences by the entry occurrences, not the sense occurrences.
     *
     * If there are any entries that match the selector but do not have any occurrences that match
     * the selector, they will be put in book `***` chapter 0 verse 0 word 0. This could happen, for
     * example, if an entry has senses that match the selector but the entry itself doesn't have
     * occurrences.
     *
     * Setting is not allowed on this read-only project interface. If you think this data is
     * changeable for a particular lexical reference project, look for other project interfaces that
     * provide access to its data.
     */
    EntriesByOccurrence: DataProviderDataType<
      LexicalReferenceProjectSelector,
      LexicalEntriesByOccurrence,
      never
    >;
    /**
     * Gets lexical reference text senses mapped by their IDs
     *
     * Setting is not allowed on this read-only project interface. If you think this data is
     * changeable for a particular lexical reference project, look for other project interfaces that
     * provide access to its data.
     */
    SensesById: DataProviderDataType<LexicalReferenceProjectSelector, LexicalSensesById, never>;
    /**
     * Gets lexical reference text senses mapped by their location in Scripture. The senses are
     * divided into the occurrences by the sense occurrences, not their parent entry occurrences.
     *
     * If there are any senses that match the selector but do not have any occurrences that match
     * the selector, they will be put in book `***` chapter 0 verse 0 word 0. This could happen, for
     * example, if an sense has senses that match the selector but the sense itself doesn't have
     * occurrences.
     *
     * Setting is not allowed on this read-only project interface. If you think this data is
     * changeable for a particular lexical reference project, look for other project interfaces that
     * provide access to its data.
     */
    SensesByOccurrence: DataProviderDataType<
      LexicalReferenceProjectSelector,
      LexicalSensesByOccurrence,
      never
    >;
  };

  /**
   * Project data provider that provides lexical reference text data like dictionary, concordance,
   * and lexicon information from a specific lexical reference project.
   *
   * Setting is not allowed on this read-only project interface. If you think this data is
   * changeable for a particular lexical reference project, look for other project interfaces that
   * provide access to its data.
   */
  export type ILexicalReferenceReadOnlyProjectDataProvider =
    IProjectDataProvider<LexicalReferenceReadOnlyProjectDataTypes> & {
      /**
       * Gets lexical reference text entries mapped by their IDs. This is close to how the data is
       * organized in the lexical reference text data format
       */
      getEntriesById(
        selector: LexicalReferenceProjectSelector,
      ): Promise<LexicalEntriesById | undefined>;
      /**
       * This data cannot be changed this way. Trying to use this setter will always throw.
       *
       * Note: many (possibly all) lexical reference projects are read-only. If you think this data
       * is changeable for a particular lexical reference project, look for other project interfaces
       * that provide access to its data.
       */
      setEntriesById(
        selector: LexicalReferenceProjectSelector,
        value: never,
      ): Promise<DataProviderUpdateInstructions<LexicalReferenceDataTypes>>;
      /**
       * Subscribe to run a callback function when lexical reference text entries are changed. The
       * lexical reference text entries will be mapped by their IDs
       *
       * @param selector Tells the provider what changes to listen for
       * @param callback Function to run with the updated lexical reference text entries for this
       *   selector. If there is an error while retrieving the updated data, the function will run
       *   with a {@link PlatformError} instead of the data. You can call {@link isPlatformError} on
       *   this value to check if it is an error.
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function (run to unsubscribe from listening for updates)
       */
      subscribeEntriesById(
        selector: LexicalReferenceProjectSelector,
        callback: (entriesById: LexicalEntriesById | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;

      /**
       * Gets lexical reference text entries mapped by their location in Scripture. The entries are
       * divided into the occurrences by the entry occurrences, not the sense occurrences.
       *
       * If there are any entries that match the selector but do not have any occurrences that match
       * the selector, they will be put in book `***` chapter 0 verse 0 word 0. This could happen,
       * for example, if an entry has senses that match the selector but the entry itself doesn't
       * have occurrences.
       */
      getEntriesByOccurrence(
        selector: LexicalReferenceProjectSelector,
      ): Promise<LexicalEntriesByOccurrence | undefined>;
      /**
       * This data cannot be changed this way. Trying to use this setter will always throw.
       *
       * Note: many (possibly all) lexical reference projects are read-only. If you think this data
       * is changeable for a particular lexical reference project, look for other project interfaces
       * that provide access to its data.
       */
      setEntriesByOccurrence(
        selector: LexicalReferenceProjectSelector,
        value: never,
      ): Promise<DataProviderUpdateInstructions<LexicalReferenceDataTypes>>;
      /**
       * Subscribe to run a callback function when lexical reference text entries are changed. The
       * lexical reference text entries will be mapped by their location in Scripture. The entries
       * are divided into the occurrences by the entry occurrences, not the sense occurrences.
       *
       * If there are any entries that match the selector but do not have any occurrences that match
       * the selector, they will be put in book `***` chapter 0 verse 0 word 0. This could happen,
       * for example, if an entry has senses that match the selector but the entry itself doesn't
       * have occurrences.
       *
       * @param selector Tells the provider what changes to listen for
       * @param callback Function to run with the updated lexical reference text entries for this
       *   selector. If there is an error while retrieving the updated data, the function will run
       *   with a {@link PlatformError} instead of the data. You can call {@link isPlatformError} on
       *   this value to check if it is an error.
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function (run to unsubscribe from listening for updates)
       */
      subscribeEntriesByOccurrence(
        selector: LexicalReferenceProjectSelector,
        callback: (
          entriesByOccurrence: LexicalEntriesByOccurrence | undefined | PlatformError,
        ) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;

      /**
       * Gets lexical reference text senses mapped by their IDs. This is close to how the data is
       * organized in the lexical reference text data format
       */
      getSensesById(
        selector: LexicalReferenceProjectSelector,
      ): Promise<LexicalSensesById | undefined>;
      /**
       * This data cannot be changed this way. Trying to use this setter will always throw.
       *
       * Note: many (possibly all) lexical reference projects are read-only. If you think this data
       * is changeable for a particular lexical reference project, look for other project interfaces
       * that provide access to its data.
       */
      setSensesById(
        selector: LexicalReferenceProjectSelector,
        value: never,
      ): Promise<DataProviderUpdateInstructions<LexicalReferenceDataTypes>>;
      /**
       * Subscribe to run a callback function when lexical reference text senses are changed. The
       * lexical reference text senses will be mapped by their IDs
       *
       * @param selector Tells the provider what changes to listen for
       * @param callback Function to run with the updated lexical reference text senses for this
       *   selector. If there is an error while retrieving the updated data, the function will run
       *   with a {@link PlatformError} instead of the data. You can call {@link isPlatformError} on
       *   this value to check if it is an error.
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function (run to unsubscribe from listening for updates)
       */
      subscribeSensesById(
        selector: LexicalReferenceProjectSelector,
        callback: (sensesById: LexicalSensesById | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;

      /**
       * Gets lexical reference text senses mapped by their location in Scripture. The senses are
       * divided into the occurrences by the sense occurrences, not their parent entry occurrences.
       *
       * If there are any senses that match the selector but do not have any occurrences that match
       * the selector, they will be put in book `***` chapter 0 verse 0 word 0. This could happen,
       * for example, if a sense matches the selector but doesn't have any occurrences.
       */
      getSensesByOccurrence(
        selector: LexicalReferenceProjectSelector,
      ): Promise<LexicalSensesByOccurrence | undefined>;
      /**
       * This data cannot be changed this way. Trying to use this setter will always throw.
       *
       * Note: many (possibly all) lexical reference projects are read-only. If you think this data
       * is changeable for a particular lexical reference project, look for other project interfaces
       * that provide access to its data.
       */
      setSensesByOccurrence(
        selector: LexicalReferenceProjectSelector,
        value: never,
      ): Promise<DataProviderUpdateInstructions<LexicalReferenceDataTypes>>;
      /**
       * Subscribe to run a callback function when lexical reference text senses are changed. The
       * lexical reference text senses will be mapped by their location in Scripture. The senses are
       * divided into the occurrences by the sense occurrences, not their parent entry occurrences.
       *
       * If there are any senses that match the selector but do not have any occurrences that match
       * the selector, they will be put in book `***` chapter 0 verse 0 word 0. This could happen,
       * for example, if a sense matches the selector but doesn't have any occurrences.
       *
       * @param selector Tells the provider what changes to listen for
       * @param callback Function to run with the updated lexical reference text senses for this
       *   selector. If there is an error while retrieving the updated data, the function will run
       *   with a {@link PlatformError} instead of the data. You can call {@link isPlatformError} on
       *   this value to check if it is an error.
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function (run to unsubscribe from listening for updates)
       */
      subscribeSensesByOccurrence(
        selector: LexicalReferenceProjectSelector,
        callback: (
          sensesByOccurrence: LexicalSensesByOccurrence | undefined | PlatformError,
        ) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
    };

  // #endregion

  // #region Lexical Reference Data Provider Types

  /**
   * Selector to specify which lexical data to retrieve. This essentially acts as a filter; every
   * property supplied is ANDed together to filter all entries/senses and return only those matching
   * all conditions. It will return partial data if only part of an entry/sense matches.
   *
   * For example, if you specify `entryId` as an entry's id and `book` as `GEN`, and there is an
   * entry with two senses but only one of those senses occurs in Genesis, only the sense that
   * occurs in Genesis will be returned. If you instead specify only `itemId` as that entry's id, it
   * will return the whole entry with all its contents.
   */
  export type LexicalReferenceSelector = LexicalReferenceProjectSelector & {
    /** Which lexical reference text to filter by */
    lexicalReferenceTextId?: string;
  };

  /**
   * Provides lexical reference text data across all included lexical reference projects
   *
   * Note: as of 2 June, 2025, all lexical reference texts registered with this service are
   * read-only. In the future, if lexical reference texts are able to be provided from locations
   * other than extensions' assets folders, we may add the ability to edit the lexical reference
   * text.
   */
  export type LexicalReferenceDataTypes = {
    /**
     * Gets lexical reference text entries mapped by their IDs. This is close to how the data is
     * organized in the lexical reference text data format
     *
     * Note: as of 2 June, 2025, all lexical reference texts registered with this service are
     * read-only. In the future, if lexical reference texts are able to be provided from locations
     * other than extensions' assets folders, we may add the ability to edit the lexical reference
     * text.
     */
    EntriesById: DataProviderDataType<LexicalReferenceSelector, LexicalEntriesById, never>;
    /**
     * Gets lexical reference text entries mapped by their location in Scripture. The entries are
     * divided into the occurrences by the entry occurrences, not the sense occurrences.
     *
     * If there are any entries that match the selector but do not have any occurrences that match
     * the selector, they will be put in book `***` chapter 0 verse 0 word 0. This could happen, for
     * example, if an entry has senses that match the selector but the entry itself doesn't have
     * occurrences.
     *
     * Note: as of 2 June, 2025, all lexical reference texts registered with this service are
     * read-only. In the future, if lexical reference texts are able to be provided from locations
     * other than extensions' assets folders, we may add the ability to edit the lexical reference
     * text.
     */
    EntriesByOccurrence: DataProviderDataType<
      LexicalReferenceSelector,
      LexicalEntriesByOccurrence,
      never
    >;
    /**
     * Gets lexical reference text senses mapped by their IDs
     *
     * Note: as of 2 June, 2025, all lexical reference texts registered with this service are
     * read-only. In the future, if lexical reference texts are able to be provided from locations
     * other than extensions' assets folders, we may add the ability to edit the lexical reference
     * text.
     */
    SensesById: DataProviderDataType<LexicalReferenceSelector, LexicalSensesById, never>;
    /**
     * Gets lexical reference text senses mapped by their location in Scripture. The senses are
     * divided into the occurrences by the sense occurrences, not their parent entry occurrences.
     *
     * If there are any senses that match the selector but do not have any occurrences that match
     * the selector, they will be put in book `***` chapter 0 verse 0 word 0. This could happen, for
     * example, if an sense has senses that match the selector but the sense itself doesn't have
     * occurrences.
     *
     * Note: as of 2 June, 2025, all lexical reference texts registered with this service are
     * read-only. In the future, if lexical reference texts are able to be provided from locations
     * other than extensions' assets folders, we may add the ability to edit the lexical reference
     * text.
     */
    SensesByOccurrence: DataProviderDataType<
      LexicalReferenceSelector,
      LexicalSensesByOccurrence,
      never
    >;
  };

  /**
   * Service that manages lexical reference text data like dictionaries, concordances, lexicons,
   * etc.
   *
   * Accepts extension file URIs to lexical reference texts, and serves their data as well as
   * creating {@link ILexicalReferenceReadOnlyProjectDataProvider}s for each text.
   *
   * Note: this service's data retrieval methods currently only retrieve information from lexical
   * reference texts registered with it. It does not retrieve data from
   * {@link ILexicalReferenceReadOnlyProjectDataProvider}s created by others.
   *
   * Note: as of 2 June, 2025, all lexical reference texts registered with this service are
   * read-only. In the future, if lexical reference texts are able to be provided from locations
   * other than extensions' assets folders, we may add the ability to edit the lexical reference
   * text.
   */
  export type ILexicalReferenceService = IDataProvider<LexicalReferenceDataTypes> & {
    /**
     * See {@link ILexicalReferenceReadOnlyProjectDataProvider.getEntriesById} - This method is the
     * same but spans across all lexical reference texts registered with this service. You can
     * filter by a particular lexical reference text in the `selector` parameter if desired.
     */
    getEntriesById(selector: LexicalReferenceSelector): Promise<LexicalEntriesById | undefined>;
    /**
     * This data cannot be changed this way. Trying to use this setter will always throw.
     *
     * Note: as of 2 June, 2025, all lexical reference texts registered with this service are
     * read-only. In the future, if lexical reference texts are able to be provided from locations
     * other than extensions' assets folders, we may add the ability to edit the lexical reference
     * text.
     */
    setEntriesById(
      selector: LexicalReferenceSelector,
      value: never,
    ): Promise<DataProviderUpdateInstructions<LexicalReferenceDataTypes>>;
    /**
     * See {@link ILexicalReferenceReadOnlyProjectDataProvider.subscribeEntriesById} - This method is
     * the same but spans across all lexical reference texts registered with this service. You can
     * filter by a particular lexical reference text in the `selector` parameter if desired.
     */
    subscribeEntriesById(
      selector: LexicalReferenceSelector,
      callback: (entriesById: LexicalEntriesById | undefined | PlatformError) => void,
      options?: DataProviderSubscriberOptions,
    ): Promise<UnsubscriberAsync>;

    /**
     * See {@link ILexicalReferenceReadOnlyProjectDataProvider.getEntriesByOccurrence} - This method
     * is the same but spans across all lexical reference texts registered with this service. You
     * can filter by a particular lexical reference text in the `selector` parameter if desired.
     */
    getEntriesByOccurrence(
      selector: LexicalReferenceSelector,
    ): Promise<LexicalEntriesByOccurrence | undefined>;
    /**
     * This data cannot be changed this way. Trying to use this setter will always throw.
     *
     * Note: as of 2 June, 2025, all lexical reference texts registered with this service are
     * read-only. In the future, if lexical reference texts are able to be provided from locations
     * other than extensions' assets folders, we may add the ability to edit the lexical reference
     * text.
     */
    setEntriesByOccurrence(
      selector: LexicalReferenceSelector,
      value: never,
    ): Promise<DataProviderUpdateInstructions<LexicalReferenceDataTypes>>;
    /**
     * See {@link ILexicalReferenceReadOnlyProjectDataProvider.subscribeEntriesByOccurrence} - This
     * method is the same but spans across all lexical reference texts registered with this service.
     * You can filter by a particular lexical reference text in the `selector` parameter if
     * desired.
     */
    subscribeEntriesByOccurrence(
      selector: LexicalReferenceSelector,
      callback: (
        entriesByOccurrence: LexicalEntriesByOccurrence | undefined | PlatformError,
      ) => void,
      options?: DataProviderSubscriberOptions,
    ): Promise<UnsubscriberAsync>;

    /**
     * See {@link ILexicalReferenceReadOnlyProjectDataProvider.getSensesById} - This method is the
     * same but spans across all lexical reference texts registered with this service. You can
     * filter by a particular lexical reference text in the `selector` parameter if desired.
     */
    getSensesById(selector: LexicalReferenceSelector): Promise<LexicalSensesById | undefined>;
    /**
     * This data cannot be changed this way. Trying to use this setter will always throw.
     *
     * Note: as of 2 June, 2025, all lexical reference texts registered with this service are
     * read-only. In the future, if lexical reference texts are able to be provided from locations
     * other than extensions' assets folders, we may add the ability to edit the lexical reference
     * text.
     */
    setSensesById(
      selector: LexicalReferenceSelector,
      value: never,
    ): Promise<DataProviderUpdateInstructions<LexicalReferenceDataTypes>>;
    /**
     * See {@link ILexicalReferenceReadOnlyProjectDataProvider.subscribeSensesById} - This method is
     * the same but spans across all lexical reference texts registered with this service. You can
     * filter by a particular lexical reference text in the `selector` parameter if desired.
     */
    subscribeSensesById(
      selector: LexicalReferenceSelector,
      callback: (sensesById: LexicalSensesById | undefined | PlatformError) => void,
      options?: DataProviderSubscriberOptions,
    ): Promise<UnsubscriberAsync>;

    /**
     * See {@link ILexicalReferenceReadOnlyProjectDataProvider.getSensesByOccurrence} - This method
     * is the same but spans across all lexical reference texts registered with this service. You
     * can filter by a particular lexical reference text in the `selector` parameter if desired.
     */
    getSensesByOccurrence(
      selector: LexicalReferenceSelector,
    ): Promise<LexicalSensesByOccurrence | undefined>;
    /**
     * This data cannot be changed this way. Trying to use this setter will always throw.
     *
     * Note: as of 2 June, 2025, all lexical reference texts registered with this service are
     * read-only. In the future, if lexical reference texts are able to be provided from locations
     * other than extensions' assets folders, we may add the ability to edit the lexical reference
     * text.
     */
    setSensesByOccurrence(
      selector: LexicalReferenceSelector,
      value: never,
    ): Promise<DataProviderUpdateInstructions<LexicalReferenceDataTypes>>;
    /**
     * See {@link ILexicalReferenceReadOnlyProjectDataProvider.subscribeSensesByOccurrence} - This
     * method is the same but spans across all lexical reference texts registered with this service.
     * You can filter by a particular lexical reference text in the `selector` parameter if
     * desired.
     */
    subscribeSensesByOccurrence(
      selector: LexicalReferenceSelector,
      callback: (sensesByOccurrence: LexicalSensesByOccurrence | undefined | PlatformError) => void,
      options?: DataProviderSubscriberOptions,
    ): Promise<UnsubscriberAsync>;
  };

  // #endregion
  // #region Library: the SDBH/SDBG Dictionary package (see "Dictionary package" in
  // paratext-source-language-tools/docs/resource-packages.md)

  /** A dictionary in the Dictionary package: SDBH (Hebrew and Aramaic) or SDBG (Greek) */
  export type LibraryLexicon = 'SDBH' | 'SDBG';

  /**
   * A Source text word that another window (Source Language Tools) asks the Library to show. The
   * MARBLE word id is the most precise way to find its meaning; the sense id and lemma are used
   * when the word has none.
   */
  export type LibraryWordOccurrence = {
    /** MARBLE word id (14 digits), when the word has one */
    marbleWordId?: string;
    /** A lexical meaning id (15 digits), or lexical and contextual meaning ids joined by `/` */
    senseId?: string;
    /** Dictionary form of the word */
    lemma: string;
    /** `hbo` (Hebrew), `arc` (Aramaic) or `grc` (Greek) */
    sourceLanguage: string;
    /** USFM book code */
    book: string;
    /** Chapter and verse in the Source text's versification */
    chapter: number;
    verse: string;
  };

  /** The word most recently handed to the Library, numbered so a repeat of the same word counts */
  export type LibraryWordRequest = {
    /** Increases with every request in this session */
    requestNumber: number;
    occurrence: LibraryWordOccurrence;
  };

  /** Identifies an entry: entry ids are 15 digits and are unique within one lexicon */
  export type LibraryEntryKey = { lexicon: LibraryLexicon; entryId: string };

  /** One occurrence of a meaning, as an entry lists it */
  export type LibraryOccurrenceSelector = {
    lexicon: LibraryLexicon;
    /** The lexical or contextual meaning that occurs (15 digits) */
    meaningId: string;
    /** USFM book code */
    book: string;
    /** Chapter and verse in the Source text's versification */
    chapter: number;
    verse: number;
  };

  /**
   * The words of the occurrence most recently picked in the Library, so a window that shows the
   * Source text, such as Source Language Tools, can point them out
   */
  export type LibraryFocusedWords = {
    /** Increases with every pick in this session, so picking the same occurrence again counts */
    requestNumber: number;
    /** The dictionary occurrence picked, when the pick was one */
    occurrence?: LibraryOccurrenceSelector;
    /** The Textual note picked, when the pick was one */
    noteId?: string;
    /** The Handbook article whose verse link was picked, when the pick was one */
    article?: EncyclopediaArticleKey;
    /**
     * MARBLE word ids of the words to point out. For an occurrence, the verse's words that carry
     * the meaning, or that carry its lexical meaning when none carries the contextual one; for a
     * Textual note, the words it is about; for a verse link in a Handbook article, the article's
     * words in those verses. Empty when there are none.
     */
    marbleWordIds: string[];
  };

  /**
   * A verse link picked in a Handbook article. Its words are the ones the link names, or else the
   * words linked to the article in the verses from `first` to `last`.
   */
  export type EncyclopediaFocusRequest = EncyclopediaArticleKey & {
    /** The first verse, in the Source text's versification */
    first: { book: string; chapter: number; verse: number };
    /** The last verse of a range; the first verse alone when absent */
    last?: { book: string; chapter: number; verse: number };
    /** The words the link names, such as a Handbook word's occurrences in the verse */
    marbleWordIds?: string[];
  };

  /**
   * What can be picked in the Library to point out its words: an occurrence, a Textual note or a
   * verse link in a Handbook article
   */
  export type LibraryFocusRequest =
    | LibraryOccurrenceSelector
    | { noteId: string }
    | EncyclopediaFocusRequest;

  /** Where a word occurrence leads in the dictionary */
  export type LibraryWordTarget = LibraryEntryKey & {
    /** The lexical meaning used in this occurrence */
    lexicalMeaningId?: string;
    /** The contextual meaning used in this occurrence */
    contextualMeaningId?: string;
  };

  /**
   * A semantic or core domain of a meaning. An SDBH lexical domain may name, as its parent, the
   * source domain the meaning is taken from: "Groups" from "People", "Happen" from "Move".
   */
  export type LibraryDomain = {
    code: string;
    label: string;
    parentLabel?: string;
    /** The parent's lexical domain code, where the package has it */
    parentCode?: string;
  };

  /** A verse a meaning occurs in, in the Source text's versification */
  export type LibraryOccurrence = {
    book: string;
    chapter: number;
    verse: number;
    /** The entry note (by its caller) that comments on this occurrence */
    noteCaller?: string;
  };

  /**
   * A lexical meaning, or a contextual meaning under one. Text fields keep the dictionary's markup
   * (`|i…|i*`, `{L:…}`, `{S:…}`, `{A:…}`, `{N:…}`).
   */
  export type LibraryMeaning = {
    /** 15-digit meaning id */
    id: string;
    /** `LEX` for a lexical meaning; `CON`, `VAL` or `COL` for a contextual meaning */
    kind: 'LEX' | 'CON' | 'VAL' | 'COL';
    /** Label shown on a lexical meaning's card, for example `a` or `2b` */
    letter?: string;
    /** SDBG Louw–Nida number, for example `60.46` */
    code?: string;
    /** How far a lexical meaning nests under the one before it */
    indent: number;
    definition?: string;
    longDefinition?: string;
    glosses: string[];
    comment?: string;
    forms: string[];
    valency: string[];
    collocations: string[];
    synonyms: string[];
    antonyms: string[];
    domains: LibraryDomain[];
    coreDomains: LibraryDomain[];
    /** Word occurrences the dictionary counts; can be more than the verses in `occurrences` */
    occurrenceCount: number;
    occurrences: LibraryOccurrence[];
    /** True when a non-English package shows this meaning in English */
    isFallback: boolean;
    /** Contextual meanings under a lexical meaning; empty for a contextual meaning */
    contextualMeanings: LibraryMeaning[];
  };

  /** A base form of an entry, with its lexical meanings */
  export type LibraryForm = {
    partsOfSpeech: string[];
    relatedLemmas: string[];
    /** Proper names formed from this word */
    relatedNames: string[];
    meanings: LibraryMeaning[];
  };

  /** A whole dictionary entry */
  export type LibraryEntry = LibraryEntryKey & {
    lemma: string;
    strongs: string[];
    alternativeLemmas: string[];
    authors: string[];
    /** Notes called from the text (`{N:1}`) or from an occurrence */
    notes: { caller: string; text: string }[];
    forms: LibraryForm[];
  };

  /** An entry as a list shows it */
  export type LibraryEntrySummary = LibraryEntryKey & {
    lemma: string;
    /** Glosses of the meanings that matter to the list: all of them, or those in the verse */
    glosses: string[];
  };

  /** A page of the alphabetical list of one lexicon */
  export type LibraryEntryListSelector = {
    lexicon: LibraryLexicon;
    /** Lemma prefix, matched without accents or vowel points */
    filter?: string;
    /** Index of the first entry; default 0 */
    start?: number;
    /** Most entries to return; default 100 */
    count?: number;
  };

  export type LibraryEntryList = { total: number; entries: LibraryEntrySummary[] };

  /**
   * The two kinds of domain the Library searches by:
   *
   * - `lexical`: a lexical meaning's semantic domain — SDBH's lexical domains, which nest (Events ›
   *   Description › Attribute › Able), or SDBG's Louw–Nida domains
   * - `contextual`: SDBH's contextual domains. A lexical meaning's core domains are contextual
   *   domains too, and apply to all its contextual meanings
   */
  export type LibraryDomainKind = 'lexical' | 'contextual';

  /**
   * Identifies a domain within one lexicon. A contextual domain without a code ("Divine … Human",
   * which names a core domain and what it applies to) is identified by its label.
   */
  export type LibraryDomainKey = {
    lexicon: LibraryLexicon;
    kind: LibraryDomainKind;
    /** Empty for a contextual domain without a code */
    code: string;
    label: string;
  };

  /** A domain as the list of domains shows it */
  export type LibraryDomainSummary = LibraryDomainKey & {
    /** Lexical meanings in the domain, counting those in the domains below a lexical domain */
    meaningCount: number;
    /** How far a lexical domain nests below the top level; 0 for every other domain */
    depth: number;
  };

  /** A page of the lexical meanings in a domain */
  export type LibraryDomainMeaningsSelector = LibraryDomainKey & {
    /** Only the entries whose lemma starts with this, ignoring accents and vowel points */
    filter?: string;
    /** Index of the first meaning; default 0 */
    start?: number;
    /** Most meanings to return; default 100 */
    count?: number;
  };

  /** A lexical meaning as a domain's list shows it */
  export type LibraryDomainMeaning = LibraryEntryKey & {
    lemma: string;
    lexicalMeaningId: string;
    /** The meaning's label in its entry, for example `a` or `2b` */
    letter?: string;
    /** SDBG Louw–Nida number, for example `60.46` */
    code?: string;
    glosses: string[];
  };

  export type LibraryDomainMeanings = {
    total: number;
    /** In entry order, then in the order of the meanings in each entry */
    meanings: LibraryDomainMeaning[];
    /**
     * A lexical domain and the domains above it that the package names, from the top down; only the
     * domain itself for any other domain
     */
    path: LibraryDomainKey[];
  };

  /** A verse in the Source text's versification */
  export type LibraryVerseSelector = { book: string; chapter: number; verse: number };

  /** What the Dictionary package offers */
  export type LibraryPackageInfo = {
    /** False when no Dictionary package is installed */
    isAvailable: boolean;
    /** BCP 47 code of the package's language */
    language?: string;
    lexicons: LibraryLexicon[];
  };

  /** A Handbook article: the Handbook (`FAUNA`, `FLORA`, `REALIA`) and its own number (`2.3.1`) */
  export type EncyclopediaArticleKey = { handbook: string; articleKey: string };

  /** One of the Handbooks the Encyclopedia shows */
  export type EncyclopediaHandbook = {
    handbook: string;
    /** In the package's language: "Animals in the Bible" */
    title: string;
    /** The name a summary shows: "Fauna" */
    shortTitle: string;
    /** The copyright and adaptation line shown at the foot of an article */
    attribution: string;
  };

  /** What the Encyclopedia package offers */
  export type EncyclopediaInfo = {
    /** False when no Encyclopedia package is installed */
    isAvailable: boolean;
    /** BCP 47 code of the package's language */
    language?: string;
    handbooks: EncyclopediaHandbook[];
  };

  /** A Handbook article as a summary in the Encyclopedia tab lists it */
  export type EncyclopediaArticleSummary = EncyclopediaArticleKey & {
    title: string;
    /** The titles of the articles above it, from the top down: ["Mammals", "Apes"] */
    path: string[];
    /** The Hebrew, Aramaic or Greek words the article is about, as its first section lists them */
    lemmas: string[];
    /** `papi-extension:` URL of a small copy of the article's first image */
    thumbnailUrl?: string;
    /** How many of the group's words are linked to the article */
    linkCount: number;
  };

  /** The verse whose articles are wanted (Source text versification), and the word's entry */
  export type EncyclopediaGroupsSelector = LibraryVerseSelector & {
    /** The dictionary entry shown in the Dictionary tab, for the "This word" group */
    entry?: LibraryEntryKey;
  };

  /**
   * The articles linked to the word's entry and to the verse, chapter and book. An article appears
   * once, in the narrowest group it belongs to; each group lists the most linked articles first.
   */
  export type EncyclopediaGroups = {
    word: EncyclopediaArticleSummary[];
    verse: EncyclopediaArticleSummary[];
    chapter: EncyclopediaArticleSummary[];
    book: EncyclopediaArticleSummary[];
  };

  /** An image an article shows */
  export type EncyclopediaImage = {
    imageId: string;
    /**
     * `papi-extension:` URL of the image in the Image set package, at most 1,200 pixels on its
     * longer side; it does not load when that package is not installed
     */
    url: string;
    width: number;
    height: number;
    /** The image's own copyright line; empty for UBS's own images */
    copyright: string;
    caption: string;
    description: string;
  };

  /** A Hebrew, Aramaic or Greek word an article is about */
  export type EncyclopediaLemma = {
    language: string;
    lemma: string;
    transliteration: string;
    /** The occurrences the Handbook lists, as MARBLE word ids (14 digits) */
    references: string[];
  };

  /** A section of an article */
  export type EncyclopediaSection = {
    /** `references`, `discussion`, `description`, `translation` …; empty for opening text */
    kind: string;
    heading: string;
    subheading: string;
    /**
     * One string per paragraph, in the package's markup: `<i>`, `<b>`, `<u>`, `<sup>`, `<a>`
     * (abbreviation), `<s>` (Scripture reference as MARBLE word ids), `<l target="FAUNA:2.3.1">`
     * (link to another article) and `<img id="…"/>`
     */
    paragraphs: string[];
    lemmas: EncyclopediaLemma[];
  };

  /** A Handbook article in full */
  export type EncyclopediaArticle = EncyclopediaArticleKey & {
    title: string;
    handbookTitle: string;
    attribution: string;
    /** The articles above it, from the top down */
    path: { articleKey: string; title: string }[];
    /** The articles one level below it, in contents order */
    children: { articleKey: string; title: string }[];
    sections: EncyclopediaSection[];
    /** The images its paragraphs show, by image id; images that could not be found are absent */
    images: { [imageId: string]: EncyclopediaImage };
  };

  /** An article in a Handbook's contents */
  export type EncyclopediaContentsItem = {
    articleKey: string;
    /** Empty for a top-level article */
    parentKey: string;
    depth: number;
    title: string;
  };

  /** Which of the image set's tabs: Images (photographs and illustrations) or Maps */
  export type ImageSetKind = 'images' | 'maps';

  /** What the Image set package offers */
  export type ImageSetInfo = {
    /** False when no Image set package is installed */
    isAvailable: boolean;
    imageCount: number;
    mapCount: number;
  };

  /** An image or map as a summary in the Images or Maps tab lists it */
  export type ImageSummary = {
    /** The image's id in the MARBLE image set */
    marbleImageId: string;
    title: string;
    /** `papi-extension:` URL of a copy at most 320 pixels on its longer side */
    thumbnailUrl: string;
    /** How many of the group's words or verses are linked to the image */
    linkCount: number;
  };

  /** The verse whose images are wanted (Source text versification), and the word's entry */
  export type ImageGroupsSelector = LibraryVerseSelector & {
    kind: ImageSetKind;
    /** The dictionary entry shown in the Dictionary tab, for the "This word" group */
    entry?: LibraryEntryKey;
    /** The interface languages, most preferred first, for the titles; English is the fallback */
    languages?: string[];
  };

  /**
   * The images linked to the word's entry and to the verse, chapter and book. An image appears
   * once, in the narrowest group it belongs to; each group lists the most linked images first.
   */
  export type ImageGroups = {
    word: ImageSummary[];
    verse: ImageSummary[];
    chapter: ImageSummary[];
    book: ImageSummary[];
  };

  /** An image or map in full */
  export type ImageDetails = {
    marbleImageId: string;
    /** `IMG` (photograph), `ILL` (illustration), `MAP`, or empty */
    type: string;
    collection: string;
    /** `papi-extension:` URL of the image, at most 1,200 pixels (2,000 for a map) on its longer side */
    url: string;
    width: number;
    height: number;
    copyright: string;
    /** BCP 47 code of the language the texts below are in */
    language: string;
    title: string;
    description: string;
    subject: string;
    tags: string;
    /** The Bible words or ranges it is linked to, as MARBLE word ids; `last` equals `first` for one */
    references: { first: string; last: string }[];
  };

  // Textual notes: the HOTTP report, from the Textual notes package (see "Textual notes package" in
  // paratext-source-language-tools/docs/resource-packages.md). Texts are in the package's markup:
  // XML-escaped, with `<heb>` and `<grk>` around Hebrew and Greek runs (and `<b>`, `<i>` in the
  // guide).

  /** What the Textual notes package offers */
  export type TextualNotesInfo = { isAvailable: boolean; noteCount: number };

  /** A Textual note as a summary lists it */
  export type TextualNoteSummary = {
    /** The note's HOTTP id, `00001` to `04515` */
    noteId: string;
    /** USFM book code */
    book: string;
    /** The first and last verse the note's words are in, in the Source text's versification */
    chapter: number;
    verse: number;
    lastChapter: number;
    lastVerse: number;
    /** The rating (A to D) of the reading the committee prefers; `undefined` when it rates none */
    rating?: string;
    /** That reading, in Hebrew */
    preferredSource?: string;
    /** The suggestion to translators */
    suggestion: string;
    /** BCP 47 code of the language `suggestion` (and a note's `remark`) is in: `en` or `fr` */
    language: string;
  };

  export type TextualNoteGroupsSelector = {
    /** USFM book code */
    book: string;
    /** Chapter and verse in the Source text's versification */
    chapter: number;
    verse: number;
    /** MARBLE word id of the word clicked in Source Language Tools, for the "This word" group */
    marbleWordId?: string;
    /** The interface languages, most preferred first */
    languages?: string[];
  };

  /**
   * The notes on the clicked word and on the verse, chapter and book, in text order; a note is
   * listed only in the narrowest group it belongs to
   */
  export type TextualNoteGroups = {
    word: TextualNoteSummary[];
    verse: TextualNoteSummary[];
    chapter: TextualNoteSummary[];
    book: TextualNoteSummary[];
  };

  /** One reading a note discusses */
  export type TextualNoteReading = {
    /** The reading in Hebrew; square brackets mean it is reconstructed */
    source: string;
    /** A to D on the reading the committee prefers; `undefined` on the others */
    rating?: string;
    /** The factors behind the decision, as given: usually a number, sometimes with a comment */
    factors: string[];
    /** A literal translation, in the note's `language` */
    literal?: string;
    /** Modern versions' renderings, each in its own language (RSV, NEB, BJ, TOB, LUT) */
    versions: { version: string; rendering: string }[];
  };

  /** A Textual note in full */
  export type TextualNote = TextualNoteSummary & {
    remark?: string;
    readings: TextualNoteReading[];
    /** The Source text words the note is about */
    marbleWordIds: string[];
  };

  /** A block of the report's explanation of its ratings or its factors */
  export type TextualNoteGuideBlock = {
    kind: 'heading1' | 'heading2' | 'heading3' | 'paragraph' | 'item';
    /** The rating (`A` to `D`) or factor (`1` to `15`) the block defines, if any */
    key?: string;
    text: string;
  };

  /** The report's explanation of its ratings and its factors, in one language */
  export type TextualNoteGuide = {
    /** BCP 47 code: `en` or `fr` */
    language: string;
    ratings: TextualNoteGuideBlock[];
    factors: TextualNoteGuideBlock[];
  };

  /** Data types of the `platformLexicalTools.library` data provider. Everything is read-only. */
  export type LibraryDataTypes = {
    /** What the Textual notes package offers */
    TextualNotesInfo: DataProviderDataType<undefined, TextualNotesInfo, never>;
    /** The notes on the clicked word and on the verse, chapter and book */
    TextualNoteGroups: DataProviderDataType<TextualNoteGroupsSelector, TextualNoteGroups, never>;
    TextualNote: DataProviderDataType<
      { noteId: string; languages?: string[] },
      TextualNote | undefined,
      never
    >;
    /** The explanation of the ratings and factors in the first interface language that has one */
    TextualNoteGuide: DataProviderDataType<
      { languages?: string[] },
      TextualNoteGuide | undefined,
      never
    >;
    /** What the Image set package offers */
    ImageSetInfo: DataProviderDataType<undefined, ImageSetInfo, never>;
    /** The images or maps linked to the word's entry and to the verse, chapter and book */
    ImageGroups: DataProviderDataType<ImageGroupsSelector, ImageGroups, never>;
    ImageDetails: DataProviderDataType<
      { marbleImageId: string; languages?: string[] },
      ImageDetails | undefined,
      never
    >;
    /** What the Encyclopedia package offers */
    EncyclopediaInfo: DataProviderDataType<undefined, EncyclopediaInfo, never>;
    /** The articles linked to the word's entry and to the verse, chapter and book */
    EncyclopediaGroups: DataProviderDataType<EncyclopediaGroupsSelector, EncyclopediaGroups, never>;
    EncyclopediaArticle: DataProviderDataType<
      EncyclopediaArticleKey,
      EncyclopediaArticle | undefined,
      never
    >;
    /** A Handbook's articles in contents order */
    EncyclopediaContents: DataProviderDataType<
      { handbook: string },
      EncyclopediaContentsItem[],
      never
    >;
    PackageInfo: DataProviderDataType<undefined, LibraryPackageInfo, never>;
    Entry: DataProviderDataType<LibraryEntryKey, LibraryEntry | undefined, never>;
    /** The entry with this lemma, matched exactly or else without accents or vowel points */
    EntryByLemma: DataProviderDataType<
      { lexicon: LibraryLexicon; lemma: string },
      LibraryEntryKey | undefined,
      never
    >;
    EntryList: DataProviderDataType<LibraryEntryListSelector, LibraryEntryList, never>;
    /** Entries with a meaning that occurs in the verse, in alphabetical order */
    VerseEntries: DataProviderDataType<LibraryVerseSelector, LibraryEntrySummary[], never>;
    /**
     * Every domain of a lexicon: the lexical domains in code order, which keeps each one under the
     * one it nests in, then the contextual domains in label order
     */
    Domains: DataProviderDataType<{ lexicon: LibraryLexicon }, LibraryDomainSummary[], never>;
    /** The lexical meanings in a domain, with the domain's path */
    DomainMeanings: DataProviderDataType<
      LibraryDomainMeaningsSelector,
      LibraryDomainMeanings,
      never
    >;
    /** Where a word occurrence leads, or `undefined` when the dictionary has no entry for it */
    WordTarget: DataProviderDataType<LibraryWordOccurrence, LibraryWordTarget | undefined, never>;
    /** The word most recently handed over with `platformLexicalTools.showWord` */
    WordRequest: DataProviderDataType<undefined, LibraryWordRequest | undefined, never>;
    /**
     * The words of the occurrence or Textual note most recently picked in the Library. Setting it
     * with either finds its words and tells every subscriber.
     */
    FocusedWords: DataProviderDataType<
      undefined,
      LibraryFocusedWords | undefined,
      LibraryFocusRequest
    >;
  };

  export type ILibraryDataProvider = IDataProvider<LibraryDataTypes>;

  // #endregion
}

declare module 'papi-shared-types' {
  import type {
    ILexicalReferenceReadOnlyProjectDataProvider,
    ILexicalReferenceService,
    ILibraryDataProvider,
  } from 'platform-lexical-tools';

  export interface ProjectDataProviderInterfaces {
    'platformLexicalTools.lexicalReferenceReadOnly': ILexicalReferenceReadOnlyProjectDataProvider;
  }

  export interface DataProviders {
    'platformLexicalTools.lexicalReferenceService': ILexicalReferenceService;
    /** The Library's dictionary data, read from the Dictionary package */
    'platformLexicalTools.library': ILibraryDataProvider;
  }

  export interface SettingTypes {
    /**
     * Whether the Dictionary hides an entry's senses that do not occur in the current chapter (or
     * verse, in verse scope). Like Paratext 9's `MarbleHideIrrelevantMeanings`, it is the reader's
     * preference for every entry, set by the "Hide/Show less-relevant senses" link, and it lasts
     * across restarts. Hidden from the settings UI.
     */
    'platformLexicalTools.hideLessRelevantSenses': boolean;
  }
}

declare module 'papi-shared-types' {
  import type { LibraryWordOccurrence } from 'platform-lexical-tools';

  export interface CommandHandlers {
    /**
     * Shows a Source text word in the Library: its entry, with the meaning used in this occurrence
     * outlined. In Simple mode, brings the pinned Library tab to the front; in Power mode, reuses
     * the open Library tab, or opens one beside Comments or Find.
     *
     * @param occurrence - The word, as Source Language Tools describes it
     * @returns WebView id of the Library, or `undefined` if it couldn't be shown
     */
    'platformLexicalTools.showWord': (
      occurrence: LibraryWordOccurrence,
    ) => Promise<string | undefined>;
    /**
     * In Simple mode, brings the one pinned (column 3) Dictionary tab to the front. In Power mode,
     * opens a new Dictionary tab, so multiple Dictionary tabs can each independently track a
     * different scroll group.
     *
     * @param editorWebViewId - The id of the editor web view the user opened the dictionary from
     * @returns WebView id for the Dictionary WebView, or `undefined` if it couldn't be shown
     */
    'platformLexicalTools.openDictionary': (
      editorWebViewId: string | undefined,
    ) => Promise<string | undefined>;
  }
}
