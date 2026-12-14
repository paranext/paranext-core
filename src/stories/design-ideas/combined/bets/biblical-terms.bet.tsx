import type { CombinedBet } from '../combined-bet.model';
import { BiblicalTermsPanel } from './biblical-terms-panel';

const TAB_ID = 'combined-biblical-terms-tab';

/**
 * The Biblical terms tool in Simple mode, with a term's occurrences shown in the project text's
 * place.
 */
export const biblicalTermsBet: CombinedBet = {
  id: 'biblicalTerms',
  name: 'Biblical terms',
  description:
    'Biblical terms is the first tab of the right-hand column, listing the Major Biblical Terms of ' +
    'Genesis 1. Click a term (or use the arrow keys and Enter) to see its verses where the project ' +
    'text was; click it again, press Escape or use Close occurrences to return. In the occurrences, ' +
    'select words in a verse and click Add rendering, click a red cross to deny that a verse needs ' +
    'the term (try “living creature” and “earth, land”), or click a reference to go to that verse. ' +
    'Widen the right-hand column past 560px to see the terms as a one-line-per-term table. The ' +
    'pencil (or double-clicking a term) opens Edit renderings; a term’s note button or ⚐ flag, ' +
    'and right-clicking a verse in the occurrences, open Comments on that verse.',
  tabs: [
    {
      column: 'resources',
      insertsAfterWebViewType: 'platformLexicalTools.dictionary',
      tab: {
        id: TAB_ID,
        tabTitle: 'Biblical terms',
        tabIconName: 'book-marked',
        tabTooltip: 'Biblical terms',
        content: <BiblicalTermsPanel />,
      },
    },
  ],
  initialActiveTabIds: [TAB_ID],
};
