import { beforeEach, describe, expect, it, vi } from 'vitest';
import { dataProviderService } from '@shared/services/data-provider.service';
import { menuDataService } from '@shared/services/menu-data.service';

vi.mock('@shared/services/data-provider.service', () => ({
  __esModule: true,
  dataProviderService: { get: vi.fn() },
}));

/** Disposes whichever provider the service last resolved, so a test can start from a fresh one */
let disposeResolvedProvider: (() => void) | undefined;

/** A stand-in for the extension host's menu data provider that can be disposed on demand */
function createFakeProvider(mainMenu: string) {
  let disposeHandler: (() => void) | undefined;
  return {
    provider: {
      getMainMenu: vi.fn().mockResolvedValue(mainMenu),
      onDidDispose: vi.fn((handler: () => void) => {
        disposeHandler = handler;
        disposeResolvedProvider = handler;
        return () => true;
      }),
    },
    dispose: () => disposeHandler?.(),
  };
}

describe('menuDataService', () => {
  beforeEach(() => {
    // The service is a module singleton that keeps its provider between tests; drop it so every
    // test resolves its own
    disposeResolvedProvider?.();
    vi.mocked(dataProviderService.get).mockReset();
  });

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

  it('recovers from a call made before the new provider is registered', async () => {
    const first = createFakeProvider('first');
    const second = createFakeProvider('second');
    // Only the members the service reaches are provided
    /* eslint-disable no-type-assertion/no-type-assertion */
    vi.mocked(dataProviderService.get)
      .mockResolvedValueOnce(first.provider as never)
      .mockResolvedValueOnce(undefined)
      .mockResolvedValueOnce(second.provider as never);
    /* eslint-enable no-type-assertion/no-type-assertion */

    await expect(menuDataService.getMainMenu()).resolves.toBe('first');
    first.dispose();

    await expect(menuDataService.getMainMenu()).rejects.toThrow('Menu data service undefined');
    await expect(menuDataService.getMainMenu()).resolves.toBe('second');
  });
});
