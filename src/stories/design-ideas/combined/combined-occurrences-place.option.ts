import { type DesignOption, useDesignOption } from './combined-design-options';

/**
 * Where the occurrences of a Biblical term or a Dictionary entry show: listed in a panel beside the
 * project text, or only highlighted in the text, where the bar's Previous and Next and a click on
 * one select it. Biblical terms still lists them in its full view.
 */
export const OCCURRENCES_PLACE_OPTION: DesignOption = {
  id: 'occurrencesPlace',
  label: 'Occurrences',
  question:
    'Where the occurrences of a Biblical term or a Dictionary word show: listed in a panel beside the project text, or only highlighted in the text (step with the bar’s arrows or click one). Biblical terms still lists them in its full view.',
  choices: [
    { value: 'panel', label: 'Panel beside text' },
    { value: 'textOnly', label: 'In the text only' },
  ],
  defaultValue: 'panel',
};

/** Whether occurrences show only as highlights in the project text, never in a panel beside it. */
export function useIsOccurrencesInTextOnly(): boolean {
  return useDesignOption(OCCURRENCES_PLACE_OPTION) === 'textOnly';
}
