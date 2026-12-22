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
    'Genesis 1. Its caption works like the Comments tab’s: “All terms ▾ · Current chapter ▾” ' +
    'filter the list (try Guessed renderings, Missing renderings or Current verse; the last item of ' +
    'All terms ▾, Biblical terms list, chooses Major Biblical Terms), the field finds terms by gloss, and ⋮ holds Undo, Redo and the View items: ' +
    'Comparative texts…, Find by (gloss, Hebrew/Greek term, transliteration or renderings), ' +
    'Show words as (Original, Transliteration or Both) and Show definition. Full screen opens the terms table in a window-sized ' +
    'dialog, with the selected term’s occurrences below it and its rendering comments beside them. Comparative texts… opens Select Texts; each text ' +
    'chosen (NIV, WEB, HPB-BT) adds a “Renderings <name>” column. Click a term (or use the arrow ' +
    'keys and Enter) to highlight its occurrences in the project text, every verse that has ' +
    'one undimmed, with “Biblical term: <term>”, Comments, Edit and Previous and Next ' +
    'occurrence (“3 of 30”) in the bar above the text, and to list them, one row per occurrence, in a panel beside the text. The ↑ ↓ ' +
    'buttons in the tab step to the previous and next term. Click the term again, press ' +
    'Escape or use Close to return. Comments opens the term’s rendering discussion in a comment ' +
    'dialog (its icon is filled when the term has comments) and Edit opens Edit renderings. In the occurrences, select words ' +
    'in a verse and click Add rendering to open Edit renderings with them added, unsaved; approve a term’s guessed renderings (try “day” or ' +
    '“bless”), switch the panel to Missing to see only the verses without a rendering or denied, shown whole; click Deny to deny that a verse needs the term, or Undo denial (try “living creature” and ' +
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
