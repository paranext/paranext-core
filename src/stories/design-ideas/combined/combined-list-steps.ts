/**
 * Alt+↓ and Alt+↑ from anywhere in the window. While the project editor's bar shows Previous and
 * Next (`BarStepButton`, which handles the keys itself), they step those. Otherwise they step the
 * list of the tool tab in front: each tab with a list registers a stepper with
 * {@link useListStepper}, and the one whose list is on screen takes the keys.
 */
import { useEffect, useRef } from 'react';

/** Selects the item after (`1`) or before (`-1`) the selected one, as the list's own keys do. */
export type StepList = (by: 1 | -1) => void;

type ListStepper = { element: () => HTMLElement | null | undefined; step: StepList };

const steppers = new Map<string, ListStepper>();

/** Whether the element is laid out: an inactive dock tab is mounted but `display: none`. */
const isOnScreen = (element: HTMLElement | null | undefined) =>
  !!element && element.getClientRects().length > 0;

function handleKeyDown(event: KeyboardEvent) {
  if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.defaultPrevented) return;
  let by: 1 | -1;
  if (event.key === 'ArrowDown') by = 1;
  else if (event.key === 'ArrowUp') by = -1;
  else return;
  // A bar's Previous and Next own the keys while they show, even disabled at an end of their list.
  if (document.querySelector(`[aria-keyshortcuts="Alt+${event.key}"]`)) return;
  if (document.querySelector('[role="dialog"][data-state="open"]')) return;
  const onScreen = [...steppers.values()].filter((stepper) => isOnScreen(stepper.element()));
  const stepper = onScreen[onScreen.length - 1];
  if (!stepper) return;
  event.preventDefault();
  stepper.step(by);
}

/**
 * Lets Alt+↓ and Alt+↑ step a tool tab's list while the tab is in front (the list element
 * `getElement` returns is on screen) and the editor's bar has no Previous and Next of its own. `id`
 * names the list, e.g. its tab's id.
 */
export function useListStepper(
  id: string,
  getElement: () => HTMLElement | null | undefined,
  step: StepList,
) {
  const latest = useRef({ getElement, step });
  latest.current = { getElement, step };
  useEffect(() => {
    // Capture: a focused dock tab header stops arrow keys from bubbling to the window.
    if (steppers.size === 0) window.addEventListener('keydown', handleKeyDown, true);
    steppers.set(id, {
      element: () => latest.current.getElement(),
      step: (by) => latest.current.step(by),
    });
    return () => {
      steppers.delete(id);
      if (steppers.size === 0) window.removeEventListener('keydown', handleKeyDown, true);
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
