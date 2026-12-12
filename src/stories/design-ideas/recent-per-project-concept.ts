/*
 * Design idea "Pickers list recent texts per project": in Simple, the base / model text, Bible
 * texts, commentaries and text collection pickers list the current project's team texts under
 * "Team texts: <project>" and what the user picked in that picker for this project under "Recently
 * used with <project>", newest first, projects and resources alike. The headings are plain labels
 * at the list's start edge, without counts, and no section collapses; rows are one compact line,
 * without icons, and there is no search box or view options. The text collection's unselect-all
 * checkbox sits in the footer, next to its "More …" row.
 *
 * "Close" (an X at the end of a recently used row, on hover) only takes a text out of that section.
 * The footer row, "More Bible texts…" (or commentaries, or texts), opens Home itself, fixed to the
 * picker's kinds of text and grouped as the picker is, where a recently used row has the same X.
 *
 * Switched on as a whole by `UnifiedDesignsApp`'s `isRecentPerProjectConcept`: the pickers learn
 * about it only through `useRecentPerProjectProps`.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { UnifiedItem, UnifiedItemType } from './home-unified.component';

const STRINGS = {
  moreBibleTexts: 'More Bible texts',
  moreCommentaries: 'More commentaries',
  moreTexts: 'More texts',
};

/** The Simple pickers this concept applies to, named as `UnifiedDesignsApp`'s panels are. */
export type RecentPerProjectPicker = 'modelText' | 'bibleText' | 'commentary' | 'textCollection';

/** Every kind of text but commentaries and dictionaries. */
const TEXT_TYPES: readonly UnifiedItemType[] = [
  'Project',
  'ScriptureResource',
  'EnhancedResource',
  'SourceLanguageResource',
  'XmlResource',
];

/** The types Home lists when a picker's "More …" opens it, with its type filters fixed and hidden. */
export const RECENT_PER_PROJECT_HOME_TYPES: Record<
  RecentPerProjectPicker,
  readonly UnifiedItemType[]
> = {
  modelText: TEXT_TYPES,
  bibleText: TEXT_TYPES,
  commentary: ['CommentaryResource'],
  textCollection: [...TEXT_TYPES, 'CommentaryResource'],
};

const MORE_TITLES: Record<RecentPerProjectPicker, string> = {
  modelText: STRINGS.moreBibleTexts,
  bibleText: STRINGS.moreBibleTexts,
  commentary: STRINGS.moreCommentaries,
  textCollection: STRINGS.moreTexts,
};

export type RecentPerProject = {
  /** The project whose recent lists the pickers show: the current one. */
  projectId: string | undefined;
  /** Each project's recently used texts per picker, newest first. */
  idsByProject: Readonly<Record<string, Record<RecentPerProjectPicker, readonly string[]>>>;
  /** Puts texts first in the current project's "Recently used", as just picked. */
  add: (picker: RecentPerProjectPicker, ids: readonly string[]) => void;
  remove: (picker: RecentPerProjectPicker, id: string) => void;
  openHome: (picker: RecentPerProjectPicker) => void;
};

/** Set by `UnifiedDesignsApp` only for this concept; every other story leaves it unset. */
export const RecentPerProjectContext = createContext<RecentPerProject | undefined>(undefined);

const NO_RECENT_TEXTS: Record<RecentPerProjectPicker, readonly string[]> = {
  modelText: [],
  bibleText: [],
  commentary: [],
  textCollection: [],
};

export function useRecentPerProjectState(
  projectId: string | undefined,
  openHome: (picker: RecentPerProjectPicker) => void,
): RecentPerProject {
  const [idsByProject, setIdsByProject] = useState<RecentPerProject['idsByProject']>({});
  const add = useCallback(
    (picker: RecentPerProjectPicker, ids: readonly string[]) => {
      if (!projectId) return;
      setIdsByProject((current) => {
        const lists = current[projectId] ?? NO_RECENT_TEXTS;
        const next = [...ids, ...lists[picker].filter((id) => !ids.includes(id))];
        // Unchanged order keeps the same state, so recording what is already first renders nothing.
        if (next.every((id, position) => lists[picker][position] === id)) return current;
        return { ...current, [projectId]: { ...lists, [picker]: next } };
      });
    },
    [projectId],
  );
  const remove = useCallback(
    (picker: RecentPerProjectPicker, id: string) => {
      if (!projectId) return;
      setIdsByProject((current) => {
        const lists = current[projectId] ?? NO_RECENT_TEXTS;
        return {
          ...current,
          [projectId]: { ...lists, [picker]: lists[picker].filter((recentId) => recentId !== id) },
        };
      });
    },
    [projectId],
  );
  return useMemo(
    () => ({ projectId, idsByProject, add, remove, openHome }),
    [projectId, idsByProject, add, remove, openHome],
  );
}

/** `picker`'s recently used texts for the current project, newest first. */
export function recentIdsOf(recent: RecentPerProject, picker: RecentPerProjectPicker) {
  return (recent.projectId && recent.idsByProject[recent.projectId]?.[picker]) || [];
}

/**
 * What a Simple resource picker takes in this concept, spread over its own props, given what it
 * shows now, which counts as picked. Without the concept it returns nothing.
 */
export function useRecentPerProjectProps(
  picker: RecentPerProjectPicker,
  shownIds: readonly (string | undefined)[],
) {
  const recent = useContext(RecentPerProjectContext);
  const add = recent?.add;
  // Compared by value: callers build `shownIds` afresh on every render.
  const shownKey = shownIds.filter((id): id is string => id !== undefined).join('\n');
  useEffect(() => {
    if (add && shownKey) add(picker, shownKey.split('\n'));
  }, [add, picker, shownKey]);
  return useMemo(() => {
    if (!recent) return {};
    return {
      recentTexts: {
        ids: recentIdsOf(recent, picker),
        onRemove: (item: UnifiedItem) => recent.remove(picker, item.id),
        isPerProject: true,
      },
      // The model text column's own grouping gives way to this concept's.
      isGroupedByKindOnly: false,
      isOtherTextsOneSection: true,
      // The text collection's picker lists its texts in one plain list, in the collection's order.
      isUngrouped: picker === 'textCollection',
      hasCollapsibleSections: false,
      // Short lists, one compact line per row: no icons, no search box and no view options.
      hasRowIcons: false,
      isCompactByDefault: true,
      hasSearch: false,
      hasViewOptions: false,
      isUnselectAllInFooter: true,
      isLockedRowPlain: true,
      // Hiding takes a text out of Home and the project picker only, not out of these lists.
      isHiddenListed: true,
      moreItemsLabel: `${MORE_TITLES[picker]}…`,
      isMoreItemsCentered: true,
      onMoreItems: () => recent.openHome(picker),
    };
  }, [recent, picker]);
}
