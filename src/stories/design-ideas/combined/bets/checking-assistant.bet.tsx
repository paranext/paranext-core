/**
 * The Checking Assistant bet: a Checking Assistant tab in Simple's third column that lists the
 * Assistant's questions about meaning and the Basic checks' findings for Genesis 1, after the
 * Checking Assistant (paratext-assistant) and the Basic Checks design sketch. Clicking a result
 * dims (disabled style) every other verse and shows the question under its verse in the project
 * editor; hovering a dimmed verse shows it undimmed. The question's answers, fix and Next work
 * there and in the tab alike. "Configure Basic Checks" opens the one window for checking settings,
 * where switching a check off takes its results out of the list.
 */
import {
  Button,
  Dialog,
  DialogContent,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from 'platform-bible-react';
import {
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  EllipsisVertical,
  Maximize2,
  MessageSquare,
  Play,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { CombinedBet } from '../combined-bet.model';
import {
  cardSelectionClassName,
  useCardSelection,
  useCombinedEditor,
} from '../combined-editor.context';
import { steppedIndex, useListStepper } from '../combined-list-steps';
import {
  FULL_APP_INSET_BACKDROP_CLASS_NAME,
  FULL_APP_INSET_DIALOG_CLASS_NAME,
} from '../combined-full-app-dialog';
import { FullViewHeader } from '../combined-full-view-header';
import { useIsWiderScopeExpandedOnly } from '../combined-list-scope.option';
import { bookInfo, COMBINED_BOOK_NAME, COMBINED_CHAPTER } from '../combined-text.data';
import { basicCheckName, type CheckingResult, resultRef } from './checking-assistant-results.data';
import {
  type CheckingStore,
  createCheckingStore,
  isOpenResult,
  openSetupIssues,
  useOtherCheckedChapter,
  useResultVerse,
  publishMountedCheckingStore,
  useCheckingLists,
  useCheckingState,
  waitingChecks,
} from './checking-assistant-store';
import { ConfigureBasicChecksDialog } from './checking-assistant-configure-dialog';
import {
  AnswerChip,
  CHECKING_ASSISTANT_TAB_ID,
  ResultChip,
  useCheckingSelection,
} from './checking-assistant-question-card';
import { HIGHLIGHT_MARK_CLASS_NAME } from '../combined-highlight-mark';
import { CARD_SELECTION_CLASS_NAME } from '../combined-selection';

const STRINGS = {
  tabTitle: 'Checking Assistant',
  checking: 'Checking',
  scopeChapter: `${COMBINED_BOOK_NAME} ${COMBINED_CHAPTER}`,
  scopeBook: COMBINED_BOOK_NAME,
  scopeLabel: 'Check this chapter or this book',
  notInSketch: 'Not part of this design sketch',
  feedback: 'Feedback',
  feedbackTitle: 'Not part of this design sketch: the Assistant’s own Feedback.',
  more: 'More: Guidelines',
  runAiChecks: 'Run AI checks',
  runAiChecksTitle:
    'Run AI checks. Not part of this design sketch: the Assistant’s AI checks, which need the internet. Basic checks don’t.',
  aiChapterStatus: 'AI checked today · 100 runs left',
  aiBookStatus: `${COMBINED_BOOK_NAME}: 1 of 50 chapters AI checked · None out of date`,
  configureAi: 'Configure',
  configureAiTitle:
    'Configure. Not part of this design sketch: the Assistant’s own Configure. Basic checks has its own Configure Basic Checks button.',
  basicTile: 'Basic results',
  basicTileTitle:
    'Basic check results still to answer. Paratext’s own rules for repeated words, punctuation, characters and numbering. They run on their own as you edit.',
  meaningTile: 'Meaning',
  meaningTileTitle:
    'The Assistant’s questions about meaning still to answer: accuracy, clarity, naturalness and biblical terms.',
  setupIssues: (count: number) =>
    `The Assistant found ${count === 1 ? '1 issue' : `${count} issues`} in the Basic Checks setup.`,
  reviewIssues: 'Review issues',
  hideMessage: 'Hide this message',
  setupOk: 'Basic Checks setup has no issues.',
  noChecksOn: 'No Basic checks are switched on.',
  configureBasicChecks: 'Configure Basic Checks',
  waiting: (names: string[]) =>
    `${names.length === 1 ? '1 check' : `${names.length} checks`} can’t run until you resolve the setup: ${names.join(', ')}.`,
  runAnyway: 'Run them anyway',
  runningAnyway: 'Checks are running before the setup is resolved.',
  holdAgain: 'Hold them again',
  bookSample: `Sample: only ${COMBINED_BOOK_NAME} ${COMBINED_CHAPTER} has text, so the book shows the same results as the chapter.`,
  nothingFound: 'The checks found nothing here.',
  allAnswered: 'Everything here is answered.',
  hideAnswered: 'Hide answered results',
  showAnswered: 'Show answered results in the list',
  answered: (count: number) => `Answered (${count})`,
  aiNotRunChapter: 'AI checks not run yet',
  aiNotRunBook: (name: string, chapterCount: number) =>
    `${name}: 0 of ${chapterCount} chapters AI checked`,
  meaningNotRun: '–',
  meaningNotRunTitle:
    'The AI checks have not run on this chapter yet, so the Assistant has no questions about meaning here.',
  aiNotRunMessage: (place: string) =>
    `Only the Basic checks have run on ${place}. Run the AI checks for the Assistant’s questions about meaning.`,
  bookSampleOther: (name: string, chapter: number) =>
    `Sample: only ${name} ${chapter} has text, so the book shows the same results as the chapter.`,
  ellipsis: '…',
  expand: 'Expand Checking Assistant',
  fullViewDescription: 'The Checking Assistant’s results, checking this chapter or this book.',
};

/** How many words of the verse a card shows on each side of the marked words. */
const CONTEXT_WORDS = 4;

function ResultSnippet({ text, mark }: { text: string; mark: string }) {
  const at = text.indexOf(mark);
  if (at < 0) return <span>{text}</span>;
  const before = text.slice(0, at).split(' ');
  const after = text.slice(at + mark.length).split(' ');
  const clippedBefore =
    before.length > CONTEXT_WORDS
      ? `${STRINGS.ellipsis}${before.slice(-CONTEXT_WORDS).join(' ')}`
      : before.join(' ');
  const clippedAfter =
    after.length > CONTEXT_WORDS
      ? `${after.slice(0, CONTEXT_WORDS).join(' ')}${STRINGS.ellipsis}`
      : after.join(' ');
  return (
    <span className="tw:font-serif">
      {clippedBefore}
      <mark className={`tw:rounded-sm tw:px-0.5 ${HIGHLIGHT_MARK_CLASS_NAME}`}>{mark}</mark>
      {clippedAfter}
    </span>
  );
}

function ResultCard({
  store,
  result,
  onPicked,
}: {
  store: CheckingStore;
  result: CheckingResult;
  /** In the expanded view: the result always opens, and the view closes for it. */
  onPicked?: () => void;
}) {
  const verse = useResultVerse(result);
  const state = useCheckingState(store);
  const { open, toggle } = useCheckingSelection(store);
  const selection = useCardSelection('checkingAssistant', result.id);
  // React's ref type for an element is `T | null`, so the ref starts as null.
  // eslint-disable-next-line no-null/no-null
  const ref = useRef<HTMLButtonElement>(null);
  const answer = state.answers[result.id];
  // An answered result collapses in its place the moment it is answered, until it is reopened.
  const isCollapsed =
    !isOpenResult(state, result.id) &&
    !(selection === 'active' && state.reopened.includes(result.id));
  const select = () => {
    if (onPicked) onPicked();
    else if (!isCollapsed) {
      toggle(result);
      return;
    }
    store.update((current) => ({
      ...current,
      reopened: [...current.reopened.filter((id) => id !== result.id), result.id],
    }));
    open(result);
  };

  // Keeps the active result in view when Next moves through the results. While the tab is hidden
  // this does nothing, which is fine: the list is where the user left it when they come back.
  useEffect(() => {
    if (selection === 'active') ref.current?.scrollIntoView({ block: 'nearest' });
  }, [selection]);

  return (
    <button
      ref={ref}
      type="button"
      aria-pressed={selection === 'active'}
      aria-expanded={!isCollapsed}
      onClick={select}
      className={`tw:block tw:w-full tw:space-y-1 tw:rounded-lg tw:border tw:px-2.5 tw:text-start ${selection === 'active' ? '' : 'tw:hover:bg-muted/50'} ${isCollapsed ? 'tw:py-1 tw:opacity-60' : 'tw:py-2'} ${cardSelectionClassName(selection)}`}
    >
      <span className="tw:flex tw:items-center tw:gap-2">
        <span className="tw:text-xs tw:font-medium tw:text-muted-foreground">
          {resultRef(result)}
        </span>
        <ResultChip result={result} />
        {isCollapsed ? (
          <span className="tw:min-w-0 tw:flex-1 tw:truncate tw:text-xs">{result.question}</span>
        ) : (
          <span className="tw:flex-1" />
        )}
        <AnswerChip answer={answer} />
      </span>
      {!isCollapsed && (
        <>
          <span className="tw:block tw:text-sm tw:font-medium">{result.question}</span>
          <span className="tw:line-clamp-2 tw:block tw:text-xs tw:text-muted-foreground">
            <ResultSnippet text={verse.text} mark={result.mark} />
          </span>
        </>
      )}
    </button>
  );
}

/** The status line for the Basic checks setup: one button, by state, into Configure Basic Checks. */
function SetupStatusLine({
  store,
  isClosed,
  onClose,
}: {
  store: CheckingStore;
  /** The setup-issues message was closed into the icon beside the tiles. */
  isClosed: boolean;
  onClose: () => void;
}) {
  const state = useCheckingState(store);
  const issues = openSetupIssues(state);
  const waiting = waitingChecks(state);
  const openConfigure = (section: 'issues' | 'checksToRun') =>
    store.update((current) => ({ ...current, configure: { isOpen: true, section } }));

  let line;
  if (state.enabledChecks.length === 0)
    line = (
      <>
        <span className="tw:flex tw:flex-1 tw:items-center tw:gap-2 tw:text-muted-foreground">
          <CircleAlert className="tw:size-4 tw:shrink-0" />
          {STRINGS.noChecksOn}
        </span>
        <Button variant="secondary" size="sm" onClick={() => openConfigure('checksToRun')}>
          <Settings />
          {STRINGS.configureBasicChecks}
        </Button>
      </>
    );
  else if (issues.length > 0)
    line = (
      <>
        <span className="tw:flex tw:flex-1 tw:items-center tw:gap-2">
          <CircleAlert className="tw:size-4 tw:shrink-0 tw:text-amber-600" />
          {STRINGS.setupIssues(issues.length)}
        </span>
        <Button variant="secondary" size="sm" onClick={() => openConfigure('issues')}>
          {STRINGS.reviewIssues}
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={STRINGS.hideMessage}
          title={STRINGS.hideMessage}
          onClick={onClose}
        >
          <X />
        </Button>
      </>
    );
  else
    line = (
      <>
        <span className="tw:flex tw:flex-1 tw:items-center tw:gap-2 tw:text-muted-foreground">
          <CircleCheck className="tw:size-4 tw:shrink-0" />
          {STRINGS.setupOk}
        </span>
        <Button variant="secondary" size="sm" onClick={() => openConfigure('checksToRun')}>
          <Settings />
          {STRINGS.configureBasicChecks}
        </Button>
      </>
    );

  const setRunAnyway = (isRunAnyway: boolean) =>
    store.update((current) => ({ ...current, isRunAnyway }));
  // Only the setup-issues message closes; the quiet states stay, as they hold Configure Basic Checks.
  if (isClosed && issues.length > 0) return undefined;
  return (
    // A banner across the whole tab, set apart from the result cards below it.
    <div
      className={`tw:-mx-2 tw:-mt-2 tw:space-y-1 tw:border-b tw:px-3 tw:py-2 tw:text-sm ${
        issues.length > 0 ? 'tw:bg-amber-500/10' : 'tw:bg-muted/50'
      }`}
    >
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">{line}</div>
      {waiting.length > 0 && (
        <p className="tw:text-xs tw:text-muted-foreground">
          {STRINGS.waiting(waiting.map(basicCheckName))}{' '}
          <Button
            variant="link"
            size="xs"
            className="tw:h-auto tw:p-0"
            onClick={() => setRunAnyway(true)}
          >
            {STRINGS.runAnyway}
          </Button>
        </p>
      )}
      {state.isRunAnyway && issues.length > 0 && (
        <p className="tw:text-xs tw:text-muted-foreground">
          {STRINGS.runningAnyway}{' '}
          <Button
            variant="link"
            size="xs"
            className="tw:h-auto tw:p-0"
            onClick={() => setRunAnyway(false)}
          >
            {STRINGS.holdAgain}
          </Button>
        </p>
      )}
    </div>
  );
}

function Tile({
  count,
  countText,
  label,
  title,
  isPressed,
  onClick,
  isMeaning,
}: {
  count: number;
  /** Shown instead of the count, such as "–" for checks that have not run. */
  countText?: string;
  label: string;
  title: string;
  isPressed: boolean;
  onClick: () => void;
  isMeaning?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={isPressed}
      title={title}
      onClick={onClick}
      className={`tw:flex tw:flex-1 tw:items-baseline tw:gap-2 tw:rounded-lg tw:border tw:border-s-4 tw:px-2.5 tw:py-1.5 tw:text-start ${isMeaning ? 'tw:border-s-violet-500' : 'tw:border-s-sky-500'} ${isPressed ? CARD_SELECTION_CLASS_NAME : 'tw:hover:bg-muted/50'}`}
    >
      <span className="tw:text-lg tw:font-semibold tw:tabular-nums">{countText ?? count}</span>
      <span className="tw:flex tw:items-center tw:gap-1 tw:text-xs tw:text-muted-foreground">
        {isMeaning && <Sparkles className="tw:size-3 tw:text-violet-600" />}
        {label}
      </span>
    </button>
  );
}

/**
 * The tab: its results, and the expanded view where only that view checks the book. The store is
 * the tab's, shared by both.
 */
function CheckingAssistantPanel() {
  const [store] = useState(createCheckingStore);
  const [isExpanded, setIsExpanded] = useState(false);
  useEffect(() => {
    publishMountedCheckingStore(store);
    return () => publishMountedCheckingStore(undefined);
  }, [store]);
  return (
    <>
      <CheckingResults store={store} onExpand={() => setIsExpanded(true)} />
      {isExpanded && (
        <Dialog open onOpenChange={(isOpen) => !isOpen && setIsExpanded(false)}>
          <DialogContent
            showCloseButton={false}
            className={FULL_APP_INSET_DIALOG_CLASS_NAME}
            overlayClassName={FULL_APP_INSET_BACKDROP_CLASS_NAME}
            // Only Escape, Close and ✕ close it: a click outside, such as on the title bar, leaves
            // it open.
            onInteractOutside={(event) => event.preventDefault()}
          >
            <FullViewHeader
              title={STRINGS.tabTitle}
              description={STRINGS.fullViewDescription}
              onClose={() => setIsExpanded(false)}
            />
            <div className="tw:min-h-0 tw:flex-1">
              <CheckingResults store={store} onPicked={() => setIsExpanded(false)} />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

/**
 * The results with their controls: the tab's (`onExpand`), or the expanded view's (`onPicked`).
 * Where only the expanded view has a scope, the tab checks the chapter and has an expand button in
 * the scope's place; a result picked in the expanded view closes it and opens in the text.
 */
function CheckingResults({
  store,
  onExpand,
  onPicked,
}: {
  store: CheckingStore;
  onExpand?: () => void;
  onPicked?: () => void;
}) {
  const isInFullView = !!onPicked;
  const isScopeHere = !useIsWiderScopeExpandedOnly() || isInFullView;
  const state = useCheckingState(store);
  const shownScope = isScopeHere ? state.scope : 'chapter';
  const lists = useCheckingLists(store);
  // Exodus 1 and John 1 are drafted too: in them the tab shows their Basic check results, and the
  // AI checks as not run yet. Every other chapter shows Genesis 1's, as the sample always has.
  const otherChapter = useOtherCheckedChapter();
  const otherBook = otherChapter ? bookInfo(otherChapter.book) : undefined;
  const otherPlace = otherChapter
    ? `${otherBook?.name ?? otherChapter.book} ${otherChapter.chapter}`
    : undefined;

  const { lastCardIds, forgetLastCard } = useCombinedEditor();
  const [isSetupMessageClosed, setIsSetupMessageClosed] = useState(false);
  // The chapters ("Exodus 1") whose "AI checks have not run" message was closed, as the setup
  // message stays closed: for as long as the tab is open.
  const [closedAiNotRunPlaces, setClosedAiNotRunPlaces] = useState<readonly string[]>([]);
  const setupIssueCount = openSetupIssues(state).length;

  // The last result stays marked only while the checks still find it.
  const lastCardId = lastCardIds.checkingAssistant;
  useEffect(() => {
    if (lastCardId && !lists.all.some((result) => result.id === lastCardId))
      forgetLastCard('checkingAssistant');
  }, [lists.all, lastCardId, forgetLastCard]);

  const answered = lists.shown.filter((result) => !isOpenResult(state, result.id));
  const inList = state.isAnsweredHidden
    ? lists.shown.filter((result) => isOpenResult(state, result.id))
    : lists.shown;

  // Alt+↓ and Alt+↑ open the next or previous result while none shows in the editor (its bar steps
  // them then), from the last one opened.
  const { open } = useCheckingSelection(store);
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const listRef = useRef<HTMLDivElement>(null);
  useListStepper(
    isInFullView ? `${CHECKING_ASSISTANT_TAB_ID}-expanded` : CHECKING_ASSISTANT_TAB_ID,
    () => listRef.current,
    (by) => {
      const at = inList.findIndex((result) => result.id === lastCardId);
      const index = steppedIndex(at, by, inList.length);
      if (index !== undefined) open(inList[index]);
    },
  );

  const toggleKind = (kind: CheckingResult['kind']) =>
    store.update((current) => ({
      ...current,
      kindFilter: current.kindFilter === kind ? 'all' : kind,
    }));

  return (
    <div className="tw:@container tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background tw:text-foreground">
      <div className="tw:shrink-0 tw:space-y-2 tw:border-b tw:p-2">
        {/* One set of controls in two rows: when the tab is wide enough they reorder into one row,
            with the AI checks between the scope and Feedback. As the one row narrows, "Checking"
            hides first (below @xl), then Feedback's text (below @lg), then Run AI checks' text
            (below @md); below @sm it wraps into two rows, Feedback and ⋮ staying top right. */}
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-x-1.5 tw:gap-y-2">
          {/* In two rows the scope takes what the first row has left (a zero basis), so Feedback
              and ⋮ never wrap away from the top right. */}
          <span className="tw:order-1 tw:flex tw:min-w-0 tw:flex-1 tw:basis-0 tw:items-center tw:gap-1 tw:@sm:flex-none tw:@sm:basis-auto">
            <span className="tw:truncate tw:text-sm tw:text-muted-foreground tw:@sm:hidden tw:@xl:inline">
              {STRINGS.checking}
            </span>
            {isScopeHere && (
              <Select
                value={state.scope}
                onValueChange={(scope) =>
                  store.update((current) => ({
                    ...current,
                    scope: scope === 'book' ? 'book' : 'chapter',
                  }))
                }
              >
                <SelectTrigger
                  size="sm"
                  aria-label={STRINGS.scopeLabel}
                  title={STRINGS.scopeLabel}
                  className="tw:h-7 tw:w-auto tw:min-w-0 tw:gap-1 tw:font-medium"
                >
                  <SelectValue />
                </SelectTrigger>
                {/* Stays within the viewport, scrolling inside when there is not room. */}
                <SelectContent className="tw:max-h-(--radix-select-content-available-height) tw:overflow-y-auto">
                  <SelectItem value="chapter">{otherPlace ?? STRINGS.scopeChapter}</SelectItem>
                  <SelectItem value="book">{otherBook?.name ?? STRINGS.scopeBook}</SelectItem>
                </SelectContent>
              </Select>
            )}
            {!isScopeHere && (
              <span className="tw:text-sm tw:font-medium">
                {otherPlace ?? STRINGS.scopeChapter}
              </span>
            )}
          </span>
          <span className="tw:order-3 tw:flex tw:shrink-0 tw:items-center tw:gap-1.5 tw:@sm:order-6">
            {!isScopeHere && onExpand && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={STRINGS.expand}
                title={STRINGS.expand}
                onClick={onExpand}
              >
                <Maximize2 />
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              aria-disabled
              aria-label={STRINGS.feedback}
              title={STRINGS.feedbackTitle}
            >
              <MessageSquare />
              <span className="tw:@sm:hidden tw:@lg:inline">{STRINGS.feedback}</span>
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-disabled
              aria-label={STRINGS.more}
              title={STRINGS.notInSketch}
            >
              <EllipsisVertical />
            </Button>
          </span>
          <span className="tw:order-4 tw:basis-full tw:@sm:hidden" />
          <Button
            variant="outline"
            size="sm"
            aria-disabled
            aria-label={STRINGS.runAiChecks}
            title={STRINGS.runAiChecksTitle}
            className="tw:order-5 tw:@sm:order-2"
          >
            <Play />
            <span className="tw:@sm:hidden tw:@md:inline">{STRINGS.runAiChecks}</span>
          </Button>
          <span className="tw:order-6 tw:min-w-0 tw:flex-1 tw:truncate tw:text-xs tw:text-muted-foreground tw:@sm:order-3">
            {otherChapter && shownScope === 'book' && otherBook
              ? STRINGS.aiNotRunBook(otherBook.name, otherBook.verseCounts.length)
              : undefined}
            {otherChapter && shownScope !== 'book' ? STRINGS.aiNotRunChapter : undefined}
            {!otherChapter &&
              (shownScope === 'book' ? STRINGS.aiBookStatus : STRINGS.aiChapterStatus)}
          </span>
        </div>
        <div className="tw:flex tw:items-center tw:gap-2">
          {isSetupMessageClosed && setupIssueCount > 0 && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={STRINGS.setupIssues(setupIssueCount)}
              title={STRINGS.setupIssues(setupIssueCount)}
              onClick={() => setIsSetupMessageClosed(false)}
            >
              <CircleAlert className="tw:text-amber-600" />
            </Button>
          )}
          <Tile
            count={lists.openBasicCount}
            label={STRINGS.basicTile}
            title={STRINGS.basicTileTitle}
            isPressed={state.kindFilter === 'basic'}
            onClick={() => toggleKind('basic')}
          />
          <Tile
            count={lists.openMeaningCount}
            countText={otherChapter ? STRINGS.meaningNotRun : undefined}
            label={STRINGS.meaningTile}
            title={otherChapter ? STRINGS.meaningNotRunTitle : STRINGS.meaningTileTitle}
            isPressed={state.kindFilter === 'meaning'}
            onClick={() => {
              toggleKind('meaning');
              // Where the AI checks have not run, the tile brings back their closed message.
              if (otherPlace)
                setClosedAiNotRunPlaces((places) => places.filter((place) => place !== otherPlace));
            }}
            isMeaning
          />
          <Button
            variant="ghost"
            size="icon-sm"
            aria-disabled
            aria-label={STRINGS.configureAi}
            title={STRINGS.configureAiTitle}
          >
            <Settings />
          </Button>
        </div>
      </div>
      <div ref={listRef} className="tw:min-h-0 tw:flex-1 tw:space-y-2 tw:overflow-y-auto tw:p-2">
        <SetupStatusLine
          store={store}
          isClosed={isSetupMessageClosed}
          onClose={() => setIsSetupMessageClosed(true)}
        />
        {shownScope === 'book' && (
          <p className="tw:text-xs tw:text-muted-foreground">
            {otherChapter && otherBook
              ? STRINGS.bookSampleOther(otherBook.name, otherChapter.chapter)
              : STRINGS.bookSample}
          </p>
        )}
        {otherPlace &&
          state.kindFilter !== 'basic' &&
          !closedAiNotRunPlaces.includes(otherPlace) && (
            <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:rounded-lg tw:border tw:border-s-4 tw:border-dashed tw:border-s-violet-500 tw:px-2.5 tw:py-2 tw:text-sm">
              <Sparkles className="tw:size-4 tw:shrink-0 tw:text-violet-600" />
              <span className="tw:min-w-0 tw:flex-1 tw:text-muted-foreground">
                {STRINGS.aiNotRunMessage(otherPlace)}
              </span>
              <Button variant="outline" size="sm" aria-disabled title={STRINGS.runAiChecksTitle}>
                <Play />
                {STRINGS.runAiChecks}
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={STRINGS.hideMessage}
                title={STRINGS.hideMessage}
                onClick={() => setClosedAiNotRunPlaces((places) => [...places, otherPlace])}
              >
                <X />
              </Button>
            </div>
          )}
        {inList.map((result) => (
          <ResultCard key={result.id} store={store} result={result} onPicked={onPicked} />
        ))}
        {inList.length === 0 && (
          <p className="tw:py-6 tw:text-center tw:text-sm tw:font-light tw:text-muted-foreground">
            {answered.length > 0 ? STRINGS.allAnswered : STRINGS.nothingFound}
          </p>
        )}
        {state.isAnsweredHidden && answered.length > 0 && (
          <div className="tw:space-y-2 tw:pt-1">
            <button
              type="button"
              aria-expanded={state.isAnsweredOpen}
              onClick={() =>
                store.update((current) => ({ ...current, isAnsweredOpen: !current.isAnsweredOpen }))
              }
              className="tw:flex tw:items-center tw:gap-1 tw:text-sm tw:text-muted-foreground tw:hover:text-foreground"
            >
              {state.isAnsweredOpen ? (
                <ChevronDown className="tw:size-4" />
              ) : (
                <ChevronRight className="tw:size-4" />
              )}
              {STRINGS.answered(answered.length)}
            </button>
            {state.isAnsweredOpen &&
              answered.map((result) => (
                <ResultCard key={result.id} store={store} result={result} onPicked={onPicked} />
              ))}
          </div>
        )}
        {answered.length > 0 && (
          <div className="tw:flex tw:justify-center tw:pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                store.update((current) => ({
                  ...current,
                  isAnsweredHidden: !current.isAnsweredHidden,
                }))
              }
            >
              {state.isAnsweredHidden ? STRINGS.showAnswered : STRINGS.hideAnswered}
            </Button>
          </div>
        )}
      </div>
      {!isInFullView && <ConfigureBasicChecksDialog store={store} />}
    </div>
  );
}

export const checkingAssistantBet: CombinedBet = {
  id: 'checkingAssistant',
  name: 'Checking Assistant',
  description:
    'Click a result in the Checking Assistant tab: every other verse dims and the question shows ' +
    'under its verse in the project editor; point at a dimmed verse to read it undimmed. Answer ' +
    'there or apply the fix (try “da da” in 1:4), then Next. Click the result again, or a dimmed ' +
    'verse, to go back to the project text; the result keeps a muted background. Review issues / ' +
    'Configure Basic Checks opens the settings window: switch a check off under Checks to run and ' +
    'its results leave the list.',
  tabs: [
    {
      column: 'resources',
      insertsAfterWebViewType: 'legacyCommentManager.commentListPanel',
      tab: {
        id: CHECKING_ASSISTANT_TAB_ID,
        tabTitle: STRINGS.tabTitle,
        tabIconName: 'circle-check-big',
        tabTooltip: STRINGS.tabTitle,
        content: <CheckingAssistantPanel />,
      },
    },
  ],
  initialActiveTabIds: [CHECKING_ASSISTANT_TAB_ID],
};
