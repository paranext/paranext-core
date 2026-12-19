import { networkObjectService } from '@shared/services/network-object.service';
import {
  IDatabaseService,
  databaseServiceObjectToProxy,
  databaseServiceNetworkObjectName,
} from '@shared/services/database.service-model';
import { createCachedInitializer, createSyncProxyForAsyncObject } from 'platform-bible-utils';

let networkObject: IDatabaseService | undefined;

/**
 * Cached resolution of the database network object, re-armed when it is disposed.
 *
 * The extension host hosts it, so `platform.restartExtensionHost` disposes it and revokes this
 * process's proxy to it. Without the re-arm, main and the renderers would keep calling that revoked
 * proxy until the app is relaunched. `theme-data.service.ts` explains the mechanism in full,
 * including why the `onDidDispose` unsubscriber is not kept.
 */
let initialize = createCachedInitializer(initializeDatabaseService);

async function initializeDatabaseService(): Promise<void> {
  const localDatabaseService = await networkObjectService.get<IDatabaseService>(
    databaseServiceNetworkObjectName,
  );
  if (!localDatabaseService)
    throw new Error(`${databaseServiceNetworkObjectName} is not available as a network object`);
  networkObject = localDatabaseService;
  localDatabaseService.onDidDispose(() => {
    networkObject = undefined;
    initialize = createCachedInitializer(initializeDatabaseService);
  });
}

export const databaseService = createSyncProxyForAsyncObject<IDatabaseService>(async () => {
  await initialize();
  if (!networkObject)
    throw new Error(`${databaseServiceNetworkObjectName} is not available as a network object`);
  return networkObject;
}, databaseServiceObjectToProxy);

export default databaseService;
