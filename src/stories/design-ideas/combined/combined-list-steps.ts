/**
 * Alt+↓ and Alt+↑ from anywhere in the window step the list of the tool tab in front: each tab with
 * a list registers a stepper with {@link useListStepper}, and the one whose list is on screen takes
 * the keys. Where the project editor's bar steps that same list (its Previous and Next name the
 * list's tab, see {@link LIST_STEP_SHORTCUTS}), the bar's button takes the step instead, so the two
 * never disagree; a bar stepping something else (a term's occurrences, a version's changes) has no
 * shortcut. While a dialog is open, only a step button in it with the shortcut takes the keys.
 */
import { useEffect, useRef } from 'react';

/** Selects the item after (`1`) or before (`-1`) the selected one, as the list's own keys do. */
export type StepList = (by: 1 | -1) => void;

type ListStepper = { element: () => HTMLElement | null | undefined; step: StepList };

const steppers = new Map<string, ListStepper>();

/**
 * The shortcuts of a list's step buttons, for their `aria-keyshortcuts` and tooltips. A bar button
 * stepping a tool tab's list also names the list with `data-steps-list`, its tab's id.
 */
export const LIST_STEP_SHORTCUTS = {
  previous: { keys: 'Alt+ArrowUp', label: 'Alt+↑' },
  next: { keys: 'Alt+ArrowDown', label: 'Alt+↓' },
} as const;

/** Whether the element is laid out: an inactive dock tab is mounted but `display: none`. */
const isOnScreen = (element: HTMLElement | null | undefined) =>
  !!element && element.getClientRects().length > 0;

/** The on-screen buttons in `within` matching `selector`, the last one first. */
const buttonsOnScreen = (within: ParentNode, selector: string) =>
  [...within.querySelectorAll<HTMLButtonElement>(selector)].filter(isOnScreen).reverse();

function handleKeyDown(event: KeyboardEvent) {
  if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.defaultPrevented) return;
  let keys: string;
  let by: 1 | -1;
  if (event.key === 'ArrowDown') {
    by = 1;
    keys = LIST_STEP_SHORTCUTS.next.keys;
  } else if (event.key === 'ArrowUp') {
    by = -1;
    keys = LIST_STEP_SHORTCUTS.previous.keys;
  } else return;
  const press = (button: HTMLButtonElement | undefined) => {
    if (!button) return false;
    event.preventDefault();
    // At an end of its list the button is disabled, and the step goes nowhere.
    if (!button.disabled) button.click();
    return true;
  };
  const dialog = document.querySelector('[role="dialog"][data-state="open"]');
  if (dialog) {
    press(buttonsOnScreen(dialog, `button[aria-keyshortcuts="${keys}"]`)[0]);
    return;
  }
  const onScreen = [...steppers.entries()].filter(([, stepper]) => isOnScreen(stepper.element()));
  const front = onScreen[onScreen.length - 1];
  const barButtons = buttonsOnScreen(
    document,
    `button[data-steps-list][aria-keyshortcuts="${keys}"]`,
  );
  if (!front) {
    press(barButtons[0]);
    return;
  }
  const [id, stepper] = front;
  if (press(barButtons.find((button) => button.dataset.stepsList === id))) return;
  event.preventDefault();
  stepper.step(by);
}

let keyUsers = 0;

/**
 * Listens for Alt+↓ and Alt+↑ while mounted: every list stepper does, and every step button with
 * the shortcut, so a bar's buttons take the keys before any tab with a list has mounted.
 */
export function useListStepKeys() {
  useEffect(() => {
    // Capture: a focused dock tab header stops arrow keys from bubbling to the window.
    if (keyUsers === 0) window.addEventListener('keydown', handleKeyDown, true);
    keyUsers += 1;
    return () => {
      keyUsers -= 1;
      if (keyUsers === 0) window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, []);
}

/**
 * Lets Alt+↓ and Alt+↑ step a tool tab's list while the tab is in front (the list element
 * `getElement` returns is on screen). `id` names the list: its tab's id, which a bar stepping the
 * same list names too.
 */
export function useListStepper(
  id: string,
  getElement: () => HTMLElement | null | undefined,
  step: StepList,
) {
  useListStepKeys();
  const latest = useRef({ getElement, step });
  latest.current = { getElement, step };
  useEffect(() => {
    steppers.set(id, {
      element: () => latest.current.getElement(),
      step: (by) => latest.current.step(by),
    });
    return () => {
      steppers.delete(id);
    };
  }, [id]);
}

/**
 * The index `by` steps to from `at` (`-1` for none selected) in a list of `count`: from none, ↓
 * takes the first and ↑ the last; otherwise it stops at the ends (`undefined`).
 */
export function steppedIndex(at: number, by: 1 | -1, count: number): number | undefined {
  if (count === 0) return undefined;
  if (at < 0) return by === 1 ? 0 : count - 1;
  const next = at + by;
  return next >= 0 && next < count ? next : undefined;
}
