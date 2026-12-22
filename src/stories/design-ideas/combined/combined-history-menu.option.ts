import { type DesignOption, useDesignOption } from './combined-design-options';

/**
 * How the title bar's history dropdown lays out the history: Back and Forward as two columns of the
 * places that way, or one narrow column of Back and Forward side by side over the place one step
 * back, the current place with its favorite star and the place one step forward. Offered only in
 * the Navigation story; every other story keeps the columns.
 */
export const HISTORY_MENU_OPTION: DesignOption = {
  id: 'historyMenu',
  label: 'History',
  question:
    'How the history dropdown beside the reference control lays out the history: Back and Forward as two columns of places, or one column with the previous, current and next place.',
  choices: [
    { value: 'columns', label: 'Current' },
    { value: 'singleColumn', label: 'Single column' },
  ],
  defaultValue: 'columns',
};

/** The layout {@link HISTORY_MENU_OPTION} picks. */
export function useHistoryMenuLayout(): 'columns' | 'singleColumn' {
  return useDesignOption(HISTORY_MENU_OPTION) === 'singleColumn' ? 'singleColumn' : 'columns';
}
