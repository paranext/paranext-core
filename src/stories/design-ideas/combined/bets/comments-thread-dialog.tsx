/**
 * "Open": a comment thread in a large modal dialog, shaped like Version history's restore dialog —
 * the thread's header, a scrolling body (the anchored words in context, since the text is behind
 * the dialog, then every comment and a conflict's choice), and the reply box with Assign to and
 * Save / Save and resolve in the footer. The reply is the same draft the thread's card in the text
 * uses, so it holds the editor where it is until it is saved or discarded; closing with one asks to
 * keep editing or discard it.
 */
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Textarea,
} from 'platform-bible-react';
import { useState } from 'react';
import { useCombinedEditor } from '../combined-editor.context';
import {
  anchorStart,
  canResolve,
  type ConflictChoice,
  contextAt,
  hasVerseChanged,
  PROJECT,
  refLabel,
  tagOf,
  type Thread,
} from './comments-data';
import type { ReplyDraft } from './comments-live.store';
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
  title: (chapter: number, verse: number) => `Comment - ${PROJECT} ${refLabel(chapter, verse)}`,
  description: 'The comment thread, its comments and a reply',
  originalText: 'Original text:',
  comment: 'Comment',
  close: 'Close',
  alreadyResolved: 'This comment is already resolved.',
  restricted: (tag: string) => `Only the comment’s creator can resolve a “${tag}” comment.`,
  discardLabel: 'Discard reply',
  discardQuestion: 'Discard the reply you have not saved?',
  keepEditing: 'Keep editing',
  discardReply: 'Discard reply',
};

export function CommentThreadDialog({
  thread,
  draft,
  onDraft,
  onSave,
  onSaveChoice,
  onReopen,
  onClose,
}: {
  thread: Thread;
  draft: ReplyDraft | undefined;
  onDraft: (draft: ReplyDraft | undefined) => void;
  onSave: (resolve: boolean) => void;
  onSaveChoice: (choice: ConflictChoice) => void;
  onReopen: () => void;
  onClose: () => void;
}) {
  const { verses } = useCombinedEditor();
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false);
  const hasText = !!draft?.text.trim();
  const isResolved = thread.status === 'Resolved';
  const hasReply = !isResolved || !!draft;
  let resolveReason: string | undefined;
  if (isResolved) resolveReason = STRINGS.alreadyResolved;
  else if (!canResolve(thread)) resolveReason = STRINGS.restricted(tagOf(thread.tagId).name);
  const requestClose = () => {
    if (hasText) setIsConfirmingDiscard(true);
    else onClose();
  };

  // The anchored words as the verse reads now, and as they were when the verse has changed since.
  const verseText = thread.chapter === 1 ? (verses[thread.verse - 1] ?? '') : '';
  const isChanged = hasVerseChanged(thread, verses);
  const current =
    thread.chapter === 1 && thread.selectedText && verseText.includes(thread.selectedText)
      ? contextAt(verseText, anchorStart(verseText, thread), thread.selectedText.length)
      : { contextBefore: thread.contextBefore, contextAfter: thread.contextAfter };

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && requestClose()}>
      <DialogContent className="tw:flex tw:h-[min(680px,calc(100vh-2rem))] tw:w-[min(60rem,calc(100vw-2rem))] tw:max-w-none tw:flex-col tw:gap-0 tw:p-0 tw:sm:max-w-none">
        <DialogHeader className="tw:border-b tw:px-4 tw:py-3 tw:pe-12">
          <DialogTitle className="tw:sr-only">
            {STRINGS.title(thread.chapter, thread.verse)}
          </DialogTitle>
          <DialogDescription className="tw:sr-only">{STRINGS.description}</DialogDescription>
          <ThreadHeader thread={thread} isContextShown={false} />
        </DialogHeader>
        <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col tw:gap-3 tw:overflow-auto tw:p-4">
          {thread.selectedText && (
            <AnchorContext
              before={current.contextBefore}
              text={thread.selectedText}
              after={current.contextAfter}
            />
          )}
          {isChanged && (
            <div className="tw:space-y-0.5">
              <p className="tw:text-xs tw:text-muted-foreground">{STRINGS.originalText}</p>
              <AnchorContext
                before={thread.contextBefore}
                text={thread.selectedText}
                after={thread.contextAfter}
              />
            </div>
          )}
          <CommentRows
            thread={thread}
            hasAuthorColumn
            conflictBody={
              thread.type === 'Conflict' ? (
                <ConflictBody
                  thread={thread}
                  isSideBySide
                  onSaveChoice={onSaveChoice}
                  onReopen={onReopen}
                />
              ) : undefined
            }
          />
        </div>
        {isConfirmingDiscard ? (
          <DialogFooter
            role="alertdialog"
            aria-label={STRINGS.discardLabel}
            className="tw:m-0 tw:shrink-0 tw:items-center tw:border-t tw:px-3 tw:py-2"
          >
            <span className="tw:text-sm tw:sm:me-auto">{STRINGS.discardQuestion}</span>
            <Button variant="outline" onClick={() => setIsConfirmingDiscard(false)}>
              {STRINGS.keepEditing}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                onDraft(undefined);
                onClose();
              }}
            >
              {STRINGS.discardReply}
            </Button>
          </DialogFooter>
        ) : (
          <DialogFooter className="tw:m-0 tw:shrink-0 tw:flex-col tw:gap-2 tw:border-t tw:px-3 tw:py-2 tw:sm:flex-col">
            {hasReply && (
              <Textarea
                aria-label={STRINGS.comment}
                className={`tw:min-h-16 tw:text-sm ${hasText ? WARNING_BORDER : ''}`}
                value={draft?.text ?? ''}
                onChange={(event) => onDraft({ ...draft, text: event.target.value })}
                onKeyDown={(event) => {
                  if ((event.ctrlKey || event.altKey) && event.key === 'Enter') {
                    event.preventDefault();
                    onSave(false);
                  }
                }}
              />
            )}
            <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:text-sm">
              {hasReply && (
                <AssignSelect
                  id={`comments-dialog-assign-${thread.id}`}
                  value={draft?.assign ?? thread.assignedUser}
                  onChange={(assign) => onDraft({ text: draft?.text ?? '', assign })}
                />
              )}
              <div className="tw:ms-auto tw:flex tw:shrink-0 tw:items-center tw:gap-2">
                <Button variant="outline" size="sm" onClick={requestClose}>
                  {STRINGS.close}
                </Button>
                {hasReply && (
                  <SaveSplit
                    resolveReason={resolveReason}
                    onSave={() => onSave(false)}
                    onSaveResolve={() => onSave(true)}
                  />
                )}
              </div>
            </div>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
