/*
 * Design idea "Pickers list recent texts": in Simple, the Bible texts, commentaries and text
 * collection pickers list the current project's team texts and, under "Recently used", every text
 * the user has ever picked in that picker, newest first, across projects. Everything else on this
 * computer is one search away in the same picker, and Home and Get resources stay as they are, so
 * there is still one of each. A picker with neither team texts nor recently used ones shows "No
 * recent resources" and a "More resources…" button.
 *
 * "Remove from recent list" (an X at the end of the row, on hover) only takes a text out of that
 * section: it stays on this computer, in Home and in the picker's search, unlike Hide, Remove or
 * Delete in Home. Picking it again puts it back. The section's last text has none, so the section
 * never empties once a text was picked.
 *
 * Switched on as a whole by `UnifiedDesignsApp`'s `isRecentTextsConcept`: the pickers learn about it
 * only through `useRecentTextsProps`.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { UnifiedItem } from './home-unified.component';

/** The Simple pickers this concept applies to, named as `UnifiedDesignsApp`'s panels are. */
export type RecentTextsPicker = 'bibleText' | 'commentary' | 'textCollection';

export type RecentTexts = {
  /** Each picker's recently used texts, newest first. */
  idsByPicker: Record<RecentTextsPicker, readonly string[]>;
  /** Puts texts first in a picker's "Recently used", as just picked. */
  add: (picker: RecentTextsPicker, ids: readonly string[]) => void;
  remove: (picker: RecentTextsPicker, id: string) => void;
};

/** Set by `UnifiedDesignsApp` only for the recent texts concept; every other story leaves it unset. */
export const RecentTextsContext = createContext<RecentTexts | undefined>(undefined);

const NO_RECENT_TEXTS: Record<RecentTextsPicker, readonly string[]> = {
  bibleText: [],
  commentary: [],
  textCollection: [],
};

export function useRecentTextsState(): RecentTexts {
  const [idsByPicker, setIdsByPicker] = useState(NO_RECENT_TEXTS);
  const add = useCallback(
    (picker: RecentTextsPicker, ids: readonly string[]) =>
      setIdsByPicker((current) => {
        const next = [...ids, ...current[picker].filter((id) => !ids.includes(id))];
        // Unchanged order keeps the same state, so recording what is already first renders nothing.
        if (next.every((id, position) => current[picker][position] === id)) return current;
        return { ...current, [picker]: next };
      }),
    [],
  );
  const remove = useCallback(
    (picker: RecentTextsPicker, id: string) =>
      setIdsByPicker((current) => ({
        ...current,
        [picker]: current[picker].filter((recentId) => recentId !== id),
      })),
    [],
  );
  return useMemo(() => ({ idsByPicker, add, remove }), [idsByPicker, add, remove]);
}

/**
 * What a Simple resource picker takes in this concept, spread over its own props, given what it
 * shows now, which counts as picked. Without the concept it returns nothing.
 */
export function useRecentTextsProps(
  picker: RecentTextsPicker,
  shownIds: readonly (string | undefined)[],
) {
  const recent = useContext(RecentTextsContext);
  const add = recent?.add;
  const remove = recent?.remove;
  // Compared by value: callers build `shownIds` afresh on every render.
  const shownKey = shownIds.filter((id): id is string => id !== undefined).join('\n');
  useEffect(() => {
    if (add && shownKey) add(picker, shownKey.split('\n'));
  }, [add, picker, shownKey]);
  const ids = recent?.idsByPicker[picker];
  return useMemo(
    () =>
      ids && remove
        ? { recentTexts: { ids, onRemove: (item: UnifiedItem) => remove(picker, item.id) } }
        : {},
    [ids, remove, picker],
  );
}
