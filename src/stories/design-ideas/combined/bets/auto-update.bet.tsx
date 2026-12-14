/**
 * Automatic updates bet: Paratext checks for an update when it starts, downloads it without asking
 * (with its progress and Cancel), shows that it waits ("Restart to update" in the title bar,
 * "Restart to install update" in Help), installs it on restart or asks "Update Paratext now?" at
 * the next start when it was put off, and opens What's new afterwards. Help also has the
 * "Automatically update Paratext" tick and Check for updates…. Everything runs on timers; nothing
 * is downloaded.
 */
import type { CombinedBet } from '../combined-bet.model';
import { AUTO_UPDATE_MENU_ITEMS } from './auto-update-menu';
import { AutoUpdateOverlay } from './auto-update-overlay';

export const autoUpdateBet: CombinedBet = {
  id: 'autoUpdate',
  name: 'Automatic updates',
  description:
    'A few seconds after the window opens, Paratext checks for an update and downloads it, with a ' +
    'progress message and Cancel (bottom centre); then "Restart to update" shows in the title bar ' +
    'and Help has "Restart to install update". Try Help › Automatically update Paratext (removing ' +
    'the tick stops checks and downloads) and Help › Check for updates…. To put the update off, ' +
    'use "Close Paratext" in the sketch panel (bottom right), start Paratext from the taskbar and ' +
    'answer "Update Paratext now?". The panel’s "Look at" jumps to every state and message, ' +
    'including the install-failure messages.',
  tabs: [],
  initialActiveTabIds: [],
  mainMenuItems: AUTO_UPDATE_MENU_ITEMS,
  overlay: ({ isOwnStory }) => <AutoUpdateOverlay hasWalkthroughPanel={isOwnStory} />,
};
