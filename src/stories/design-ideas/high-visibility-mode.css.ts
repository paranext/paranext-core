/*
 * Design idea: a high visibility mode, switched on from the user menu. Controls get stronger edges
 * and contrast, and the two quiet button variants get a body of their own, while every variant
 * stays distinguishable from the others:
 *
 * - default: solid primary fill (unchanged)
 * - secondary: solid secondary fill, no edge (unchanged)
 * - outline: page-colored fill inside a 2px solid edge
 * - ghost: a light tint inside a 1px dashed edge
 * - link: always underlined
 *
 * Borders, inputs, muted text and the focus ring take more contrast throughout, and a pressed toggle
 * reads as pressed by fill, edge and weight.
 *
 * Plain CSS rather than Tailwind classes: the mode restyles every control at once, and this
 * stylesheet is unlayered, so it wins over the library's layered utilities without `!important`.
 * Keyed off an attribute rather than a class so it can sit on `<body>` (which also holds portalled
 * popovers and tooltips) and still override theme variables the app writes inline on `<html>`.
 */

/** Set to `'true'` on an element to turn high visibility on for everything inside it. */
export const HIGH_VISIBILITY_ATTRIBUTE = 'data-high-visibility';

const ON = `[${HIGH_VISIBILITY_ATTRIBUTE}='true']`;

// Controls are matched by `data-variant` on any button or link, not by `data-slot`: a button wrapped
// in a popover, menu or tooltip trigger (`asChild`) takes that trigger's `data-slot` instead of
// `button`, and only its `data-variant` survives. Toggle and toggle group items carry the same
// `data-variant` values (`outline`), and a pressed one has `data-state='on'`.

export const HIGH_VISIBILITY_CSS = `
${ON} {
  --hv-edge-strong: color-mix(in oklab, var(--foreground) 85%, var(--background));
  --hv-edge: color-mix(in oklab, var(--foreground) 55%, var(--background));
  --hv-tint: color-mix(in oklab, var(--foreground) 6%, var(--background));
  --hv-tint-hover: color-mix(in oklab, var(--foreground) 13%, var(--background));
  --hv-pressed: color-mix(in oklab, var(--foreground) 18%, var(--background));
  --border: var(--hv-edge);
  --input: var(--hv-edge);
  --muted-foreground: color-mix(in oklab, var(--foreground) 82%, var(--background));
  --ring: var(--foreground);
}

/* Outline: page-colored body, 2px solid edge. The second pixel is an inset shadow, so the button
   keeps its size and nothing around it moves when the mode is switched. */
${ON} :is(button, a)[data-variant='outline'] {
  background-color: var(--background);
  border-color: var(--hv-edge-strong);
  box-shadow: inset 0 0 0 1px var(--hv-edge-strong);
}
${ON} :is(button, a)[data-variant='outline']:hover {
  background-color: var(--hv-tint-hover);
}

/* Ghost: a light tint inside a dashed edge. Secondary is a solid fill with no edge, and in the
   default theme its color equals muted, so the dashed edge, not the tint, is what tells the two
   apart. Drawn as an inset outline: some ghost buttons set \`border-0\`, and an outline needs no
   border width, so nothing moves. */
${ON} :is(button, a)[data-variant='ghost'] {
  background-color: var(--hv-tint);
  outline: 1px dashed var(--hv-edge);
  outline-offset: -1px;
}
${ON} :is(button, a)[data-variant='ghost']:is(:hover, [aria-expanded='true']) {
  background-color: var(--hv-tint-hover);
}

${ON} :is(button, a)[data-variant='link'] {
  text-decoration: underline;
  text-underline-offset: 4px;
}

/* Pressed toggles: fill, edge and weight, so "on" does not rely on a faint tint alone. */
${ON} button[data-state='on'] {
  background-color: var(--hv-pressed);
  border-color: var(--foreground);
  box-shadow: inset 0 0 0 1px var(--foreground);
  font-weight: 600;
}

/* One focus ring for everything, thick and solid, outside the control. Comes last so it also
   replaces the ghost buttons' dashed edge while they have focus. */
${ON} :focus-visible {
  outline: 3px solid var(--ring);
  outline-offset: 2px;
}
`;
