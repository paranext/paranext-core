/**
 * The Version history bet's open design questions, as the strip above the window switches them.
 * Read the current answer with `useDesignOption`.
 */
import type { DesignOption } from '../combined-design-options';

export type DiffPlacement = 'drilldown' | 'dropdown' | 'dialog';
export type LargeDiffs = 'chapter' | 'book';
export type RestoreOptions = 'minimal' | 'full';
export type VersionFiltering = 'none' | 'aligned' | 'current';

export const DIFF_PLACEMENT_OPTION: DesignOption = {
  id: 'versionHistory.q1',
  label: 'Q1 Diff placement',
  question:
    'Where to show the diff? Drilling down in the editor lets you click through the history but hides the current text; a dropdown like Paratext 9’s Compare versions does not allow filtering; a full-window dialog with the project text side by side may not feel like Power.',
  choices: [
    { value: 'drilldown', label: 'In the editor' },
    { value: 'dropdown', label: 'Version dropdown' },
    { value: 'dialog', label: 'Side-by-side dialog' },
  ],
  defaultValue: 'drilldown',
};

export const LARGE_DIFFS_OPTION: DesignOption = {
  id: 'versionHistory.q2',
  label: 'Q2 Large diffs',
  question:
    'The diff is small in the example but could be large in reality: is navigation needed inside it? Paratext 9 shows one chapter at a time.',
  choices: [
    { value: 'chapter', label: 'One chapter' },
    { value: 'book', label: 'Whole book' },
  ],
  defaultValue: { saroj: 'chapter', donna: 'book' },
};

export const RESTORE_OPTIONS_OPTION: DesignOption = {
  id: 'versionHistory.q3',
  label: 'Q3 Restore',
  question:
    'The restore options and their presentation are more overwhelming than in Paratext 9, which has one restore operation and a book selection with nothing else on the screen.',
  choices: [
    { value: 'minimal', label: 'Chapter + single changes' },
    { value: 'full', label: 'Restore dialog' },
  ],
  defaultValue: { saroj: 'minimal', donna: 'full' },
};

export const FILTERING_OPTION: DesignOption = {
  id: 'versionHistory.q4',
  label: 'Q4 Filters',
  question: 'Filtering versions should align with the other tools’ lists.',
  choices: [
    { value: 'none', label: 'None' },
    { value: 'aligned', label: 'Inline, as Comments' },
    { value: 'current', label: 'Filters popover' },
  ],
  defaultValue: { saroj: 'none', donna: 'aligned' },
};

export const VERSION_HISTORY_DESIGN_OPTIONS: readonly DesignOption[] = [
  DIFF_PLACEMENT_OPTION,
  LARGE_DIFFS_OPTION,
  RESTORE_OPTIONS_OPTION,
  FILTERING_OPTION,
];

/** Narrows an option's string value to one of its choices, falling back to the first. */
function pick<T extends string>(value: string, choices: readonly T[]): T {
  return choices.find((choice) => choice === value) ?? choices[0];
}

export const toDiffPlacement = (value: string) =>
  pick<DiffPlacement>(value, ['drilldown', 'dropdown', 'dialog']);
export const toLargeDiffs = (value: string) => pick<LargeDiffs>(value, ['chapter', 'book']);
export const toRestoreOptions = (value: string) => pick<RestoreOptions>(value, ['minimal', 'full']);
export const toVersionFiltering = (value: string) =>
  pick<VersionFiltering>(value, ['none', 'aligned', 'current']);
export const VERSION_HISTORY_TAB_ID = 'combined-version-history-tab';
