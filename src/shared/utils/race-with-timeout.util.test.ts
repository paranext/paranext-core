import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { logger } from '@shared/services/logger.service';
import { getValueWithinTimeLimit, raceWithTimeout } from '@shared/utils/race-with-timeout.util';

vi.mock('@shared/services/logger.service', () => ({
  logger: { debug: vi.fn(), error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(logger.debug).mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

test('a promise that settles before the timeout yields its value and leaves no timer behind', async () => {
  await expect(raceWithTimeout(Promise.resolve(42), 1000)).resolves.toEqual({
    timedOut: false,
    value: 42,
  });
  expect(vi.getTimerCount()).toBe(0);
});

test('a promise still pending at the timeout yields timedOut exactly when the time runs out', async () => {
  let settled = false;
  const racePromise = raceWithTimeout(new Promise(() => {}), 500).finally(() => {
    settled = true;
  });
  await vi.advanceTimersByTimeAsync(499);
  expect(settled).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(settled).toBe(true);
  await expect(racePromise).resolves.toEqual({ timedOut: true });
});

test('a rejection before the timeout propagates and leaves no timer behind', async () => {
  await expect(raceWithTimeout(Promise.reject(new Error('boom')), 1000)).rejects.toThrow('boom');
  expect(vi.getTimerCount()).toBe(0);
});

test('a timeout of zero yields timedOut for a promise that has not settled yet', async () => {
  const racePromise = raceWithTimeout(new Promise(() => {}), 0);
  await vi.advanceTimersByTimeAsync(0);
  await expect(racePromise).resolves.toEqual({ timedOut: true });
});

describe('getValueWithinTimeLimit', () => {
  test('yields the value, logs nothing and leaves no timer behind', async () => {
    await expect(
      getValueWithinTimeLimit('Reading x', () => Promise.resolve(42), 1000),
    ).resolves.toBe(42);
    await expect(getValueWithinTimeLimit('Reading y', () => 'sync', 1000)).resolves.toBe('sync');
    expect(logger.debug).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  test('a rejection yields undefined and is logged with its reason', async () => {
    await expect(
      getValueWithinTimeLimit('Reading x', () => Promise.reject(new Error('boom')), 1000),
    ).resolves.toBeUndefined();
    expect(logger.debug).toHaveBeenCalledWith('Reading x: boom');
    expect(vi.getTimerCount()).toBe(0);
  });

  test('a synchronous throw yields undefined and is logged with its reason', async () => {
    await expect(
      getValueWithinTimeLimit(
        'Reading x',
        () => {
          throw new Error('thrown');
        },
        1000,
      ),
    ).resolves.toBeUndefined();
    expect(logger.debug).toHaveBeenCalledWith('Reading x: thrown');
  });

  test('a value still pending at the limit yields undefined then, and the timeout is logged', async () => {
    let settled = false;
    const resultPromise = getValueWithinTimeLimit(
      'Reading x',
      () => new Promise(() => {}),
      500,
    ).finally(() => {
      settled = true;
    });
    await vi.advanceTimersByTimeAsync(499);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await expect(resultPromise).resolves.toBeUndefined();
    expect(logger.debug).toHaveBeenCalledWith('Reading x: timed out after 500 ms');
  });
});
