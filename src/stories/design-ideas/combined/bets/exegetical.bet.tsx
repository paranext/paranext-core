/**
 * The Exegetical research bet: the Source Language Tools take column 1 (the Hebrew of Genesis 1
 * word by word, beside the Berean Standard Bible), and clicking a word opens its entry in column
 * 3's Dictionary tab. Clicking a sense, or "All senses", lists its occurrences in the project
 * window, each verse of the draft with the rendering marked; clicking a Genesis 1 occurrence shows
 * that verse in the project text.
 */
import type { CombinedBet } from '../combined-bet.model';
import { ExegeticalDictionaryPanel } from './exegetical-dictionary.component';
import { ExegeticalSourceTextPanel } from './exegetical-source-text.component';

const STRINGS = {
  sourceTabTitle: 'Source Language Tools',
  dictionaryTabTitle: '%platformLexicalTools_dictionary_title_sdbhSdbg%',
  dictionaryTabTooltip: 'Dictionary',
};

const DICTIONARY_WEB_VIEW_TYPE = 'platformLexicalTools.dictionary';
const SOURCE_TAB_ID = 'combined-exegetical-source-tab';
const DICTIONARY_TAB_ID = 'combined-exegetical-dictionary-tab';

export const exegeticalBet: CombinedBet = {
  id: 'exegetical',
  name: 'Exegetical research',
  description:
    'Click a Hebrew word (or its English) in the Source Language Tools on the left: its entry opens ' +
    'in the Dictionary tab, with the senses this verse uses marked “This verse” (try רוּחַ in 1:2, ' +
    'or יוֹם in 1:5, which uses two senses). Click a sense to list its occurrences in the project ' +
    'window, or “All senses” to list every sense’s, grouped; switch to All books in the bar. Click ' +
    'a Genesis 1 occurrence to see that verse in the project text. Close the list, or click into ' +
    'the text, and the sense keeps a muted background.',
  tabs: [
    {
      column: 'modelText',
      isFirst: true,
      tab: {
        id: SOURCE_TAB_ID,
        tabTitle: STRINGS.sourceTabTitle,
        content: <ExegeticalSourceTextPanel />,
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
  initialActiveTabIds: [SOURCE_TAB_ID, DICTIONARY_TAB_ID],
};
