import { type DesignOption, useDesignOption } from './combined-design-options';

/**
 * Where a tool tab's list can reach beyond the current chapter (the current book, every book): from
 * a scope filter in the tab itself; or only in the tool's expanded view, the tab always listing the
 * current chapter. Applies to the tabs whose list follows the editor's chapter: Biblical terms,
 * Comments, Checking Assistant and Version history.
 */
export const LIST_SCOPE_OPTION: DesignOption = {
  id: 'listScope',
  label: 'Scope filter',
  question:
    'Where a tool tab can widen its list beyond the current chapter: in the tab, or only in its expanded view.',
  choices: [
    { value: 'inTab', label: 'In the tab' },
    { value: 'expandedOnly', label: 'Only in expanded view' },
  ],
  defaultValue: 'inTab',
};

/** Whether only the expanded views offer a wider scope, the tabs listing the current chapter. */
export function useIsWiderScopeExpandedOnly(): boolean {
  return useDesignOption(LIST_SCOPE_OPTION) === 'expandedOnly';
}
