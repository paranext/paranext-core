import { type DesignOption, useDesignOption } from './combined-design-options';

/**
 * Where the occurrences of a Biblical term or a Dictionary entry show: listed in a panel beside the
 * project text, or only highlighted in the text, where the bar's Previous and Next and a click on
 * one select it. Biblical terms still lists them in its full view. Drill down in the list and
 * Drawer over the list are Biblical terms' alone: its tab shows the selected term's occurrences
 * over its terms list, with a way back to the list, or in a resizable drawer from the right that
 * leaves the list's found column showing; the Dictionary lists them in its panel beside the text
 * then.
 */
export const OCCURRENCES_PLACE_OPTION: DesignOption = {
  id: 'occurrencesPlace',
  label: 'Occurrences',
  question:
    'Where the occurrences of a Biblical term or a Dictionary word show: listed in a panel beside the project text, or only highlighted in the text (step with the bar’s arrows or click one). Biblical terms still lists them in its full view. Drill down in the list (Biblical terms only) shows a selected term’s occurrences over the terms list in its tab, with Back to term list. Drawer over the list (Biblical terms only) slides them in from the right over the terms list, leaving each term’s found mark and count showing to click another; drag its edge to resize. The Dictionary keeps its panel with either.',
  choices: [
    { value: 'panel', label: 'Panel beside text' },
    { value: 'textOnly', label: 'In the text only' },
    { value: 'drillDown', label: 'Drill down in the list' },
    { value: 'drawer', label: 'Drawer over the list' },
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

/** Whether occurrences show only as highlights in the project text, never in a panel beside it. */
export function useIsOccurrencesInTextOnly(): boolean {
  return useOccurrencesPlace() === 'textOnly';
}
