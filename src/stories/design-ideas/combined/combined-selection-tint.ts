/**
 * The selection tint in dark mode, for every theme. Light mode draws a selection as primary at 20%
 * (selected cards and rows at 10%); on a dark page those are too faint, so in dark mode every
 * selection is primary at {@link DARK_SELECTION_PERCENT} and muted text on it takes the foreground
 * colour.
 *
 * Contrast at 40% (WCAG, on the theme's background / card / muted surface):
 *
 * - Platform dark: the tint 3.62 / 3.62 / 3.50 against its surface; foreground 5.27 / 5.27 / 3.99.
 *   Platform's dark primary is near-white, so the tint lightens the surface: on the muted surface
 *   the foreground is under 4.5:1, and its muted text (slate-400) would be under 4.5:1 anywhere,
 *   hence muted text taking the foreground colour.
 * - Paratext dark: the tint 1.34 / 1.33 / 1.26 (its dark primary is a deep orange, so the tint shows
 *   as hue more than lightness); foreground 14.09 / 12.33 / 10.93.
 * - Paratext logo dark: the lime at 40%, 2.71 / 2.74 / 2.12 (its muted surface is the logo's olive);
 *   foreground 6.98 / 5.99 / 3.98.
 * - Cappuccino dark: 2.17 / 2.16 / 2.09; foreground 7.02 / 6.47 / 5.88.
 */

/**
 * Where the sketch draws a selection: primary at 20% (`tw:bg-primary/20`, or the same on a pressed
 * toggle), the picked source word (`exegetical-clauses.data.ts`), and selected cards, rows and
 * pressed filter cards at 10% (`cardSelectionClassName`, the Biblical terms table's selected row,
 * the current occurrence, the selected version) or the picked conflict choice at 5%. The primary
 * tints of banners, chips and hovers are not selections, so the 10% one counts only on an element
 * that is selected, current or pressed, or that keeps it under the pointer as a selection does.
 */
const SELECTION_SELECTORS = [
  '[class~="tw:bg-primary/20"]',
  '[class~="tw:data-[state=on]:bg-primary/20"][data-state="on"]',
  '.slt-word[data-picked]',
  '[class~="tw:bg-primary/10"]:is([aria-selected="true"], [aria-current]:not([aria-current="false"]), [aria-pressed="true"], [class~="tw:hover:bg-primary/10!"])',
  '[class~="tw:bg-primary/5"][class~="tw:border-primary"]',
].join(', ');

/** Primary's share of a selection's background in dark mode. */
const DARK_SELECTION_PERCENT = 40;

/**
 * The classes on `<html>` that mark dark mode: `dark` for Platform (and Shadcn), `paratext-dark`
 * for Paratext and the themes built on it (`lib/platform-bible-react/.storybook/theme-apply.ts`).
 */
const DARK_THEME_SELECTOR = 'html:is(.dark, .paratext-dark)';

/**
 * A selected card or row keeps primary at 10% under the pointer with an important hover class,
 * which outranks this sheet's background colour. On hover a layer of primary at a third goes over
 * that 10%, which adds up to the same 40%.
 */
const IMPORTANT_HOVER_TOP_UP = `color-mix(in oklab, var(--primary) ${((DARK_SELECTION_PERCENT - 10) / 90) * 100}%, transparent)`;

export const DARK_SELECTION_CSS = `
${DARK_THEME_SELECTOR} :is(${SELECTION_SELECTORS}) {
  --muted-foreground: var(--foreground);
  background-color: color-mix(in oklab, var(--primary) ${DARK_SELECTION_PERCENT}%, transparent);
}
${DARK_THEME_SELECTOR} :is(${SELECTION_SELECTORS})[class~="tw:hover:bg-primary/10!"]:hover {
  background-image: linear-gradient(${IMPORTANT_HOVER_TOP_UP}, ${IMPORTANT_HOVER_TOP_UP});
}`;
