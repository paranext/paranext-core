/**
 * The window's interface mode, Simple or Power, as the user switches it in the window itself (the
 * user menu's Simple / Power switch). Read from the `data-interface-mode` attribute the app (and
 * the story's app shell) keeps on `document.body`, so it works in a bet's tab and in its overlay,
 * which renders outside the shell.
 */
import { useSyncExternalStore } from 'react';

export type InterfaceMode = 'simple' | 'power';

function currentMode(): InterfaceMode {
  return document.body.getAttribute('data-interface-mode') === 'power' ? 'power' : 'simple';
}

function subscribe(listener: () => void) {
  const observer = new MutationObserver(listener);
  observer.observe(document.body, { attributes: true, attributeFilter: ['data-interface-mode'] });
  return () => observer.disconnect();
}

export function useInterfaceMode(): InterfaceMode {
  return useSyncExternalStore(subscribe, currentMode);
}
