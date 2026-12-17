/**
 * How changed words show in every diff of the combined window — a comment's conflict, Find's
 * Replace preview and Version history — as one setting, so the same change reads the same
 * everywhere. Changing it in any of their menus changes it for all of them, and it is kept for the
 * next visit.
 */
import { DropdownMenuRadioGroup, DropdownMenuRadioItem } from 'platform-bible-react';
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
};

const STORAGE_KEY = 'combined-designs.diffStyle';
const DEFAULT_STYLE: DiffStyle = 'greenRed';

function isDiffStyle(value: unknown): value is DiffStyle {
  return DIFF_STYLES.some((style) => style.id === value);
}

function readStoredStyle(): DiffStyle {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return isDiffStyle(stored) ? stored : DEFAULT_STYLE;
  } catch {
    // Storage can be unavailable (a sandboxed frame); the default style is used then.
    return DEFAULT_STYLE;
  }
}

let style: DiffStyle = readStoredStyle();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useDiffStyle(): DiffStyle {
  return useSyncExternalStore(subscribe, () => style);
}

export function setDiffStyle(next: DiffStyle) {
  if (next === style) return;
  style = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Without storage the choice still holds until the page reloads.
  }
  listeners.forEach((listener) => listener());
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
