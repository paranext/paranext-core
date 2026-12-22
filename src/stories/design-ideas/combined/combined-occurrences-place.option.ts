import { type DesignOption, useDesignOption } from './combined-design-options';

/**
 * Where the occurrences of a Biblical term or a Dictionary sense show, alike in both tools: listed
 * in a panel beside the project text; only highlighted in the text, where the bar's Previous and
 * Next and a click on one select it; over the tool's list (the terms list, the Dictionary's entry),
 * with a way back to it; or in a resizable drawer from the right over that list, leaving its rows'
 * leading strip (found mark and count) showing. Biblical terms also lists them in its full view.
 */
export const OCCURRENCES_PLACE_OPTION: DesignOption = {
  id: 'occurrencesPlace',
  label: 'Occurrences',
  question:
    'Where the occurrences of a Biblical term or a Dictionary sense show: listed in a panel beside the project text; only highlighted in the text (step with the bar’s arrows or click one); over the terms list or the Dictionary’s entry, with Back; or in a drawer that slides in from the right over that list, leaving each row’s found mark and count showing to click another (drag its edge to resize). Biblical terms also lists them in its full view.',
  choices: [
    { value: 'panel', label: 'i) Middle column list' },
    { value: 'drillDown', label: 'ii) Right column drilldown' },
    { value: 'textOnly', label: 'iv) In the text only' },
    { value: 'drawer', label: 'vi) Right column drawer' },
  ],
  defaultValue: 'panel',
};

/** Where occurrences show, as {@link OCCURRENCES_PLACE_OPTION} names its choices. */
export type OccurrencesPlace = 'panel' | 'textOnly' | 'drillDown' | 'drawer';

/** The chosen place for occurrences. */
export function useOccurrencesPlace(): OccurrencesPlace {
  const value = useDesignOption(OCCURRENCES_PLACE_OPTION);
  return value === 'textOnly' || value === 'drillDown' || value === 'drawer' ? value : 'panel';
}
