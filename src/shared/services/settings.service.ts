import * as networkService from '@shared/services/network.service';
import { dataProviderService } from '@shared/services/data-provider.service';
import { logger } from '@shared/services/logger.service';
import {
  ISettingsService,
  settingsServiceDataProviderName,
  settingsServiceObjectToProxy,
} from '@shared/services/settings.service-model';
import {
  createCachedInitializer,
  createSyncProxyForAsyncObject,
  getErrorMessage,
  isPlatformError,
  PlatformError,
  UnsubscriberAsync,
} from 'platform-bible-utils';

let dataProvider: ISettingsService | undefined;

/**
 * Cached resolution of the settings data provider, re-armed when it is disposed.
 *
 * The extension host hosts it, so `platform.restartExtensionHost` disposes it and revokes this
 * process's proxy to it. Without the re-arm, main and the renderers would keep calling that revoked
 * proxy until the app is relaunched. `theme-data.service.ts` explains the mechanism in full,
 * including why the `onDidDispose` unsubscriber is not kept.
 */
let initialize = createCachedInitializer(initializeSettingsService);

async function initializeSettingsService(): Promise<void> {
  const provider = await dataProviderService.get(settingsServiceDataProviderName);
  if (!provider) throw new Error('Settings service undefined');
  dataProvider = provider;
  // The request-timeout subscription below is bound to this provider, but it listens on an update
  // event the next provider raises too. Left in place it would answer each of those updates by
  // reading through this provider's revoked proxy, and one more would pile up with every restart.
  // Unsubscribing only removes a local event listener, so it is safe after the proxy is revoked.
  let isDisposed = false;
  let unsubscribeFromRequestTimeout: UnsubscriberAsync | undefined;
  const dropRequestTimeoutSubscription = (unsubscriber: UnsubscriberAsync) => {
    unsubscriber().catch((error) =>
      logger.warn(`Failed to unsubscribe from platform.requestTimeout: ${getErrorMessage(error)}`),
    );
  };
  provider.onDidDispose(() => {
    isDisposed = true;
    dataProvider = undefined;
    initialize = createCachedInitializer(initializeSettingsService);
    if (unsubscribeFromRequestTimeout)
      dropRequestTimeoutSubscription(unsubscribeFromRequestTimeout);
  });
  // Inject the network timeout into every JS process once the settings service is available.
  // We can't pull from within the network service as it would create a dependency loop.
  // Fire-and-forget: subscribing is a side effect, not part of providing the service, so a failure
  // here is logged rather than rejecting the whole settings-service initialization (which
  // createCachedInitializer would then retry).
  provider
    .subscribe('platform.requestTimeout', (newTimeout: number | PlatformError) => {
      if (isPlatformError(newTimeout)) {
        logger.warn(
          `Settings service error while retrieving value for setting platform.requestTimeout: ${newTimeout}`,
        );
        return;
      }
      // The request timeout is in seconds. Keep it between 0 (disabled) and 1 day
      if (typeof newTimeout !== 'number' || newTimeout < 0 || newTimeout > 60 * 60 * 24) {
        logger.warn(`Attempt to set an invalid value for platform.requestTimeout: ${newTimeout}.`);
        return;
      }
      networkService.setRequestTimeout(newTimeout);
    })
    .then((unsubscriber) => {
      // The provider may have been disposed while the subscription was being made
      if (isDisposed) return dropRequestTimeoutSubscription(unsubscriber);
      unsubscribeFromRequestTimeout = unsubscriber;
      return undefined;
    })
    .catch((error) => logger.warn(`Failed to subscribe to platform.requestTimeout: ${error}`));
}

export const settingsService = createSyncProxyForAsyncObject<ISettingsService>(async () => {
  await initialize();
  if (!dataProvider) throw new Error('Settings service undefined');
  return dataProvider;
}, settingsServiceObjectToProxy);

export default settingsService;
