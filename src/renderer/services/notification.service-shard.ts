/**
 * Notification service shard — the notification service implementation for THIS window. Registered
 * under a window-scoped network object id (e.g.
 * "NotificationService-f81d4fae-7dec-11d0-a765-00a0c91e6bf6") so every window can serve its own
 * notification UI; the main process's `notification.service-router.ts` publishes the generic name
 * and forwards to the window that should show (or stop showing) a notification.
 *
 * See the router/shard pattern in `.context/standards/Architecture.md` § "Service router and
 * service shard".
 */

import { toast } from 'sonner';
import { CommandHandlers } from 'papi-shared-types';
import {
  NOTIFICATION_SERVICE_NETWORK_OBJECT_DOCS,
  NotificationServiceNetworkObjectName,
  type INotificationService,
  type PlatformNotification,
} from '@shared/models/notification.service-model';
import * as commandService from '@shared/services/command.service';
import { networkObjectService } from '@shared/services/network-object.service';
import {
  getServiceShardAttributes,
  NOTIFICATION_SERVICE_SHARD_OBJECT_TYPE,
} from '@shared/models/service-shard.model';
import { getErrorMessage, isLocalizeKey, newGuid } from 'platform-bible-utils';
import { localizationService } from '@shared/services/localization.service';
import { logger } from '@shared/services/logger.service';

/**
 * Caller-facing notification id -> everything we track for its live toast: the toast id Sonner
 * actually rendered it under, and the last notification we sent for it (an update-send merges over
 * this so omitting an optional field keeps its previously-set value instead of clobbering it). One
 * map rather than parallel maps so no removal path can clean up one half and leak the other.
 */
const trackedNotificationsById = new Map<
  string | number,
  { toastId: string | number; lastNotification: PlatformNotification }
>();

/**
 * Mint a unique caller-facing id, in our own namespace, for a notification sent without one. Uses
 * `newGuid` (non-numeric) rather than Sonner's internal numeric auto-ids, which would otherwise
 * share a namespace with caller-supplied numeric ids and collide.
 */
function generateAutoNotificationId(): string {
  return `platform-notification-auto-${newGuid()}`;
}

/** Drop all bookkeeping for a notification once its toast is removed (via any removal path). */
function forgetNotification(notificationId: string | number): void {
  trackedNotificationsById.delete(notificationId);
}

async function localize(text: string): Promise<string> {
  return isLocalizeKey(text) ? localizationService.getLocalizedString({ localizeKey: text }) : text;
}

async function send(notification: PlatformNotification): Promise<string | number> {
  let notificationString = '';
  try {
    notificationString = JSON.stringify(notification);
  } catch (e) {
    notificationString = `<error stringifying notification: ${e}>`;
  }
  // `e2e-tests/fixtures/toast-recorder.ts` reads each notification's id from this line in the
  // renderer's console, to dismiss every toast between steps: keep its wording up to the JSON and a
  // level the console shows. `notification.service-shard.test.ts` pins the form.
  logger.info(`Notification service shard received notification: ${notificationString}`);

  const { notificationId } = notification;
  // Merge an update-send over the last notification we sent for this id, so a field the caller omits
  // keeps its previous value. Sonner's own update re-derives every field from the incoming object
  // (and even forces `dismissible` back to true when omitted), so we merge here rather than relying
  // on it. A brand-new send (no id, or an id we no longer track) has nothing to merge over.
  const trackedNotification =
    notificationId !== undefined ? trackedNotificationsById.get(notificationId) : undefined;
  const mergedNotification: PlatformNotification = trackedNotification
    ? { ...trackedNotification.lastNotification, ...notification }
    : notification;

  const {
    message,
    severity,
    clickCommand,
    clickCommandLabel,
    secondaryClickCommand,
    secondaryClickCommandLabel,
    position,
    dismissible,
    dismissClickCommand,
    duration: requestedDuration,
  } = mergedNotification;

  // Localize the message and the (optional) button labels in parallel - each is an independent
  // cross-process round trip to the extension host, so doing them sequentially tripled the latency
  // to display and widened a re-entrancy window between the map read and write below.
  const [localizedMessage, localizedActionLabel, localizedSecondaryLabel] = await Promise.all([
    localize(message),
    clickCommandLabel && clickCommand ? localize(clickCommandLabel) : undefined,
    secondaryClickCommandLabel && secondaryClickCommand
      ? localize(secondaryClickCommandLabel)
      : undefined,
  ]);

  // A caller-supplied id keeps the caller's namespace; an id-less send gets one of our own ids
  // (never Sonner's internal numeric auto-id) so the two namespaces can't collide. `??` keeps the
  // legal ids `0` and `''`.
  const effectiveNotificationId: string | number = notificationId ?? generateAutoNotificationId();
  // Reuse the existing toast id (if we're updating a still-showing notification) so Sonner updates
  // in place instead of duplicating. Read the map AFTER the localization awaits above (not from the
  // pre-await `trackedNotification` snapshot) so a concurrent send for the same id that lands
  // during the await gets updated in place rather than duplicated. `!== undefined` so the legal ids
  // `0` and `''` update too.
  const existingToastId =
    notificationId !== undefined
      ? trackedNotificationsById.get(notificationId)?.toastId
      : undefined;

  // Sonner gates BOTH the cancel/secondary button and the swipe/close gesture (which fires
  // `onDismiss`) on `dismissible`, so honoring `dismissible: false` alongside either would silently
  // kill the very control the caller also asked for. Drop the `false` in that case so those controls
  // keep working (see the warning on PlatformNotification.dismissible). The button check keys on
  // the same condition the `cancel:` block below uses - a secondary command WITHOUT a label renders
  // no button, so there is nothing to protect and the caller's `false` stands.
  const effectiveDismissible =
    dismissible === false &&
    (localizedSecondaryLabel !== undefined || dismissClickCommand !== undefined)
      ? undefined
      : dismissible;

  let duration = Math.min(Math.max(localizedMessage.length * 265, 10000), 35000);
  if (requestedDuration !== undefined)
    duration = requestedDuration <= 0 ? Infinity : requestedDuration;

  // Every button/gesture that removes the toast runs its (optional) command with a guaranteed
  // `.catch`, then forgets this notification's bookkeeping so the id maps don't leak on that removal
  // path. Routing all of them through one helper is what keeps a `.catch`-less handler
  // unconstructible (the primary action button used to lack one).
  const runRemovalCommand =
    (command: keyof CommandHandlers | undefined, description: string) =>
    (): Promise<void> | void => {
      forgetNotification(effectiveNotificationId);
      if (command === undefined) return undefined;
      return commandService
        .sendCommand(command, effectiveNotificationId)
        .catch((e) =>
          logger.warn(
            `Notification service shard ${description} command '${command}' failed: ${getErrorMessage(e)}`,
          ),
        );
    };

  const toastOptions = {
    // Reuse the existing toast id so Sonner updates in place. Sonner reads this from the top-level
    // `id` (not from `action.id`, which it ignores).
    id: existingToastId,
    action:
      localizedActionLabel !== undefined
        ? { label: localizedActionLabel, onClick: runRemovalCommand(clickCommand, 'click') }
        : undefined,
    // Second action button, rendered by Sonner as its `cancel` slot alongside `action`. Sends the
    // notification id as the command's single argument, like `action`.
    cancel:
      localizedSecondaryLabel !== undefined
        ? {
            label: localizedSecondaryLabel,
            onClick: runRemovalCommand(secondaryClickCommand, 'secondary click'),
          }
        : undefined,
    // Per-toast placement override; undefined leaves the Toaster's default placement in effect.
    position,
    dismissible: effectiveDismissible,
    // A notification that never times out would otherwise stay until the user swipes it away, which
    // a keyboard cannot do. The close button fires `onDismiss` like a swipe. A caller who made the
    // notification non-dismissible gets none, since it must stay until answered.
    closeButton: duration === Infinity && effectiveDismissible !== false,
    // Fires when the USER dismisses the toast (swipe/drag past Sonner's threshold, or the close
    // button of a notification with no time limit). Also forgets the notification so its map entries don't leak.
    onDismiss: runRemovalCommand(dismissClickCommand, 'dismiss'),
    // Fires when the toast auto-closes because `duration` elapsed. Runs the same dismiss command as a
    // user dismissal (a timeout counts as an implicit dismissal, so a must-answer toast can't vanish
    // having fired nothing) and likewise forgets the notification - covering the auto-close path that
    // dismiss() alone never cleaned up.
    onAutoClose: runRemovalCommand(dismissClickCommand, 'auto-close'),
    // Duration calc from https://paratextstudio.atlassian.net/browse/PT-2196?focusedCommentId=13075
    duration,
  };
  let toastId: string | number;
  switch (severity) {
    case 'info':
      toastId = toast.info(localizedMessage, toastOptions);
      break;
    case 'warning':
      toastId = toast.warning(localizedMessage, toastOptions);
      break;
    case 'error':
      toastId = toast.error(localizedMessage, toastOptions);
      break;
    default:
      toastId = toast(localizedMessage, toastOptions);
      break;
  }
  trackedNotificationsById.set(effectiveNotificationId, {
    toastId,
    lastNotification: mergedNotification,
  });
  return effectiveNotificationId;
}

/** Dismisses a notification from the user's UI. A no-op if the notification id is not found. */
async function dismiss(notificationId: string | number): Promise<void> {
  const trackedNotification = trackedNotificationsById.get(notificationId);
  if (trackedNotification !== undefined) {
    toast.dismiss(trackedNotification.toastId);
    forgetNotification(notificationId);
  }
}

const notificationService: INotificationService = {
  send,
  dismiss,
};

/**
 * Register the network object that backs the notification service.
 *
 * Registered under this window's scoped name (e.g.
 * `NotificationService-f81d4fae-7dec-11d0-a765-00a0c91e6bf6`) so every window can serve its own
 * notification UI. The main process publishes the generic name and forwards to the window that owns
 * the web view a notification names, or to the focused window when it names none, so a notification
 * raised by a background task lands where the user is looking.
 */
export async function startNotificationServiceShard(): Promise<void> {
  if (globalThis.windowId === undefined)
    throw new Error('Cannot start NotificationService: windowId is not set');

  await networkObjectService.set(
    `${NotificationServiceNetworkObjectName}-${globalThis.windowId}`,
    notificationService,
    // How the main process's notification service router finds this shard. The window-scoped name
    // is an internal detail of the registration; the object type and window id are the contract.
    NOTIFICATION_SERVICE_SHARD_OBJECT_TYPE,
    getServiceShardAttributes(globalThis.windowId),
    NOTIFICATION_SERVICE_NETWORK_OBJECT_DOCS,
  );
}

export default startNotificationServiceShard;
