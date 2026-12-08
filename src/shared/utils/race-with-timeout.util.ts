import { logger } from '@shared/services/logger.service';
import { getErrorMessage } from 'platform-bible-utils';

export type RaceWithTimeoutResult<T> = { timedOut: false; value: T } | { timedOut: true };

/**
 * Settles with `promise`'s value, or with `{ timedOut: true }` once `timeoutMs` has elapsed,
 * whichever comes first. A rejection before the timeout propagates, so a caller can tell a real
 * failure from running out of time. The timer is always cleared.
 *
 * Shared by core's processes. Extensions cannot import it; they have `waitForDuration` from
 * `platform-bible-utils`, which differs: a rejection does not end its wait early, the error is
 * lost, and its timer is not cleared. To offer this to extensions, decide how it sits beside
 * `waitForDuration` and move it to `platform-bible-utils`, whose committed bundles (and
 * `platform-bible-react`'s, which embeds them) must then be rebuilt.
 */
export async function raceWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<RaceWithTimeoutResult<T>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<RaceWithTimeoutResult<T>>((resolve) => {
    timer = setTimeout(() => resolve({ timedOut: true }), timeoutMs);
  });
  try {
    return await Promise.race([
      promise.then((value): RaceWithTimeoutResult<T> => ({ timedOut: false, value })),
      timeout,
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Runs `getValue` and settles with its value, or with `undefined` if it throws, rejects, or is
 * still pending after `timeoutMs`. Never rejects. A failure is logged at `debug` as
 * `<failureDescription>: <reason>`, so `failureDescription` should say what could not be got.
 */
export async function getValueWithinTimeLimit<T>(
  failureDescription: string,
  getValue: () => T | Promise<T>,
  timeoutMs: number,
): Promise<T | undefined> {
  try {
    const outcome = await raceWithTimeout(Promise.resolve().then(getValue), timeoutMs);
    if (!outcome.timedOut) return outcome.value;
    logger.debug(`${failureDescription}: timed out after ${timeoutMs} ms`);
  } catch (error) {
    logger.debug(`${failureDescription}: ${getErrorMessage(error)}`);
  }
  return undefined;
}
