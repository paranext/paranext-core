import papi, { logger } from '@papi/frontend';
import { getErrorMessage } from 'platform-bible-utils';

/**
 * Localization key for the warning shown when a deny or allow is refused because the project's
 * denied-results list is corrupt. Contributed in this extension's
 * `contributions/localizedStrings.json`.
 */
const DENIED_RESULTS_UNREADABLE_MESSAGE_KEY =
  '%webView_platformScripture_error_deniedResultsUnreadable%';

/**
 * Tells the user that check results cannot be denied or allowed because the project's
 * denied-results list is corrupt. Self-catching, so fire-and-forget callers never surface an
 * unhandled promise rejection from the notification service.
 */
export async function notifyDeniedResultsUnreadable(): Promise<void> {
  try {
    await papi.notifications.send({
      message: DENIED_RESULTS_UNREADABLE_MESSAGE_KEY,
      severity: 'warning',
    });
  } catch (e) {
    logger.warn(`Failed to send the denied-results-unreadable notification: ${getErrorMessage(e)}`);
  }
}
