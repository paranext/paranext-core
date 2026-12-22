/**
 * The Exegetical research bet: the Source Language Tools take the top of column 1, above Model text
 * (the Hebrew of Genesis 1 beside the Berean Standard Bible), and clicking a word opens its entry
 * in column 3's Dictionary tab. Clicking a sense, or "All senses", highlights its occurrences in
 * the project text and lists them in a panel beside the project text, each with its verse of the
 * draft and the rendering marked; clicking a Genesis 1 occurrence scrolls the text to it.
 */
import type { CombinedBet } from '../combined-bet.model';
import { ExegeticalDictionaryPanel } from './exegetical-dictionary.component';
import { LeftColumn } from '../combined-left-column';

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
    'inline view. The project’s layout sets up the column (Texts in its bar, without a team ' +
    'layout), and the strip’s Left column setup offers the full set-up or a reduced one. Click a Hebrew word (or its English) there: its entry opens ' +
    'in the Dictionary tab, with the senses this verse uses marked “This verse” (try רוּחַ in 1:2, ' +
    'or יוֹם in 1:5, which uses two senses). Click a sense to highlight its occurrences in the ' +
    'project text and list them in a panel beside the text, or “All senses” to do so for every ' +
    'sense’s, grouped; the bar above the text names the entry (“Dictionary: <Hebrew word>”) and switches to All books. Choosing another word closes ' +
    'the panel. Click a Genesis 1 occurrence, or step with Previous and Next occurrence in the bar above the text, to scroll the text to it and outline it there. Close, ' +
    'or Escape in the panel, ends both, and the sense keeps a muted background.',
  tabs: [
    {
      column: 'modelText',
      replacesWebViewType: MODEL_TEXT_WEB_VIEW_TYPE,
      replacesContentOnly: true,
      tab: {
        id: SOURCE_TAB_ID,
        tabTitle: STRINGS.sourceTabTitle,
        content: <LeftColumn />,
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
