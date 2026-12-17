import { useCallback, useEffect, useMemo } from 'react';
import { useData, useLocalizedStrings, useSetting } from '@papi/frontend/react';
import papi, { logger } from '@papi/frontend';
import { WebViewProps } from '@papi/core';
import type {
  ILibraryDataProvider,
  LibraryDomainMeaningsSelector,
  LibraryEntryKey,
  LibraryEntryListSelector,
  LibraryLexicon,
  LibraryOccurrenceSelector,
  LibraryPackageInfo,
  LibraryVerseSelector,
  LibraryWordOccurrence,
  LibraryWordRequest,
} from 'platform-lexical-tools';
import { SerializedVerseRef } from '@sillsdev/scripture';
import { getErrorMessage, isPlatformError } from 'platform-bible-utils';
import { Library } from '../components/library/library.component';
import { DictionaryFallback } from './dictionary-fallback.component';
import { LIBRARY_LOCALIZED_STRING_KEYS } from '../utils/library-ui.utils';
import { DICTIONARY_TITLE_KEY } from '../utils/dictionary.utils';
import {
  SOURCE_TEXT_VERSIFICATION,
  toProjectScrRef,
  UNSTAMPED_VERSIFICATION,
  useSourceTextScrRef,
} from '../utils/use-source-text-scr-ref.hook';

const LIBRARY_DATA_PROVIDER = 'platformLexicalTools.library';

/** Until the package info is read, assume the package is there, so no "not installed" flashes up */
const PACKAGE_INFO_WHILE_LOADING: LibraryPackageInfo = { isAvailable: true, lexicons: [] };

/**
 * Converts a reference from a project's versification into the Source text's, or from the one a
 * reference no project set is read in
 */
function toSourceText(scrRef: SerializedVerseRef, projectId: string | undefined) {
  if (!projectId)
    return papi.commands.sendCommand(
      'platformScripture.mapVerseRefBetweenVersifications',
      scrRef,
      UNSTAMPED_VERSIFICATION,
      SOURCE_TEXT_VERSIFICATION,
    );
  return papi.commands.sendCommand(
    'platformScripture.mapVerseRefFromProjectToVersification',
    scrRef,
    projectId,
    SOURCE_TEXT_VERSIFICATION,
  );
}

/**
 * Converts a reference from the Source text's versification into a project's, or into the one a
 * reference no project set is read in
 */
function toProject(scrRef: SerializedVerseRef, projectId: string | undefined) {
  if (!projectId)
    return papi.commands.sendCommand(
      'platformScripture.mapVerseRefBetweenVersifications',
      scrRef,
      SOURCE_TEXT_VERSIFICATION,
      UNSTAMPED_VERSIFICATION,
    );
  return papi.commands.sendCommand(
    'platformScripture.mapVerseRefFromVersificationToProject',
    scrRef,
    SOURCE_TEXT_VERSIFICATION,
    projectId,
  );
}

/** Logs a failed conversion; the Library then uses the verse numbers as they are */
function warnConversionFailed(message: string) {
  logger.warn(`Library: ${message}`);
}

/**
 * Runs one read on the Library's data provider.
 *
 * @param read - The read to run
 * @param description - What is being read, for the log if it fails
 */
async function readLibrary<T>(
  read: (dataProvider: ILibraryDataProvider) => Promise<T>,
  description: string,
): Promise<T> {
  try {
    const dataProvider = await papi.dataProviders.get(LIBRARY_DATA_PROVIDER);
    if (!dataProvider) throw new Error(`Could not get the ${LIBRARY_DATA_PROVIDER} data provider`);
    return await read(dataProvider);
  } catch (e) {
    logger.error(`Library: could not read ${description}: ${getErrorMessage(e)}`);
    throw e;
  }
}

/**
 * The Library tab (web view type `platformLexicalTools.dictionary`, kept from the Dictionary it
 * replaces). It wires the `platformLexicalTools.library` data provider to the `Library` component.
 */
globalThis.webViewComponent = function LibraryWebView({
  updateWebViewDefinition,
  useWebViewScrollGroupScrRef,
}: WebViewProps) {
  const [localizedStrings] = useLocalizedStrings(useMemo(() => LIBRARY_LOCALIZED_STRING_KEYS, []));
  const [scrRef, setScrRef, scrollGroupId, , sourceProjectId] = useWebViewScrollGroupScrRef();
  const sourceTextScrRef = useSourceTextScrRef(
    scrRef,
    sourceProjectId,
    toSourceText,
    warnConversionFailed,
  );
  const [interfaceModePossiblyError] = useSetting('platform.interfaceMode', 'simple');
  const isPowerMode =
    !isPlatformError(interfaceModePossiblyError) && interfaceModePossiblyError === 'power';

  // `main.ts` resolves the tooltip once, when the tab opens or reloads; this keeps it current when
  // the interface language changes. `useLocalizedStrings` gives each key back as itself while it
  // loads and on an error, so that is what "not resolved" looks like.
  useEffect(() => {
    const resolvedTooltip = localizedStrings[DICTIONARY_TITLE_KEY];
    if (resolvedTooltip === DICTIONARY_TITLE_KEY) return;
    updateWebViewDefinition({ tooltip: resolvedTooltip });
  }, [localizedStrings, updateWebViewDefinition]);

  const [packageInfoPossiblyError, , isLoadingPackageInfo] = useData(
    LIBRARY_DATA_PROVIDER,
  ).PackageInfo(undefined, PACKAGE_INFO_WHILE_LOADING);
  const packageInfo: LibraryPackageInfo = useMemo(() => {
    if (isPlatformError(packageInfoPossiblyError)) {
      logger.warn('Library: could not read the package info', packageInfoPossiblyError);
      return { isAvailable: false, lexicons: [] };
    }
    return packageInfoPossiblyError;
  }, [packageInfoPossiblyError]);

  // Words handed over with `platformLexicalTools.showWord` arrive through this subscription, which
  // keeps running while the tab is hidden; the Library opens the word's entry when it arrives.
  const [wordRequestPossiblyError, , isLoadingWordRequest] = useData(
    LIBRARY_DATA_PROVIDER,
  ).WordRequest(undefined, undefined);
  const wordRequest: LibraryWordRequest | undefined = isPlatformError(wordRequestPossiblyError)
    ? undefined
    : wordRequestPossiblyError;

  const getEntry = useCallback(
    (key: LibraryEntryKey) => readLibrary((dp) => dp.getEntry(key), 'an entry'),
    [],
  );
  const getEntryByLemma = useCallback(
    (lexicon: LibraryLexicon, lemma: string) =>
      readLibrary((dp) => dp.getEntryByLemma({ lexicon, lemma }), 'an entry by lemma'),
    [],
  );
  const getEntryList = useCallback(
    (selector: LibraryEntryListSelector) =>
      readLibrary((dp) => dp.getEntryList(selector), 'the list of entries'),
    [],
  );
  const getVerseEntries = useCallback(
    (selector: LibraryVerseSelector) =>
      readLibrary((dp) => dp.getVerseEntries(selector), "the verse's entries"),
    [],
  );
  const getWordTarget = useCallback(
    (occurrence: LibraryWordOccurrence) =>
      readLibrary((dp) => dp.getWordTarget(occurrence), "a word's entry"),
    [],
  );
  // An occurrence is numbered as the Source text numbers it. It goes to the scroll group in the
  // numbering of the project that set the group's reference, stamped with that project, so every
  // view that follows the group converts it correctly. `setScrRef` would stamp the Library itself,
  // which has no project and so no versification.
  const getDomains = useCallback(
    (lexicon: LibraryLexicon) => readLibrary((dp) => dp.getDomains({ lexicon }), 'the domains'),
    [],
  );
  const getDomainMeanings = useCallback(
    (selector: LibraryDomainMeaningsSelector) =>
      readLibrary((dp) => dp.getDomainMeanings(selector), "a domain's meanings"),
    [],
  );
  const onSelectOccurrence = useCallback(
    (sourceTextVerseRef: SerializedVerseRef, occurrence?: LibraryOccurrenceSelector) => {
      // Windows that show the Source text, such as Source Language Tools, point out the
      // occurrence's words; a failure there must not stop the move to the verse
      if (occurrence)
        readLibrary(
          (dataProvider) => dataProvider.setFocusedWords(undefined, occurrence),
          "the occurrence's words",
        ).catch(() => {});
      const goToOccurrence = async () => {
        const projectScrRef = await toProjectScrRef(
          sourceTextVerseRef,
          sourceProjectId,
          toProject,
          warnConversionFailed,
        );
        if (!projectScrRef) {
          setScrRef(sourceTextVerseRef);
          return;
        }
        if (scrollGroupId === undefined || !sourceProjectId) {
          setScrRef(projectScrRef);
          return;
        }
        await papi.scrollGroups.setScrRef(scrollGroupId, projectScrRef, sourceProjectId);
      };
      goToOccurrence().catch((e) =>
        logger.warn(`Library: could not go to the occurrence: ${getErrorMessage(e)}`),
      );
    },
    [scrollGroupId, sourceProjectId, setScrRef],
  );

  // Without the Dictionary package (a build that did not download it), the Dictionary it replaces
  // is shown instead, over `lexical.db`
  if (!isLoadingPackageInfo && !packageInfo.isAvailable)
    return <DictionaryFallback scrRef={scrRef} setScrRef={setScrRef} />;

  return (
    // The window's own height, so the tabs and toolbar stay in place and only the content below
    // them scrolls
    <div className="tw:h-screen">
      <Library
        localizedStrings={localizedStrings}
        scrRef={scrRef}
        sourceTextScrRef={sourceTextScrRef}
        isPowerMode={isPowerMode}
        packageInfo={packageInfo}
        wordRequest={wordRequest}
        isReady={!isLoadingPackageInfo && !isLoadingWordRequest}
        getEntry={getEntry}
        getEntryByLemma={getEntryByLemma}
        getEntryList={getEntryList}
        getVerseEntries={getVerseEntries}
        getWordTarget={getWordTarget}
        getDomains={getDomains}
        getDomainMeanings={getDomainMeanings}
        onSelectOccurrence={onSelectOccurrence}
      />
    </div>
  );
};
