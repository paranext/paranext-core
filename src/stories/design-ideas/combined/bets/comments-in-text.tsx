/**
 * A comment thread shown inside the project text, under its verse, as the Checking Assistant shows
 * its question: the thread's header with "Open" (moves it to the comment window) and a close button
 * back to the project text, every comment (a conflict's choice in the first), a reply box with
 * Assign to and Save / Save and resolve, and Previous / Next comment through the Comments list. The
 * anchored words are not quoted again (the text above shows them); when the verse has changed since
 * the comment was made, "Show original text" reveals them as they were.
 */
import { Button, Textarea } from 'platform-bible-react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { useState } from 'react';
import { useCombinedEditor } from '../combined-editor.context';
import { canResolve, hasVerseChanged, tagOf } from './comments-data';
import { useCommentsLive } from './comments-live.store';
import {
  AnchorContext,
  AssignSelect,
  CommentRows,
  ConflictBody,
  SaveSplit,
  ThreadHeader,
} from './comments-thread';
import { WARNING_BORDER } from './comments-window';

const STRINGS = {
  open: 'Open',
  openTooltip: 'Open in the comment window',
  backToProjectText: 'Back to project text',
  comment: 'Comment',
  cancel: 'Cancel',
  alreadyResolved: 'This comment is already resolved.',
  restricted: (tag: string) => `Only the comment’s creator can resolve a “${tag}” comment.`,
  showOriginal: 'Show original text',
  originalText: 'Original text:',
  originalTooltip: 'The verse has changed since this comment was made',
  previous: 'Previous comment',
  next: 'Next comment',
  position: (at: number, count: number) => `${at} of ${count}`,
};

export function InTextThreadCard({ threadId }: { threadId: string }) {
  const { verses, showProjectText } = useCombinedEditor();
  const live = useCommentsLive();
  // Which thread's original text is shown; each thread starts with it hidden.
  const [originalShownFor, setOriginalShownFor] = useState<string>();
  const thread = live?.threads.find((candidate) => candidate.id === threadId);
  if (!live || !thread) return undefined;
  const { actions } = live;
  const draft = live.drafts[thread.id];
  const isResolved = thread.status === 'Resolved';
  const hasReply = !isResolved || !!draft;
  const hasText = !!draft?.text.trim();
  /** An unsent reply holds the thread here: everything that would leave it is disabled. */
  const isHeld = hasText;
  let resolveReason: string | undefined;
  if (isResolved) resolveReason = STRINGS.alreadyResolved;
  else if (!canResolve(thread)) resolveReason = STRINGS.restricted(tagOf(thread.tagId).name);
  const isOriginalShown = originalShownFor === thread.id;

  // Previous and Next follow the Comments list's order and filter, wrapping around; a thread the
  // filter no longer lists (just resolved, say) steps to the list's ends.
  const { listedIds } = live;
  const at = listedIds.indexOf(thread.id);
  const others = listedIds.filter((id) => id !== thread.id);
  const step = (by: 1 | -1) => {
    let index: number;
    if (at >= 0) index = (at + by + listedIds.length) % listedIds.length;
    else index = by === 1 ? 0 : listedIds.length - 1;
    const target = live.threads.find((candidate) => candidate.id === listedIds[index]);
    if (target) actions.select(target);
  };

  return (
    <div className="tw:space-y-3 tw:rounded-xl tw:border tw:bg-card tw:p-3 tw:text-card-foreground tw:shadow-sm">
      {/* On top, so the buttons stay put while threads of different heights are stepped through. */}
      <div className="tw:flex tw:items-center tw:gap-2 tw:border-b tw:pb-2">
        <Button
          variant="outline"
          size="sm"
          disabled={isHeld || others.length === 0}
          onClick={() => step(-1)}
        >
          <ArrowLeft />
          {STRINGS.previous}
        </Button>
        <span className="tw:flex-1" />
        {at >= 0 && (
          <span className="tw:text-xs tw:text-muted-foreground">
            {STRINGS.position(at + 1, listedIds.length)}
          </span>
        )}
        <Button
          variant="outline"
          size="sm"
          disabled={isHeld || others.length === 0}
          onClick={() => step(1)}
        >
          {STRINGS.next}
          <ArrowRight />
        </Button>
      </div>
      <ThreadHeader thread={thread} isContextShown={false}>
        <span className="tw:ms-auto tw:inline-flex tw:shrink-0 tw:items-center tw:gap-1">
          <button
            type="button"
            title={STRINGS.openTooltip}
            disabled={isHeld}
            className="tw:text-sm tw:text-primary tw:underline tw:underline-offset-2 tw:disabled:pointer-events-none tw:disabled:opacity-50"
            onClick={() => actions.popOut(thread)}
          >
            {STRINGS.open}
          </button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={STRINGS.backToProjectText}
            title={STRINGS.backToProjectText}
            disabled={isHeld}
            onClick={showProjectText}
          >
            <X />
          </Button>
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
            className={`tw:min-h-16 tw:bg-background tw:text-sm ${isHeld ? WARNING_BORDER : ''}`}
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
