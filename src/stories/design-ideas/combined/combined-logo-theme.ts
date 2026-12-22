/**
 * The "Paratext logo" design theme: the Paratext theme with its primary, accent and ring colours
 * taken from the Paratext logo, the lime disc (#bdd349) and the dark olive ink (#3f511f) of
 * `paratext-10-studio`'s `assets/icon.svg` (the same two colours as
 * `paratext-project-logo.component.tsx`).
 *
 * The artifact's Theme select (`.storybook-artifact/picker.js`) picks it: it keeps the Paratext
 * family, so light and dark come from the Paratext theme, and adds {@link LOGO_THEME_CLASS} to the
 * page. Everything not set here stays the Paratext theme's.
 *
 * Light: olive buttons with near-white text (8.31:1), a pale lime accent with olive text (7.69:1),
 * and a ring halfway between the two logo colours (3.47:1 on white). Dark: lime buttons with olive
 * text (5.22:1), an olive accent with pale lime text (6.77:1), and a lime ring.
 */

/** The class on `<html>` while the theme is chosen; must match `picker.js`. */
export const LOGO_THEME_CLASS = 'paratext-logo';

const LOGO_LIME = '#bdd349';
const LOGO_OLIVE = '#3f511f';
/** The lime at 10% on white. */
const LIME_WHITE = '#f8fbed';
/** The lime at 25% on white. */
const LIME_PALE = '#eef4d2';
/** The lime at 50% on white. */
const LIME_LIGHT = '#dee9a4';
/** Halfway between the lime and the olive. */
const LIME_OLIVE = '#7e9234';

export const LOGO_THEME_CSS = `
html.${LOGO_THEME_CLASS}.paratext-light {
  --primary: ${LOGO_OLIVE};
  --primary-foreground: ${LIME_WHITE};
  --accent: ${LIME_PALE};
  --accent-foreground: ${LOGO_OLIVE};
  --ring: ${LIME_OLIVE};
  --sidebar-primary: ${LOGO_OLIVE};
  --sidebar-primary-foreground: ${LIME_WHITE};
  --sidebar-accent: ${LIME_PALE};
  --sidebar-accent-foreground: ${LOGO_OLIVE};
  --sidebar-ring: ${LIME_OLIVE};
}
html.${LOGO_THEME_CLASS}.paratext-dark {
  --primary: ${LOGO_LIME};
  --primary-foreground: ${LOGO_OLIVE};
  --accent: ${LOGO_OLIVE};
  --accent-foreground: ${LIME_LIGHT};
  --ring: ${LOGO_LIME};
  --sidebar-primary: ${LOGO_LIME};
  --sidebar-primary-foreground: ${LOGO_OLIVE};
  --sidebar-accent: ${LOGO_OLIVE};
  --sidebar-accent-foreground: ${LIME_LIGHT};
  --sidebar-ring: ${LOGO_LIME};
}`;
