import { describe, expect, it, vi } from 'vitest';
import { networkObjectService } from '@shared/services/network-object.service';
import { projectSettingsService } from '@shared/services/project-settings.service';

vi.mock('@shared/services/network-object.service', () => ({
  __esModule: true,
  networkObjectService: { get: vi.fn() },
}));

/**
 * A stand-in for the extension host's project settings network object that can be disposed on
 * demand
 */
function createFakeNetworkObject(contributionInfo: string) {
  let disposeHandler: (() => void) | undefined;
  return {
    networkObject: {
      getLocalizedContributionInfo: vi.fn().mockResolvedValue(contributionInfo),
      onDidDispose: vi.fn((handler: () => void) => {
        disposeHandler = handler;
        return () => true;
      }),
    },
    dispose: () => disposeHandler?.(),
  };
}

describe('projectSettingsService', () => {
  it('resolves the new network object after the old one is disposed', async () => {
    const first = createFakeNetworkObject('first');
    const second = createFakeNetworkObject('second');
    // Only the members the service reaches are provided
    /* eslint-disable no-type-assertion/no-type-assertion */
    vi.mocked(networkObjectService.get)
      .mockResolvedValueOnce(first.networkObject as never)
      .mockResolvedValueOnce(second.networkObject as never);
    /* eslint-enable no-type-assertion/no-type-assertion */

    await expect(projectSettingsService.getLocalizedContributionInfo()).resolves.toBe('first');
    // A resolved network object stays cached until it is disposed
    await expect(projectSettingsService.getLocalizedContributionInfo()).resolves.toBe('first');
    expect(networkObjectService.get).toHaveBeenCalledTimes(1);

    first.dispose();

    await expect(projectSettingsService.getLocalizedContributionInfo()).resolves.toBe('second');
    expect(networkObjectService.get).toHaveBeenCalledTimes(2);
  });
});
