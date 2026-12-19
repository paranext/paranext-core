import { logger } from '@shared/services/logger.service';
import { getNetworkObjectMethodRequestType } from '@shared/services/network-object.service';
import {
  RequestTimeoutSharedStoreKey,
  sharedStoreService,
} from '@shared/services/shared-store.service';
import { getErrorMessage } from 'platform-bible-utils';

/**
 * Which methods of a network object have their request timeout lifted.
 *
 * Declare it exhaustively with `as const satisfies Record<keyof IYourService, boolean>`: a method
 * added to the service is then a compile error naming it there, so it cannot silently keep the
 * default timeout. A method that should keep the default belongs in it as `false`, where the
 * decision is visible, rather than being left out.
 */
export type IsMethodTimeoutLifted = Readonly<Record<string, boolean>>;

/**
 * The shared store keys holding the lifted request timeouts for a network object's methods.
 *
 * @param networkObjectId ID the network object is served under
 * @param isMethodTimeoutLifted Which of its methods have their timeout lifted
 * @returns One key per method marked `true`
 */
export function getLiftedTimeoutKeys(
  networkObjectId: string,
  isMethodTimeoutLifted: IsMethodTimeoutLifted,
): RequestTimeoutSharedStoreKey[] {
  return Object.entries(isMethodTimeoutLifted)
    .filter(([, isLifted]) => isLifted)
    .map(
      ([methodName]) =>
        `platform.customNetworkTimeoutMs.${getNetworkObjectMethodRequestType(networkObjectId, methodName)}` as const,
    );
}

/**
 * Disable the request timeout on a network object's methods that can wait for the user.
 *
 * A key the shared store refuses is logged as a warning and the rest are still set: a call that
 * then fails at the default timeout is worth saying out loud, but not a reason to stop the caller
 * from registering or routing to the object.
 *
 * @param networkObjectId ID the network object is served under
 * @param isMethodTimeoutLifted Which of its methods have their timeout lifted
 * @param consequence What goes wrong if a timeout stays on the default, completing the warning
 *   "Could not disable the request timeout for <key>; <consequence>"
 */
export function liftRequestTimeouts(
  networkObjectId: string,
  isMethodTimeoutLifted: IsMethodTimeoutLifted,
  consequence: string,
): void {
  getLiftedTimeoutKeys(networkObjectId, isMethodTimeoutLifted).forEach((timeoutKey) => {
    try {
      sharedStoreService.set(timeoutKey, 0);
    } catch (e) {
      logger.warn(
        `Could not disable the request timeout for ${timeoutKey}; ${consequence}: ${getErrorMessage(e)}`,
      );
    }
  });
}
