import { describe, expect, it, vi } from 'vitest';
import { dataProviderService } from '@shared/services/data-provider.service';
import { menuDataService } from '@shared/services/menu-data.service';

vi.mock('@shared/services/data-provider.service', () => ({
  __esModule: true,
  dataProviderService: { get: vi.fn() },
}));

/** A stand-in for the extension host's menu data provider that can be disposed on demand */
function createFakeProvider(mainMenu: string) {
  let disposeHandler: (() => void) | undefined;
  return {
    provider: {
      getMainMenu: vi.fn().mockResolvedValue(mainMenu),
      onDidDispose: vi.fn((handler: () => void) => {
        disposeHandler = handler;
        return () => true;
      }),
    },
    dispose: () => disposeHandler?.(),
  };
}

describe('menuDataService', () => {
  it('resolves the new provider after the old one is disposed', async () => {
    const first = createFakeProvider('first');
    const second = createFakeProvider('second');
    // Only the members the service reaches are provided
    /* eslint-disable no-type-assertion/no-type-assertion */
    vi.mocked(dataProviderService.get)
      .mockResolvedValueOnce(first.provider as never)
      .mockResolvedValueOnce(second.provider as never);
    /* eslint-enable no-type-assertion/no-type-assertion */

    await expect(menuDataService.getMainMenu()).resolves.toBe('first');
    // A resolved provider stays cached until it is disposed
    await expect(menuDataService.getMainMenu()).resolves.toBe('first');
    expect(dataProviderService.get).toHaveBeenCalledTimes(1);

    first.dispose();

    await expect(menuDataService.getMainMenu()).resolves.toBe('second');
    expect(dataProviderService.get).toHaveBeenCalledTimes(2);
  });
});
