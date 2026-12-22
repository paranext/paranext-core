/**
 * The Find bet: Simple's Find tab with the real Find web view's Replace and filters. Running a
 * search, or clicking a result, highlights every match in the scope at once: in the chapter the
 * editor shows, verses with a match stay undimmed with the match marked, the others dim, and the
 * selected result is emphasised. The bar's Previous and Next step through the results, into the
 * scope's other chapters too, and the tab's list follows. The results follow the editor's chapter
 * and book.
 */
import { FIND_WEBVIEW_TYPE } from '@shared/models/web-view.model';
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  sonner,
  ToggleGroup,
  ToggleGroupItem,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from 'platform-bible-react';
import {
  ArrowRight,
  Info,
  Minus,
  Plus,
  Replace,
  ReplaceAll,
  SkipForward,
  TextSearch,
  Undo2,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { CombinedBet } from '../combined-bet.model';
import { canEditChapter, setOtherDraftVerse } from '../combined-chapter-editing';
import { useRole } from '../combined-design-options';
import { useDiffViewOptions } from '../combined-diff-style';
import { useDraftedVersesOf } from '../combined-draft-verses';
import { PROJECT_BOOK_IDS } from '../combined-project-books';
import { useInterfaceMode } from '../combined-interface-mode';
import {
  type CardSelection,
  cardSelectionClassName,
  type HighlightMatch,
  useCombinedEditor,
} from '../combined-editor.context';
import { steppedIndex, useListStepper } from '../combined-list-steps';
import { bookInfo, COMBINED_BOOK, COMBINED_CHAPTER } from '../combined-text.data';
import {
  FindFiltersPopover,
  FindScopePopover,
  type FindScope,
  scopeLabel,
  type SearchTextType,
} from './find-options';
import { CHECKING_ASSISTANT_TAB_ID } from './checking-assistant-question-card';
import { FindViewOptionsMenu } from './find-view-options';
import { DiffText } from './comments-thread';
import { OPEN_FIND_COMMAND } from '../../simple-editor-toolbar.component';
import {
  applyReplacements,
  type FindMatch,
  type FindSearchOptions,
  findMatches,
  type ReplaceOptions,
  replacementFor,
  type VersePart,
} from './find-search';
import { HIGHLIGHT_MARK_CLASS_NAME } from '../combined-highlight-mark';
import { TOGGLE_SELECTION_CLASS_NAME } from '../combined-selection';

type FindMode = 'find' | 'replace';

const FIND_TAB_ID = 'combined-find-tab';

const STRINGS = {
  tabTitle: '%webView_find_title%',
  tabTooltip: 'Find',
  findTab: 'Find',
  replaceTab: 'Replace',
  searchPlaceholder: 'Find in project',
  replacePlaceholder: 'Replace with…',
  clearSearch: 'Clear search',
  preserveCase: 'Preserve case',
  preserveCaseTooltip:
    'Adapts replacement to match original casing:\ngod → lord\nGOD → LORD\nGod → Lord',
  replace: 'Replace',
  replaceAll: 'Replace all',
  replaceNeedsResult: 'Select a result to replace it',
  replaceReadOnly: (chapter: string) =>
    `You can't edit ${chapter}, so its results can't be replaced`,
  replaceAllReadOnly: "These results are all in chapters you can't edit",
  skip: 'Skip',
  skipTooltip: 'Leave this result unchanged and go to the next one',
  skipNeedsResult: 'Select a result to skip it',
  replaceAllNeedsResults: 'No results to replace',
  cancel: 'Cancel',
  confirmReplaceAllTitle: (query: string, replaceTerm: string) =>
    replaceTerm ? `Replace “${query}” with “${replaceTerm}”?` : `Delete “${query}”?`,
  confirmReplaceAllScope: (scope: string, replaceTerm: string) =>
    replaceTerm
      ? `Matches to replace in ${scope}:`
      : `Matches to delete in ${scope} (the replacement is empty):`,
  confirmReplaceAllTotal: 'Total',
  confirmReplaceAllReadOnly: (readOnlyCount: number) =>
    `${readOnlyCount} more in chapters you can't edit stay unchanged.`,
  replaced: 'Replaced',
  undo: 'Undo',
  undoAll: 'Undo all',
  dismissReplaced: 'Dismiss, keeping the replacement',
  undoReadOnly: "You can't edit this chapter, so the replacement can't be undone",
  replacedSummary: (count: number, query: string, replaceTerm: string) =>
    replaceTerm
      ? `Replaced ${count} ${count === 1 ? 'match' : 'matches'} of “${query}” with “${replaceTerm}”`
      : `Deleted ${count} ${count === 1 ? 'match' : 'matches'} of “${query}”`,
  replacedToast: (count: number, chapters: string, readOnlyCount: number) =>
    `Replaced ${count} in ${chapters}${
      readOnlyCount > 0 ? `; ${readOnlyCount} in chapters you can't edit left unchanged` : ''
    }`,
  noTextInScope: 'There is no drafted text to search in this scope',
  resultCount: (count: number) => `${count} ${count === 1 ? 'result' : 'results'}`,
  resultsFor: 'Results for',
  resultOfTotal: (index: number, total: number) => `${index + 1} of ${total}`,
  previousResult: 'Previous result',
  nextResult: 'Next result',
  noResults: 'No results',
  invalidPattern: 'This regular expression is not valid',
  emptyQuery: 'Type to search the project',
  ellipsis: '…',
};

const DEFAULT_QUERY = 'light';

/** How many words of context a result card shows on each side of the match. */
const CONTEXT_WORDS = 8;

const DEFAULT_OPTIONS: FindSearchOptions = {
  shouldMatchCase: false,
  wordRestriction: 'none',
  ignoreWhitespaceDifferences: false,
  isRegexAllowed: false,
};

/** A result, with the chapter it is in. */
type FindResult = FindMatch & { book: string; chapter: number };

/** A chapter the scope covers, with its verses as the editor shows them. */
type SearchedChapter = { book: string; chapter: number; verses: readonly string[] };

/** A drafted chapter's verses; none for an undrafted chapter. */
type VersesOf = (book: string, chapter: number) => readonly string[];

const isInChapter = (result: FindResult, book: string, chapter: number) =>
  result.book === book && result.chapter === chapter;

/** Searches each chapter, in the order given, and lists the results chapter by chapter. */
function searchChapters(
  chapters: readonly SearchedChapter[],
  query: string,
  options: FindSearchOptions,
  searchKey: string,
): { results: FindResult[]; isInvalidPattern: boolean } {
  let isInvalidPattern = false;
  const results = chapters.flatMap(({ book, chapter, verses }) => {
    const found = findMatches(verses, query, options, `${searchKey}|${book} ${chapter}`);
    if (found.isInvalidPattern) isInvalidPattern = true;
    return found.matches.map((match) => ({ ...match, book, chapter }));
  });
  return { results, isInvalidPattern };
}

/** "EXO 1:3", or "GEN 1:3-4" for a result that runs across a verse boundary. */
function resultRef(result: FindResult): string {
  const first = result.parts[0].verse;
  const last = result.parts[result.parts.length - 1].verse;
  return `${result.book} ${result.chapter}:${first === last ? first : `${first}-${last}`}`;
}

/** The editor's mark for a match's part in one verse, at its exact offset. */
function markFor(text: string, part: VersePart): HighlightMatch {
  return { verse: part.verse, text: text.slice(part.start, part.end), start: part.start };
}

/** Whether two highlight matches mark the same words. */
function isSameMatch(one: HighlightMatch, other: HighlightMatch): boolean {
  return (
    one.book === other.book &&
    one.chapter === other.chapter &&
    one.verse === other.verse &&
    one.start === other.start &&
    one.text === other.text
  );
}

/** A change Replace made in one verse: `before`, at `start`, became `after`. */
type VerseEdit = {
  book: string;
  chapter: number;
  verse: number;
  start: number;
  before: string;
  after: string;
};

/**
 * What a Replace or a Replace all changed, kept in the results list so it can be undone. Each
 * edit's `start` is where its text is in the verse now: it moves as other replaces and undos change
 * the text before it.
 */
type ReplacedRecord = { id: string; edits: VerseEdit[] } & (
  | {
      kind: 'result';
      ref: string;
      contextBefore: string;
      replacement: string;
      contextAfter: string;
    }
  | { kind: 'all'; count: number; query: string; replaceTerm: string }
);

/**
 * The edits replacing a result makes: the replacement in its first verse, and its text removed from
 * the verses it runs on into, as `applyReplacements` does.
 */
function editsOf(result: FindResult, verses: readonly string[], replacement: string): VerseEdit[] {
  return result.parts.map((part, index) => ({
    book: result.book,
    chapter: result.chapter,
    verse: part.verse,
    start: part.start,
    before: verses[part.verse - 1].slice(part.start, part.end),
    after: index === 0 ? replacement : '',
  }));
}

const isSameVerse = (one: VerseEdit, other: VerseEdit) =>
  one.book === other.book && one.chapter === other.chapter && one.verse === other.verse;

/**
 * The records with their edits moved to where their text is once `changes` are made, each change's
 * `before` at `start` (in the text as it was) becoming its `after`.
 */
function shiftedRecords(
  records: readonly ReplacedRecord[],
  changes: readonly VerseEdit[],
): ReplacedRecord[] {
  return records.map((record) => ({
    ...record,
    edits: record.edits.map((edit) => {
      const shift = changes
        .filter((change) => isSameVerse(change, edit) && change.start < edit.start)
        .reduce((sum, change) => sum + change.after.length - change.before.length, 0);
      return shift === 0 ? edit : { ...edit, start: edit.start + shift };
    }),
  }));
}

/**
 * The verses of each chapter the edits are in, with the edits undone, and which edits were: one
 * whose replacement has since been typed over stays as it is.
 */
function undoneVerses(edits: readonly VerseEdit[], textOf: VersesOf) {
  const chapters = new Map<string, { book: string; chapter: number; verses: string[] }>();
  const undone: VerseEdit[] = [];
  // From the end of each verse back, so each edit's offset still holds when it is undone.
  [...edits]
    .sort((one, other) => other.start - one.start)
    .forEach((edit) => {
      const key = `${edit.book} ${edit.chapter}`;
      const chapter = chapters.get(key) ?? {
        book: edit.book,
        chapter: edit.chapter,
        verses: [...textOf(edit.book, edit.chapter)],
      };
      chapters.set(key, chapter);
      const text = chapter.verses[edit.verse - 1];
      const end = edit.start + edit.after.length;
      if (text === undefined || text.slice(edit.start, end) !== edit.after) return;
      chapter.verses[edit.verse - 1] = text.slice(0, edit.start) + edit.before + text.slice(end);
      undone.push(edit);
    });
  return { chapters: [...chapters.values()], undone };
}

/**
 * Whether a result lies in text a Replace put there. It is not a result while the replaced row is
 * in the list, so Replace moves past it and Replace all leaves it alone.
 */
function isInReplacedText(result: FindResult, records: readonly ReplacedRecord[]): boolean {
  return records.some((record) =>
    record.edits.some(
      (edit) =>
        edit.after.length > 0 &&
        edit.book === result.book &&
        edit.chapter === result.chapter &&
        result.parts.some(
          (part) =>
            part.verse === edit.verse &&
            part.start < edit.start + edit.after.length &&
            part.end > edit.start,
        ),
    ),
  );
}

/** Where a verse offset is in the chapter joined with a space between verses, as results count. */
function joinedOffset(verses: readonly string[], verse: number, start: number): number {
  return verses.slice(0, verse - 1).reduce((sum, text) => sum + text.length + 1, 0) + start;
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
  return <mark className={`tw:rounded-sm tw:px-0.5 ${HIGHLIGHT_MARK_CLASS_NAME}`}>{children}</mark>;
}

/** The match in context, marked, with a verse number where it crosses into the next verse. */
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

/** Where an empty replacement deletes the match, as the real Find marks it. */
function DeletionBar() {
  return (
    <span
      aria-hidden
      className="tw:inline-block tw:h-[1lh] tw:w-0.5 tw:shrink-0 tw:bg-destructive tw:align-middle"
    />
  );
}

/**
 * What Replace would change in a result, as a diff in the window's shared view options: Arrow (the
 * found words → the replacement, over the match in context), Inline (one text with both marked) or
 * Block (the earlier and the new wording on two lines).
 */
function ReplacePreview({
  verses,
  match,
  replacement,
}: {
  verses: readonly string[];
  match: FindMatch;
  replacement: string;
}) {
  const { layout } = useDiffViewOptions();
  const first = match.parts[0];
  const last = match.parts[match.parts.length - 1];
  const before = wordsBefore(verses[first.verse - 1].slice(0, first.start));
  const after = wordsAfter(verses[last.verse - 1].slice(last.end));
  const earlier = `${before}${match.text}${after}`;
  const changed = `${before}${replacement}${after}`;

  if (layout === 'arrow')
    return (
      <div className="tw:space-y-1">
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-1.5">
          <DiffText before={match.text} after={replacement} side="before" />
          <ArrowRight className="tw:size-3 tw:shrink-0 tw:rtl:rotate-180" />
          {replacement ? (
            <DiffText before={match.text} after={replacement} side="after" />
          ) : (
            <DeletionBar />
          )}
        </div>
        <ResultSnippet verses={verses} match={match} />
      </div>
    );
  if (layout === 'block')
    return (
      <div className="tw:space-y-0.5">
        <div className="tw:flex tw:items-baseline tw:gap-1">
          <Minus className="tw:size-3 tw:shrink-0 tw:text-muted-foreground" />
          <DiffText before={earlier} after={changed} side="before" />
        </div>
        <div className="tw:flex tw:items-baseline tw:gap-1">
          <Plus className="tw:size-3 tw:shrink-0" />
          <DiffText before={earlier} after={changed} side="after" />
        </div>
      </div>
    );
  return <DiffText before={earlier} after={changed} />;
}

function FindResultCard({
  verses,
  match,
  selection,
  replacement,
  onSelect,
}: {
  verses: readonly string[];
  match: FindResult;
  selection: CardSelection;
  replacement?: string;
  onSelect: (match: FindResult) => void;
}) {
  const [element, setElement] = useState<HTMLButtonElement>();

  // Keeps the active result in view when the bar's Previous and Next move through the results. While the tab is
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
      className={`tw:block tw:w-full tw:rounded-xl tw:border tw:p-3 tw:text-start ${selection === 'active' ? '' : 'tw:hover:bg-muted/50'} ${cardSelectionClassName(selection)}`}
    >
      <div className="tw:mb-1 tw:text-xs tw:font-medium tw:text-muted-foreground">
        {resultRef(match)}
      </div>
      {replacement === undefined ? (
        <ResultSnippet verses={verses} match={match} />
      ) : (
        <ReplacePreview verses={verses} match={match} replacement={replacement} />
      )}
    </button>
  );
}

/** Undo, prominent, and ✕ on a replaced row; Undo carries why it is disabled, if it is. */
function ReplacedRowActions({
  undoLabel,
  undoReason,
  onUndo,
  onDismiss,
}: {
  undoLabel: string;
  undoReason?: string;
  onUndo: () => void;
  onDismiss: () => void;
}) {
  return (
    <span className="tw:inline-flex tw:shrink-0 tw:items-center tw:gap-1">
      <ReasonedButton size="sm" className="tw:h-7" onClick={onUndo} disabledReason={undoReason}>
        <Undo2 className="tw:size-4" />
        {undoLabel}
      </ReasonedButton>
      <Button
        variant="ghost"
        size="icon"
        className="tw:size-7"
        aria-label={STRINGS.dismissReplaced}
        title={STRINGS.dismissReplaced}
        onClick={onDismiss}
      >
        <X className="tw:size-4" />
      </Button>
    </span>
  );
}

const REPLACED_ROW_CLASS_NAME =
  'tw:rounded-xl tw:border tw:border-dashed tw:bg-muted/40 tw:p-3 tw:text-muted-foreground';

/**
 * A result Replace has changed, greyed in its place in the list, with the replaced text in context.
 * Previous and Next result step past it.
 */
function ReplacedResultRow({
  record,
  undoReason,
  onUndo,
  onDismiss,
}: {
  record: Extract<ReplacedRecord, { kind: 'result' }>;
  undoReason?: string;
  onUndo: () => void;
  onDismiss: () => void;
}) {
  return (
    <div className={REPLACED_ROW_CLASS_NAME} data-replaced-row>
      <div className="tw:mb-1 tw:flex tw:items-center tw:justify-between tw:gap-2">
        <span className="tw:text-xs tw:font-medium">
          {record.ref} · {STRINGS.replaced}
        </span>
        <ReplacedRowActions
          undoLabel={STRINGS.undo}
          undoReason={undoReason}
          onUndo={onUndo}
          onDismiss={onDismiss}
        />
      </div>
      <p className="tw:font-serif tw:text-sm tw:leading-6">
        {record.contextBefore}
        {record.replacement ? (
          <span className="tw:rounded-sm tw:bg-muted tw:px-0.5 tw:font-medium tw:text-foreground/70">
            {record.replacement}
          </span>
        ) : (
          <DeletionBar />
        )}
        {record.contextAfter}
      </p>
    </div>
  );
}

/** What Replace all changed, greyed at the top of the list, with Undo all. */
function ReplacedSummaryRow({
  record,
  undoReason,
  onUndo,
  onDismiss,
}: {
  record: Extract<ReplacedRecord, { kind: 'all' }>;
  undoReason?: string;
  onUndo: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      className={`${REPLACED_ROW_CLASS_NAME} tw:flex tw:items-center tw:justify-between tw:gap-2`}
      data-replaced-summary
    >
      <span className="tw:text-sm">
        {STRINGS.replacedSummary(record.count, record.query, record.replaceTerm)}
      </span>
      <ReplacedRowActions
        undoLabel={STRINGS.undoAll}
        undoReason={undoReason}
        onUndo={onUndo}
        onDismiss={onDismiss}
      />
    </div>
  );
}

/**
 * A button that may be disabled: the wrapper carries the reason, as a disabled button gets no
 * pointer events to show a title of its own.
 */
function ReasonedButton({
  disabledReason,
  children,
  ...buttonProps
}: Parameters<typeof Button>[0] & { disabledReason?: string }) {
  return (
    <span title={disabledReason} className="tw:inline-flex">
      <Button {...buttonProps} disabled={!!disabledReason}>
        {children}
      </Button>
    </span>
  );
}

/**
 * Replace, and Skip to its right, in the bar over the project text, next to Previous and Next
 * result. They read the selection from the highlight, as the bar keeps the element it was given.
 */
function FindBarReplaceButton({
  onReplace,
  onSkip,
}: {
  onReplace: () => void;
  onSkip: () => void;
}) {
  const { highlight } = useCombinedEditor();
  const role = useRole();
  const selected =
    highlight?.owner === 'find' && highlight.selectedMatch !== undefined
      ? highlight.matches[highlight.selectedMatch]
      : undefined;
  const hasSelection = !!selected;
  const book = selected?.book ?? COMBINED_BOOK;
  const chapter = selected?.chapter ?? COMBINED_CHAPTER;
  let replaceReason: string | undefined;
  if (!hasSelection) replaceReason = STRINGS.replaceNeedsResult;
  else if (!canEditChapter(role, book, chapter))
    replaceReason = STRINGS.replaceReadOnly(`${bookInfo(book)?.name ?? book} ${chapter}`);
  return (
    <span className="tw:inline-flex tw:shrink-0 tw:gap-1">
      <ReasonedButton
        size="sm"
        className="tw:h-7 tw:shrink-0"
        onClick={onReplace}
        disabledReason={replaceReason}
      >
        <Replace className="tw:size-4" />
        {STRINGS.replace}
      </ReasonedButton>
      <span
        title={hasSelection ? STRINGS.skipTooltip : STRINGS.skipNeedsResult}
        className="tw:inline-flex"
      >
        <Button
          variant="outline"
          size="sm"
          className="tw:h-7 tw:shrink-0"
          onClick={onSkip}
          disabled={!hasSelection}
        >
          <SkipForward className="tw:size-4" />
          {STRINGS.skip}
        </Button>
      </span>
    </span>
  );
}

/**
 * Asks before Replace all changes every result at once: the search and its replacement, and how
 * many matches it changes in each book, and in all.
 */
function ConfirmReplaceAllDialog({
  isOpen,
  query,
  replaceTerm,
  scope,
  countsByBook,
  readOnlyCount,
  onConfirm,
  onCancel,
}: {
  isOpen: boolean;
  query: string;
  replaceTerm: string;
  scope: string;
  countsByBook: readonly { book: string; count: number }[];
  readOnlyCount: number;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const total = countsByBook.reduce((sum, { count }) => sum + count, 0);
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="tw:sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="tw:font-serif">
            {STRINGS.confirmReplaceAllTitle(query, replaceTerm)}
          </DialogTitle>
          <DialogDescription>
            {STRINGS.confirmReplaceAllScope(scope, replaceTerm)}
          </DialogDescription>
        </DialogHeader>
        <dl className="tw:grid tw:grid-cols-[1fr_auto] tw:gap-x-6 tw:gap-y-1 tw:text-sm tw:tabular-nums">
          {countsByBook.map(({ book, count }) => (
            <div key={book} className="tw:contents">
              <dt>{bookInfo(book)?.name ?? book}</dt>
              <dd className="tw:text-end">{count}</dd>
            </div>
          ))}
          <div className="tw:contents tw:font-semibold">
            <dt className="tw:border-t tw:pt-1">{STRINGS.confirmReplaceAllTotal}</dt>
            <dd className="tw:border-t tw:pt-1 tw:text-end">{total}</dd>
          </div>
        </dl>
        {readOnlyCount > 0 && (
          <p className="tw:text-sm tw:text-muted-foreground">
            {STRINGS.confirmReplaceAllReadOnly(readOnlyCount)}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            {STRINGS.cancel}
          </Button>
          <Button onClick={onConfirm}>
            <ReplaceAll className="tw:size-4" />
            {STRINGS.replaceAll}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const TOGGLE_ITEM_CLASS_NAME = `tw:h-7 tw:px-3 ${TOGGLE_SELECTION_CLASS_NAME} tw:data-[state=off]:bg-background tw:data-[state=off]:hover:bg-muted`;

/**
 * A search's results as a highlight's matches: one per verse a result covers, so a result that runs
 * across a verse boundary marks its words in both verses.
 */
type HighlightPlan = {
  matches: HighlightMatch[];
  /** The result each highlight match belongs to. */
  resultOfMatch: number[];
  /** Each result's first highlight match, the one selecting the result emphasises. */
  firstMatchOfResult: number[];
};

function highlightPlan(
  results: readonly FindResult[],
  textOf: VersesOf,
  replacementOf?: (result: FindResult) => string | undefined,
): HighlightPlan {
  const plan: HighlightPlan = { matches: [], resultOfMatch: [], firstMatchOfResult: [] };
  results.forEach((result, resultIndex) => {
    plan.firstMatchOfResult.push(plan.matches.length);
    const replacement = replacementOf?.(result);
    const text = textOf(result.book, result.chapter);
    result.parts.forEach((part, partIndex) => {
      // Each match names its chapter, so the project text marks those of the chapter it shows.
      const match: HighlightMatch = {
        ...markFor(text[part.verse - 1], part),
        book: result.book,
        chapter: result.chapter,
      };
      // The replacement goes in the result's first verse, as Replace puts it.
      if (replacement !== undefined && partIndex === 0) match.replacement = replacement;
      plan.matches.push(match);
      plan.resultOfMatch.push(resultIndex);
    });
  });
  return plan;
}

/** The bar's title: "Results for" and the search, in the project text's font. */
function FindBarTitle({ query }: { query: string }) {
  return (
    <span className="tw:flex tw:min-w-0 tw:items-baseline tw:gap-1.5">
      <span className="tw:shrink-0 tw:font-normal">{STRINGS.resultsFor}</span>
      <span className="tw:truncate tw:font-serif tw:text-base">{query}</span>
    </span>
  );
}

/** Which result is selected, "2 of 30", or how many there are while none is. */
function FindBarPosition({
  total,
  resultOfMatch,
}: {
  total: number;
  resultOfMatch: readonly number[];
}) {
  const { highlight } = useCombinedEditor();
  const selected = highlight?.selectedMatch;
  const index = selected === undefined ? undefined : resultOfMatch[selected];
  return index === undefined ? STRINGS.resultCount(total) : STRINGS.resultOfTotal(index, total);
}

function CombinedFindPanel() {
  const {
    setVerseText,
    highlight,
    location,
    showHighlight,
    selectHighlightMatch,
    showProjectText,
    goTo,
    lastCardIds,
  } = useCombinedEditor();
  const role = useRole();
  const versesOf = useDraftedVersesOf();
  const [mode, setMode] = useState<FindMode>('find');
  const [query, setQuery] = useState(DEFAULT_QUERY);
  const [replaceTerm, setReplaceTerm] = useState('');
  const [preserveCase, setPreserveCase] = useState(false);
  const [options, setOptions] = useState<FindSearchOptions>(DEFAULT_OPTIONS);
  // Every option of "Match content in" gives the same results here: the sample has only verse
  // text. It is kept so the controls read like the real Find's.
  const [searchTextType, setSearchTextType] = useState<SearchTextType>('all');
  const [scope, setScope] = useState<FindScope>('chapter');
  const [selectedBookIds, setSelectedBookIds] = useState<readonly string[]>(PROJECT_BOOK_IDS);
  const [isConfirmingReplaceAll, setIsConfirmingReplaceAll] = useState(false);
  // What Replace and Replace all changed, newest last, until undone or dismissed.
  const [replaced, setReplaced] = useState<readonly ReplacedRecord[]>([]);
  const lastRecordId = useRef(0);
  const newRecordId = () => {
    lastRecordId.current += 1;
    return `replaced-${lastRecordId.current}`;
  };

  // The chapters the scope covers, in canonical order: the editor's chapter, the drafted chapters
  // of its book, or those of the chosen books. They follow the editor as it moves.
  const chaptersOfBook = (book: string) =>
    (bookInfo(book)?.verseCounts ?? [])
      .map((_, index) => index + 1)
      .filter((chapter) => versesOf(book, chapter).length > 0);
  let searched: { book: string; chapter: number }[] = [];
  if (scope === 'chapter')
    searched =
      versesOf(location.book, location.chapter).length > 0
        ? [{ book: location.book, chapter: location.chapter }]
        : [];
  else if (scope === 'book')
    searched = chaptersOfBook(location.book).map((chapter) => ({ book: location.book, chapter }));
  else
    searched = PROJECT_BOOK_IDS.filter((book) => selectedBookIds.includes(book)).flatMap((book) =>
      chaptersOfBook(book).map((chapter) => ({ book, chapter })),
    );
  const searchedChapters: SearchedChapter[] = searched.map(({ book, chapter }) => ({
    book,
    chapter,
    verses: versesOf(book, chapter),
  }));

  const searchKey = `${query}|${JSON.stringify(options)}|${scope}|${selectedBookIds.join(',')}`;
  const { results: foundResults, isInvalidPattern } = searchChapters(
    searchedChapters,
    query,
    options,
    searchKey,
  );
  const matches = foundResults.filter((result) => !isInReplacedText(result, replaced));
  const replaceOptions: ReplaceOptions = {
    replaceTerm,
    isRegexAllowed: options.isRegexAllowed,
    preserveCase,
  };
  const canEdit = (book: string, chapter: number) => canEditChapter(role, book, chapter);
  // Simple previews the selected result's replacement in the project text itself. Power leaves the
  // preview to the result cards, as the real Find does. A chapter the user cannot edit gets none.
  const interfaceMode = useInterfaceMode();
  const isInlinePreviewShown = mode === 'replace' && interfaceMode === 'simple';
  const previewOf = (result: FindResult) =>
    isInlinePreviewShown && canEdit(result.book, result.chapter)
      ? replacementFor(result, replaceOptions)
      : undefined;
  const plan = highlightPlan(matches, versesOf, previewOf);

  /** The highlight is the search's card: a new search is a new highlight. */
  const highlightCardId = `find:${searchKey}`;
  const isHighlightShowing = highlight?.owner === 'find' && highlight.cardId === highlightCardId;
  // The selected match, found by where it is rather than by its index, which changes as the
  // results do (an edit, or the editor moving to another chapter of the scope).
  const shownMatch =
    isHighlightShowing && highlight.selectedMatch !== undefined
      ? highlight.matches[highlight.selectedMatch]
      : undefined;
  const selectedMatch = shownMatch
    ? plan.matches.findIndex((match) => isSameMatch(match, shownMatch))
    : -1;
  const activeIndex = selectedMatch < 0 ? undefined : plan.resultOfMatch[selectedMatch];
  const currentMatch = activeIndex === undefined ? undefined : matches[activeIndex];

  // The result last selected keeps a muted background once the editor is back to project text.
  const [lastResultId, setLastResultId] = useState<string>();
  useEffect(() => {
    if (currentMatch) setLastResultId(currentMatch.cardId);
  }, [currentMatch]);
  const selectionOf = (match: FindMatch, index: number): CardSelection => {
    if (isHighlightShowing) return index === activeIndex ? 'active' : undefined;
    return lastCardIds.find === highlightCardId && lastResultId === match.cardId
      ? 'last'
      : undefined;
  };

  /**
   * Previous and Next result, as the bar's buttons run them. The bar keeps the functions it was
   * given, so they go through this ref to step with the results and selection of the latest
   * render.
   */
  const stepRef = useRef<(by: number) => void>(() => {});
  /** The bar's Replace, which keeps the function it was given, runs the latest render's. */
  const replaceRef = useRef<() => void>(() => {});
  stepRef.current = (by: number) => {
    if (!isHighlightShowing || matches.length === 0) return;
    // Stepping wraps around, and crosses into the next chapter of the scope when a chapter's
    // results run out: the editor follows the selected result there.
    let next = by > 0 ? 0 : matches.length - 1;
    if (activeIndex !== undefined) next = (activeIndex + by + matches.length) % matches.length;
    selectHighlightMatch(plan.firstMatchOfResult[next]);
  };

  /**
   * Highlights all of a search's results, in every chapter of the scope, with `selectedResult`
   * emphasised: the project text marks those in the chapter it shows. Takes the results and text
   * they belong to, so a replace can show them before its edit renders. `keepsEditorPlace` leaves
   * the editor where it is, for an update as the results change.
   */
  function showResults(
    list: readonly FindResult[],
    textOf: VersesOf,
    selectedResult: number | undefined,
    keepsEditorPlace = false,
  ) {
    const next = highlightPlan(list, textOf, previewOf);
    showHighlight({
      owner: 'find',
      cardId: highlightCardId,
      matches: next.matches,
      selectedMatch:
        selectedResult === undefined ? undefined : next.firstMatchOfResult[selectedResult],
      // While searching the matches are only marked; the other verses dim once a result is
      // selected (clicked, or reached with Previous, Next or Skip).
      isUndimmedUntilSelected: true,
      keepsEditorPlace,
      title: <FindBarTitle query={query} />,
      openTab: { tabId: FIND_TAB_ID, label: STRINGS.tabTooltip },
      center:
        mode === 'replace' ? (
          <FindBarReplaceButton
            onReplace={() => replaceRef.current()}
            onSkip={() => stepRef.current(1)}
          />
        ) : undefined,
      position: <FindBarPosition total={list.length} resultOfMatch={next.resultOfMatch} />,
      previous: { label: STRINGS.previousResult, onSelect: () => stepRef.current(-1) },
      next: { label: STRINGS.nextResult, onSelect: () => stepRef.current(1) },
    });
  }

  // Running a search highlights its results; one with none goes back to the project text. Only a
  // change runs it, so opening the window leaves the editor to whichever bet the user picks.
  const previousSearchKey = useRef(searchKey);
  useEffect(() => {
    if (previousSearchKey.current === searchKey) return;
    previousSearchKey.current = searchKey;
    // A replaced row belongs to the search it was replaced in.
    setReplaced([]);
    if (matches.length > 0) showResults(matches, versesOf, undefined);
    else if (highlight?.owner === 'find') showProjectText();
    // Only a new search calls for it; `showResults` is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchKey]);

  // The results change with an edit to the text (a replace, or typing in the editor), and, for the
  // Current chapter and Current book scopes, as the editor moves to another chapter or book: the
  // highlight follows, keeping the selected result while it is still among them, and the editor
  // stays where it is. Hidden case: this is data, not layout, so it runs while the tab is hidden
  // too, and the tab's list is current when it is shown.
  const resultsKey = JSON.stringify(plan.matches);
  useEffect(() => {
    if (!isHighlightShowing) return;
    if (matches.length === 0) showProjectText();
    else showResults(matches, versesOf, activeIndex, true);
    // Only a change in the results calls for it; `showResults` is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultsKey]);

  // Replace lives in the bar, so switching to Replace shows the results' bar, and switching back
  // takes Replace out of it.
  const previousMode = useRef(mode);
  useEffect(() => {
    if (previousMode.current === mode) return;
    previousMode.current = mode;
    if (isHighlightShowing || (mode === 'replace' && matches.length > 0))
      showResults(matches, versesOf, activeIndex);
    // Only a change of mode calls for it; `showResults` is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const resultsRef = useRef<HTMLDivElement>(null);
  // Alt+↓ and Alt+↑ show the next or previous result while the results are not highlighted (the
  // bar steps them then), from the last one selected.
  useListStepper(
    FIND_TAB_ID,
    () => resultsRef.current,
    (by) => {
      const at = matches.findIndex((match) => match.cardId === lastResultId);
      const index = steppedIndex(at, by, matches.length);
      if (index !== undefined) showResults(matches, versesOf, index);
    },
  );

  const select = (match: FindResult) => {
    const index = matches.indexOf(match);
    if (isHighlightShowing && index === activeIndex) showProjectText();
    else if (isHighlightShowing) selectHighlightMatch(plan.firstMatchOfResult[index]);
    else showResults(matches, versesOf, index);
  };

  /** Writes a chapter's changed verses back to the project. */
  const commit = (book: string, chapter: number, nextVerses: readonly string[]) => {
    const current = versesOf(book, chapter);
    nextVerses.forEach((text, index) => {
      if (text === current[index]) return;
      if (book === COMBINED_BOOK && chapter === COMBINED_CHAPTER) setVerseText(index + 1, text);
      else setOtherDraftVerse(book, chapter, index + 1, text);
    });
  };
  const chapterIndexOf = (book: string, chapter: number) =>
    searchedChapters.findIndex(
      (searchedChapter) => searchedChapter.book === book && searchedChapter.chapter === chapter,
    );
  const chapterOrder = (result: FindResult) => chapterIndexOf(result.book, result.chapter);

  /** Replaces the selected result and moves on to the next one, as the real Find does. */
  const replaceCurrent = () => {
    if (!currentMatch || !canEdit(currentMatch.book, currentMatch.chapter)) return;
    const { book, chapter } = currentMatch;
    const verses = versesOf(book, chapter);
    const replacement = replacementFor(currentMatch, replaceOptions);
    const nextVerses = applyReplacements(verses, [currentMatch], replaceOptions);
    commit(book, chapter, nextVerses);
    // The replaced result stays in the list, greyed, until it is undone or dismissed.
    const edits = editsOf(currentMatch, verses, replacement);
    const first = currentMatch.parts[0];
    const last = currentMatch.parts[currentMatch.parts.length - 1];
    const nextReplaced = shiftedRecords(
      [
        ...replaced,
        {
          id: newRecordId(),
          edits,
          kind: 'result',
          ref: resultRef(currentMatch),
          contextBefore: wordsBefore(verses[first.verse - 1].slice(0, first.start)),
          replacement,
          contextAfter: wordsAfter(verses[last.verse - 1].slice(last.end)),
        },
      ],
      edits,
    );
    setReplaced(nextReplaced);
    const textOf: VersesOf = (otherBook, otherChapter) =>
      otherBook === book && otherChapter === chapter
        ? nextVerses
        : versesOf(otherBook, otherChapter);
    const next = searchChapters(
      searchedChapters.map((searchedChapter) => ({
        ...searchedChapter,
        verses: textOf(searchedChapter.book, searchedChapter.chapter),
      })),
      query,
      options,
      searchKey,
    ).results.filter((result) => !isInReplacedText(result, nextReplaced));
    if (next.length === 0) {
      showProjectText();
      return;
    }
    const resumeAt = currentMatch.from + replacement.length;
    const order = chapterOrder(currentMatch);
    const nextIndex = next.findIndex(
      (result) =>
        chapterOrder(result) > order || (chapterOrder(result) === order && result.from >= resumeAt),
    );
    // The editor goes to the next result, in its chapter and book, and scrolls it into view, as
    // selecting it does. Moving it here rather than through the highlight matters: the next result
    // often takes the replaced one's place in the list, which the highlight reads as no move.
    const resumeIndex = Math.max(nextIndex, 0);
    const resumeResult = next[resumeIndex];
    showResults(next, textOf, resumeIndex, true);
    goTo({
      book: resumeResult.book,
      chapter: resumeResult.chapter,
      verse: resumeResult.parts[0].verse,
    });
  };
  replaceRef.current = replaceCurrent;

  // Replace all changes the results in chapters the user can edit, and leaves the others as they
  // are.
  const editableMatches = matches.filter((match) => canEdit(match.book, match.chapter));
  const readOnlyCount = matches.length - editableMatches.length;
  const replaceAll = () => {
    setIsConfirmingReplaceAll(false);
    if (editableMatches.length === 0) return;
    searchedChapters.forEach(({ book, chapter, verses }) => {
      const inChapter = editableMatches.filter((match) => isInChapter(match, book, chapter));
      if (inChapter.length > 0)
        commit(book, chapter, applyReplacements(verses, inChapter, replaceOptions));
    });
    // One summary at the top of the list can undo them all.
    const edits = editableMatches.flatMap((match) =>
      editsOf(match, versesOf(match.book, match.chapter), replacementFor(match, replaceOptions)),
    );
    setReplaced(
      shiftedRecords(
        [
          ...replaced,
          {
            id: newRecordId(),
            edits,
            kind: 'all',
            count: editableMatches.length,
            query,
            replaceTerm,
          },
        ],
        edits,
      ),
    );
    if (highlight?.owner === 'find') showProjectText();
    const chapters = [
      ...new Set(editableMatches.map((match) => `${match.book} ${match.chapter}`)),
    ].join(', ');
    sonner.success(STRINGS.replacedToast(editableMatches.length, chapters, readOnlyCount));
  };
  // Matches Replace all changes, by book in canonical order, for its confirmation.
  const countsByBook = PROJECT_BOOK_IDS.map((book) => ({
    book,
    count: editableMatches.filter((match) => match.book === book).length,
  })).filter(({ count }) => count > 0);

  const undoReasonOf = (record: ReplacedRecord) =>
    record.edits.every((edit) => canEdit(edit.book, edit.chapter))
      ? undefined
      : STRINGS.undoReadOnly;
  /** Puts back the text a replace changed, and takes its row out of the list. */
  const undo = (record: ReplacedRecord) => {
    const { chapters, undone } = undoneVerses(record.edits, versesOf);
    chapters.forEach(({ book, chapter, verses }) => commit(book, chapter, verses));
    setReplaced(
      shiftedRecords(
        replaced.filter((other) => other.id !== record.id),
        undone.map((edit) => ({ ...edit, before: edit.after, after: edit.before })),
      ),
    );
  };
  /** Takes a replace's row out of the list, keeping the replacement. */
  const dismiss = (record: ReplacedRecord) =>
    setReplaced(replaced.filter((other) => other.id !== record.id));

  // The list: Replace all's summaries at the top, newest first, then the results with each result
  // Replace changed greyed in its place. A replaced result in a chapter the scope no longer covers
  // is left out until the scope covers it again.
  const summaries = replaced.flatMap((record) => (record.kind === 'all' ? [record] : [])).reverse();
  const rows = [
    ...matches.map((match, index) => ({
      key: match.cardId,
      chapterIndex: chapterOrder(match),
      offset: match.from,
      content: (
        <FindResultCard
          key={match.cardId}
          verses={versesOf(match.book, match.chapter)}
          match={match}
          selection={selectionOf(match, index)}
          replacement={mode === 'replace' ? replacementFor(match, replaceOptions) : undefined}
          onSelect={select}
        />
      ),
    })),
    ...replaced.flatMap((record) => {
      if (record.kind !== 'result') return [];
      const [first] = record.edits;
      const chapterIndex = chapterIndexOf(first.book, first.chapter);
      if (chapterIndex < 0) return [];
      return [
        {
          key: record.id,
          chapterIndex,
          offset: joinedOffset(versesOf(first.book, first.chapter), first.verse, first.start),
          content: (
            <ReplacedResultRow
              key={record.id}
              record={record}
              undoReason={undoReasonOf(record)}
              onUndo={() => undo(record)}
              onDismiss={() => dismiss(record)}
            />
          ),
        },
      ];
    }),
  ].sort((one, other) => one.chapterIndex - other.chapterIndex || one.offset - other.offset);

  let replaceAllReason: string | undefined;
  if (matches.length === 0) replaceAllReason = STRINGS.replaceAllNeedsResults;
  else if (editableMatches.length === 0) replaceAllReason = STRINGS.replaceAllReadOnly;

  let emptyMessage = STRINGS.emptyQuery;
  if (isInvalidPattern) emptyMessage = STRINGS.invalidPattern;
  else if (searchedChapters.length === 0) emptyMessage = STRINGS.noTextInScope;
  else if (query.trim()) emptyMessage = STRINGS.noResults;

  return (
    <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background tw:text-foreground">
      <div className="tw:shrink-0 tw:space-y-3 tw:p-3">
        <div className="tw:flex tw:items-center tw:justify-between tw:gap-2">
          <ToggleGroup
            type="single"
            value={mode}
            onValueChange={(value) => {
              if (value === 'find' || value === 'replace') setMode(value);
            }}
            size="sm"
            variant="outline"
            className="tw:w-fit"
          >
            <ToggleGroupItem value="find" className={TOGGLE_ITEM_CLASS_NAME}>
              {STRINGS.findTab}
            </ToggleGroupItem>
            <ToggleGroupItem value="replace" className={TOGGLE_ITEM_CLASS_NAME}>
              {STRINGS.replaceTab}
            </ToggleGroupItem>
          </ToggleGroup>
          {/* The view options are about the replace preview, so they show only in Replace. */}
          {mode === 'replace' && <FindViewOptionsMenu />}
        </div>
        <div className="tw:flex tw:gap-2">
          <div className="tw:relative tw:min-w-0 tw:flex-1">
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
          <FindFiltersPopover
            options={options}
            onOptionsChange={setOptions}
            searchTextType={searchTextType}
            onSearchTextTypeChange={setSearchTextType}
          />
        </div>
        {mode === 'replace' && (
          <>
            <div className="tw:relative">
              <ArrowRight className="tw:pointer-events-none tw:absolute tw:start-2 tw:top-1/2 tw:size-4 tw:-translate-y-1/2 tw:text-muted-foreground" />
              <Input
                value={replaceTerm}
                onChange={(event) => setReplaceTerm(event.target.value)}
                placeholder={STRINGS.replacePlaceholder}
                className="tw:h-8 tw:w-full tw:ps-8 tw:font-serif"
              />
            </div>
            <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-2">
              <div className="tw:flex tw:items-center tw:gap-2">
                <Checkbox
                  id="combined-find-preserve-case"
                  checked={preserveCase}
                  onCheckedChange={(checked) => setPreserveCase(checked === true)}
                />
                <Label htmlFor="combined-find-preserve-case" className="tw:text-sm tw:font-normal">
                  {STRINGS.preserveCase}
                </Label>
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info
                        aria-hidden
                        className="tw:size-3.5 tw:cursor-default tw:text-muted-foreground"
                      />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p className="tw:max-w-xs tw:whitespace-pre-line">
                        {STRINGS.preserveCaseTooltip}
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>
              <div className="tw:flex tw:gap-2">
                <ReasonedButton
                  variant="outline"
                  size="sm"
                  onClick={() => setIsConfirmingReplaceAll(true)}
                  disabledReason={replaceAllReason}
                >
                  <ReplaceAll className="tw:size-4" />
                  {STRINGS.replaceAll}
                </ReasonedButton>
              </div>
            </div>
          </>
        )}
        <div className="tw:flex tw:min-w-0 tw:items-center tw:justify-between tw:gap-2">
          <FindScopePopover
            scope={scope}
            onScopeChange={setScope}
            location={location}
            selectedBookIds={selectedBookIds}
            onSelectedBookIdsChange={setSelectedBookIds}
          />
          {matches.length > 0 && (
            <span className="tw:shrink-0 tw:text-sm tw:text-muted-foreground tw:tabular-nums">
              {STRINGS.resultCount(matches.length)}
            </span>
          )}
        </div>
      </div>
      <div
        ref={resultsRef}
        className="tw:min-h-0 tw:flex-1 tw:space-y-2 tw:overflow-y-auto tw:px-3 tw:pb-3"
      >
        {summaries.map((record) => (
          <ReplacedSummaryRow
            key={record.id}
            record={record}
            undoReason={undoReasonOf(record)}
            onUndo={() => undo(record)}
            onDismiss={() => dismiss(record)}
          />
        ))}
        {rows.map((row) => row.content)}
        {matches.length === 0 && (
          <p className="tw:py-8 tw:text-center tw:text-sm tw:font-light tw:text-muted-foreground">
            {emptyMessage}
          </p>
        )}
      </div>
      <ConfirmReplaceAllDialog
        isOpen={isConfirmingReplaceAll}
        query={query}
        replaceTerm={replaceTerm}
        scope={scopeLabel(scope, location, selectedBookIds)}
        countsByBook={countsByBook}
        readOnlyCount={readOnlyCount}
        onConfirm={replaceAll}
        onCancel={() => setIsConfirmingReplaceAll(false)}
      />
    </div>
  );
}

/**
 * Find in an Edit menu (the editor's, or a tool's view options) brings the Find tab to the front
 * and puts the cursor in its search box, once the menu has closed and given focus back.
 */
function OpenFindFromMenus() {
  const { onMainMenuCommand, activateTab } = useCombinedEditor();
  useEffect(
    () =>
      onMainMenuCommand(OPEN_FIND_COMMAND, () => {
        activateTab(FIND_TAB_ID);
        window.setTimeout(() => {
          const search = document
            .getElementById(FIND_TAB_ID)
            ?.querySelector<HTMLInputElement>(`input[placeholder="${STRINGS.searchPlaceholder}"]`);
          search?.focus();
          search?.select();
        }, 150);
      }),
    [onMainMenuCommand, activateTab],
  );
  return undefined;
}

export const findBet: CombinedBet = {
  id: 'find',
  name: 'Find',
  description:
    'Run a search or click a result in the Find tab: every match in the chapter is marked at once, ' +
    'verses without one dim, and the selected result is emphasised; a match that runs across a ' +
    'verse boundary (try “dass wat wen happen. God wen call”) marks both verses. Previous result and Next ' +
    'result in the bar at the top of the project editor step through the results, and the tab’s ' +
    'list follows. ' +
    'Switch to Replace for a replace field and Preserve case; each result shows its change as a ' +
    'diff. The ⋮ at the end of the search row holds the view options — Layout (Arrow, Inline, ' +
    'Block), Show invisible characters (which also turns on a monospace font) and Display changes ' +
    'as — shared with the diffs ' +
    'in Comments and Version history. Replace sits in the bar over the project text, next to Previous and Next result, ' +
    'and replaces the selected result, then moves on to the next; the replaced result stays in the ' +
    'list, greyed, with Undo and ✕. Replace all, in the tab, asks for confirmation first, showing ' +
    'how many matches it changes in each book, and leaves a summary at the top of the list with ' +
    'Undo all. The filters button holds ' +
    'the real Find’s options — match content in, match boundaries, match case, whitespace ' +
    'flexibility and regex — and “Showing” picks the scope: Current chapter and Current book ' +
    'follow the editor as it moves to another chapter or book, and Choose books searches the ' +
    'chosen books’ drafted chapters (Genesis 1, Exodus 1, 1 Chronicles 29 and John 1; All books when all are ' +
    'chosen) in canonical order. Replace works in any chapter the role may edit; elsewhere it is ' +
    'disabled with the reason.',
  tabs: [
    {
      column: 'resources',
      replacesWebViewType: FIND_WEBVIEW_TYPE,
      movesAfterTabId: CHECKING_ASSISTANT_TAB_ID,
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
  overlay: <OpenFindFromMenus />,
};
