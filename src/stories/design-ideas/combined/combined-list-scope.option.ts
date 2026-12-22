import { type DesignOption, useDesignOption } from './combined-design-options';

/**
 * Where a tool tab's list can reach beyond the current chapter (the current book, every book): from
 * a scope filter in the tab itself; or only in the tool's expanded view, the tab always listing the
 * current chapter. Applies to the tabs whose list follows the editor's chapter: Biblical terms,
 * Comments, Checking Assistant and Version history.
 */
export const LIST_SCOPE_OPTION: DesignOption = {
  id: 'listScope',
  label: 'Wider scope',
  question:
    'Where a tool tab’s list can show more than the current chapter (the book, the whole project): with a scope filter in the tab, or only in the tool’s expanded view, which opens from the tab’s expand button while the tab always lists the current chapter. For Biblical terms, Comments, Checking Assistant and Version history.',
  choices: [
    { value: 'inTab', label: 'Scope filter in the tab' },
    { value: 'expandedOnly', label: 'Wider scope only in the expanded view' },
  ],
  defaultValue: 'inTab',
};

/** Whether only the expanded views offer a wider scope, the tabs listing the current chapter. */
export function useIsWiderScopeExpandedOnly(): boolean {
  return useDesignOption(LIST_SCOPE_OPTION) === 'expandedOnly';
}
