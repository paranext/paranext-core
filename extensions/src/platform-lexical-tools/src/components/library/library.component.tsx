import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  ImageSetKind,
  TextualNote,
  TextualNoteGroups,
  TextualNoteGroupsSelector,
  TextualNoteGuide,
  TextualNotesInfo,
  LibraryDomainKey,
  LibraryDomainMeanings,
  LibraryDomainMeaningsSelector,
  LibraryDomainSummary,
  LibraryEntry,
  LibraryEntryKey,
  LibraryEntryList as LibraryEntryListPage,
  LibraryEntryListSelector,
  LibraryEntrySummary,
  LibraryLexicon,
  LibraryPackageInfo,
  LibraryVerseSelector,
  LibraryWordOccurrence,
  LibraryWordRequest,
  LibraryWordTarget,
  LibraryFocusRequest,
} from 'platform-lexical-tools';
import { Canon, SerializedVerseRef } from '@sillsdev/scripture';
import {
  Button,
  DisabledActionTooltip,
  SearchBar,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  ToggleGroup,
  ToggleGroupItem,
} from 'platform-bible-react';
import { formatScrRef, LanguageStrings } from 'platform-bible-utils';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { LibraryEntryView } from './library-entry.component';
import { LibraryEntryList } from './library-entry-list.component';
import {
  INITIAL_DOMAIN_LIST_OPEN_STATE,
  LibraryDomainList,
  LibraryDomainListOpenState,
  LibraryDomainMeaningList,
} from './library-domains.component';
import type { LibraryHighlight } from './library-meaning.component';
import { EncyclopediaContents, EncyclopediaPassage } from './encyclopedia-tab.component';
import { EncyclopediaArticleView } from './encyclopedia-article.component';
import { ImageDetailsView, ImagePassage } from './image-set-tab.component';
import { ImageSetTabState, useImageSetTab } from './use-image-set-tab.hook';
import { NoteDetailsView, NoteGuideView, NotePassage } from './textual-notes-tab.component';
import { useTextualNotesTab } from './use-textual-notes-tab.hook';
import {
  canGoBack,
  canGoForward,
  createHistory,
  currentView,
  goBack,
  goForward,
  LibraryHistory,
  pushView,
  replaceView,
} from '../../utils/library-history.utils';
import { libraryString, LibraryStringName } from '../../utils/library-ui.utils';

const LIST_PAGE_SIZE = 100;

/** What the Encyclopedia tab shows; its own Back and Forward move between these */
export type EncyclopediaView =
  | { kind: 'contents' }
  | { kind: 'passage' }
  | { kind: 'article'; key: EncyclopediaArticleKey };

/** What the Dictionary tab shows; Back and Forward move between these */
export type LibraryView =
  /** Opened without a word: about to show the first entry of the verse, or of the dictionary */
  | { kind: 'start' }
  | { kind: 'verse' }
  /** With `domain` when opened from a domain's list, to point out the meanings in that domain */
  | { kind: 'entry'; key: LibraryEntryKey; highlight?: LibraryHighlight; domain?: LibraryDomainKey }
  | { kind: 'noEntry'; lemma: string }
  /**
   * The entries that match a search: by default all entries of a lexicon, or those whose lemma
   * starts with `filter`, and with `domain` only the lexical meanings in that domain
   */
  | {
      kind: 'list';
      lexicon: LibraryLexicon;
      filter: string;
      start: number;
      domain?: LibraryDomainKey;
    }
  /** Every domain of a lexicon, to pick one from */
  | { kind: 'domains'; lexicon: LibraryLexicon; filter: string };

/** Tabs that are planned but not available yet, shown greyed out */
const LATER_TABS: LibraryStringName[] = ['tab_videos', 'tab_articles'];

export type LibraryProps = {
  localizedStrings: LanguageStrings;
  /** The verse the Library follows (the scroll group's), numbered as the user's project numbers it */
  scrRef: SerializedVerseRef;
  /**
   * The same verse in the Source text's versification, which the dictionary uses (Psalm 19:3 in
   * English is 19:4 in Hebrew). `undefined` until it has been converted.
   */
  sourceTextScrRef: SerializedVerseRef | undefined;
  /** What the Dictionary package offers; `undefined` while it is being read */
  packageInfo: LibraryPackageInfo | undefined;
  /** The word most recently handed over, once it has been read */
  wordRequest: LibraryWordRequest | undefined;
  /** False until `packageInfo` and `wordRequest` have been read */
  isReady: boolean;
  getEntry: (key: LibraryEntryKey) => Promise<LibraryEntry | undefined>;
  getEntryByLemma: (lexicon: LibraryLexicon, lemma: string) => Promise<LibraryEntryKey | undefined>;
  getEntryList: (selector: LibraryEntryListSelector) => Promise<LibraryEntryListPage>;
  getVerseEntries: (selector: LibraryVerseSelector) => Promise<LibraryEntrySummary[]>;
  getWordTarget: (occurrence: LibraryWordOccurrence) => Promise<LibraryWordTarget | undefined>;
  getDomains: (lexicon: LibraryLexicon) => Promise<LibraryDomainSummary[]>;
  getDomainMeanings: (selector: LibraryDomainMeaningsSelector) => Promise<LibraryDomainMeanings>;
  /** What the Encyclopedia package offers; `undefined` while it is being read */
  encyclopediaInfo: EncyclopediaInfo | undefined;
  getEncyclopediaGroups: (selector: EncyclopediaGroupsSelector) => Promise<EncyclopediaGroups>;
  getEncyclopediaContents: (handbook: string) => Promise<EncyclopediaContentsItem[]>;
  getEncyclopediaArticle: (key: EncyclopediaArticleKey) => Promise<EncyclopediaArticle | undefined>;
  /** What the Image set package offers; `undefined` while it is being read */
  imageSetInfo: ImageSetInfo | undefined;
  getImageGroups: (selector: ImageGroupsSelector) => Promise<ImageGroups>;
  getImageDetails: (
    marbleImageId: string,
    languages: string[],
  ) => Promise<ImageDetails | undefined>;
  /** What the Textual notes package offers; `undefined` while it is being read */
  textualNotesInfo: TextualNotesInfo | undefined;
  getTextualNoteGroups: (selector: TextualNoteGroupsSelector) => Promise<TextualNoteGroups>;
  getTextualNote: (noteId: string, languages: string[]) => Promise<TextualNote | undefined>;
  getTextualNoteGuide: (languages: string[]) => Promise<TextualNoteGuide | undefined>;
  /** Tells the windows that show the Source text to point out a Textual note's words */
  onPickNote: (noteId: string) => void;
  /** The interface languages, most preferred first, for the images' and notes' texts */
  languages: string[];
  /**
   * Goes to a verse. For a verse in an entry's occurrence list or a verse link in a Handbook
   * article, also names what was picked, so its words can be pointed out
   */
  onSelectOccurrence: (verseRef: SerializedVerseRef, focus?: LibraryFocusRequest) => void;
};

function isLibraryLexicon(value: string): value is LibraryLexicon {
  return value === 'SDBH' || value === 'SDBG';
}

/** The dictionary of a book: SDBH for the Old Testament, SDBG otherwise */
function lexiconForBook(book: string): LibraryLexicon {
  return Canon.isBookOT(book) ? 'SDBH' : 'SDBG';
}

function toTargetView(target: LibraryWordTarget): LibraryView {
  const { lexicon, entryId, lexicalMeaningId, contextualMeaningId } = target;
  return {
    kind: 'entry',
    key: { lexicon, entryId },
    highlight: lexicalMeaningId ? { lexicalMeaningId, contextualMeaningId } : undefined,
  };
}

type LibraryTab = 'dictionary' | 'encyclopedia' | ImageSetKind | 'textualNotes';

function isLibraryTab(value: string): value is LibraryTab {
  return ['dictionary', 'encyclopedia', 'images', 'maps', 'textualNotes'].includes(value);
}

/**
 * The Library: a tab per kind of resource, of which the Dictionary, the Encyclopedia, Images, Maps
 * and Textual notes work so far. Textual notes lists the HOTTP notes on the clicked word and the
 * passage (Old Testament only), shows one in full (Details), and explains its ratings and factors.
 * Images and Maps list the open images and maps of the MARBLE image set linked to the word and the
 * passage, and show one in full (Details). The Encyclopedia shows a Handbook's contents, the
 * Handbook articles linked to the word and the passage, or an article in full (Details), with its
 * own Back and Forward. The Dictionary shows one entry at a time, the entries of the current verse,
 * or all entries alphabetically, and Back and Forward move between what it has shown. The
 * dictionary is read in the Source text's versification (`sourceTextScrRef`); the reference is
 * shown as the user numbers it (`scrRef`).
 */
export function Library({
  localizedStrings,
  scrRef,
  sourceTextScrRef,
  packageInfo,
  wordRequest,
  isReady,
  getEntry,
  getEntryByLemma,
  getEntryList,
  getVerseEntries,
  getWordTarget,
  getDomains,
  getDomainMeanings,
  encyclopediaInfo,
  getEncyclopediaGroups,
  getEncyclopediaContents,
  getEncyclopediaArticle,
  imageSetInfo,
  getImageGroups,
  getImageDetails,
  textualNotesInfo,
  getTextualNoteGroups,
  getTextualNote,
  getTextualNoteGuide,
  onPickNote,
  languages,
  onSelectOccurrence,
}: LibraryProps) {
  const [activeTab, setActiveTab] = useState<LibraryTab>('dictionary');
  const [history, setHistory] = useState<LibraryHistory<LibraryView>>(() =>
    createHistory<LibraryView>({ kind: 'start' }),
  );
  const view = currentView(history);
  const [hasLoadError, setHasLoadError] = useState(false);
  const reportLoadError = useCallback(() => setHasLoadError(true), []);
  const show = useCallback((next: LibraryView) => {
    setHasLoadError(false);
    setHistory((previous) => pushView(previous, next));
  }, []);
  const replace = useCallback((next: LibraryView) => {
    setHasLoadError(false);
    setHistory((previous) => replaceView(previous, next));
  }, []);

  // The dictionary's numbering. Until the verse is converted, the book (which picks SDBH or SDBG)
  // comes from `scrRef`, which is there from the start.
  const book = sourceTextScrRef?.book ?? scrRef.book;
  const chapter = sourceTextScrRef?.chapterNum;
  const verse = sourceTextScrRef?.verseNum;
  const focusVerse = useMemo(
    () => (chapter === undefined || verse === undefined ? undefined : { book, chapter, verse }),
    [book, chapter, verse],
  );

  // --- The current verse's entries: listed in the "This verse" view and counted on the tab. The
  // query is cheap and data-driven, so it runs whether or not the tab is visible.
  const [verseEntries, setVerseEntries] = useState<LibraryEntrySummary[] | undefined>(undefined);
  useEffect(() => {
    setVerseEntries(undefined);
    if (chapter === undefined || verse === undefined) return undefined;
    let isCurrent = true;
    const load = async () => {
      let entries: LibraryEntrySummary[] = [];
      try {
        entries = await getVerseEntries({ book, chapter, verse });
      } catch {
        // Logged by the reader; the verse shows no entries
      }
      if (isCurrent) setVerseEntries(entries);
    };
    load();
    return () => {
      isCurrent = false;
    };
  }, [book, chapter, verse, getVerseEntries]);

  // --- A word handed over from another window opens its entry, each request once
  const lastHandledRequestRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!wordRequest || lastHandledRequestRef.current === wordRequest.requestNumber) return;
    lastHandledRequestRef.current = wordRequest.requestNumber;
    const { occurrence } = wordRequest;
    const open = async () => {
      try {
        const target = await getWordTarget(occurrence);
        show(target ? toTargetView(target) : { kind: 'noEntry', lemma: occurrence.lemma });
      } catch {
        reportLoadError();
      }
    };
    open();
  }, [wordRequest, getWordTarget, show, reportLoadError]);

  // --- Opened without a word: the first entry of the verse, or else of the dictionary
  useEffect(() => {
    if (view.kind !== 'start' || !isReady || wordRequest || !packageInfo?.isAvailable) return;
    if (verseEntries === undefined) return;
    const [first] = verseEntries;
    if (first) {
      replace({ kind: 'entry', key: { lexicon: first.lexicon, entryId: first.entryId } });
      return;
    }
    const openFirstEntry = async () => {
      try {
        const page = await getEntryList({ lexicon: lexiconForBook(book), count: 1 });
        const [firstEntry] = page.entries;
        replace(
          firstEntry
            ? { kind: 'entry', key: { lexicon: firstEntry.lexicon, entryId: firstEntry.entryId } }
            : { kind: 'verse' },
        );
      } catch {
        reportLoadError();
      }
    };
    openFirstEntry();
  }, [
    view.kind,
    isReady,
    wordRequest,
    packageInfo,
    verseEntries,
    book,
    getEntryList,
    replace,
    reportLoadError,
  ]);

  // --- The entry being shown. Its key is a new object in each view, so the effect depends on the
  // key's parts, which say whether the entry changed.
  const [entry, setEntry] = useState<LibraryEntry | undefined>(undefined);
  const entryLexicon = view.kind === 'entry' ? view.key.lexicon : undefined;
  const entryId = view.kind === 'entry' ? view.key.entryId : undefined;
  useEffect(() => {
    if (!entryLexicon || !entryId) return undefined;
    let isCurrent = true;
    setEntry(undefined);
    const load = async () => {
      try {
        const loaded = await getEntry({ lexicon: entryLexicon, entryId });
        if (isCurrent) setEntry(loaded);
      } catch {
        if (isCurrent) reportLoadError();
      }
    };
    load();
    return () => {
      isCurrent = false;
    };
  }, [entryLexicon, entryId, getEntry, reportLoadError]);

  // --- A page of the alphabetical list
  const [listPage, setListPage] = useState<LibraryEntryListPage | undefined>(undefined);
  const listLexicon = view.kind === 'list' && !view.domain ? view.lexicon : undefined;
  const listFilter = view.kind === 'list' ? view.filter : '';
  const listStart = view.kind === 'list' ? view.start : 0;
  useEffect(() => {
    if (!listLexicon) return undefined;
    let isCurrent = true;
    const load = async () => {
      try {
        const page = await getEntryList({
          lexicon: listLexicon,
          filter: listFilter,
          start: listStart,
          count: LIST_PAGE_SIZE,
        });
        if (isCurrent) setListPage(page);
      } catch {
        if (isCurrent) reportLoadError();
      }
    };
    load();
    return () => {
      isCurrent = false;
    };
  }, [listLexicon, listFilter, listStart, getEntryList, reportLoadError]);

  // --- A lexicon's domains, read once per lexicon: the list does not change while the tab is open
  const [domainsByLexicon, setDomainsByLexicon] = useState<
    Partial<Record<LibraryLexicon, LibraryDomainSummary[]>>
  >({});
  const domainsLexicon = view.kind === 'domains' ? view.lexicon : undefined;
  const areDomainsLoaded = domainsLexicon !== undefined && domainsLexicon in domainsByLexicon;
  useEffect(() => {
    if (!domainsLexicon || areDomainsLoaded) return undefined;
    let isCurrent = true;
    const load = async () => {
      try {
        const domains = await getDomains(domainsLexicon);
        if (isCurrent) setDomainsByLexicon((loaded) => ({ ...loaded, [domainsLexicon]: domains }));
      } catch {
        if (isCurrent) reportLoadError();
      }
    };
    load();
    return () => {
      isCurrent = false;
    };
  }, [domainsLexicon, areDomainsLoaded, getDomains, reportLoadError]);

  // --- A page of the meanings in a domain. The domain is a new object in each view, so the effect
  // depends on its parts.
  const [domainPage, setDomainPage] = useState<LibraryDomainMeanings | undefined>(undefined);
  const [domainListOpenState, setDomainListOpenState] = useState<{
    [lexicon in LibraryLexicon]: LibraryDomainListOpenState;
  }>({ SDBH: INITIAL_DOMAIN_LIST_OPEN_STATE, SDBG: INITIAL_DOMAIN_LIST_OPEN_STATE });
  const listDomain = view.kind === 'list' ? view.domain : undefined;
  const domainLexicon = listDomain?.lexicon;
  const domainKind = listDomain?.kind;
  const domainCode = listDomain?.code ?? '';
  const domainLabel = listDomain?.label ?? '';
  const domainFilter = listDomain ? listFilter : '';
  const domainStart = listDomain ? listStart : 0;
  useEffect(() => {
    if (!domainLexicon || !domainKind) return undefined;
    let isCurrent = true;
    setDomainPage(undefined);
    const load = async () => {
      try {
        const page = await getDomainMeanings({
          lexicon: domainLexicon,
          kind: domainKind,
          code: domainCode,
          label: domainLabel,
          ...(domainFilter && { filter: domainFilter }),
          start: domainStart,
          count: LIST_PAGE_SIZE,
        });
        if (isCurrent) setDomainPage(page);
      } catch {
        if (isCurrent) reportLoadError();
      }
    };
    load();
    return () => {
      isCurrent = false;
    };
  }, [
    domainLexicon,
    domainKind,
    domainCode,
    domainLabel,
    domainFilter,
    domainStart,
    getDomainMeanings,
    reportLoadError,
  ]);

  const openDomain = useCallback(
    (domain: LibraryDomainKey) =>
      show({ kind: 'list', lexicon: domain.lexicon, filter: '', start: 0, domain }),
    [show],
  );

  const openEntryByLemma = useCallback(
    async (dictionaryId: string, lemma: string) => {
      if (!isLibraryLexicon(dictionaryId)) return false;
      const key = await getEntryByLemma(dictionaryId, lemma);
      if (!key) return false;
      show({ kind: 'entry', key });
      return true;
    },
    [getEntryByLemma, show],
  );
  const openEntry = useCallback((key: LibraryEntryKey) => show({ kind: 'entry', key }), [show]);

  // --- The Encyclopedia's articles for the entry in the Dictionary tab and the current verse,
  // counted on the tab. Like the verse's entries, they are read whether or not the tab is visible.
  const isEncyclopediaAvailable = encyclopediaInfo?.isAvailable ?? false;
  const [encyclopediaGroups, setEncyclopediaGroups] = useState<EncyclopediaGroups | undefined>(
    undefined,
  );
  useEffect(() => {
    setEncyclopediaGroups(undefined);
    if (!isEncyclopediaAvailable || chapter === undefined || verse === undefined) return undefined;
    let isCurrent = true;
    const entryKey = entryLexicon && entryId ? { lexicon: entryLexicon, entryId } : undefined;
    const load = async () => {
      try {
        const groups = await getEncyclopediaGroups({
          book,
          chapter,
          verse,
          ...(entryKey && { entry: entryKey }),
        });
        if (isCurrent) setEncyclopediaGroups(groups);
      } catch {
        // Logged by the reader; the tab shows no articles
        if (isCurrent) setEncyclopediaGroups({ word: [], verse: [], chapter: [], book: [] });
      }
    };
    load();
    return () => {
      isCurrent = false;
    };
  }, [isEncyclopediaAvailable, book, chapter, verse, entryLexicon, entryId, getEncyclopediaGroups]);
  const encyclopediaCount = encyclopediaGroups
    ? encyclopediaGroups.word.length + encyclopediaGroups.verse.length
    : 0;

  // --- What the Encyclopedia tab shows, with its own history. Details shows the article opened
  // last, so it can be returned to from the lists.
  const [encyclopediaHistory, setEncyclopediaHistory] = useState<LibraryHistory<EncyclopediaView>>(
    () => createHistory<EncyclopediaView>({ kind: 'passage' }),
  );
  const encyclopediaView = currentView(encyclopediaHistory);
  const showEncyclopedia = useCallback((next: EncyclopediaView) => {
    setEncyclopediaHistory((previous) => pushView(previous, next));
  }, []);
  const [lastArticleKey, setLastArticleKey] = useState<EncyclopediaArticleKey | undefined>(
    undefined,
  );
  const openArticle = useCallback(
    (key: EncyclopediaArticleKey) => showEncyclopedia({ kind: 'article', key }),
    [showEncyclopedia],
  );

  // --- The article shown in Details
  const [article, setArticle] = useState<EncyclopediaArticle | undefined | 'notFound'>(undefined);
  // React sets an element ref to null, not undefined
  // eslint-disable-next-line no-null/no-null
  const encyclopediaScrollRef = useRef<HTMLDivElement>(null);
  const shownArticleHandbook =
    encyclopediaView.kind === 'article' ? encyclopediaView.key.handbook : undefined;
  const shownArticleKey =
    encyclopediaView.kind === 'article' ? encyclopediaView.key.articleKey : undefined;
  useEffect(() => {
    if (!shownArticleHandbook || !shownArticleKey) return undefined;
    const key = { handbook: shownArticleHandbook, articleKey: shownArticleKey };
    setLastArticleKey(key);
    let isCurrent = true;
    setArticle(undefined);
    const load = async () => {
      let loaded: EncyclopediaArticle | undefined;
      try {
        loaded = await getEncyclopediaArticle(key);
      } catch {
        // Logged by the reader; Details says the article was not found
      }
      if (!isCurrent) return;
      setArticle(loaded ?? 'notFound');
      encyclopediaScrollRef.current?.scrollTo({ top: 0 });
    };
    load();
    return () => {
      isCurrent = false;
    };
  }, [shownArticleHandbook, shownArticleKey, getEncyclopediaArticle]);
  const onSelectArticleVerse = useCallback(
    (verseRef: SerializedVerseRef) => onSelectOccurrence(verseRef),
    [onSelectOccurrence],
  );

  // --- The Images and Maps tabs, each with its own groups, history and Details
  const isImageSetAvailable = imageSetInfo?.isAvailable ?? false;
  const imageSetInput = {
    isAvailable: isImageSetAvailable,
    book,
    chapter,
    verse,
    entryLexicon,
    entryId,
    languages,
    getImageGroups,
    getImageDetails,
  };
  const imagesTab = useImageSetTab({ ...imageSetInput, kind: 'images' });
  const mapsTab = useImageSetTab({ ...imageSetInput, kind: 'maps' });

  // --- The Textual notes tab. "This word" is the word last clicked in Source Language Tools, while
  // the Library is on that word's verse.
  const isTextualNotesAvailable = textualNotesInfo?.isAvailable ?? false;
  const requested = wordRequest?.occurrence;
  const clickedWordId =
    requested?.marbleWordId &&
    requested.book === book &&
    requested.chapter === chapter &&
    requested.verse === String(verse)
      ? requested.marbleWordId
      : undefined;
  const textualNotesTab = useTextualNotesTab({
    isAvailable: isTextualNotesAvailable && Canon.isBookOT(book),
    book,
    chapter,
    verse,
    marbleWordId: clickedWordId,
    languages,
    getTextualNoteGroups,
    getTextualNote,
    getTextualNoteGuide,
    onPickNote,
  });

  // --- The Encyclopedia's contents: one Handbook at a time, each read once
  const [contentsHandbook, setContentsHandbook] = useState<string | undefined>(undefined);
  const shownHandbook = contentsHandbook ?? encyclopediaInfo?.handbooks[0]?.handbook;
  const [contentsByHandbook, setContentsByHandbook] = useState<{
    [handbook: string]: EncyclopediaContentsItem[];
  }>({});
  const [openKeysByHandbook, setOpenKeysByHandbook] = useState<{ [handbook: string]: string[] }>(
    {},
  );
  const needsContents =
    encyclopediaView.kind === 'contents' &&
    !!shownHandbook &&
    !(shownHandbook in contentsByHandbook);
  useEffect(() => {
    if (!needsContents || !shownHandbook) return undefined;
    let isCurrent = true;
    const load = async () => {
      let contents: EncyclopediaContentsItem[] = [];
      try {
        contents = await getEncyclopediaContents(shownHandbook);
      } catch {
        // Logged by the reader; the Handbook shows no contents
      }
      if (isCurrent) setContentsByHandbook((loaded) => ({ ...loaded, [shownHandbook]: contents }));
    };
    load();
    return () => {
      isCurrent = false;
    };
  }, [needsContents, shownHandbook, getEncyclopediaContents]);

  const reference = formatScrRef(scrRef, 'English');
  const text = (
    name: LibraryStringName,
    replacements?: { [placeholder: string]: string | number },
  ) => libraryString(localizedStrings, name, replacements);

  const renderDictionary = () => {
    if (packageInfo && !packageInfo.isAvailable)
      return <p className="tw:p-3 tw:text-muted-foreground">{text('noPackage')}</p>;
    if (hasLoadError) return <p className="tw:p-3 tw:text-destructive">{text('loadError')}</p>;

    if (view.kind === 'noEntry')
      return (
        <p className="tw:p-3 tw:text-muted-foreground">
          {text('noSeparateEntry', { lemma: view.lemma })}
        </p>
      );

    if (view.kind === 'verse') {
      if (!verseEntries) return <Skeleton className="tw:m-3 tw:h-24" />;
      if (verseEntries.length === 0)
        return (
          <p className="tw:p-3 tw:text-muted-foreground">
            {text('noEntriesInVerse', { reference })}
          </p>
        );
      return <LibraryEntryList entries={verseEntries} onSelectEntry={openEntry} />;
    }

    if (view.kind === 'list') {
      const total = listPage?.total ?? 0;
      const end = Math.min(view.start + LIST_PAGE_SIZE, total);
      const { domain, ...withoutDomain } = view;
      return (
        <div className="tw:flex tw:flex-col tw:gap-2">
          <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:px-3 tw:pt-2">
            <ToggleGroup
              type="single"
              size="sm"
              value={view.lexicon}
              onValueChange={(value) => {
                // A domain belongs to one lexicon
                if (isLibraryLexicon(value))
                  replace({ ...withoutDomain, lexicon: value, start: 0 });
              }}
            >
              <ToggleGroupItem value="SDBH">{text('lexicon_SDBH')}</ToggleGroupItem>
              <ToggleGroupItem value="SDBG">{text('lexicon_SDBG')}</ToggleGroupItem>
            </ToggleGroup>
            <SearchBar
              value={view.filter}
              onSearch={(filter) => replace({ ...view, filter, start: 0 })}
              placeholder={text('filterPlaceholder')}
              className="tw:min-w-40 tw:flex-1"
            />
          </div>
          {domain && (
            <LibraryDomainMeaningList
              localizedStrings={localizedStrings}
              domain={domain}
              page={domainPage}
              start={view.start}
              pageSize={LIST_PAGE_SIZE}
              onSelectDomain={openDomain}
              onSelectEntry={(key) => show({ kind: 'entry', key, domain })}
              onChangeStart={(start) => replace({ ...view, start })}
              onClearDomain={() => replace({ ...withoutDomain, start: 0 })}
            />
          )}
          {!domain && listPage && total === 0 && (
            <p className="tw:px-3 tw:text-muted-foreground">{text('noMatchingEntries')}</p>
          )}
          {!domain && !listPage && <Skeleton className="tw:mx-3 tw:h-24" />}
          {!domain && listPage && total > 0 && (
            <>
              <LibraryEntryList entries={listPage.entries} onSelectEntry={openEntry} />
              <div className="tw:flex tw:items-center tw:justify-between tw:px-3 tw:pb-2 tw:text-sm">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={view.start === 0}
                  onClick={() =>
                    replace({ ...view, start: Math.max(0, view.start - LIST_PAGE_SIZE) })
                  }
                >
                  {text('previousPage')}
                </Button>
                <span className="tw:text-muted-foreground">
                  {text('listRange', { start: view.start + 1, end, total })}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={end >= total}
                  onClick={() => replace({ ...view, start: view.start + LIST_PAGE_SIZE })}
                >
                  {text('nextPage')}
                </Button>
              </div>
            </>
          )}
        </div>
      );
    }

    if (view.kind === 'domains')
      return (
        <LibraryDomainList
          localizedStrings={localizedStrings}
          lexicon={view.lexicon}
          filter={view.filter}
          domains={domainsByLexicon[view.lexicon]}
          onChangeLexicon={(lexicon) => replace({ ...view, lexicon })}
          onChangeFilter={(filter) => replace({ ...view, filter })}
          onSelectDomain={openDomain}
          openState={domainListOpenState[view.lexicon]}
          onChangeOpenState={(openState) =>
            setDomainListOpenState((current) => ({ ...current, [view.lexicon]: openState }))
          }
        />
      );

    if (view.kind === 'entry' && entry)
      return (
        <LibraryEntryView
          entry={entry}
          highlight={view.highlight}
          domain={view.domain}
          focusVerse={focusVerse}
          focusReference={reference}
          localizedStrings={localizedStrings}
          onEntryLinkClick={openEntryByLemma}
          onDomainClick={openDomain}
          onSelectOccurrence={onSelectOccurrence}
        />
      );

    return <Skeleton className="tw:m-3 tw:h-48" />;
  };

  const renderEncyclopedia = () => {
    if (!isEncyclopediaAvailable)
      return <p className="tw:p-3 tw:text-muted-foreground">{text('encyclopedia_noPackage')}</p>;
    if (encyclopediaView.kind === 'article') {
      if (article === 'notFound')
        return (
          <p className="tw:p-3 tw:text-muted-foreground">{text('encyclopedia_articleNotFound')}</p>
        );
      if (!article) return <Skeleton className="tw:m-3 tw:h-48" />;
      return (
        <EncyclopediaArticleView
          article={article}
          localizedStrings={localizedStrings}
          onSelectVerse={onSelectOccurrence}
          onSelectArticle={openArticle}
        />
      );
    }
    if (encyclopediaView.kind === 'contents' && shownHandbook)
      return (
        <EncyclopediaContents
          localizedStrings={localizedStrings}
          handbooks={encyclopediaInfo?.handbooks ?? []}
          handbook={shownHandbook}
          contents={contentsByHandbook[shownHandbook]}
          openKeys={openKeysByHandbook[shownHandbook] ?? []}
          onChangeHandbook={setContentsHandbook}
          onChangeOpenKeys={(openKeys) =>
            setOpenKeysByHandbook((current) => ({ ...current, [shownHandbook]: openKeys }))
          }
          onSelectArticle={openArticle}
        />
      );
    return (
      <EncyclopediaPassage
        localizedStrings={localizedStrings}
        handbooks={encyclopediaInfo?.handbooks ?? []}
        groups={encyclopediaGroups}
        reference={reference}
        onSelectArticle={openArticle}
      />
    );
  };

  const renderImageSet = (kind: ImageSetKind, tab: ImageSetTabState) => {
    if (!isImageSetAvailable)
      return <p className="tw:p-3 tw:text-muted-foreground">{text('images_noPackage')}</p>;
    if (tab.view.kind === 'details') {
      if (tab.details === 'notFound')
        return <p className="tw:p-3 tw:text-muted-foreground">{text('images_imageNotFound')}</p>;
      if (!tab.details) return <Skeleton className="tw:m-3 tw:h-48" />;
      return (
        <ImageDetailsView
          key={tab.details.marbleImageId}
          localizedStrings={localizedStrings}
          image={tab.details}
          onSelectVerse={onSelectArticleVerse}
        />
      );
    }
    return (
      <ImagePassage
        localizedStrings={localizedStrings}
        kind={kind}
        groups={tab.groups}
        reference={reference}
        onSelectImage={tab.openImage}
      />
    );
  };

  const renderImageSetTrigger = (kind: ImageSetKind, tab: ImageSetTabState) => {
    const name: LibraryStringName = kind === 'maps' ? 'tab_maps' : 'tab_images';
    if (!isImageSetAvailable)
      return (
        <DisabledActionTooltip disabled tooltipText={text('tab_notYetAvailable')}>
          <TabsTrigger value={kind} disabled>
            {text(name)}
          </TabsTrigger>
        </DisabledActionTooltip>
      );
    return (
      <TabsTrigger value={kind}>
        {text(name)}
        {tab.count > 0 && (
          <span className="tw:ms-1 tw:text-xs tw:text-muted-foreground">{tab.count}</span>
        )}
      </TabsTrigger>
    );
  };

  const renderImageSetContent = (kind: ImageSetKind, tab: ImageSetTabState) => (
    <TabsContent value={kind} className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col">
      <div className="tw:flex tw:shrink-0 tw:items-center tw:gap-1 tw:border-b tw:px-2 tw:py-1">
        <Button
          variant="ghost"
          size="icon"
          aria-label={text('back')}
          title={text('back')}
          disabled={!canGoBack(tab.history)}
          onClick={() => tab.setHistory(goBack)}
        >
          <ArrowLeft className="tw:size-4 tw:rtl:rotate-180" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={text('forward')}
          title={text('forward')}
          disabled={!canGoForward(tab.history)}
          onClick={() => tab.setHistory(goForward)}
        >
          <ArrowRight className="tw:size-4 tw:rtl:rotate-180" />
        </Button>
        <Button
          variant={tab.view.kind === 'passage' ? 'secondary' : 'ghost'}
          size="sm"
          aria-pressed={tab.view.kind === 'passage'}
          onClick={() => {
            if (tab.view.kind !== 'passage')
              tab.setHistory((previous) => pushView(previous, { kind: 'passage' }));
          }}
        >
          {text('encyclopedia_passage')}
        </Button>
        <DisabledActionTooltip disabled={!tab.lastImageId} tooltipText={text('images_pickImage')}>
          <Button
            variant={tab.view.kind === 'details' ? 'secondary' : 'ghost'}
            size="sm"
            aria-pressed={tab.view.kind === 'details'}
            disabled={!tab.lastImageId}
            onClick={() => {
              if (tab.lastImageId && tab.view.kind !== 'details') tab.openImage(tab.lastImageId);
            }}
          >
            {text('encyclopedia_details')}
          </Button>
        </DisabledActionTooltip>
      </div>
      <div className="tw:min-h-0 tw:flex-1 tw:overflow-y-auto">{renderImageSet(kind, tab)}</div>
    </TabsContent>
  );

  const renderTextualNotes = () => {
    if (!isTextualNotesAvailable)
      return <p className="tw:p-3 tw:text-muted-foreground">{text('textualNotes_noPackage')}</p>;
    const tabView = textualNotesTab.view;
    if (tabView.kind === 'note') {
      if (textualNotesTab.note === 'notFound')
        return (
          <p className="tw:p-3 tw:text-muted-foreground">{text('textualNotes_noteNotFound')}</p>
        );
      if (!textualNotesTab.note) return <Skeleton className="tw:m-3 tw:h-48" />;
      return (
        <NoteDetailsView
          localizedStrings={localizedStrings}
          note={textualNotesTab.note}
          guide={textualNotesTab.guide}
          onSelectVerse={onSelectArticleVerse}
          onOpenGuide={textualNotesTab.openGuide}
        />
      );
    }
    if (tabView.kind === 'guide') {
      if (!textualNotesTab.guide) return <Skeleton className="tw:m-3 tw:h-48" />;
      return (
        <NoteGuideView
          guide={textualNotesTab.guide}
          document={tabView.document}
          focusKey={tabView.key}
        />
      );
    }
    return (
      <NotePassage
        localizedStrings={localizedStrings}
        groups={textualNotesTab.groups}
        guide={textualNotesTab.guide}
        reference={reference}
        isOldTestament={Canon.isBookOT(book)}
        onSelectNote={textualNotesTab.openNote}
      />
    );
  };

  return (
    <Tabs
      value={activeTab}
      onValueChange={(value) => {
        if (isLibraryTab(value)) setActiveTab(value);
      }}
      className="tw:flex tw:h-full tw:flex-col"
    >
      <TabsList className="tw:h-auto tw:shrink-0 tw:flex-wrap tw:justify-start">
        <TabsTrigger value="dictionary">
          {text('tab_dictionary')}
          {verseEntries && verseEntries.length > 0 && (
            <span className="tw:ms-1 tw:text-xs tw:text-muted-foreground">
              {verseEntries.length}
            </span>
          )}
        </TabsTrigger>
        {isEncyclopediaAvailable ? (
          <TabsTrigger value="encyclopedia">
            {text('tab_encyclopedia')}
            {encyclopediaCount > 0 && (
              <span className="tw:ms-1 tw:text-xs tw:text-muted-foreground">
                {encyclopediaCount}
              </span>
            )}
          </TabsTrigger>
        ) : (
          <DisabledActionTooltip disabled tooltipText={text('tab_notYetAvailable')}>
            <TabsTrigger value="encyclopedia" disabled>
              {text('tab_encyclopedia')}
            </TabsTrigger>
          </DisabledActionTooltip>
        )}
        {renderImageSetTrigger('images', imagesTab)}
        {renderImageSetTrigger('maps', mapsTab)}
        {isTextualNotesAvailable ? (
          <TabsTrigger value="textualNotes">
            {text('tab_textualNotes')}
            {textualNotesTab.count > 0 && (
              <span className="tw:ms-1 tw:text-xs tw:text-muted-foreground">
                {textualNotesTab.count}
              </span>
            )}
          </TabsTrigger>
        ) : (
          <DisabledActionTooltip disabled tooltipText={text('tab_notYetAvailable')}>
            <TabsTrigger value="textualNotes" disabled>
              {text('tab_textualNotes')}
            </TabsTrigger>
          </DisabledActionTooltip>
        )}
        {LATER_TABS.map((name) => (
          <DisabledActionTooltip key={name} disabled tooltipText={text('tab_notYetAvailable')}>
            <TabsTrigger value={name} disabled>
              {text(name)}
            </TabsTrigger>
          </DisabledActionTooltip>
        ))}
      </TabsList>
      <TabsContent value="dictionary" className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col">
        <div className="tw:flex tw:shrink-0 tw:items-center tw:gap-1 tw:border-b tw:px-2 tw:py-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={text('back')}
            title={text('back')}
            disabled={!canGoBack(history)}
            onClick={() => setHistory(goBack)}
          >
            <ArrowLeft className="tw:size-4 tw:rtl:rotate-180" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={text('forward')}
            title={text('forward')}
            disabled={!canGoForward(history)}
            onClick={() => setHistory(goForward)}
          >
            <ArrowRight className="tw:size-4 tw:rtl:rotate-180" />
          </Button>
          <Button
            variant={view.kind === 'verse' ? 'secondary' : 'ghost'}
            size="sm"
            aria-pressed={view.kind === 'verse'}
            onClick={() => show({ kind: 'verse' })}
          >
            {text('thisVerse')}
          </Button>
          <Button
            variant={view.kind === 'list' ? 'secondary' : 'ghost'}
            size="sm"
            aria-pressed={view.kind === 'list'}
            onClick={() => {
              const lexicon = entry?.lexicon ?? lexiconForBook(book);
              show({ kind: 'list', lexicon, filter: '', start: 0 });
            }}
          >
            {text('allEntries')}
          </Button>
          <Button
            variant={view.kind === 'domains' ? 'secondary' : 'ghost'}
            size="sm"
            aria-pressed={view.kind === 'domains'}
            onClick={() => {
              const lexicon = entry?.lexicon ?? lexiconForBook(book);
              show({ kind: 'domains', lexicon, filter: '' });
            }}
          >
            {text('domains')}
          </Button>
        </div>
        <div className="tw:min-h-0 tw:flex-1 tw:overflow-y-auto">{renderDictionary()}</div>
      </TabsContent>
      <TabsContent value="encyclopedia" className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col">
        <div className="tw:flex tw:shrink-0 tw:items-center tw:gap-1 tw:border-b tw:px-2 tw:py-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={text('back')}
            title={text('back')}
            disabled={!canGoBack(encyclopediaHistory)}
            onClick={() => setEncyclopediaHistory(goBack)}
          >
            <ArrowLeft className="tw:size-4 tw:rtl:rotate-180" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={text('forward')}
            title={text('forward')}
            disabled={!canGoForward(encyclopediaHistory)}
            onClick={() => setEncyclopediaHistory(goForward)}
          >
            <ArrowRight className="tw:size-4 tw:rtl:rotate-180" />
          </Button>
          <Button
            variant={encyclopediaView.kind === 'contents' ? 'secondary' : 'ghost'}
            size="sm"
            aria-pressed={encyclopediaView.kind === 'contents'}
            onClick={() => {
              if (encyclopediaView.kind !== 'contents') showEncyclopedia({ kind: 'contents' });
            }}
          >
            {text('encyclopedia_contents')}
          </Button>
          <Button
            variant={encyclopediaView.kind === 'passage' ? 'secondary' : 'ghost'}
            size="sm"
            aria-pressed={encyclopediaView.kind === 'passage'}
            onClick={() => {
              if (encyclopediaView.kind !== 'passage') showEncyclopedia({ kind: 'passage' });
            }}
          >
            {text('encyclopedia_passage')}
          </Button>
          <DisabledActionTooltip
            disabled={!lastArticleKey}
            tooltipText={text('encyclopedia_pickArticle')}
          >
            <Button
              variant={encyclopediaView.kind === 'article' ? 'secondary' : 'ghost'}
              size="sm"
              aria-pressed={encyclopediaView.kind === 'article'}
              disabled={!lastArticleKey}
              onClick={() => {
                if (lastArticleKey && encyclopediaView.kind !== 'article')
                  openArticle(lastArticleKey);
              }}
            >
              {text('encyclopedia_details')}
            </Button>
          </DisabledActionTooltip>
        </div>
        <div ref={encyclopediaScrollRef} className="tw:min-h-0 tw:flex-1 tw:overflow-y-auto">
          {renderEncyclopedia()}
        </div>
      </TabsContent>
      {renderImageSetContent('images', imagesTab)}
      {renderImageSetContent('maps', mapsTab)}
      <TabsContent value="textualNotes" className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col">
        <div className="tw:flex tw:shrink-0 tw:items-center tw:gap-1 tw:border-b tw:px-2 tw:py-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={text('back')}
            title={text('back')}
            disabled={!canGoBack(textualNotesTab.history)}
            onClick={() => textualNotesTab.setHistory(goBack)}
          >
            <ArrowLeft className="tw:size-4 tw:rtl:rotate-180" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={text('forward')}
            title={text('forward')}
            disabled={!canGoForward(textualNotesTab.history)}
            onClick={() => textualNotesTab.setHistory(goForward)}
          >
            <ArrowRight className="tw:size-4 tw:rtl:rotate-180" />
          </Button>
          <Button
            variant={textualNotesTab.view.kind === 'passage' ? 'secondary' : 'ghost'}
            size="sm"
            aria-pressed={textualNotesTab.view.kind === 'passage'}
            onClick={() => {
              if (textualNotesTab.view.kind !== 'passage')
                textualNotesTab.setHistory((previous) => pushView(previous, { kind: 'passage' }));
            }}
          >
            {text('encyclopedia_passage')}
          </Button>
          <DisabledActionTooltip
            disabled={!textualNotesTab.lastNoteId}
            tooltipText={text('textualNotes_pickNote')}
          >
            <Button
              variant={textualNotesTab.view.kind === 'note' ? 'secondary' : 'ghost'}
              size="sm"
              aria-pressed={textualNotesTab.view.kind === 'note'}
              disabled={!textualNotesTab.lastNoteId}
              onClick={() => {
                if (textualNotesTab.lastNoteId && textualNotesTab.view.kind !== 'note')
                  textualNotesTab.openNote(textualNotesTab.lastNoteId);
              }}
            >
              {text('encyclopedia_details')}
            </Button>
          </DisabledActionTooltip>
        </div>
        <div className="tw:min-h-0 tw:flex-1 tw:overflow-y-auto">{renderTextualNotes()}</div>
      </TabsContent>
    </Tabs>
  );
}
