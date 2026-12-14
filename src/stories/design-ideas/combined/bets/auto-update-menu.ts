/**
 * The automatic-updates bet's words and its Help menu entries. Paratext 9's messages keep its
 * words; buttons say what they do (Install now and Not now instead of Yes and No).
 */
import type { Localized, MenuItemContainingCommand } from 'platform-bible-utils';

export const AUTO_UPDATE_STRINGS = {
  helpMenuLabel: 'Help',
  toggle: 'Automatically update Paratext',
  toggleOnBanner: '"Automatically update Paratext" is now ON',
  toggleOffBanner: '"Automatically update Paratext" is now OFF',
  readyTitle: 'Software updates',
  readyText1: 'Software updates for Paratext are ready to install.',
  readyText2: 'Please restart the application at your convenience.',
  installTitle: 'Update Paratext now?',
  installText: 'A Paratext update has been downloaded.\n\nDo you want to install it now?',
  installYes: 'Install now',
  installNo: 'Not now',
  indicatorMenu: 'Restart to install update',
  indicatorBadge: 'Restart to update',
  indicatorBadgeShort: 'Update',
  whatsNewTitle: "What's new",
  failTitle: 'Paratext update',
  failText:
    'The automatic download for a Paratext update did not succeed.\n\nIf you want to prevent Paratext from retrying to download this update, turn off Automatically Update Paratext on the Help menu.',
  inUseTitle: 'Paratext',
  inUseText:
    'A file is in use so the Paratext auto-update cannot complete. Close other programs that may be accessing Paratext files. You should try rebooting if you see this warning a second time.',
  permissionTitle: 'Paratext update',
  permissionText:
    'In order for the update to be successfully applied, you need to give permission.\nWould you like to try again?',
  permissionYes: 'Try again',
  permissionNo: 'Cancel',
  permissionFollowUp:
    'If you want to prevent Paratext from retrying to download this update, turn off Automatically Update Paratext on the Help menu.',
  adminTitle: 'Paratext update',
  adminText:
    'Update could not be applied. You will need to have an administrator update Paratext for you.  If you want to prevent Paratext from retrying to download this update, turn off Automatically Update Paratext on the Help menu.',
  managerText: 'The update manager could not be found: {0}',
  checkMenu: 'Check for updates…',
  checkTitle: 'Check for updates',
  checkUpToDate: 'Paratext is up-to-date.',
  checkAvailable:
    'Paratext version {0} is available for download.\n\nThis significant update is recommended.',
  checkCanceled: 'Current Download was canceled. \n\n{0}',
  checkDownloading: 'Downloading {0} \n{1}% of {2}MB has been downloaded.',
  checkRestart:
    'Update {0} has been downloaded, \nand a restart of Paratext is required to install it.',
  checkStart: 'Start download',
  checkCancel: 'Cancel current download',
  checkOk: 'OK',
  checkPostpone: 'Postpone',
  checkRestartNow: 'Restart now',
  downloadCancel: 'Cancel',
  alertButton: 'Close',
  installingLabel: 'Installing the update',
  restartingLabel: 'Paratext restarting',
  startingLabel: 'Paratext starting',
  closedMessage: 'Paratext is closed.',
  closedHint: 'Click Paratext in the taskbar to start it again.',
  startParatext: 'Start Paratext',
  panelTitle: 'Automatic updates sketch',
  panelVersion: 'Paratext {0}',
  lookAt: 'Look at',
  startAgain: 'Start again',
  closeParatext: 'Close Paratext',
  closeParatextDisabled: 'Paratext is already closed',
};

export const AUTO_UPDATE_COMMANDS = {
  /** Help › Automatically update Paratext: adds or removes the tick. */
  toggle: 'combinedAutoUpdate.toggleAutomaticUpdates',
  check: 'combinedAutoUpdate.checkForUpdates',
  restart: 'combinedAutoUpdate.restartToInstall',
};

/** In Help, after Paratext's own help entries and before About, as Paratext 9 places them. */
const GROUP = 'platform.helpInfo';

/**
 * The bet's Help entries for the updater's state: the "Automatically update Paratext" tick, Check
 * for updates…, and "Restart to install update" only while an update waits.
 */
export function getAutoUpdateMenuItems({
  isAutoOn,
  isUpdateWaiting,
}: {
  isAutoOn: boolean;
  isUpdateWaiting: boolean;
}): Localized<MenuItemContainingCommand>[] {
  return [
    {
      label: AUTO_UPDATE_STRINGS.toggle,
      localizeNotes: 'Design story: Help > Automatically update Paratext (a tick)',
      group: GROUP,
      order: 100,
      command: AUTO_UPDATE_COMMANDS.toggle,
      checked: isAutoOn,
    },
    {
      label: AUTO_UPDATE_STRINGS.checkMenu,
      localizeNotes: 'Design story: Help > Check for updates…',
      group: GROUP,
      order: 101,
      command: AUTO_UPDATE_COMMANDS.check,
    },
    ...(isUpdateWaiting
      ? [
          {
            label: AUTO_UPDATE_STRINGS.indicatorMenu,
            localizeNotes: 'Design story: Help > Restart to install update, while an update waits',
            group: GROUP,
            order: 102,
            command: AUTO_UPDATE_COMMANDS.restart,
          },
        ]
      : []),
  ];
}

/** The entries as the window opens: automatic updates on, nothing waiting. */
export const AUTO_UPDATE_MENU_ITEMS = getAutoUpdateMenuItems({
  isAutoOn: true,
  isUpdateWaiting: false,
});
