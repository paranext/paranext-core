/**
 * The selection tint in dark mode, for every theme. The sketch draws a selection as primary at 20%,
 * which is too faint on a dark page, so in dark mode it is primary at {@link DARK_SELECTION_PERCENT}
 * and muted text on it takes the foreground colour.
 *
 * Contrast at 35% (WCAG, on the theme's background / card / muted surface):
 *
 * - Platform dark: the tint 3.02 / 3.02 / 3.02 against its surface; foreground 6.32 / 6.32 / 4.62.
 *   Platform's dark primary is near-white, so the tint lightens the surface and caps the
 *   percentage: at 40% the foreground drops to 3.99 on the muted surface, and its muted text
 *   (slate-400) is under 4.5:1 above 20%, hence muted text taking the foreground colour.
 * - Paratext dark: the tint 1.28 / 1.27 / 1.22 (its dark primary is a deep orange, so the tint shows
 *   as hue more than lightness); foreground 14.82 / 12.87 / 11.31.
 * - Paratext logo dark: the lime at 35%, 2.34 / 2.40 / 2.32; foreground 8.10 / 6.83 / 5.95.
 *
 * Light mode is unchanged: primary at 20% in Platform and Paratext, and the logo's lime in the
 * Paratext logo theme (`combined-logo-theme.ts`).
 */

/**
 * Where the sketch draws a selection as primary at 20% (`tw:bg-primary/20`, or the same on a
 * pressed toggle) or the picked source word (`exegetical-clauses.data.ts`). Hover tints of primary
 * are not selections and stay as they are.
 */
export const SELECTION_SELECTORS = [
  '[class~="tw:bg-primary/20"]',
  '[class~="tw:data-[state=on]:bg-primary/20"][data-state="on"]',
  '.slt-word[data-picked]',
].join(', ');

/** Primary's share of a selection's background in dark mode. */
const DARK_SELECTION_PERCENT = 35;

/**
 * The classes on `<html>` that mark dark mode: `dark` for Platform (and Shadcn), `paratext-dark`
 * for Paratext and the Paratext logo theme (`lib/platform-bible-react/.storybook/theme-apply.ts`).
 */
const DARK_THEME_SELECTOR = 'html:is(.dark, .paratext-dark)';

export const DARK_SELECTION_CSS = `
${DARK_THEME_SELECTOR} :is(${SELECTION_SELECTORS}) {
  --muted-foreground: var(--foreground);
  background-color: color-mix(in oklab, var(--primary) ${DARK_SELECTION_PERCENT}%, transparent);
}`;
