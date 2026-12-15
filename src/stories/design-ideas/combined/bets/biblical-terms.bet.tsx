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
    'Genesis 1. Its caption works like the Comments tab’s: “All terms ▾ · Current chapter ▾ · ' +
    'Major Biblical Terms ▾” filter the list (try Guessed renderings, Missing renderings or Current ' +
    'verse), the field finds terms by gloss, and ⋮ holds Undo, Redo and the View items: ' +
    'Comparative texts…, Find by (gloss, Hebrew/Greek term, transliteration or renderings), ' +
    'Transliterate terms and Show definition. Full screen opens the terms table in a window-sized ' +
    'dialog, with the selected term’s occurrences below it and its rendering comments beside them. Comparative texts… opens Select Texts; each text ' +
    'chosen (NIV, WEB, HNF2) adds a “Renderings <name>” column. Comments opens a term’s ' +
    'rendering discussion in a comment dialog and Edit opens Edit renderings: text buttons under ' +
    'the selected term in a narrow column, icon buttons at the start of each row in the table ' +
    '(the comment icon is filled when the term has comments). Click a term (or use the arrow ' +
    'keys and Enter) to highlight its occurrences in the project text, every verse that has ' +
    'one undimmed, with the term and Previous and Next term in the bar above the text, and to ' +
    'list them, one row per occurrence, in a drawer over the tab. Click the term again, press ' +
    'Escape, close the drawer or use Back to text to return. In the occurrences, select words ' +
    'in a verse and click Add rendering, approve a term’s guessed renderings (try “day” or ' +
    '“bless”), click a red cross to deny that a verse needs the term (try “living creature” and ' +
    '“earth, land”), or click an occurrence to scroll the text to it and outline it there. ' +
    'Widen the right-hand column past 560px to see the terms as a table. Right-clicking a verse in the occurrences opens Comments on that verse.',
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
