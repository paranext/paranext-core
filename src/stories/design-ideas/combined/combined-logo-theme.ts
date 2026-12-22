/**
 * The "Paratext logo" design theme: the Paratext theme with its colours taken from the Paratext
 * logo, the lime disc (#bdd349) and the dark olive ink (#3f511f) of `paratext-10-studio`'s
 * `assets/icon.svg` (the same two colours as `paratext-project-logo.component.tsx`).
 *
 * The artifact's Theme select (`.storybook-artifact/picker.js`) picks it: it keeps the Paratext
 * family, so light and dark come from the Paratext theme, and adds {@link LOGO_THEME_CLASS} to the
 * page. Everything not set here (background, foreground, card, border, destructive) stays the
 * Paratext theme's.
 *
 * In both modes primary is the lime with olive text on it (5.22:1), and accent, ring and the
 * sidebar's colours are shades of it. The olive is the muted colour:
 *
 * - Light: the muted surface is a pale lime (the lime at 20% on white), since an olive surface would
 *   be a dark block on a light page; muted text is the olive (8.72:1 on white, 7.89:1 on the muted
 *   surface). Accent is the lime at 25% on white with olive text (7.69:1); the ring is halfway
 *   between the lime and the olive (3.47:1 on white). Lime text on a light page is 1.67:1, so
 *   primary-coloured text does not read in light mode.
 * - Dark: the muted surface is the olive, with pale lime-grey muted text (12.38:1 on the background,
 *   10.71:1 on cards, 5.51:1 on the olive). Accent is the lime at 25% on the dark background with
 *   pale lime text (8.73:1); the ring is the lime.
 *
 * Selections are primary at the shares every theme uses (`combined-selection.ts`). In light the
 * lime shows faintly on white (1.11:1 for a selected item, a selected card fainter still); in dark
 * it stands out more (1.51:1 for a selected item against the background).
 */

/** The class on `<html>` while the theme is chosen; must match `picker.js`. */
export const LOGO_THEME_CLASS = 'paratext-logo';

const LOGO_LIME = '#bdd349';
const LOGO_OLIVE = '#3f511f';
/** The lime at 20% on white. */
const LIME_MUTED = '#f2f6db';
/** The lime at 25% on white. */
const LIME_PALE = '#eef4d2';
/** Halfway between the lime and the olive. */
const LIME_OLIVE = '#7e9234';
/** The lime at 25% on the Paratext dark background. */
const LIME_DARK = '#383e19';
/** A pale lime: text on the dark accent. */
const LIME_LIGHT = '#dee9a4';
/** A pale lime-grey: muted text in dark mode. */
const LIME_GREY = '#c9d39a';

const sharedVariables = (accent: string, accentForeground: string, ring: string) => `
  --primary: ${LOGO_LIME};
  --primary-foreground: ${LOGO_OLIVE};
  --accent: ${accent};
  --accent-foreground: ${accentForeground};
  --ring: ${ring};
  --sidebar-primary: ${LOGO_LIME};
  --sidebar-primary-foreground: ${LOGO_OLIVE};
  --sidebar-accent: ${accent};
  --sidebar-accent-foreground: ${accentForeground};
  --sidebar-ring: ${ring};`;

export const LOGO_THEME_CSS = `
html.${LOGO_THEME_CLASS}.paratext-light {${sharedVariables(LIME_PALE, LOGO_OLIVE, LIME_OLIVE)}
  --muted: ${LIME_MUTED};
  --muted-foreground: ${LOGO_OLIVE};
}
html.${LOGO_THEME_CLASS}.paratext-dark {${sharedVariables(LIME_DARK, LIME_LIGHT, LOGO_LIME)}
  --muted: ${LOGO_OLIVE};
  --muted-foreground: ${LIME_GREY};
}`;
