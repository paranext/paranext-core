/**
 * The "This verse" bet: one tab at the end of Simple's third column that brings together what the
 * other tools know about the editor's current verse — its Biblical terms, its source-language
 * words, its comments and its check results, filtered by the chapter's project plan stage. Each
 * entry opens in context: marked in the verse, with its card under the verse.
 */
import { useEffect, useState } from 'react';
import type { CombinedBet } from '../combined-bet.model';
import { useCombinedEditor } from '../combined-editor.context';
import { VerseOverviewSections } from './verse-overview-sections';
import { VERSE_OVERVIEW_TAB_ID, VERSE_OVERVIEW_TAB_LABEL } from './verse-overview-store';

const STRINGS = {
  tabTitle: VERSE_OVERVIEW_TAB_LABEL,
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
      <VerseOverviewSections location={location} />
    </div>
  );
}

export const verseOverviewBet: CombinedBet = {
  id: 'verseOverview',
  name: 'This verse',
  description:
    'The last tab of the right-hand column, “This verse”, follows the editor’s current verse and ' +
    'lists its Biblical terms, Hebrew words, comments and check results. It opens filtered by the ' +
    'project plan stage of Genesis 1, Draft: only renderings still to do, open comments and Basic ' +
    'checks to answer, with the Dictionary collapsed as not part of drafting. ✕ on “Stage: Draft” ' +
    'shows everything; “Filter by Draft” puts it back. Click an entry to see it in the verse: its ' +
    'words marked and its card under the verse (a term, a dictionary entry, the comment thread or ' +
    'the check’s question); Previous and Next in the bar step through the verse’s entries, and ' +
    '“This verse · n of m” brings the tab back. Click the entry again to go back to the text. Try ' +
    'GEN 1:3 and 1:4.',
  tabs: [
    {
      column: 'resources',
      isLast: true,
      tab: {
        id: VERSE_OVERVIEW_TAB_ID,
        tabTitle: STRINGS.tabTitle,
        tabIconName: 'file-text',
        tabTooltip: STRINGS.tabTitle,
        content: <VerseOverviewTab />,
      },
    },
  ],
  initialActiveTabIds: [VERSE_OVERVIEW_TAB_ID],
};
