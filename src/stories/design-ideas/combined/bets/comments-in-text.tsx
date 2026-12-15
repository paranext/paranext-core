/**
 * Comments inside the project text, under their verse, as the Checking Assistant shows its
 * question.
 *
 * - A thread: its header with "Open" (moves it to the thread dialog), every comment (a conflict's
 *   choice in the first), and a reply box with Assign to and Save and resolve / Save. The anchored
 *   words are not quoted again (the text above shows them); when the verse has changed since the
 *   comment was made, "Show original text" reveals them as they were.
 * - A new comment: its tag, a comment box, Assign to, Cancel and Save.
 *
 * Previous / Next comment, and the way back to the project text, are in the bar the project editor
 * draws above the text while the focus shows ({@link ThreadStepper}, {@link NewCommentTitle}).
 */
import { Button, Textarea } from 'platform-bible-react';
import { X } from 'lucide-react';
import { useState } from 'react';
import { useCombinedEditor } from '../combined-editor.context';
import {
  canResolve,
  hasOwnText,
  hasVerseChanged,
  ME,
  PROJECT,
  refLabel,
  tagChangeReason,
  tagOf,
} from './comments-data';
import { useCommentsLive } from './comments-live.store';
import {
  AnchorContext,
  AssignSelect,
  CommentRows,
  ConflictBody,
  SaveSplit,
  TagIcon,
  TagIconPicker,
  ThreadHeader,
  ThreadIcon,
  WARNING_BORDER,
  WithReason,
} from './comments-thread';
import { BarStepButton, BarTitleButton } from '../combined-project-text.component';

/** The Comments tab, which the editor bar's title brings forward. */
const COMMENTS_TAB = { tabId: 'combined-comments-tab', label: 'Comments' };

const STRINGS = {
  open: 'Open',
  close: 'Close',
  openTooltip: 'Open the thread in a dialog',
  comment: 'Comment',
  cancel: 'Cancel',
  alreadyResolved: 'This comment is already resolved.',
  conflictResolve: 'A conflict is resolved by choosing which change to keep.',
  restricted: (tag: string) => `Only the comment’s creator can resolve a “${tag}” comment.`,
  showOriginal: 'Show original text',
  originalText: 'Original text:',
  originalTooltip: 'The verse has changed since this comment was made',
  previous: 'Previous comment',
  next: 'Next comment',
  position: (at: number, count: number) => `${at} of ${count}`,
  newComment: (chapter: number, verse: number) =>
    `New comment — ${PROJECT} ${refLabel(chapter, verse)}`,
  emptyNew: 'Type a comment first.',
  replyPending: 'Save or clear your reply first.',
  noOtherComments: 'No other comments in this list.',
};

/** The editor bar's controls while a thread shows: Previous / "n of m" / Next comment. */
export function ThreadStepper({ threadId }: { threadId: string }) {
  const live = useCommentsLive();
  if (!live) return undefined;
  const { listedIds, actions } = live;
  // Previous and Next follow the Comments list's order and filter, wrapping around; a thread the
  // filter no longer lists (just resolved, say) steps to the list's ends.
  const at = listedIds.indexOf(threadId);
  let disabledReason: string | undefined;
  if (live.isReplyPending) disabledReason = STRINGS.replyPending;
  else if (listedIds.every((id) => id === threadId)) disabledReason = STRINGS.noOtherComments;
  const isDisabled = !!disabledReason;
  const step = (by: 1 | -1) => {
    let index: number;
    if (at >= 0) index = (at + by + listedIds.length) % listedIds.length;
    else index = by === 1 ? 0 : listedIds.length - 1;
    const target = live.threads.find((candidate) => candidate.id === listedIds[index]);
    if (target) actions.select(target);
  };
  return (
    <>
      <BarTitleButton
        tab={COMMENTS_TAB}
        className="tw:text-xs tw:text-muted-foreground tw:tabular-nums"
      >
        {at >= 0 && STRINGS.position(at + 1, listedIds.length)}
      </BarTitleButton>
      <BarStepButton
        direction="previous"
        label={STRINGS.previous}
        isDisabled={isDisabled}
        disabledReason={disabledReason}
        onClick={() => step(-1)}
      />
      <BarStepButton
        direction="next"
        label={STRINGS.next}
        isDisabled={isDisabled}
        disabledReason={disabledReason}
        onClick={() => step(1)}
      />
    </>
  );
}

/** The editor bar's title while a new comment is written. */
export function NewCommentTitle({ chapter, verse }: { chapter: number; verse: number }) {
  return (
    <BarTitleButton tab={COMMENTS_TAB} className="tw:text-sm tw:font-medium">
      {STRINGS.newComment(chapter, verse)}
    </BarTitleButton>
  );
}

/**
 * A new comment under its verse, its words marked in the text above: its icon, which picks the tag
 * (a tag's template fills an untouched box), the comment, Assign to, Cancel and Save / Save and
 * resolve.
 */
export function InTextNewCommentCard() {
  const live = useCommentsLive();
  const newComment = live?.newComment;
  if (!live || !newComment) return undefined;
  const { actions } = live;
  const { text, tagId, assign } = newComment;
  const hasText = !!text.trim() && text.trim() !== tagOf(tagId).template.trim();
  const emptyReason = hasText ? undefined : STRINGS.emptyNew;
  const pickTag = (next: number) => {
    const isUntouched = !text.trim() || text.trim() === tagOf(tagId).template.trim();
    actions.setNewComment(
      isUntouched ? { tagId: next, text: tagOf(next).template } : { tagId: next },
    );
  };
  return (
    <div className="tw:@container tw:space-y-2 tw:rounded-xl tw:border tw:bg-card tw:p-3 tw:text-card-foreground tw:shadow-sm">
      <div className="tw:flex tw:items-center tw:gap-2 tw:text-sm">
        <TagIconPicker icon={<TagIcon tag={tagOf(tagId)} />} onPick={pickTag} />
        <span className="tw:font-medium">
          {refLabel(newComment.anchor.chapter, newComment.anchor.verse)}
        </span>
        <span className="tw:ms-auto tw:text-xs tw:text-muted-foreground">{ME}</span>
      </div>
      <Textarea
        aria-label={STRINGS.comment}
        className={`tw:min-h-16 tw:bg-background tw:text-sm ${hasText ? WARNING_BORDER : ''}`}
        // A new comment's box takes the typing at once, as the card opens for it.
        autoFocus
        value={text}
        onChange={(event) => actions.setNewComment({ text: event.target.value })}
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.altKey) && event.key === 'Enter' && hasText) {
            event.preventDefault();
            actions.saveNew(false);
          }
        }}
      />
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:text-sm">
        <AssignSelect
          isLabelHiddenWhenNarrow
          id="comments-in-text-new-assign"
          value={assign}
          onChange={(next) => actions.setNewComment({ assign: next })}
          isSmall
        />
        <div className="tw:ms-auto tw:flex tw:shrink-0 tw:items-center tw:gap-2">
          <Button variant="outline" size="sm" className="tw:h-7" onClick={actions.cancelNew}>
            {STRINGS.cancel}
          </Button>
          <SaveSplit
            isSmall
            isResolveFirst={false}
            saveReason={emptyReason}
            resolveReason={emptyReason}
            onSave={() => actions.saveNew(false)}
            onSaveResolve={() => actions.saveNew(true)}
          />
        </div>
      </div>
    </div>
  );
}

export function InTextThreadCard({ threadId }: { threadId: string }) {
  const { verses, hideFocusAnnotation } = useCombinedEditor();
  const live = useCommentsLive();
  // Which thread's original text is shown; each thread starts with it hidden.
  const [originalShownFor, setOriginalShownFor] = useState<string>();
  const thread = live?.threads.find((candidate) => candidate.id === threadId);
  if (!live || !thread) return undefined;
  const { actions } = live;
  const draft = live.drafts[thread.id];
  const isResolved = thread.status === 'Resolved';
  const hasReply = !isResolved || !!draft;
  const hasText = hasOwnText(draft?.text, draft?.tagId);
  /** An unsent reply or an edit holds the thread here: Open is disabled. */
  const isHeld = hasText || !!live.edit;
  let resolveReason: string | undefined;
  if (isResolved) resolveReason = STRINGS.alreadyResolved;
  else if (thread.type === 'Conflict') resolveReason = STRINGS.conflictResolve;
  else if (!canResolve(thread)) resolveReason = STRINGS.restricted(tagOf(thread.tagId).name);
  const isOriginalShown = originalShownFor === thread.id;
  /** Picking a tag for the reply puts its template in an untouched reply box. */
  const pickReplyTag = (next: number) => {
    const text = draft?.text ?? '';
    const oldTemplate = tagOf(draft?.tagId ?? thread.tagId).template.trim();
    const isUntouched = !text.trim() || text.trim() === oldTemplate;
    actions.setDraft(thread.id, {
      ...draft,
      text: isUntouched ? tagOf(next).template : text,
      tagId: next,
    });
  };

  return (
    <div className="tw:@container tw:space-y-3 tw:rounded-xl tw:border tw:bg-card tw:p-3 tw:text-card-foreground tw:shadow-sm">
      <ThreadHeader
        isCompact
        thread={thread}
        isContextShown={false}
        icon={
          <TagIconPicker
            icon={
              draft?.tagId !== undefined ? (
                <TagIcon tag={tagOf(draft.tagId)} />
              ) : (
                <ThreadIcon thread={thread} />
              )
            }
            reason={tagChangeReason(thread)}
            onPick={pickReplyTag}
            readState={{
              isRead: thread.isRead,
              onToggle: () => actions.setRead(thread.id, !thread.isRead),
            }}
          />
        }
      >
        <span className="tw:ms-auto tw:inline-flex tw:shrink-0 tw:items-center tw:gap-1">
          <WithReason reason={isHeld ? STRINGS.replyPending : undefined}>
            <button
              type="button"
              title={STRINGS.openTooltip}
              disabled={isHeld}
              className="tw:text-sm tw:text-primary tw:underline tw:underline-offset-2 tw:disabled:pointer-events-none tw:disabled:opacity-50"
              onClick={() => actions.popOut(thread)}
            >
              {STRINGS.open}
            </button>
          </WithReason>
          <WithReason reason={isHeld ? STRINGS.replyPending : undefined}>
            <Button
              variant="ghost"
              size="icon"
              className="tw:size-6"
              aria-label={STRINGS.close}
              title={STRINGS.close}
              disabled={isHeld}
              onClick={hideFocusAnnotation}
            >
              <X className="tw:size-4" />
            </Button>
          </WithReason>
        </span>
      </ThreadHeader>
      {hasVerseChanged(thread, verses) &&
        (isOriginalShown ? (
          <div className="tw:space-y-0.5">
            <p className="tw:text-xs tw:text-muted-foreground">{STRINGS.originalText}</p>
            <AnchorContext
              before={thread.contextBefore}
              text={thread.selectedText}
              after={thread.contextAfter}
            />
          </div>
        ) : (
          <Button
            variant="link"
            size="sm"
            className="tw:h-auto tw:p-0 tw:text-xs"
            title={STRINGS.originalTooltip}
            onClick={() => setOriginalShownFor(thread.id)}
          >
            {STRINGS.showOriginal}
          </Button>
        ))}
      <CommentRows
        editor="plain"
        thread={thread}
        hasAuthorColumn
        conflictBody={
          thread.type === 'Conflict' ? (
            <ConflictBody
              thread={thread}
              isSideBySide
              onSaveChoice={(choice) => actions.saveChoice(thread.id, choice)}
              onReopen={() => actions.reopen(thread.id)}
            />
          ) : undefined
        }
      />
      {hasReply && (
        <div className="tw:space-y-2 tw:border-t tw:pt-2">
          <Textarea
            aria-label={STRINGS.comment}
            className={`tw:min-h-16 tw:bg-background tw:text-sm ${hasText ? WARNING_BORDER : ''}`}
            value={draft?.text ?? ''}
            onChange={(event) =>
              actions.setDraft(thread.id, { ...draft, text: event.target.value })
            }
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.altKey) && event.key === 'Enter') {
                event.preventDefault();
                actions.saveReply(thread, false);
              }
            }}
          />
          <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:text-sm">
            <AssignSelect
              isLabelHiddenWhenNarrow
              id={`comments-in-text-assign-${thread.id}`}
              value={draft?.assign ?? thread.assignedUser}
              onChange={(assign) =>
                actions.setDraft(thread.id, { text: draft?.text ?? '', assign })
              }
              isSmall
            />
            <div className="tw:ms-auto tw:flex tw:shrink-0 tw:items-center tw:gap-2">
              {hasText && (
                <Button
                  variant="outline"
                  size="sm"
                  className="tw:h-7"
                  onClick={() => actions.setDraft(thread.id, undefined)}
                >
                  {STRINGS.cancel}
                </Button>
              )}
              <SaveSplit
                isSmall
                resolveReason={resolveReason}
                onSave={() => actions.saveReply(thread, false)}
                onSaveResolve={() => actions.saveReply(thread, true)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
