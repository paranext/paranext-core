import { isWindowBlurPress } from '@/hooks/use-dismiss-on-window-blur.hook';

/** Defines HTML elements that can be focusable by keyboard as a CSS selector string */
const FOCUSABLE_SELECTOR = `
  a[href],
  area[href],
  input:not([disabled]),
  select:not([disabled]),
  textarea:not([disabled]),
  button:not([disabled]),
  iframe,
  object,
  embed,
  [contenteditable],
  tr:not([disabled])
`;

/** Returns true if the element is visible in the DOM */
function isVisible(el: HTMLElement): boolean {
  return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
}

/**
 * Finds all focusable elements in the given container. Focusable elements are all HTML elements
 * that can receive keyboard focus, and are not disabled or hidden from screen readers.
 *
 * @param container The container element to search for focusable elements.
 * @param uniqueQuerySelector An optional CSS selector to filter the focusable elements by.
 * @returns An array of focusable elements.
 */
export function getFocusableElements(
  container: HTMLElement,
  uniqueQuerySelector?: string,
): HTMLElement[] {
  const query = uniqueQuerySelector
    ? `${FOCUSABLE_SELECTOR}, ${uniqueQuerySelector}`
    : FOCUSABLE_SELECTOR;
  return Array.from(container.querySelectorAll<HTMLElement>(query)).filter(
    (el) => !el.hasAttribute('disabled') && !el.getAttribute('aria-hidden') && isVisible(el),
  );
}

/**
 * Tailwind classes for the keyboard focus ring on the currently highlighted list or grid item.
 *
 * Uses shadcn's standard focus-ring color token (`ring-ring/50`), but triggers on `data-selected`
 * rather than `:focus-visible`: cmdk list items are never DOM-focused (the list container owns
 * focus and items only carry `data-selected`), so `:focus-visible` can never match them.
 * `ring-inset` keeps the ring from being clipped by the scrolling list.
 *
 * `ring-2` rather than the heavier `ring-3` some controls use: these items sit in a dense grid of
 * 32px cells separated by a 4px gap, where a 3px ring on adjacent cells reads as a merged block
 * rather than a highlight on one cell.
 *
 * Consumers rendering the item on a filled background (e.g. `bg-primary` for a current chapter)
 * should override the ring color with one that contrasts against that fill — `cn` merges the later
 * `ring-*` color and drops this one, so argument order decides rather than CSS output order.
 *
 * Tailwind implements `ring-*` as a `box-shadow`, and CSS Color Adjust forces `box-shadow: none`
 * under `forced-colors: active` (Windows High Contrast). Consumers of this constant suppress the
 * `data-selected` background they would otherwise fall back on, so without the `outline` below the
 * highlight would vanish entirely there and arrowing through a list would move nothing visible.
 * `Highlight` is a system color, so it tracks whichever high-contrast theme the user has chosen.
 */
export const LIST_ITEM_KEYBOARD_FOCUS_RING =
  'tw:data-selected:ring-2 tw:data-selected:ring-ring/50 tw:data-selected:ring-inset ' +
  'tw:forced-colors:data-selected:outline-2 ' +
  'tw:forced-colors:data-selected:outline-[color:Highlight] ' +
  'tw:forced-colors:data-selected:-outline-offset-2';

/**
 * Which input device the user most recently used, tracked document-wide.
 *
 * Radix hands focus back to a trigger when the menu or popover it opened closes (`onCloseAutoFocus`
 * / `onUnmountAutoFocus`). That fires a real `focus` event with the pointer nowhere near the
 * control, so a focus listener alone cannot tell "the user tabbed here" from "a menu just closed".
 * The distinction is the input device, not the element, so it is tracked once for the document
 * rather than per component: a listener on any one element misses the keys and clicks that land
 * elsewhere, including the Escape that Radix consumes from its own document listener.
 *
 * Starts as keyboard so a control focused before any input at all is still treated as a keyboard
 * arrival.
 */
let lastInteractionModality: 'keyboard' | 'pointer' = 'keyboard';
let isModalityTrackerRegistered = false;

/**
 * Starts tracking {@link getLastInteractionModality}. Registers one pair of document listeners the
 * first time and does nothing afterwards, so any number of consumers may call it.
 *
 * React components should call `useInteractionModality` rather than this directly, which keeps the
 * registration out of render.
 */
export function trackInteractionModality() {
  if (isModalityTrackerRegistered || typeof document === 'undefined') return;
  isModalityTrackerRegistered = true;
  // Capture phase, so the modality is already correct by the time any focus handler runs.
  document.addEventListener(
    'pointerdown',
    (event) => {
      // A window blur is not the user choosing the pointer
      if (isWindowBlurPress(event)) return;
      lastInteractionModality = 'pointer';
    },
    true,
  );
  document.addEventListener(
    'keydown',
    () => {
      lastInteractionModality = 'keyboard';
    },
    true,
  );
}

/** Reads the device behind the user's most recent interaction. See {@link trackInteractionModality}. */
export function getLastInteractionModality() {
  return lastInteractionModality;
}

/**
 * Marks an element whose focus was restored by a pointer close, so its focus ring stays hidden.
 *
 * `Button` and `SelectTrigger` apply their focus ring and border only without this attribute,
 * through the variant `tw:not-[:where([data-quiet-focus])]:`. The name is spelled out there because
 * Tailwind scans class strings statically and cannot read one from a constant. Change one and you
 * must change the others; `quiet-focus-return.stories.tsx` is what catches it if you don't.
 *
 * Withholding the focus styles, rather than overriding them with others, leaves the element drawn
 * exactly as it is without focus, including a border or an invalid-state ring of its own.
 */
export const QUIET_FOCUS_ATTRIBUTE = 'data-quiet-focus';

/** Ends {@link hideFocusRing} for the element the event is on */
function handleQuietFocusEnd({ currentTarget }: Event) {
  if (currentTarget instanceof HTMLElement) showFocusRing(currentTarget);
}

/**
 * Hides the focus indicator on an element that a pointer-driven close just refocused, until the
 * next keydown on it or until it loses focus. Undo sooner with {@link showFocusRing}.
 *
 * A menu closed with the pointer still hands focus back to its trigger, because the tab order
 * depends on it — but the ring would then sit on a control the pointer is nowhere near.
 *
 * Sets {@link QUIET_FOCUS_ATTRIBUTE}, which turns off the ring and the border, and clears `outline`
 * inline. The inline part covers a host document that draws an outline on `:focus-visible` itself:
 * Tailwind emits its utilities inside `@layer utilities`, and an **unlayered** rule beats every
 * layered rule whatever its specificity, so no class could override it. This repo's own editor
 * stylesheets carry no such rule (`_editor-overrides.scss.test.ts` guards that), but another
 * extension's may; `tab-dropdown-menu-focus.stories.tsx` covers the case. An outline whose final
 * color is `transparent` matters too: `Button` carries `tw:transition-all`, so the outline animates
 * and paints a visible line on its way there. Removing the outline style paints nothing.
 *
 * Does nothing under `forced-colors: active` (Windows High Contrast). CSS Color Adjust forces
 * `box-shadow: none` there, which removes the ring, so the outline is the only focus indicator left
 * — and clearing it would leave focus on the element with nothing on screen saying so. The same
 * reasoning is behind the forced-colors outline in {@link LIST_ITEM_KEYBOARD_FOCUS_RING}.
 */
export function hideFocusRing(element: HTMLElement) {
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(forced-colors: active)').matches
  )
    return;
  element.setAttribute(QUIET_FOCUS_ATTRIBUTE, '');
  element.style.outline = 'none';
  // Capture phase, so the ring is back before any handler of the element acts on the key
  element.addEventListener('keydown', handleQuietFocusEnd, true);
  element.addEventListener('blur', handleQuietFocusEnd);
}

/** Restores the focus indicator hidden by {@link hideFocusRing}, giving the ring back. */
export function showFocusRing(element: HTMLElement) {
  element.removeAttribute(QUIET_FOCUS_ATTRIBUTE);
  element.style.removeProperty('outline');
  element.removeEventListener('keydown', handleQuietFocusEnd, true);
  element.removeEventListener('blur', handleQuietFocusEnd);
}
