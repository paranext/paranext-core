import papi, { logger } from '@papi/frontend';
import type { ILibraryDataProvider } from 'platform-lexical-tools';
import { SerializedVerseRef } from '@sillsdev/scripture';
import { getErrorMessage } from 'platform-bible-utils';
import { SOURCE_TEXT_VERSIFICATION, UNSTAMPED_VERSIFICATION } from './use-source-text-scr-ref.hook';

/** The Library's data provider, which the Library and the Encyclopedia's article window read */
export const LIBRARY_DATA_PROVIDER = 'platformLexicalTools.library';

/**
 * Converts a reference from a project's versification into the Source text's, or from the one a
 * reference no project set is read in
 */
export function toSourceText(scrRef: SerializedVerseRef, projectId: string | undefined) {
  if (!projectId)
    return papi.commands.sendCommand(
      'platformScripture.mapVerseRefBetweenVersifications',
      scrRef,
      UNSTAMPED_VERSIFICATION,
      SOURCE_TEXT_VERSIFICATION,
    );
  return papi.commands.sendCommand(
    'platformScripture.mapVerseRefFromProjectToVersification',
    scrRef,
    projectId,
    SOURCE_TEXT_VERSIFICATION,
  );
}

/**
 * Converts a reference from the Source text's versification into a project's, or into the one a
 * reference no project set is read in
 */
export function toProject(scrRef: SerializedVerseRef, projectId: string | undefined) {
  if (!projectId)
    return papi.commands.sendCommand(
      'platformScripture.mapVerseRefBetweenVersifications',
      scrRef,
      SOURCE_TEXT_VERSIFICATION,
      UNSTAMPED_VERSIFICATION,
    );
  return papi.commands.sendCommand(
    'platformScripture.mapVerseRefFromVersificationToProject',
    scrRef,
    SOURCE_TEXT_VERSIFICATION,
    projectId,
  );
}

/** Logs a failed conversion; the Library then uses the verse numbers as they are */
export function warnConversionFailed(message: string) {
  logger.warn(`Library: ${message}`);
}

/**
 * Runs one read on the Library's data provider.
 *
 * @param read - The read to run
 * @param description - What is being read, for the log if it fails
 */
export async function readLibrary<T>(
  read: (dataProvider: ILibraryDataProvider) => Promise<T>,
  description: string,
): Promise<T> {
  try {
    const dataProvider = await papi.dataProviders.get(LIBRARY_DATA_PROVIDER);
    if (!dataProvider) throw new Error(`Could not get the ${LIBRARY_DATA_PROVIDER} data provider`);
    return await read(dataProvider);
  } catch (e) {
    logger.error(`Library: could not read ${description}: ${getErrorMessage(e)}`);
    throw e;
  }
}
