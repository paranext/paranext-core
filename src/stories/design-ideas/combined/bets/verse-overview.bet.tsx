/**
 * The "This verse" bet: one tab at the end of Simple's third column that brings together what the
 * other tools know about the editor's current verse — its Biblical terms, its source-language
 * words, its comments and its check results. Each row opens the way the row in its own tool does.
 */
import { useEffect, useState } from 'react';
import type { CombinedBet } from '../combined-bet.model';
import { useCombinedEditor } from '../combined-editor.context';
import {
  VerseChecksSection,
  VerseCommentsSection,
  VerseDictionarySection,
  VerseTermsSection,
} from './verse-overview-sections';

const TAB_ID = 'combined-verse-overview-tab';

const STRINGS = {
  tabTitle: 'This verse',
  reference: (book: string, chapter: number, verse: number) => `${book} ${chapter}:${verse}`,
  description: 'Biblical terms, dictionary words, comments and check results for this verse.',
};

/**
 * Spotlights the editor's current verse while the tab is shown. rc-dock hides an inactive tab with
 * `display: none`, so the tab's own box stops intersecting the viewport: an observer on it tells
 * shown from hidden, and the spotlight goes off on unmount.
 */
function useSpotlightWhileShown(element: HTMLElement | undefined) {
  const { setVerseSpotlight } = useCombinedEditor();
  useEffect(() => {
    if (!element) return undefined;
    const observer = new IntersectionObserver((entries) => {
      const latest = entries[entries.length - 1];
      if (latest) setVerseSpotlight('verseOverview', latest.isIntersecting);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      setVerseSpotlight('verseOverview', false);
    };
  }, [element, setVerseSpotlight]);
}

/**
 * Hidden case: the tab only reads the editor's location and the bets' stores, so it re-renders from
 * them whether shown or not, and a tab rc-dock has not mounted yet reads them fresh when first
 * shown. The spotlight on the verse follows the tab being shown (see useSpotlightWhileShown).
 */
function VerseOverviewTab() {
  const { location } = useCombinedEditor();
  // The element in state, so the observer starts once the tab's box exists.
  const [element, setElement] = useState<HTMLDivElement | undefined>(undefined);
  useSpotlightWhileShown(element);
  return (
    <div
      ref={(node) => setElement(node ?? undefined)}
      className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background tw:text-foreground"
    >
      <div className="tw:shrink-0 tw:border-b tw:px-3 tw:py-2">
        <div className="tw:text-sm tw:font-semibold">
          {STRINGS.reference(location.book, location.chapter, location.verse)}
        </div>
        <div
          className="tw:truncate tw:text-xs tw:text-muted-foreground"
          title={STRINGS.description}
        >
          {STRINGS.description}
        </div>
      </div>
      <div className="tw:min-h-0 tw:flex-1 tw:overflow-y-auto">
        <VerseTermsSection location={location} />
        <VerseDictionarySection location={location} />
        <VerseCommentsSection location={location} />
        <VerseChecksSection location={location} />
      </div>
    </div>
  );
}

export const verseOverviewBet: CombinedBet = {
  id: 'verseOverview',
  name: 'This verse',
  description:
    'The last tab of the right-hand column, “This verse”, follows the editor’s current verse (move ' +
    'with the title bar or click a verse) and lists its Biblical terms, its Hebrew words, its ' +
    'comments and its check results, each section collapsible. Click a term to see its ' +
    'occurrences where the project text was; a Hebrew word to open its entry in the Dictionary ' +
    'tab; a comment to open it in the comment dialog, or Add comment to start one; a check result ' +
    'to show its question under the verse. Try GEN 1:2, 1:3 or 1:4. Comments list ' +
    'only when the Comments bet is in the window, and a word opens the Dictionary tab only with ' +
    'the Exegetical research bet, as in the Default story.',
  tabs: [
    {
      column: 'resources',
      isLast: true,
      tab: {
        id: TAB_ID,
        tabTitle: STRINGS.tabTitle,
        tabIconName: 'file-text',
        tabTooltip: STRINGS.tabTitle,
        content: <VerseOverviewTab />,
      },
    },
  ],
  initialActiveTabIds: [TAB_ID],
};
