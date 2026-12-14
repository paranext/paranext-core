import { beforeEach, describe, expect, it, vi } from 'vitest';
import { dataProviderService } from '@shared/services/data-provider.service';
import { setRequestTimeout } from '@shared/services/network.service';
import { settingsService } from '@shared/services/settings.service';

vi.mock('@shared/services/logger.service', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

vi.mock('@shared/services/network.service', () => ({ setRequestTimeout: vi.fn() }));

vi.mock('@shared/services/data-provider.service', () => ({
  __esModule: true,
  dataProviderService: { get: vi.fn() },
}));

/** Disposes whichever provider the service last resolved, so a test can start from a fresh one */
let disposeResolvedProvider: (() => void) | undefined;

/** A stand-in for the extension host's settings provider that can be disposed on demand */
function createFakeProvider(contributionInfo: string) {
  let disposeHandler: (() => void) | undefined;
  const unsubscribe = vi.fn().mockResolvedValue(true);
  return {
    unsubscribe,
    provider: {
      getLocalizedSettingsContributionInfo: vi.fn().mockResolvedValue(contributionInfo),
      subscribe: vi.fn().mockResolvedValue(unsubscribe),
      onDidDispose: vi.fn((handler: () => void) => {
        disposeHandler = handler;
        disposeResolvedProvider = handler;
        return () => true;
      }),
    },
    dispose: () => disposeHandler?.(),
  };
}

describe('settingsService', () => {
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

    await expect(settingsService.getLocalizedSettingsContributionInfo()).resolves.toBe('first');
    // A resolved provider stays cached until it is disposed
    await expect(settingsService.getLocalizedSettingsContributionInfo()).resolves.toBe('first');
    expect(dataProviderService.get).toHaveBeenCalledTimes(1);

    expect(first.unsubscribe).not.toHaveBeenCalled();
    first.dispose();
    // The old subscription would otherwise keep hearing the new provider's updates and fetch
    // through the revoked proxy each time
    expect(first.unsubscribe).toHaveBeenCalledTimes(1);

    await expect(settingsService.getLocalizedSettingsContributionInfo()).resolves.toBe('second');
    expect(dataProviderService.get).toHaveBeenCalledTimes(2);
    // The request-timeout subscription is made again on the new provider
    expect(second.provider.subscribe).toHaveBeenCalledWith(
      'platform.requestTimeout',
      expect.any(Function),
    );
    const [, onRequestTimeoutChange] = second.provider.subscribe.mock.calls[0];
    onRequestTimeoutChange(30);
    expect(setRequestTimeout).toHaveBeenCalledWith(30);
  });

  it('drops a request-timeout subscription that resolves after its provider was disposed', async () => {
    let resolveSubscribe: ((unsubscriber: () => Promise<boolean>) => void) | undefined;
    const slow = createFakeProvider('slow');
    slow.provider.subscribe.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSubscribe = resolve;
      }),
    );
    // Only the members the service reaches are provided
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    vi.mocked(dataProviderService.get).mockResolvedValueOnce(slow.provider as never);

    await expect(settingsService.getLocalizedSettingsContributionInfo()).resolves.toBe('slow');
    slow.dispose();
    resolveSubscribe?.(slow.unsubscribe);
    await vi.waitFor(() => expect(slow.unsubscribe).toHaveBeenCalledTimes(1));
  });
});
