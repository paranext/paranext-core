import { useEffect, useState } from 'react';
import type { SerializedVerseRef } from '@sillsdev/scripture';
import { getErrorMessage } from 'platform-bible-utils';

/**
 * The standard versification the Dictionary package's occurrences are numbered in. SDBH counts by
 * the UBS Hebrew Bible and SDBG by the UBS Greek New Testament, both of which follow the
 * Hebrew/Greek numbering Paratext calls `Original` (Malachi 3:19–24, Psalm titles as verse 1).
 */
export const SOURCE_TEXT_VERSIFICATION = 'Original';

/**
 * The versification a scroll group's reference is read in when no project set it. Paratext numbers
 * verses this way by default, and a project in it reads such a reference without converting it.
 */
export const UNSTAMPED_VERSIFICATION = 'English';

/**
 * Converts a reference from a project's versification into the Source text's. With no project it
 * converts from {@link UNSTAMPED_VERSIFICATION}.
 */
export type ToSourceText = (
  scrRef: SerializedVerseRef,
  projectId: string | undefined,
) => Promise<SerializedVerseRef>;

/**
 * Converts a reference from the Source text's versification into a project's. With no project it
 * converts into {@link UNSTAMPED_VERSIFICATION}.
 */
export type ToProject = (
  scrRef: SerializedVerseRef,
  projectId: string | undefined,
) => Promise<SerializedVerseRef>;

/** Reports a failed conversion; the caller then uses the numbers as they are */
type ReportFailure = (message: string) => void;

/** One function for every render, so it never re-runs a conversion */
const IGNORE_FAILURE: ReportFailure = () => {};

/**
 * The scroll group's verse in the Source text's numbering, which the dictionary uses.
 *
 * The scroll group's reference is numbered as the project that last set it numbers verses
 * (`sourceProjectId`), or in {@link UNSTAMPED_VERSIFICATION} when no project set it. When the
 * conversion fails, the numbers are used as they are. Until the first conversion arrives this is
 * `undefined`; after that it keeps the last converted verse while the next conversion is under way,
 * so the Library never shows a verse in the wrong numbering.
 *
 * @param scrRef The scroll group's reference, in `sourceProjectId`'s numbering
 * @param sourceProjectId The project whose versification `scrRef` is in, if a project set it
 * @param toSourceText Converts into the Source text's versification. Keep it the same function
 *   across renders: a new one converts again
 * @param reportFailure Logs a failed conversion; the same function across renders, like
 *   `toSourceText`
 */
export function useSourceTextScrRef(
  scrRef: SerializedVerseRef,
  sourceProjectId: string | undefined,
  toSourceText: ToSourceText,
  reportFailure: ReportFailure = IGNORE_FAILURE,
): SerializedVerseRef | undefined {
  const [sourceTextScrRef, setSourceTextScrRef] = useState<SerializedVerseRef | undefined>(
    undefined,
  );
  const { book, chapterNum, verseNum } = scrRef;

  useEffect(() => {
    const asItIs: SerializedVerseRef = { book, chapterNum, verseNum };
    let isCurrent = true;
    const convert = async () => {
      let converted = asItIs;
      try {
        converted = await toSourceText(asItIs, sourceProjectId);
      } catch (e) {
        reportFailure(
          `Could not convert ${book} ${chapterNum}:${verseNum} into the Source text's versification: ${getErrorMessage(e)}`,
        );
      }
      if (isCurrent)
        setSourceTextScrRef({
          book: converted.book,
          chapterNum: converted.chapterNum,
          verseNum: converted.verseNum,
        });
    };
    convert();
    return () => {
      isCurrent = false;
    };
  }, [book, chapterNum, verseNum, sourceProjectId, toSourceText, reportFailure]);

  return sourceTextScrRef;
}

/**
 * A verse in the Source text's numbering, converted into the numbering of the project that set the
 * scroll group's reference, ready to be set on the scroll group with that project as its source.
 * With no such project it is converted into {@link UNSTAMPED_VERSIFICATION}. When the conversion
 * fails this gives `undefined`: the caller then sets the verse as it is, without that project,
 * rather than label it with a numbering it is not in.
 *
 * @param sourceTextScrRef The verse in the Source text's versification
 * @param projectId The project to convert into, if a project set the scroll group's reference
 * @param toProject Converts from the Source text's versification
 * @param reportFailure Logs a failed conversion
 * @returns The verse in `projectId`'s numbering, or `undefined` if it could not be converted
 */
export async function toProjectScrRef(
  sourceTextScrRef: SerializedVerseRef,
  projectId: string | undefined,
  toProject: ToProject,
  reportFailure: ReportFailure = IGNORE_FAILURE,
): Promise<SerializedVerseRef | undefined> {
  try {
    return await toProject(sourceTextScrRef, projectId);
  } catch (e) {
    const { book, chapterNum, verseNum } = sourceTextScrRef;
    reportFailure(
      `Could not convert ${book} ${chapterNum}:${verseNum} from the Source text's versification: ${getErrorMessage(e)}`,
    );
    return undefined;
  }
}
