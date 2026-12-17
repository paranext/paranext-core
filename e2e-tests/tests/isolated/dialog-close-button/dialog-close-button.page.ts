import { expect, type Frame, type Locator } from '@playwright/test';

/**
 * Page-object helpers for the X button `DialogContent` (platform-bible-react) renders in a dialog's
 * corner. Its accessible name and its hover tooltip both come from the dialog's `closeButtonLabel`,
 * which every dialog sets to a localized string.
 */

/**
 * The dialog's X button, found by its accessible name. Narrowed to the `dialog-close` slot because
 * a dialog may also have a footer button with the same name (the Enhanced Resources guide has a
 * "Close" button of its own).
 */
export function dialogCloseButton(dialog: Locator, label: string): Locator {
  return dialog
    .getByRole('button', { name: label, exact: true })
    .and(dialog.locator('[data-slot="dialog-close"]'));
}

/**
 * The visible tooltip showing `label`. Targets the painted content rather than
 * `getByRole('tooltip')`: Radix puts that role on a visually hidden copy, which would match even
 * when the tooltip is not on screen.
 */
export function closeButtonTooltip(frame: Frame, label: string): Locator {
  return frame.locator('[data-slot="tooltip-content"]').filter({ hasText: label });
}

/**
 * Asserts the behaviour of an open dialog's X button, then closes the dialog with it: the button is
 * named `label`, opening the dialog shows no tooltip, hovering the button shows `label` as its
 * tooltip, and clicking it closes the dialog and its tooltip.
 *
 * @param frame The web view frame the dialog renders in (its tooltip portals into the same
 *   document)
 * @param dialog The open dialog
 * @param label The English text of the dialog's localized close label
 */
export async function expectCloseButtonNamedWithTooltip(
  frame: Frame,
  dialog: Locator,
  label: string,
): Promise<void> {
  const closeButton = dialogCloseButton(dialog, label);
  const tooltip = closeButtonTooltip(frame, label);

  await expect(closeButton, 'the X button is named by the close label').toBeVisible();
  await expect(tooltip, 'opening the dialog shows no tooltip').toHaveCount(0);

  await closeButton.hover();
  await expect(tooltip, 'hovering the X button shows the close label').toBeVisible();
  // The painted content's text holds the label twice (the visible text plus Radix's visually hidden
  // `role="tooltip"` copy), so the exact text is checked on that copy inside it.
  await expect(tooltip.getByRole('tooltip')).toHaveText(label);

  await closeButton.click();
  await expect(dialog, 'the X button closes the dialog').toBeHidden();
  await expect(tooltip, 'the tooltip closes with the dialog').toHaveCount(0);
}
