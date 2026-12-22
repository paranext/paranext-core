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
 * - Light: coffee-brown buttons with cream text 7.05:1; foreground 15.14 on the background and 16.04
 *   on cards; muted text 7.01 and 7.42. Secondary text 10.90, accent text 10.42; ring 3.47 on the
 *   background.
 * - Dark: a lighter milk-coffee primary with espresso text 6.35:1 (a dark brown would vanish on the
 *   espresso page); cream foreground 15.22 on the background and 13.95 on cards; muted text 8.32
 *   and 7.63. Secondary text 11.42, accent text 10.13; ring 7.12.
 *
 * Selections: light keeps primary at 20%, which shows on the cream about as Paratext's does on
 * white (1.35:1 against the background); text on it 11.20, muted text 5.18. Dark uses the tint
 * every theme uses (`combined-selection-tint.ts`): the milk coffee at 35%, 1.94 against the
 * background, with foreground 7.84 / 7.18 / 6.46 on it over the background, card and muted
 * surfaces.
 */

/** The class on `<html>` while the theme is chosen; must match `picker.js`. */
export const CAPPUCCINO_THEME_CLASS = 'cappuccino';

const ESPRESSO_INK = '#2b1d14';
const CREAM = '#f3e9dc';

const LIGHT = {
  background: '#faf6f0',
  foreground: ESPRESSO_INK,
  card: '#fffdf9',
  popover: '#fffdf9',
  primary: '#6f4e37',
  primaryForeground: '#fdf8f1',
  secondary: '#efe4d6',
  secondaryForeground: '#3b2a1e',
  muted: '#f2ebe2',
  mutedForeground: '#66503f',
  accent: '#ecdfcd',
  accentForeground: '#3b2a1e',
  border: '#e2d5c4',
  ring: '#a67c52',
  sidebar: '#f5eee5',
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
