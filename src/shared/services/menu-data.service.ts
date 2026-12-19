import { dataProviderService } from '@shared/services/data-provider.service';
import {
  IMenuDataService,
  menuDataServiceObjectToProxy,
  menuDataServiceProviderName,
} from '@shared/services/menu-data.service-model';
import { createCachedInitializer, createSyncProxyForAsyncObject } from 'platform-bible-utils';

let dataProvider: IMenuDataService | undefined;

/**
 * Cached resolution of the menu data provider, re-armed when it is disposed.
 *
 * The extension host hosts it, so `platform.restartExtensionHost` disposes it and revokes this
 * process's proxy to it. Without the re-arm, main and the renderers would keep calling that revoked
 * proxy until the app is relaunched. `theme-data.service.ts` explains the mechanism in full,
 * including why the `onDidDispose` unsubscriber is not kept.
 */
let initialize = createCachedInitializer(initializeMenuDataService);

async function initializeMenuDataService(): Promise<void> {
  const provider = await dataProviderService.get(menuDataServiceProviderName);
  if (!provider) throw new Error('Menu data service undefined');
  dataProvider = provider;
  provider.onDidDispose(() => {
    dataProvider = undefined;
    initialize = createCachedInitializer(initializeMenuDataService);
  });
}

export const menuDataService = createSyncProxyForAsyncObject<IMenuDataService>(async () => {
  await initialize();
  if (!dataProvider) throw new Error('Menu data service undefined');
  return dataProvider;
}, menuDataServiceObjectToProxy);

export default menuDataService;
