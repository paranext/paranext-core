import { useCallback, useEffect, useMemo } from 'react';
import { useData, useLocalizedStrings, useSetting } from '@papi/frontend/react';
import papi, { logger } from '@papi/frontend';
import { WebViewProps } from '@papi/core';
import type {
  EncyclopediaArticleKey,
  EncyclopediaGroupsSelector,
  EncyclopediaInfo,
  ImageGroupsSelector,
  ImageSetInfo,
  LibraryDomainMeaningsSelector,
  LibraryEntryKey,
  LibraryEntryListSelector,
  LibraryLexicon,
  LibraryOccurrenceSelector,
  LibraryPackageInfo,
  LibraryVerseSelector,
  LibraryWordOccurrence,
  LibraryWordRequest,
  TextualNoteGroupsSelector,
  TextualNotesInfo,
} from 'platform-lexical-tools';
import { SerializedVerseRef } from '@sillsdev/scripture';
import { getErrorMessage, isPlatformError } from 'platform-bible-utils';
import { Library } from '../components/library/library.component';
import { DictionaryFallback } from './dictionary-fallback.component';
import { LIBRARY_LOCALIZED_STRING_KEYS } from '../utils/library-ui.utils';
import { DICTIONARY_TITLE_KEY } from '../utils/dictionary.utils';
import { toProjectScrRef, useSourceTextScrRef } from '../utils/use-source-text-scr-ref.hook';
import {
  LIBRARY_DATA_PROVIDER,
  readLibrary,
  toProject,
  toSourceText,
  warnConversionFailed,
} from '../utils/library-papi.utils';

/** Until the package info is read, assume the package is there, so no "not installed" flashes up */
const PACKAGE_INFO_WHILE_LOADING: LibraryPackageInfo = { isAvailable: true, lexicons: [] };

const NO_ENCYCLOPEDIA: EncyclopediaInfo = { isAvailable: false, handbooks: [] };

const NO_IMAGE_SET: ImageSetInfo = { isAvailable: false, imageCount: 0, mapCount: 0 };

const NO_TEXTUAL_NOTES: TextualNotesInfo = { isAvailable: false, noteCount: 0 };

const DEFAULT_INTERFACE_LANGUAGES = ['en'];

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

  const [encyclopediaInfoPossiblyError, , isLoadingEncyclopediaInfo] = useData(
    LIBRARY_DATA_PROVIDER,
  ).EncyclopediaInfo(undefined, NO_ENCYCLOPEDIA);
  const encyclopediaInfo: EncyclopediaInfo | undefined = useMemo(() => {
    if (isLoadingEncyclopediaInfo) return undefined;
    if (isPlatformError(encyclopediaInfoPossiblyError)) {
      logger.warn('Library: could not read the Encyclopedia info', encyclopediaInfoPossiblyError);
      return NO_ENCYCLOPEDIA;
    }
    return encyclopediaInfoPossiblyError;
  }, [encyclopediaInfoPossiblyError, isLoadingEncyclopediaInfo]);

  const [imageSetInfoPossiblyError, , isLoadingImageSetInfo] = useData(
    LIBRARY_DATA_PROVIDER,
  ).ImageSetInfo(undefined, NO_IMAGE_SET);
  const imageSetInfo: ImageSetInfo | undefined = useMemo(() => {
    if (isLoadingImageSetInfo) return undefined;
    if (isPlatformError(imageSetInfoPossiblyError)) {
      logger.warn('Library: could not read the Image set info', imageSetInfoPossiblyError);
      return NO_IMAGE_SET;
    }
    return imageSetInfoPossiblyError;
  }, [imageSetInfoPossiblyError, isLoadingImageSetInfo]);

  const [textualNotesInfoPossiblyError, , isLoadingTextualNotesInfo] = useData(
    LIBRARY_DATA_PROVIDER,
  ).TextualNotesInfo(undefined, NO_TEXTUAL_NOTES);
  const textualNotesInfo: TextualNotesInfo | undefined = useMemo(() => {
    if (isLoadingTextualNotesInfo) return undefined;
    if (isPlatformError(textualNotesInfoPossiblyError)) {
      logger.warn('Library: could not read the Textual notes info', textualNotesInfoPossiblyError);
      return NO_TEXTUAL_NOTES;
    }
    return textualNotesInfoPossiblyError;
  }, [textualNotesInfoPossiblyError, isLoadingTextualNotesInfo]);

  // The images' titles and descriptions are shown in the interface language when the image set has
  // them, else in English
  const [interfaceLanguagesPossiblyError] = useSetting(
    'platform.interfaceLanguage',
    DEFAULT_INTERFACE_LANGUAGES,
  );
  const languages = isPlatformError(interfaceLanguagesPossiblyError)
    ? DEFAULT_INTERFACE_LANGUAGES
    : interfaceLanguagesPossiblyError;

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
  const getEncyclopediaGroups = useCallback(
    (selector: EncyclopediaGroupsSelector) =>
      readLibrary((dp) => dp.getEncyclopediaGroups(selector), "the passage's articles"),
    [],
  );
  const getEncyclopediaContents = useCallback(
    (handbook: string) =>
      readLibrary((dp) => dp.getEncyclopediaContents({ handbook }), "a Handbook's contents"),
    [],
  );
  const getEncyclopediaArticle = useCallback(
    (key: EncyclopediaArticleKey) =>
      readLibrary((dp) => dp.getEncyclopediaArticle(key), 'an encyclopedia article'),
    [],
  );
  const getImageGroups = useCallback(
    (selector: ImageGroupsSelector) =>
      readLibrary((dp) => dp.getImageGroups(selector), "the passage's images"),
    [],
  );
  const getImageDetails = useCallback(
    (marbleImageId: string, imageLanguages: string[]) =>
      readLibrary(
        (dp) => dp.getImageDetails({ marbleImageId, languages: imageLanguages }),
        'an image',
      ),
    [],
  );
  const getTextualNoteGroups = useCallback(
    (selector: TextualNoteGroupsSelector) =>
      readLibrary((dp) => dp.getTextualNoteGroups(selector), "the passage's textual notes"),
    [],
  );
  const getTextualNote = useCallback(
    (noteId: string, noteLanguages: string[]) =>
      readLibrary(
        (dp) => dp.getTextualNote({ noteId, languages: noteLanguages }),
        'a textual note',
      ),
    [],
  );
  const getTextualNoteGuide = useCallback(
    (guideLanguages: string[]) =>
      readLibrary(
        (dp) => dp.getTextualNoteGuide({ languages: guideLanguages }),
        'the explanation of ratings and factors',
      ),
    [],
  );
  // Windows that show the Source text, such as Source Language Tools, point out the note's words
  const onPickNote = useCallback((noteId: string) => {
    readLibrary(
      (dataProvider) => dataProvider.setFocusedWords(undefined, { noteId }),
      "the note's words",
    ).catch(() => {});
  }, []);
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
        encyclopediaInfo={encyclopediaInfo}
        getEncyclopediaGroups={getEncyclopediaGroups}
        getEncyclopediaContents={getEncyclopediaContents}
        getEncyclopediaArticle={getEncyclopediaArticle}
        imageSetInfo={imageSetInfo}
        getImageGroups={getImageGroups}
        getImageDetails={getImageDetails}
        textualNotesInfo={textualNotesInfo}
        getTextualNoteGroups={getTextualNoteGroups}
        getTextualNote={getTextualNote}
        getTextualNoteGuide={getTextualNoteGuide}
        onPickNote={onPickNote}
        languages={languages}
        onSelectOccurrence={onSelectOccurrence}
      />
    </div>
  );
};
