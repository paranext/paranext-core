import { useCallback, useRef } from 'react';
import { useInteractionModality } from '@/hooks/use-interaction-modality.hook';
import { getLastInteractionModality, hideFocusRing } from '@/utils/focus.util';

/**
 * Whether the element takes typed text. Browsers show a text field's focus indicator even after a
 * mouse click, because the next key press goes into it.
 */
function isTextField(element: HTMLElement): boolean {
  return (
    element.isContentEditable ||
    element.matches(
      'textarea, input:not([type=button], [type=checkbox], [type=color], [type=file], [type=image], [type=radio], [type=range], [type=reset], [type=submit])',
    )
  );
}

/**
 * Builds the close-auto-focus handler that lets a menu return focus to its trigger without showing
 * the focus ring there when the user closed the menu with the pointer. After a keyboard close the
 * ring shows. The ring comes back on the next keydown, or once the element loses focus; see
 * {@link hideFocusRing}.
 *
 * It marks whichever element holds focus once the close has been handled, rather than the trigger:
 * a `Select`'s content cannot tell what its trigger is, a context menu returns focus to whatever
 * had it before, and a caller's handler can focus a control of its own. A text field is left
 * alone.
 *
 * Give the returned handler to the component's focus-return handling in place of the caller's, so
 * it runs before anything moves focus.
 *
 * Internal to this library; not exported from the package.
 *
 * @param callerOnCloseAutoFocus The caller's own close-auto-focus handler, if any. It is called
 *   first and can move focus itself or prevent the default
 * @returns A stable handler
 */
export function useQuietFocusReturn(
  callerOnCloseAutoFocus?: (event: Event) => void,
): (event: Event) => void {
  useInteractionModality();
  const callerOnCloseAutoFocusRef = useRef(callerOnCloseAutoFocus);
  callerOnCloseAutoFocusRef.current = callerOnCloseAutoFocus;

  return useCallback((event: Event) => {
    if (getLastInteractionModality() === 'pointer') {
      const previouslyFocused = document.activeElement;
      // Radix dispatches the event and moves focus in one synchronous run from its own timer, so a
      // microtask sees where focus landed, and still runs before the browser paints
      queueMicrotask(() => {
        const { activeElement } = document;
        if (
          activeElement instanceof HTMLElement &&
          activeElement !== document.body &&
          activeElement !== previouslyFocused &&
          !isTextField(activeElement)
        )
          hideFocusRing(activeElement);
      });
    }
    callerOnCloseAutoFocusRef.current?.(event);
  }, []);
}
