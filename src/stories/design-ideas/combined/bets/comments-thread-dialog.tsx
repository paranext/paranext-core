/**
 * "Open": a comment thread in a large modal dialog, shaped like Version history's restore dialog,
 * with the comment editor's full toolbar from the "Comments and Conflict Notes" sketch: Tag
 * (Alt+T), Undo, Redo, Bold, Italic, and behind › the rest — the comment's language, Show changes
 * and the diff display style, and Reattach comment. Show changes opens the verse's changes since
 * the comment was made under the thread.
 *
 * The body scrolls: the thread's anchored words in context (the text is behind the dialog), the
 * original text when the verse has changed, every comment and a conflict's choice, the words a
 * reattach moves it to, and the reply. The footer has Unresolve (a resolved thread), Assign to,
 * Close and Save and resolve / Save. The reply is the same draft the thread's card in the text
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from 'platform-bible-react';
import {
  Bold,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Italic,
  Languages,
  Link2,
  Redo2,
  Undo2,
} from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useCombinedEditor } from '../combined-editor.context';
import {
  anchorStart,
  canResolve,
  type ConflictChoice,
  contextAt,
  DEFAULT_LANGUAGE,
  hasVerseChanged,
  hasOwnText,
  LANGUAGES,
  ME,
  PROJECT,
  refLabel,
  tagChangeReason,
  tagOf,
  type Thread,
} from './comments-data';
import { type ReplyDraft, useCommentsLive } from './comments-live.store';
import { ReattachDialog } from './comments-reattach';
import {
  AnchorContext,
  AssignSelect,
  CommentRows,
  ConflictBody,
  DiffOptions,
  DiffText,
  readRuns,
  SaveSplit,
  TagIcon,
  TagMenu,
  ThreadHeader,
  useDiffOptions,
  WARNING_BORDER,
} from './comments-thread';

const STRINGS = {
  title: (chapter: number, verse: number) => `Comment - ${PROJECT} ${refLabel(chapter, verse)}`,
  description: 'The comment thread, its comments and a reply',
  originalText: 'Original text:',
  comment: 'Comment',
  close: 'Close',
  alreadyResolved: 'This comment is already resolved.',
  conflictResolve: 'A conflict is resolved by choosing which change to keep.',
  restricted: (tag: string) => `Only the comment’s creator can resolve a “${tag}” comment.`,
  discardLabel: 'Discard',
  newComment: 'New comment',
  typeFirst: 'Type a comment first.',
  discardQuestion: 'Discard the reply or edit you have not saved?',
  keepEditing: 'Keep editing',
  discardReply: 'Discard',
  tag: 'Tag:',
  changeTag: 'Change comment tag (Alt+T)',
  undo: 'Undo',
  redo: 'Redo',
  bold: 'Bold (Ctrl+B)',
  italic: 'Italic (Ctrl+I)',
  moreOptions: 'More options',
  fewerOptions: 'Fewer options',
  language: 'Comment language',
  reattach: 'Reattach comment',
  reattachConflict: 'Conflicts can’t be reattached.',
  reattachNoText: 'Only Genesis 1 has text in this sample.',
  reattachedTo: 'Reattached to:',
  unresolve: 'Unresolve',
  noOriginal: 'Original verse text not available',
  replyPlaceholder: 'Reply',
};

/** A toolbar button with its tooltip; `reason` disables it and says why. */
function ToolButton({
  label,
  reason,
  isPressed,
  onClick,
  children,
}: {
  label: string;
  reason?: string;
  isPressed?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="tw:inline-flex">
          <Button
            variant={isPressed ? 'secondary' : 'ghost'}
            size="icon"
            className="tw:size-8"
            aria-label={label}
            aria-pressed={isPressed}
            disabled={!!reason}
            // Keeps the reply's selection, which the formatting applies to.
            onMouseDown={(event) => event.preventDefault()}
            onClick={onClick}
          >
            {children}
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{reason ?? label}</TooltipContent>
    </Tooltip>
  );
}

const SEPARATOR = <span className="tw:mx-1 tw:h-5 tw:w-px tw:bg-border" aria-hidden />;

export function CommentThreadDialog({
  thread,
  draft,
  onDraft,
  onSave,
  onSaveChoice,
  onReopen,
  onClose,
  isNew = false,
}: {
  /** With `isNew`, the comment about to be made: its anchor, tag and verse, and no comments yet. */
  thread: Thread;
  /** A new comment: the header names its reference and author, and Save needs text. */
  isNew?: boolean;
  draft: ReplyDraft | undefined;
  onDraft: (draft: ReplyDraft | undefined) => void;
  onSave: (resolve: boolean) => void;
  onSaveChoice: (choice: ConflictChoice) => void;
  onReopen: () => void;
  onClose: () => void;
}) {
  const { verses } = useCombinedEditor();
  const { isChangesShown } = useDiffOptions();
  const live = useCommentsLive();
  const isEditing = live?.edit?.threadId === thread.id;
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false);
  const [isMoreShown, setIsMoreShown] = useState(false);
  const [isTagMenuOpen, setIsTagMenuOpen] = useState(false);
  const [isReattaching, setIsReattaching] = useState(false);
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const replyRef = useRef<HTMLDivElement>(null);

  // The reply box is the browser's own editor (for Bold and Italic), so it starts from the draft
  // once and reports back as it is typed in.
  useEffect(() => {
    if (replyRef.current) replyRef.current.innerText = draft?.text ?? '';
    // Only on opening; the box itself holds the text from then on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasText = hasOwnText(draft?.text, draft?.tagId);
  const isResolved = thread.status === 'Resolved';
  const tagId = draft?.tagId ?? thread.tagId;
  const tagReason = isNew ? undefined : tagChangeReason(thread);
  const saveReason = isNew && !hasText ? STRINGS.typeFirst : undefined;
  let resolveReason: string | undefined;
  if (isNew) resolveReason = saveReason;
  else if (isResolved) resolveReason = STRINGS.alreadyResolved;
  else if (thread.type === 'Conflict') resolveReason = STRINGS.conflictResolve;
  else if (!canResolve(thread)) resolveReason = STRINGS.restricted(tagOf(thread.tagId).name);
  let reattachReason: string | undefined;
  if (thread.type === 'Conflict') reattachReason = STRINGS.reattachConflict;
  else if (thread.chapter !== 1) reattachReason = STRINGS.reattachNoText;

  const requestClose = () => {
    if (hasText || isEditing) setIsConfirmingDiscard(true);
    else onClose();
  };
  const readReply = (patch: Partial<ReplyDraft> = {}) => {
    const element = replyRef.current;
    if (!element) return;
    onDraft({ ...draft, ...patch, text: element.innerText, rich: readRuns(element) });
    setIsBold(document.queryCommandState('bold'));
    setIsItalic(document.queryCommandState('italic'));
  };
  const exec = (command: 'undo' | 'redo' | 'bold' | 'italic') => {
    replyRef.current?.focus();
    // The browser's own editing commands give the reply its undo stack and inline formatting
    // without an editor library in this sketch.
    document.execCommand(command);
    readReply();
  };
  /** Picking a tag puts its template in an untouched reply box. */
  const pickTag = (next: number) => {
    const element = replyRef.current;
    const text = (element?.innerText ?? '').trim();
    if (element && (!text || text === tagOf(tagId).template.trim()))
      element.innerText = tagOf(next).template;
    readReply({ tagId: next });
  };

  // The anchored words as the verse reads now, and as they were when the verse has changed since.
  const verseText = thread.chapter === 1 ? (verses[thread.verse - 1] ?? '') : '';
  const isChanged = hasVerseChanged(thread, verses);
  const current =
    thread.chapter === 1 && thread.selectedText && verseText.includes(thread.selectedText)
      ? contextAt(verseText, anchorStart(verseText, thread), thread.selectedText.length)
      : { contextBefore: thread.contextBefore, contextAfter: thread.contextAfter };
  const { reattach } = draft ?? {};
  const reattachContext = reattach
    ? contextAt(verses[reattach.verse - 1] ?? '', reattach.start, reattach.text.length)
    : undefined;

  const toolbar = (
    <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-0.5 tw:border-b tw:px-3 tw:py-1">
      <TagMenu
        onPick={pickTag}
        tagsReason={tagReason}
        readState={
          isNew || !live
            ? undefined
            : {
                isRead: thread.isRead,
                onToggle: () => live.actions.setRead(thread.id, !thread.isRead),
              }
        }
        isOpen={isTagMenuOpen}
        onOpenChange={setIsTagMenuOpen}
      >
        <Button
          variant="ghost"
          size="sm"
          className="tw:h-8 tw:gap-1"
          title={tagReason ?? STRINGS.changeTag}
        >
          {STRINGS.tag}
          <TagIcon tag={tagOf(thread.type === 'Conflict' ? -1 : tagId)} />
          <ChevronDown className="tw:size-3.5" />
        </Button>
      </TagMenu>
      {SEPARATOR}
      <ToolButton label={STRINGS.undo} onClick={() => exec('undo')}>
        <Undo2 />
      </ToolButton>
      <ToolButton label={STRINGS.redo} onClick={() => exec('redo')}>
        <Redo2 />
      </ToolButton>
      {SEPARATOR}
      <ToolButton label={STRINGS.bold} isPressed={isBold} onClick={() => exec('bold')}>
        <Bold />
      </ToolButton>
      <ToolButton label={STRINGS.italic} isPressed={isItalic} onClick={() => exec('italic')}>
        <Italic />
      </ToolButton>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="tw:size-8"
            aria-label={isMoreShown ? STRINGS.fewerOptions : STRINGS.moreOptions}
            aria-expanded={isMoreShown}
            onClick={() => setIsMoreShown(!isMoreShown)}
          >
            {isMoreShown ? <ChevronLeft /> : <ChevronRight />}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{isMoreShown ? STRINGS.fewerOptions : STRINGS.moreOptions}</TooltipContent>
      </Tooltip>
      {/* Everything after Italic waits behind › until asked for. */}
      {isMoreShown && (
        <>
          <Select
            value={draft?.language ?? DEFAULT_LANGUAGE}
            onValueChange={(language) => onDraft({ text: '', ...draft, language })}
          >
            <SelectTrigger className="tw:h-8 tw:w-36" aria-label={STRINGS.language}>
              <Languages className="tw:size-4" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((language) => (
                <SelectItem key={language} value={language}>
                  {language}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {SEPARATOR}
          <DiffOptions />
          {SEPARATOR}
          <ToolButton
            label={STRINGS.reattach}
            reason={reattachReason}
            onClick={() => setIsReattaching(true)}
          >
            <Link2 />
          </ToolButton>
        </>
      )}
    </div>
  );

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && requestClose()}>
      <DialogContent
        className="tw:flex tw:h-[min(680px,calc(100vh-2rem))] tw:w-[min(60rem,calc(100vw-2rem))] tw:max-w-none tw:flex-col tw:gap-0 tw:p-0 tw:sm:max-w-none"
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.altKey) && event.key === 'Enter') {
            event.preventDefault();
            onSave(false);
          } else if (event.altKey && event.key.toLowerCase() === 't') {
            event.preventDefault();
            setIsTagMenuOpen(true);
          }
        }}
      >
        <DialogHeader className="tw:border-b tw:px-4 tw:py-3 tw:pe-12">
          <DialogTitle className="tw:sr-only">
            {STRINGS.title(thread.chapter, thread.verse)}
          </DialogTitle>
          <DialogDescription className="tw:sr-only">{STRINGS.description}</DialogDescription>
          {isNew ? (
            <div className="tw:flex tw:items-center tw:gap-2 tw:text-sm">
              <TagIcon tag={tagOf(tagId)} />
              <span className="tw:font-medium">{refLabel(thread.chapter, thread.verse)}</span>
              <span className="tw:text-muted-foreground">{`${ME} · ${STRINGS.newComment}`}</span>
            </div>
          ) : (
            <ThreadHeader thread={thread} isContextShown={false} />
          )}
        </DialogHeader>
        {toolbar}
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
          {!isNew && (
            <CommentRows
              thread={thread}
              editor="rich"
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
          )}
          {reattach && reattachContext && (
            <div className="tw:space-y-0.5 tw:rounded tw:border tw:border-dashed tw:p-2 tw:text-sm">
              <p className="tw:text-xs tw:text-muted-foreground">{STRINGS.reattachedTo}</p>
              <span className="tw:font-medium">
                {refLabel(reattach.chapter, reattach.verse)}
              </span>{' '}
              <AnchorContext
                before={reattachContext.contextBefore}
                text={reattach.text}
                after={reattachContext.contextAfter}
              />
            </div>
          )}
          <div
            ref={replyRef}
            role="textbox"
            tabIndex={0}
            aria-multiline
            aria-label={STRINGS.comment}
            aria-placeholder={STRINGS.replyPlaceholder}
            contentEditable
            suppressContentEditableWarning
            lang={draft?.language === 'Hunde' ? 'hnf' : undefined}
            className={`tw:min-h-16 tw:shrink-0 tw:rounded-md tw:border tw:bg-background tw:p-2 tw:text-sm tw:whitespace-pre-wrap tw:outline-none tw:focus-visible:ring-2 tw:focus-visible:ring-ring ${hasText ? WARNING_BORDER : ''}`}
            onInput={() => readReply()}
            onKeyUp={() => {
              setIsBold(document.queryCommandState('bold'));
              setIsItalic(document.queryCommandState('italic'));
            }}
          />
        </div>
        {/* Show changes: the verse's changes since the comment was made. */}
        {isChangesShown && (
          <div className="tw:mx-3 tw:mb-2 tw:max-h-32 tw:shrink-0 tw:overflow-auto tw:rounded-md tw:border tw:bg-muted/30 tw:p-2">
            {thread.verseAtCreation !== undefined && thread.chapter === 1 ? (
              <DiffText before={thread.verseAtCreation} after={verseText} />
            ) : (
              <p className="tw:text-sm tw:text-muted-foreground">{STRINGS.noOriginal}</p>
            )}
          </div>
        )}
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
                if (isEditing) live?.actions.cancelEdit();
                onClose();
              }}
            >
              {STRINGS.discardReply}
            </Button>
          </DialogFooter>
        ) : (
          <DialogFooter className="tw:m-0 tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-2 tw:border-t tw:px-3 tw:py-2 tw:sm:justify-start">
            {isResolved && (
              <Button
                variant={draft?.isUnresolved ? 'secondary' : 'outline'}
                size="sm"
                aria-pressed={!!draft?.isUnresolved}
                onClick={() => onDraft({ text: '', ...draft, isUnresolved: !draft?.isUnresolved })}
              >
                {STRINGS.unresolve}
              </Button>
            )}
            <AssignSelect
              id={`comments-dialog-assign-${thread.id}`}
              value={draft?.assign ?? thread.assignedUser}
              onChange={(assign) => onDraft({ text: '', ...draft, assign })}
            />
            <div className="tw:ms-auto tw:flex tw:shrink-0 tw:items-center tw:gap-2">
              <Button variant="outline" size="sm" onClick={requestClose}>
                {STRINGS.close}
              </Button>
              <SaveSplit
                isResolveFirst={!isNew}
                saveReason={saveReason}
                resolveReason={resolveReason}
                onSave={() => onSave(false)}
                onSaveResolve={() => onSave(true)}
              />
            </div>
          </DialogFooter>
        )}
      </DialogContent>
      {isReattaching && (
        <ReattachDialog
          chapter={thread.chapter}
          verse={reattach?.verse ?? thread.verse}
          onReattach={(anchor) => {
            onDraft({ text: '', ...draft, reattach: anchor });
            setIsReattaching(false);
          }}
          onClose={() => setIsReattaching(false)}
        />
      )}
    </Dialog>
  );
}
