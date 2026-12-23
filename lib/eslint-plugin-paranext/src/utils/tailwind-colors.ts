// Matchers for the color values Tailwind utilities take, used by no-hardcoded-tailwind-colors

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

const HARDCODED_COLOR_UTILITY = new RegExp(
  `^(?:${COLOR_PROPERTIES.join('|')})-${FIXED_COLOR}${OPACITY_MODIFIER}$`,
);

/**
 * An arbitrary shadow that contains a fixed color among its offsets and sizes: a hex color or a
 * color function with no function inside it, so one built on a CSS variable
 * (`hsl(var(--primary)/20%)`) does not match. As in {@link FIXED_COLOR}, CSS color names (`red`) are
 * not recognized.
 */
const SHADOW_WITH_FIXED_COLOR = new RegExp(
  `^(?:inset-|drop-|text-)?shadow-\\[.*(?:#[0-9a-fA-F]{3,8}|${COLOR_FUNCTION}[^()]*\\)).*\\]` +
    `${OPACITY_MODIFIER}$`,
);

/** A `var()`, whose fallback may hold one level of functions: `var(--x,rgb(0,0,0))` */
const CSS_VARIABLE = /var\((?:[^()]|\([^()]*\))*\)/g;

/**
 * Whether a utility (without prefix, variants or important marker) gives a color utility a fixed
 * color instead of a theme token: `text-red-500`, `bg-black/50`, `bg-[#fff]`,
 * `shadow-[0_1px_2px_#000]`
 */
export function isHardcodedColorUtility(utility: string): boolean {
  return (
    HARDCODED_COLOR_UTILITY.test(utility) ||
    // A shadow that takes its color from a variable follows the theme, whatever the fallback is
    SHADOW_WITH_FIXED_COLOR.test(utility.replace(CSS_VARIABLE, 'var()'))
  );
}
