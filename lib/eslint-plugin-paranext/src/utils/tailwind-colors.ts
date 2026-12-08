// Matchers for the color values Tailwind utilities take, shared by the styling rules

/** Tailwind's built-in color palettes. Theme tokens (`primary`, `muted`, ...) are not among them. */
const PALETTES = [
  'slate',
  'gray',
  'zinc',
  'neutral',
  'stone',
  'mauve',
  'olive',
  'mist',
  'taupe',
  'red',
  'orange',
  'amber',
  'yellow',
  'lime',
  'green',
  'emerald',
  'teal',
  'cyan',
  'sky',
  'blue',
  'indigo',
  'violet',
  'purple',
  'fuchsia',
  'pink',
  'rose',
];

/** Utilities that take a color. Border sides include the logical ones (`border-s`, `border-bs`). */
const COLOR_PROPERTIES = [
  'bg',
  'text',
  'border(?:-(?:[xytrblse]|bs|be))?',
  'outline',
  'ring(?:-offset)?',
  'inset-ring',
  'divide',
  'from',
  'via',
  'to',
  'placeholder',
  'caret',
  'fill',
  'stroke',
  'decoration',
  'accent',
  'shadow',
  'inset-shadow',
  'drop-shadow',
  'text-shadow',
];

/** Shadow utilities, which take either a shadow (`shadow-md`) or only its color (`shadow-red-500`) */
const SHADOW_PROPERTIES = ['shadow', 'inset-shadow', 'drop-shadow', 'text-shadow'];

const PALETTE_SHADE = `(?:${PALETTES.join('|')})-\\d{2,3}`;
const COLOR_FUNCTION = '(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\\(';
/** An opacity modifier: `/50` or `/[0.3]` */
const OPACITY_MODIFIER = '(?:\\/\\d+|\\/\\[[^\\]]*\\])?';

/**
 * A fixed color, which does not follow the light and dark themes: a palette shade, black, white, or
 * an arbitrary hex or color function (`[#fff]`, `[color:#fff]`, `[rgb(0,0,0)]`). A color function
 * built on a CSS variable (`[hsl(var(--primary))]`) follows the theme, so it is not fixed.
 */
const FIXED_COLOR =
  `(?:${PALETTE_SHADE}|black|white|` +
  `\\[(?:color:)?(?:#[0-9a-fA-F]{3,8}|${COLOR_FUNCTION}(?!.*var\\().*\\))\\])`;

/** Any color value: a fixed color, a keyword color, or an arbitrary color however it is built */
const ANY_COLOR =
  `(?:${PALETTE_SHADE}|black|white|transparent|current|inherit|` +
  `\\[(?:color:[^\\]]+|#[0-9a-fA-F]{3,8}|${COLOR_FUNCTION}.*\\))\\])`;

const HARDCODED_COLOR_UTILITY = new RegExp(
  `^(?:${COLOR_PROPERTIES.join('|')})-${FIXED_COLOR}${OPACITY_MODIFIER}$`,
);

const COLOR_ONLY_SHADOW_UTILITY = new RegExp(
  `^(?:${SHADOW_PROPERTIES.join('|')})-${ANY_COLOR}${OPACITY_MODIFIER}$`,
);

/**
 * Whether a utility (without prefix, variants or important marker) gives a color utility a fixed
 * color instead of a theme token: `text-red-500`, `bg-black/50`, `bg-[#fff]`
 */
export function isHardcodedColorUtility(utility: string): boolean {
  return HARDCODED_COLOR_UTILITY.test(utility);
}

/**
 * Whether a shadow utility (without prefix, variants or important marker) sets only the shadow's
 * color, which adds no shadow: `shadow-transparent`, `shadow-red-500`, `drop-shadow-black/10`
 */
export function isColorOnlyShadowUtility(utility: string): boolean {
  return COLOR_ONLY_SHADOW_UTILITY.test(utility);
}
