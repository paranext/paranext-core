import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getLiftedTimeoutKeys,
  liftRequestTimeouts,
} from '@main/services/request-timeout-lift.util';

const mocks = vi.hoisted(() => ({
  sharedStoreSet: vi.fn(),
  warn: vi.fn(),
}));

vi.mock('@shared/services/network-object.service', () => ({
  // The real builder's format, not a stub: these tests check which request type each key names
  getNetworkObjectMethodRequestType: (networkObjectId: string, methodName: string) =>
    `object:${networkObjectId}.${methodName}`,
}));
vi.mock('@shared/services/shared-store.service', () => ({
  sharedStoreService: { set: mocks.sharedStoreSet },
}));
vi.mock('@shared/services/logger.service', () => ({
  logger: { info: vi.fn(), warn: mocks.warn, error: vi.fn(), debug: vi.fn() },
}));

const IS_METHOD_TIMEOUT_LIFTED = { waitsForUser: true, alsoWaits: true, quick: false };

describe('request timeout lift', () => {
  beforeEach(() => {
    mocks.sharedStoreSet.mockReset();
    mocks.warn.mockReset();
  });

  it('builds a key for each lifted method and none for a method kept on the default', () => {
    expect(getLiftedTimeoutKeys('Service', IS_METHOD_TIMEOUT_LIFTED)).toEqual([
      'platform.customNetworkTimeoutMs.object:Service.waitsForUser',
      'platform.customNetworkTimeoutMs.object:Service.alsoWaits',
    ]);
  });

  it('sets the timeout of each lifted method to 0', () => {
    liftRequestTimeouts('Service', IS_METHOD_TIMEOUT_LIFTED, 'calls may time out');

    expect(mocks.sharedStoreSet.mock.calls).toEqual([
      ['platform.customNetworkTimeoutMs.object:Service.waitsForUser', 0],
      ['platform.customNetworkTimeoutMs.object:Service.alsoWaits', 0],
    ]);
    expect(mocks.warn).not.toHaveBeenCalled();
  });

  it('warns about a key the shared store refuses and still sets the rest', () => {
    mocks.sharedStoreSet.mockImplementationOnce(() => {
      throw new Error('refused');
    });

    liftRequestTimeouts('Service', IS_METHOD_TIMEOUT_LIFTED, 'calls may time out');

    expect(mocks.sharedStoreSet).toHaveBeenLastCalledWith(
      'platform.customNetworkTimeoutMs.object:Service.alsoWaits',
      0,
    );
    expect(mocks.warn).toHaveBeenCalledTimes(1);
    expect(mocks.warn).toHaveBeenCalledWith(
      'Could not disable the request timeout for platform.customNetworkTimeoutMs.object:Service.waitsForUser; calls may time out: refused',
    );
  });
});
