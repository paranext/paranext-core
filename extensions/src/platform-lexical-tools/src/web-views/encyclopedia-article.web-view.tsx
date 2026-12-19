import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useData, useLocalizedStrings } from '@papi/frontend/react';
import papi, { logger } from '@papi/frontend';
import { WebViewProps } from '@papi/core';
import type {
  EncyclopediaArticle,
  EncyclopediaArticleKey,
  EncyclopediaArticleRequest,
} from 'platform-lexical-tools';
import { SerializedVerseRef } from '@sillsdev/scripture';
import { Button, Skeleton } from 'platform-bible-react';
import { getErrorMessage, isPlatformError } from 'platform-bible-utils';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { EncyclopediaArticleView } from '../components/library/encyclopedia-article.component';
import {
  canGoBack,
  canGoForward,
  createHistory,
  currentView,
  goBack,
  goForward,
  LibraryHistory,
  pushView,
} from '../utils/library-history.utils';
import {
  ENCYCLOPEDIA_ARTICLE_TITLE_KEY,
  LIBRARY_LOCALIZED_STRING_KEYS,
  libraryString,
} from '../utils/library-ui.utils';
import { toProjectScrRef } from '../utils/use-source-text-scr-ref.hook';
import {
  LIBRARY_DATA_PROVIDER,
  readLibrary,
  toProject,
  warnConversionFailed,
} from '../utils/library-papi.utils';

const ARTICLE_STRING_KEYS = [...LIBRARY_LOCALIZED_STRING_KEYS, ENCYCLOPEDIA_ARTICLE_TITLE_KEY];

/**
 * The Encyclopedia's floating article window (web view type
 * `platformLexicalTools.encyclopediaArticle`). It shows the article most recently asked for with
 * `platformLexicalTools.showEncyclopediaArticle`, which arrives through the Library data provider's
 * `ArticleRequest`, so a new request keeps the window and its Back history. Links to other articles
 * open in the window; a verse moves the scroll group the window follows.
 */
globalThis.webViewComponent = function EncyclopediaArticleWebView({
  useWebViewScrollGroupScrRef,
}: WebViewProps) {
  const [localizedStrings] = useLocalizedStrings(useMemo(() => ARTICLE_STRING_KEYS, []));
  const [, setScrRef, scrollGroupId, , sourceProjectId] = useWebViewScrollGroupScrRef();

  const [articleRequestPossiblyError] = useData(LIBRARY_DATA_PROVIDER).ArticleRequest(
    undefined,
    undefined,
  );
  const articleRequest: EncyclopediaArticleRequest | undefined = isPlatformError(
    articleRequestPossiblyError,
  )
    ? undefined
    : articleRequestPossiblyError;

  const [history, setHistory] = useState<LibraryHistory<EncyclopediaArticleKey | undefined>>(() =>
    createHistory<EncyclopediaArticleKey | undefined>(undefined),
  );
  const shownKey = currentView(history);
  const showArticle = useCallback((key: EncyclopediaArticleKey) => {
    setHistory((previous) =>
      currentView(previous) === undefined
        ? createHistory<EncyclopediaArticleKey | undefined>(key)
        : pushView(previous, key),
    );
  }, []);

  // Each request is shown once, even when the same article is asked for again
  const lastHandledRequestRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!articleRequest || lastHandledRequestRef.current === articleRequest.requestNumber) return;
    lastHandledRequestRef.current = articleRequest.requestNumber;
    showArticle(articleRequest.article);
  }, [articleRequest, showArticle]);

  const [article, setArticle] = useState<EncyclopediaArticle | undefined | 'notFound'>(undefined);
  // React sets an element ref to null, not undefined
  // eslint-disable-next-line no-null/no-null
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const handbook = shownKey?.handbook;
  const articleKey = shownKey?.articleKey;
  useEffect(() => {
    if (!handbook || !articleKey) return undefined;
    let isCurrent = true;
    setArticle(undefined);
    const load = async () => {
      try {
        const loaded = await readLibrary(
          (dataProvider) => dataProvider.getEncyclopediaArticle({ handbook, articleKey }),
          'an encyclopedia article',
        );
        if (!isCurrent) return;
        setArticle(loaded ?? 'notFound');
        scrollAreaRef.current?.scrollTo({ top: 0 });
      } catch {
        // Logged by the reader
        if (isCurrent) setArticle('notFound');
      }
    };
    load();
    return () => {
      isCurrent = false;
    };
  }, [handbook, articleKey]);

  // A verse is numbered as the Source text numbers it. It goes to the scroll group in the numbering
  // of the project that set the group's reference, stamped with that project, as the Library does.
  const onSelectVerse = useCallback(
    (sourceTextVerseRef: SerializedVerseRef) => {
      const goToVerse = async () => {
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
      goToVerse().catch((e) =>
        logger.warn(`Encyclopedia: could not go to the verse: ${getErrorMessage(e)}`),
      );
    },
    [scrollGroupId, sourceProjectId, setScrRef],
  );

  const text = (name: Parameters<typeof libraryString>[1]) => libraryString(localizedStrings, name);

  const renderArticle = () => {
    if (!shownKey)
      return <p className="tw:p-3 tw:text-muted-foreground">{text('encyclopedia_pickArticle')}</p>;
    if (article === 'notFound')
      return (
        <p className="tw:p-3 tw:text-muted-foreground">{text('encyclopedia_articleNotFound')}</p>
      );
    if (!article) return <Skeleton className="tw:m-3 tw:h-48" />;
    return (
      <EncyclopediaArticleView
        article={article}
        localizedStrings={localizedStrings}
        onSelectVerse={onSelectVerse}
        onSelectArticle={showArticle}
      />
    );
  };

  return (
    <div className="tw:flex tw:h-screen tw:flex-col">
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
      </div>
      <div ref={scrollAreaRef} className="tw:min-h-0 tw:flex-1 tw:overflow-y-auto">
        {renderArticle()}
      </div>
    </div>
  );
};
