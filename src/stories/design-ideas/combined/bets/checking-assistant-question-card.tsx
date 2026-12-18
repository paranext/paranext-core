/**
 * A Checking Assistant result opened in the project editor: the question shown under its verse,
 * with the answers, the fix the Assistant offers and a way on to the next result. It reads and
 * writes the tab's store, so the list in the tab follows every answer given here.
 *
 * The editor renders the annotation inside its paragraph, so everything here is phrasing content
 * (spans styled as blocks, buttons), never a `div` or `p`.
 */
import { Badge, Button } from 'platform-bible-react';
import {
  ChevronDown,
  ChevronRight,
  PencilLine,
  MessageSquarePlus,
  MessagesSquare,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react';
import { type ReactNode, useCallback, useState } from 'react';
import { requestComments, threadsOnVerse, useCommentSummaries } from '../combined-comments.store';
import { useCombinedEditor } from '../combined-editor.context';
import {
  basicCheckName,
  type CheckingResult,
  resultById,
  resultPlace,
  resultRef,
  RULE_TOPICS,
} from './checking-assistant-results.data';
import {
  type CheckingStore,
  isOpenResult,
  putBack,
  type ResultAnswer,
  useCheckingLists,
  useCheckingState,
  useResultVerse,
  withChange,
  withoutKey,
} from './checking-assistant-store';
import { BarLabelled, BarStepButton, BarTitleButton } from '../combined-project-text.component';

/** The Checking Assistant tab's id, which the Comments tab's Back button returns to. */
export const CHECKING_ASSISTANT_TAB_ID = 'combined-checking-assistant-tab';

const STRINGS = {
  whyTheAssistantAsks: 'Why the Assistant asks',
  setting: 'Setting:',
  otherTranslations: 'Other translations:',
  answers: [
    ['notSure', 'Not sure'],
    ['textIsCorrect', 'No, our text is correct'],
    ['needsChanging', 'Yes, we need to change this'],
  ] as const,
  status: {
    notSure: 'Not sure',
    textIsCorrect: 'Text is correct',
    needsChanging: 'Needs changing',
  } satisfies Record<ResultAnswer, string>,
  onlyHere: 'No, only here',
  onlyHereDone: 'Only here. Your rules are unchanged.',
  close: 'Close',
  edit: 'Edit',
  editTitle: (reference: string) => `Edit ${reference} in the project text`,
  changed: 'Changed in your text.',
  changedCleared: 'Changed in your text. This result is cleared.',
  allowedCleared: 'Allowed everywhere. This result is cleared.',
  gone: 'This result is no longer in the list: its check is switched off or waiting.',
  undo: 'Undo',
  putBack: 'Put back',
  next: 'Next result',
  // Previous and Next wrap around, so they are disabled only when nothing else is left.
  noOtherResults: 'No other results left to answer',
  previous: 'Previous result',
  insertComment: 'Insert comment',
  showComments: (count: number) => `Show comments (${count})`,
  returnLabel: 'Checking Assistant',
  title: (source: string) => `${source} Check:`,
  toAnswer: (count: number) => `${count} to answer`,
};

/** The chip naming who found a result: the Basic check, or the Assistant's meaning lens. */
export function ResultChip({ result }: { result: CheckingResult }) {
  if (result.kind === 'basic')
    return (
      <Badge variant="outline" className="tw:font-normal">
        {basicCheckName(result.check)}
      </Badge>
    );
  return (
    <Badge
      variant="outline"
      className="tw:gap-1 tw:border-violet-300 tw:font-normal tw:text-violet-700 tw:dark:border-violet-700 tw:dark:text-violet-300"
    >
      <Sparkles className="tw:size-3" />
      {result.lens}
    </Badge>
  );
}

export function AnswerChip({ answer }: { answer: ResultAnswer | undefined }) {
  if (!answer) return undefined;
  return (
    <Badge variant={answer === 'notSure' ? 'muted' : 'secondary'} className="tw:font-normal">
      {STRINGS.status[answer]}
    </Badge>
  );
}

/**
 * Opens a result in the project editor, or toggles it closed when it is already open. A result
 * whose card was closed opens its card again instead.
 */
export function useCheckingSelection(store: CheckingStore) {
  const { focus, showFocus, showProjectText } = useCombinedEditor();
  const open = useCallback(
    (result: CheckingResult) =>
      showFocus({
        owner: 'checkingAssistant',
        cardId: result.id,
        place: resultPlace(result),
        range: { start: result.verse, end: result.verse },
        marks: [{ verse: result.verse, text: result.mark }],
        annotation: <CheckingQuestionCard store={store} resultId={result.id} />,
        toolbar: <CheckingResultToolbar store={store} result={result} />,
        isUndimmedOnHover: true,
        endsOnClick: 'outsideRange',
      }),
    [showFocus, store],
  );
  const toggle = useCallback(
    (result: CheckingResult) => {
      if (
        focus?.owner === 'checkingAssistant' &&
        focus.cardId === result.id &&
        !focus.isAnnotationHidden
      )
        showProjectText();
      else open(result);
    },
    [focus, open, showProjectText],
  );
  return { open, toggle };
}

/** The open results before and after one result, in the list's order, wrapping around. */
function useResultNavigation(store: CheckingStore, result: CheckingResult) {
  const state = useCheckingState(store);
  const lists = useCheckingLists(store);
  const others = lists.shown.filter(
    (candidate) => candidate.id !== result.id && isOpenResult(state, candidate.id),
  );
  const order = (candidate: CheckingResult) => lists.all.indexOf(candidate);
  const at = order(result);
  return {
    toAnswer: others.length + (isOpenResult(state, result.id) ? 1 : 0),
    next: others.find((candidate) => order(candidate) > at) ?? others[0],
    previous: others.findLast((candidate) => order(candidate) < at) ?? others[others.length - 1],
  };
}

/**
 * The editor's bar while a result is open: its check, how many are left to answer, then Previous
 * and Next.
 */
function CheckingResultToolbar({
  store,
  result,
}: {
  store: CheckingStore;
  result: CheckingResult;
}) {
  const { open } = useCheckingSelection(store);
  const { toAnswer, next, previous } = useResultNavigation(store, result);
  const source = result.kind === 'basic' ? basicCheckName(result.check) : result.lens;
  return (
    <>
      <BarTitleButton
        tab={{ tabId: CHECKING_ASSISTANT_TAB_ID, label: 'Checking Assistant' }}
        className="tw:text-sm tw:font-medium"
      >
        <BarLabelled label={STRINGS.title(source)}>{resultRef(result)}</BarLabelled>
      </BarTitleButton>
      <span className="tw:shrink-0 tw:text-xs tw:text-muted-foreground tw:tabular-nums">
        {STRINGS.toAnswer(toAnswer)}
      </span>
      <BarStepButton
        direction="previous"
        label={STRINGS.previous}
        isDisabled={!previous}
        disabledReason={STRINGS.noOtherResults}
        onClick={() => previous && open(previous)}
        list={CHECKING_ASSISTANT_TAB_ID}
      />
      <BarStepButton
        direction="next"
        label={STRINGS.next}
        isDisabled={!next}
        disabledReason={STRINGS.noOtherResults}
        onClick={() => next && open(next)}
        list={CHECKING_ASSISTANT_TAB_ID}
      />
    </>
  );
}

/**
 * Puts the selection into a verse of the project text the question is shown in, for "Edit". The
 * prototype's project text is not editable, so a caret would not show: the verse's words are
 * selected instead (after its number), which reads as "edit here".
 */
function placeSelectionInVerse(from: Element, verse: number) {
  // The question is drawn among the chapter's verses, so its nearest such container is the chapter.
  const verseElement = from
    .closest('div:has(> [data-verse])')
    ?.querySelector(`:scope > [data-verse="${verse}"]`);
  const selection = window.getSelection();
  if (!verseElement || !selection) return;
  const range = document.createRange();
  range.selectNodeContents(verseElement);
  const verseNumber = verseElement.querySelector(':scope > sup');
  if (verseNumber) range.setStartAfter(verseNumber);
  selection.removeAllRanges();
  selection.addRange(range);
  verseElement.scrollIntoView({ block: 'nearest' });
}

function Block({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={`tw:block ${className ?? ''}`}>{children}</span>;
}

export function CheckingQuestionCard({
  store,
  resultId,
}: {
  store: CheckingStore;
  resultId: string;
}) {
  const { hideFocusAnnotation } = useCombinedEditor();
  const state = useCheckingState(store);
  const lists = useCheckingLists(store);
  const [isWhyOpen, setIsWhyOpen] = useState(false);
  const commentSummaries = useCommentSummaries();
  const { open } = useCheckingSelection(store);
  const result = resultById(resultId);
  const resultVerse = useResultVerse(result);
  if (!result) return undefined;

  const answer = state.answers[result.id];
  const isListed = lists.all.some((listed) => listed.id === result.id);
  const appliedFix = state.appliedFixes[result.id];
  const verseText = resultVerse.text;
  const setVerseText = resultVerse.setText;
  const fix = result.kind === 'basic' ? result.fix : result.suggestion;
  const canApplyFix = !!fix && verseText.includes(fix.from);
  // The comments are all in Genesis 1.
  const commentCount = resultPlace(result)
    ? 0
    : threadsOnVerse(commentSummaries, 1, result.verse).length;
  // The Comments tab's Back button brings this result back open in the editor.
  const returnTo = {
    tabId: CHECKING_ASSISTANT_TAB_ID,
    label: STRINGS.returnLabel,
    onReturn: () => open(result),
  };

  const setAnswer = (value: ResultAnswer) =>
    store.update((current) => {
      const answers = withoutKey(current.answers, result.id);
      return {
        ...current,
        onlyHere: withoutKey(current.onlyHere, result.id),
        reopened: current.reopened.filter((id) => id !== result.id),
        answers:
          current.answers[result.id] === value ? answers : { ...answers, [result.id]: value },
      };
    });
  const applyFix = () => {
    if (!fix) return;
    setVerseText(result.verse, verseText.replace(fix.from, fix.to));
    store.update((current) => ({
      ...current,
      answers: { ...current.answers, [result.id]: 'needsChanging' },
      appliedFixes: {
        ...current.appliedFixes,
        [result.id]: { verse: result.verse, before: verseText },
      },
    }));
  };
  const undoFix = () => {
    if (!appliedFix) return;
    setVerseText(appliedFix.verse, appliedFix.before);
    store.update((current) => ({
      ...current,
      appliedFixes: withoutKey(current.appliedFixes, result.id),
      answers: withoutKey(current.answers, result.id),
    }));
  };
  const allowEverywhere = () => {
    if (result.kind !== 'basic') return;
    store.update((current) => ({
      ...current,
      allowed: [...current.allowed, result.allow.key],
      answers: { ...current.answers, [result.id]: 'textIsCorrect' },
      ...withChange(current, result.allow.change, { kind: 'allow', key: result.allow.key }),
    }));
  };
  const putBackAllow = () =>
    store.update((current) => {
      const change = current.changes.find(
        (entry) =>
          !entry.isPutBack &&
          entry.undo.kind === 'allow' &&
          result.kind === 'basic' &&
          entry.undo.key === result.allow.key,
      );
      return change ? putBack(current, change.id) : current;
    });
  const openSetting = () =>
    result.kind === 'basic' &&
    store.update((current) => ({
      ...current,
      configure: { isOpen: true, section: result.topic },
    }));

  let body: ReactNode;
  if (!isListed) {
    const isAllowed = result.kind === 'basic' && state.allowed.includes(result.allow.key);
    let cleared = STRINGS.gone;
    if (appliedFix) cleared = STRINGS.changedCleared;
    else if (isAllowed) cleared = STRINGS.allowedCleared;
    body = (
      <Block className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:text-muted-foreground">
        <span>{cleared}</span>
        {appliedFix && (
          <Button variant="outline" size="sm" onClick={undoFix}>
            <Undo2 />
            {STRINGS.undo}
          </Button>
        )}
        {!appliedFix && isAllowed && (
          <Button variant="outline" size="sm" onClick={putBackAllow}>
            <Undo2 />
            {STRINGS.putBack}
          </Button>
        )}
      </Block>
    );
  } else {
    body = (
      <>
        {result.kind === 'basic' ? (
          <Block>
            <button
              type="button"
              aria-expanded={isWhyOpen}
              onClick={() => setIsWhyOpen(!isWhyOpen)}
              className="tw:inline-flex tw:items-center tw:gap-1 tw:text-xs tw:text-muted-foreground tw:hover:text-foreground"
            >
              {isWhyOpen ? (
                <ChevronDown className="tw:size-3" />
              ) : (
                <ChevronRight className="tw:size-3" />
              )}
              {STRINGS.whyTheAssistantAsks}
            </button>
            {isWhyOpen && (
              <Block className="tw:mt-1 tw:space-y-1 tw:ps-4 tw:text-xs">
                <Block>{result.why}</Block>
                <Block className="tw:text-muted-foreground">
                  {STRINGS.setting}{' '}
                  <Button
                    variant="link"
                    size="xs"
                    className="tw:h-auto tw:p-0"
                    onClick={openSetting}
                  >
                    {RULE_TOPICS.find((topic) => topic.id === result.topic)?.title}
                  </Button>
                </Block>
              </Block>
            )}
          </Block>
        ) : (
          <Block className="tw:space-y-1 tw:text-xs">
            <Block>{result.detail}</Block>
            <Block className="tw:text-muted-foreground">
              {STRINGS.otherTranslations} {result.others}
            </Block>
          </Block>
        )}
        <Block className="tw:flex tw:flex-wrap tw:gap-1.5">
          {STRINGS.answers.map(([value, label]) => (
            <Button
              key={value}
              size="sm"
              variant="outline"
              aria-pressed={answer === value}
              className={answer === value ? 'tw:bg-primary/20 tw:hover:bg-primary/20' : ''}
              onClick={() => setAnswer(value)}
            >
              {label}
            </Button>
          ))}
        </Block>
        {answer === 'needsChanging' && (
          <Block className="tw:flex tw:flex-wrap tw:items-center tw:gap-2">
            {!appliedFix &&
              (canApplyFix && fix ? (
                <Button size="sm" onClick={applyFix}>
                  {fix.label}
                </Button>
              ) : (
                <Button
                  size="sm"
                  title={STRINGS.editTitle(resultRef(result))}
                  onClick={(event) => placeSelectionInVerse(event.currentTarget, result.verse)}
                >
                  <PencilLine />
                  {STRINGS.edit}
                </Button>
              ))}
            {commentCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  requestComments({ kind: 'show', chapter: 1, verse: result.verse, returnTo })
                }
              >
                <MessagesSquare />
                {STRINGS.showComments(commentCount)}
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                // The dialog opens over the editor; closing it leaves this result open.
                requestComments({
                  kind: 'dialog',
                  isNew: true,
                  chapter: 1,
                  verse: result.verse,
                  anchorText: result.mark,
                  draft: result.question,
                })
              }
            >
              <MessageSquarePlus />
              {STRINGS.insertComment}
            </Button>
          </Block>
        )}
        {appliedFix && (
          <Block className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:text-muted-foreground">
            <span>{STRINGS.changed}</span>
            <Button variant="outline" size="sm" onClick={undoFix}>
              <Undo2 />
              {STRINGS.undo}
            </Button>
          </Block>
        )}
        {answer === 'textIsCorrect' && result.kind === 'basic' && (
          <Block className="tw:space-y-1.5 tw:rounded-lg tw:bg-muted/60 tw:p-2">
            <Block className="tw:text-xs tw:font-medium">
              {state.onlyHere[result.id] ? STRINGS.onlyHereDone : result.allow.ask}
            </Block>
            <Block className="tw:flex tw:flex-wrap tw:gap-1.5">
              <Button
                size="sm"
                variant="outline"
                aria-pressed={!!state.onlyHere[result.id]}
                className={
                  state.onlyHere[result.id] ? 'tw:bg-primary/20 tw:hover:bg-primary/20' : ''
                }
                onClick={() =>
                  store.update((current) => ({
                    ...current,
                    onlyHere: { ...current.onlyHere, [result.id]: !current.onlyHere[result.id] },
                  }))
                }
              >
                {STRINGS.onlyHere}
              </Button>
              <Button size="sm" variant="outline" onClick={allowEverywhere}>
                {result.allow.label}
              </Button>
            </Block>
          </Block>
        )}
      </>
    );
  }

  return (
    <span className="tw:block tw:space-y-2 tw:rounded-xl tw:border tw:bg-card tw:p-3 tw:text-card-foreground tw:shadow-sm">
      <Block className="tw:flex tw:items-center tw:gap-2">
        <span className="tw:text-xs tw:font-medium tw:text-muted-foreground">
          {resultRef(result)}
        </span>
        <ResultChip result={result} />
        <span className="tw:flex-1" />
        <AnswerChip answer={answer} />
        <Button
          variant="ghost"
          size="icon-sm"
          className="tw:-my-1 tw:-me-1"
          aria-label={STRINGS.close}
          title={STRINGS.close}
          onClick={hideFocusAnnotation}
        >
          <X />
        </Button>
      </Block>
      <Block className="tw:font-medium">{result.question}</Block>
      {body}
    </span>
  );
}
