import { KeyboardEvent } from 'react';

/**
 * Keeps an arrow key from bubbling on. Menus the Power tab list renders in a portal (the overflow
 * list, a tab header's right-click menu) still bubble their key events through React to rc-dock's
 * tab bar, whose handler takes every arrow key as a move to another tab or tab group. Their own
 * handlers sit deeper and have already run, so only the bubbling stops.
 */
export function stopArrowKeys(event: KeyboardEvent) {
  if (event.key.startsWith('Arrow')) event.stopPropagation();
}
