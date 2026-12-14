/**
 * The comment window for a new comment: a dialog over Paratext, not modal, so the Scripture text
 * behind it — with the words the comment will be anchored to marked — can still be read and
 * clicked. Existing threads open in the larger modal thread dialog instead.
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
import { useEffect, useState } from 'react';
import { useCombinedEditor } from '../combined-editor.context';
import { AnchorContext, AssignSelect, SaveSplit, TagIcon } from './comments-thread';
import { contextAt, ME, PROJECT, refLabel, TAGS, tagOf } from './comments-data';

/** A field whose unsent text holds the editor where it is. */
export const WARNING_BORDER = 'tw:border-warning tw:ring-2 tw:ring-warning/30';

const STRINGS = {
  title: (chapter: number, verse: number) => `Comment - ${PROJECT} ${refLabel(chapter, verse)}`,
  tag: 'Tag:',
  changeTag: 'Change comment tag',
  comment: 'Comment',
  cancel: 'Cancel',
  emptyNew: 'Type a comment first.',
};

/** The words a new comment is anchored to: `text` at `start` in the verse. */
export type CommentAnchor = { chapter: number; verse: number; start: number; text: string };

/** What is open: the comment window for a new comment, or the thread dialog for a thread. */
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
  lastTagId,
  onSaveNew,
  onClose,
  onTypingChange,
}: {
  window: Extract<CommentWindowState, { kind: 'new' }>;
  /** New comments start with the tag the user gave the last one. */
  lastTagId: number;
  onSaveNew: (anchor: CommentAnchor, request: CommentRequestToSave) => void;
  onClose: () => void;
  /** Whether the comment box holds text the user would lose, as it changes. */
  onTypingChange: (isTyped: boolean) => void;
}) {
  const { verses } = useCombinedEditor();
  const { anchor } = commentWindow;
  const [tagId, setTagId] = useState(lastTagId);
  const [assign, setAssign] = useState('');
  const [text, setText] = useState(() => commentWindow.draft ?? tagOf(lastTagId).template);
  const hasText = !!text.trim() && text.trim() !== tagOf(tagId).template.trim();
  useEffect(() => onTypingChange(hasText), [hasText, onTypingChange]);
  useEffect(() => () => onTypingChange(false), [onTypingChange]);

  const title = STRINGS.title(anchor.chapter, anchor.verse);
  const emptyReason = hasText ? undefined : STRINGS.emptyNew;
  const save = (resolve: boolean) =>
    onSaveNew(anchor, { text: text.trim(), assign, tagId, resolve });
  /** Picking a tag puts its template in an untouched comment box. */
  const pickTag = (next: number) => {
    const oldTemplate = tagOf(tagId).template.trim();
    if (!text.trim() || text.trim() === oldTemplate) setText(tagOf(next).template);
    setTagId(next);
  };
  const verseText = anchor.chapter === 1 ? (verses[anchor.verse - 1] ?? '') : '';
  const context = contextAt(verseText, anchor.start, anchor.text.length);

  return (
    <Dialog open modal={false} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent
        className="tw:flex tw:h-[min(80vh,600px)] tw:max-w-3xl tw:flex-col tw:gap-2 tw:sm:max-w-3xl"
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.altKey) && event.key === 'Enter' && hasText) {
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
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="tw:h-8 tw:gap-1"
                title={STRINGS.changeTag}
              >
                {STRINGS.tag}
                <TagIcon tag={tagOf(tagId)} />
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
          <Textarea
            aria-label={STRINGS.comment}
            // Unsent text holds the editor where it is; the warning border says so.
            className={`tw:min-h-20 tw:text-sm ${hasText ? WARNING_BORDER : ''}`}
            // A new comment's box takes the typing at once, as the window opens for it.
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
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
              saveReason={emptyReason}
              resolveReason={emptyReason}
              onSave={() => save(false)}
              onSaveResolve={() => save(true)}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
