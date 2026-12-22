/*
 * The Scripture editor's toolbar, built from the same components
 * `platform-scripture-editor.web-view.tsx` puts in its `TabToolbar`: the project menu (hamburger),
 * Undo and Redo, the paragraph-style trigger, then — at the end — Edit team layout, the USFM
 * structure lock and, last, a View menu (vertical ellipsis) holding the project menu's view options; Edit team
 * layout carries the unsent-changes dot while a saved team layout has not been sent. Power adds the
 * book and chapter control at the start and the scroll group at the end, and has neither the team
 * layout nor the lock, whose structure protection is Simple's; a read-only text has neither the
 * editing controls nor the lock. In a narrow panel, Edit team layout
 * and the lock move into the View menu, and its button takes the lock's colors: red while the
 * structure is editable. The pieces that read project data through PAPI (`TeamLayoutButton`,
 * `StructureProtectionButton`) are stood in for by what they render: the same button, and the
 * presentational `LockToggleButtonView`.
 *
 * Nothing here edits text: Undo and Redo stay disabled, the hamburger's menu is empty, and the
 * paragraph-style menu only closes. Edit team layout opens whatever `onEditTeamLayout` opens.
 */

import {
  EllipsisVertical,
  FileText,
  Lock,
  LockOpen,
  type LucideIcon,
  PanelBottom,
  PanelsTopLeft,
  Scan,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BookChapterControl,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
  Z_INDEX_ABOVE_DOCK,
  MARKER_MENU_STRING_KEYS,
  type MarkerMenuItem,
  ScrollGroupSelector,
  TabToolbar,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  UNDO_REDO_BUTTONS_STRING_KEYS,
  UndoRedoButtons,
} from 'platform-bible-react';
import {
  createContext,
  type Dispatch,
  Fragment,
  type ReactNode,
  type SetStateAction,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  GroupsInMultiColumnMenu,
  Localized,
  MenuItemContainingCommand,
  MenuItemContainingSubmenu,
  MultiColumnMenu,
  ReferencedItem,
  ScrollGroupId,
} from 'platform-bible-utils';
import type { SerializedVerseRef } from '@sillsdev/scripture';
import { SCRIPTURE_EDITOR_WEBVIEW_TYPE } from '@shared/models/web-view.model';
import { getShortcutHintForCommand } from '@shared/utils/keyboard-shortcut-hint.util';
import { getCurrentAppWebViewTopMenu } from '../platform/current-app-menus';
import { getLocalizedStrings } from '../../../.storybook/localization.utils';
import {
  ParagraphStyleTrigger,
  PARAGRAPH_STYLE_TRIGGER_STRING_KEYS,
} from '../../../extensions/src/platform-scripture-editor/src/paragraph-style-trigger.component';
import {
  LockToggleButtonView,
  STRUCTURE_PROTECTION_BUTTON_STRING_KEYS,
  type ShortcutSpec,
} from '../../../extensions/src/platform-scripture-editor/src/structure-protection-button.component';
import { TEAM_LAYOUT_BUTTON_STRING_KEYS } from '../../../extensions/src/platform-scripture-editor/src/team-layout-button.component';
import { useParagraphMenuOpenState } from '../../../extensions/src/platform-scripture-editor/src/use-paragraph-menu-open-state.hook';

const LOCALIZED_STRINGS = getLocalizedStrings([
  ...UNDO_REDO_BUTTONS_STRING_KEYS,
  ...PARAGRAPH_STYLE_TRIGGER_STRING_KEYS,
  ...MARKER_MENU_STRING_KEYS,
  ...STRUCTURE_PROTECTION_BUTTON_STRING_KEYS,
  ...TEAM_LAYOUT_BUTTON_STRING_KEYS,
  '%webView_platformScriptureEditor_structureProtection_lockStructure%',
  '%webView_platformScriptureEditor_structureProtection_unlockStructure%',
  '%webView_platformScriptureEditor_structureProtection_stateEditable%',
]);

const LOCK_STRUCTURE_LABEL =
  LOCALIZED_STRINGS['%webView_platformScriptureEditor_structureProtection_lockStructure%'] ??
  '%webView_platformScriptureEditor_structureProtection_lockStructure%';
const UNLOCK_STRUCTURE_LABEL =
  LOCALIZED_STRINGS['%webView_platformScriptureEditor_structureProtection_unlockStructure%'] ??
  '%webView_platformScriptureEditor_structureProtection_unlockStructure%';
const STRUCTURE_EDITABLE_LABEL =
  LOCALIZED_STRINGS['%webView_platformScriptureEditor_structureProtection_stateEditable%'] ??
  '%webView_platformScriptureEditor_structureProtection_stateEditable%';

/** Below this width the toolbar moves Edit team layout and the lock into the View menu. */
const NARROW_TOOLBAR_WIDTH = 480;

/** Power's scroll groups: none, then A to E. */
const AVAILABLE_SCROLL_GROUP_IDS: (ScrollGroupId | undefined)[] = [undefined, 0, 1, 2, 3, 4];

const GENESIS_1_1: SerializedVerseRef = { book: 'GEN', chapterNum: 1, verseNum: 1 };

const TEAM_LAYOUT_LABEL =
  LOCALIZED_STRINGS['%webView_platformScriptureEditor_teamLayout_ariaLabel%'] ??
  '%webView_platformScriptureEditor_teamLayout_ariaLabel%';
/** The button's label for a shared project that has no team layout yet. */
const NEW_TEAM_LAYOUT_LABEL = 'New team layout';

/** The hamburger's menu. Empty: only the button is part of this design idea. */

/** The paragraph-style menu's markers. Their actions do nothing. */
export const PARAGRAPH_MARKERS: readonly MarkerMenuItem[] = [
  {
    marker: 'p',
    title: 'Paragraph',
    subtitle: 'normal (with indent first line)',
    action: () => {},
  },
  { marker: 'm', title: 'Margin Paragraph', subtitle: 'no first line indent', action: () => {} },
  { marker: 'q1', title: 'Poetic Line Level 1', action: () => {} },
  { marker: 'q2', title: 'Poetic Line Level 2', action: () => {} },
];

/** Ctrl/Cmd+Shift+L, as `StructureProtectionButton` binds it. */
const STRUCTURE_LOCK_SHORTCUT: ShortcutSpec = {
  matches: (event) =>
    (event.ctrlKey || event.metaKey) &&
    event.shiftKey &&
    !event.altKey &&
    event.key.toLowerCase() === 'l',
  hint: 'Ctrl+Shift+L',
};

const doNothing = () => {};

/** The project menu's view options column: colors, scripture view, zoom and the footnotes pane. */
const VIEW_COLUMN: ReferencedItem = 'platformScriptureEditor.options';
const VIEW_MENU_LABEL = 'View';

/** The View menu's icons, by the menu items' `iconNameBefore`. */
const VIEW_MENU_ICONS: Record<string, LucideIcon> = {
  'zoom-in': ZoomIn,
  'zoom-out': ZoomOut,
  scan: Scan,
  'file-text': FileText,
  'panel-bottom': PanelBottom,
};

/** The Edit submenu's group of Undo and Redo; Cut, Copy and Paste get a group of their own. */
const EDIT_ACTIONS_GROUP: ReferencedItem = 'platformScriptureEditor.editActions';
const EDIT_CLIPBOARD_GROUP: ReferencedItem = 'platformScriptureEditor.editClipboard';
const UNDO_REDO_COMMANDS = ['platformScriptureEditor.undo', 'platformScriptureEditor.redo'];

/**
 * The Tools and resources entries' icons, by command, matching the tabs they bring to the front:
 * the open book for Bible texts, with a check for commentaries.
 */
const PANEL_MENU_ICONS: Record<string, string> = {
  'platformScriptureEditor.showBibleTextsPanel': 'book-open',
  'platformScriptureEditor.showCommentariesPanel': 'book-open-check',
};

/** `menu` with each Tools and resources entry's icon matching its tab's. */
function withPanelIcons(menu: Localized<MultiColumnMenu>): Localized<MultiColumnMenu> {
  return {
    ...menu,
    items: menu.items.map((item) => {
      const iconName = 'command' in item ? PANEL_MENU_ICONS[item.command] : undefined;
      return iconName ? { ...item, iconNameBefore: iconName } : item;
    }),
  };
}

/** The command of the Edit submenu's Find entry, as the app's menus name it. */
export const OPEN_FIND_COMMAND = 'platformScripture.openFind';
const EDIT_SUBMENU: ReferencedItem = 'platformScriptureEditor.editSubmenu';
const EDIT_FIND_GROUP: ReferencedItem = 'platformScriptureEditor.editFind';
const FIND_LABEL = getLocalizedStrings(['%webView_platformScriptureEditor_openFind%'])[
  '%webView_platformScriptureEditor_openFind%'
];

/**
 * `menu` with Find at the end of the Edit submenu, in a group of its own so a separator comes
 * before it. Power's menu has it already; Simple's leaves it out, so it is added here.
 */
function withEditFind(menu: Localized<MultiColumnMenu>): Localized<MultiColumnMenu> {
  const hasEditSubmenu = menu.items.some((item) => 'id' in item && item.id === EDIT_SUBMENU);
  const hasFind = menu.items.some(
    (item) =>
      item.group === EDIT_FIND_GROUP && 'command' in item && item.command === OPEN_FIND_COMMAND,
  );
  if (!hasEditSubmenu || hasFind) return menu;
  const lastOrder = Math.max(
    0,
    ...Object.values(menu.groups).map((group) =>
      'menuItem' in group && group.menuItem === EDIT_SUBMENU ? group.order : 0,
    ),
  );
  const shortcut = getShortcutHintForCommand(OPEN_FIND_COMMAND, 'win32');
  const find: Localized<MenuItemContainingCommand> = {
    label: FIND_LABEL,
    localizeNotes: 'Scripture editor menu > Edit > Find',
    group: EDIT_FIND_GROUP,
    order: 1,
    command: OPEN_FIND_COMMAND,
  };
  return {
    ...menu,
    groups: {
      ...menu.groups,
      [EDIT_FIND_GROUP]: { menuItem: EDIT_SUBMENU, order: lastOrder + 1 },
    },
    // The menus show an entry's `shortcut` as its hint, as the app's menu data service sets it.
    items: [...menu.items, shortcut ? { ...find, shortcut } : find],
  };
}

/** `menu` with a separator after Redo: the Edit submenu's clipboard items in a group of their own. */
function separateUndoRedo(menu: Localized<MultiColumnMenu>): Localized<MultiColumnMenu> {
  const editActions = menu.groups[EDIT_ACTIONS_GROUP];
  if (!editActions) return menu;
  return {
    ...menu,
    groups: {
      ...menu.groups,
      [EDIT_CLIPBOARD_GROUP]: { ...editActions, order: editActions.order + 0.5 },
    },
    items: menu.items.map((item) =>
      item.group === EDIT_ACTIONS_GROUP &&
      !('command' in item && UNDO_REDO_COMMANDS.includes(item.command))
        ? { ...item, group: EDIT_CLIPBOARD_GROUP }
        : item,
    ),
  };
}

/** Edit team layout, as the View menu holds it in a narrow panel. */
type TeamLayoutMenuItem = {
  label: string;
  /** Set while a saved team layout has not been sent: the item and the menu button carry the dot. */
  notSentTooltip?: string;
  onSelect: () => void;
};

/**
 * The View menu (vertical ellipsis), opened with its end at the button's end, as it sits at the
 * panel's end. Its view items do nothing, as the project menu's do. Given `structureLock`, as in a
 * narrow panel, it starts with Edit team layout and the lock, and its button shows the lock's
 * state: red while the structure is editable, as the lock button is.
 */
export function ViewMenu({
  menu,
  structureLock,
  teamLayout,
  children,
  onSelectItem = doNothing,
}: {
  menu: Localized<MultiColumnMenu>;
  structureLock?: { isLocked: boolean; onToggle: () => void };
  teamLayout?: TeamLayoutMenuItem;
  /** Entries before the rest, such as a choice of view. */
  children?: ReactNode;
  /** Runs with the command of a view item that was chosen. */
  onSelectItem?: (command: string) => void;
}) {
  const isEditable = structureLock && !structureLock.isLocked;
  const tooltip = isEditable ? `${VIEW_MENU_LABEL} · ${STRUCTURE_EDITABLE_LABEL}` : VIEW_MENU_LABEL;
  const groups = Object.entries(menu.groups)
    .sort(([, a], [, b]) => a.order - b.order)
    .map(([key]) =>
      menu.items.filter((item) => item.group === key).sort((a, b) => a.order - b.order),
    )
    .filter((items) => items.length > 0);
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant={isEditable ? 'destructive' : 'ghost'}
              size="icon"
              className="tw:relative tw:h-8"
              aria-label={VIEW_MENU_LABEL}
              aria-description={isEditable ? STRUCTURE_EDITABLE_LABEL : teamLayout?.notSentTooltip}
            >
              <EllipsisVertical />
              {teamLayout?.notSentTooltip && (
                <span className="tw:absolute tw:end-1 tw:top-1 tw:h-2 tw:w-2 tw:rounded-full tw:bg-primary" />
              )}
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{tooltip}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" style={{ zIndex: Z_INDEX_ABOVE_DOCK }}>
        {children}
        {children && (teamLayout || structureLock || groups.length > 0) && (
          <DropdownMenuSeparator />
        )}
        {teamLayout && (
          <DropdownMenuItem onSelect={teamLayout.onSelect} className="tw:relative">
            <PanelsTopLeft aria-hidden />
            {teamLayout.label}
            {teamLayout.notSentTooltip && (
              <span
                title={teamLayout.notSentTooltip}
                className="tw:ms-auto tw:h-2 tw:w-2 tw:rounded-full tw:bg-primary"
              />
            )}
          </DropdownMenuItem>
        )}
        {structureLock && (
          <DropdownMenuItem onSelect={structureLock.onToggle}>
            {structureLock.isLocked ? <LockOpen aria-hidden /> : <Lock aria-hidden />}
            {structureLock.isLocked ? UNLOCK_STRUCTURE_LABEL : LOCK_STRUCTURE_LABEL}
            <DropdownMenuShortcut>{STRUCTURE_LOCK_SHORTCUT.hint}</DropdownMenuShortcut>
          </DropdownMenuItem>
        )}
        {groups.map((items, index) => (
          <Fragment key={items[0].group}>
            {(index > 0 || teamLayout || structureLock) && <DropdownMenuSeparator />}
            {items.map((item) => {
              // The menus carry an icon name that this package's published menu types do not list yet.
              const iconName = 'iconNameBefore' in item ? item.iconNameBefore : undefined;
              const Icon = typeof iconName === 'string' ? VIEW_MENU_ICONS[iconName] : undefined;
              const shortcut = 'shortcut' in item ? item.shortcut : undefined;
              return (
                <DropdownMenuItem
                  key={item.label}
                  onSelect={() => {
                    if ('command' in item) onSelectItem(item.command);
                  }}
                >
                  {Icon && <Icon aria-hidden />}
                  {item.label}
                  {typeof shortcut === 'string' && (
                    <DropdownMenuShortcut>{shortcut}</DropdownMenuShortcut>
                  )}
                </DropdownMenuItem>
              );
            })}
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Splits `menu` into what stays in it and `columnKey`'s column on its own, with the groups of the
 * submenus that column's items open.
 */
function splitMenuColumn(
  menu: Localized<MultiColumnMenu>,
  columnKey: ReferencedItem,
): [rest: Localized<MultiColumnMenu>, column: Localized<MultiColumnMenu>] {
  const groupKeys = new Set(
    Object.entries(menu.groups)
      .filter(([, group]) => 'column' in group && group.column === columnKey)
      .map(([key]) => key),
  );
  // Submenus nest: keep adding the groups of submenus opened by items already taken.
  let size = -1;
  while (size !== groupKeys.size) {
    size = groupKeys.size;
    const submenuIds = new Set(
      menu.items.flatMap((item) => (groupKeys.has(item.group) && 'id' in item ? [item.id] : [])),
    );
    Object.entries(menu.groups).forEach(([key, group]) => {
      if ('menuItem' in group && submenuIds.has(group.menuItem)) groupKeys.add(key);
    });
  }
  const isTaken = ([key]: [string, unknown]) => groupKeys.has(key);
  const { [columnKey]: column, ...otherColumns } = menu.columns;
  return [
    {
      columns: otherColumns,
      groups: Object.fromEntries(Object.entries(menu.groups).filter((entry) => !isTaken(entry))),
      items: menu.items.filter((item) => !groupKeys.has(item.group)),
    },
    {
      columns: column ? { [columnKey]: column } : {},
      groups: Object.fromEntries(Object.entries(menu.groups).filter(isTaken)),
      items: menu.items.filter((item) => groupKeys.has(item.group)),
    },
  ];
}

/**
 * The toolbar's tooltips open below their buttons. In the app the toolbar is the top row of the
 * editor's web view, so there is no room above it inside the frame and Radix flips them there; the
 * story has no frame, so this moves a tooltip that opened above a toolbar button to below it: down
 * by its own height, the 32px button and Radix's 9.5px gap on both sides, with its arrow on top.
 */
const TOOLTIPS_BELOW_CSS = `
body:has([data-tooltips-below] [data-state$='open']) [data-radix-popper-content-wrapper]:has(> [data-slot='tooltip-content'][data-side='top']) {
  translate: 0 calc(100% + 32px + 19px);
}
body:has([data-tooltips-below] [data-state$='open']) [data-slot='tooltip-content'][data-side='top'] > span[style*='bottom'] {
  top: 0 !important;
  bottom: auto !important;
  transform: translateY(-100%) rotate(180deg) !important;
}
`;

/** Whether the element `ref` points to is narrower than {@link NARROW_TOOLBAR_WIDTH}. */
function useIsNarrow() {
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const ref = useRef<HTMLDivElement>(null);
  const [isNarrow, setIsNarrow] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const measure = () => setIsNarrow(element.offsetWidth < NARROW_TOOLBAR_WIDTH);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, isNarrow };
}

/** The Simple project's structure lock, shared by the toolbar's lock and the project text. */
export type StructureLock = {
  isLocked: boolean;
  setIsLocked: Dispatch<SetStateAction<boolean>>;
};

const StructureLockContext = createContext<StructureLock | undefined>(undefined);

/**
 * Holds one structure lock for the Simple editor toolbars below it and for anything else that
 * changes the structure, such as a design story's own project text (see {@link useStructureLock}).
 * It starts locked, as a Simple-mode project does. Without it, each toolbar keeps a lock of its
 * own.
 */
export function StructureLockProvider({ children }: { children: ReactNode }) {
  const [isLocked, setIsLocked] = useState(true);
  const lock = useMemo(() => ({ isLocked, setIsLocked }), [isLocked]);
  return <StructureLockContext.Provider value={lock}>{children}</StructureLockContext.Provider>;
}

/** The lock of the {@link StructureLockProvider} above, if there is one. */
export function useStructureLock(): StructureLock | undefined {
  return useContext(StructureLockContext);
}

/**
 * The toolbar's two menus, from the menus the app combines: the Project menu (hamburger), with Find
 * at the end of its Edit submenu, and the View menu (vertical ellipsis) with the Project menu's
 * view options. Call it on render, not at module load: the menus read the shortcut catalog, which
 * may not have finished loading by then.
 */
export function getEditorToolbarMenus({
  interfaceMode,
  hiddenMenuColumns,
  extraMenuItems,
  extraMenuGroups,
  disabledMenuCommands,
}: {
  interfaceMode: 'simple' | 'power';
  /** Columns of the Project menu to leave out, such as Tools and resources. */
  hiddenMenuColumns?: readonly ReferencedItem[];
  /** Entries a design story adds to the Project menu, in the menu's existing groups. */
  extraMenuItems?: readonly Localized<MenuItemContainingCommand | MenuItemContainingSubmenu>[];
  /** Groups a design story adds to the Project menu, such as the groups of its own flyouts. */
  extraMenuGroups?: GroupsInMultiColumnMenu;
  /** Commands of Project menu entries shown disabled, as when they cannot apply where the caret is. */
  disabledMenuCommands?: readonly string[];
}): [projectMenu: Localized<MultiColumnMenu>, viewMenu: Localized<MultiColumnMenu>] {
  const [rest, view] = splitMenuColumn(
    getCurrentAppWebViewTopMenu(SCRIPTURE_EDITOR_WEBVIEW_TYPE, interfaceMode),
    VIEW_COLUMN,
  );
  const shown = (hiddenMenuColumns ?? []).reduce(
    (menu, column) => splitMenuColumn(menu, column)[0],
    rest,
  );
  const menu = withEditFind(withPanelIcons(separateUndoRedo(shown)));
  return [
    {
      ...menu,
      groups: { ...menu.groups, ...extraMenuGroups },
      items: [...menu.items, ...(extraMenuItems ?? [])].map((item) =>
        'command' in item && disabledMenuCommands?.includes(item.command)
          ? { ...item, disabled: true }
          : item,
      ),
    },
    view,
  ];
}

export function SimpleEditorToolbar({
  interfaceMode = 'simple',
  isReadOnly = false,
  scrollGroupId: initialScrollGroupId = 0,
  onEditTeamLayout,
  hasTeamLayout = true,
  isTeamLayoutPostponed = false,
  teamLayoutNotSentTooltip,
  extraMenuItems,
  extraMenuGroups,
  hiddenMenuColumns,
  onMenuCommand,
  hasParagraphStyle = true,
  disabledMenuCommands,
}: {
  /** Power adds the book and chapter control and the scroll group, and uses Power's menu. */
  interfaceMode?: 'simple' | 'power';
  /** A read-only text: no Undo and Redo, paragraph style or lock. */
  isReadOnly?: boolean;
  /** The scroll group Power's selector starts on. */
  scrollGroupId?: ScrollGroupId;
  /**
   * Opens the Team layout dialog, as `TeamLayoutButton` does for a project administrator. Without
   * it, as for a project the user does not administer, the toolbar has no team layout button.
   */
  onEditTeamLayout?: () => void;
  /** The project has a team layout: the button edits it, otherwise it makes a new one. */
  hasTeamLayout?: boolean;
  /** Without a team layout, the button calls for one (primary) unless the admin said "Not now". */
  isTeamLayoutPostponed?: boolean;
  /**
   * Set while a team layout saved on this computer has not been sent: the button carries the dot of
   * a project with unsent changes, and this is its tooltip.
   */
  teamLayoutNotSentTooltip?: string;
  /** Entries a design story adds to the ☰ menu, in the menu's existing groups. */
  extraMenuItems?: readonly Localized<MenuItemContainingCommand | MenuItemContainingSubmenu>[];
  /** Groups a design story adds to the ☰ menu, such as the groups of its own flyouts. */
  extraMenuGroups?: GroupsInMultiColumnMenu;
  /** Runs with the command of a ☰ menu entry that was chosen. */
  onMenuCommand?: (command: string) => void;
  /** Columns of the Project menu to leave out, such as Tools and resources. */
  hiddenMenuColumns?: readonly ReferencedItem[];
  /** Without it, as when a design story shows paragraph styles in the text, there is no trigger. */
  hasParagraphStyle?: boolean;
  /** Commands of ☰ menu entries shown disabled, as when they cannot apply where the caret is. */
  disabledMenuCommands?: readonly string[];
} = {}) {
  // Starts protected, as a Simple-mode project does. The lock also disables the paragraph-style
  // trigger, as in the editor. Power has no lock, so its structure is always editable. In Simple,
  // a `StructureLockProvider` above holds the lock instead, for the project text to follow too.
  const sharedLock = useContext(StructureLockContext);
  const [ownLock, setOwnLock] = useState(interfaceMode === 'simple');
  const isLockShared = !!sharedLock && interfaceMode === 'simple';
  const isStructureProtected = isLockShared ? sharedLock.isLocked : ownLock;
  const setIsStructureProtected = isLockShared ? sharedLock.setIsLocked : setOwnLock;
  const { isMenuOpen, setIsMenuOpen } = useParagraphMenuOpenState({
    isReadOnly: false,
    isStructureProtected,
    hasBlockMarker: true,
    notifyStructureProtected: doNothing,
  });
  const markerMenuItems = useMemo(() => [...PARAGRAPH_MARKERS], []);
  const isPower = interfaceMode === 'power';
  const [scrRef, setScrRef] = useState(GENESIS_1_1);
  const [scrollGroupId, setScrollGroupId] = useState<ScrollGroupId | undefined>(
    initialScrollGroupId,
  );
  const { ref, isNarrow } = useIsNarrow();
  const toggleStructure = () => setIsStructureProtected((isProtected) => !isProtected);
  // The lock button binds the shortcut; while the lock is in the View menu, the toolbar does.
  const hasLock = !isPower && !isReadOnly;
  const isLockInMenu = isNarrow && hasLock;
  useEffect(() => {
    if (!isLockInMenu) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!STRUCTURE_LOCK_SHORTCUT.matches(event)) return;
      event.preventDefault();
      setIsStructureProtected((isProtected) => !isProtected);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLockInMenu, setIsStructureProtected]);
  // The editor's Project menu in Simple, from the menus the app combines. Built on render, not at
  // module load: the menus read the shortcut catalog, which may not have finished loading by then.
  // Its view options are the View menu's instead.
  const [projectMenu, viewMenu] = useMemo(
    () =>
      getEditorToolbarMenus({
        interfaceMode,
        hiddenMenuColumns,
        extraMenuItems,
        extraMenuGroups,
        disabledMenuCommands,
      }),
    [interfaceMode, extraMenuItems, extraMenuGroups, hiddenMenuColumns, disabledMenuCommands],
  );
  const teamLayoutLabel = hasTeamLayout ? TEAM_LAYOUT_LABEL : NEW_TEAM_LAYOUT_LABEL;

  return (
    <div ref={ref} data-tooltips-below className="tw:shrink-0">
      <style>{TOOLTIPS_BELOW_CSS}</style>
      <TabToolbar
        className="tw:h-[42px] tw:py-1"
        projectMenuData={projectMenu}
        onSelectProjectMenuItem={(item) => onMenuCommand?.(item.command)}
        onSelectViewInfoMenuItem={doNothing}
        startAreaChildren={
          <>
            {isPower && (
              <BookChapterControl
                scrRef={scrRef}
                handleSubmit={setScrRef}
                localizedStrings={LOCALIZED_STRINGS}
              />
            )}
            {!isReadOnly && (
              <>
                <UndoRedoButtons
                  className="tw:h-8"
                  onUndoClick={doNothing}
                  onRedoClick={doNothing}
                  canUndo={false}
                  canRedo={false}
                  localizedStrings={LOCALIZED_STRINGS}
                />
                {hasParagraphStyle && (
                  <ParagraphStyleTrigger
                    blockMarker="p"
                    styleName="Paragraph"
                    isStructureProtected={isStructureProtected}
                    markerMenuItems={markerMenuItems}
                    localizedStrings={LOCALIZED_STRINGS}
                    isMenuOpen={isMenuOpen}
                    onMenuOpenChange={setIsMenuOpen}
                    onReturnFocusToEditor={doNothing}
                  />
                )}
              </>
            )}
          </>
        }
        endAreaChildren={
          <>
            {/* The end area is flex-row-reverse: the View menu comes first to render last, at the
                panel's end, then the lock. */}
            {isPower && (
              <ScrollGroupSelector
                availableScrollGroupIds={AVAILABLE_SCROLL_GROUP_IDS}
                scrollGroupId={scrollGroupId}
                onChangeScrollGroupId={setScrollGroupId}
              />
            )}
            {(viewMenu.items.length > 0 || isLockInMenu) && (
              <TooltipProvider>
                <ViewMenu
                  menu={viewMenu}
                  structureLock={
                    isLockInMenu
                      ? { isLocked: isStructureProtected, onToggle: toggleStructure }
                      : undefined
                  }
                  teamLayout={
                    isNarrow && onEditTeamLayout
                      ? {
                          label: teamLayoutLabel,
                          notSentTooltip: teamLayoutNotSentTooltip,
                          onSelect: onEditTeamLayout,
                        }
                      : undefined
                  }
                />
              </TooltipProvider>
            )}
            {hasLock && !isNarrow && (
              <LockToggleButtonView
                isLocked={isStructureProtected}
                isDisabled={false}
                isStateLoading={false}
                onToggle={toggleStructure}
                unlockedTooltipKey="%webView_platformScriptureEditor_structureProtection_stateEditable%"
                lockedTooltipKey="%webView_platformScriptureEditor_structureProtection_stateProtected%"
                disabledTooltipKey="%webView_platformScriptureEditor_structureProtection_lockedByAdmin%"
                ariaLabelKey="%webView_platformScriptureEditor_structureProtection_ariaLabel%"
                shortcut={STRUCTURE_LOCK_SHORTCUT}
                localizedStrings={LOCALIZED_STRINGS}
                className="tw:h-8"
              />
            )}
            {/* What `TeamLayoutButton` renders for a project administrator. */}
            {onEditTeamLayout && !isNarrow && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      aria-label={teamLayoutLabel}
                      aria-description={teamLayoutNotSentTooltip}
                      onClick={onEditTeamLayout}
                      className="tw:relative tw:h-8"
                      size="icon"
                      // A project without a team layout yet: making one is the administrator's
                      // call to action.
                      variant={hasTeamLayout || isTeamLayoutPostponed ? 'ghost' : 'default'}
                    >
                      <PanelsTopLeft />
                      {teamLayoutNotSentTooltip && (
                        <span className="tw:absolute tw:end-1 tw:top-1 tw:h-2 tw:w-2 tw:rounded-full tw:bg-primary" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{teamLayoutNotSentTooltip ?? teamLayoutLabel}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}
          </>
        }
      />
    </div>
  );
}

export default SimpleEditorToolbar;
