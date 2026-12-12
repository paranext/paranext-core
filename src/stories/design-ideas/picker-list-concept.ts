/*
 * Design idea "Pickers list only what you add": in Simple, the Bible texts, commentaries and text
 * collection pickers list only the projects and resources the user put on the picker list, never
 * the current project or the base / model text: in one plain list with no section headings, or,
 * for a project with a team layout, under its team texts and "Other texts". The pickers have no
 * search box, view options or row icons, one compact line per row, and an X on each other text
 * ("Hide from list") takes it off the list. Their "Select Bibles for the picker…" (or commentaries,
 * or texts) opens a Home of their own (`PickerListHomeView`) of that title, listing only the picker's
 * types: each row has a checkbox for the list, as in Get resources opened from it, and Home never
 * opens anything. A picker with nothing
 * on its list opens that Home straight away instead of an empty dropdown, and each row then also
 * picks for the panel as its Get resources does ("Open", "Use commentary", "Use in text
 * collection"); what it picks joins the list. Get resources opened from that Home lists only the
 * picker's types too.
 *
 * Out of the box the list holds the current project's team resources (its team layout's texts),
 * each in the pickers for its kind. Whatever the user adds or takes out stays added or taken out
 * across projects; another project's team resources join only while that project is current.
 *
 * The project picker and the base / model text picker are left as they are, and so is Home when
 * the project picker's "More projects…" opens it.
 *
 * A different concept from the other Unified designs stories, whose pickers list everything on this
 * computer in context sections, so it is kept here and switched on as a whole by
 * `UnifiedDesignsApp`'s `isPickerListConcept`: the pickers learn about it only through
 * `usePickerListProps`, and its Home is a component of its own.
 */
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type {
  ModalListCheckbox,
  RowUseAction,
  UnifiedItem,
  UnifiedItemType,
} from './home-unified.component';

const STRINGS = {
  selectBibleTexts: 'Select Bibles for the picker',
  selectCommentaries: 'Select commentaries for the picker',
  selectTexts: 'Select texts for the picker',
  installed: 'Installed',
  inPicker: 'In picker',
  currentProject: 'Current project',
  modelText: 'Base / model text, in the left column',
  bibleTextPicker: 'the Bible texts picker',
  commentaryPicker: 'the commentaries picker',
  textCollectionPicker: 'the text collection picker',
  selectedFor: 'Selected for {picker}',
};

/** The Simple pickers this concept applies to, named as `UnifiedDesignsApp`'s panels are. */
export type PickerListPicker = 'bibleText' | 'commentary' | 'textCollection';

/**
 * Home opened from one of those pickers. `isPicking` while the picker has nothing listed: Home then
 * picks for the panel, as Get resources does for it, and what is picked joins the list. Otherwise
 * Home only keeps the list.
 */
export type PickerListHome = { picker: PickerListPicker; isPicking: boolean };

/** The types each picker lists, which Home and Get resources are fixed to; empty for every type. */
export const PICKER_LIST_TYPES: Record<PickerListPicker, readonly UnifiedItemType[]> = {
  bibleText: ['Project', 'ScriptureResource'],
  commentary: ['CommentaryResource'],
  textCollection: [],
};

export type PickerList = {
  isListed: (item: UnifiedItem) => boolean;
  /**
   * One of the current project's team resources: always listed, and only its project's
   * administrator can change that, in its team layout.
   */
  isTeamDefault: (item: UnifiedItem) => boolean;
  add: (itemId: string) => void;
  toggle: (item: UnifiedItem) => void;
  /** Never listed: the current project, and the model text, which the left column shows. */
  isUnavailable: (item: UnifiedItem) => boolean;
  openHome: (home: PickerListHome) => void;
  currentProject: UnifiedItem | undefined;
  modelTextId: string | undefined;
};

/** Set by `UnifiedDesignsApp` only for the picker list concept; every other story leaves it unset. */
export const PickerListContext = createContext<PickerList | undefined>(undefined);

const isOnThisComputer = (item: UnifiedItem) => item.status.startsWith('installed');

/** The list's state: what the user added, and what they took out of the defaults. */
export function usePickerListState(
  currentProject: UnifiedItem | undefined,
  modelTextId: string | undefined,
  openHome: (home: PickerListHome) => void,
): PickerList {
  const [addedIds, setAddedIds] = useState<ReadonlySet<string>>(() => new Set());
  const isTeamDefault = useCallback(
    (item: UnifiedItem) =>
      currentProject !== undefined && (item.teamProjectIds?.includes(currentProject.id) ?? false),
    [currentProject],
  );
  const isUnavailable = useCallback(
    (item: UnifiedItem) => item.id === currentProject?.id || item.id === modelTextId,
    [currentProject, modelTextId],
  );
  const isListed = useCallback(
    (item: UnifiedItem) => !isUnavailable(item) && (isTeamDefault(item) || addedIds.has(item.id)),
    [addedIds, isTeamDefault, isUnavailable],
  );
  const add = useCallback((itemId: string) => setAddedIds((ids) => new Set(ids).add(itemId)), []);
  // A team resource stays listed: its checkboxes are disabled.
  const toggle = useCallback(
    (item: UnifiedItem) =>
      setAddedIds((ids) => {
        const next = new Set(ids);
        if (!next.delete(item.id)) next.add(item.id);
        return next;
      }),
    [],
  );
  return useMemo(
    () => ({
      isListed,
      isTeamDefault,
      add,
      toggle,
      isUnavailable,
      openHome,
      currentProject,
      modelTextId,
    }),
    [isListed, isTeamDefault, add, toggle, isUnavailable, openHome, currentProject, modelTextId],
  );
}

/** Each picker's Home's title; with an ellipsis, the picker's footer row that opens it. */
const MORE_ITEMS_TITLES: Record<PickerListPicker, string> = {
  bibleText: STRINGS.selectBibleTexts,
  commentary: STRINGS.selectCommentaries,
  textCollection: STRINGS.selectTexts,
};

/** The title of `picker`'s Home, which is named after the footer row that opens it. */
export function pickerListHomeTitle(picker: PickerListPicker) {
  return MORE_ITEMS_TITLES[picker];
}

/** Which of a picker's items to keep in this concept besides the listed ones. */
type PickerListShown = {
  /** What the picker shows now, kept so its trigger still names it. */
  shownIds: readonly (string | undefined)[];
  /** The picker's `pinnedItem`, kept for a search to find but not counted as listed. */
  pinnedId?: string;
};

/**
 * What a Simple resource picker takes in this concept, spread over its own props: only the listed
 * items of its own kinds, never an unavailable one, no sections, and "More resources…" opening
 * Home; with nothing listed, the trigger opens Home to pick instead of the dropdown. Without a list
 * it returns nothing, so the picker keeps its usual props.
 */
function pickerListPropsFor(
  list: PickerList | undefined,
  picker: PickerListPicker,
  items: UnifiedItem[],
  { shownIds, pinnedId }: PickerListShown,
) {
  if (!list) return {};
  const isListedHere = (item: UnifiedItem) =>
    isOnThisComputer(item) && !list.isUnavailable(item) && list.isListed(item);
  const isShownHere = (item: UnifiedItem) =>
    isOnThisComputer(item) &&
    (item.id === pinnedId || (!list.isUnavailable(item) && shownIds.includes(item.id)));
  return {
    items: items.filter((item) => isListedHere(item) || isShownHere(item)),
    // A team layout's texts come first, under its heading, as in the other stories' pickers.
    isUngrouped: !list.currentProject?.hasTeamLayout,
    isOtherTextsOneSection: true,
    hasRowIcons: false,
    // Short lists need no search or view options: one compact line per row.
    hasSearch: false,
    hasViewOptions: false,
    hasShowOnlySelected: false,
    isCompactByDefault: true,
    moreItemsLabel: `${MORE_ITEMS_TITLES[picker]}…`,
    onRemoveFromList: list.toggle,
    onMoreItems: () => list.openHome({ picker, isPicking: false }),
    onOpenInstead: items.some(isListedHere)
      ? undefined
      : () => list.openHome({ picker, isPicking: true }),
  };
}

/**
 * `pickerListPropsFor` for a picker inside `PickerListContext`, given the items of the kinds it
 * picks.
 */
export function usePickerListProps(
  picker: PickerListPicker,
  items: UnifiedItem[],
  { shownIds, pinnedId }: PickerListShown,
) {
  const list = useContext(PickerListContext);
  // Compared by value: callers build `shownIds` afresh on every render.
  const shownKey = shownIds.join('\n');
  return useMemo(
    () => pickerListPropsFor(list, picker, items, { shownIds: shownKey.split('\n'), pinnedId }),
    [list, picker, items, shownKey, pinnedId],
  );
}

const PICKER_NAMES: Record<PickerListPicker, string> = {
  bibleText: STRINGS.bibleTextPicker,
  commentary: STRINGS.commentaryPicker,
  textCollection: STRINGS.textCollectionPicker,
};

/** The picker list Home's footer: how many texts its picker lists. */
export function pickerListSelectedCount(
  list: PickerList,
  picker: PickerListPicker,
  items: readonly UnifiedItem[],
) {
  const types = PICKER_LIST_TYPES[picker];
  const count = items.filter(
    (item) =>
      (types.length === 0 || types.includes(item.type)) &&
      isOnThisComputer(item) &&
      !item.isHidden &&
      !list.isUnavailable(item) &&
      list.isListed(item),
  ).length;
  return { label: STRINGS.selectedFor.replace('{picker}', PICKER_NAMES[picker]), count };
}

/** The picker list Home's first rows, which can never go on the list, and why. */
export const pickerListPinnedRows = (list: PickerList) => [
  ...(list.currentProject ? [{ id: list.currentProject.id, note: STRINGS.currentProject }] : []),
  ...(list.modelTextId ? [{ id: list.modelTextId, note: STRINGS.modelText }] : []),
];

/** Get resources' checkboxes in this concept, like the picker list Home's. */
export const pickerListModalCheckbox = (list: PickerList): ModalListCheckbox => ({
  heading: STRINGS.inPicker,
  isListed: list.isListed,
  onToggle: list.toggle,
  canChange: (item) =>
    isOnThisComputer(item) && !list.isUnavailable(item) && !list.isTeamDefault(item),
});

/**
 * Get resources' row action in this concept, opened from the picker list Home while it keeps the
 * list: a row on this computer only says so, as the list is kept in Home.
 */
export function pickerListOverlayAction(): RowUseAction {
  return {
    label: STRINGS.installed,
    usedLabel: STRINGS.installed,
    isUsedLabelText: true,
    tooltip: '',
    isUsed: () => true,
    onUse: () => {},
  };
}

/**
 * A panel's own pick action, such as "Open" or "Use commentary", for the picker list Home while it
 * picks (`PickerListHome.isPicking`) and for Get resources opened from it: it also puts the row on
 * the list, and never takes an unavailable row.
 */
export function pickerListPickOverlayAction(list: PickerList, use: RowUseAction): RowUseAction {
  return {
    ...use,
    isUsable: (item) => !list.isUnavailable(item) && (use.isUsable?.(item) ?? true),
    onUse: (item) => {
      list.add(item.id);
      use.onUse(item);
    },
  };
}
