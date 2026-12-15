/**
 * Shared state between the combined design's tool tabs and its project editor (Simple's middle
 * column).
 *
 * A bet's tab lists cards — Find results, Checking Assistant results, senses, terms, versions.
 * Clicking a card does one of two things to the project editor:
 *
 * - **Focus** ({@link EditorFocus}): the editor keeps the project text but dims (disabled style) every
 *   verse outside the card's range, marks the card's words, and may show a block under the range's
 *   last verse (the Checking Assistant's question). Find and the Checking Assistant use this.
 * - **Takeover** ({@link EditorTakeover}): the editor shows other content in place of the project text
 *   — an earlier version — under a bar with a close button that brings the project text back. A
 *   takeover can instead be a drawer at the editor's end, beside the text (occurrences of a sense
 *   or a term): its owner's focus then shows in the text while the drawer stays open.
 *
 * Either way, once the editor is back to plain project text the card stays marked as the last one
 * selected (a muted background, {@link cardSelectionClassName}), so the user can see where they
 * were.
 */
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import { sonner } from 'platform-bible-react';
import type { Localized, MenuItemContainingCommand } from 'platform-bible-utils';
import { COMBINED_BOOK, COMBINED_CHAPTER, DRAFT_GENESIS_1 } from './combined-text.data';

/** The bets the combined design brings together. */
export type BetId =
  | 'find'
  | 'checkingAssistant'
  | 'exegetical'
  | 'biblicalTerms'
  | 'versionHistory'
  | 'comments'
  | 'printExport'
  | 'autoUpdate'
  | 'newProject'
  | 'verseOverview';

/** Where the project editor is: the title bar's book, chapter and verse. */
export type EditorLocation = { book: string; chapter: number; verse: number };

/** Inclusive verse range in the combined chapter. */
export type VerseRange = { start: number; end: number };

/**
 * A run of words to mark in one verse: `text` at character offset `start` in that verse, or its
 * first occurrence when `start` is omitted.
 */
export type TextMark = { verse: number; text: string; start?: number };

/** The project text stays, with everything outside {@link range} dimmed. */
export type EditorFocus = {
  owner: BetId;
  /** The card that asked for it; it shows as selected while the focus lasts. */
  cardId: string;
  range: VerseRange;
  marks?: readonly TextMark[];
  /** Shown as a block under the range's last verse (the Checking Assistant's question). */
  annotation?: ReactNode;
  /**
   * Set by {@link CombinedEditorState.hideFocusAnnotation}: the annotation is closed while the
   * focus, its marks and its bar stay. The next focus shown starts with its annotation again.
   */
  isAnnotationHidden?: boolean;
  /**
   * Controls for a bar at the top of the project editor while the focus shows, as a takeover has
   * (such as Previous and Next): they stay put however tall the annotation is. The bar ends with a
   * button back to the project text.
   */
  toolbar?: ReactNode;
  /**
   * `false` keeps the verses outside the range undimmed: only the marks show, as for the words a
   * new comment will be anchored to. Defaults to dimming them.
   */
  isOutsideDimmed?: boolean;
  /** Hovering a dimmed verse shows it undimmed while the pointer is over it. */
  isUndimmedOnHover?: boolean;
  /**
   * What a click in the project text does: `'anywhere'` ends the focus wherever the click lands
   * (Find); `'outsideRange'` ends it only for clicks on a dimmed verse, so the user can work inside
   * the range (the Checking Assistant).
   */
  endsOnClick: 'anywhere' | 'outsideRange';
};

/** Previous or Next in a takeover's bar: its label, and what it opens (none at the list's end). */
export type TakeoverStep = {
  label: string;
  onSelect: (() => void) | undefined;
  /** The tooltip while there is nothing to open. */
  disabledReason?: string;
};

/**
 * Other content replaces the project text until closed: covering it, or in a drawer beside it (see
 * {@link EditorTakeover.presentation}).
 */
export type EditorTakeover = {
  owner: BetId;
  cardId: string;
  /**
   * `'cover'` (the default) shows the content in the project text's place. `'drawer'` shows it in a
   * panel at the editor's end with the text still beside it, so the user can move between a list
   * and the text: a focus from the same bet then shows in the text without closing the drawer. A
   * column too narrow for both shows the drawer as a cover, and a focus over it with a bar back to
   * it.
   */
  presentation?: 'cover' | 'drawer';
  /** The bar's heading, e.g. "Occurrences of ‘create’ (sense 1)". */
  title: ReactNode;
  /** Optional controls at the bar's end, before its close button. */
  actions?: ReactNode;
  /** Previous and Next at the bar's end, after the title and actions, as in the other bars. */
  previous?: TakeoverStep;
  next?: TakeoverStep;
  /** The tab the takeover came from: the bar's title is then a button that brings it forward. */
  openTab?: BarTab;
  content: ReactNode;
};

/** A dock tab, by its id, and its name for the "Open …" tooltip. */
export type BarTab = { tabId: string; label: string };

/**
 * Something a bet draws in the project text whether or not a card is selected, such as a comment's
 * icon: an icon button before the anchored words, which may get a dashed underline.
 */
export type TextDecoration = {
  id: string;
  chapter: number;
  verse: number;
  /** The anchored words: at character offset `start` in the verse, or their first occurrence. */
  text: string;
  start?: number;
  icon: ReactNode;
  /** The button's accessible name and tooltip. */
  label: string;
  onClick: () => void;
  isUnderlined?: boolean;
};

/** Where an {@link EditorAction} was chosen: the verse, and the words selected in it if any. */
export type EditorActionTarget = { chapter: number; verse: number; selectedText?: string };

/** An action a bet offers in the project text's right-click menu and in the editor's ☰ menu. */
export type EditorAction = {
  id: string;
  label: string;
  /** The ☰ menu's own entry this action runs, if it has one, instead of adding an entry. */
  menuCommand?: string;
  onSelect: (target: EditorActionTarget) => void;
};

/** Holds the editor where it is, as an unsent reply does: moves are refused with `reason`. */
export type NavigationLock = { owner: BetId; reason: string };

export type CardSelection = 'active' | 'last' | undefined;

type CombinedEditorState = {
  verses: readonly string[];
  /** Replaces one verse's text, as an edit in the project would. */
  setVerseText: (verse: number, text: string) => void;
  focus: EditorFocus | undefined;
  takeover: EditorTakeover | undefined;
  showFocus: (focus: EditorFocus) => void;
  showTakeover: (takeover: EditorTakeover) => void;
  /** Back to plain project text: ends the focus and the takeover, keeping the card as the last one. */
  showProjectText: () => void;
  /**
   * Ends the focus only, as a click in the text or the focus bar's Close does: a drawer stays open.
   * With no drawer it is the same as {@link CombinedEditorState.showProjectText}.
   */
  endFocus: () => void;
  /**
   * Closes the focus's annotation only, as a card's own close button does: the marks, the dimming
   * and the bar stay, so its Previous and Next still work.
   */
  hideFocusAnnotation: () => void;
  /** The card each bet had selected when the editor last went back to project text. */
  lastCardIds: Partial<Record<BetId, string>>;
  /** Forgets a bet's last card, as when its results change and the card is gone. */
  forgetLastCard: (owner: BetId) => void;
  /**
   * The editor's book, chapter and verse. Only Genesis 1 has drafted text; the editor shows other
   * Genesis chapters as verse numbers only.
   */
  location: EditorLocation;
  /**
   * Moves the editor (and the title bar's reference control) to a verse, as a bet's "go to" does.
   * Showing a focus moves it too.
   */
  goTo: (location: EditorLocation) => void;
  /**
   * Moves to a verse of the current chapter that was clicked in the project text, without
   * scrolling, so the title bar follows the reader.
   */
  followVerse: (verse: number) => void;
  /** Bumps when the project text should scroll to {@link CombinedEditorState.location}. */
  scrollRequest: number;
  /**
   * Set while a bet holds the editor where it is. Every move (going to a verse, the title bar,
   * showing or ending a focus or a takeover) is then refused with a warning, except the owner's own
   * focus; the owner clears the lock before moving itself.
   */
  navigationLock: NavigationLock | undefined;
  setNavigationLock: (owner: BetId, reason: string | undefined) => void;
  /** Each bet's actions in the project text's right-click menu and the editor's ☰ menu. */
  editorActions: Partial<Record<BetId, readonly EditorAction[]>>;
  setEditorActions: (owner: BetId, actions: readonly EditorAction[]) => void;
  /** Each bet's decorations in the project text. */
  textDecorations: Partial<Record<BetId, readonly TextDecoration[]>>;
  /** Replaces a bet's decorations in the project text. */
  setTextDecorations: (owner: BetId, decorations: readonly TextDecoration[]) => void;
  /**
   * Set while a bet spotlights the editor's current verse: with no focus or takeover, the other
   * verses are dimmed, as around a focus.
   */
  isVerseSpotlit: boolean;
  /** Turns a bet's spotlight on the current verse on or off. */
  setVerseSpotlight: (owner: BetId, isOn: boolean) => void;
  /** Brings a dock tab to the front, by its id, as opening a tool from another one does. */
  activateTab: (tabId: string) => void;
  /**
   * Listens for a title bar main menu command (see `CombinedBet.mainMenuItems`). Returns the
   * unsubscriber; use it from an effect.
   */
  onMainMenuCommand: (command: string, handler: () => void) => () => void;
  /**
   * Replaces a bet's main menu entries while the window runs, as a check mark or an entry that only
   * shows in some states needs. Pass `undefined` to go back to the bet's `mainMenuItems`.
   */
  setMainMenuItems: (
    owner: BetId,
    items: readonly Localized<MenuItemContainingCommand>[] | undefined,
  ) => void;
  /** The entries bets set with {@link CombinedEditorState.setMainMenuItems}. */
  mainMenuItemsByBet: Partial<Record<BetId, readonly Localized<MenuItemContainingCommand>[]>>;
};

/** What the window passes in to connect the provider to the title bar and the dock. */
export type CombinedEditorConnections = {
  /** The reference the title bar should move to; each new object moves it once. */
  titleBarRequest: EditorLocation | undefined;
  /** Call with the title bar's reference whenever it changes. */
  setLocationFromTitleBar: (location: EditorLocation) => void;
  /** Call with the dock once it mounts. */
  setDock: (dock: DockHandle | undefined) => void;
  /** Call with each main menu command the window does not handle itself. */
  dispatchMainMenuCommand: (command: string) => void;
  /** Whether the title bar's reference control is disabled by a navigation lock. */
  isNavigationLocked: boolean;
  /** Why navigation is locked, while it is. */
  navigationLockReason: string | undefined;
};

/** The part of rc-dock's `DockLayout` the provider needs. */
export type DockHandle = {
  find: (id: string) => unknown;
  dockMove: (source: never, target: null, direction: 'front') => void;
};

const CombinedEditorContext = createContext<CombinedEditorState | undefined>(undefined);

const CombinedConnectionsContext = createContext<CombinedEditorConnections | undefined>(undefined);

/** The toast that warns of a refused move; a bet refusing a move itself reuses it. */
export const NAVIGATION_LOCK_TOAST_ID = 'combined-navigation-lock';

const START_LOCATION: EditorLocation = { book: 'GEN', chapter: 1, verse: 1 };

export function CombinedEditorProvider({ children }: { children: ReactNode }) {
  const [verses, setVerses] = useState<readonly string[]>(DRAFT_GENESIS_1);
  const [location, setLocation] = useState<EditorLocation>(START_LOCATION);
  const [titleBarRequest, setTitleBarRequest] = useState<EditorLocation | undefined>(undefined);
  const [scrollRequest, setScrollRequest] = useState(0);
  const locationRef = useRef(location);
  locationRef.current = location;
  // A ref as well as state: a bet that clears its lock and then moves, in one handler, must not be
  // refused by the lock it just cleared.
  const lockRef = useRef<NavigationLock | undefined>(undefined);
  const [navigationLock, setNavigationLockState] = useState<NavigationLock | undefined>(undefined);
  const setNavigationLock = useCallback((owner: BetId, reason: string | undefined) => {
    const { current } = lockRef;
    if (!reason && current && current.owner !== owner) return;
    const next = reason ? { owner, reason } : undefined;
    lockRef.current = next;
    setNavigationLockState(next);
  }, []);
  /** Whether a move by `owner` is refused; warns when it is. */
  const isRefused = useCallback((owner?: BetId) => {
    const lock = lockRef.current;
    if (!lock || lock.owner === owner) return false;
    sonner.warning(lock.reason, { id: NAVIGATION_LOCK_TOAST_ID });
    return true;
  }, []);
  const goTo = useCallback(
    (next: EditorLocation) => {
      if (isRefused()) return;
      setLocation(next);
      setTitleBarRequest({ ...next });
      setScrollRequest((count) => count + 1);
    },
    [isRefused],
  );
  const followVerse = useCallback(
    (verse: number) => {
      const { current } = locationRef;
      if (current.verse === verse) return;
      if (isRefused()) return;
      const next = { ...current, verse };
      setLocation(next);
      setTitleBarRequest(next);
    },
    [isRefused],
  );
  const setLocationFromTitleBar = useCallback(
    (next: EditorLocation) => {
      const { current } = locationRef;
      if (
        current.book === next.book &&
        current.chapter === next.chapter &&
        current.verse === next.verse
      )
        return;
      // The title bar's history buttons still work while the control is disabled: send it back.
      if (isRefused()) {
        setTitleBarRequest({ ...current });
        return;
      }
      setLocation(next);
      setScrollRequest((count) => count + 1);
    },
    [isRefused],
  );
  const [editorActions, setAllEditorActions] = useState<
    Partial<Record<BetId, readonly EditorAction[]>>
  >({});
  const setEditorActions = useCallback(
    (owner: BetId, actions: readonly EditorAction[]) =>
      setAllEditorActions((all) => ({ ...all, [owner]: actions })),
    [],
  );
  const dockRef = useRef<DockHandle | undefined>(undefined);
  const setDock = useCallback((dock: DockHandle | undefined) => {
    dockRef.current = dock;
  }, []);
  const activateTab = useCallback((tabId: string) => {
    const dock = dockRef.current;
    const tab = dock?.find(tabId);
    // rc-dock's `front` takes no target, and its API spells that `null`. Its tab type is not
    // exported in a form this file can name, so the found tab passes through as is.
    // eslint-disable-next-line no-null/no-null, no-type-assertion/no-type-assertion
    if (dock && tab) dock.dockMove(tab as never, null, 'front');
  }, []);
  const menuHandlersRef = useRef(new Map<string, Set<() => void>>());
  const onMainMenuCommand = useCallback((command: string, handler: () => void) => {
    const handlers = menuHandlersRef.current.get(command) ?? new Set();
    handlers.add(handler);
    menuHandlersRef.current.set(command, handlers);
    return () => {
      handlers.delete(handler);
    };
  }, []);
  const [mainMenuItemsByBet, setMainMenuItemsByBet] = useState<
    Partial<Record<BetId, readonly Localized<MenuItemContainingCommand>[]>>
  >({});
  const setMainMenuItems = useCallback(
    (owner: BetId, items: readonly Localized<MenuItemContainingCommand>[] | undefined) =>
      setMainMenuItemsByBet((all) => ({ ...all, [owner]: items })),
    [],
  );
  const dispatchMainMenuCommand = useCallback((command: string) => {
    menuHandlersRef.current.get(command)?.forEach((handler) => handler());
  }, []);
  const [focus, setFocus] = useState<EditorFocus | undefined>(undefined);
  const [takeover, setTakeover] = useState<EditorTakeover | undefined>(undefined);
  const [lastCardIds, setLastCardIds] = useState<Partial<Record<BetId, string>>>({});
  const [textDecorations, setAllTextDecorations] = useState<
    Partial<Record<BetId, readonly TextDecoration[]>>
  >({});
  const setTextDecorations = useCallback(
    (owner: BetId, decorations: readonly TextDecoration[]) =>
      setAllTextDecorations((all) => ({ ...all, [owner]: decorations })),
    [],
  );
  const [spotlightOwners, setSpotlightOwners] = useState<readonly BetId[]>([]);
  const setVerseSpotlight = useCallback(
    (owner: BetId, isOn: boolean) =>
      setSpotlightOwners((owners) => {
        if (owners.includes(owner) === isOn) return owners;
        return isOn ? [...owners, owner] : owners.filter((other) => other !== owner);
      }),
    [],
  );
  const isVerseSpotlit = spotlightOwners.length > 0;

  const remember = useCallback((selection: { owner: BetId; cardId: string } | undefined) => {
    if (!selection) return;
    setLastCardIds((ids) => ({ ...ids, [selection.owner]: selection.cardId }));
  }, []);

  const showFocus = useCallback(
    (next: EditorFocus) => {
      if (isRefused(next.owner)) return;
      // A card from another bet replaces this one: the replaced card stays marked as last.
      if (focus && focus.owner !== next.owner) remember(focus);
      // The bet's own drawer stays open beside its focus; anything else gives way to it.
      const isKeptDrawer = takeover?.presentation === 'drawer' && takeover.owner === next.owner;
      if (takeover && !isKeptDrawer) {
        remember(takeover);
        setTakeover(undefined);
      }
      setFocus({ ...next, isAnnotationHidden: false });
      setLocation({ book: COMBINED_BOOK, chapter: COMBINED_CHAPTER, verse: next.range.start });
      setTitleBarRequest({
        book: COMBINED_BOOK,
        chapter: COMBINED_CHAPTER,
        verse: next.range.start,
      });
    },
    [focus, takeover, remember, isRefused],
  );
  const showTakeover = useCallback(
    (next: EditorTakeover) => {
      if (isRefused(next.owner)) return;
      if (takeover && takeover.owner !== next.owner) remember(takeover);
      if (focus) remember(focus);
      setFocus(undefined);
      setTakeover(next);
    },
    [focus, takeover, remember, isRefused],
  );
  const showProjectText = useCallback(() => {
    if (isRefused()) return;
    remember(focus);
    remember(takeover);
    setFocus(undefined);
    setTakeover(undefined);
  }, [focus, takeover, remember, isRefused]);
  const endFocus = useCallback(() => {
    if (!focus) return;
    if (isRefused()) return;
    remember(focus);
    setFocus(undefined);
  }, [focus, remember, isRefused]);
  const hideFocusAnnotation = useCallback(
    () => setFocus((current) => current && { ...current, isAnnotationHidden: true }),
    [],
  );
  const forgetLastCard = useCallback(
    (owner: BetId) =>
      setLastCardIds((ids) => {
        if (!(owner in ids)) return ids;
        return { ...ids, [owner]: undefined };
      }),
    [],
  );
  const setVerseText = useCallback(
    (verse: number, text: string) =>
      setVerses((current) => current.map((old, index) => (index === verse - 1 ? text : old))),
    [],
  );

  const value = useMemo<CombinedEditorState>(
    () => ({
      verses,
      setVerseText,
      focus,
      takeover,
      showFocus,
      showTakeover,
      showProjectText,
      endFocus,
      hideFocusAnnotation,
      lastCardIds,
      forgetLastCard,
      location,
      goTo,
      followVerse,
      scrollRequest,
      navigationLock,
      setNavigationLock,
      editorActions,
      setEditorActions,
      textDecorations,
      setTextDecorations,
      isVerseSpotlit,
      setVerseSpotlight,
      activateTab,
      onMainMenuCommand,
      setMainMenuItems,
      mainMenuItemsByBet,
    }),
    [
      verses,
      setVerseText,
      focus,
      takeover,
      showFocus,
      showTakeover,
      showProjectText,
      endFocus,
      hideFocusAnnotation,
      lastCardIds,
      forgetLastCard,
      location,
      goTo,
      followVerse,
      scrollRequest,
      navigationLock,
      setNavigationLock,
      editorActions,
      setEditorActions,
      textDecorations,
      setTextDecorations,
      isVerseSpotlit,
      setVerseSpotlight,
      activateTab,
      onMainMenuCommand,
      setMainMenuItems,
      mainMenuItemsByBet,
    ],
  );
  const connections = useMemo<CombinedEditorConnections>(
    () => ({
      titleBarRequest,
      setLocationFromTitleBar,
      setDock,
      dispatchMainMenuCommand,
      isNavigationLocked: !!navigationLock,
      navigationLockReason: navigationLock?.reason,
    }),
    [titleBarRequest, setLocationFromTitleBar, setDock, dispatchMainMenuCommand, navigationLock],
  );
  return (
    <CombinedConnectionsContext.Provider value={connections}>
      <CombinedEditorContext.Provider value={value}>{children}</CombinedEditorContext.Provider>
    </CombinedConnectionsContext.Provider>
  );
}

/** For the window only: how the provider reaches the title bar, the dock and the main menu. */
export function useCombinedEditorConnections(): CombinedEditorConnections {
  const connections = useContext(CombinedConnectionsContext);
  if (!connections)
    throw new Error('useCombinedEditorConnections needs a CombinedEditorProvider above it');
  return connections;
}

export function useCombinedEditor(): CombinedEditorState {
  const state = useContext(CombinedEditorContext);
  if (!state) throw new Error('useCombinedEditor needs a CombinedEditorProvider above it');
  return state;
}

/**
 * Whether a card is the one the editor is showing (`'active'`), the one it showed last for this bet
 * (`'last'`), or neither.
 */
export function useCardSelection(owner: BetId, cardId: string): CardSelection {
  const { focus, takeover, lastCardIds } = useCombinedEditor();
  const current = focus ?? takeover;
  if (current?.owner === owner) return current.cardId === cardId ? 'active' : undefined;
  return lastCardIds[owner] === cardId ? 'last' : undefined;
}

/**
 * Card background for its selection state. Active: the accent background with a ring, as a selected
 * list item. Last: a muted background only, so the card is findable again without looking
 * selected.
 */
export function cardSelectionClassName(selection: CardSelection): string {
  if (selection === 'active')
    return 'tw:bg-accent tw:text-accent-foreground tw:ring-1 tw:ring-ring';
  if (selection === 'last') return 'tw:bg-muted';
  return '';
}
