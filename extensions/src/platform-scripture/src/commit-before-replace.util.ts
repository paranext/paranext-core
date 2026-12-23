import papi, { logger } from '@papi/frontend';
import { getErrorMessage } from 'platform-bible-utils';
import { isSyncEditBlockedError, notifySyncEditBlocked } from './sync-edit-blocked.util';

/**
 * How saving a version before a replace ended:
 *
 * - `committed` = The replace may go ahead. Also the answer when the application does not implement
 *   saving versions.
 * - `refusedForSync` = The application refused the save because writes to the project are blocked.
 * - `failed` = The save did not happen for another reason.
 */
export type CommitBeforeReplaceResult = 'committed' | 'refusedForSync' | 'failed';

/**
 * Whether `error` says that the application does not implement the command: a
 * `PlatformUnimplementedException` has the `ERROR_UNIMPLEMENTED` prefix.
 *
 * @param error Error, thrown value, or message string to inspect.
 */
export function isUnimplementedError(error: unknown): boolean {
  return getErrorMessage(error).includes('ERROR_UNIMPLEMENTED');
}

/**
 * Saves a version of the project before a replace, so the replace can be undone from the version
 * history.
 *
 * @param projectId Id of the project, if there is one
 * @param comment Comment of the version
 * @returns Whether the replace may go ahead, and if not, why not
 */
export async function commitBeforeReplace(
  projectId: string | undefined,
  comment: string,
): Promise<CommitBeforeReplaceResult> {
  if (!projectId) return 'failed';
  try {
    const isCommitSuccess = await papi.commands.sendCommand(
      'paratextBibleSendReceive.commitChanges',
      projectId,
      comment,
      true,
    );
    return isCommitSuccess ? 'committed' : 'failed';
  } catch (err: unknown) {
    const errMessage = getErrorMessage(err);
    // Requires the `commitChanges` command handler to throw `PlatformUnimplementedException` having
    // the `ERROR_UNIMPLEMENTED` prefix to successfully handle if this command is not implemented in
    // the application version. That must not stop the replace.
    if (isUnimplementedError(err)) {
      logger.info(errMessage);
      return 'committed';
    }
    logger.warn(`Error committing changes to version history before replacing: ${errMessage}`);
    return isSyncEditBlockedError(err) ? 'refusedForSync' : 'failed';
  }
}

/**
 * Shows a Find replace error. Self-catching, so fire-and-forget callers never surface an unhandled
 * promise rejection from the notification service.
 *
 * @param message Localized message to show
 */
export async function notifyFindReplaceError(message: string): Promise<void> {
  try {
    await papi.notifications.send({ message, severity: 'error' });
  } catch (e) {
    logger.warn(`Failed to send a Find replace error notification: ${getErrorMessage(e)}`);
  }
}

/**
 * Tells the user that a replace did not start because no version was saved first. Nothing was
 * replaced yet, so the paused-editing notice's "your change was not saved" is true.
 *
 * @param result How saving the version ended, other than `committed`
 * @param failureMessage Localized message for a failure that is not a refusal during a sync
 */
export async function notifyCommitBeforeReplaceFailed(
  result: Exclude<CommitBeforeReplaceResult, 'committed'>,
  failureMessage: string,
): Promise<void> {
  if (result === 'refusedForSync') await notifySyncEditBlocked();
  else await notifyFindReplaceError(failureMessage);
}
