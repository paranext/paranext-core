/**
 * How every diff of the combined window shows, as one set of view options, so the same change reads
 * the same everywhere: the style of changed words ("Display changes as"), the layout and invisible
 * characters. Changing an option in any diff's menu changes it for all of them, and the options are
 * kept for the next visit. There is no font option of its own: the text is monospace exactly while
 * invisible characters show ({@link isMonospaceOf}), so the `·` and `→` symbols line up, and the two
 * can never disagree.
 *
 * The places that show a diff and read these options:
 *
 * - Comments: a conflict comment's changes (`DiffText` and the ⋮ `DiffOptions` menu in
 *   `bets/comments-thread.tsx`, used in the list and in `bets/comments-thread-dialog.tsx`). Style
 *   and invisible characters; its two-column view is fixed by where it shows (the comment window),
 *   so it ignores the layout.
 * - Find's Replace preview: each result's change (`bets/find.bet.tsx`, menu in
 *   `bets/find-view-options.tsx`). All options; the layout is Arrow, Inline or Block.
 * - Version history: a version's change (`SegmentsText`, `VersionChangeText` and the ⋮
 *   `ViewOptionsMenu` in `bets/version-history-editor.tsx`). All options; its layout reads Block as
 *   Side by side and Arrow as Inline.
 *
 * Any new place that shows a diff must read these options (`useDiffViewOptions`, `useDiffClasses`,
 * `useDiffTextDisplay`) and offer them in its menu with the shared pieces here
 * (`DiffStyleRadioGroup` under "Display changes as", `DiffTextOptionItems`), and be added to this
 * list.
 */
import {
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from 'platform-bible-react';
import { useSyncExternalStore } from 'react';

export type DiffStyle = 'blueGray' | 'greenRed' | 'underlineStrike' | 'underlineSuper';

export const DIFF_STYLES: readonly { id: DiffStyle; label: string }[] = [
  { id: 'blueGray', label: 'Blue/gray highlight' },
  { id: 'greenRed', label: 'Green/red highlight' },
  { id: 'underlineStrike', label: 'Underline/strikethrough' },
  { id: 'underlineSuper', label: 'Underline/superscript' },
];

/** Classes for an `<ins>` (added words) and a `<del>` (removed words) in each style. */
export const DIFF_STYLE_CLASSES: Record<DiffStyle, { ins: string; del: string }> = {
  greenRed: {
    ins: 'tw:rounded-sm tw:bg-green-500/25 tw:no-underline',
    del: 'tw:rounded-sm tw:bg-red-500/25 tw:no-underline',
  },
  // Blue against gray, so it reads without telling red from green.
  blueGray: {
    ins: 'tw:rounded-sm tw:bg-sky-500/30 tw:no-underline',
    del: 'tw:rounded-sm tw:bg-muted tw:text-muted-foreground tw:no-underline',
  },
  underlineStrike: {
    ins: 'tw:underline',
    del: 'tw:text-destructive tw:line-through',
  },
  underlineSuper: {
    ins: 'tw:underline',
    del: 'tw:align-super tw:text-[0.7em] tw:text-destructive tw:no-underline',
  },
};

export const DIFF_STYLE_STRINGS = {
  displayChangesAs: 'Display changes as',
  old: 'old',
  new: 'new',
  showInvisible: 'Show invisible characters',
  showInvisibleDescription: 'Show symbols for whitespace',
};

/**
 * How a change is laid out: `'arrow'` the removed words, an arrow, then the added ones; `'inline'`
 * one text with both marked; `'block'` the earlier and the new wording apart (two lines in Find,
 * two columns in Version history).
 */
export type DiffLayout = 'arrow' | 'inline' | 'block';

export type DiffViewOptions = {
  style: DiffStyle;
  layout: DiffLayout;
  /** Also sets the font: see {@link isMonospaceOf}. */
  isInvisibleShown: boolean;
};

const DIFF_VIEW_OPTION_KEYS: readonly (keyof DiffViewOptions)[] = [
  'style',
  'layout',
  'isInvisibleShown',
];

const STORAGE_KEY = 'combined-designs.diffViewOptions';
/** Where the style and Version history's layout were kept before they joined these options. */
const EARLIER_STYLE_KEY = 'combined-designs.diffStyle';
const EARLIER_HISTORY_LAYOUT_KEY = 'combined-designs.historyDiffLayout';

const DEFAULT_OPTIONS: DiffViewOptions = {
  style: 'greenRed',
  layout: 'inline',
  isInvisibleShown: false,
};

function isDiffStyle(value: unknown): value is DiffStyle {
  return DIFF_STYLES.some((option) => option.id === value);
}

function isDiffLayout(value: unknown): value is DiffLayout {
  return value === 'arrow' || value === 'inline' || value === 'block';
}

function readStoredOptions(): DiffViewOptions {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (stored && typeof stored === 'object') {
      // An `isMonospace` kept by an earlier version is ignored, and dropped at the next change.
      const record: Partial<Record<keyof DiffViewOptions, unknown>> = stored;
      return {
        style: isDiffStyle(record.style) ? record.style : DEFAULT_OPTIONS.style,
        layout: isDiffLayout(record.layout) ? record.layout : DEFAULT_OPTIONS.layout,
        isInvisibleShown: record.isInvisibleShown === true,
      };
    }
    const earlierStyle = window.localStorage.getItem(EARLIER_STYLE_KEY);
    const isEarlierSideBySide =
      window.localStorage.getItem(EARLIER_HISTORY_LAYOUT_KEY) === 'sideBySide';
    return {
      ...DEFAULT_OPTIONS,
      style: isDiffStyle(earlierStyle) ? earlierStyle : DEFAULT_OPTIONS.style,
      layout: isEarlierSideBySide ? 'block' : DEFAULT_OPTIONS.layout,
    };
  } catch {
    // Storage can be unavailable (a sandboxed frame), or hold something unreadable; the defaults
    // are used then.
    return DEFAULT_OPTIONS;
  }
}

let options: DiffViewOptions = readStoredOptions();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useDiffViewOptions(): DiffViewOptions {
  return useSyncExternalStore(subscribe, () => options);
}

export function setDiffViewOptions(patch: Partial<DiffViewOptions>) {
  const next = { ...options, ...patch };
  if (DIFF_VIEW_OPTION_KEYS.every((key) => next[key] === options[key])) return;
  options = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Without storage the choice still holds until the page reloads.
  }
  listeners.forEach((listener) => listener());
}

export function useDiffStyle(): DiffStyle {
  return useDiffViewOptions().style;
}

export function setDiffStyle(next: DiffStyle) {
  setDiffViewOptions({ style: next });
}

/** Symbols for whitespace and invisible characters, as the real Find shows them. */
const INVISIBLE_CHARACTER_SYMBOLS: Record<string, string> = {
  '\u0020': '·',
  '\u00a0': '[Nbsp]',
  '\u200b': '‹ZW›',
  '\u200c': '‹ZWN›',
  '\u200d': '‹ZWJ›',
  '\u200e': '‹LRM›',
  '\u200f': '‹RLM›',
  '\u2060': '‹WJ›',
  '\u202f': '·',
  '\u2009': '·',
  '\u200a': '·',
  '\u2002': '·',
  '\u2003': '·',
  '\u3000': '·',
};
// An alternation rather than a character class: the joiners would combine with their neighbours
// inside a class.
const INVISIBLE_CHARACTER_PATTERN = new RegExp(
  Object.keys(INVISIBLE_CHARACTER_SYMBOLS).join('|'),
  'g',
);

export function withInvisibleCharacters(text: string): string {
  return text.replace(INVISIBLE_CHARACTER_PATTERN, (char) => INVISIBLE_CHARACTER_SYMBOLS[char]);
}

/** Whether a diff's text is monospace: exactly while invisible characters show. */
export function isMonospaceOf(current: DiffViewOptions): boolean {
  return current.isInvisibleShown;
}

/**
 * What the invisible-characters option does to a diff's text and its font: `show` turns its text
 * into what to render, `fontClass` replaces the text's own font class, and `breakClass` lets a line
 * without spaces (once they show as `·`) still wrap.
 */
export function useDiffTextDisplay(defaultFontClass = 'tw:font-serif') {
  const current = useDiffViewOptions();
  const { isInvisibleShown } = current;
  return {
    show: (text: string) => (isInvisibleShown ? withInvisibleCharacters(text) : text),
    fontClass: isMonospaceOf(current) ? 'tw:font-mono' : defaultFontClass,
    breakClass: isInvisibleShown ? 'tw:break-all' : '',
  };
}

/** The classes for added and removed words in the style chosen now. */
export function useDiffClasses() {
  return DIFF_STYLE_CLASSES[useDiffStyle()];
}

/**
 * The styles as radio items for a dropdown menu, each with an "old new" sample; put it under a
 * label reading {@link DIFF_STYLE_STRINGS.displayChangesAs}.
 */
export function DiffStyleRadioGroup() {
  const current = useDiffStyle();
  return (
    <DropdownMenuRadioGroup
      value={current}
      onValueChange={(value) => isDiffStyle(value) && setDiffStyle(value)}
    >
      {DIFF_STYLES.map((option) => (
        <DropdownMenuRadioItem key={option.id} value={option.id}>
          <span>
            <del className={DIFF_STYLE_CLASSES[option.id].del}>{DIFF_STYLE_STRINGS.old}</del>{' '}
            <ins className={DIFF_STYLE_CLASSES[option.id].ins}>{DIFF_STYLE_STRINGS.new}</ins>
          </span>
          <span className="tw:ms-2">{option.label}</span>
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  );
}

/** Show invisible characters (which also turns on the monospace font) as a dropdown menu item. */
export function DiffTextOptionItems() {
  const { isInvisibleShown } = useDiffViewOptions();
  return (
    <DropdownMenuCheckboxItem
      checked={isInvisibleShown}
      title={DIFF_STYLE_STRINGS.showInvisibleDescription}
      onCheckedChange={(checked) => setDiffViewOptions({ isInvisibleShown: checked === true })}
    >
      {DIFF_STYLE_STRINGS.showInvisible}
    </DropdownMenuCheckboxItem>
  );
}
