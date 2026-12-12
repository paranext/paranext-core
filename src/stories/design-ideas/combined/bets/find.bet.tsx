/**
 * The Find bet: Simple's Find tab, where clicking a result dims (disabled style) every verse
 * outside the result — one verse, or the two a match runs across — and marks the match in the
 * project text. Clicking into the project text ends the dimming; the result keeps a muted
 * background as the last one selected. Replace is out of scope.
 */
import { FIND_WEBVIEW_TYPE } from '@shared/models/web-view.model';
import { Button, Checkbox, Input, Label } from 'platform-bible-react';
import { ChevronDown, ChevronUp, TextSearch, X } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import type { CombinedBet } from '../combined-bet.model';
import {
  cardSelectionClassName,
  type TextMark,
  useCardSelection,
  useCombinedEditor,
} from '../combined-editor.context';
import { COMBINED_BOOK_NAME, COMBINED_CHAPTER, verseRef } from '../combined-text.data';

const STRINGS = {
  tabTitle: '%webView_find_title%',
  tabTooltip: 'Find',
  searchPlaceholder: 'Find in project',
  clearSearch: 'Clear search',
  matchCase: 'Match case',
  wholeWord: 'Whole words only',
  tryLabel: 'Try:',
  resultCount: (count: number) =>
    `${count} ${count === 1 ? 'result' : 'results'} in ${COMBINED_BOOK_NAME} ${COMBINED_CHAPTER}`,
  countOfTotal: (index: number | undefined, total: number) =>
    `${index === undefined ? '–' : index + 1} of ${total}`,
  previousResult: 'Previous result',
  nextResult: 'Next result',
  noResults: 'No results',
  emptyQuery: 'Type to search the project',
  ellipsis: '…',
};

const DEFAULT_QUERY = 'light';

/** Queries worth trying; the last two find matches that run across a verse boundary. */
const SUGGESTED_QUERIES = ['light', 'years , and let them', 'it was so. God called'];

/** How many words of context a result card shows on each side of the match. */
const CONTEXT_WORDS = 8;

/** What a find result covers in one verse: its offsets in that verse's text. */
type VersePart = { verse: number; start: number; end: number };

type FindMatch = {
  cardId: string;
  /** One part, or one per verse when the match runs across a verse boundary. */
  parts: VersePart[];
};

/** Splits a match in the joined chapter into the part it covers in each verse. */
function partsOfMatch(
  verses: readonly string[],
  verseStarts: readonly number[],
  from: number,
  to: number,
): VersePart[] {
  const parts: VersePart[] = [];
  verses.forEach((text, index) => {
    const verseStart = verseStarts[index];
    const start = Math.max(from, verseStart) - verseStart;
    const end = Math.min(to, verseStart + text.length) - verseStart;
    if (end > start) parts.push({ verse: index + 1, start, end });
  });
  return parts;
}

/**
 * Searches the chapter as one string, verses joined by a space, so a match can run across a verse
 * boundary the way it reads in the editor.
 */
function findMatches(
  verses: readonly string[],
  query: string,
  shouldMatchCase: boolean,
  isWholeWord: boolean,
): FindMatch[] {
  if (!query.trim()) return [];
  const verseStarts: number[] = [];
  let joined = '';
  verses.forEach((text, index) => {
    if (index > 0) joined += ' ';
    verseStarts.push(joined.length);
    joined += text;
  });
  const haystack = shouldMatchCase ? joined : joined.toLowerCase();
  const needle = shouldMatchCase ? query : query.toLowerCase();
  const isWordChar = (char: string | undefined) => !!char && /[\p{L}\p{N}]/u.test(char);

  const matches: FindMatch[] = [];
  let from = haystack.indexOf(needle);
  while (from >= 0) {
    const to = from + needle.length;
    const isWordBounded = !isWordChar(haystack[from - 1]) && !isWordChar(haystack[to]);
    if (!isWholeWord || isWordBounded) {
      const parts = partsOfMatch(verses, verseStarts, from, to);
      // The query's key is in the id, so a card from an earlier query never matches a new one.
      matches.push({ cardId: `${needle}@${from}`, parts });
    }
    from = haystack.indexOf(needle, from + 1);
  }
  return matches;
}

/** The editor's mark for a match's part in one verse, at its exact offset. */
function markFor(text: string, part: VersePart): TextMark {
  return { verse: part.verse, text: text.slice(part.start, part.end), start: part.start };
}

function wordsBefore(text: string): string {
  const words = text.split(' ');
  return words.length > CONTEXT_WORDS
    ? `${STRINGS.ellipsis}${words.slice(-CONTEXT_WORDS).join(' ')}`
    : text;
}

function wordsAfter(text: string): string {
  const words = text.split(' ');
  return words.length > CONTEXT_WORDS
    ? `${words.slice(0, CONTEXT_WORDS).join(' ')}${STRINGS.ellipsis}`
    : text;
}

function FindMark({ children }: { children: ReactNode }) {
  return (
    <mark className="tw:rounded-sm tw:bg-yellow-200 tw:px-0.5 tw:text-inherit tw:dark:bg-yellow-700/60">
      {children}
    </mark>
  );
}

/** The match in context, with a verse number where it crosses into the next verse. */
function ResultSnippet({ verses, match }: { verses: readonly string[]; match: FindMatch }) {
  const first = match.parts[0];
  const last = match.parts[match.parts.length - 1];
  const firstText = verses[first.verse - 1];
  const lastText = verses[last.verse - 1];
  return (
    <p className="tw:font-serif tw:text-sm tw:leading-6">
      {wordsBefore(firstText.slice(0, first.start))}
      {match.parts.map((part, index) => (
        <span key={part.verse}>
          {index > 0 && (
            <>
              {' '}
              <sup className="tw:text-xs tw:text-muted-foreground">{part.verse}</sup>
            </>
          )}
          <FindMark>{verses[part.verse - 1].slice(part.start, part.end)}</FindMark>
        </span>
      ))}
      {wordsAfter(lastText.slice(last.end))}
    </p>
  );
}

function FindResultCard({
  verses,
  match,
  onSelect,
}: {
  verses: readonly string[];
  match: FindMatch;
  onSelect: (match: FindMatch) => void;
}) {
  const selection = useCardSelection('find', match.cardId);
  const [element, setElement] = useState<HTMLButtonElement>();
  const first = match.parts[0].verse;
  const last = match.parts[match.parts.length - 1].verse;

  // Keeps the active result in view when the arrows move through the results. While the tab is
  // hidden this does nothing, which is fine: the card is where the user left it when they return.
  useEffect(() => {
    if (selection === 'active') element?.scrollIntoView({ block: 'nearest' });
  }, [selection, element]);

  return (
    <button
      ref={(button) => setElement(button ?? undefined)}
      type="button"
      aria-pressed={selection === 'active'}
      onClick={() => onSelect(match)}
      className={`tw:block tw:w-full tw:rounded-xl tw:border tw:p-3 tw:text-start tw:hover:bg-muted/50 ${cardSelectionClassName(selection)}`}
    >
      <div className="tw:mb-1 tw:text-xs tw:font-medium tw:text-muted-foreground">
        {verseRef(first, last)}
      </div>
      <ResultSnippet verses={verses} match={match} />
    </button>
  );
}

function CombinedFindPanel() {
  const { verses, focus, showFocus, showProjectText, lastCardIds, forgetLastCard } =
    useCombinedEditor();
  const [query, setQuery] = useState(DEFAULT_QUERY);
  const [shouldMatchCase, setShouldMatchCase] = useState(false);
  const [isWholeWord, setIsWholeWord] = useState(false);

  const matches = useMemo(
    () => findMatches(verses, query, shouldMatchCase, isWholeWord),
    [verses, query, shouldMatchCase, isWholeWord],
  );

  // A new search takes the user away from the result they were looking at.
  const searchKey = `${query}|${shouldMatchCase}|${isWholeWord}`;
  const previousSearchKey = useRef(searchKey);
  useEffect(() => {
    if (previousSearchKey.current === searchKey) return;
    previousSearchKey.current = searchKey;
    if (focus?.owner === 'find') showProjectText();
  }, [searchKey, focus, showProjectText]);

  // The last result stays marked only while the results still contain it.
  const lastFindCardId = lastCardIds.find;
  useEffect(() => {
    if (lastFindCardId && !matches.some((match) => match.cardId === lastFindCardId))
      forgetLastCard('find');
  }, [matches, lastFindCardId, forgetLastCard]);

  const select = (match: FindMatch) => {
    if (focus?.owner === 'find' && focus.cardId === match.cardId) {
      showProjectText();
      return;
    }
    showFocus({
      owner: 'find',
      cardId: match.cardId,
      range: { start: match.parts[0].verse, end: match.parts[match.parts.length - 1].verse },
      marks: match.parts.map((part) => markFor(verses[part.verse - 1], part)),
      endsOnClick: 'anywhere',
    });
  };

  const currentCardId = focus?.owner === 'find' ? focus.cardId : lastFindCardId;
  const currentIndex = matches.findIndex((match) => match.cardId === currentCardId);
  const step = (by: number) => {
    if (matches.length === 0) return;
    let nextIndex = by > 0 ? 0 : matches.length - 1;
    if (currentIndex >= 0) nextIndex = (currentIndex + by + matches.length) % matches.length;
    const next = matches[nextIndex];
    if (next.cardId !== (focus?.owner === 'find' ? focus.cardId : undefined)) select(next);
  };

  return (
    <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background tw:text-foreground">
      <div className="tw:shrink-0 tw:space-y-3 tw:p-3">
        <div className="tw:relative">
          <TextSearch className="tw:pointer-events-none tw:absolute tw:start-2 tw:top-1/2 tw:size-4 tw:-translate-y-1/2 tw:text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={STRINGS.searchPlaceholder}
            className="tw:h-8 tw:w-full tw:ps-8 tw:pe-8 tw:font-serif"
          />
          {query && (
            <button
              type="button"
              aria-label={STRINGS.clearSearch}
              title={STRINGS.clearSearch}
              onClick={() => setQuery('')}
              className="tw:absolute tw:end-2 tw:top-1/2 tw:-translate-y-1/2 tw:text-muted-foreground tw:hover:text-foreground"
            >
              <X className="tw:size-4" />
            </button>
          )}
        </div>
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-x-4 tw:gap-y-2">
          <div className="tw:flex tw:items-center tw:gap-2">
            <Checkbox
              id="combined-find-match-case"
              checked={shouldMatchCase}
              onCheckedChange={(checked) => setShouldMatchCase(checked === true)}
            />
            <Label htmlFor="combined-find-match-case" className="tw:text-sm tw:font-normal">
              {STRINGS.matchCase}
            </Label>
          </div>
          <div className="tw:flex tw:items-center tw:gap-2">
            <Checkbox
              id="combined-find-whole-word"
              checked={isWholeWord}
              onCheckedChange={(checked) => setIsWholeWord(checked === true)}
            />
            <Label htmlFor="combined-find-whole-word" className="tw:text-sm tw:font-normal">
              {STRINGS.wholeWord}
            </Label>
          </div>
        </div>
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-1 tw:text-xs">
          <span className="tw:text-muted-foreground">{STRINGS.tryLabel}</span>
          {SUGGESTED_QUERIES.map((suggestion) => (
            <Button
              key={suggestion}
              variant="outline"
              size="sm"
              className="tw:h-6 tw:px-2 tw:font-serif tw:text-xs"
              onClick={() => setQuery(suggestion)}
            >
              {suggestion}
            </Button>
          ))}
        </div>
        {matches.length > 0 && (
          <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
            <span className="tw:truncate tw:text-sm tw:text-muted-foreground">
              {STRINGS.resultCount(matches.length)}
            </span>
            <div className="tw:flex tw:shrink-0 tw:items-center tw:gap-1">
              <span className="tw:text-sm tw:text-muted-foreground tw:tabular-nums">
                {STRINGS.countOfTotal(currentIndex >= 0 ? currentIndex : undefined, matches.length)}
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="tw:size-7"
                aria-label={STRINGS.previousResult}
                title={STRINGS.previousResult}
                onClick={() => step(-1)}
              >
                <ChevronUp className="tw:size-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="tw:size-7"
                aria-label={STRINGS.nextResult}
                title={STRINGS.nextResult}
                onClick={() => step(1)}
              >
                <ChevronDown className="tw:size-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
      <div className="tw:min-h-0 tw:flex-1 tw:space-y-2 tw:overflow-y-auto tw:px-3 tw:pb-3">
        {matches.length === 0 ? (
          <p className="tw:py-8 tw:text-center tw:text-sm tw:font-light tw:text-muted-foreground">
            {query.trim() ? STRINGS.noResults : STRINGS.emptyQuery}
          </p>
        ) : (
          matches.map((match) => (
            <FindResultCard key={match.cardId} verses={verses} match={match} onSelect={select} />
          ))
        )}
      </div>
    </div>
  );
}

const FIND_TAB_ID = 'combined-find-tab';

export const findBet: CombinedBet = {
  id: 'find',
  name: 'Find',
  description:
    'Click a result in the Find tab: every verse outside it dims and the match is marked; a match ' +
    'that runs across a verse boundary (try “it was so. God called”) keeps both verses undimmed. ' +
    'Click into the project text to end the dimming — the result keeps a muted background as the ' +
    'last one selected. Changing the search goes back to the project text.',
  tabs: [
    {
      column: 'resources',
      replacesWebViewType: FIND_WEBVIEW_TYPE,
      tab: {
        id: FIND_TAB_ID,
        tabTitle: STRINGS.tabTitle,
        tabIconName: 'search',
        tabTooltip: STRINGS.tabTooltip,
        webViewType: FIND_WEBVIEW_TYPE,
        content: <CombinedFindPanel />,
      },
    },
  ],
  initialActiveTabIds: [FIND_TAB_ID],
};
