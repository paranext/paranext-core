import { getErrorMessage } from 'platform-bible-utils';

/**
 * Marker the extension host check runner puts in the message of a deny or allow it refuses because
 * the project's denied-results list is corrupt. A platform error code does not survive the
 * TypeScript handler hops between the runner and the checks side panel, so the panel matches this.
 */
export const DENIED_RESULTS_UNREADABLE_SENTINEL = '(DENIED_RESULTS_UNREADABLE)';

/**
 * Whether `error` is the runner's refusal to change a corrupt denied-results list
 *
 * @param error Error, thrown value, or message string to inspect
 * @returns `true` if its message carries {@link DENIED_RESULTS_UNREADABLE_SENTINEL}
 */
export function isDeniedResultsUnreadableError(error: unknown): boolean {
  return getErrorMessage(error).includes(DENIED_RESULTS_UNREADABLE_SENTINEL);
}
