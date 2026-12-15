/**
 * The Exegetical research bet: the Source Language Tools take the top of column 1, above Model text
 * (the Hebrew of Genesis 1 beside the Berean Standard Bible), and clicking a word opens its entry
 * in column 3's Dictionary tab. Clicking a sense, or "All senses", highlights its occurrences in
 * the project text and lists them in a drawer over the Dictionary tab, each with its verse of the
 * draft and the rendering marked; clicking a Genesis 1 occurrence scrolls the text to it.
 */
import type { CombinedBet } from '../combined-bet.model';
import { ExegeticalDictionaryPanel } from './exegetical-dictionary.component';
import { ExegeticalModelTextColumn } from './exegetical-model-text-column';

const STRINGS = {
  sourceTabTitle: 'Source Language Tools',
  dictionaryTabTitle: '%platformLexicalTools_dictionary_title_sdbhSdbg%',
  dictionaryTabTooltip: 'Dictionary',
};

const DICTIONARY_WEB_VIEW_TYPE = 'platformLexicalTools.dictionary';
const MODEL_TEXT_WEB_VIEW_TYPE = 'platformScriptureEditor.modelText';
const SOURCE_TAB_ID = 'combined-exegetical-source-tab';
export const DICTIONARY_TAB_ID = 'combined-exegetical-dictionary-tab';

export const exegeticalBet: CombinedBet = {
  id: 'exegetical',
  name: 'Exegetical research',
  description:
    'The Source Language Tools sit above Model text in the left column (drag the divider): the ' +
    'Hebrew beside the BSB clause by clause, coloured by role; ⋮ View options switches to the ' +
    'inline view and shows or hides either half of the column, and Model text picks its text ' +
    'from its dropdown. Click a Hebrew word (or its English) there: its entry opens ' +
    'in the Dictionary tab, with the senses this verse uses marked “This verse” (try רוּחַ in 1:2, ' +
    'or יוֹם in 1:5, which uses two senses). Click a sense to highlight its occurrences in the ' +
    'project text and list them in a drawer over the tab, or “All senses” to do so for every ' +
    'sense’s, grouped; Previous and Next word in the bar above the text step through the ' +
    'Dictionary’s words, showing all of each word’s senses; switch to All books in ' +
    'the bar. Click a Genesis 1 occurrence to scroll the text to it and outline it there. Back to ' +
    'text, or closing the drawer, ends both, and the sense keeps a muted background.',
  tabs: [
    {
      column: 'modelText',
      replacesWebViewType: MODEL_TEXT_WEB_VIEW_TYPE,
      replacesContentOnly: true,
      tab: {
        id: SOURCE_TAB_ID,
        tabTitle: STRINGS.sourceTabTitle,
        content: <ExegeticalModelTextColumn />,
      },
    },
    {
      column: 'resources',
      replacesWebViewType: DICTIONARY_WEB_VIEW_TYPE,
      tab: {
        id: DICTIONARY_TAB_ID,
        tabTitle: STRINGS.dictionaryTabTitle,
        tabIconName: 'book-a',
        tabTooltip: STRINGS.dictionaryTabTooltip,
        webViewType: DICTIONARY_WEB_VIEW_TYPE,
        content: <ExegeticalDictionaryPanel />,
      },
    },
  ],
  initialActiveTabIds: [DICTIONARY_TAB_ID],
};
