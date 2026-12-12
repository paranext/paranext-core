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
 *   — occurrences of a sense, an earlier version — under a bar with a close button that brings the
 *   project text back.
 *
 * Either way, once the editor is back to plain project text the card stays marked as the last one
 * selected (a muted background, {@link cardSelectionClassName}), so the user can see where they
 * were.
 */
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import { DRAFT_GENESIS_1 } from './combined-text.data';

/** The bets the combined design brings together. */
export type BetId =
  | 'find'
  | 'checkingAssistant'
  | 'exegetical'
  | 'biblicalTerms'
  | 'versionHistory';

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
  /** Hovering a dimmed verse shows it undimmed while the pointer is over it. */
  isUndimmedOnHover?: boolean;
  /**
   * What a click in the project text does: `'anywhere'` ends the focus wherever the click lands
   * (Find); `'outsideRange'` ends it only for clicks on a dimmed verse, so the user can work inside
   * the range (the Checking Assistant).
   */
  endsOnClick: 'anywhere' | 'outsideRange';
};

/** Other content replaces the project text until closed. */
export type EditorTakeover = {
  owner: BetId;
  cardId: string;
  /** The bar's heading, e.g. "Occurrences of ‘create’ (sense 1)". */
  title: ReactNode;
  /** Optional controls at the bar's end, before its close button. */
  actions?: ReactNode;
  content: ReactNode;
};

export type CardSelection = 'active' | 'last' | undefined;

type CombinedEditorState = {
  verses: readonly string[];
  /** Replaces one verse's text, as an edit in the project would. */
  setVerseText: (verse: number, text: string) => void;
  focus: EditorFocus | undefined;
  takeover: EditorTakeover | undefined;
  showFocus: (focus: EditorFocus) => void;
  showTakeover: (takeover: EditorTakeover) => void;
  /** Back to plain project text: ends the focus or the takeover, keeping its card as the last one. */
  showProjectText: () => void;
  /** The card each bet had selected when the editor last went back to project text. */
  lastCardIds: Partial<Record<BetId, string>>;
  /** Forgets a bet's last card, as when its results change and the card is gone. */
  forgetLastCard: (owner: BetId) => void;
};

const CombinedEditorContext = createContext<CombinedEditorState | undefined>(undefined);

export function CombinedEditorProvider({ children }: { children: ReactNode }) {
  const [verses, setVerses] = useState<readonly string[]>(DRAFT_GENESIS_1);
  const [focus, setFocus] = useState<EditorFocus | undefined>(undefined);
  const [takeover, setTakeover] = useState<EditorTakeover | undefined>(undefined);
  const [lastCardIds, setLastCardIds] = useState<Partial<Record<BetId, string>>>({});

  const remember = useCallback((selection: { owner: BetId; cardId: string } | undefined) => {
    if (!selection) return;
    setLastCardIds((ids) => ({ ...ids, [selection.owner]: selection.cardId }));
  }, []);

  const showFocus = useCallback(
    (next: EditorFocus) => {
      // A card from another bet replaces this one: the replaced card stays marked as last.
      if (focus && focus.owner !== next.owner) remember(focus);
      if (takeover) remember(takeover);
      setTakeover(undefined);
      setFocus(next);
    },
    [focus, takeover, remember],
  );
  const showTakeover = useCallback(
    (next: EditorTakeover) => {
      if (takeover && takeover.owner !== next.owner) remember(takeover);
      if (focus) remember(focus);
      setFocus(undefined);
      setTakeover(next);
    },
    [focus, takeover, remember],
  );
  const showProjectText = useCallback(() => {
    remember(focus);
    remember(takeover);
    setFocus(undefined);
    setTakeover(undefined);
  }, [focus, takeover, remember]);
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
      lastCardIds,
      forgetLastCard,
    }),
    [
      verses,
      setVerseText,
      focus,
      takeover,
      showFocus,
      showTakeover,
      showProjectText,
      lastCardIds,
      forgetLastCard,
    ],
  );
  return <CombinedEditorContext.Provider value={value}>{children}</CombinedEditorContext.Provider>;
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
