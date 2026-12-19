import { describe, expect, it, vi } from 'vitest';
import { networkObjectService } from '@shared/services/network-object.service';
import { databaseService } from '@shared/services/database.service';

vi.mock('@shared/services/network-object.service', () => ({
  __esModule: true,
  networkObjectService: { get: vi.fn() },
}));

/** A stand-in for the extension host's database network object that can be disposed on demand */
function createFakeNetworkObject() {
  let disposeHandler: (() => void) | undefined;
  return {
    networkObject: {
      closeDatabase: vi.fn().mockResolvedValue(undefined),
      onDidDispose: vi.fn((handler: () => void) => {
        disposeHandler = handler;
        return () => true;
      }),
    },
    dispose: () => disposeHandler?.(),
  };
}

describe('databaseService', () => {
  it('resolves the new network object after the old one is disposed', async () => {
    const first = createFakeNetworkObject();
    const second = createFakeNetworkObject();
    // Only the members the service reaches are provided
    /* eslint-disable no-type-assertion/no-type-assertion */
    vi.mocked(networkObjectService.get)
      .mockResolvedValueOnce(first.networkObject as never)
      .mockResolvedValueOnce(second.networkObject as never);
    /* eslint-enable no-type-assertion/no-type-assertion */

    await databaseService.closeDatabase('nonce-1');
    // A resolved network object stays cached until it is disposed
    await databaseService.closeDatabase('nonce-2');
    expect(networkObjectService.get).toHaveBeenCalledTimes(1);
    expect(first.networkObject.closeDatabase).toHaveBeenCalledTimes(2);

    first.dispose();

    await databaseService.closeDatabase('nonce-3');
    expect(networkObjectService.get).toHaveBeenCalledTimes(2);
    expect(second.networkObject.closeDatabase).toHaveBeenCalledWith('nonce-3');
    expect(first.networkObject.closeDatabase).toHaveBeenCalledTimes(2);
  });
});
