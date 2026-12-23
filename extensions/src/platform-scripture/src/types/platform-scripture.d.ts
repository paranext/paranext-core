declare module 'platform-scripture' {
  import { SerializedVerseRef } from '@sillsdev/scripture';
  import type {
    DataProviderDataType,
    DataProviderSubscriberOptions,
    DataProviderUpdateInstructions,
    IDataProvider,
    // @ts-ignore: TS2307 - Cannot find module '@papi/core' or its corresponding type declarations
  } from '@papi/core';
  import type { IProjectDataProvider } from 'papi-shared-types';
  import type { ServerType } from 'paratext-registration';
  import {
    Dispose,
    LocalizeKey,
    PlatformError,
    UnsubscriberAsync,
    UsfmVerseLocation,
    UsfmVerseRefVerseLocation,
    UsjChapterLocation,
    UsjMarkerLocation,
    UsjTextContentLocation,
  } from 'platform-bible-utils';
  import type { Usj } from '@eten-tech-foundation/scripture-utilities';

  // #region USFM locations and ranges

  /** A pair of Scripture positions that are in USJ Chapter or USFM Verse format */
  export type ScriptureRangeUsjChapterOrUsfmVerseLocation = {
    /** Starting point of the Scripture range in the document */
    start: UsjChapterLocation | UsfmVerseLocation;
    /** Ending point of the Scripture range in the document */
    end: UsjChapterLocation | UsfmVerseLocation;
  };

  // #endregion USFM locations and ranges

  // #region Scripture Project Data Provider Types

  /** Provides Scripture data in USFM format by book */
  export type USFMBookProjectInterfaceDataTypes = {
    /** Gets/sets the "raw" USFM data for the specified book */
    BookUSFM: DataProviderDataType<SerializedVerseRef, string | undefined, string>;
  };

  /** Provides Scripture data in USFM format by book */
  export type IUSFMBookProjectDataProvider =
    IProjectDataProvider<USFMBookProjectInterfaceDataTypes> & {
      /** Gets the "raw" USFM data for the specified book */
      getBookUSFM(verseRef: SerializedVerseRef): Promise<string | undefined>;
      /** Sets the "raw" USFM data for the specified book */
      setBookUSFM(
        verseRef: SerializedVerseRef,
        usfm: string,
      ): Promise<DataProviderUpdateInstructions<USFMBookProjectInterfaceDataTypes>>;
      /**
       * Subscribe to run a callback function when the "raw" USFM data is changed
       *
       * @param verseRef Tells the provider what changes to listen for
       * @param callback Function to run with the updated USFM for this selector. If there is an
       *   error while retrieving the updated data, the function will run with a
       *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this
       *   value to check if it is an error.
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function (run to unsubscribe from listening for updates)
       */
      subscribeBookUSFM(
        verseRef: SerializedVerseRef,
        callback: (usfm: string | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
    };

  /** Provides Scripture data in USFM format by chapter */
  export type USFMChapterProjectInterfaceDataTypes = {
    /** Gets/sets the "raw" USFM data for the specified chapter */
    ChapterUSFM: DataProviderDataType<SerializedVerseRef, string | undefined, string>;
  };

  /** Provides Scripture data in USFM format by chapter */
  export type IUSFMChapterProjectDataProvider =
    IProjectDataProvider<USFMChapterProjectInterfaceDataTypes> & {
      /** Gets the "raw" USFM data for the specified chapter */
      getChapterUSFM(verseRef: SerializedVerseRef): Promise<string | undefined>;
      /** Sets the "raw" USFM data for the specified chapter */
      setChapterUSFM(
        verseRef: SerializedVerseRef,
        usfm: string,
      ): Promise<DataProviderUpdateInstructions<USFMChapterProjectInterfaceDataTypes>>;
      /**
       * Subscribe to run a callback function when the "raw" USFM data is changed
       *
       * @param verseRef Tells the provider what changes to listen for
       * @param callback Function to run with the updated USFM for this selector. If there is an
       *   error while retrieving the updated data, the function will run with a
       *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this
       *   value to check if it is an error.
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function (run to unsubscribe from listening for updates)
       */
      subscribeChapterUSFM(
        verseRef: SerializedVerseRef,
        callback: (usfm: string | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
    };

  /** Provides Scripture data in USFM format by verse */
  export type USFMVerseProjectInterfaceDataTypes = {
    /** Gets the "raw" USFM data for the specified verse */
    VerseUSFM: DataProviderDataType<SerializedVerseRef, string | undefined, string>;
  };

  /** Provides Scripture data in USFM format by verse */
  export type IUSFMVerseProjectDataProvider =
    IProjectDataProvider<USFMVerseProjectInterfaceDataTypes> & {
      /** Gets the "raw" USFM data for the specified verse */
      getVerseUSFM(verseRef: SerializedVerseRef): Promise<string | undefined>;
      /** Sets the "raw" USFM data for the specified verse */
      setVerseUSFM(
        verseRef: SerializedVerseRef,
        usfm: string,
      ): Promise<DataProviderUpdateInstructions<USFMVerseProjectInterfaceDataTypes>>;
      /**
       * Subscribe to run a callback function when the "raw" USFM data is changed
       *
       * @param verseRef Tells the provider what changes to listen for
       * @param callback Function to run with the updated USFM for this selector. If there is an
       *   error while retrieving the updated data, the function will run with a
       *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this
       *   value to check if it is an error.
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function (run to unsubscribe from listening for updates)
       */
      subscribeVerseUSFM(
        verseRef: SerializedVerseRef,
        callback: (usfm: string | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
    };

  /** Provides Scripture data in USX format by book */
  export type USXBookProjectInterfaceDataTypes = {
    /** Gets/sets the data in USX form for the specified book */
    BookUSX: DataProviderDataType<SerializedVerseRef, string | undefined, string>;
  };

  /** Provides Scripture data in USX format by book */
  export type IUSXBookProjectDataProvider =
    IProjectDataProvider<USXBookProjectInterfaceDataTypes> & {
      /** Gets the "raw" USX data for the specified book */
      getBookUSX(verseRef: SerializedVerseRef): Promise<string | undefined>;
      /** Sets the "raw" USX data for the specified book */
      setBookUSX(
        verseRef: SerializedVerseRef,
        usx: string,
      ): Promise<DataProviderUpdateInstructions<USXBookProjectInterfaceDataTypes>>;
      /**
       * Subscribe to run a callback function when the "raw" USX data is changed
       *
       * @param verseRef Tells the provider what changes to listen for
       * @param callback Function to run with the updated USX for this selector. If there is an
       *   error while retrieving the updated data, the function will run with a
       *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this
       *   value to check if it is an error.
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function (run to unsubscribe from listening for updates)
       */
      subscribeBookUSX(
        verseRef: SerializedVerseRef,
        callback: (usx: string | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
    };

  /** Provides Scripture data in USX format by chapter */
  export type USXChapterProjectInterfaceDataTypes = {
    /** Gets/sets the data in USX form for the specified chapter */
    ChapterUSX: DataProviderDataType<SerializedVerseRef, string | undefined, string>;
  };

  /** Provides Scripture data in USX format by chapter */
  export type IUSXChapterProjectDataProvider =
    IProjectDataProvider<USXChapterProjectInterfaceDataTypes> & {
      /** Gets the Scripture text in USX format for the specified chapter */
      getChapterUSX(verseRef: SerializedVerseRef): Promise<string | undefined>;
      /** Sets the Scripture text in USX format for the specified chapter */
      setChapterUSX(
        verseRef: SerializedVerseRef,
        usx: string,
      ): Promise<DataProviderUpdateInstructions<USXChapterProjectInterfaceDataTypes>>;
      /**
       * Subscribe to run a callback function when the USX data is changed
       *
       * @param verseRef Tells the provider what changes to listen for
       * @param callback Function to run with the updated USX for this selector. If there is an
       *   error while retrieving the updated data, the function will run with a
       *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this
       *   value to check if it is an error.
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function (run to unsubscribe from listening for updates)
       */
      subscribeChapterUSX(
        verseRef: SerializedVerseRef,
        callback: (usx: string | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
    };

  /** Provides Scripture data in USX format by verse */
  export type USXVerseProjectInterfaceDataTypes = {
    /** Gets the "raw" data in USX form for the specified verse */
    VerseUSX: DataProviderDataType<SerializedVerseRef, string | undefined, string>;
  };

  /** Provides Scripture data in USX format by verse */
  export type IUSXVerseProjectDataProvider =
    IProjectDataProvider<USXVerseProjectInterfaceDataTypes> & {
      /** Gets the "raw" USX data for the specified verse */
      getVerseUSX(verseRef: SerializedVerseRef): Promise<string | undefined>;
      /** Sets the "raw" USX data for the specified verse */
      setVerseUSX(
        verseRef: SerializedVerseRef,
        usx: string,
      ): Promise<DataProviderUpdateInstructions<USXVerseProjectInterfaceDataTypes>>;
      /**
       * Subscribe to run a callback function when the "raw" USX data is changed
       *
       * @param verseRef Tells the provider what changes to listen for
       * @param callback Function to run with the updated USX for this selector. If there is an
       *   error while retrieving the updated data, the function will run with a
       *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this
       *   value to check if it is an error.
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function (run to unsubscribe from listening for updates)
       */
      subscribeVerseUSX(
        verseRef: SerializedVerseRef,
        callback: (usx: string | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
    };

  /** Provides Scripture data in USJ format by book */
  export type USJBookProjectInterfaceDataTypes = {
    /**
     * Gets/sets the data in USJ form for the specified book
     *
     * WARNING: USJ is in very early stages of proposal, so it will likely change over time.
     */
    BookUSJ: DataProviderDataType<SerializedVerseRef, Usj | undefined, Usj>;
  };

  /** Provides Scripture data in USJ format by book */
  export type IUSJBookProjectDataProvider =
    IProjectDataProvider<USJBookProjectInterfaceDataTypes> & {
      /**
       * Gets the tokenized USJ data for the specified book
       *
       * WARNING: USJ is one of many possible tokenized formats that we may use, so this may change
       * over time. Additionally, USJ is in very early stages of proposal, so it will likely also
       * change over time.
       */
      getBookUSJ(verseRef: SerializedVerseRef): Promise<Usj | undefined>;
      /**
       * Sets the tokenized USJ data for the specified book
       *
       * WARNING: USJ is one of many possible tokenized formats that we may use, so this may change
       * over time. Additionally, USJ is in very early stages of proposal, so it will likely also
       * change over time.
       */
      setBookUSJ(
        verseRef: SerializedVerseRef,
        usj: Usj,
      ): Promise<DataProviderUpdateInstructions<USJBookProjectInterfaceDataTypes>>;
      /**
       * Subscribe to run a callback function when the tokenized USJ data is changed
       *
       * WARNING: USJ is one of many possible tokenized formats that we may use, so this may change
       * over time. Additionally, USJ is in very early stages of proposal, so it will likely also
       * change over time.
       *
       * @param verseRef Tells the provider what changes to listen for
       * @param callback Function to run with the updated USJ for this selector. If there is an
       *   error while retrieving the updated data, the function will run with a
       *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this
       *   value to check if it is an error.
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function (run to unsubscribe from listening for updates)
       */
      subscribeBookUSJ(
        verseRef: SerializedVerseRef,
        callback: (usj: Usj | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
    };

  /** Provides Scripture data in USJ format by chapter */
  export type USJChapterProjectInterfaceDataTypes = {
    /**
     * Gets/sets the data in USJ form for the specified chapter
     *
     * WARNING: USJ is in very early stages of proposal, so it will likely change over time.
     */
    ChapterUSJ: DataProviderDataType<SerializedVerseRef, Usj | undefined, Usj>;
  };

  /** Provides Scripture data in USJ format by chapter */
  export type IUSJChapterProjectDataProvider =
    IProjectDataProvider<USJChapterProjectInterfaceDataTypes> & {
      /**
       * Gets the tokenized USJ data for the specified chapter
       *
       * WARNING: USJ is in very early stages of proposal, so it will likely change over time.
       */
      getChapterUSJ(verseRef: SerializedVerseRef): Promise<Usj | undefined>;
      /**
       * Sets the tokenized USJ data for the specified chapter
       *
       * WARNING: USJ is in very early stages of proposal, so it will likely change over time.
       */
      setChapterUSJ(
        verseRef: SerializedVerseRef,
        usj: Usj,
      ): Promise<DataProviderUpdateInstructions<USJChapterProjectInterfaceDataTypes>>;
      /**
       * Subscribe to run a callback function when the tokenized USJ data is changed
       *
       * WARNING: USJ is in very early stages of proposal, so it will likely change over time.
       *
       * @param verseRef Tells the provider what changes to listen for
       * @param callback Function to run with the updated USJ for this selector. If there is an
       *   error while retrieving the updated data, the function will run with a
       *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this
       *   value to check if it is an error.
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function (run to unsubscribe from listening for updates)
       */
      subscribeChapterUSJ(
        verseRef: SerializedVerseRef,
        callback: (usj: Usj | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
    };

  /** Provides Scripture data in USJ format by verse */
  export type USJVerseProjectInterfaceDataTypes = {
    /**
     * Gets the data in USJ form for the specified verse
     *
     * WARNING: USJ is in very early stages of proposal, so it will likely change over time.
     */
    VerseUSJ: DataProviderDataType<SerializedVerseRef, Usj | undefined, Usj>;
  };

  /** Provides Scripture data in USJ format by verse */
  export type IUSJVerseProjectDataProvider =
    IProjectDataProvider<USJVerseProjectInterfaceDataTypes> & {
      /**
       * Gets the tokenized USJ data for the specified verse
       *
       * WARNING: USJ is one of many possible tokenized formats that we may use, so this may change
       * over time. Additionally, USJ is in very early stages of proposal, so it will likely also
       * change over time.
       */
      getVerseUSJ(verseRef: SerializedVerseRef): Promise<Usj | undefined>;
      /**
       * Sets the tokenized USJ data for the specified verse
       *
       * WARNING: USJ is one of many possible tokenized formats that we may use, so this may change
       * over time. Additionally, USJ is in very early stages of proposal, so it will likely also
       * change over time.
       */
      setVerseUSJ(
        verseRef: SerializedVerseRef,
        usj: Usj,
      ): Promise<DataProviderUpdateInstructions<USJVerseProjectInterfaceDataTypes>>;
      /**
       * Subscribe to run a callback function when the tokenized USJ data is changed
       *
       * WARNING: USJ is one of many possible tokenized formats that we may use, so this may change
       * over time. Additionally, USJ is in very early stages of proposal, so it will likely also
       * change over time.
       *
       * @param verseRef Tells the provider what changes to listen for
       * @param callback Function to run with the updated USJ for this selector. If there is an
       *   error while retrieving the updated data, the function will run with a
       *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this
       *   value to check if it is an error.
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function (run to unsubscribe from listening for updates)
       */
      subscribeVerseUSJ(
        verseRef: SerializedVerseRef,
        callback: (usj: Usj | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
    };

  /**
   * Provides Scripture data in plain text format by verse. Plain text does not include notes,
   * figures, and other things that are not considered "verse text"
   */
  export type PlainTextVerseProjectInterfaceDataTypes = {
    /**
     * Gets the data in plain text form for the specified verse. Plain text does not include notes,
     * figures, and other things that are not considered "verse text".
     */
    VersePlainText: DataProviderDataType<SerializedVerseRef, string | undefined, string>;
  };

  /**
   * Provides Scripture data in plain text format by verse. Plain text does not include notes,
   * figures, and other things that are not considered "verse text"
   */
  export type IPlainTextVerseProjectDataProvider =
    IProjectDataProvider<PlainTextVerseProjectInterfaceDataTypes> & {
      /**
       * Gets the data in plain text form for the specified verse. Plain text does not include
       * notes, figures, and other things that are not considered "verse text"
       */
      getVersePlainText(verseRef: SerializedVerseRef): Promise<Usj | undefined>;
      /**
       * Sets the data in plain text form for the specified verse. Plain text does not include
       * notes, figures, and other things that are not considered "verse text"
       */
      setVersePlainText(
        verseRef: SerializedVerseRef,
        data: string,
      ): Promise<DataProviderUpdateInstructions<PlainTextVerseProjectInterfaceDataTypes>>;
      /**
       * Subscribe to run a callback function when the plain text data is changed. Plain text does
       * not include notes, figures, and other things that are not considered "verse text"
       *
       * @param verseRef Tells the provider what changes to listen for
       * @param callback Function to run with the updated USJ for this selector. If there is an
       *   error while retrieving the updated data, the function will run with a
       *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this
       *   value to check if it is an error.
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function (run to unsubscribe from listening for updates)
       */
      subscribeVersePlainText(
        verseRef: SerializedVerseRef,
        callback: (usj: Usj | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
    };

  // #endregion Scripture Project Data Provider Types

  // #region Find Types

  /**
   * Defines how a find operation should restrict matches at word boundaries.
   *
   * - `'none'`: match anywhere (default)
   * - `'wholeWord'`: match only complete words
   * - `'startOfWord'`: match at the start of a word
   * - `'endOfWord'`: match at the end of a word
   *
   * Word-forming characters are Unicode letters (`\p{L}`) and marks/diacritics (`\p{M}`),
   * approximating Paratext 9's `BaseCharacterRegex + DiacriticCharacterRegex`.
   */
  export type WordRestriction = 'none' | 'wholeWord' | 'startOfWord' | 'endOfWord';

  /**
   * Defines the scope of a find operation. A scope is a book and optionally a chapter within that
   * book. If no chapter is provided, then the find operation should search across all chapters.
   */
  export type FindScope = {
    bookId: string;
    chapter?: number;
  };

  /** Options to use when performing a find operation. */
  export type FindOptions = {
    /** The text or regex pattern to search for */
    searchString: string;
    /**
     * Array of {@link FindScope} values defining which books and chapters to search and in what
     * order
     */
    scope: FindScope[];
    /**
     * If true, then the search string is treated as a regular expression. If false or undefined,
     * then it is treated as a plain text search.
     */
    useRegex?: boolean;
    /**
     * If true, then the search is case insensitive. If false or undefined, then it is case
     * sensitive.
     */
    caseInsensitive?: boolean;
    /**
     * If true, search only in USFM markers with TextType VerseText. If false or undefined, search
     * all text content including notes, figures, sidebars, tables, etc.
     */
    verseTextOnly?: boolean;
    /**
     * Controls whether the search matches only at word boundaries. If undefined or `'none'`, match
     * anywhere. See {@link WordRestriction} for all options.
     */
    wordRestriction?: WordRestriction;
    /**
     * If true, diacritical marks (Unicode combining characters, `\p{M}`) in the search string are
     * ignored, and matches succeed regardless of diacritics present in the document text. Matches
     * Paratext 9's `FindReplaceOptions.IgnoreDiacritics`.
     *
     * Has no effect when `useRegex` is true, as the user-supplied pattern is used as-is.
     */
    ignoreDiacritics?: boolean;
    /**
     * If true, any sequence of whitespace or invisible characters in either the search string or
     * the document is treated as equivalent to any other such sequence. Matches Paratext 9's
     * `FindReplaceOptions.IgnoreWhitespaceDifferences`.
     *
     * Has no effect when `useRegex` is true, as the user-supplied pattern is used as-is.
     */
    ignoreWhitespaceDifferences?: boolean;
  };

  /** Represents a single result from a find operation. */
  export type FindResult = {
    /**
     * Beginning location in USFM of the search result. The text is inclusive of this location,
     * meaning this is the location of the first character of the found text
     */
    start: UsfmVerseRefVerseLocation;
    /**
     * Ending location in USFM of the search result. The text is exclusive of this location, meaning
     * this is the location right after the last character of the found text
     */
    end: UsfmVerseRefVerseLocation;
    /**
     * The matching Scripture text (not USFM string) that was found between the start and end
     * locations
     */
    text: string;
    /**
     * The USFM between {@link FindResult.start} and {@link FindResult.end} at search time. Pass it
     * back as the matching entry of `expectedUsfm` in `replace()` so a range whose USFM has since
     * changed is skipped instead of overwritten.
     */
    matchedUsfm: string;
    /**
     * Every marker that lies inside this result's USFM span, and would therefore be deleted by
     * replacing it with plain text. Absent when the span contains none, which is the common case.
     *
     * Markers with a backslash are listed in order. A closing marker keeps its `*` (`nd*`), and a
     * verse or chapter marker keeps its number (`v:3`, `c:2`). A nested marker loses its `+`. A
     * self-closed milestone keeps its empty closer (`zms\*`). Each optional line break (`//`) is
     * listed after all of them, wherever it falls in the span.
     *
     * Unless the replacement USFM puts the same markers back, `replace()` refuses such a result;
     * its `@throws` lists the refusals. Consumers should show the markers and get the user's
     * agreement before passing {@link ReplaceOptions.allowMarkerDeletion}, or skip the result.
     */
    removedMarkers?: string[];
  };

  /**
   * The status of a find job.
   *
   * - `running`: The job is currently running
   * - `stopped`: The job was stopped by the user
   * - `errored`: The job encountered an error and is no longer running
   * - `exceeded`: The job was stopped because it generated too many results
   * - `completed`: The job completed successfully
   */
  export type FindJobStatus = 'running' | 'stopped' | 'errored' | 'exceeded' | 'completed';

  /**
   * Represents the status of a find job, including the results found so far and any errors that
   * occurred.
   */
  export type FindJobStatusReport = {
    /** Unique ID of the find job */
    jobId: string;
    /** Current status of the find job */
    status: FindJobStatus;
    /** Percentage of the job that is complete (0-100) */
    percentComplete: number;
    /** Total number of results found so far */
    totalResultsCount: number;
    /** The next set of results found so far, if any. */
    nextResults?: FindResult[];
    /** If the job encountered an error, this will contain the error message */
    error?: string;
    /**
     * Total time in milliseconds that the find operation has taken to run. This is the total time
     * from when the job started until now if the job is still running. If the job is no longer
     * running, then this is the total time it took to run the job until it finished.
     */
    totalExecutionTimeMs: number;
  };

  /** Provides information about running "Find" on scripture projects (intentionally empty) */
  export type FindInScriptureProjectInterfaceDataTypes = {};

  /** Provides methods for running "Find" jobs on scripture projects */
  export type IFindInScriptureProjectDataProvider =
    IProjectDataProvider<FindInScriptureProjectInterfaceDataTypes> & {
      /**
       * Begins an asynchronous find operation across the specified scripture scopes.
       *
       * Creates and starts a new find job that will search for the specified text or pattern across
       * the provided scripture scopes. The operation runs asynchronously and can be monitored,
       * stopped, or have results retrieved using the returned job ID.
       *
       * **Important:** All jobs should have {@link abandonFindJob} called after you no longer need
       * them to free resources and remove them from tracking. Not doing so will lead to memory
       * leaks as jobs are not automatically cleaned up when they finish.
       *
       * @example
       *
       * ```typescript
       * const jobId = await engine.beginFindJob({
       *   searchString: 'Blessed',
       *   scope: [{ bookId: 'MAT', chapter: 5 }],
       *   useRegex: false,
       *   caseInsensitive: true,
       * });
       * ```
       *
       * @param findOptions - Configuration for the find operation, see {@link FindOptions}
       * @returns Promise that resolves to a unique job ID that can be used to interact with the
       *   find operation (retrieve results, check status, stop, etc.)
       */
      beginFindJob(options: FindOptions): Promise<string>;
      /**
       * Attempts to gracefully stop an ongoing find operation.
       *
       * Requests the specified find job to stop processing and waits for it to finish gracefully
       * within the specified timeout period. If the job doesn't stop within the timeout, it will
       * continue running but this method will return false.
       *
       * **Important:** All jobs should have {@link abandonFindJob} called after you no longer need
       * them to free resources and remove them from tracking. Not doing so will lead to memory
       * leaks as jobs are not automatically cleaned up when they finish.
       *
       * @example
       *
       * ```typescript
       * try {
       *   const stopped = await engine.stopFindJob(jobId, 2000);
       *   if (stopped) {
       *     console.log('Job stopped successfully');
       *     // Do something with the job, like call retrieveFindJobUpdate to get results
       *     ...
       *     // Clean up the job after we have all the results we need
       *     abandonFindJob(jobId);
       *   } else {
       *     console.log("Job didn't stop in time");
       *     // Decide what to do if the job didn't stop gracefully within the timeout period
       *   }
       * }
       * ```
       *
       * @param jobId - The unique identifier of the find job to stop
       * @param timeoutMs - The maximum time in milliseconds to wait for the job to stop gracefully.
       *   Defaults to 1000ms (1 second).
       * @returns Promise that resolves to `true` if the job stopped gracefully within the timeout
       *   period, `false` if the job didn't stop in time
       * @throws Error if the job ID doesn't exist
       */
      stopFindJob(jobId: string, timeoutMs?: number): Promise<boolean>;
      /**
       * Abandons a find job, preventing any further interaction with it.
       *
       * This method prevents any further calls to retrieve results or interact with the job in any
       * way. It is useful for jobs that are no longer needed and should not be tracked. Abandoned
       * jobs will be cleaned up automatically once it is possible.
       *
       * @example
       *
       * ```typescript
       * await engine.abandonFindJob(jobId);
       * console.log('Job abandoned, no further interaction allowed');
       * ```
       *
       * @param jobId - The unique identifier of the find job to abandon
       * @throws Error if the job ID doesn't exist
       */
      abandonFindJob(jobId: string): Promise<void>;
      /**
       * Retrieves the current status and results of a find job.
       *
       * Returns comprehensive information about the job's progress. This method can be called
       * repeatedly to poll for updates and retrieve results incrementally. Once a set results have
       * been retrieved, they cannot be retrieved again for this job ID. Subsequent calls to this
       * method will return the next set of results found so far.
       *
       * @example
       *
       * ```typescript
       * // Poll for updates and up to the next 10 results
       * const update = await engine.retrieveFindJobUpdate(jobId, 10);
       * console.log(`Status: ${update.status}, Progress: ${update.percentComplete}%`);
       * console.log(`Found ${update.totalResultsCount} total results`);
       * update.nextResults.forEach((result) => {
       *   console.log(`${result.verseRef}: ${result.text}`);
       * });
       * ```
       *
       * @param jobId - The unique identifier of the find job to check
       * @param maxResultsToInclude - The maximum number of results to include in the response. Use
       *   0 to get status without results, or a reasonable number to paginate through large result
       *   sets.
       * @returns Promise that resolves to a {@link FindJobStatusReport}. It will contain at most
       *   `maxResultsToInclude` results, or fewer if there are not enough results yet.
       * @throws Error if the job ID doesn't exist
       */
      retrieveFindJobUpdate(
        jobId: string,
        maxResultsToInclude: number,
      ): Promise<FindJobStatusReport>;
    };

  // #endregion Find Types

  // #region Replace Types

  /** Provides information about replacing text in scripture projects */
  export type ReplaceWithUsfmProjectInterfaceDataTypes = {
    /**
     * Read-only. The effective structure-protection state for this project (combining the project
     * `structureProtected` admin setting, the global interface mode, the user's personal
     * preference, and admin write-permission). When `true`, `replace()` rejects any replacement
     * that would add, remove, or change a paragraph-level, verse, or chapter marker. Subscribe to
     * react to changes; this data type cannot be set.
     */
    IsStructureProtected: DataProviderDataType<undefined, boolean, never>;
  };

  /** Provides methods for replacing scripture content with USFM text */
  export type IReplaceWithUsfmProjectDataProvider =
    IProjectDataProvider<ReplaceWithUsfmProjectInterfaceDataTypes> & {
      /**
       * Replaces text at specified Scripture ranges with new USFM content.
       *
       * This method allows replacing multiple ranges of scripture text with USFM strings. Each
       * range specifies a start and end location that can be either a USJ chapter-based location or
       * a USFM verse-based location. The replacement operations are performed atomically.
       *
       * **Important Notes:**
       *
       * - All ranges must be within the same book. Cross-book replacements are not supported.
       * - Ranges must not overlap. Overlapping ranges will cause an error.
       * - If `usfmToInsert` is an array, its length must match `rangesToReplace` length exactly.
       * - If `usfmToInsert` is a single string, it will be used for all replacements.
       * - Ranges are processed in reverse index order to preserve indices during replacement.
       *
       * @example
       *
       * ```typescript
       * // Replace a single range
       * await pdp.replace(
       *   [
       *     {
       *       start: { verseRef: { book: 'MAT', chapterNum: 5, verseNum: 3 }, offset: 0 },
       *       end: { verseRef: { book: 'MAT', chapterNum: 5, verseNum: 3 }, offset: 10 },
       *     },
       *   ],
       *   'Blessed are the poor in spirit',
       * );
       *
       * // Replace multiple ranges with different content
       * await pdp.replace(
       *   [range1, range2, range3],
       *   ['replacement1', 'replacement2', 'replacement3'],
       * );
       * ```
       *
       * @param rangesToReplace - Array of non-overlapping scripture ranges to replace. Each range
       *   has a start and end location that can be {@link UsjChapterLocation} or
       *   {@link UsfmVerseLocation}. Overlapping ranges will cause an error.
       * @param usfmToInsert - The USFM content to insert at each range. Can be a single string
       *   (used for all ranges) or an array of strings (one per range).
       * @param expectedUsfm - Optional. The USFM each range is expected to currently contain, one
       *   entry per range ({@link FindResult.matchedUsfm}). A range whose current USFM differs, or
       *   whose location can no longer be found (including a chapter or book that no longer
       *   exists), is never written and is reported in the returned
       *   {@link ReplaceOutcome.changedIndexes}. When omitted, ranges are written as given and a
       *   location that can no longer be found rejects.
       * @param options - Optional. See {@link ReplaceOptions}.
       * @returns A {@link ReplaceOutcome} whose `changedIndexes` lists, ascending, the ranges that
       *   were not written.
       * @throws Error if `usfmToInsert` or `expectedUsfm` array length doesn't match
       *   `rangesToReplace` length
       * @throws Error if {@link ReplaceOptions.allowMarkerDeletion} is set without `expectedUsfm`
       * @throws Error if any range's start or end offset is negative, whether or not `expectedUsfm`
       *   is given
       * @throws Error if any range spans multiple books
       * @throws Error if any ranges overlap
       * @throws Error whose message is the `STRUCTURE_PROTECTED_ERROR` sentinel
       *   (`'platformScripture.replace.structureProtected'`) when structure protection is active
       *   and a replacement would add, remove, change, or reorder a paragraph-level, verse, or
       *   chapter marker. The Find web view substring-matches this sentinel to surface a localized
       *   message.
       * @throws Error whose message is the `ONE_ENDED_MARKER_ERROR` sentinel
       *   (`'platformScripture.replace.oneEndedMarker'`) when a replacement would delete only one
       *   end of a marker pair. Checked in every interface mode, and
       *   {@link ReplaceOptions.allowMarkerDeletion} does not lift it. Substring-matched by the Find
       *   web view in the same way.
       * @throws Error whose message is the `MARKER_DELETION_ERROR` sentinel
       *   (`'platformScripture.replace.markerDeletion'`) when a replacement would delete a marker
       *   that it does not put back, unless {@link ReplaceOptions.allowMarkerDeletion} is set.
       *   Checked in every interface mode, independently of structure protection.
       *   `allowMarkerDeletion` does not lift it for a chapter marker.
       *   {@link FindResult.removedMarkers} reports in advance which results this applies to.
       *   Substring-matched by the Find web view in the same way.
       */
      replace(
        rangesToReplace: ScriptureRangeUsjChapterOrUsfmVerseLocation[],
        usfmToInsert: string | string[],
        expectedUsfm?: string[],
        options?: ReplaceOptions,
      ): Promise<ReplaceOutcome>;
    };

  /** Options for a `replace()` call. */
  export type ReplaceOptions = {
    /**
     * Set when the user has seen the markers in each range and agreed to delete them. Requires
     * `expectedUsfm`, so that the agreement holds only for the text they saw. Does not lift the
     * structure protection, one-ended marker, or chapter marker refusals.
     */
    allowMarkerDeletion?: boolean;
  };

  /** The result of a `replace()` call. */
  export type ReplaceOutcome = {
    /**
     * Indexes into `rangesToReplace`, ascending, of ranges not written because their text changed
     * after the search, or their location is gone.
     */
    changedIndexes: number[];
  };

  // #endregion Replace Types

  // #region Text Connection Settings Types

  /** Provides user-specific text connection settings (model texts and referenced projects/resources) */
  export type UserTextConnectionSettingsProjectInterfaceDataTypes = {
    /** Gets/sets the list of model texts for this project */
    UserModelTexts: DataProviderDataType<undefined, ResourceReferenceList, ResourceReferenceList>;
    /** Gets/sets the list of referenced projects and resources for this project */
    UserReferencedProjectsAndResources: DataProviderDataType<
      undefined,
      ResourceReferenceList,
      ResourceReferenceList
    >;
    /** Gets/sets the current user's text-collection overlay for this project */
    TextCollectionOverlay: DataProviderDataType<
      undefined,
      TextCollectionOverlay,
      TextCollectionOverlay
    >;
    /** Gets/sets the current user's preferred cell order (resource ids) for this project */
    CellOrder: DataProviderDataType<undefined, CellOrder, CellOrder>;
  };

  /** Provides user-specific text connection settings (model texts and referenced projects/resources) */
  export type ITextConnectionSettingsProjectDataProvider =
    IProjectDataProvider<UserTextConnectionSettingsProjectInterfaceDataTypes> & {
      /** Gets the list of model texts for this project */
      getUserModelTexts(): Promise<ResourceReferenceList>;
      /** Sets the list of model texts for this project */
      setUserModelTexts(
        value: ResourceReferenceList,
      ): Promise<
        DataProviderUpdateInstructions<UserTextConnectionSettingsProjectInterfaceDataTypes>
      >;
      /** Resets the list of model texts to the project default */
      resetUserModelTexts(): Promise<boolean>;
      /**
       * Subscribe to run a callback function when the list of model texts changes
       *
       * @param selector Tells the provider what changes to listen for
       * @param callback Function to run with the updated model texts. If there is an error while
       *   retrieving the updated data, the function will run with a {@link PlatformError} instead of
       *   the data. You can call {@link isPlatformError} on this value to check if it is an error.
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function (run to unsubscribe from listening for updates)
       */
      subscribeUserModelTexts(
        selector: undefined,
        callback: (modelTexts: ResourceReferenceList | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
      /** Gets the list of referenced projects and resources for this project */
      getUserReferencedProjectsAndResources(): Promise<ResourceReferenceList>;
      /** Sets the list of referenced projects and resources for this project */
      setUserReferencedProjectsAndResources(
        value: ResourceReferenceList,
      ): Promise<
        DataProviderUpdateInstructions<UserTextConnectionSettingsProjectInterfaceDataTypes>
      >;
      /** Resets the list of referenced projects and resources to the project default */
      resetUserReferencedProjectsAndResources(): Promise<boolean>;
      /**
       * Subscribe to run a callback function when the list of referenced projects and resources
       * changes
       *
       * @param selector Tells the provider what changes to listen for
       * @param callback Function to run with the updated referenced projects and resources. If
       *   there is an error while retrieving the updated data, the function will run with a
       *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this
       *   value to check if it is an error.
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function (run to unsubscribe from listening for updates)
       */
      subscribeUserReferencedProjectsAndResources(
        selector: undefined,
        callback: (
          referencedProjectsAndResources: ResourceReferenceList | undefined | PlatformError,
        ) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
      /** Determines whether the current user can write to text connection project settings. */
      canUserWriteProjectTextConnectionSettings(): Promise<boolean>;
      /** Gets the current user's text-collection overlay (resourceId -> checkbox state) */
      getTextCollectionOverlay(): Promise<TextCollectionOverlay>;
      /** Sets the current user's text-collection overlay */
      setTextCollectionOverlay(
        value: TextCollectionOverlay,
      ): Promise<
        DataProviderUpdateInstructions<UserTextConnectionSettingsProjectInterfaceDataTypes>
      >;
      /** Resets (removes) the current user's text-collection overlay and its initialized marker */
      resetTextCollectionOverlay(): Promise<boolean>;
      /**
       * Subscribe to run a callback when the current user's text-collection overlay changes
       *
       * @param selector Tells the provider what changes to listen for
       * @param callback Function to run with the updated overlay, or a {@link PlatformError} on
       *   error
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function
       */
      subscribeTextCollectionOverlay(
        selector: undefined,
        callback: (value: TextCollectionOverlay | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
      /** Gets the current user's preferred cell order (list of resource ids) */
      getCellOrder(): Promise<CellOrder>;
      /** Sets the current user's preferred cell order (list of resource ids) */
      setCellOrder(
        value: CellOrder,
      ): Promise<
        DataProviderUpdateInstructions<UserTextConnectionSettingsProjectInterfaceDataTypes>
      >;
      /** Resets (removes) the current user's preferred cell order */
      resetCellOrder(): Promise<boolean>;
      /**
       * Subscribe to run a callback when the current user's preferred cell order changes
       *
       * @param selector Tells the provider what changes to listen for
       * @param callback Function to run with the updated order, or a {@link PlatformError} on error
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function
       */
      subscribeCellOrder(
        selector: undefined,
        callback: (value: CellOrder | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
      /**
       * Initializes the current user's text-collection overlay on first open of the Scripture Text
       * Grid for this project: sets each admin-flagged Bible-text resource's overlay value to the
       * project's current `isInTextCollection`. Idempotent — a per-user-per-project marker prevents
       * re-initialization on later opens (returns `false` when already initialized).
       */
      initializeTextCollectionOverlay(): Promise<boolean>;
    };

  // #endregion User Text Connection Settings Types

  // #region User Editor Settings Types

  /** Provides per-user editor preferences scoped to a project */
  export type UserEditorSettingsProjectInterfaceDataTypes = {
    /**
     * Gets/sets the user's structure protection preference for this project. `undefined` means not
     * set — the consumer applies a mode-aware default.
     */
    UserStructureProtected: DataProviderDataType<undefined, boolean | undefined, boolean>;
  };

  /** Provides per-user editor preferences scoped to a project */
  export type IUserEditorSettingsProjectDataProvider =
    IProjectDataProvider<UserEditorSettingsProjectInterfaceDataTypes> & {
      /**
       * Gets the user's structure protection preference. Returns `undefined` if the user has never
       * set a preference — the caller is responsible for applying a default.
       */
      getUserStructureProtected(): Promise<boolean | undefined>;
      /**
       * Sets the user's structure protection preference
       *
       * @param value Whether structure protection is enabled for this user on this project
       * @returns Update instructions for the data provider
       */
      setUserStructureProtected(
        value: boolean,
      ): Promise<DataProviderUpdateInstructions<UserEditorSettingsProjectInterfaceDataTypes>>;
      /**
       * Subscribe to run a callback when the user's structure protection preference changes
       *
       * @param selector Tells the provider what changes to listen for
       * @param callback Function to run with the updated value, or a {@link PlatformError} on error
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function
       */
      subscribeUserStructureProtected(
        selector: undefined,
        callback: (value: boolean | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
      /**
       * Resets the user's structure protection preference, removing it so the caller applies the
       * mode-aware default
       */
      resetUserStructureProtected(): Promise<boolean>;
    };

  // #endregion User Editor Settings Types

  // #region Scripture Edit Permissions Types

  /** Provides permission checks for editing Scripture content */
  export type ScriptureEditPermissionsProjectInterfaceDataTypes = {
    /**
     * Read-only. Whether the current user can edit Scripture content on this project (i.e., has a
     * role other than Observer or None). Refreshes automatically after every Send/Receive sync.
     * Subscribe to react to changes; this data type cannot be set.
     */
    CanUserEditScripture: DataProviderDataType<undefined, boolean, never>;
  };

  /** Provides permission checks for editing Scripture content on this project */
  export type IScriptureEditPermissionsProjectDataProvider =
    IProjectDataProvider<ScriptureEditPermissionsProjectInterfaceDataTypes> & {
      /**
       * One-shot, non-reactive check for whether the current user can edit Scripture content on
       * this project. Prefer subscribing to the `CanUserEditScripture` data type
       * (`getCanUserEditScripture`/`subscribeCanUserEditScripture`) for anything that should react
       * to a role change landing via sync; this method is for one-off checks (e.g. picking a
       * default project) that don't need a live subscription.
       *
       * @returns `true` if the user can edit Scripture content, `false` if they are Observer-only
       *   or if permissions cannot be determined.
       */
      canUserEditScripture(): Promise<boolean>;
    };

  // #endregion Scripture Edit Permissions Types

  // #region Copy Limit Types

  /** Data types for limiting how much text can be copied at once */
  export type CopyLimitProjectInterfaceDataTypes = {
    /**
     * Read-only. Maximum number of UTF-16 code units (JavaScript string length, not grapheme
     * clusters) that may be copied at once from each chapter of the selected book, indexed like the
     * chapter-text endpoints, by the project's own chapter numbers (index 0 is unused). A missing
     * entry, or an `undefined` result, means no limit; a limit of `0` means nothing may be copied.
     * An implementation may impose a per-chapter limit on some texts. Copy surfaces showing this
     * project's text should enforce it. Subscribe to react to changes; do not assume a cached value
     * stays valid.
     *
     * The selector names the book (`book`); its `versificationStr`, `chapterNum` and `verseNum` are
     * ignored, so pass `1` for both numbers.
     */
    BookCopyLimits: DataProviderDataType<
      SerializedVerseRef,
      (number | undefined)[] | undefined,
      never
    >;
  };

  /** Provides per-chapter copy limits for this project */
  export type ICopyLimitProjectDataProvider =
    IProjectDataProvider<CopyLimitProjectInterfaceDataTypes> & {
      /**
       * Gets the most UTF-16 code units that may be copied at once from each chapter of the book
       * `verseRef` names. See {@link CopyLimitProjectInterfaceDataTypes.BookCopyLimits}.
       *
       * @param verseRef Names the book. Its `versificationStr`, `chapterNum` and `verseNum` are
       *   ignored; pass `1` for both numbers.
       * @returns The limits, indexed like the chapter-text endpoints, by the project's own chapter
       *   numbers (index 0 is unused). A missing entry, or `undefined` for the whole book, means no
       *   limit; `0` means nothing may be copied from that chapter.
       */
      getBookCopyLimits(verseRef: SerializedVerseRef): Promise<(number | undefined)[] | undefined>;
      /**
       * This data cannot be changed. The C# project data provider registers `setBookCopyLimits`
       * only to satisfy the data provider contract, and every call rejects at runtime.
       */
      setBookCopyLimits(
        verseRef: SerializedVerseRef,
        limits: never,
      ): Promise<DataProviderUpdateInstructions<CopyLimitProjectInterfaceDataTypes>>;
      /**
       * Subscribe to run a callback function when the copy limits of the book `verseRef` names
       * change
       *
       * @param verseRef Names the book. Its `versificationStr`, `chapterNum` and `verseNum` are
       *   ignored; pass `1` for both numbers.
       * @param callback Function to run with the updated limits, indexed as
       *   {@link ICopyLimitProjectDataProvider.getBookCopyLimits} returns them
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function
       */
      subscribeBookCopyLimits(
        verseRef: SerializedVerseRef,
        callback: (limits: (number | undefined)[] | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
    };

  // #endregion Copy Limit Types

  // #region Find History Types

  /**
   * Data types for the find history data provider. The selector for each data type is the project
   * id the history belongs to, or `undefined` for history not associated with a project.
   */
  export type FindHistoryDataTypes = {
    /** The user's recent find search history (most recent first) */
    History: DataProviderDataType<string | undefined, string[], string[]>;
    /** The find search term most recently used, restored when the find WebView reopens */
    LastSearchTerm: DataProviderDataType<string | undefined, string, string>;
  };

  /**
   * Provides the user's find search history and last search term, backed by user data storage.
   * Subscribing through this data provider keeps every consumer's copy of the history in sync, so
   * multiple find WebViews do not clobber each other's changes.
   */
  export type IFindHistoryDataProvider = IDataProvider<FindHistoryDataTypes> & {
    /**
     * Adds one item to the top of the find search history for a project. If the item is already in
     * the history, it moves to the top instead of being duplicated. The history is capped at a
     * maximum number of items, dropping the oldest. Prefer this over `setHistory` so the data
     * provider manages ordering and deduplication consistently for all consumers.
     *
     * @param item The search term to add. Empty strings are ignored.
     * @param projectId The project whose history to add to, or `undefined` for history not
     *   associated with a project
     */
    addHistoryItem(item: string, projectId?: string): Promise<void>;
  };

  // #endregion Find History Types

  // #region Marker Types

  /** Provides information about markers */
  export type MarkerNamesProjectInterfaceDataTypes = {
    /** Gets an array of string that contain information about markers */
    MarkerNames: DataProviderDataType<number, string[], string[]>;
  };

  /** Provides a string array that contains information about the markers used in this project */
  export type IMarkerNamesProjectDataProvider =
    IProjectDataProvider<MarkerNamesProjectInterfaceDataTypes> & {
      /**
       * Gets marker info for the default stylesheet
       *
       * @todo Add support for getting marker info from custom stylesheets
       */
      getMarkerNames(bookNum: number): Promise<string[] | undefined>;
      /** Setting is not supported for now */
      setMarkerNames(
        markerNames: string[],
      ): Promise<DataProviderUpdateInstructions<MarkerNamesProjectInterfaceDataTypes>>;
      /**
       * Subscribe to run a callback function when marker info changed
       *
       * @param bookNum Tells the provider what changes to listen for
       * @param callback Function to run with the updated marker info for this selector. If there is
       *   an error while retrieving the updated data, the function will run with a
       *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this
       *   value to check if it is an error.
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function (run to unsubscribe from listening for updates)
       */
      subscribeMarkerNames(
        bookNum: number,
        callback: (markerNames: string[] | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
    };

  // #endregion Marker Types

  // #region StyleInfo Types

  /**
   * A single marker's stylesheet entry (merged usfm.sty + custom.sty). Units:
   * fontSize/spaceBefore/spaceAfter in points; firstLineIndent/leftMargin/ rightMargin in inches;
   * color "#RRGGBB" (omitted when black). Matches the scripture-editors platform-editor
   * `MarkerStyleInfo` shape structurally.
   */
  export type MarkerStyleInfo = {
    marker: string;
    styleType: 'paragraph' | 'character' | 'note' | 'milestone';
    endMarker?: string;
    occursUnder?: string[];
    rank?: number;
    textType?: string;
    textProperties?: string[];
    notRepeatable?: boolean;
    description?: string;
    fontName?: string;
    fontSize?: number;
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    smallCaps?: boolean;
    subscript?: boolean;
    superscript?: boolean;
    color?: string;
    /**
     * Mirrors the editor package's `MarkerStyleInfo` union. Note that `'left'` never arrives from
     * this provider: the C# side omits the property for the default/left case rather than emitting
     * it, so a consumer branching on `'left'` writes a dead branch.
     */
    justification?: 'left' | 'center' | 'right' | 'both';
    firstLineIndent?: number;
    leftMargin?: number;
    rightMargin?: number;
    spaceBefore?: number;
    spaceAfter?: number;
    lineSpacing?: number;
  };

  /** A project's merged stylesheet plus its default font settings. */
  export type StyleInfo = {
    defaultFont?: string;
    defaultFontSize?: number;
    markers: { [marker: string]: MarkerStyleInfo };
  };

  /** Provides the project's merged stylesheet as StyleInfo */
  export type StyleInfoProjectInterfaceDataTypes = {
    /** The merged stylesheet for the given book number */
    StyleInfo: DataProviderDataType<number, StyleInfo | undefined, never>;
  };

  /** Provides the project's merged stylesheet (usfm.sty + custom.sty) */
  export type IStyleInfoProjectDataProvider =
    IProjectDataProvider<StyleInfoProjectInterfaceDataTypes> & {
      /** Gets the merged stylesheet (usfm.sty + custom.sty) for the book's stylesheet */
      getStyleInfo(bookNum: number): Promise<StyleInfo | undefined>;
      /**
       * This data cannot be changed this way. The backend does not implement `setStyleInfo` at all
       * (the C# project data provider registers only `getStyleInfo`), so every call rejects at
       * runtime.
       *
       * Note: the merged stylesheet is derived from the project's `usfm.sty` + `custom.sty`, so
       * change those files rather than writing through this setter.
       */
      setStyleInfo(
        styleInfo: StyleInfo,
      ): Promise<DataProviderUpdateInstructions<StyleInfoProjectInterfaceDataTypes>>;
      /**
       * Subscribe to run a callback function when the style info changes
       *
       * @param bookNum Tells the provider what changes to listen for
       * @param callback Function to run with the updated style info for this selector
       * @param options Various options to adjust how the subscriber emits updates
       * @returns Unsubscriber function
       */
      subscribeStyleInfo(
        bookNum: number,
        callback: (styleInfo: StyleInfo | undefined | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
    };

  // #endregion StyleInfo Types

  // #region Versification Types

  /**
   * Selector for {@link VersificationProjectInterfaceDataTypes.FinalVerseNumber}.
   *
   * @experimental
   */
  export type FinalVerseNumberSelector = {
    /** 1-based book number. */
    bookNum: number;
    /** 1-based chapter number within {@link bookNum}. */
    chapterNum: number;
  };

  /**
   * Data types the versification projectInterface exposes via its base {@link IProjectDataProvider}.
   * All three are read-only — the underlying value is owned by the project's
   * `'platformScripture.versification'` setting; `set*` is not supported and will throw if called.
   * Consumers that need to react to versification changes can use the `subscribe*` methods, which
   * emit when the underlying versification setting changes.
   *
   * @experimental
   */
  export type VersificationProjectInterfaceDataTypes = {
    /** Final verse number in a given book + chapter, per the project's versification. */
    FinalVerseNumber: DataProviderDataType<FinalVerseNumberSelector, number, never>;
    /** Final chapter number in a given book, per the project's versification. */
    FinalChapter: DataProviderDataType<number, number, never>;
    /**
     * Final verse number for every chapter in a book, returned as a 1-based-indexable array. Index
     * 0 is a filler `0`; index `n` is the last verse of chapter `n`.
     */
    FinalVerseNumbersInBook: DataProviderDataType<number, number[], never>;
  };

  /**
   * Project-scoped read-only versification lookups — final chapter per book, final verse per
   * chapter. Consumers (e.g. reference pickers, range validators) use these to constrain selection
   * to valid references for the project.
   *
   * Each call reads the project's _current_ versification fresh, so results reflect any in-session
   * changes to the `'platformScripture.versification'` project setting. Consumers that cache
   * results across calls should subscribe (via the `subscribe*` methods below, which emit when the
   * underlying versification setting changes) and invalidate accordingly.
   *
   * All three data types are read-only — `set*` is unsupported and will throw if called. The
   * authoritative writer is the project setting, not this projectInterface.
   *
   * Acquire via `papi.projectDataProviders.get('platformScripture.Versification', projectId)`
   * (backend) or the `useProjectDataProvider('platformScripture.Versification', projectId)` React
   * hook (frontend).
   *
   * @experimental
   */
  export type IVersificationProjectDataProvider =
    IProjectDataProvider<VersificationProjectInterfaceDataTypes> & {
      /**
       * Returns the final verse number in the specified book and chapter using the project's
       * versification.
       *
       * @experimental
       */
      getFinalVerseNumber(bookNum: number, chapterNum: number): Promise<number>;
      /**
       * Read-only — throws if called. The authoritative writer for versification data is the
       * `'platformScripture.versification'` project setting; set it through the standard
       * setting-write API on the same PDP instead.
       *
       * @experimental
       */
      setFinalVerseNumber(
        newValue: never,
      ): Promise<DataProviderUpdateInstructions<VersificationProjectInterfaceDataTypes>>;
      /**
       * Subscribe to changes in the final verse number for a given book + chapter. The callback
       * fires when the project's versification setting changes.
       *
       * @experimental
       */
      subscribeFinalVerseNumber(
        selector: FinalVerseNumberSelector,
        callback: (finalVerseNumber: number | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;

      /**
       * Returns the final chapter number in the specified book using the project's versification.
       *
       * @experimental
       */
      getFinalChapter(bookNum: number): Promise<number>;
      /**
       * Read-only — throws if called. See {@link setFinalVerseNumber} for the canonical writer.
       *
       * @experimental
       */
      setFinalChapter(
        newValue: never,
      ): Promise<DataProviderUpdateInstructions<VersificationProjectInterfaceDataTypes>>;
      /**
       * Subscribe to changes in the final chapter number for a given book. The callback fires when
       * the project's versification setting changes.
       *
       * @experimental
       */
      subscribeFinalChapter(
        bookNum: number,
        callback: (finalChapter: number | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;

      /**
       * Returns an array of final verse numbers for every chapter in a book, indexed 1-based for
       * ergonomic `result[chapterNum]` access (no off-by-one). Index 0 is a filler `0` — it is not
       * a valid chapter. The returned array has length `lastChapter + 1`.
       *
       * Useful for pre-fetching all verse counts for a book in a single round trip — preferable to
       * `getFinalVerseNumber` in a loop when the caller needs many chapters of the same book.
       *
       * @example
       *
       * ```typescript
       * const finalVerses = await pdp.getFinalVerseNumbersInBook(1); // Genesis
       * finalVerses[1]; // → 31 (last verse of Genesis 1)
       * finalVerses[50]; // → 26 (last verse of Genesis 50)
       * finalVerses[0]; // → 0 (filler; chapter 0 does not exist)
       * ```
       *
       * @experimental
       */
      getFinalVerseNumbersInBook(bookNum: number): Promise<number[]>;
      /**
       * Read-only — throws if called. See {@link setFinalVerseNumber} for the canonical writer.
       *
       * @experimental
       */
      setFinalVerseNumbersInBook(
        newValue: never,
      ): Promise<DataProviderUpdateInstructions<VersificationProjectInterfaceDataTypes>>;
      /**
       * Subscribe to changes in the per-chapter final verse numbers for a book. The callback fires
       * when the project's versification setting changes.
       *
       * @experimental
       */
      subscribeFinalVerseNumbersInBook(
        bookNum: number,
        callback: (finalVerseNumbers: number[] | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
    };

  // #endregion Versification Types

  // #region Pt9 Interlinear Types

  /**
   * One lexeme reference inside a PT9 interlinear cluster: the lexicon lexeme it selects and, when
   * the user chose a specific sense, the id of that sense.
   *
   * @experimental
   */
  export type Pt9InterlinearLexemeRef = {
    /**
     * Lexeme id, e.g. `Word:greetings` or `Stem:run` (`Type:Form` with an optional homograph).
     * Absent only when the cluster element is corrupt (no id attribute); consumers should count and
     * drop such references.
     */
    lexemeId?: string;
    /**
     * Id of the selected sense within the lexeme's lexicon entry, when one was chosen. Sense ids
     * are 8 characters of Base64, so `/` and `+` are legal. Stored in PT9's XML as `GlossId` for
     * historical reasons; it references a sense, not a gloss.
     */
    senseId?: string;
  };

  /**
   * One glossed cluster in a verse. `index` and `length` locate the cluster in the verse text as
   * PT9 recorded it; they index PT9's own string, not any text this provider returns.
   *
   * @experimental
   */
  export type Pt9InterlinearCluster = {
    index: number;
    length: number;
    /** True when the user excluded this occurrence from the interlinear. */
    excluded: boolean;
    /** The cluster's lexemes in order; more than one means a morphological word parse. */
    lexemes: Pt9InterlinearLexemeRef[];
  };

  /**
   * One punctuation adjustment PT9 recorded for a verse's back translation output.
   *
   * @experimental
   */
  export type Pt9InterlinearPunctuation = {
    index: number;
    length: number;
    beforeText?: string;
    afterText?: string;
  };

  /**
   * One verse's interlinear data. Only verses whose key parses as a verse reference are served:
   * PT9's own read drops the rest (e.g. Send/Receive conflict-marker keys), and so does this.
   *
   * @experimental
   */
  export type Pt9InterlinearVerse = {
    /** Verse reference as PT9 stored it, e.g. `JAS 1:2`. */
    reference: string;
    /** PT9's hash of the verse text at approval time; absent when the verse was never approved. */
    approvedHash?: string;
    clusters: Pt9InterlinearCluster[];
    punctuations: Pt9InterlinearPunctuation[];
  };

  /**
   * One book's interlinear data for one gloss language. `glossLanguage` and `bookId` come from the
   * file's own attributes, not from its file name.
   *
   * @experimental
   */
  export type Pt9InterlinearBook = {
    glossLanguage?: string;
    bookId?: string;
    verses: Pt9InterlinearVerse[];
    /** Project-relative path this book was parsed from - its key in the manifest. */
    filePath: string;
    /**
     * True when `filePath` is the path PT9's own reader loads this language and book from. A false
     * value marks Send/Receive merge residue or a hand-placed copy, so the same language and book
     * can appear more than once; the canonical entry is the one PT9 itself would read.
     */
    isCanonicalPath: boolean;
  };

  /**
   * One gloss of a lexicon sense in one target language.
   *
   * @experimental
   */
  export type Pt9LexiconGloss = {
    language?: string;
    text: string;
  };

  /**
   * One sense of a lexicon entry, carrying the id that interlinear clusters reference.
   *
   * @experimental
   */
  export type Pt9LexiconSense = {
    id?: string;
    glosses: Pt9LexiconGloss[];
  };

  /**
   * One lexicon entry: the lexeme's morphological type (one of `Phrase`, `Word`, `Lemma`, `Stem`,
   * `Prefix`, `Suffix`, or `Infix`; an unknown name fails the file as corrupt), its form, its
   * homograph number, and its senses.
   *
   * @experimental
   */
  export type Pt9LexiconEntry = {
    /**
     * PT9's composed lexeme id - `Type:Form`, with `:Homograph` appended only when it is not 1 -
     * the exact string that cluster `lexemeId`s and word-parse analyses reference, so joins need
     * not re-derive the grammar.
     */
    id: string;
    type: string;
    form: string;
    homograph: number;
    senses: Pt9LexiconSense[];
  };

  /**
   * The known morphological breakdowns of one surface word. Each analysis is an ordered list of
   * lexeme ids.
   *
   * @experimental
   */
  export type Pt9WordParse = {
    word: string;
    analyses: string[][];
  };

  /**
   * The project's PT9 lexicon: gloss entries by lexeme plus the legacy word analyses that older
   * Paratext versions stored inside Lexicon.xml. Served as PT9 reads it: forms corrected to the
   * project's normalization, `language` the project's language id, empty legacy analyses dropped.
   *
   * @experimental
   */
  export type Pt9Lexicon = {
    language?: string;
    entries: Pt9LexiconEntry[];
    legacyAnalyses: Pt9WordParse[];
  };

  /**
   * One configured interlinearization. Setups come from the project's setups file when present,
   * merged with the setups Paratext 9 reconstructs from legacy project settings; the merge is
   * computed on read and never writes to the project, and it runs only when PT9 itself would run it
   * for the local user (a non-observer not yet stamped as converted), so a setup deleted after its
   * one-time conversion is not resurrected. Settings-derived setups resolve model names against the
   * locally installed projects, as PT9 itself does, so a setup whose model text is not installed is
   * absent.
   *
   * A string field the project left empty is absent here, so an optional string field is either
   * present and non-empty or absent.
   *
   * @experimental
   */
  export type Pt9InterlinearSetup = {
    /** Interlinearization type name as PT9 stores it, e.g. `Glossing`, `BackTranslation`. */
    type: string;
    languageId?: string;
    /** Display name the user gave the language, for setups created without a model text. */
    languageName?: string;
    /** Font used for the gloss language, for setups created without a model text. */
    fontName?: string;
    /** Font size for the gloss language; 0 when the setup never set one. */
    fontSize: number;
    /** Text direction for the gloss language. */
    rightToLeft: boolean;
    /** Name of the model text this interlinearization reads from; absent when it has none. */
    modelScrTextName?: string;
    /**
     * Hex id of the model text; served whenever PT9 stored one, including for model-less setups,
     * which mint an id as their settings key.
     */
    modelScrTextId?: string;
    /** True when the model text is a resource project. */
    modelIsResource: boolean;
    /** True when the project being interlinearized and its model text are related languages. */
    relatedLanguages: boolean;
    /** True when approved verses export to the export project as they are approved. */
    exportOnApprove: boolean;
    /** Name of the project approved verses export to; absent when the setup exports nowhere. */
    exportScrTextName?: string;
    /** Hex id of the project approved verses export to. */
    exportScrTextId?: string;
  };

  /**
   * A Paratext project's complete PT9 interlinear data, parsed from the project's files.
   * `hasAssociatedLexicalProject` is true when the project's lexicon lives in an associated
   * external lexical project (e.g. FieldWorks) rather than in Lexicon.xml, so an absent `lexicon`
   * does not mean the project has no gloss data; such a project's lexical data is resolved through
   * the platform's Lexicon extension rather than through this interface.
   *
   * Files are read with Paratext 9's own semantics, never more strictly: a duplicate verse
   * reference, lexicon key, or wordform keeps the last occurrence; a cluster missing its Range
   * element gets range (0, 0); and a malformed boolean or unknown enum name fails the whole file
   * the same way it would fail in Paratext 9. The consequence deliberately differs, though: PT9's
   * per-file loads quietly serve an empty file in a corrupt one's place, costing one book silently,
   * while here one bad file fails the whole request, so corruption is visible and no partial
   * payload ever poses as complete data.
   *
   * A malformed setup id in `InterlinearSetup.xml` is fatal to the whole PT9 interlinear read
   * rather than degrading to a partial result, while legacy settings keep the more forgiving "serve
   * as absent" behavior.
   *
   * @experimental
   */
  export type Pt9InterlinearProjectData = {
    setups: Pt9InterlinearSetup[];
    books: Pt9InterlinearBook[];
    lexicon?: Pt9Lexicon;
    wordAnalyses: Pt9WordParse[];
    hasAssociatedLexicalProject: boolean;
  };

  /**
   * What the interlinear probe reports about one file: how to tell whether it changed, how big it
   * is, and which book it holds.
   *
   * @experimental
   */
  export type Pt9InterlinearFileInfo = {
    /** Lowercase SHA-256 hex of the file's current bytes: a change-detection token, never content. */
    hash: string;
    /**
     * The file's size on disk. This is what a read is measured against, so summing these against
     * `maxReadBytes` is how a caller groups its reads and finds a file no selection can retrieve.
     */
    sizeBytes: number;
    /**
     * The gloss language the file's root element declares. Absent for the lexicon and the stored
     * word analyses, and for a file whose root element could not be read.
     */
    glossLanguage?: string;
    /**
     * The book the file's root element declares, absent under the same conditions as
     * `glossLanguage`. Not unique on its own: one book can appear once per gloss language, so a
     * report that names files should pair this with `glossLanguage`, or fall back to the path.
     */
    bookId?: string;
  };

  /**
   * What the interlinear probe reports: the project's files and the ceiling a read of them is
   * measured against. The keys of `files` are what a data read's selector names; path separators
   * are forward slashes, and a backslash inside a key is part of a file name. `files` is empty when
   * the project has no interlinear data.
   *
   * Only file content is change-detected. The {@link Pt9InterlinearProjectData} payload's `setups`
   * and `hasAssociatedLexicalProject` derive partly from project settings, so they can change
   * without any hash changing.
   *
   * @experimental
   */
  export type Pt9InterlinearProjectManifest = {
    /**
     * The most on-disk bytes of selected files one `getPt9InterlinearData` response may take on;
     * the setups file is served in addition and is not counted.
     */
    maxReadBytes: number;
    /** Every interlinear file the project has, keyed by project-relative path. */
    files: { [filePath: string]: Pt9InterlinearFileInfo };
  };

  /**
   * Selects which interlinear files one `getPt9InterlinearData` read takes on. `paths` holds
   * manifest keys. Omitting the selector, or its `paths`, reads every file the project has; an
   * empty `paths` is rejected rather than serving an empty payload.
   *
   * A path the project does not have fails the whole read rather than being skipped, so a caller
   * reading file by file never mistakes a missing file for a book that holds no data.
   *
   * Build `paths` from a freshly polled manifest each time rather than replaying a stored list: a
   * key names where a file currently lives, not the book itself, so a list kept between sessions
   * can stop naming the project's files.
   *
   * @experimental
   */
  export type Pt9InterlinearDataSelector = { paths?: string[] } | undefined;

  /**
   * Data types the PT9 interlinear projectInterface exposes via its base
   * {@link IProjectDataProvider}. Both are read-only - the Paratext project's interlinear files on
   * disk are the authoritative source; `set*` is not supported and throws if called. The interface
   * does not track interlinear file changes, though project-wide update events reach these data
   * types like any others; poll `getPt9InterlinearManifest` to detect changes.
   *
   * @experimental
   */
  export type Pt9InterlinearProjectInterfaceDataTypes = {
    /**
     * Per-file hash, size and book identity, plus the `maxReadBytes` ceiling a read is measured
     * against - all without transferring content.
     */
    Pt9InterlinearManifest: DataProviderDataType<undefined, Pt9InterlinearProjectManifest, never>;
    /**
     * The parsed interlinear data, for the whole project or for the files a
     * {@link Pt9InterlinearDataSelector} names.
     */
    Pt9InterlinearData: DataProviderDataType<
      Pt9InterlinearDataSelector,
      Pt9InterlinearProjectData,
      never
    >;
  };

  /**
   * Read-only access to a Paratext project's persisted PT9 interlinear data, parsed from the
   * project's interlinear files, for importing legacy interlinear data into an interlinearizer.
   * Advertised on every unpublished local project - published (resource) projects are distributed
   * archives that do not carry interlinear authoring data - so a consumer reads "interface
   * unsupported" as "no PT9 interlinear import available for this project". Advertisement does not
   * follow `platform.isEditable`: an unpublished project whose Editable setting is off still
   * advertises this interface.
   *
   * Both data types are read-only: `set*` is unsupported and throws if called; the authoritative
   * source is the files on disk, not this projectInterface. The interface never tracks interlinear
   * file changes - editing those files fires no update. Subscribers still receive project-wide
   * update events, which today only book management operations emit - nothing emits one on
   * Send/Receive, the operation that actually changes interlinear files - and which say nothing
   * about whether interlinear data changed. Poll `getPt9InterlinearManifest` and compare hashes to
   * detect changes.
   *
   * Paratext saves interlinear files by two renames, so a concurrent save can make any read
   * transiently fail while a file is mid-replacement; retrying the call is safe.
   *
   * Reads are not coordinated with Send/Receive: a sync that lands mid-read can produce a manifest
   * or payload mixing pre- and post-sync files, each individually valid. A consumer that persists
   * converted data together with its manifest and re-polls the manifest afterward will observe the
   * mismatch and can re-read.
   *
   * Acquire via `papi.projectDataProviders.get('platformScripture.Pt9Interlinear', projectId)`
   * (backend) or the `useProjectDataProvider('platformScripture.Pt9Interlinear', projectId)` React
   * hook (frontend).
   *
   * @example Probe cheaply and fetch the payload only when something changed:
   *
   * ```typescript
   * const pdp = await papi.projectDataProviders.get(
   *   'platformScripture.Pt9Interlinear',
   *   projectId,
   * );
   * const manifest = await pdp.getPt9InterlinearManifest();
   * if (!hashesMatch(manifest.files, storedHashes)) {
   *   // Groups whose summed `sizeBytes` each stay within the ceiling the manifest carries.
   *   for (const paths of groupWithinCeiling(manifest.files, manifest.maxReadBytes)) {
   *     const data = await pdp.getPt9InterlinearData({ paths });
   *     // Convert and persist together with `manifest.files` for the next comparison.
   *   }
   * }
   * ```
   *
   * @experimental
   */
  export type IPt9InterlinearProjectDataProvider =
    IProjectDataProvider<Pt9InterlinearProjectInterfaceDataTypes> & {
      /**
       * The probe: describes every interlinear file the project has without transferring their
       * content. Call it first - its keys are what {@link getPt9InterlinearData}'s selector names,
       * and its sizes are what that read is measured against, so a caller can group its reads and
       * name what it must leave out before transferring anything:
       *
       * ```ts
       * const { maxReadBytes, files } = await pdp.getPt9InterlinearManifest();
       * const gettable = Object.keys(files).filter((p) => files[p].sizeBytes <= maxReadBytes);
       * const skipped = Object.entries(files)
       *   .filter(([, info]) => info.sizeBytes > maxReadBytes)
       *   // One book can appear once per gloss language, so name the language too.
       *   .map(([path, info]) =>
       *     info.bookId ? `${info.bookId} (${info.glossLanguage})` : path,
       *   );
       * ```
       *
       * It hashes every file, so it is cheap relative to transferring and parsing content, not
       * free, and its cost grows with the corpus rather than with any cap - a very large corpus on
       * a slow share can exhaust the request timeout. It is never refused for size, so it works for
       * a project no single read could return.
       *
       * Throws if the project directory or a file found by the scan cannot be read, so an
       * unreadable project never poses as one with no data. A file whose root element cannot be
       * read still appears, without `glossLanguage` or `bookId`.
       *
       * @returns `{ maxReadBytes, files }`. `maxReadBytes` is the ceiling
       *   {@link getPt9InterlinearData} measures a read against; `files` describes every interlinear
       *   file the project has, keyed by project-relative path, and is empty when the project has
       *   none.
       * @experimental
       */
      getPt9InterlinearManifest(): Promise<Pt9InterlinearProjectManifest>;
      /**
       * Read-only - throws if called. The authoritative source is the Paratext project's
       * interlinear files on disk.
       *
       * @param newValue Typed `never`: no value is accepted.
       * @returns Never resolves; the returned promise always rejects.
       * @experimental
       */
      setPt9InterlinearManifest(
        newValue: never,
      ): Promise<DataProviderUpdateInstructions<Pt9InterlinearProjectInterfaceDataTypes>>;
      /**
       * Subscribe to the manifest. Emits the current value on subscription (per
       * `retrieveDataImmediately`, default true) and again on any project-wide update event (today
       * emitted only by book management operations - Send/Receive, the operation that actually
       * changes interlinear files, emits none); the interface does not track interlinear file
       * changes themselves, so an update says nothing about whether interlinear data changed. The
       * manifest is small, so the default `deeply-equal` subscriber mode is cheap and suppresses
       * the no-change callbacks those events would otherwise produce, though each update still
       * costs a read and hash of every interlinear file.
       *
       * @param selector Always `undefined`: the manifest is argument-less, whole-project data.
       * @param callback Receives the manifest, or a {@link PlatformError} when retrieving it after
       *   an update fails.
       * @param options Subscription behavior; the defaults fit this data type.
       * @returns Unsubscriber that ends the subscription.
       * @experimental
       */
      subscribePt9InterlinearManifest(
        selector: undefined,
        callback: (manifest: Pt9InterlinearProjectManifest | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;

      /**
       * Returns the project's PT9 interlinear data parsed from its interlinear files, for the whole
       * project or for the files `selector` names.
       *
       * A read is refused when the total on-disk size of the files it selects exceeds the
       * `maxReadBytes` that {@link getPt9InterlinearManifest} reports - strictly greater, so a
       * selection summing to exactly that is served. The quantity compared is the source files'
       * size on disk, the same number that probe reports as `sizeBytes`, not the serialized
       * response size, which cannot be known at this layer. The setups file is served whatever the
       * selection and is not counted.
       *
       * Calling this with no selector reads every file at once, which fails for a project whose
       * files exceed the ceiling in total - a real project can, while no single file comes close. A
       * caller that cannot assume a small project reads {@link getPt9InterlinearManifest} first and
       * groups its reads by summed `sizeBytes`; the groups reassemble to exactly what one
       * unselected read would have returned, except `setups` and `hasAssociatedLexicalProject`,
       * which repeat on every response - take them from any one.
       *
       * Throws if the project directory or a file cannot be read or parsed, so an unreadable
       * project never poses as one with no data and a caller never receives a partial payload. A
       * read over the ceiling throws with the message prefix `PT9 interlinear data is too large`; a
       * selector naming an unknown path throws with the prefix `Unknown PT9 interlinear paths`, and
       * one naming no paths at all throws with a message naming `Pt9InterlinearDataSelector.Paths`.
       * The rejection is a `PlatformError` whose `code` is `RESOURCE_EXHAUSTED` for the ceiling and
       * `INVALID_ARGUMENT` for a selector it cannot read; the message prefixes identify the same
       * failures for a consumer that sees only the message.
       *
       * @param selector Which interlinear files to read; omit to read all of them. See
       *   {@link Pt9InterlinearDataSelector}.
       * @returns Setups, per-book cluster data, the lexicon, and stored word analyses for the
       *   selected files; empty lists when the project has no interlinear data. `setups` and
       *   `hasAssociatedLexicalProject` come from project settings, so every response carries them
       *   whatever the selection. A selection omitting `Lexicon.xml` returns `lexicon: null` and
       *   one omitting `WordAnalyses.xml` returns `wordAnalyses: []` - the same values a project
       *   holding neither file gives - so a caller merging file-by-file reads must track which
       *   paths it asked for rather than replacing its prior state wholesale.
       * @experimental
       */
      getPt9InterlinearData(
        selector?: Pt9InterlinearDataSelector,
      ): Promise<Pt9InterlinearProjectData>;
      /**
       * Read-only - throws if called. See {@link setPt9InterlinearManifest}.
       *
       * @param newValue Typed `never`: no value is accepted.
       * @returns Never resolves; the returned promise always rejects.
       * @experimental
       */
      setPt9InterlinearData(
        newValue: never,
      ): Promise<DataProviderUpdateInstructions<Pt9InterlinearProjectInterfaceDataTypes>>;
      /**
       * Subscribe to the parsed data. Emits the current value on subscription (per
       * `retrieveDataImmediately`, default true) and again on any project-wide update event (today
       * emitted only by book management operations - Send/Receive, the operation that actually
       * changes interlinear files, emits none); the interface does not track interlinear file
       * changes themselves, so an update says nothing about whether interlinear data changed. Every
       * update re-fetches the whole payload whatever the subscriber options, and one previous
       * payload stays retained per subscriber for the subscription's lifetime; `whichUpdates: '*'`
       * skips only the deep comparison and then delivers no-change callbacks. Prefer subscribing to
       * the manifest and fetching the data only when its hashes actually changed.
       *
       * @param selector Pass `undefined` to subscribe to the whole project, which is what a
       *   subscription is for. A selector is accepted and forwarded to each re-fetch, so a project
       *   too large to carry in one response must pass one; prefer reading it with
       *   {@link getPt9InterlinearData} a selection at a time instead of subscribing.
       * @param callback Receives the payload, or a {@link PlatformError} when retrieving it after an
       *   update fails.
       * @param options Subscription behavior; the retention and re-fetch costs above apply in every
       *   mode.
       * @returns Unsubscriber that ends the subscription.
       * @experimental
       */
      subscribePt9InterlinearData(
        selector: Pt9InterlinearDataSelector,
        callback: (data: Pt9InterlinearProjectData | PlatformError) => void,
        options?: DataProviderSubscriberOptions,
      ): Promise<UnsubscriberAsync>;
    };

  // #endregion Pt9 Interlinear Types

  // #region Check Types

  /** Details about a check provided by the check itself */
  export type CheckDetails = {
    /** Name or {@link LocalizeKey} of the name of the check to display in UI */
    checkName: string | LocalizeKey;
    /** Description or {@link LocalizeKey} of the description of the check to display in UI */
    checkDescription: string | LocalizeKey;
  };

  /** Details about a check that include an ID assigned to the check */
  export type CheckDetailsWithCheckId = CheckDetails & {
    /** Unique ID of the check within the set of all possible checks */
    checkId: string;
  };

  /** Defines the functions that all checks registered within the extension host must implement. */
  export type Check = Dispose & {
    /**
     * Prepare a check to generate results
     *
     * @param projectId ID of the project that the check will target
     * @returns Warnings generated by the check while initializing
     */
    initialize: (projectId: string) => Promise<(LocalizeKey | string)[]>;
    /** Returns detailed information about this check */
    getCheckDetails: () => CheckDetails;
    /**
     * Run a check on project data and return any results generated.
     *
     * @param range Section of the project text to evaluate using the check
     * @returns All results, if any, that the check found within the indicated range of the project
     */
    getCheckResults: (range: ScriptureRange) => Promise<CheckRunResult[]>;
  };

  /** Function that creates and returns a new instance of a check */
  export type CheckCreatorFunction = () => Promise<Check>;

  /**
   * Represents a selection of scripture text
   *
   * @example To represent a single verse, Matthew 1:1
   *
   * ```json
   * {
   *   "start": { "bookId": "MAT", "chapterNum": 1, "verseNum": 1 }
   * }
   * ```
   *
   * @example To represent Matthew 1:1-5
   *
   * ```json
   * {
   *   "start": { "bookId": "MAT", "chapterNum": 1, "verseNum": 1 },
   *   "end": { "bookId": "MAT", "chapterNum": 1, "verseNum": 5 }
   * }
   * ```
   *
   * @example To represent all of Matthew chapter 3
   *
   * ```json
   * {
   *   "start": { "bookId": "MAT", "chapterNum": 3, "verseNum": 0 },
   *   "end": { "bookId": "MAT", "chapterNum": 3, "verseNum": 999 }
   * }
   * ```
   *
   * @example To represent all of Matthew
   *
   * ```json
   * {
   *   "start": { "bookId": "MAT", "chapterNum": 1, "verseNum": 0 },
   *   "end": { "bookId": "MAT", "chapterNum": 999, "verseNum": 999 }
   * }
   * ```
   */
  export type ScriptureRange = {
    /**
     * Location within a project that is the start of the range.
     *
     * You can use verse 0 to indicate that you want to include all parts of the chapter, including
     * any content that might exist after the chapter marker and prior to the first verse. If you
     * indicate chapter 1 verse 0, that includes all front matter for the book (i.e., all content
     * that occurs prior to the first chapter marker).
     */
    start: SerializedVerseRef;
    /**
     * Location within a project that is the end of the range. If not provided, then only the verse
     * indicated by `start` is included.
     *
     * If the end of a chapter is desired and you don't know how many verses are in the chapter, you
     * can use 999 as the verse number. This is the maximum value that fits in BBBCCCVVV format.
     *
     * If the end of a book is desired and you don't know how many chapters are in the book, you can
     * use 999 as the chapter number. This is the maximum value that fits in BBBCCCVVV format.
     */
    end?: SerializedVerseRef;
  };

  /**
   * Represents a selection of scripture text to feed into a check
   *
   * See {@link ScriptureRange} for details on how to represent ranges.
   */
  export type CheckInputRange = ScriptureRange & {
    /** ID of the project to evaluate using checks */
    projectId: string;
  };

  /**
   * Represents a location within a project document. The `JSONPath` location type is preferred
   * since the data visualization code works with USJ. If the `VerseRef` location type is provided,
   * then the platform will convert it into a `JSONPath` location type which takes extra
   * processing.
   *
   * Practically speaking, this means if a check consumes USJ scripture data, then it should produce
   * `JSONPath`-style locations since it already has the data in USJ form. If a check is processing
   * USFM or USX data (or some other data type), then it probably doesn't have access to the USJ and
   * can just return a `VerseRef`-style location.
   *
   * Note: the `JSONPath` location type is expected to be a JSONPath relative to the chapter
   * specified by {@link CheckRunResult.verseRef}. For example, if the verseRef is "MAT 5:3", then
   * the JSONPath should be relative to the USJ document that starts at Matthew chapter 5.
   *
   * @deprecated 13 November 2025. Cannot tell where in Scripture a location is by just JSONPath and
   *   offset; must also have book and possibly chapter. Changing this to require specifying book
   *   and chapter.
   */
  export type CheckLocation =
    | (UsjMarkerLocation & { offset?: undefined })
    | UsjTextContentLocation
    | UsfmVerseRefVerseLocation;

  /** One distinct result reported by a check */
  export type CheckRunResult = {
    /** ID of the check that produced this result */
    checkId?: string;
    /** Identifies a distinct class of check results that a check produced */
    checkResultType: string;
    /** Distinct ID for this check result if it might occur more than once in a single verse */
    checkResultUniqueId?: string;
    /** ID of the project evaluated by the check */
    projectId: string;
    /** Project text that was selected in the check result */
    verseText: string;
    /**
     * The specific item (i.e. marker, word, punctuation character et cetera) that the result
     * applies to. Is also used present in `messageFormatString` to form a localizable message.
     */
    itemText: string;
    /**
     * Format string or {@link LocalizeKey} of the format string to display regarding the range of
     * text referenced in this result. A format string should be of the form "... {arg1} ... {arg2}
     * ...", where `arg1` and `arg2` are provided in the `formatStringArguments` parameter.
     *
     * @example Not a known name "{name}"
     *
     * @example %manageBooks_param_bookNotInProject%
     */
    messageFormatString: LocalizeKey | string;
    /**
     * Arguments to use with the format string to determine the final string to display in the UI.
     * All properties of the provided object should be represented by text of the form
     * `{propertyName}` within the `messageFormatString` parameter
     *
     * @example {name: Layla}
     */
    formatStringArguments?: { [key: string]: string };
    /** Indicates if a user decided this check result should be considered incorrect going forward */
    isDenied: boolean;
    /** VerseRef that most closely identifies a single place where the check applies */
    verseRef: SerializedVerseRef;
    /**
     * Starting point where the check result applies in the document
     *
     * Note: some forms of this type are deprecated and will be removed eventually; see
     * {@link CheckLocation} for details.
     */
    start: UsjChapterLocation | UsfmVerseLocation | CheckLocation;
    /**
     * Ending point where the check result applies in the document
     *
     * Note: some forms of this type are deprecated and will be removed eventually; see
     * {@link CheckLocation} for details.
     */
    end: UsjChapterLocation | UsfmVerseLocation | CheckLocation;
  };

  // #endregion Check Types

  // #region Check Runner Types

  /** Details about a check provided by a {@link ICheckRunner} */
  export type CheckRunnerCheckDetails = CheckDetailsWithCheckId;

  /** Data types provided by a service that runs checks */
  export type CheckRunnerDataTypes = {
    AvailableChecks: DataProviderDataType<undefined, CheckRunnerCheckDetails[], never>;
  };

  /**
   * Defines which checks should run on which parts of which projects in a check job. The check job
   * will run on the Cartesian product of all checks and all input ranges.
   */
  export type CheckJobScope = {
    /** IDs of the check to run */
    checkIds: string[];
    /** Ranges of project text to evaluate using the checks */
    inputRanges: CheckInputRange[];
  };

  /**
   * The status of a check job.
   *
   * - `queued`: The job is waiting to run
   * - `running`: The job is currently running
   * - `stopped`: The job was stopped by the user
   * - `errored`: The job itself failed and is no longer running. A check that could not run does not
   *   make the job errored; see {@link CheckJobStatusReport.checkErrors}. A project that cannot be
   *   opened in Platform.Bible does (see `ProjectMetadata.unsupportedReason`): the job stops there,
   *   and its error message ends with the `(PROJECT_OPEN_BLOCKED)` sentinel.
   * - `completed`: The job finished. Checks that could not run are listed in
   *   {@link CheckJobStatusReport.checkErrors}
   */
  export type CheckJobStatus = 'queued' | 'running' | 'stopped' | 'errored' | 'completed';

  /**
   * A check that could not run during a check job, with the message it gave. The other checks in
   * the job still ran and reported their results.
   *
   * @experimental
   */
  export type CheckJobError = {
    /**
     * ID of the check that could not run
     *
     * @experimental
     */
    checkId: string;
    /**
     * Message from the check explaining why it could not run. Not localized.
     *
     * @experimental
     */
    message: string;
  };

  /**
   * Represents the current status of a potentially running check job, including the results found
   * so far and any errors that occurred. Until a job has reached a terminal state (stopped,
   * errored, or completed), the status of the job may change. It can be polled repeatedly to get
   * updates and retrieve results incrementally.
   */
  export type CheckJobStatusReport = {
    /** Unique ID of the check job */
    jobId: string;
    /** Current status of the check job */
    status: CheckJobStatus;
    /** Percentage of the job that is complete (0-100) */
    percentComplete: number;
    /** Total number of results found so far */
    totalResultsCount: number;
    /** The next set of results found so far, if any. */
    nextResults?: CheckRunResult[];
    /** If the job encountered an error, this will contain the error message */
    error?: string;
    /**
     * Checks that could not run. Each distinct check and message pair is listed once, so a check
     * that failed in different ways can appear more than once. A job whose checks partly or wholly
     * failed still ends `completed`; the results of the other checks are in `nextResults` as
     * usual.
     *
     * @experimental
     */
    checkErrors?: CheckJobError[];
    /**
     * Total time in milliseconds that the check operation has taken to run. This is the total time
     * from when the job started until now if the job is still running. If the job is no longer
     * running, then this is the total time it took to run the job until it finished.
     */
    totalExecutionTimeMs: number;
  };

  /** Functions to manage the lifecycle of check jobs */
  export type CheckJobRunner = {
    /**
     * Begin a new check job that will run asynchronously
     *
     * Creates and starts a new check job that will evaluate the specified checks across the
     * provided input ranges. The operation runs asynchronously and can be monitored, stopped, or
     * have results retrieved using the returned job ID.
     *
     * **Important:** All jobs should have {@link abandonCheckJob} called after you no longer need
     * them to free resources and remove them from tracking. Not doing so will lead to memory leaks
     * as jobs are not automatically cleaned up when they finish.
     *
     * @param jobScope - Configuration for the check job, see {@link CheckJobScope}
     * @returns Promise that resolves to a unique job ID that can be used to interact with the check
     *   operation (retrieve results, check status, stop, etc.)
     */
    beginCheckJob: (jobScope: CheckJobScope) => Promise<string>;
    /**
     * Attempt to gracefully stop a running check job
     *
     * Requests the specified check job to stop processing and waits for it to finish gracefully
     * within the specified timeout period. If the job doesn't stop within the timeout, it will
     * continue running but this method will return false.
     *
     * **Important:** All jobs should have {@link abandonCheckJob} called after you no longer need
     * them to free resources and remove them from tracking. Not doing so will lead to memory leaks
     * as jobs are not automatically cleaned up when they finish.
     *
     * @param jobId ID of the job to stop
     * @param timeoutMs Maximum time in milliseconds to wait for the job to stop gracefully.
     *   Defaults to 2000ms (2 seconds).
     * @returns True if the job stopped gracefully within the timeout period, false if the job is
     *   still running after the timeout.
     */
    stopCheckJob: (jobId: string, timeoutMs?: number) => Promise<boolean>;
    /**
     * Clean up a check job that may or may not be running to free resources
     *
     * This prevents any further calls to retrieve results or interact with the job in any way. It
     * is useful for jobs that are no longer needed and should not be tracked. Abandoned jobs will
     * be cleaned up automatically once it is possible.
     *
     * @param jobId ID of the job to abandon
     */
    abandonCheckJob: (jobId: string) => Promise<void>;
    /**
     * Retrieve the current status and results (if desired) of a check job.
     *
     * Once a set of results have been retrieved for a job, they cannot be retrieved again for this
     * job. The results will need to be stored by the caller if they are to be retained. Subsequent
     * calls to retrieve results will return the next set of results found so far.
     *
     * Note that results may become invalid if the underlying project data or settings change. It is
     * the responsibility of the caller to ensure that results are still valid when they are used.
     * To listen for notifications of invalidated check results, subscribe to the
     * `checkResultsInvalidated` network event using `papi.network.getNetworkEvent()`. See
     * {@link CheckResultsInvalidated} for details about that event.
     *
     * @param jobId ID of the job to check
     * @param maxResultsToInclude Maximum number of results to include in the response. Use 0 to get
     *   status without results, or a reasonable number to paginate through large result sets.
     * @returns Status report for the job, including any new results found since the last call
     */
    retrieveCheckJobUpdate: (
      jobId: string,
      maxResultsToInclude: number,
    ) => Promise<CheckJobStatusReport>;
  };

  /** Functions to classify individual check results as "allowed" or "denied" */
  export type CheckResultClassifier = {
    /**
     * Mark one particular check result as "denied", meaning the user has marked it as incorrect for
     * the given text
     */
    denyCheckResult: (
      checkId: string,
      checkResultType: string,
      projectId: string,
      verseRef: SerializedVerseRef,
      itemText: string,
      checkResultUniqueId?: string,
    ) => Promise<boolean>;
    /** Reverse the denial of one particular check result */
    allowCheckResult: (
      checkId: string,
      checkResultType: string,
      projectId: string,
      verseRef: SerializedVerseRef,
      itemText: string,
      checkResultUniqueId?: string,
    ) => Promise<boolean>;
  };

  /**
   * Whether a check is ready to run on a project:
   *
   * - `ready`: the check can run
   * - `setupRequired`: the check's settings or inventory are incomplete; its results may be
   *   unreliable
   * - `notApplicable`: the project has chosen not to use what the check checks (for example, it uses
   *   no quotation marks). The check returns no results and reports no error.
   *
   * @experimental
   */
  export type CheckSetupStatus = 'ready' | 'setupRequired' | 'notApplicable';

  /**
   * Setup status of one check for one project
   *
   * @experimental
   */
  export type CheckSetupState = {
    /**
     * Whether the check is ready to run on the project
     *
     * @experimental
     */
    status: CheckSetupStatus;
    /**
     * Only when `status` is `notApplicable`: why the check does not apply to the project. A
     * localize key. Consumers localize it themselves; the keys platform-scripture defines are
     * `%checkSetup_notApplicable_quotationMarksNotUsed%` and
     * `%checkSetup_notApplicable_quotationTypesNotEnabled%`.
     *
     * @experimental
     */
    reason?: LocalizeKey;
  };

  /** Functions that provide configuration data for a specific check */
  export type CheckConfigurationProvider = {
    /**
     * Returns if setup/configuration for the check has been completed. A check that does not apply
     * to the project counts as set up. Invalid quotation rules count as not set up. See
     * {@link CheckConfigurationProvider.lookUpCheckSetupStatus} for the reason.
     */
    isCheckSetupForProject: (checkId: string, projectId: string) => Promise<boolean>;
    /**
     * Returns whether the check is ready to run on the project, needs setup first, or does not
     * apply to it
     *
     * @experimental
     */
    lookUpCheckSetupStatus: (checkId: string, projectId: string) => Promise<CheckSetupState>;
  };

  /**
   * All processes that can run checks are expected to implement this type in a data provider
   * registered with object type 'checkRunner'
   */
  export type ICheckRunner = IDataProvider<CheckRunnerDataTypes> &
    CheckJobRunner &
    CheckResultClassifier &
    CheckConfigurationProvider;

  /**
   * When something happens that would invalidate previously calculated check results, an event with
   * an object of this type is emitted. To listen for notifications of invalidated check results,
   * subscribe to the `checkResultsInvalidated` network event using
   * `papi.network.getNetworkEvent()`.
   */
  export type CheckResultsInvalidated = {
    /** IDs of the checks whose results are now invalid */
    checkIds: string[];
    /** ID of the project whose results are now invalid */
    projectId: string;
    /** Scope of the invalidation */
    scope: 'all' | 'book';
    /** If scope is 'book', then this is the ID of the book whose results are now invalid */
    bookId?: string;
  };

  /**
   * Payload for the `platformScripture.focusFindSearch` network event, which asks one already-open
   * Find web view to put the caret in its search box.
   *
   * Addressed rather than broadcast: more than one Find web view can be open at once in Power mode,
   * and taking the caret away from the user's current position is only correct for the panel the
   * invoke actually resolved. Every other Find web view ignores the event.
   */
  export type FindFocusSearchEvent = {
    /** Id of the Find web view whose search box should take focus. */
    webViewId: string;
  };

  /**
   * Service that aggregates all available {@link ICheckRunner} data providers and provides a single
   * point of interaction for managing checks across all processes. This service itself is also an
   * {@link ICheckRunner} so that consumers only need to interact with one data provider to manage
   * checks everywhere.
   *
   * Use the "platformScripture.checkAggregator" data provider name to access the service.
   */
  export type ICheckAggregatorService = ICheckRunner;

  // #endregion Check Runner Types

  // #region Inventory Data Provider Types

  /** Details about an option available for an inventory */
  export type InventoryOption = {
    /** Name of the option */
    optionName: string;
    /** Localization key for the option name */
    localizeKeyName: LocalizeKey;
    /** Type of the option value: "boolean" or "string" */
    valueType: 'boolean' | 'string';
  };

  /** Details about an available inventory */
  export type AvailableInventory = {
    /** Unique identifier for the inventory (same as the check ID for inventory-based checks) */
    inventoryId: string;
    /** Localization key for the inventory name */
    localizeKeyName: LocalizeKey;
    /** List of options available for this inventory */
    options: InventoryOption[];
  };

  /** Status of an individual inventory item */
  export type InventoryItemStatus = {
    /** The text of the inventory item itself (e.g., single character in character inventory) */
    key: string;
    /** True if the item is valid, false if it is invalid */
    status: boolean;
  };

  /** An inventory option with its value */
  export type InventoryOptionValue = {
    /** Name of the option */
    optionName: string;
    /** Value of the option */
    optionValue: boolean | string;
  };

  /** Selector for inventory option values */
  export type InventoryOptionValuesSelector = {
    /** ID of the project */
    projectId: string;
    /** ID of the inventory */
    inventoryId: string;
    /** Name of the inventory option */
    optionName?: string;
  };

  /**
   * Type of text an inventory can apply to
   *
   * - AllText: All text
   * - VerseText: Verse text only
   * - NonVerseText: Non-verse text only (e.g., headings, footnotes, side bars, etc.)
   * - RegularContent: All verse and non-verse text, excluding Study Bible content
   * - StudyBibleContent: Study Bible content only
   */
  export type InventoryTextType =
    | 'allText'
    | 'verseText'
    | 'nonVerseText'
    | 'regularContent'
    | 'studyBibleContent';

  /** Selector for inventory item status */
  export type InventoryItemStatusSelector = {
    /** ID of the project */
    projectId: string;
    /** ID of the inventory */
    inventoryId: string;
    /** Type of text to get inventory item status for */
    textType?: InventoryTextType;
    /** Specific key of the inventory item of interest */
    key?: string;
  };

  /**
   * Selector for the items an inventory always counts as valid
   *
   * @experimental
   */
  export type InventoryAlwaysValidItemsSelector = {
    /** ID of the project */
    projectId: string;
    /** ID of the inventory */
    inventoryId: string;
  };

  /**
   * Range of project text to evaluate for inventory data
   *
   * See {@link ScriptureRange} for details on how to represent ranges.
   */
  export type InventoryInputRange = CheckInputRange;

  /** One distinct inventory item with its count in the project */
  export type SummarizedInventoryItem = {
    /** The text of the inventory item itself (e.g., single character in character inventory) */
    key: string;
    /** Count of how many times this item appears in the project */
    count: number;
  };

  /** List of summarized inventory items for a specific text type */
  export type SummarizedInventoryItemList = {
    /** Type of text the inventory applies to */
    textType: InventoryTextType;
    /** List of summarized inventory items */
    items: SummarizedInventoryItem[];
  };

  /** Summary of inventory items for a project */
  export type SummarizedInventory = {
    /** ID of the inventory summary */
    summarizedInventoryId: string;
    /** ID of the inventory */
    inventoryId: string;
    /** ID of the project */
    projectId: string;
    /** List of summarized inventory items by text type */
    inventoryCountLists: SummarizedInventoryItemList[];
  };

  /** One instance of an inventory item with its location in the project */
  export type ItemizedInventoryItem = {
    /** Verse reference and offset where this item appears */
    location: UsfmVerseRefVerseLocation;
    /**
     * The text of the inventory item itself (e.g., single character in character inventory).
     *
     * This is generally the same as the key used to identify the inventory item. However, it does
     * not have to be the same. For example, if an inventory tracks the use of distinct words
     * without tracking their exact form, the inventoryText might have different capitalization or
     * diacritics than the key used to identify the inventory item.
     */
    inventoryText: string;
    /** The source text surrounding the inventory item for context */
    sourceText: string;
  };

  /**
   * Scope for an itemized inventory job. A summarized inventory must be built before starting the
   * job since itemized inventory jobs build on top of summarized inventory data.
   */
  export type ItemizedInventoryJobScope = {
    /** ID of the inventory summary */
    summarizedInventoryId: string;
    /** Key of the inventory item to build the itemized inventory for */
    key: string;
  };

  /** Status of an itemized inventory job */
  export type ItemizedInventoryJobStatus = 'running' | 'stopped' | 'errored' | 'completed';

  /**
   * Represents the current status of an itemized inventory job, including the results found so far
   * and any errors that occurred.
   */
  export type ItemizedInventoryJobStatusReport = {
    /** Unique ID of the itemized inventory job */
    jobId: string;
    /** ID of the inventory */
    inventoryId: string;
    /** ID of the project */
    projectId: string;
    /** Key of the inventory item the job is for */
    key: string;
    /** Current status of the itemized inventory job */
    status: ItemizedInventoryJobStatus;
    /** Percentage of the job that is complete (0-100) */
    percentComplete: number;
    /** Total number of locations found so far */
    totalResultsCount: number;
    /** The next set of locations found so far, if any. */
    nextResults?: ItemizedInventoryItem[];
    /** If the job encountered an error, this will contain the error message */
    error?: string;
    /**
     * Total time in milliseconds that the itemized inventory operation has taken to run. This is
     * the total time from when the job started until now if the job is still running. If the job is
     * no longer running, then this is the total time it took to run the job until it finished.
     */
    totalExecutionTimeMs: number;
  };

  /** Data types provided by the inventory data provider */
  export type InventoryDataTypes = {
    /** Get list of available inventories (get only, no set) */
    AvailableInventories: DataProviderDataType<undefined, AvailableInventory[], never>;
    /**
     * Get or set inventory options
     *
     * When getting inventory options, if the `optionName` property is provided in the selector,
     * then only that option's value is returned in the array. If not provided, then all option
     * values for the inventory are returned in the array.
     *
     * When setting inventory options, if the `optionName` property is provided in the selector,
     * then only that option's value is set to a boolean or string value. Passing a value of
     * `undefined` will reset that option to its default value. If `optionName` is not provided,
     * then all option values for the inventory are set based on the array of `InventoryOptionValue`
     * objects passed.
     */
    InventoryOptionValues: DataProviderDataType<
      InventoryOptionValuesSelector,
      InventoryOptionValue[],
      InventoryOptionValue[] | boolean | string | undefined
    >;
    /**
     * Get or set inventory item status
     *
     * When getting inventory item status, if the `key` property is provided in the selector, then
     * only that item's status is returned in the array. If not provided, then all item statuses for
     * the inventory are returned in the array.
     *
     * When setting inventory item status, if the `key` property is provided in the selector, then
     * only that item's status is set to true (valid), false (invalid), or undefined (unknown). If
     * `key` is not provided, then all item statuses for the inventory are set based on the array of
     * `InventoryItemStatus` objects passed.
     *
     * When both getting and setting, the `textType` property can be used to filter which text types
     * to consider when retrieving or updating item statuses. If not provided, all text types are
     * considered.
     */
    InventoryItemStatus: DataProviderDataType<
      InventoryItemStatusSelector,
      InventoryItemStatus[],
      InventoryItemStatus[] | boolean | undefined
    >;
    /**
     * Get the items an inventory always counts as valid, whatever its lists say (get only, no set).
     * These are Paratext's `ScriptureInventoryBase.AlwaysValidItems`:
     *
     * - Characters: space, carriage return, line feed, the letters of the project's language
     *   (multigraphs included) and its word-medial punctuation. Any letter or punctuation that
     *   contains a control character is left out.
     * - Punctuation: the word-medial punctuation.
     * - Every other inventory: none (an empty list).
     *
     * Getting inventory item status reports these items as valid, the same as items the team
     * approved, so this is how to tell the two apart.
     *
     * No update is sent when the language settings change, so a subscriber isn't told; get the list
     * again whenever a current one is needed.
     *
     * Like getting inventory item status, this initializes the inventory, which applies Paratext's
     * first-use defaults:
     *
     * - The first time a project's characters inventory is used, Paratext saves its valid lists:
     *   `ValidCharacters` gets every always-valid item, plus zero width non-joiner and zero width
     *   joiner, and `ValidCharacters_NonText` is created with the always-valid items. So from the
     *   first read on, the stored valid list mixes the alphabet with the team's approvals. Nothing
     *   is saved when the user can't write to the project, such as an Observer.
     * - The matched pairs inventory sets its `Pairs`, `ClosedByParagraph`, `PoeticStyles` and
     *   `IntroductionOutlineStyles` defaults in memory, and the project's next settings save writes
     *   them.
     * - The punctuation followed by lowercase inventory puts `._ !_ ?_` into `ValidPunctuation` in
     *   memory when that list is empty, and the project's next settings save writes it.
     *   `ValidPunctuation` is the punctuation inventory's own valid list, so a caller that reads
     *   every inventory can add three items to it that the team never approved.
     * - The paragraph-final punctuation inventory sets its default valid list in memory when the
     *   project uses the advanced sentence-final view and has no valid items there; the next
     *   settings save writes it.
     *
     * Because it can write, this takes the project's Send/Receive write gate, as getting inventory
     * item status does. It throws:
     *
     * - While an automatic Send/Receive of the project is running. Callers must handle this
     *   sync-blocked error.
     * - When the project can't be opened (see `ProjectMetadata.unsupportedReason`).
     * - When `projectId` or `inventoryId` is empty.
     * - When `inventoryId` names no inventory. It does not return an empty list.
     *
     * @experimental
     */
    InventoryAlwaysValidItems: DataProviderDataType<
      InventoryAlwaysValidItemsSelector,
      string[],
      never
    >;
  };

  /**
   * Data provider that provides information about inventories and allows managing inventory options
   * and item statuses
   */
  export type IInventoryDataProvider = IDataProvider<InventoryDataTypes> & {
    /**
     * Build a summarized inventory for a project
     *
     * Creates a summarized inventory for the specified inventory within the provided input ranges.
     * The operation runs asynchronously and returns summarized inventory data, including a unique
     * ID that can be used to retrieve itemized inventory data later.
     *
     * **Important:** All summarized inventories should have {@link discardSummarizedInventory}
     * called when no longer needed to free resources. Not doing so will lead to memory leaks.
     *
     * @param inventoryId ID of the inventory to build the summary for
     * @param inputRanges Ranges of project text to evaluate for inventory data
     * @returns Promise that resolves to a {@link SummarizedInventory} object
     */
    buildInventorySummary: (
      inventoryId: string,
      inputRanges: InventoryInputRange[],
    ) => Promise<SummarizedInventory>;
    /**
     * Discard a previously built summarized inventory to free resources
     *
     * Note that once discarded, the summarized inventory ID can no longer be used to start itemized
     * inventory jobs.
     *
     * @param summarizedInventoryId ID of the summarized inventory to discard
     */
    discardInventorySummary: (summarizedInventoryId: string) => Promise<void>;
    /**
     * Begin a new itemized inventory job that will run asynchronously
     *
     * Creates and starts a new itemized inventory job that will evaluate the specified inventory
     * item within the provided summarized inventory. The operation runs asynchronously and can be
     * monitored using the returned job ID.
     *
     * **Important:** All jobs should have {@link abandonItemizedInventoryJob} called after you no
     * longer need them to free resources and remove them from tracking. Not doing so will lead to
     * memory leaks as jobs are not automatically cleaned up when they finish.
     *
     * @param jobScope - Configuration for the itemized inventory job, see
     *   {@link ItemizedInventoryJobScope}
     * @returns Promise that resolves to a unique job ID that can be used to interact with the
     *   operation (retrieve results, check status, etc.)
     */
    beginItemizedInventoryJob: (jobScope: ItemizedInventoryJobScope) => Promise<string>;
    /**
     * Attempt to gracefully stop a running itemized inventory job
     *
     * Requests the specified itemized inventory job to stop processing and waits for it to finish
     * gracefully within the specified timeout period. If the job doesn't stop within the timeout,
     * it will continue running but this method will return false.
     *
     * **Important:** All jobs should have {@link abandonItemizedInventoryJob} called after you no
     * longer need them to free resources and remove them from tracking. Not doing so will lead to
     * memory leaks as jobs are not automatically cleaned up when they finish.
     *
     * @param jobId ID of the job to stop
     * @param timeoutMs Maximum time in milliseconds to wait for the job to stop gracefully.
     *   Defaults to 2000ms (2 seconds).
     * @returns True if the job stopped gracefully within the timeout period, false if the job is
     *   still running after the timeout.
     */
    stopItemizedInventoryJob: (jobId: string, timeoutMs?: number) => Promise<boolean>;
    /**
     * Clean up an itemized inventory job that may or may not be running to free resources
     *
     * This prevents any further calls to retrieve results or interact with the job in any way. It
     * is useful for jobs that are no longer needed and should not be tracked. Abandoned jobs will
     * be cleaned up automatically once it is possible.
     *
     * @param jobId ID of the job to abandon
     */
    abandonItemizedInventoryJob: (jobId: string) => Promise<void>;
    /**
     * Retrieve the current status and results (if desired) of an itemized inventory job.
     *
     * Once a set of results have been retrieved for a job, they cannot be retrieved again for this
     * job. The results will need to be stored by the caller if they are to be retained. Subsequent
     * calls to retrieve results will return the next set of results found so far.
     *
     * @param jobId ID of the job to check
     * @param maxResultsToInclude Maximum number of results to include in the response. Use 0 to get
     *   status without results, or a reasonable number to paginate through large result sets.
     * @returns Status report for the job, including any new results found since the last call
     */
    retrieveItemizedInventoryJobUpdate: (
      jobId: string,
      maxResultsToInclude: number,
    ) => Promise<ItemizedInventoryJobStatusReport>;
  };

  // #endregion Inventory Data Provider Types

  // #region Check Hosting (in the Extension Host) Types

  /**
   * Service for hosting TS/JS checks inside the extension host that are registered using the
   * command "platformScripture.registerCheck". It eliminates the need for writing an entire
   * {@link ICheckRunner} data provider for a check written in TS/JS, instead providing the ability
   * to create an object of type {@link Check} which is almost entirely just code that implements the
   * logic of taking project data and finding the intended problems. The "hosting service" is itself
   * an {@link ICheckRunner} data provider.
   *
   * Note that checks written in any other language cannot use this service and instead must
   * implement {@link ICheckRunner}s to do what they need.
   */
  export type ICheckHostingService = {
    /** Prepare the service to run checks */
    initialize: () => Promise<void>;
    /** Dispose of the service */
    dispose: () => Promise<boolean>;
    /** Get the actual check runner which can be used to enable/disable checks */
    getCheckRunner: () => Promise<ICheckRunner>;
  };

  // #endregion Check Hosting (in the Extension Host) Types

  // #region Send/Receive Types

  /**
   * In what state the project to S/R is
   *
   * - `undefined` or `''` = project has not been edited
   * - `edited` = project has been edited. Never reported for a project whose
   *   {@link SharedProjectInfo.otherServer} is set: it is reported as `''` even when it has local
   *   changes. `new` and `unregistered` are reported as usual
   * - `new` = project not present on the system and available for download
   */
  export type EditedStatus = undefined | '' | 'edited' | 'new' | 'unregistered';

  /** Information about a S/R-able project needed to display it in the S/R dialog */
  export type SharedProjectInfo = {
    id: string;
    name: string;
    fullName: string;
    language: string;
    /**
     * See {@link EditedStatus}. An empty status does not by itself mean the project can sync: check
     * {@link otherServer} too.
     */
    editedStatus: EditedStatus;
    lastSendReceiveDate: string;
    /** Names of admins on this project. Only filled if project is new */
    adminNames?: string[];
    warnings?: string[];
    /**
     * Localize key explaining why this project cannot be opened (see
     * `ProjectMetadata.unsupportedReason`); omitted when it can be. Until Study Bible Additions
     * projects are supported, a list that offers a manual sync or download for such a project
     * (Home, the sync projects dialog) shows its row disabled with this reason instead of offering
     * the action. Scheduled and automatic syncs are not blocked by this. Rationale:
     * `adr-sba-not-syncable-from-dialog-or-home` in `Architecture-Decisions.md`.
     *
     * Producers set it for local and server-only projects alike. When it is absent, callers fall
     * back to the local project's metadata.
     */
    unsupportedReason?: string;
    /**
     * The server this local project was last seen on, set only when the project is not on the
     * server the app is connected to but was last seen on another one. The row is never reported
     * edited then (`edited` becomes empty; `new` and `unregistered` are kept). Absent when the
     * project is on the connected server, or when no other server is known for it.
     *
     * @experimental This type is unstable and may change or disappear without notice
     */
    otherServer?: ServerType;
  };

  /**
   * Map of projects that can be S/Red to display in the S/R dialog.
   *
   * Maps project id to {@link SharedProjectInfo} for that project id
   */
  export type SharedProjectsInfo = { [projectId: string]: SharedProjectInfo };

  // #endregion Send/Receive Types

  // #region ChecksSetup Types
  export type ChecksSetUpProps = {
    /** Optional string representing the id attribute of the Checks dropdown */
    id?: string;
    /** List of checks that can be selected and, if needed, configured */
    availableChecks: CheckRunnerCheckDetails[];
    /**
     * Function that is called when a checkbox for a check is selected or deselected
     *
     * @param checkLabel Name of the check
     * @param selected True if selected, false if not selected
     */
    handleSelectCheckType: (checkLabel: string, selected: boolean) => void;
    /** List of checks that have been selected */
    selectedChecks: string[];
  };

  // #endregion ChecksSetup Types

  // #region Resource Reference Types

  /** A reference to a Paratext project, identified by its 20-byte (40-char) hex ID */
  export type ProjectReference = {
    /** Discriminant identifying this as a reference to a Paratext project */
    type: 'project';
    /**
     * Human-readable display name; serves as a sanity-check and aids forensic examination of the
     * settings file
     */
    name: string;
    /** 20-byte (40-char) hex ID that uniquely identifies the project */
    id: string;
    /**
     * Project-scope (Send/Receive'd) admin flag: when set, this resource is in the text collection
     * by default — consumed by the shared layout and, for Bible-text resources, by the Scripture
     * Text Grid, where it also seeds new users' overlay on first open. `undefined` means no admin
     * preference.
     */
    isInTextCollection?: boolean;
    /**
     * User-scope (NOT Send/Receive'd) flag: whether the current user has included this resource
     * from their personal list in the text collection. Absent by default; only meaningful on
     * Bible-text references.
     */
    isInTextCollectionForUser?: boolean;
  };

  /** A reference to a DBL resource, identified by its 24-byte (48-char) hex ID */
  export type DblResourceReference = {
    /** Discriminant identifying this as a reference to a DBL resource */
    type: 'dblResource';
    /**
     * Human-readable display name; serves as a sanity-check and aids forensic examination of the
     * settings file
     */
    name: string;
    /** 24-byte (48-char) hex ID that uniquely identifies the resource */
    id: string;
    /**
     * Project-scope (Send/Receive'd) admin flag: when set, this resource is in the text collection
     * by default — consumed by the shared layout and, for Bible-text resources, by the Scripture
     * Text Grid, where it also seeds new users' overlay on first open. `undefined` means no admin
     * preference.
     */
    isInTextCollection?: boolean;
    /**
     * User-scope (NOT Send/Receive'd) flag: whether the current user has included this resource
     * from their personal list in the text collection. Absent by default; only meaningful on
     * Bible-text references.
     */
    isInTextCollectionForUser?: boolean;
  };

  /** A reference to an Enhanced resource, identified by name */
  export type EnhancedResourceReference = {
    /** Discriminant identifying this as a reference to an Enhanced resource */
    type: 'enhancedResource';
    /** Name that uniquely identifies the resource */
    name: string;
    /**
     * When set by a project admin, indicates this resource is in the text collection by default
     * when the shared layout is applied. When `undefined`, no admin preference has been set.
     */
    isInTextCollection?: boolean;
  };

  /** A reference to an XML resource, identified by name */
  export type XmlResourceReference = {
    /** Discriminant identifying this as a reference to an XML resource */
    type: 'xmlResource';
    /** Name that uniquely identifies the resource */
    name: string;
    /**
     * When set by a project admin, indicates this resource is in the text collection by default
     * when the shared layout is applied. When `undefined`, no admin preference has been set.
     */
    isInTextCollection?: boolean;
  };

  /** A reference to a Source Language resource, identified by name */
  export type SourceLanguageResourceReference = {
    /** Discriminant identifying this as a reference to a Source Language resource */
    type: 'sourceLanguageResource';
    /** Name that uniquely identifies the resource */
    name: string;
    /**
     * When set by a project admin, indicates this resource is in the text collection by default
     * when the shared layout is applied. When `undefined`, no admin preference has been set.
     */
    isInTextCollection?: boolean;
  };

  /**
   * A resource reference with a type discriminant not recognized by this version of the software.
   * Exists solely for storage round-trip compatibility — the software never acts on unknown items
   * meaningfully and they are excluded from merged/derived collections such as
   * `useEffectiveResourceReferenceList`. Treat them as opaque and pass them through unchanged.
   */
  export type UnknownResourceReference = {
    /** Additional properties preserved from the stored JSON */
    [key: string]: unknown;
    /** Unrecognized type discriminant */
    type: string;
  };

  /** Discriminated union of all project/resource reference types */
  export type ResourceReference =
    | ProjectReference
    | DblResourceReference
    | EnhancedResourceReference
    | XmlResourceReference
    | SourceLanguageResourceReference
    | UnknownResourceReference;

  /** Ordered list of project and resource references */
  export type ResourceReferenceList = {
    /**
     * Data schema version in Major.Minor.Patch format. Distinct from the storage-format version
     * prefix — this version describes the semantics of the `items` content.
     *
     * The project setting validator rejects any write that would downgrade the major or minor
     * version of the currently stored value. **The patch digit is not protected:** it may be
     * downgraded freely, so only use a patch bump for changes that are entirely optional and can be
     * silently lost with no harmful consequences (e.g., cosmetic ordering, non-critical display
     * hints). Use minor bumps for additive, backwards-compatible changes. Use major bumps for
     * breaking changes.
     *
     * Current version is `1.1.0`: the `1.1.0` minor bump added the optional Bible-text flags
     * `isInTextCollection` (project-scope) and `isInTextCollectionForUser` (user-scope). Both are
     * additive and backwards-compatible — files lacking them read cleanly. (These two keys were
     * renamed pre-release from `isResourceTextCollection`/`isResourceShownForUser` under this same,
     * still-unreleased `1.1.0`, so a pre-rename `1.1.0` file carrying the old keys does not read
     * back into these fields.)
     */
    dataVersion: string;
    /** Ordered list of project and resource references */
    items: ResourceReference[];
  };

  /**
   * A {@link ResourceReference} augmented with a runtime-only `source` tag indicating which settings
   * file the item came from. This tag is **not stored on disk** — it is computed by
   * {@link useEffectiveResourceReferenceList} when merging project-level and user-level lists.
   *
   * - `'admin'` — the item came from the project-level (shared) settings file.
   * - `'user'` — the item exists only in the current user's personal settings file.
   *
   * When an item appears in both files, it is tagged `'admin'` and the user copy is dropped.
   */
  export type EffectiveResourceReference = ResourceReference & {
    source: 'admin' | 'user';
  };

  /**
   * The merged, read-only view produced by {@link useEffectiveResourceReferenceList}. Admin-sourced
   * items are listed before user-sourced items.
   */
  export type EffectiveResourceReferenceList = {
    dataVersion: string;
    items: EffectiveResourceReference[];
  };

  /**
   * Per-user (NOT Send/Receive'd) overlay recording the current user's text-collection checkbox
   * state for admin-flagged Bible-text resources, keyed by resource id. Initialized on first open
   * of the Scripture Text Grid to match the project's `isInTextCollection` values, then diverges
   * independently.
   */
  export type TextCollectionOverlay = { [resourceId: string]: boolean };

  /** The current user's preferred cell order for a project: resource ids in display order. */
  export type CellOrder = string[];

  // #endregion Resource Reference Types

  // #region Recently Opened Projects Types

  /** Data types for the recently-opened-projects data provider. */
  export type RecentlyOpenedProjectsDataTypes = {
    /**
     * Ordered list of project IDs that the user has opened as their main/active project in the
     * Simple interface, most-recent first. Capped at a small number of entries (currently 5).
     *
     * `get` takes no selector and returns `string[]`. `set` is not supported — use
     * {@link IRecentlyOpenedProjectsService.recordProjectOpened} instead.
     */
    RecentProjects: DataProviderDataType<undefined, string[], never>;
  };

  /**
   * Service that maintains an ordered list of the projects the user has most recently opened as
   * their main/active project in the Simple interface. Use the
   * "platformScripture.recentlyOpenedProjects" data provider name to access it.
   *
   * History is stored locally for the OS user only; it is not synced via the Paratext Registry.
   *
   * Only record opens of a project as the main project; do not record opens as a resource or model
   * text.
   */
  export type IRecentlyOpenedProjectsService = IDataProvider<RecentlyOpenedProjectsDataTypes> & {
    /**
     * Records that the given project was opened as the active/main project in the Simple interface.
     * The project ID is moved (or pushed) to the front of the recents list, the list is capped at a
     * small number of entries (currently 5), persisted to user storage, and subscribers are
     * notified.
     *
     * Re-recording the project that is already at the front of the list is a no-op (no write, no
     * notification). Empty or whitespace-only `projectId` values are rejected silently.
     *
     * @param projectId The ID of the project that was just opened as a main project.
     */
    recordProjectOpened: (projectId: string) => Promise<void>;
  };

  // #endregion Recently Opened Projects Types

  // #region Markers Checklist Types
  //
  // Surface mirrors `data-contracts.md` §§2.1/2.2/2.4/4.1/4.2/4.5. `IChecklistService` is a plain
  // NetworkObject interface — NOT added to `papi-shared-types` `DataProviders` (see
  // `.context/features/markers-checklist/implementation/ui-alignment.md` §"Network Object
  // Connection"). The web view acquires a typed proxy via
  // `papi.networkObjects.get<IChecklistService>('platformScripture.checklistService')`.

  /**
   * Configuration for equivalent marker pairs and marker filter (data-contracts.md §2.2).
   *
   * @experimental
   */
  export type ChecklistMarkerSettings = {
    /** Space-separated marker pairs in "marker1/marker2" format. */
    equivalentMarkers: string;
    /** Space-separated marker names to include; empty means all paragraph markers. */
    markerFilter: string;
  };

  /**
   * Identifies a comparative text for resolution (data-contracts.md §2.4).
   *
   * @experimental
   */
  export type ChecklistComparativeTextRef = {
    /** GUID of the comparative text (preferred resolution method). */
    id: string;
    /** Display name of the comparative text (fallback resolution method). */
    name: string;
  };

  /**
   * Primary input for `buildChecklistData` (data-contracts.md §2.1).
   *
   * @experimental
   */
  export type ChecklistRequest = {
    projectId: string;
    comparativeTextIds: string[];
    markerSettings: ChecklistMarkerSettings;
    /** Optional verse-range filter, as the platform's canonical {@link ScriptureRange}. */
    verseRange: ScriptureRange | undefined;
    hideMatches: boolean;
    showVerseText: boolean;
  };

  /**
   * Discriminated-union response wrapper for `buildChecklistData` (data-contracts.md §3.1).
   *
   * @experimental
   */
  export type ChecklistResultResponse =
    | {
        success: true;
        rows: unknown[];
        columnHeaders: string[];
        columnProjectIds: string[];
        excludedCount: number;
        helpText: string | undefined;
        truncated: boolean;
        emptyResultMessage: unknown | undefined;
      }
    | {
        success: false;
        code: string;
        message: string;
      };

  /**
   * Parsed/validated equivalent-marker settings (data-contracts.md §4.2).
   *
   * @experimental
   */
  export type MarkerSettingsValidationResult = {
    valid: boolean;
    parsedPairs: { marker1: string; marker2: string }[] | undefined;
    errorMessage: string | undefined;
  };

  /**
   * Resolved comparative-text payload (data-contracts.md §4.5).
   *
   * @experimental
   */
  export type ResolvedComparativeTexts = {
    texts: {
      id: string;
      name: string;
      fullName: string;
      available: boolean;
    }[];
  };

  /**
   * Typed proxy for the `platformScripture.checklistService` NetworkObject. Methods mirror
   * data-contracts.md §§4.1 / 4.2 / 4.5. Acquired via
   * `papi.networkObjects.get<IChecklistService>(...)`.
   *
   * @experimental
   */
  export interface IChecklistService {
    /**
     * Generate checklist data for the supplied request (data-contracts.md §4.1).
     *
     * @experimental
     */
    buildChecklistData(request: ChecklistRequest): Promise<ChecklistResultResponse>;
    /**
     * Validate an equivalent-markers string (data-contracts.md §4.2).
     *
     * @experimental
     */
    validateMarkerSettings(equivalentMarkers: string): Promise<MarkerSettingsValidationResult>;
    /**
     * Resolve comparative-text references (data-contracts.md §4.5).
     *
     * @experimental
     */
    resolveComparativeTexts(
      activeProjectId: string,
      requestedTexts: ChecklistComparativeTextRef[],
    ): Promise<ResolvedComparativeTexts>;
  }

  // #endregion Markers Checklist Types

  /**
   * The quotation marks of one level of a project's Quotation rules. Each is the mark as Paratext
   * stores it, with one alternate after `|` where the project has one, such as `“|«`. An empty
   * string means the level has no such mark.
   *
   * @experimental
   */
  export type QuotationLevel = {
    /**
     * The opening mark
     *
     * @experimental
     */
    open: string;
    /**
     * The continuing mark, required where a paragraph listed in `continueAt` continues a quote
     *
     * @experimental
     */
    continuer: string;
    /**
     * The closing mark
     *
     * @experimental
     */
    close: string;
  };

  /**
   * The spaces used with a project's quotation marks, as Paratext stores them: the code of the one
   * space required, such as `U+00A0`; `ANY` where spaces are optional; or `''` where no space is
   * allowed. A level is left out when the project stores nothing for it, except in an auxiliary
   * resource, which reads such a level's space from its base project. Saving back what was read
   * there stores that space in the resource.
   *
   * The space between consecutive quote marks isn't here: the version of ParatextData that
   * Platform.Bible uses has no setting for it, and its Quotations check doesn't read one.
   *
   * @experimental
   */
  export type QuotationSpaces = {
    /**
     * The space used with the first level's marks
     *
     * @experimental
     */
    firstLevel?: string;
    /**
     * The space used with the second level's marks
     *
     * @experimental
     */
    secondLevel?: string;
    /**
     * The space used with the third level's marks
     *
     * @experimental
     */
    thirdLevel?: string;
  };

  /**
   * The name of a quotation type Paratext knows, as the Quotation types check stores it
   *
   * @experimental
   */
  export type QuotationTypeName =
    | 'Normal'
    | 'Implicit'
    | 'ImplicitWithPotentialSelfQuote'
    | 'Dialogue'
    | 'Indirect'
    | 'Potential'
    | 'Hypothetical'
    | 'Quotation'
    | 'Interruption'
    | 'Alternate'
    | 'Rare'
    // Keeps autocomplete for the known values while allowing any other string
    | (string & {});

  /**
   * The settings of a project's Quotation types check
   *
   * @experimental
   */
  export type QuotationTypeSettings = {
    /**
     * `recommended`: Paratext works out the expected and unexpected types itself. `custom`: the
     * project lists them.
     *
     * @experimental
     */
    option: 'recommended' | 'custom';
    /**
     * Whether the Quotation types check is turned on for the project
     *
     * @experimental
     */
    checkEnabled: boolean;
    /**
     * The types in effect that are expected to be marked as quotations
     *
     * @experimental
     */
    expected: QuotationTypeName[];
    /**
     * The types in effect that are expected not to be marked as quotations
     *
     * @experimental
     */
    unexpected: QuotationTypeName[];
  };

  /**
   * A project's Quotation rules, which tell the Quotations check how the project marks quotations:
   * the value of the `platformScripture.quotationRules` project setting.
   *
   * @experimental
   */
  export type QuotationRules = {
    /**
     * Quotes, quotes within quotes, and quotes within those, in that order. An empty first level
     * means quotation marks are not used in the project where `firstLevelStored` is true, and that
     * the Quotation rules were never set up where it is false.
     *
     * @experimental
     */
    levels: [QuotationLevel, QuotationLevel, QuotationLevel];
    /**
     * Whether the project stores its first level: its marks, or `none` where quotation marks are
     * not used. False where it stores neither, as where the Quotation rules were never set up;
     * Paratext 9's window then offers the usual English marks and `p p/q1 b/q1` rather than showing
     * quotation marks as not used.
     *
     * Saving an empty first level stores `none` only where this is true. Where it is false, the
     * first level is left unstored, and any stored before is removed, so the project reads as never
     * set up. A first level with marks is stored either way.
     *
     * @experimental
     */
    firstLevelStored: boolean;
    /**
     * The paragraph markers where a continuing mark is required, separated by spaces
     *
     * @experimental
     */
    continueAt: string;
    /**
     * Whether a closing quote closes all inner-level quotes: "Closing quotes close all inner-level
     * quotes"
     *
     * @experimental
     */
    closesAllLevels: boolean;
    /**
     * Whether to list all quote marks near any Quotations check error: "List all quote marks near
     * any Quotation checking errors"
     *
     * @experimental
     */
    listAllMarksNearErrors: boolean;
    /**
     * The spaces used with the marks
     *
     * @experimental
     */
    spaces: QuotationSpaces;
    /**
     * The settings of the Quotation types check
     *
     * @experimental
     */
    quotationTypes: QuotationTypeSettings;
    /**
     * Whether the rules apply in footnote citations: "Apply quotation rules in footnote citations"
     *
     * @experimental
     */
    applyInFootnoteCitations: boolean;
  };

  /**
   * The copyright notice to show when a project is opened: the value of the
   * `platformScripture.copyrightNotice` project setting. Treat a `kind` not listed here as `none`,
   * since a newer backend may add kinds.
   *
   * - `none`: no notice.
   * - `notification`: any project whose copyright starts with "Notification:", as the ESV's does.
   *   `bannerText` is the rest of that first paragraph and `details` the rest of the copyright.
   * - `restrictedLicense`: a resource that is a traditionally licensed Biblica text, for reference
   *   only and not to be used as the basis of a new translation. Only resources get it.
   *   `copyrightYears` is the years in its copyright statement (e.g. "1973, 1978, 1984, 2011"), or
   *   "" when it names none.
   *
   * `name` is the project's short name and `fullName` its full name, which is the short name when
   * it has none. `details` is plain text with one paragraph per line (`\n`), never HTML.
   */
  export type CopyrightNotice =
    | { kind: 'none' }
    | { kind: 'notification'; name: string; fullName: string; bannerText: string; details: string }
    | { kind: 'restrictedLicense'; name: string; fullName: string; copyrightYears: string };

  /**
   * A Paratext project type: the internal values of ParatextData's `ProjectType`, except
   * `Resource`, which the `platformScripture.paratextProjectType` setting reports as `Standard`.
   * `Transliteration` is a manual transliteration. ParatextData keeps any type string it finds in
   * `Settings.xml`, so other strings can occur, and more values may be added; adding them will not
   * be considered a breaking change.
   *
   * @experimental
   */
  export type ParatextProjectType =
    | 'Standard'
    | 'BackTranslation'
    | 'Daughter'
    | 'Transliteration'
    | 'TransliterationWithEncoder'
    | 'StudyBible'
    | 'StudyBibleAdditions'
    | 'ConsultantNotes'
    | 'GlobalConsultantNotes'
    | 'GlobalAnthropologyNotes'
    | 'Auxiliary'
    | 'AuxiliaryResource'
    | 'MarbleResource'
    | 'XmlResource'
    | 'XmlDictionary'
    | 'NotSelected'
    // Keeps autocomplete for the known values while allowing any other string
    | (string & {});
}

declare module 'papi-shared-types' {
  import { UnsubscriberAsync } from 'platform-bible-utils';
  import { SerializedVerseRef } from '@sillsdev/scripture';

  import type {
    IUSFMBookProjectDataProvider,
    IUSFMChapterProjectDataProvider,
    IUSFMVerseProjectDataProvider,
    IUSXBookProjectDataProvider,
    IUSXChapterProjectDataProvider,
    IUSXVerseProjectDataProvider,
    IUSJBookProjectDataProvider,
    IUSJChapterProjectDataProvider,
    IUSJVerseProjectDataProvider,
    IPlainTextVerseProjectDataProvider,
    IMarkerNamesProjectDataProvider,
    IStyleInfoProjectDataProvider,
    IVersificationProjectDataProvider,
    IPt9InterlinearProjectDataProvider,
    IFindInScriptureProjectDataProvider,
    IReplaceWithUsfmProjectDataProvider,
    ITextConnectionSettingsProjectDataProvider,
    IUserEditorSettingsProjectDataProvider,
    IScriptureEditPermissionsProjectDataProvider,
    ICopyLimitProjectDataProvider,
    ICheckAggregatorService,
    ICheckRunner,
    IInventoryDataProvider,
    CheckDetails,
    CheckCreatorFunction,
    CheckResultsInvalidated,
    FindFocusSearchEvent,
    ResourceReferenceList,
    IRecentlyOpenedProjectsService,
    IFindHistoryDataProvider,
    QuotationRules,
    CopyrightNotice,
    ParatextProjectType,
  } from 'platform-scripture';

  export interface ProjectDataProviderInterfaces {
    'platformScripture.USFM_Book': IUSFMBookProjectDataProvider;
    'platformScripture.USFM_Chapter': IUSFMChapterProjectDataProvider;
    'platformScripture.USFM_Verse': IUSFMVerseProjectDataProvider;
    'platformScripture.USX_Book': IUSXBookProjectDataProvider;
    'platformScripture.USX_Chapter': IUSXChapterProjectDataProvider;
    'platformScripture.USX_Verse': IUSXVerseProjectDataProvider;
    'platformScripture.USJ_Book': IUSJBookProjectDataProvider;
    'platformScripture.USJ_Chapter': IUSJChapterProjectDataProvider;
    'platformScripture.USJ_Verse': IUSJVerseProjectDataProvider;
    'platformScripture.PlainText_Verse': IPlainTextVerseProjectDataProvider;
    'platformScripture.MarkerNames': IMarkerNamesProjectDataProvider;
    'platformScripture.StyleInfo': IStyleInfoProjectDataProvider;
    /** @experimental */
    'platformScripture.Versification': IVersificationProjectDataProvider;
    /** @experimental */
    'platformScripture.Pt9Interlinear': IPt9InterlinearProjectDataProvider;
    'platformScripture.findInScripture': IFindInScriptureProjectDataProvider;
    'platformScripture.replaceWithUsfm': IReplaceWithUsfmProjectDataProvider;
    'platformScripture.textConnectionSettings': ITextConnectionSettingsProjectDataProvider;
    'platformScripture.userEditorSettings': IUserEditorSettingsProjectDataProvider;
    'platformScripture.scriptureEditPermissions': IScriptureEditPermissionsProjectDataProvider;
    'platformScripture.CopyLimit': ICopyLimitProjectDataProvider;
  }

  export interface DataProviders {
    /** Use this to work with checks that are running in any process */
    'platformScripture.checkAggregator': ICheckAggregatorService;
    /**
     * You should probably use 'platformScripture.checkAggregator' instead. This data provider only
     * includes checks registered with this one particular {@link ICheckRunner}. The aggregator
     * includes all checks registered with all {@link ICheckRunner} instances.
     */
    'platformScripture.extensionHostCheckRunner': ICheckRunner;
    /** Data provider for managing inventories and their options */
    'platformScripture.inventoryDataProvider': IInventoryDataProvider;
    /**
     * Service that maintains the list of projects most recently opened as a main project in the
     * Simple interface. See {@link IRecentlyOpenedProjectsService}.
     */
    'platformScripture.recentlyOpenedProjects': IRecentlyOpenedProjectsService;
    /** Data provider for the user's find search history and last search term */
    'platformScripture.findHistory': IFindHistoryDataProvider;
  }

  export interface CommandHandlers {
    /**
     * Register a new check so it is runnable. It will not produce any check results until
     * {@link ICheckRunner.enableCheck} is run by something else.
     *
     * Note this only works for checks that run inside the extension host. Checks that run in other
     * processes should implement a {@link ICheckRunner} data provider to be discovered.
     *
     * @param checkDetails Details that will apply to all checks created by `createCheck`
     * @param createCheck Function for creating a new check object
     * @returns Function to run to remove the check registration
     */
    'platformScripture.registerCheck': (
      checkDetails: CheckDetails,
      createCheck: CheckCreatorFunction,
    ) => Promise<UnsubscriberAsync>;

    'platformScripture.invalidateCheckResults': (details: CheckResultsInvalidated) => Promise<void>;

    /**
     * Open the characters inventory web view.
     *
     * @param webViewId Id of the triggering web view (e.g. the editor tab the command was invoked
     *   from) — not a project id. The project is resolved from it internally via
     *   `papi.webViews.getOpenWebViewDefinition`.
     * @returns Id of the newly opened characters inventory web view, or `undefined` if no web view
     *   id was provided, the web view has no project, or the project cannot be opened (see
     *   `ProjectMetadata.unsupportedReason`), in which case the user is told why. Nothing is opened
     *   in those cases. If the project's metadata lookup fails or takes over 1.5 seconds, the tool
     *   opens anyway and the backend refuses the project's text.
     */
    'platformScripture.openCharactersInventory': (
      webViewId?: string | undefined,
    ) => Promise<string | undefined>;

    /**
     * Open the repeated-words inventory web view.
     *
     * @param webViewId Id of the triggering web view (e.g. the editor tab the command was invoked
     *   from) — not a project id. The project is resolved from it internally via
     *   `papi.webViews.getOpenWebViewDefinition`.
     * @returns Id of the newly opened repeated-words inventory web view, or `undefined` if no web
     *   view id was provided, the web view has no project, or the project cannot be opened (see
     *   `ProjectMetadata.unsupportedReason`), in which case the user is told why. Nothing is opened
     *   in those cases. If the project's metadata lookup fails or takes over 1.5 seconds, the tool
     *   opens anyway and the backend refuses the project's text.
     */
    'platformScripture.openRepeatedWordsInventory': (
      webViewId?: string | undefined,
    ) => Promise<string | undefined>;

    /**
     * Open the markers inventory web view.
     *
     * @param webViewId Id of the triggering web view (e.g. the editor tab the command was invoked
     *   from) — not a project id. The project is resolved from it internally via
     *   `papi.webViews.getOpenWebViewDefinition`.
     * @returns Id of the newly opened markers inventory web view, or `undefined` if no web view id
     *   was provided, the web view has no project, or the project cannot be opened (see
     *   `ProjectMetadata.unsupportedReason`), in which case the user is told why. Nothing is opened
     *   in those cases. If the project's metadata lookup fails or takes over 1.5 seconds, the tool
     *   opens anyway and the backend refuses the project's text.
     */
    'platformScripture.openMarkersInventory': (
      webViewId?: string | undefined,
    ) => Promise<string | undefined>;

    /**
     * Open the punctuation inventory web view.
     *
     * @param webViewId Id of the triggering web view (e.g. the editor tab the command was invoked
     *   from) — not a project id. The project is resolved from it internally via
     *   `papi.webViews.getOpenWebViewDefinition`.
     * @returns Id of the newly opened punctuation inventory web view, or `undefined` if no web view
     *   id was provided, the web view has no project, or the project cannot be opened (see
     *   `ProjectMetadata.unsupportedReason`), in which case the user is told why. Nothing is opened
     *   in those cases. If the project's metadata lookup fails or takes over 1.5 seconds, the tool
     *   opens anyway and the backend refuses the project's text.
     */
    'platformScripture.openPunctuationInventory': (
      webViewId?: string | undefined,
    ) => Promise<string | undefined>;

    /**
     * Open the checks side panel for a scripture editor.
     *
     * In Power mode each call opens a Checks tab. When the editor is docked, the tab goes beside it
     * on its reading-end side (the right, or the left in a right-to-left UI): into the tab group
     * there when it can take it, otherwise into a new group. When the editor is floating or
     * maximized, the tab gets a new group at the reading-end edge of the dock. In Simple mode there
     * is one Checks tab, in the third (Resources & Tools) column: the first call adds it, and later
     * calls bring it to the front, re-pointing it first if it shows a different project or editor.
     *
     * @param editorWebViewId Id of the triggering editor's web view — not a project id. The
     *   editor's project and scroll group are resolved from it internally via
     *   `papi.webViews.getOpenWebViewDefinition`, and in Power mode the panel is placed relative to
     *   that editor tab.
     * @returns Id of the opened, re-pointed, or fronted checks side panel web view, or `undefined`
     *   if no editor web view id was provided, the web view has no project, or the project cannot
     *   be opened (see `ProjectMetadata.unsupportedReason`), in which case the user is told why.
     *   Nothing is opened in those cases. If the project's metadata lookup fails or takes over 1.5
     *   seconds, the tool opens anyway and the backend refuses the project's text.
     */
    'platformScripture.openChecksSidePanel': (
      editorWebViewId?: string | undefined,
    ) => Promise<string | undefined>;

    /**
     * Re-point an already-open checks side panel at a different project, so it checks that project
     * instead of the one it was opened for.
     *
     * Creates nothing: when no checks side panel is open this does nothing and returns `undefined`.
     * Use `platformScripture.openChecksSidePanel` to open one. Never brings the panel to the
     * front.
     *
     * @param projectId Id of the project the checks side panel should check from now on.
     * @param editorWebViewId Id of the editor web view the panel should act on: the one it focuses,
     *   and whose text it selects when a result is clicked. Pass this whenever the re-point
     *   accompanies a new or replaced editor, since a replaced editor tab mints a new id. Omit to
     *   leave the id the panel already holds untouched.
     * @returns Id of the checks side panel web view, or `undefined` if none was open or the
     *   re-point did not take.
     */
    'platformScripture.updateChecksSidePanelProject': (
      projectId: string,
      editorWebViewId?: string | undefined,
    ) => Promise<string | undefined>;

    /**
     * Open the Find / Replace UI for a project, bringing it to the front. Reuses an existing find
     * web view rather than opening a new one when possible, reloading it when the resolved project,
     * the project's editability, or the triggering editor differs from what the existing web view
     * holds, or when there is text to pre-fill.
     *
     * When no project can be resolved — no editor web view id was passed, or the one passed holds
     * no project — this opens nothing and creates nothing, but still brings an already-open find
     * web view to the front unchanged, so that in Simple mode (where Find is a permanent tab)
     * invoking Find always lands on that tab rather than appearing to do nothing.
     *
     * Every path that fronts a find web view also puts the caret in its search box, so an invoke
     * leaves the user able to type immediately. Bringing a tab to the front focuses the web view's
     * iframe but lands on its `body`, which is why this is done explicitly rather than left to the
     * docking framework.
     *
     * @param editorWebViewId Id of the triggering editor's web view — not a project id. The
     *   project, scroll group, and editability for the Find / Replace UI are resolved from it
     *   internally via `papi.webViews.getOpenWebViewDefinition`.
     * @param selectedText Text to pre-fill the search box with (e.g. the editor's current selection
     *   when invoked via Ctrl+F). Pass `undefined` to open without a pre-filled search.
     * @param sourceProjectId Explicit project/resource id to search, overriding the project
     *   resolved from `editorWebViewId`. Passed by resource panels (model text, Bible texts,
     *   commentaries) whose displayed resource differs from the tab's own project.
     * @returns Id of the find web view — newly opened, reloaded, or (when no project could be
     *   resolved) the existing one brought to front — or `undefined` when no project could be
     *   resolved and no find web view was open.
     */
    'platformScripture.openFind': (
      editorWebViewId?: string | undefined,
      selectedText?: string | undefined,
      sourceProjectId?: string | undefined,
    ) => Promise<string | undefined>;

    /**
     * Re-point an already-open Find / Replace web view at a different project, so it searches that
     * project instead of the one it was opened for. Clears any pre-filled search text restrictions
     * tied to the previous project's results by rebuilding the web view.
     *
     * Creates nothing: when no Find web view is open this does nothing and returns `undefined`. Use
     * `platformScripture.openFind` to open one.
     *
     * Editability is not a parameter here: the Find web view reads `platform.isEditable` for
     * whichever project it is bound to and withholds Replace / Replace All on its own. Re-pointing
     * at a published resource therefore leaves the text searchable with the replace controls
     * withheld, rather than offering replacements the project would reject.
     *
     * @param projectId Id of the project the Find / Replace UI should search from now on.
     * @param editorWebViewId Id of the editor web view Find should act on: the one it focuses, and
     *   whose text it selects and highlights when a result is clicked. Pass this whenever the
     *   re-point accompanies a new or replaced editor, since a replaced editor tab mints a new id
     *   and Find silently skips those actions once the id it holds no longer resolves. Omit to
     *   leave the id Find already holds untouched.
     * @returns Id of the re-pointed find web view, or `undefined` if no find web view was open.
     */
    'platformScripture.updateFindProject': (
      projectId: string,
      editorWebViewId?: string | undefined,
    ) => Promise<string | undefined>;

    /**
     * Open the Markers Checklist web view.
     *
     * @param webViewId Id of the triggering web view (e.g. the editor tab the command was invoked
     *   from) — not a project id. The target project is resolved from it internally via
     *   `papi.webViews.getOpenWebViewDefinition`.
     * @returns Id of the opened markers checklist web view, or `undefined` if no web view id was
     *   provided, the web view has no project, or the project cannot be opened (see
     *   `ProjectMetadata.unsupportedReason`), in which case the user is told why. Nothing is opened
     *   in those cases. If the project's metadata lookup fails or takes over 1.5 seconds, the tool
     *   opens anyway and the backend refuses the project's text. Also `undefined` if the provider
     *   did not create one.
     * @experimental
     */
    'platformScripture.openMarkersChecklist': (
      webViewId?: string | undefined,
    ) => Promise<string | undefined>;

    /**
     * Open the Marker Settings dialog for the Markers Checklist. Wired as a stub in UI-PKG-001 and
     * replaced with the real dialog launcher in UI-PKG-003.
     *
     * @experimental
     */
    'platformScripture.openMarkersChecklistSettings': () => Promise<void>;

    /**
     * Open the unified Manage Books dialog (FN-008, 2026-05-01) as a centered floating window. The
     * dialog supports View / Create / Delete / Copy / Import action modes and an inline
     * book-chooser grid. Only one Manage Books dialog is open at a time (FN-003): if one is already
     * open, it is reloaded with the newly resolved project and brought to front instead of opening
     * a second window.
     *
     * @param webViewIdOrProjectId Either an editor's `webViewId` (when invoked from a
     *   scripture-editor menu) or a literal project id (when invoked from the main menu or from
     *   another extension). The handler probes the value with
     *   `papi.webViews.getOpenWebViewDefinition` — if it resolves to a web view with a project, the
     *   dialog opens pre-targeted at that project; otherwise the value itself is treated as the
     *   project id. Omit to open the dialog with the project picker visible.
     * @param intent Pass `'createMissingBook'` to open the dialog on its Create-books section with
     *   the calling editor's current book pre-selected, instead of the default view.
     * @returns Id of the Manage Books web view — the existing one if reused, or a newly opened one
     *   — or `undefined` if the project cannot be opened (see `ProjectMetadata.unsupportedReason`;
     *   the user is told why and nothing is opened) or the provider did not create one. If the
     *   project's metadata lookup fails or takes over 1.5 seconds, the tool opens anyway and the
     *   backend refuses the project's text.
     * @experimental
     */
    'platformScripture.openManageBooks': (
      webViewIdOrProjectId?: string,
      intent?: 'createMissingBook',
    ) => Promise<string | undefined>;

    /**
     * Converts a Scripture reference from a source project's versification into a target project's
     * versification. If the source frame is unknown (`undefined` sourceProjectId) the reference is
     * returned unchanged. Best-effort and display-oriented: if a NAMED project's versification
     * cannot be resolved (e.g. not a Scripture project, or still loading) or the mapping fails,
     * this rejects rather than returning the reference unchanged — callers should fall back to the
     * raw reference and should NOT cache the failure (it may be transient). Unmapped verses are
     * returned unchanged; segments are preserved.
     *
     * @param verseRef The Scripture reference to convert
     * @param sourceProjectId Project whose versification `verseRef` is currently expressed in. Pass
     *   `undefined` when the source frame is unknown, in which case the reference is returned
     *   unchanged (it is NOT assumed to be canonical English)
     * @param targetProjectId Project into whose versification to convert the reference
     * @returns The reference converted into `targetProjectId`'s versification (unchanged when the
     *   source frame is unknown)
     * @throws If a named project's versification cannot be resolved or the mapping fails — callers
     *   fall back to the raw reference without caching
     * @experimental
     */
    'platformScripture.mapVerseRefBetweenProjects': (
      verseRef: SerializedVerseRef,
      sourceProjectId: string | undefined,
      targetProjectId: string,
    ) => Promise<SerializedVerseRef>;
  }

  export interface ProjectSettingTypes {
    /**
     * Which versification scheme this Scripture project uses
     *
     * WARNING: This setting is an example and needs to be updated to support proper versification
     * specification! For the moment, it simply corresponds to
     * [`ScrVersType`](https://github.com/sillsdev/libpalaso/blob/master/SIL.Scripture/Versification.cs#L1340),
     * but this is not correct and full design.
     */
    'platformScripture.versification': number;
    /**
     * Which books are present in this Scripture project. Represented as a string with 0 or 1 for
     * each possible book by [standardized book
     * code](https://github.com/sillsdev/libpalaso/blob/master/SIL.Scripture/Canon.cs#L226) (123
     * characters long)
     *
     * @example
     * '100111000000000000110000001000000000010111111111111111111111111111000000000000000000000000000000000000000000100000000000000'
     */
    'platformScripture.booksPresent': string;

    'platformScripture.validCharacters': string;

    'platformScripture.invalidCharacters': string;

    'platformScripture.repeatableWords': string;

    'platformScripture.nonRepeatableWords': string;

    'platformScripture.validPunctuation': string;

    'platformScripture.invalidPunctuation': string;

    /**
     * Content of the `[]` character class for base (word-forming) characters, derived from Paratext
     * 9's `CharacterCategorizer.BaseCharacterRegex`. This is a computed, read-only setting — it is
     * not stored in Settings.xml. Must be used in an ECMAScript regex with the `u` flag.
     */
    'platformScripture.baseCharacterClassRegex': string;

    /**
     * Content of the `[]` character class for diacritic (combining/modifier) characters, derived
     * from Paratext 9's `CharacterCategorizer.DiacriticCharacterRegex`. This is a computed,
     * read-only setting — it is not stored in Settings.xml. Must be used in an ECMAScript regex
     * with the `u` flag.
     */
    'platformScripture.diacriticCharacterClassRegex': string;

    /**
     * Full regex alternation pattern for word-medial characters (characters that can appear inside
     * a word but not at a boundary), derived from Paratext 9's
     * `CharacterCategorizer.WordMedialRegex`. This is a computed, read-only setting — it is not
     * stored in Settings.xml. May be an empty string for scripts with no word-medial characters.
     */
    'platformScripture.wordMedialCharacterRegex': string;

    /**
     * Full regex pattern matching one or more word-break characters, derived from Paratext 9's
     * `CharacterCategorizer.WordBreakRegex`. This is a computed, read-only setting — it is not
     * stored in Settings.xml.
     *
     * Defaults to `\s+` when the project has no custom word-break characters. For projects with
     * custom word-break characters the pattern is `(\s|char1|char2|...)+`, where each character is
     * regex-escaped.
     */
    'platformScripture.wordBreakRegex': string;

    /**
     * The letters of the project's alphabet, read the way Paratext pairs them from the character
     * lines of its language settings (`ScrLanguage.CharacterLines`, in the project's LDML file).
     * Each entry of the lines is one array, in the order written, split on `/` as Paratext's
     * `LanguageCharacters` splits it:
     *
     * - `[lower, upper]`, such as `['a', 'A']` or the multigraph `['ch', 'Ch']`: Paratext takes the
     *   second as the capital of the first, even where Unicode doesn't pair them. It pairs them
     *   only when both are single letters or both are multigraphs: `['ch', 'C']` pairs nothing.
     * - `[letter]`, such as `['ŋ']`: a letter with no case partner.
     *
     * An entry with more than two parts is kept as written; Paratext pairs no case in it. So check
     * an entry's length and parts before reading it as `[lower, upper]`. Empty when the language
     * has no character lines, or defines its sort order with ICU rules, since Paratext finds no
     * letters there. This is a computed, read-only setting — it is not stored in Settings.xml.
     *
     * @experimental
     */
    'platformScripture.letterPairs': string[][];

    /**
     * Translations/resources used as translation models. In the vast majority of projects there
     * will be only one model text; the list exists to support occasional exceptions. In contexts
     * where exactly one model text is required, the first item in the list is used.
     */
    'platformScripture.modelTexts': ResourceReferenceList;

    /** Projects and resources useful to team members as general translation references */
    'platformScripture.referencedProjectsAndResources': ResourceReferenceList;

    /**
     * The active tab in column 3 set by the project admin's shared layout. Empty string means no
     * admin preference is set.
     */
    'platformScripture.sharedLayoutDefaultTab': string;

    /**
     * Whether the project allows invisible characters to appear literally in USFM text. Corresponds
     * to `ScrText.Settings.AllowInvisibleChars` in Paratext 9.
     *
     * The invisible characters in question are:
     *
     * - U+200D Zero-width joiner
     * - U+2003 Em space
     * - U+2002 En space
     * - U+0020 Space
     * - U+00A0 No-break space (NBSP)
     * - U+202F Narrow no-break space
     * - U+2009 Thin space
     * - U+200A Hair space
     * - U+3000 Ideographic space
     * - U+200B Zero-width space
     * - U+200C Zero-width non-joiner
     * - U+2060 Word joiner
     * - U+200E Left-to-right mark
     * - U+200F Right-to-left mark
     *
     * When `false` (the Paratext default), Paratext replaces NBSP with a tilde (`~`) when writing
     * USFM. In that case, a `~` in USFM text represents a non-breaking space and should be treated
     * as whitespace during operations on the text such as find and replace.
     *
     * When `true`, invisible characters are preserved literally in USFM. A `~` is then a literal
     * tilde character, not a whitespace substitute.
     */
    'platformScripture.allowInvisibleCharacters': boolean;

    /**
     * Whether the paragraph/verse structure of this project is protected from changes.
     *
     * A project Admin may define a structure for the translated scripture text or adopt the
     * structure of a model text to provide consistency and ensure the acceptability of the
     * published text. When `true`, team members other than the Admin cannot intentionally or
     * unintentionally change that structure. The Admin can set this to `false` to temporarily allow
     * structural changes when needed.
     *
     * Corresponds to the `StructureProtected` field in Paratext's `Settings.xml`.
     */
    'platformScripture.structureProtected': boolean;

    /**
     * The separator string inserted between chapter and verse numbers when formatting a Scripture
     * reference (e.g. the `:` in `Mt 1:3`). Corresponds to `ChapterVerseSeparator` in Paratext's
     * `Settings.xml`. Paratext's registered default is `.`.
     */
    'platformScripture.chapterVerseSeparator': string;

    /**
     * The separator string inserted between the start and end verse numbers of a verse range (e.g.
     * the `-` in `Mt 1:3-5`). Corresponds to `RangeIndicator` in Paratext's `Settings.xml` (the
     * Paratext 9 C# property is named `VerseRangeSeparator`, but the underlying Settings.xml tag is
     * `RangeIndicator`).
     */
    'platformScripture.verseRangeSeparator': string;

    /**
     * The default caller character assigned to newly inserted footnotes (`\f`). Corresponds to
     * `DefaultFootnoteCaller` in Paratext's `Settings.xml`.
     */
    'platformScripture.defaultFootnoteCaller': string;

    /**
     * The default caller character assigned to newly inserted cross-references (`\x`). Corresponds
     * to `DefaultCrossRefCaller` in Paratext's `Settings.xml`.
     */
    'platformScripture.defaultCrossRefCaller': string;

    /**
     * The auto-generated footnote caller sequence for the project's LANGUAGE: a space-separated
     * character-set string (e.g. `a b c ... z`), possibly empty. LANGUAGE-backed — Paratext 9
     * stores it as a writing-system character set (`ScrLanguage.FootnoteCallers`, Paratext repo,
     * ParatextData/Languages/ScrLanguage.cs:290-300), NOT a `Settings.xml` tag — and read-only
     * through the settings surface. Empty means "no sequence defined": consumers apply PT9's own
     * fallback of `a`–`z` (`UsfmXsltExtensions.GetNthCaller`).
     */
    'platformScripture.footnoteCallers': string;

    /**
     * The auto-generated cross-reference caller sequence for the project's LANGUAGE: a
     * space-separated character-set string, possibly empty. LANGUAGE-backed
     * (`ScrLanguage.CrossReferenceCallers`), NOT a `Settings.xml` tag, and read-only through the
     * settings surface. Empty means "no sequence defined": consumers apply PT9's own fallback of
     * `†` (ViewUsfmXhtmlConverter.cs:73-74).
     */
    'platformScripture.crossRefCallers': string;

    /**
     * The copyright notice to show when this project is opened: `restrictedLicense` only for
     * resources; `notification` for any project whose copyright starts with "Notification:";
     * otherwise `none`. Computed from its copyright, names and DBL id; read-only through the
     * settings surface.
     */
    'platformScripture.copyrightNotice': CopyrightNotice;

    /**
     * The project's Quotation rules (see {@link QuotationRules}), the settings of Paratext 9's
     * Quotation rules window. Not one Settings.xml key: each part is read and written through
     * Paratext's typed project settings, under Paratext 9's keys such as `Quotes`, `Continuer` and
     * `ContinueAt`.
     *
     * Reading gives the rules in effect: for a Study Bible Additions project, its base project's.
     * Under `recommended`, `quotationTypes.expected` and `quotationTypes.unexpected` are the types
     * Paratext works out, not lists the project stores. A project that stores no Quotation rules
     * reads an empty first level, as one that uses no quotation marks does, and `firstLevelStored`
     * tells them apart: false for the first, true for the second.
     *
     * Setting takes the whole object and writes every part in one save of Settings.xml, with one
     * setting update:
     *
     * - The marks, continuing marks, `continueAt` and spaces are stored as given: core doesn't apply
     *   the rules Paratext 9's window checks them against, so the caller must.
     * - The project stores an empty first level as `none`, meaning quotation marks are not used,
     *   where `firstLevelStored` is true. Where it is false, the first level is left unstored. So
     *   saving what a project never set up reads leaves it needing setup, and resetting the setting
     *   (which saves the registered default, what a project with nothing stored reads) takes the
     *   project back to never set up.
     * - Under `recommended`, no expected or unexpected types are saved, whatever the object holds,
     *   and any saved earlier are removed.
     * - The whole object is refused, and nothing written, if it is malformed: a part missing or null,
     *   other than three levels, an unknown `option`, a type name that is empty or holds a comma,
     *   or a control character in any part. A save that fails part way, for example because
     *   `Settings.xml` can't be written, leaves the rules as they were.
     * - It is refused while an automatic Send/Receive of the project is running; callers must handle
     *   that sync-blocked error. It is always refused on a published resource.
     * - It is refused on a Study Bible Additions project, whose Quotations check uses its base
     *   project's rules. That error's message is in English only, so a window should check
     *   `platformScripture.paratextProjectType` first and explain it in its own words.
     * - The setting update comes only from the project saved. A Study Bible Additions project that
     *   reads its base project's rules sends none when the base project's are saved, so read them
     *   again after such a save.
     * - After a save that changes only `spaces`, the Quotations check can keep using the old spaces
     *   until another part of the rules changes, because ParatextData rebuilds the quotation
     *   information it caches only when the marks or options change.
     * - Only a project administrator may save it; anyone else's save is refused. A window should
     *   still check `platform.isCurrentUserAdministrator` and be read-only for others.
     *
     * @experimental
     */
    'platformScripture.quotationRules': QuotationRules;

    /**
     * The project's Paratext project type, from the `TranslationInfo` field of `Settings.xml`: e.g.
     * `Standard`, `BackTranslation`, `Daughter`, or `Transliteration` (a manual transliteration).
     * See {@link ParatextProjectType}. A published project reports its underlying type (usually
     * `Standard`); use `platform.isPublished` to tell published projects apart. Read-only through
     * the settings surface.
     *
     * @experimental
     */
    'platformScripture.paratextProjectType': ParatextProjectType;

    /**
     * The project ID of the project this project is based on (e.g. the project a back translation
     * or daughter translates), as named in the `TranslationInfo` field of `Settings.xml`. Empty
     * string when the project's type has no base project (only derived types such as
     * `BackTranslation`, `Daughter`, and `Transliteration` have one), or when `TranslationInfo`
     * names the base only by its short name. The base project might not be available on this
     * machine. Read-only through the settings surface.
     *
     * This is the GUID alone. ParatextData's own "derived from" test (`IsDerivedFrom`, which
     * Paratext 9's interlinear setup uses) also requires the short name `TranslationInfo` stores to
     * match the base project's, so this setting can name a base project that Paratext 9 would not
     * count. When the base is installed as a published resource, its project ID can differ from
     * this value: ParatextData gives a published resource the stored GUID with a resource suffix.
     *
     * To list export destinations as Paratext 9's interlinear setup does, a consumer also leaves
     * out published projects (`platform.isPublished`) and, for a back translation with a model
     * text, projects in a different language from the model's. Paratext 9 compares only the
     * language part of the tag, so `en` matches `en-GB`. A consumer that writes to the project
     * should filter on `platform.isEditable` instead of `platform.isPublished`: it also leaves out
     * projects that can't be edited. All three are on `ProjectMetadata`, so narrowing the
     * candidates with one `getMetadataForAllProjects` call first saves reading these settings from
     * every project.
     *
     * @experimental
     */
    'platformScripture.paratextBaseProjectId': string;
  }

  export interface NetworkEvents {
    /** Emitted when check results are invalidated and subscribers should refresh their data. */
    checkResultsInvalidated: CheckResultsInvalidated;
    /**
     * Emitted by the tab menu when the user opens the markers-checklist settings. The web view
     * subscribes to flip its internal settings panel open.
     *
     * @experimental
     */
    'platformScripture.openMarkersChecklistSettings': undefined;
    /**
     * Emitted by `platformScripture.openFind` to ask one already-open Find web view to put the
     * caret in its search box, so that invoking Find lands the user somewhere they can type. Only
     * the Find web view whose id the payload names reacts.
     *
     * Not emitted when the invoke rebuilds the Find web view; that path carries the request in the
     * web view's own state instead, because an event would race the new web view's subscription.
     *
     * @experimental
     */
    'platformScripture.focusFindSearch': FindFocusSearchEvent;
  }
}
