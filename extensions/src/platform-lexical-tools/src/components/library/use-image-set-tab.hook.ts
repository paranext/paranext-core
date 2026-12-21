import { useCallback, useEffect, useState } from 'react';
import type {
  ImageDetails,
  ImageGroups,
  ImageGroupsSelector,
  ImageSetKind,
  LibraryLexicon,
} from 'platform-lexical-tools';
import {
  createHistory,
  currentView,
  LibraryHistory,
  pushView,
} from '../../utils/library-history.utils';

/** What the Images or Maps tab shows; its own Back and Forward move between these */
export type ImageSetView = { kind: 'passage' } | { kind: 'details'; marbleImageId: string };

const NO_GROUPS: ImageGroups = { word: [], verse: [], chapter: [], book: [] };

export type ImageSetTabInput = {
  kind: ImageSetKind;
  isAvailable: boolean;
  /** The verse, in the Source text's versification; chapter and verse are unknown until converted */
  book: string;
  chapter: number | undefined;
  verse: number | undefined;
  /** The entry shown in the Dictionary tab, for the "This word" group */
  entryLexicon: LibraryLexicon | undefined;
  entryId: string | undefined;
  /** The interface languages, most preferred first */
  languages: string[];
  getImageGroups: (selector: ImageGroupsSelector) => Promise<ImageGroups>;
  getImageDetails: (
    marbleImageId: string,
    languages: string[],
  ) => Promise<ImageDetails | undefined>;
};

export type ImageSetTabState = {
  /** `undefined` while they are being read */
  groups: ImageGroups | undefined;
  /** The count the tab shows: the images linked to the word and the verse */
  count: number;
  history: LibraryHistory<ImageSetView>;
  setHistory: (
    update: (history: LibraryHistory<ImageSetView>) => LibraryHistory<ImageSetView>,
  ) => void;
  view: ImageSetView;
  /** Opens an image in Details */
  openImage: (marbleImageId: string) => void;
  /** The image opened last, which Details returns to */
  lastImageId: string | undefined;
  /** The image Details shows; `undefined` while it is being read */
  details: ImageDetails | 'notFound' | undefined;
};

/**
 * The state of the Images or the Maps tab, kept by the Library so it survives switching tabs: the
 * images linked to the word and the passage (read whether or not the tab is visible, like the other
 * tabs' counts), the tab's own history, and the image shown in Details.
 */
export function useImageSetTab({
  kind,
  isAvailable,
  book,
  chapter,
  verse,
  entryLexicon,
  entryId,
  languages,
  getImageGroups,
  getImageDetails,
}: ImageSetTabInput): ImageSetTabState {
  // The languages arrive as a new array on each render; their text is what matters
  const languageList = languages.join(',');

  const [groups, setGroups] = useState<ImageGroups | undefined>(undefined);
  useEffect(() => {
    setGroups(undefined);
    if (!isAvailable || chapter === undefined || verse === undefined) return undefined;
    let isCurrent = true;
    const entry = entryLexicon && entryId ? { lexicon: entryLexicon, entryId } : undefined;
    const load = async () => {
      try {
        const loaded = await getImageGroups({
          kind,
          book,
          chapter,
          verse,
          languages: languageList.split(','),
          ...(entry && { entry }),
        });
        if (isCurrent) setGroups(loaded);
      } catch {
        // Logged by the reader; the tab shows no images
        if (isCurrent) setGroups(NO_GROUPS);
      }
    };
    load();
    return () => {
      isCurrent = false;
    };
  }, [
    kind,
    isAvailable,
    book,
    chapter,
    verse,
    entryLexicon,
    entryId,
    languageList,
    getImageGroups,
  ]);

  const [history, setHistory] = useState<LibraryHistory<ImageSetView>>(() =>
    createHistory<ImageSetView>({ kind: 'passage' }),
  );
  const view = currentView(history);
  const openImage = useCallback(
    (marbleImageId: string) =>
      setHistory((previous) => pushView(previous, { kind: 'details', marbleImageId })),
    [],
  );

  const [lastImageId, setLastImageId] = useState<string | undefined>(undefined);
  const [details, setDetails] = useState<ImageDetails | 'notFound' | undefined>(undefined);
  const shownImageId = view.kind === 'details' ? view.marbleImageId : undefined;
  useEffect(() => {
    if (!shownImageId) return undefined;
    setLastImageId(shownImageId);
    setDetails(undefined);
    let isCurrent = true;
    const load = async () => {
      let loaded: ImageDetails | undefined;
      try {
        loaded = await getImageDetails(shownImageId, languageList.split(','));
      } catch {
        // Logged by the reader; Details says the image was not found
      }
      if (isCurrent) setDetails(loaded ?? 'notFound');
    };
    load();
    return () => {
      isCurrent = false;
    };
  }, [shownImageId, languageList, getImageDetails]);

  return {
    groups,
    count: groups ? groups.word.length + groups.verse.length : 0,
    history,
    setHistory,
    view,
    openImage,
    lastImageId,
    details,
  };
}
