/**
 * The "Cappuccino" design theme: coffee browns and milk-foam creams on the Paratext theme.
 *
 * The artifact's Theme select (`.storybook-artifact/picker.js`) picks it: it keeps the Paratext
 * family, so light and dark come from the Paratext theme's classes, and adds
 * {@link CAPPUCCINO_THEME_CLASS} to the page. Everything not set here (destructive, warning, chart
 * colours) stays the Paratext theme's.
 *
 * Contrast (WCAG):
 *
 * - Light: surfaces only faintly warm (near-white, a trace of cream), so the browns carry the theme;
 *   coffee-brown buttons with cream text 7.05:1; foreground 15.76 on the background and 16.30 on
 *   cards; muted text 7.29 on the background and 6.76 on the muted surface. Secondary text 11.85,
 *   accent text 11.35; ring 3.61 on the background.
 * - Dark: a lighter milk-coffee primary with espresso text 6.35:1 (a dark brown would vanish on the
 *   espresso page); cream foreground 15.22 on the background and 13.95 on cards; muted text 8.32
 *   and 7.63. Secondary text 11.42, accent text 10.13; ring 7.12.
 *
 * Selections: light keeps primary at 20%, which shows about as Paratext's does on white (1.36:1
 * against the background); text on it 11.58, muted text 5.36. Dark uses the tint every theme uses
 * (`combined-selection-tint.ts`): the milk coffee at 40%, 2.17 against the background, with
 * foreground 7.02 / 6.47 / 5.88 on it over the background, card and muted surfaces.
 */

/** The class on `<html>` while the theme is chosen; must match `picker.js`. */
export const CAPPUCCINO_THEME_CLASS = 'cappuccino';

const ESPRESSO_INK = '#2b1d14';
const CREAM = '#f3e9dc';

const LIGHT = {
  background: '#fcfbf9',
  foreground: ESPRESSO_INK,
  card: '#ffffff',
  popover: '#ffffff',
  primary: '#6f4e37',
  primaryForeground: '#fdf8f1',
  secondary: '#f3eee8',
  secondaryForeground: '#3b2a1e',
  muted: '#f5f2ee',
  mutedForeground: '#66503f',
  accent: '#f0e9e0',
  accentForeground: '#3b2a1e',
  border: '#e7e0d8',
  ring: '#a67c52',
  sidebar: '#f8f6f3',
};

const DARK = {
  background: '#1c1310',
  foreground: CREAM,
  card: '#271b16',
  popover: '#271b16',
  primary: '#c49a6c',
  primaryForeground: ESPRESSO_INK,
  secondary: '#3a2a20',
  secondaryForeground: CREAM,
  muted: '#33251d',
  mutedForeground: '#bfac98',
  accent: '#3e2d22',
  accentForeground: '#f0e0cc',
  border: '#4a382c',
  ring: '#c49a6c',
  sidebar: '#271b16',
};

function themeVariables(colors: typeof LIGHT): string {
  return `
  --background: ${colors.background};
  --foreground: ${colors.foreground};
  --card: ${colors.card};
  --card-foreground: ${colors.foreground};
  --popover: ${colors.popover};
  --popover-foreground: ${colors.foreground};
  --primary: ${colors.primary};
  --primary-foreground: ${colors.primaryForeground};
  --secondary: ${colors.secondary};
  --secondary-foreground: ${colors.secondaryForeground};
  --muted: ${colors.muted};
  --muted-foreground: ${colors.mutedForeground};
  --accent: ${colors.accent};
  --accent-foreground: ${colors.accentForeground};
  --border: ${colors.border};
  --input: ${colors.border};
  --ring: ${colors.ring};
  --sidebar: ${colors.sidebar};
  --sidebar-foreground: ${colors.foreground};
  --sidebar-primary: ${colors.primary};
  --sidebar-primary-foreground: ${colors.primaryForeground};
  --sidebar-accent: ${colors.accent};
  --sidebar-accent-foreground: ${colors.accentForeground};
  --sidebar-border: ${colors.border};
  --sidebar-ring: ${colors.ring};`;
}

export const CAPPUCCINO_THEME_CSS = `
html.${CAPPUCCINO_THEME_CLASS}.paratext-light {${themeVariables(LIGHT)}
}
html.${CAPPUCCINO_THEME_CLASS}.paratext-dark {${themeVariables(DARK)}
}`;
