/**
 * The comment window: a dialog over Paratext, not modal, so the Scripture text behind it can still
 * be read and clicked. It starts a new comment on the words it is anchored to, or shows an existing
 * thread with its comments (and a conflict's choice) and a box to reply.
 */
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Textarea,
} from 'platform-bible-react';
import { ChevronDown } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { useCombinedEditor } from '../combined-editor.context';
import {
  AnchorContext,
  AssignSelect,
  CommentRows,
  ConflictBody,
  SaveSplit,
  TagIcon,
  ThreadHeader,
} from './comments-thread';
import {
  canResolve,
  type ConflictChoice,
  contextAt,
  ME,
  PROJECT,
  refLabel,
  TAGS,
  tagOf,
  type Thread,
} from './comments-data';

/** A field whose unsent text holds the editor where it is. */
export const WARNING_BORDER = 'tw:border-warning tw:ring-2 tw:ring-warning/30';

const STRINGS = {
  title: (chapter: number, verse: number) => `Comment - ${PROJECT} ${refLabel(chapter, verse)}`,
  tag: 'Tag:',
  changeTag: 'Change comment tag',
  comment: 'Comment',
  cancel: 'Cancel',
  emptyNew: 'Type a comment first.',
  alreadyResolved: 'This comment is already resolved.',
  restricted: (tag: string) => `Only the comment’s creator can resolve a “${tag}” comment.`,
  conflictTag: 'A conflict comment keeps its tag.',
};

/** The words a new comment is anchored to: `text` at `start` in the verse. */
export type CommentAnchor = { chapter: number; verse: number; start: number; text: string };

/** What the comment window shows: a new comment, or an existing thread. */
export type CommentWindowState =
  | { kind: 'new'; anchor: CommentAnchor; draft?: string; key: number }
  | { kind: 'thread'; threadId: string; key: number };

export type CommentRequestToSave = {
  text: string;
  assign: string;
  tagId: number;
  resolve: boolean;
};

export function CommentWindow({
  window: commentWindow,
  thread,
  lastTagId,
  onSaveNew,
  onSaveReply,
  onSaveChoice,
  onReopen,
  onClose,
  onTypingChange,
}: {
  window: CommentWindowState;
  thread: Thread | undefined;
  /** New comments start with the tag the user gave the last one. */
  lastTagId: number;
  onSaveNew: (anchor: CommentAnchor, request: CommentRequestToSave) => void;
  onSaveReply: (threadId: string, request: CommentRequestToSave) => void;
  onSaveChoice: (threadId: string, choice: ConflictChoice) => void;
  onReopen: (threadId: string) => void;
  onClose: () => void;
  /** Whether the comment box holds text the user would lose, as it changes. */
  onTypingChange: (isTyped: boolean) => void;
}) {
  const { verses } = useCombinedEditor();
  const isNew = commentWindow.kind === 'new';
  const [tagId, setTagId] = useState(() => (thread ? thread.tagId : lastTagId));
  const [assign, setAssign] = useState(() => thread?.assignedUser ?? '');
  const [text, setText] = useState(() => {
    if (commentWindow.kind === 'new') return commentWindow.draft ?? tagOf(lastTagId).template;
    return '';
  });
  const hasText = !!text.trim() && text.trim() !== tagOf(tagId).template.trim();
  useEffect(() => onTypingChange(hasText), [hasText, onTypingChange]);
  useEffect(() => () => onTypingChange(false), [onTypingChange]);
  if (commentWindow.kind === 'thread' && !thread) return undefined;

  const chapter =
    thread?.chapter ?? (commentWindow.kind === 'new' ? commentWindow.anchor.chapter : 1);
  const verse = thread?.verse ?? (commentWindow.kind === 'new' ? commentWindow.anchor.verse : 1);
  const title = STRINGS.title(chapter, verse);
  const isResolved = thread?.status === 'Resolved';
  const isConflict = thread?.type === 'Conflict';
  let resolveReason: string | undefined;
  if (isNew && !hasText) resolveReason = STRINGS.emptyNew;
  else if (isResolved) resolveReason = STRINGS.alreadyResolved;
  else if (thread && !canResolve(thread))
    resolveReason = STRINGS.restricted(tagOf(thread.tagId).name);
  const save = (resolve: boolean) => {
    const request = { text: text.trim(), assign, tagId, resolve };
    if (commentWindow.kind === 'new') onSaveNew(commentWindow.anchor, request);
    else if (thread) onSaveReply(thread.id, request);
  };
  /** Picking a tag puts its template in an untouched comment box. */
  const pickTag = (next: number) => {
    const oldTemplate = tagOf(tagId).template.trim();
    if (!text.trim() || text.trim() === oldTemplate) setText(tagOf(next).template);
    setTagId(next);
  };

  let header: ReactNode;
  if (thread) header = <ThreadHeader thread={thread} />;
  else if (commentWindow.kind === 'new') {
    const { anchor } = commentWindow;
    const verseText = anchor.chapter === 1 ? (verses[anchor.verse - 1] ?? '') : '';
    const context = contextAt(verseText, anchor.start, anchor.text.length);
    header = (
      <div className="tw:space-y-1 tw:text-sm">
        <div className="tw:flex tw:items-center tw:gap-2">
          <TagIcon tag={tagOf(tagId)} />
          <span className="tw:font-medium">{refLabel(anchor.chapter, anchor.verse)}</span>
          <span className="tw:text-muted-foreground">{ME}</span>
        </div>
        <AnchorContext
          before={context.contextBefore}
          text={anchor.text}
          after={context.contextAfter}
        />
      </div>
    );
  }

  return (
    <Dialog open modal={false} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        className="tw:flex tw:h-[min(80vh,600px)] tw:max-w-3xl tw:flex-col tw:gap-2 tw:sm:max-w-3xl"
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.altKey) && event.key === 'Enter' && (!isNew || hasText)) {
            event.preventDefault();
            save(false);
          }
        }}
      >
        <DialogHeader>
          <DialogTitle className="tw:text-base">{title}</DialogTitle>
          <DialogDescription className="tw:sr-only">{title}</DialogDescription>
        </DialogHeader>
        <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-0.5 tw:border-b tw:pb-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild disabled={isConflict}>
              <Button
                variant="ghost"
                size="sm"
                className="tw:h-8 tw:gap-1"
                title={isConflict ? STRINGS.conflictTag : STRINGS.changeTag}
              >
                {STRINGS.tag}
                <TagIcon tag={tagOf(isConflict ? -1 : tagId)} />
                <ChevronDown className="tw:size-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {TAGS.map((tag) => (
                <DropdownMenuItem key={tag.id} onSelect={() => pickTag(tag.id)}>
                  <TagIcon tag={tag} />
                  {tag.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="tw:min-h-0 tw:flex-1 tw:space-y-3 tw:overflow-auto tw:pe-1">
          {header}
          {thread && (
            <CommentRows
              thread={thread}
              conflictBody={
                isConflict ? (
                  <ConflictBody
                    thread={thread}
                    isSideBySide
                    onSaveChoice={(choice) => onSaveChoice(thread.id, choice)}
                    onReopen={() => onReopen(thread.id)}
                  />
                ) : undefined
              }
            />
          )}
          <Textarea
            aria-label={STRINGS.comment}
            // Unsent text holds the editor where it is; the warning border says so.
            className={`tw:min-h-20 tw:text-sm ${hasText ? WARNING_BORDER : ''}`}
            // A new comment's box takes the typing at once, as the window opens for it.
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus={isNew}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </div>
        <div className="tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-2 tw:border-t tw:pt-2">
          <AssignSelect id="comments-window-assign" value={assign} onChange={setAssign} />
          <div className="tw:ms-auto tw:flex tw:shrink-0 tw:items-center tw:gap-2">
            <Button variant="outline" size="sm" onClick={onClose}>
              {STRINGS.cancel}
            </Button>
            <SaveSplit
              saveReason={isNew && !hasText ? STRINGS.emptyNew : undefined}
              resolveReason={resolveReason}
              onSave={() => save(false)}
              onSaveResolve={() => save(true)}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
