/**
 * Shared state between the combined design's tool tabs and its project editor (Simple's middle
 * column).
 *
 * A bet's tab lists cards — Find results, Checking Assistant results, senses, terms, versions.
 * Clicking a card does one of three things to the project editor:
 *
 * - **Focus** ({@link EditorFocus}): the editor keeps the project text but dims (disabled style) every
 *   verse outside the card's range, marks the card's words, and may show a block under the range's
 *   last verse (the Checking Assistant's question). Find and the Checking Assistant use this.
 * - **Highlight** ({@link EditorHighlight}): the editor keeps the project text, readable and editable,
 *   with every verse of the chapter that has a match undimmed and its words marked, and the other
 *   verses dimmed, under a bar like a takeover's. Once a match is selected, only its verse is in
 *   full colour; the other matches' verses turn grey and keep their marks. The editor's current
 *   verse always shows in full. A term's or a sense's occurrences use this.
 * - **Takeover** ({@link EditorTakeover}): the editor shows other content in place of the project text
 *   — an earlier version — under a bar with a close button that brings the project text back.
 *
 * Each way, once the editor is back to plain project text the card stays marked as the last one
 * selected (a muted background, {@link cardSelectionClassName}), so the user can see where they
 * were.
 */
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { sonner } from 'platform-bible-react';
import type { Localized, MenuItemContainingCommand } from 'platform-bible-utils';
import { COMBINED_BOOK, COMBINED_CHAPTER, DRAFT_GENESIS_1 } from './combined-text.data';
import { markProjectChanged } from './combined-project-changes';
import { CARD_SELECTION_CLASS_NAME } from './combined-selection';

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
  | 'verseOverview'
  | 'projectSettings'
  | 'sync';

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
  /** The chapter the range is in, when it is not Genesis 1 (Exodus 1 and John 1 are drafted). */
  place?: { book: string; chapter: number };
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

/**
 * Previous or Next in a takeover's or highlight's bar: its label, and what it opens (none at the
 * list's end).
 */
export type TakeoverStep = {
  label: string;
  onSelect: (() => void) | undefined;
  /** The tooltip while there is nothing to open. */
  disabledReason?: string;
};

/**
 * The bar at the top of the project editor while a takeover or a highlight shows: Close, the title,
 * the actions, then Previous and Next.
 */
export type EditorBar = {
  /** The bar's heading, e.g. "Occurrences of ‘create’ (sense 1)". */
  title: ReactNode;
  /** Optional controls after the title, before Previous and Next. */
  actions?: ReactNode;
  /**
   * When the bar's title on one line and its controls do not fit on one row, the actions go to a
   * second row, under Previous and Next at its end. Only a bar that steps through its matches has
   * it.
   */
  areActionsWrapped?: boolean;
  /** The bar's main action, such as Replace: a primary button in the bar's centre. */
  center?: ReactNode;
  /** Where the selection is, such as "2 of 30", right before Previous and Next. */
  position?: ReactNode;
  /** Previous and Next at the bar's end, after the title and actions, as in the other bars. */
  previous?: TakeoverStep;
  next?: TakeoverStep;
  /** The tab the bar's content came from: its title is then a button that brings it forward. */
  openTab?: BarTab;
  /**
   * `'history'`: the bar of a version shown over the text, tinted with the primary colour: Close
   * and the actions on the first row, the title (the rest of the bar) under them. Previous and Next
   * are left to the title.
   */
  variant?: 'history';
  /**
   * With `variant` `'history'`: what goes between Close and the actions on the first row. It is
   * given the row's leftover space (it does not push the actions onto a new line).
   */
  middle?: ReactNode;
};

/** Other content replaces the project text until closed. */
export type EditorTakeover = EditorBar & {
  owner: BetId;
  cardId: string;
  content: ReactNode;
};

/**
 * A verse with a match in a highlight: the verse stays undimmed, and `text` (at character offset
 * `start` in the verse, or its first occurrence) is marked. Without `text` only the verse shows.
 */
export type HighlightMatch = {
  verse: number;
  text?: string;
  start?: number;
  /**
   * While this is the selected match, the project text previews replacing it: its words struck
   * through and this inserted after them, in the window's diff style (Find's Replace in Simple). An
   * empty string strikes the words through with nothing inserted.
   */
  replacement?: string;
  /**
   * The chapter the match is in, for a highlight across books (All books in a list of occurrences);
   * without them the match is in the highlight's chapter.
   */
  book?: string;
  chapter?: number;
};

/**
 * Many matches in the current chapter at once, as a list of results shows them: every verse with a
 * match stays undimmed with its words marked, the other verses are dimmed (undimmed under the
 * pointer), and the text stays readable and editable. There is no annotation; the bar
 * ({@link EditorBar}) carries the title, the actions and Previous and Next.
 *
 * Show one with {@link CombinedEditorState.showHighlight}; it ends with Close
 * ({@link CombinedEditorState.showProjectText}), or when a focus or a takeover replaces it. A click
 * in the text does not end it. Selecting one match
 * ({@link CombinedEditorState.selectHighlightMatch}), as clicking it in the bet's list does, scrolls
 * the text to it and outlines it while the others stay marked.
 */
export type EditorHighlight = EditorBar & {
  owner: BetId;
  /** The card that asked for it, e.g. a term; it shows as selected while the highlight lasts. */
  cardId: string;
  /** The matches, in the chapter shown in the editor (the draft of Genesis 1). */
  matches: readonly HighlightMatch[];
  /**
   * The drafted chapter the matches are in, when it is not Genesis 1 (Exodus 1, John 1). The
   * project text shows the highlight only while it shows that chapter.
   */
  book?: string;
  chapter?: number;
  /** The emphasised match, by its index in {@link EditorHighlight.matches}. */
  selectedMatch?: number;
  /**
   * Whether the verses without a match stay undimmed until a match is selected, so the text reads
   * normally while the bet's list is only open.
   */
  isUndimmedUntilSelected?: boolean;
  /**
   * Set by a click on another verse ({@link CombinedEditorState.navigateToVerse}): no verse dims or
   * greys while the matches stay marked, until a match is selected again.
   */
  isUndimmed?: boolean;
  /**
   * Whether showing it leaves the editor where it is, rather than moving it to the selected (or
   * first) match: for a highlight that replaces another as the user moves through the text.
   */
  keepsEditorPlace?: boolean;
  /**
   * Whether the bar's Previous and Next step through the matches, wrapping around, with the
   * selected match's position ("3 of 30") before them. Takes the place of `previous` and `next`.
   */
  stepsThroughMatches?: boolean;
  /** Whether a click on a match's marked words in the project text selects that match. */
  areMatchesClickable?: boolean;
};

/**
 * A highlight as the project text shows it in a chapter: its matches in that chapter, with the
 * selected one among them; undefined when it has none there. A highlight whose matches name no
 * chapter shows whole in its own chapter.
 */
export function highlightInChapter(
  highlight: EditorHighlight | undefined,
  book: string,
  chapter: number,
): EditorHighlight | undefined {
  if (!highlight) return undefined;
  const isHere = (match?: HighlightMatch) =>
    (match?.book ?? highlight.book ?? COMBINED_BOOK) === book &&
    (match?.chapter ?? highlight.chapter ?? COMBINED_CHAPTER) === chapter;
  if (!highlight.matches.some((match) => match.book !== undefined))
    return isHere() ? highlight : undefined;
  const indexes = highlight.matches.flatMap((match, index) => (isHere(match) ? [index] : []));
  if (indexes.length === 0) return undefined;
  const selected =
    highlight.selectedMatch === undefined ? -1 : indexes.indexOf(highlight.selectedMatch);
  return {
    ...highlight,
    book,
    chapter,
    matches: indexes.map((index) => highlight.matches[index]),
    selectedMatch: selected >= 0 ? selected : undefined,
  };
}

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
  highlight: EditorHighlight | undefined;
  showFocus: (focus: EditorFocus) => void;
  showTakeover: (takeover: EditorTakeover) => void;
  /**
   * Shows a highlight in place of any focus, takeover or other highlight, and moves the editor to
   * its selected match (or its first), as {@link CombinedEditorState.goTo} does. Showing the
   * highlight's own card again updates it, as when its matches change, without moving the editor
   * unless the selected match changes.
   */
  showHighlight: (highlight: EditorHighlight) => void;
  /**
   * Emphasises one match of the highlight showing, by its index (`undefined` for none), and moves
   * the editor to it. Only the highlight's owner may call it while the editor is locked.
   */
  selectHighlightMatch: (index: number | undefined) => void;
  /**
   * The element beside the project text that a highlight's owner renders its list of matches into
   * (with `HighlightPanel`); `undefined` until the editor has mounted it.
   */
  highlightPanelSlot: HTMLElement | undefined;
  /** Registers {@link CombinedEditorState.highlightPanelSlot}; the editor calls it. */
  setHighlightPanelSlot: (element: HTMLElement | null) => void;
  /**
   * Whether the highlight's list of matches is closed while the highlight stays: its ✕ closes it,
   * its bar's title opens it again, and a new highlight opens with it.
   */
  isHighlightPanelClosed: boolean;
  setHighlightPanelClosed: (isClosed: boolean) => void;
  /**
   * Back to plain project text: ends the focus, the takeover or the highlight, keeping the card as
   * the last one.
   */
  showProjectText: () => void;
  /** Ends the focus only, as a click in the text or the focus bar's Close does. */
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
  /**
   * Goes to another verse clicked in the project text. What the editor shows over the text stays,
   * with its bar and its marks, but stops dimming the other verses: a highlight that steps through
   * its matches (a term's or a sense's occurrences) also unsets its selected match, and a focus
   * closes its card as the card's ✕ does. A takeover closes as its bar's Close does. The verse
   * already current does nothing.
   */
  navigateToVerse: (verse: number) => void;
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
   * Set while a bet spotlights the editor's current verse: with no focus, highlight or takeover,
   * the other verses are dimmed, as around a focus.
   */
  isVerseSpotlit: boolean;
  /** Turns a bet's spotlight on the current verse on or off. */
  setVerseSpotlight: (owner: BetId, isOn: boolean) => void;
  /** Brings a dock tab to the front, by its id, as opening a tool from another one does. */
  activateTab: (tabId: string) => void;
  /**
   * Puts a dock tab, by its id, where `placement` says and brings it to the front: docks it in a
   * panel or floats it, moving it if it is elsewhere. A tab the user closed is added back from
   * `tab`, the rc-dock tab to add (see `toRcDockTab` in `current-app-shell`).
   */
  placeTab: (tabId: string, tab: unknown, placement: TabPlacement) => void;
  /** Closes a dock tab, by its id, as its own close button would. */
  closeTab: (tabId: string) => void;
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
  dockMove: (
    source: never,
    target: string | null,
    direction: 'front' | 'float' | 'middle' | 'remove',
    floatPosition?: { left: number; top: number; width: number; height: number },
  ) => void;
};

/** Where {@link CombinedEditorState.placeTab} puts a tab: in a dock panel, or floating. */
export type TabPlacement =
  | { kind: 'docked'; panelId: string }
  | { kind: 'floating'; width: number; height: number };

/** The rc-dock panel a found tab is in, and whether that panel floats. */
function panelOf(tab: unknown): { id: unknown; isFloating: boolean } | undefined {
  if (typeof tab !== 'object' || !tab || !('parent' in tab)) return undefined;
  const panel = tab.parent;
  if (typeof panel !== 'object' || !panel || !('id' in panel)) return undefined;
  const box = 'parent' in panel ? panel.parent : undefined;
  const isFloating = typeof box === 'object' && !!box && 'mode' in box && box.mode === 'float';
  return { id: panel.id, isFloating };
}

const CombinedEditorContext = createContext<CombinedEditorState | undefined>(undefined);

const CombinedConnectionsContext = createContext<CombinedEditorConnections | undefined>(undefined);

/** The toast that warns of a refused move; a bet refusing a move itself reuses it. */
export const NAVIGATION_LOCK_TOAST_ID = 'combined-navigation-lock';

const START_LOCATION: EditorLocation = { book: 'GEN', chapter: 1, verse: 1 };

/** The tool tabs of the window, by their dock id, and the bet whose bars and cards each shows. */
const TOOL_TAB_OWNERS: Readonly<Record<string, BetId>> = {
  'combined-biblical-terms-tab': 'biblicalTerms',
  'combined-exegetical-dictionary-tab': 'exegetical',
  'combined-find-tab': 'find',
  'combined-comments-tab': 'comments',
  'combined-checking-assistant-tab': 'checkingAssistant',
  'combined-version-history-tab': 'versionHistory',
  'combined-verse-overview-tab': 'verseOverview',
};

/** What the editor showed for a bet when the user switched to another tool tab, to show again. */
type ParkedView = {
  focus: EditorFocus | undefined;
  takeover: EditorTakeover | undefined;
  highlight: EditorHighlight | undefined;
  isHighlightPanelClosed: boolean;
  location: EditorLocation;
};

/**
 * The tool tab a dock tab switch brings forward: among dock tab panes whose `aria-hidden` changed,
 * a pane shown in the same panel as one hidden, where either is a tool tab. The tab brought forward
 * need not be a tool tab itself.
 */
function switchedToolTab(records: readonly MutationRecord[]): { id: string } | undefined {
  const panes = records
    .map((record) => record.target)
    .filter(
      (target): target is HTMLElement =>
        target instanceof HTMLElement && target.classList.contains('dock-tabpane'),
    );
  const hidden = panes.filter((pane) => pane.getAttribute('aria-hidden') === 'true');
  const shown = panes.find(
    (pane) =>
      pane.getAttribute('aria-hidden') !== 'true' &&
      hidden.some(
        (other) =>
          other.parentElement === pane.parentElement &&
          (other.id in TOOL_TAB_OWNERS || pane.id in TOOL_TAB_OWNERS),
      ),
  );
  return shown ? { id: shown.id } : undefined;
}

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
  const placeTab = useCallback((tabId: string, tab: unknown, placement: TabPlacement) => {
    const dock = dockRef.current;
    if (!dock) return;
    const found = dock.find(tabId);
    const panel = panelOf(found);
    const isInPlace =
      placement.kind === 'floating' ? !!panel?.isFloating : panel?.id === placement.panelId;
    // rc-dock's tab type is not exported in a form this file can name, so the tab passes through
    // as is; `front` and `float` take no target, which rc-dock's API spells `null`.
    /* eslint-disable no-null/no-null, no-type-assertion/no-type-assertion */
    if (found && isInPlace) dock.dockMove(found as never, null, 'front');
    else if (placement.kind === 'docked')
      dock.dockMove((found ?? tab) as never, placement.panelId, 'middle');
    else
      dock.dockMove((found ?? tab) as never, null, 'float', {
        left: Math.max(16, window.innerWidth - placement.width - 48),
        top: 96,
        width: placement.width,
        height: placement.height,
      });
    /* eslint-enable no-null/no-null, no-type-assertion/no-type-assertion */
  }, []);
  const closeTab = useCallback((tabId: string) => {
    const dock = dockRef.current;
    const found = dock?.find(tabId);
    // rc-dock's tab type is not exported in a form this file can name, so the found tab passes
    // through as is; `remove` takes no target, which rc-dock's API spells `null`.
    // eslint-disable-next-line no-null/no-null, no-type-assertion/no-type-assertion
    if (dock && found) dock.dockMove(found as never, null, 'remove');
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
  const [highlight, setHighlight] = useState<EditorHighlight | undefined>(undefined);
  const [isHighlightPanelClosed, setHighlightPanelClosed] = useState(false);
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

  /** Moves the editor and the title bar to a verse of the draft, and scrolls the text there. */
  const moveToDraftVerse = useCallback(
    (verse: number, book: string = COMBINED_BOOK, chapter: number = COMBINED_CHAPTER) => {
      const next = { book, chapter, verse };
      setLocation(next);
      setTitleBarRequest({ ...next });
      setScrollRequest((count) => count + 1);
    },
    [],
  );
  const showFocus = useCallback(
    (next: EditorFocus) => {
      if (isRefused(next.owner)) return;
      // A card from another bet replaces this one: the replaced card stays marked as last.
      if (focus && focus.owner !== next.owner) remember(focus);
      if (takeover) remember(takeover);
      if (highlight) remember(highlight);
      setTakeover(undefined);
      setHighlight(undefined);
      setFocus({ ...next, isAnnotationHidden: false });
      const at = {
        book: next.place?.book ?? COMBINED_BOOK,
        chapter: next.place?.chapter ?? COMBINED_CHAPTER,
        verse: next.range.start,
      };
      setLocation(at);
      setTitleBarRequest(at);
    },
    [focus, takeover, highlight, remember, isRefused],
  );
  const showTakeover = useCallback(
    (next: EditorTakeover) => {
      if (isRefused(next.owner)) return;
      if (takeover && takeover.owner !== next.owner) remember(takeover);
      if (focus) remember(focus);
      if (highlight) remember(highlight);
      setFocus(undefined);
      setHighlight(undefined);
      setTakeover(next);
    },
    [focus, takeover, highlight, remember, isRefused],
  );
  const showHighlight = useCallback(
    (next: EditorHighlight) => {
      if (isRefused(next.owner)) return;
      if (highlight && highlight.owner !== next.owner) remember(highlight);
      if (focus) remember(focus);
      if (takeover) remember(takeover);
      setFocus(undefined);
      setTakeover(undefined);
      setHighlight(next);
      if (highlight?.owner !== next.owner || highlight.cardId !== next.cardId)
        setHighlightPanelClosed(false);
      // The same card again is an update, as when its matches change: the editor stays put unless
      // the selected match changes.
      const isUpdate = highlight?.owner === next.owner && highlight.cardId === next.cardId;
      if (isUpdate && next.selectedMatch === highlight.selectedMatch) return;
      if (next.keepsEditorPlace) return;
      const target = next.matches[next.selectedMatch ?? 0];
      if (target)
        moveToDraftVerse(target.verse, target.book ?? next.book, target.chapter ?? next.chapter);
    },
    [focus, takeover, highlight, remember, isRefused, moveToDraftVerse],
  );
  const selectHighlightMatch = useCallback(
    (index: number | undefined) => {
      if (!highlight || isRefused(highlight.owner)) return;
      setHighlight({ ...highlight, selectedMatch: index, isUndimmed: false });
      const target = index === undefined ? undefined : highlight.matches[index];
      if (target)
        moveToDraftVerse(
          target.verse,
          target.book ?? highlight.book,
          target.chapter ?? highlight.chapter,
        );
    },
    [highlight, isRefused, moveToDraftVerse],
  );
  const showProjectText = useCallback(() => {
    if (isRefused()) return;
    remember(focus);
    remember(takeover);
    remember(highlight);
    setFocus(undefined);
    setTakeover(undefined);
    setHighlight(undefined);
  }, [focus, takeover, highlight, remember, isRefused]);
  const navigateToVerse = useCallback(
    (verse: number) => {
      if (locationRef.current.verse === verse) return;
      if (isRefused()) return;
      if (highlight)
        setHighlight({
          ...highlight,
          isUndimmed: true,
          selectedMatch: highlight.stepsThroughMatches ? undefined : highlight.selectedMatch,
        });
      if (focus) setFocus({ ...focus, isAnnotationHidden: true, isOutsideDimmed: false });
      remember(takeover);
      setTakeover(undefined);
      followVerse(verse);
    },
    [focus, takeover, highlight, remember, isRefused, followVerse],
  );
  // Switching tool tabs puts away what the editor shows for the tab left, and shows again what it
  // showed for the tab brought forward. The dock's tab panes are watched from here, so this does not
  // rely on a hidden tab's own effects.
  const viewRef = useRef({ focus, takeover, highlight, isHighlightPanelClosed });
  viewRef.current = { focus, takeover, highlight, isHighlightPanelClosed };
  const parkedRef = useRef(new Map<BetId, ParkedView>());
  const switchToolTab = useCallback(
    (owner: BetId | undefined) => {
      if (lockRef.current) return;
      const view = viewRef.current;
      const shown = view.focus ?? view.takeover ?? view.highlight;
      if (shown?.owner === owner) {
        if (owner) parkedRef.current.delete(owner);
        return;
      }
      if (shown) {
        parkedRef.current.set(shown.owner, { ...view, location: locationRef.current });
        remember(shown);
        setFocus(undefined);
        setTakeover(undefined);
        setHighlight(undefined);
      }
      const parked = owner ? parkedRef.current.get(owner) : undefined;
      if (!owner || !parked) return;
      parkedRef.current.delete(owner);
      // A view put away on another verse comes back as a click on the current verse leaves it: its
      // marks and bar stay, but the dimming, a selected occurrence and a card's annotation do not.
      const here = locationRef.current;
      const isMoved =
        here.book !== parked.location.book ||
        here.chapter !== parked.location.chapter ||
        here.verse !== parked.location.verse;
      const { highlight: parkedHighlight, focus: parkedFocus } = parked;
      setHighlight(
        parkedHighlight && isMoved
          ? {
              ...parkedHighlight,
              isUndimmed: true,
              selectedMatch: parkedHighlight.stepsThroughMatches
                ? undefined
                : parkedHighlight.selectedMatch,
            }
          : parkedHighlight,
      );
      setFocus(
        parkedFocus && isMoved
          ? { ...parkedFocus, isAnnotationHidden: true, isOutsideDimmed: false }
          : parkedFocus,
      );
      setTakeover(parked.takeover);
      setHighlightPanelClosed(parked.isHighlightPanelClosed);
    },
    [remember],
  );
  useEffect(() => {
    const observer = new MutationObserver((records) => {
      const tab = switchedToolTab(records);
      if (tab) switchToolTab(tab.id in TOOL_TAB_OWNERS ? TOOL_TAB_OWNERS[tab.id] : undefined);
    });
    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['aria-hidden'],
      subtree: true,
    });
    return () => observer.disconnect();
  }, [switchToolTab]);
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
  const setVerseText = useCallback((verse: number, text: string) => {
    setVerses((current) => current.map((old, index) => (index === verse - 1 ? text : old)));
    markProjectChanged();
  }, []);

  const [highlightPanelSlot, setSlot] = useState<HTMLElement | undefined>(undefined);
  // A ref callback, which React calls with null when the element unmounts.
  // eslint-disable-next-line no-null/no-null
  const setHighlightPanelSlot = useCallback((element: HTMLElement | null) => {
    setSlot(element ?? undefined);
  }, []);

  const value = useMemo<CombinedEditorState>(
    () => ({
      verses,
      setVerseText,
      focus,
      takeover,
      highlight,
      showFocus,
      showTakeover,
      showHighlight,
      selectHighlightMatch,
      highlightPanelSlot,
      setHighlightPanelSlot,
      isHighlightPanelClosed,
      setHighlightPanelClosed,
      showProjectText,
      endFocus,
      hideFocusAnnotation,
      lastCardIds,
      forgetLastCard,
      location,
      goTo,
      followVerse,
      navigateToVerse,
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
      placeTab,
      closeTab,
      onMainMenuCommand,
      setMainMenuItems,
      mainMenuItemsByBet,
    }),
    [
      verses,
      setVerseText,
      focus,
      takeover,
      highlight,
      showFocus,
      showTakeover,
      showHighlight,
      selectHighlightMatch,
      highlightPanelSlot,
      setHighlightPanelSlot,
      isHighlightPanelClosed,
      setHighlightPanelClosed,
      showProjectText,
      endFocus,
      hideFocusAnnotation,
      lastCardIds,
      forgetLastCard,
      location,
      goTo,
      followVerse,
      navigateToVerse,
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
      placeTab,
      closeTab,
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
  const { focus, takeover, highlight, lastCardIds } = useCombinedEditor();
  const current = focus ?? takeover ?? highlight;
  if (current?.owner === owner) return current.cardId === cardId ? 'active' : undefined;
  return lastCardIds[owner] === cardId ? 'last' : undefined;
}

/**
 * Background for a card's or row's selection state. Active: a primary tint; a `'row'` (an item of a
 * straight list with no space between its items) also gets a primary bar on its start edge, as
 * Version history marks its selected version; it keeps its background under the pointer, also on a
 * button with its own hover. Last: a muted background only, so it is findable again without looking
 * selected.
 */
export function cardSelectionClassName(
  selection: CardSelection,
  shape: 'card' | 'row' = 'card',
): string {
  if (selection === 'active')
    return shape === 'row'
      ? `tw:relative ${CARD_SELECTION_CLASS_NAME} tw:before:absolute tw:before:inset-y-0 tw:before:start-0 tw:before:w-[3px] tw:before:bg-primary`
      : CARD_SELECTION_CLASS_NAME;
  if (selection === 'last') return 'tw:bg-muted';
  return '';
}
