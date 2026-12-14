/**
 * A comment thread shown inside the project text, under its verse, as the Checking Assistant shows
 * its question: the thread's header with "Open" (moves it to the comment window) and a close button
 * back to the project text, every comment (a conflict's choice in the first), and a reply box with
 * Assign to and Save / Save and resolve.
 */
import { Button, Textarea } from 'platform-bible-react';
import { X } from 'lucide-react';
import { useCombinedEditor } from '../combined-editor.context';
import { canResolve, tagOf } from './comments-data';
import { useCommentsLive } from './comments-live.store';
import {
  AssignSelect,
  CommentRows,
  ConflictBody,
  SaveSplit,
  ThreadHeader,
} from './comments-thread';

const STRINGS = {
  open: 'Open',
  openTooltip: 'Open in the comment window',
  backToProjectText: 'Back to project text',
  comment: 'Comment',
  cancel: 'Cancel',
  alreadyResolved: 'This comment is already resolved.',
  restricted: (tag: string) => `Only the comment’s creator can resolve a “${tag}” comment.`,
};

export function InTextThreadCard({ threadId }: { threadId: string }) {
  const { showProjectText } = useCombinedEditor();
  const live = useCommentsLive();
  const thread = live?.threads.find((candidate) => candidate.id === threadId);
  if (!live || !thread) return undefined;
  const { actions } = live;
  const draft = live.drafts[thread.id];
  const isResolved = thread.status === 'Resolved';
  const hasReply = !isResolved || !!draft;
  const hasText = !!draft?.text.trim();
  let resolveReason: string | undefined;
  if (isResolved) resolveReason = STRINGS.alreadyResolved;
  else if (!canResolve(thread)) resolveReason = STRINGS.restricted(tagOf(thread.tagId).name);

  return (
    <div className="tw:space-y-3 tw:rounded-xl tw:border tw:bg-card tw:p-3 tw:text-card-foreground tw:shadow-sm">
      <ThreadHeader thread={thread}>
        <span className="tw:ms-auto tw:inline-flex tw:shrink-0 tw:items-center tw:gap-1">
          <button
            type="button"
            title={STRINGS.openTooltip}
            className="tw:text-sm tw:text-primary tw:underline tw:underline-offset-2"
            onClick={() => actions.popOut(thread)}
          >
            {STRINGS.open}
          </button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={STRINGS.backToProjectText}
            title={STRINGS.backToProjectText}
            onClick={showProjectText}
          >
            <X />
          </Button>
        </span>
      </ThreadHeader>
      <CommentRows
        thread={thread}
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
            className="tw:min-h-16 tw:bg-background tw:text-sm"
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
