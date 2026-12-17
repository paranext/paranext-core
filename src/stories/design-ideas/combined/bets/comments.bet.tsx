/**
 * The Comments bet: Simple's Comments tab rebuilt as the Comments list of the "Comments and
 * Conflict Notes" design sketch — Paratext 9's project notes, called comments. Its caption holds
 * the filters (verses, comments; after a change, a row to go back to the previous filter), then
 * search and view options; a link under it counts the comments waiting for the user in other
 * chapters. Each thread is a card that stays a summary: its tag icon, reference, author and
 * assignee, the words it is anchored to in context, and its last comment (a conflict's current
 * verse). Replying, assigning, resolving and a conflict's choice of which change to keep (which
 * changes the project text) happen in the thread shown in the text, or in a large modal dialog that
 * "Open" opens it in. New comments are written in a card under their verse, as a thread is shown.
 *
 * In the project text, each unresolved thread shows its icon before the words it is anchored to
 * (underlined, except a conflict's). Selecting a card, or clicking an icon, dims the text around
 * the verse, marks the anchored words and shows the whole thread under the verse, where it can be
 * answered, as the Checking Assistant shows its question. A new comment marks the words it will be
 * anchored to while its window is open.
 */
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from 'platform-bible-react';
import {
  ArrowLeft,
  ArrowUpDown,
  Check,
  ChevronDown,
  EllipsisVertical,
  Search,
  X,
} from 'lucide-react';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import type { CombinedBet } from '../combined-bet.model';
import {
  type CommentRequest,
  type CommentsReturnTo,
  publishCommentSummaries,
  subscribeToCommentRequests,
} from '../combined-comments.store';
import {
  cardSelectionClassName,
  type CardSelection,
  type EditorActionTarget,
  type TextDecoration,
  useCardSelection,
  useCombinedEditor,
} from '../combined-editor.context';
import { COMBINED_BOOK } from '../combined-text.data';
import {
  ConflictSummary,
  TagIcon,
  ThreadHeader,
  ThreadIcon,
  WARNING_BORDER,
  WithReason,
} from './comments-thread';
import {
  anchorStart,
  type ConflictChoice,
  conflictHeading,
  conflictState,
  conflictVersion,
  contextAt,
  DEFAULT_LANGUAGE,
  FIRST_FILTER,
  isWaitingForMe,
  type ListFilter,
  listedThreads,
  ME,
  newId,
  notesChipLabel,
  type NotesFilter,
  nowIso,
  PRESETS,
  PROJECT,
  refLabel,
  sampleThreads,
  type SortOrder,
  SORTS,
  PROJECT_TAGS,
  hasOwnText,
  tagOf,
  type Thread,
  type ThreadComment,
  VERSES_SCOPES,
  WAITING_FILTER_NAME,
  wordAt,
} from './comments-data';
import {
  InTextNewCommentCard,
  InTextThreadCard,
  NewCommentTitle,
  ThreadStepper,
} from './comments-in-text';
import { CommentThreadDialog } from './comments-thread-dialog';
import {
  type CommentAnchor,
  type CommentEdit,
  type CommentRequestToSave,
  type CommentsActions,
  type NewCommentDraft,
  publishCommentsLive,
  type ReplyDraft,
  type ReplyOutcome,
} from './comments-live.store';

const STRINGS = {
  unsavedTab: (count: number) => `Comments, ${count} unsaved`,
  unsavedReply: 'Unsaved reply',
  unsavedIconSuffix: ' (unsaved reply)',
  unsavedEdit: 'Unsaved edit',
  unsavedNew: (words: string) => `Unsaved comment on “${words}”`,
  newCommentAt: (reference: string) => `New comment — ${reference}`,
  save: 'Save',
  cancel: 'Cancel',
  insertComment: 'Insert comment…',
  tabTitle: '%webView_legacyCommentManager_commentList_title%',
  tabTooltip: 'Comments (formerly called Notes)',
  filters: 'Filters',
  backToPreviousFilter: 'Back to previous filter',
  filterChanged: 'Filter changed',
  versesFilter: 'Verses filter',
  commentsFilter: 'Comments filter',
  listedCount: (count: number) => `${count} listed`,
  conflicts: 'Conflicts',
  clearFilters: 'Clear filters',
  search: 'Search comment content',
  viewOptions: 'View options',
  edit: 'Edit',
  view: 'View',
  copyAll: 'Copy all comments',
  copySelected: 'Copy selected comment',
  noCommentsListed: 'No comments are listed.',
  noCommentSelected: 'Select a comment first.',
  sort: 'Sort',
  comments: 'Comments',
  noMatches: 'No comments match your filter settings (in the toolbar of this window).',
  waiting: (count: number) =>
    `${count} ${count === 1 ? 'comment' : 'comments'} waiting for you in other chapters`,
  waitingTooltip:
    'Show the unread or unresolved comments in other chapters that are assigned to you or are in discussions you started or replied to',
  open: 'Open',
  commentCount: 'Comments in this thread',
  backTo: (label: string) => `Back to ${label}`,
};

const OWNER = 'comments';
const COMMENTS_TAB_ID = 'combined-comments-tab';
const COMMENT_LIST_WEB_VIEW_TYPE = 'legacyCommentManager.commentListPanel';
/** The editor focus a new comment shows: its anchored words marked, its card under the verse. */
const NEW_COMMENT_CARD_ID = 'combined-comments-new-comment';
/** How long a thread shows before it counts as read. */
const READ_AFTER_MS = 1000;
/** The draft of a new comment written in the thread dialog (a "dialog" request). */
const NEW_DIALOG_DRAFT_ID = 'combined-comments-new-in-dialog';
/** Insert comment… on the words selected in the project text, as Paratext's editor binds it. */
const INSERT_COMMENT_KEY = 'n';

const sameFilter = (a: ListFilter, b: ListFilter) => JSON.stringify(a) === JSON.stringify(b);

function copyText(threads: readonly Thread[]) {
  return threads
    .map((thread) =>
      [
        `${PROJECT} ${refLabel(thread.chapter, thread.verse)}${thread.selectedText ? ` ${thread.selectedText}` : ''}`,
        ...thread.comments
          .filter((comment) => comment.contents)
          .map((comment) => `  ${comment.user} ${comment.date.slice(0, 10)}: ${comment.contents}`),
      ].join('\n'),
    )
    .join('\n\n');
}

/**
 * Where the selection in the project text starts and ends, in the characters of its verse; the
 * caret's verse when nothing is selected there.
 */
function selectionInProjectText(): { verse: number; start: number; end: number } | undefined {
  const selection = document.getSelection();
  if (!selection || selection.rangeCount === 0) return undefined;
  const range = selection.getRangeAt(0);
  const { startContainer } = range;
  const element = startContainer instanceof Element ? startContainer : startContainer.parentElement;
  const verseElement = element?.closest('[data-verse]');
  if (!verseElement) return undefined;
  const verse = Number(verseElement.getAttribute('data-verse'));
  const before = document.createRange();
  before.setStart(verseElement, 0);
  before.setEnd(startContainer, range.startOffset);
  // The verse number is a superscript at the start of the verse's element, before its text.
  const numberLength = verseElement.querySelector('sup')?.textContent?.length ?? 0;
  const start = Math.max(0, before.toString().length - numberLength);
  return { verse, start, end: start + range.toString().length };
}

/**
 * A thread icon's tooltip in the text: its first comment (cut at 512 characters) and how many more
 * there are; a conflict's heading.
 */
function iconLabel(thread: Thread, verses: readonly string[]) {
  if (thread.type === 'Conflict') return conflictHeading(thread, verses);
  const first = thread.comments.find((comment) => comment.contents) ?? thread.comments[0];
  let text = (first?.contents ?? '').trim();
  if (text.length > 512) text = `${text.slice(0, 512)}...`;
  const more = thread.comments.length - 1;
  return more > 0 ? `${text}  --- ${more} more comment(s) ---` : text;
}

/** A filter in the list's caption, as a small dropdown trigger: its value with a chevron. */
function FilterChipTrigger({
  name,
  value,
  detail,
}: {
  name: string;
  value: string;
  detail?: string;
}) {
  return (
    <DropdownMenuTrigger asChild>
      <Button
        variant="ghost"
        size="sm"
        className="tw:h-6 tw:max-w-56 tw:min-w-0 tw:shrink tw:gap-0.5 tw:px-1 tw:text-xs tw:font-medium"
        aria-label={`${name}: ${value}${detail ? ` · ${detail}` : ''}`}
      >
        <span className="tw:truncate">{value}</span>
        <ChevronDown className="tw:size-3 tw:shrink-0" />
      </Button>
    </DropdownMenuTrigger>
  );
}

function IconButton({
  label,
  onClick,
  className = '',
  variant = 'ghost',
  children,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  variant?: 'ghost' | 'outline';
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant={variant}
          size="icon"
          className={`tw:size-8 ${className}`}
          aria-label={label}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** The search field: applies what is typed after a pause, as one filter step. */
function SearchBox({ search, onSearch }: { search: string; onSearch: (search: string) => void }) {
  const [value, setValue] = useState(search);
  useEffect(() => setValue(search), [search]);
  useEffect(() => {
    if (value === search) return undefined;
    const timer = window.setTimeout(() => onSearch(value), 400);
    return () => window.clearTimeout(timer);
    // Only typing starts the pause; a new `search` from elsewhere resets the field above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <div className="tw:relative tw:min-w-24 tw:flex-1 tw:basis-24">
      <Search className="tw:pointer-events-none tw:absolute tw:start-2 tw:top-2 tw:size-4 tw:text-muted-foreground" />
      <Input
        className="tw:h-8 tw:w-full tw:ps-7 tw:pe-1.5"
        placeholder={STRINGS.search}
        aria-label={STRINGS.search}
        title={STRINGS.search}
        value={value}
        onChange={(event) => setValue(event.target.value)}
      />
    </div>
  );
}

/**
 * The Comments tab's warning dot while comments are unsaved. The tab's title is the app's own
 * (plain text), so the dot is put into its header from here.
 */
function UnsavedTabDot({ count }: { count: number }) {
  const [header, setHeader] = useState<Element>();
  useEffect(() => {
    if (count === 0) return undefined;
    const find = () =>
      setHeader(document.querySelector(`[data-tab-header-id="${COMMENTS_TAB_ID}"]`) ?? undefined);
    find();
    // The dock redraws its tab headers when tabs move; find the header again when it does.
    const observer = new MutationObserver(find);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [count]);
  if (count === 0 || !header) return undefined;
  return createPortal(
    <span
      role="img"
      aria-label={STRINGS.unsavedTab(count)}
      title={STRINGS.unsavedTab(count)}
      className="tw:ms-1 tw:inline-block tw:size-2 tw:shrink-0 tw:rounded-full tw:bg-warning"
    />,
    header,
  );
}

/** Whether `element` is laid out: false while its dock tab is in the background. */
function useIsShown(element: Element | undefined) {
  const [isShown, setIsShown] = useState(false);
  useEffect(() => {
    if (!element) return undefined;
    const observer = new IntersectionObserver((entries) => {
      const latest = entries[entries.length - 1];
      if (latest) setIsShown(latest.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return isShown;
}

/** A thread's unsaved reply or edit in the list, or a new comment left unsaved: Save and Cancel. */
function UnsavedBlock({ work }: { work: UnsavedWork }) {
  return (
    // Its buttons act on the work, not on the card around it.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div
      className={`tw:mt-1 tw:space-y-1 tw:rounded-md tw:border tw:p-2 ${WARNING_BORDER}`}
      onClick={(event) => event.stopPropagation()}
    >
      <p className="tw:text-xs tw:font-medium tw:text-muted-foreground">{work.label}</p>
      <p className="tw:line-clamp-3 tw:text-sm tw:whitespace-pre-wrap">{work.text}</p>
      <div className="tw:flex tw:justify-end tw:gap-2">
        <Button variant="outline" size="sm" className="tw:h-6 tw:px-2" onClick={work.onCancel}>
          {STRINGS.cancel}
        </Button>
        <Button size="sm" className="tw:h-6 tw:px-2" onClick={work.onSave}>
          {STRINGS.save}
        </Button>
      </div>
    </div>
  );
}

type ListThreadProps = {
  thread: Thread;
  /** Selected while it has no project text to focus (another chapter). */
  isSelectedElsewhere: boolean;
  onSelect: (thread: Thread, isActive: boolean) => void;
  onOpen: (thread: Thread) => void;
  unsaved: UnsavedWork | undefined;
};

/**
 * One thread in the Comments list: a card with its summary. Selecting it shows the whole thread in
 * the project text, so the card itself never expands.
 */
function ListThread({ thread, isSelectedElsewhere, onSelect, onOpen, unsaved }: ListThreadProps) {
  const editorSelection = useCardSelection(OWNER, thread.id);
  const selection: CardSelection = editorSelection ?? (isSelectedElsewhere ? 'active' : undefined);
  const isActive = selection === 'active';
  const lastContents = [...thread.comments].reverse().find((comment) => comment.contents)?.contents;

  return (
    <div
      role="option"
      aria-selected={isActive}
      tabIndex={0}
      data-comment-thread={thread.id}
      onClick={() => onSelect(thread, isActive)}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(thread, isActive);
        }
      }}
      className={`tw:cursor-pointer tw:border-b tw:px-3 tw:py-2 tw:outline-none tw:hover:bg-muted/30 tw:focus-visible:ring-1 tw:focus-visible:ring-ring ${cardSelectionClassName(selection)}`}
    >
      <ThreadHeader thread={thread}>
        <span className="tw:ms-auto tw:inline-flex tw:shrink-0 tw:items-center tw:gap-2 tw:whitespace-nowrap">
          <Button
            variant="outline"
            size="sm"
            className="tw:h-6 tw:px-2"
            onClick={(event) => {
              event.stopPropagation();
              onOpen(thread);
            }}
          >
            {STRINGS.open}
          </Button>
          <span className="tw:text-sm tw:text-muted-foreground" title={STRINGS.commentCount}>
            {thread.comments.length}
          </span>
        </span>
      </ThreadHeader>
      {thread.type === 'Conflict' && <ConflictSummary thread={thread} />}
      {thread.type !== 'Conflict' && lastContents && (
        <p className="tw:mt-1 tw:line-clamp-1 tw:text-sm tw:text-muted-foreground">
          {lastContents}
        </p>
      )}
      {unsaved && <UnsavedBlock work={unsaved} />}
    </div>
  );
}

/** A thread on `anchor` with no comments yet: what a new comment will make. */
function newCommentThread(anchor: CommentAnchor, tagId: number, verseText: string): Thread {
  return {
    id: NEW_DIALOG_DRAFT_ID,
    chapter: anchor.chapter,
    verse: anchor.verse,
    selectedText: anchor.text,
    ...contextAt(verseText, anchor.start, anchor.text.length),
    verseAtCreation: anchor.chapter === 1 ? verseText : undefined,
    status: 'Todo',
    type: 'Normal',
    assignedUser: '',
    isRead: true,
    tagId,
    comments: [],
  };
}

/** What the Comments tab draws, and the handlers it calls, from {@link CommentsController}. */
type ListView = {
  filter: ListFilter;
  /** Whether a filter change can be undone ("Back to previous filter"). */
  canRestoreFilter: boolean;
  restoreFilter: () => void;
  applyFilter: (patch: Partial<ListFilter>) => void;
  sort: SortOrder;
  setSort: (sort: SortOrder) => void;
  listed: readonly Thread[];
  waiting: readonly Thread[];
  selectedId: string | undefined;
  selectedElsewhereId: string | undefined;
  selectedThread: Thread | undefined;
  toggleSelect: (thread: Thread, isActive: boolean) => void;
  openThread: (thread: Thread) => void;
  /** The tab another bet sent the user here from, for the Back button. */
  returnTo: CommentsReturnTo | undefined;
  goBack: () => void;
  unsavedCount: number;
  /** A listed thread's unsaved reply or edit, with its Save and Cancel. */
  unsavedOf: (thread: Thread) => UnsavedWork | undefined;
  /** New comments the user left unsaved, listed under the "Unsaved comments" filter. */
  leftNew: readonly (UnsavedWork & { id: string; reference: string; onResume: () => void })[];
  /** The tab has just been shown. */
  onShown: () => void;
};

type UnsavedWork = { label: string; text: string; onSave: () => void; onCancel: () => void };

const UNSAVED_NOTES: NotesFilter = { kind: 'preset', id: 'unsaved' };

let listView: ListView | undefined;
const listViewListeners = new Set<() => void>();

function publishListView(next: ListView | undefined) {
  listView = next;
  listViewListeners.forEach((listener) => listener());
}

function subscribeToListView(listener: () => void) {
  listViewListeners.add(listener);
  return () => {
    listViewListeners.delete(listener);
  };
}

function useListView() {
  return useSyncExternalStore(subscribeToListView, () => listView);
}

/** The tab's list, once the tab has mounted, for scrolling a thread into view. */
const listElement: { current: HTMLDivElement | undefined } = { current: undefined };

function scrollListTo(threadId: string) {
  listElement.current
    ?.querySelector(`[data-comment-thread="${threadId}"]`)
    ?.scrollIntoView({ block: 'nearest' });
}

/**
 * Everything of the bet that must run whether or not the Comments tab was ever shown (rc-dock
 * mounts a tab only once it is shown): the threads and the list's state, the summaries other bets
 * read, the icons in the text, Insert comment…, the unsaved comments and the tab's dot, requests
 * from other bets, the shortcut, the thread or new comment under a verse, and the thread dialog.
 * Rendered once in the window as the bet's overlay; the tab only draws the list from
 * {@link useListView}.
 */
function CommentsController() {
  const {
    verses,
    setVerseText,
    focus,
    takeover,
    showFocus,
    showProjectText,
    location,
    goTo,
    activateTab,
    setTextDecorations,
    setEditorActions,
  } = useCombinedEditor();
  const [threads, setThreads] = useState<Thread[]>(sampleThreads);
  // The filter, and the one before its last change while that change can still be undone.
  const [filters, setFilters] = useState<{ current: ListFilter; previous?: ListFilter }>({
    current: FIRST_FILTER,
  });
  const filter = filters.current;
  const [sort, setSort] = useState<SortOrder>('verse');
  const [drafts, setDrafts] = useState<Record<string, ReplyDraft>>({});
  /**
   * The thread dialog: the thread "Open" shows, or one another bet asked for, or a new comment on
   * `anchor` another bet asked for. It opens over whatever the text shows and leaves it as it was
   * when it closes.
   */
  const [dialog, setDialog] = useState<{
    threadId: string;
    key: number;
    anchor?: CommentAnchor;
  }>();
  /**
   * The reference the list is filtered by while the user moves from it (selecting a thread in
   * another chapter, Previous / Next): the list stays the one they were looking at. Without a pin
   * it follows the editor. `target` is where the move goes; arriving there keeps the pin, any other
   * move of the editor drops it.
   */
  const [listPin, setListPin] = useState<{
    at: { chapter: number; verse: number };
    target?: { chapter: number; verse: number };
  }>();
  const [newComment, setNewComment] = useState<NewCommentDraft>();
  /** A comment of the user's own being edited in place, in the card or the thread dialog. */
  const [edit, setEdit] = useState<CommentEdit>();
  const [lastTagId, setLastTagId] = useState(PROJECT_TAGS[0].id);
  const [selectedElsewhereId, setSelectedElsewhereId] = useState<string>();
  /** Where a request from another bet came from, until the user moves on in the list. */
  const [returnTo, setReturnTo] = useState<CommentsReturnTo>();
  /**
   * Unsaved work does not hold the editor: leaving a thread with an unsaved reply or edit (another
   * verse, another thread, closing its card or the dialog) puts it in the "Unsaved comments" set,
   * and leaving a typed new comment keeps it in `leftNew`. Saving or cancelling takes it out.
   */
  const [unsavedIds, setUnsavedIds] = useState<readonly string[]>([]);
  const [leftNew, setLeftNew] = useState<readonly (NewCommentDraft & { id: string })[]>([]);
  const unsavedCount = unsavedIds.length + leftNew.length;
  const unsavedSet = useMemo(() => new Set(unsavedIds), [unsavedIds]);
  /** When this bet last brought its own tab forward, so that is not taken as the user's. */
  const activatedAtRef = useRef(0);
  const activateCommentsTab = () => {
    activatedAtRef.current = Date.now();
    activateTab(COMMENTS_TAB_ID);
  };

  const listLocation = useMemo(
    () => (listPin ? { ...location, ...listPin.at } : location),
    [listPin, location],
  );
  const listed = useMemo(
    () => listedThreads(threads, filter, sort, listLocation, verses, unsavedSet),
    [threads, filter, sort, listLocation, verses, unsavedSet],
  );
  const waiting = threads.filter(
    (thread) =>
      thread.chapter !== location.chapter && isWaitingForMe(thread) && !listed.includes(thread),
  );
  const editorCardId =
    (focus?.owner === OWNER ? focus.cardId : undefined) ??
    (takeover?.owner === OWNER ? takeover.cardId : undefined);
  const selectedId =
    editorCardId && editorCardId !== NEW_COMMENT_CARD_ID ? editorCardId : selectedElsewhereId;
  const selectedThread = threads.find((thread) => thread.id === selectedId);
  const dialogThread: Thread | undefined = dialog?.anchor
    ? newCommentThread(
        dialog.anchor,
        drafts[NEW_DIALOG_DRAFT_ID]?.tagId ?? lastTagId,
        dialog.anchor.chapter === 1 ? (verses[dialog.anchor.verse - 1] ?? '') : '',
      )
    : threads.find((thread) => thread.id === dialog?.threadId);
  const isNewCommentShown = focus?.owner === OWNER && focus.cardId === NEW_COMMENT_CARD_ID;

  const isNewCommentTyped = !!newComment && hasOwnText(newComment.text, newComment.tagId);
  /** The threads open for work: the one whose card is under its verse, the one in the dialog. */
  const cardId = focus?.owner === OWNER && !focus.isAnnotationHidden ? focus.cardId : undefined;
  const openKey = [cardId, dialog && !dialog.anchor ? dialog.threadId : undefined]
    .filter((id) => !!id && id !== NEW_COMMENT_CARD_ID)
    .join(' ');
  const openIdsRef = useRef<readonly string[]>([]);
  useEffect(() => {
    const hasWork = (threadId: string) =>
      hasOwnText(drafts[threadId]?.text, drafts[threadId]?.tagId) || edit?.threadId === threadId;
    const openIds = openKey ? openKey.split(' ') : [];
    const left = openIdsRef.current.filter((id) => !openIds.includes(id));
    openIdsRef.current = openIds;
    setUnsavedIds((ids) => {
      const next = [...ids, ...left.filter((id) => !ids.includes(id))].filter(hasWork);
      return next.length === ids.length && next.every((id, at) => id === ids[at]) ? ids : next;
    });
  }, [openKey, drafts, edit]);
  /** Keeps a typed new comment that is being replaced or left. */
  const keepNewComment = (draft: NewCommentDraft | undefined) => {
    if (draft && hasOwnText(draft.text, draft.tagId))
      setLeftNew((list) => [...list, { ...draft, id: newId('n') }]);
  };

  // The new comment's card lasts as long as its focus; a typed one that is left stays unsaved.
  useEffect(() => {
    if (isNewCommentShown || !newComment) return;
    if (hasOwnText(newComment.text, newComment.tagId))
      setLeftNew((list) => [...list, { ...newComment, id: newId('n') }]);
    setNewComment(undefined);
  }, [isNewCommentShown, newComment]);

  // Other bets learn which verses have comments from the summaries.
  useEffect(() => {
    publishCommentSummaries(
      threads.map((thread) => ({
        id: thread.id,
        chapter: thread.chapter,
        verse: thread.verse,
        isResolved: thread.status === 'Resolved',
      })),
    );
  }, [threads]);
  useEffect(() => () => publishCommentSummaries([]), []);

  // A thread turns read a second after it is shown (selected, or in the thread dialog), so its
  // highlight shows what was new for a moment; showing another thread or closing it sooner leaves
  // it unread. Only showing starts the timer, so "Mark as unread" stays.
  const shownId = dialog && !dialog.anchor ? dialog.threadId : selectedId;
  useEffect(() => {
    if (!shownId) return undefined;
    const timer = window.setTimeout(
      () =>
        setThreads((current) =>
          current.map((thread) => (thread.id === shownId ? { ...thread, isRead: true } : thread)),
        ),
      READ_AFTER_MS,
    );
    return () => window.clearTimeout(timer);
  }, [shownId]);
  const setRead = (threadId: string, isRead: boolean) =>
    setThreads((current) =>
      current.map((thread) => (thread.id === threadId ? { ...thread, isRead } : thread)),
    );

  // A move of the editor that is not the list's own drops the list's pin.
  useEffect(() => {
    setListPin((pin) => {
      const target = pin?.target;
      if (target && target.chapter === location.chapter && target.verse === location.verse)
        return pin;
      return undefined;
    });
  }, [location]);

  // Sorted by verse, the list follows the editor's reference to the first thread at or after it.
  // Hidden case: intentionally not caught up on activation — scrolling a hidden tab does nothing,
  // and the next verse move scrolls it again; a "show" request scrolls after bringing it forward.
  useEffect(() => {
    if (sort !== 'verse') return;
    const first = listed.find(
      (thread) => thread.chapter === location.chapter && thread.verse >= location.verse,
    );
    if (!first) return;
    listElement.current
      ?.querySelector(`[data-comment-thread="${first.id}"]`)
      ?.scrollIntoView({ block: 'nearest' });
    // Only a move of the reference scrolls, not a change to the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  /**
   * Changes the filter; the one before can be brought back once. Changing it back to that one by
   * hand leaves nothing to go back to.
   */
  const applyFilter = (patch: Partial<ListFilter>) =>
    setFilters(({ current, previous }) => {
      const next = { ...current, ...patch };
      if (sameFilter(next, current)) return { current, previous };
      if (previous && sameFilter(next, previous)) return { current: next };
      return { current: next, previous: current };
    });
  const setDraft = (threadId: string, draft: ReplyDraft | undefined) =>
    setDrafts((current) => {
      const next = { ...current };
      if (draft) next[threadId] = draft;
      else delete next[threadId];
      return next;
    });
  const scrollToThread = (threadId: string) =>
    // After the tab is brought forward and the list has the thread. A tab shown for the first time
    // mounts later and scrolls to the selected thread itself.
    window.setTimeout(() => scrollListTo(threadId), 50);

  /** Shows a thread: see {@link select}. */
  const showThread = (thread: Thread, isInText: boolean) => {
    // The list keeps the reference it was filtered by, whatever the move does to the editor's.
    setListPin((pin) => ({
      at: pin?.at ?? { chapter: listLocation.chapter, verse: listLocation.verse },
      target: { chapter: thread.chapter, verse: thread.verse },
    }));
    if (thread.chapter === 1) {
      setSelectedElsewhereId(undefined);
      const verseText = verses[thread.verse - 1] ?? '';
      showFocus({
        owner: OWNER,
        cardId: thread.id,
        range: { start: thread.verse, end: thread.verse },
        marks: thread.selectedText
          ? [
              {
                verse: thread.verse,
                text: thread.selectedText,
                start: anchorStart(verseText, thread),
              },
            ]
          : undefined,
        // A new key each time: showing a thread starts its card afresh (original text hidden).
        annotation: isInText ? (
          <InTextThreadCard key={`${thread.id}-${Date.now()}`} threadId={thread.id} />
        ) : undefined,
        toolbar: isInText ? <ThreadStepper threadId={thread.id} /> : undefined,
        isUndimmedOnHover: true,
        // Replying in the thread under the verse is work inside the range.
        endsOnClick: isInText ? 'outsideRange' : 'anywhere',
      });
      return;
    }
    if (focus || takeover) showProjectText();
    setSelectedElsewhereId(thread.id);
    goTo({ book: COMBINED_BOOK, chapter: thread.chapter, verse: thread.verse });
  };
  /**
   * Selects a thread. In Genesis 1 the editor dims around its verse, marks its words and, unless
   * the thread dialog shows it instead (`isInText` false), shows the thread under the verse with
   * Previous / Next comment in the editor's bar.
   */
  const select = (thread: Thread, isInText = true) => showThread(thread, isInText);
  const toggleSelect = (thread: Thread, isActive: boolean) => {
    if (!isActive) select(thread);
    else if (thread.chapter === 1) showProjectText();
    else setSelectedElsewhereId(undefined);
  };

  const cancelNew = () => {
    setNewComment(undefined);
    if (isNewCommentShown) showProjectText();
  };

  /**
   * Starts a new comment on `anchorText` in the verse, or on the word at `start` without it: its
   * words marked, its card under the verse. Only Genesis 1 has text to anchor to and to show the
   * card in; elsewhere the editor only moves to the verse.
   */
  const openNew = (chapter: number, verse: number, anchorText?: string, draft?: string, at = 0) => {
    const verseText = chapter === 1 ? (verses[verse - 1] ?? '') : '';
    let start = anchorText ? verseText.indexOf(anchorText) : -1;
    let text = anchorText ?? '';
    if (start < 0) {
      const word = wordAt(verseText, at);
      start = word.start;
      text = verseText.slice(word.start, word.end);
    }
    if (chapter !== 1 || !text) {
      goTo({ book: COMBINED_BOOK, chapter, verse });
      return;
    }
    keepNewComment(newComment);
    setNewComment({
      anchor: { chapter, verse, start, text },
      text: draft ?? tagOf(lastTagId).template,
      tagId: lastTagId,
      assign: '',
    });
    showFocus({
      owner: OWNER,
      cardId: NEW_COMMENT_CARD_ID,
      range: { start: verse, end: verse },
      marks: [{ verse, text, start }],
      // A new key each time: the comment box takes the focus afresh.
      annotation: <InTextNewCommentCard key={Date.now()} />,
      toolbar: <NewCommentTitle chapter={chapter} verse={verse} />,
      isOutsideDimmed: false,
      endsOnClick: 'outsideRange',
    });
  };

  /** A thread's icon in the text shows the thread under its verse. */
  const openFromIcon = (threadId: string) => {
    const thread = threads.find((candidate) => candidate.id === threadId);
    if (thread) select(thread);
  };

  /**
   * "Open" in the list: the thread in the thread dialog only. The text is left as it is, and the
   * list marks the thread as the one open.
   */
  const openThreadFromList = (thread: Thread) => {
    setSelectedElsewhereId(thread.id);
    setDialog({ threadId: thread.id, key: Date.now() });
  };

  /**
   * "Open" on the card under a verse: the thread in the thread dialog, its card still under the
   * verse behind it and after it closes. The card shares the reply draft with the dialog.
   */
  const openThreadFromCard = (thread: Thread) => {
    setDialog({ threadId: thread.id, key: Date.now() });
  };

  /**
   * Shows a verse's comments: every comment on the verse in the list. A given thread (or, asked
   * for, the verse's first) is selected; otherwise nothing is.
   */
  const showVerse = (chapter: number, verse: number, threadId?: string, selectFirst = false) => {
    applyFilter({ notes: { kind: 'preset', id: 'all' }, verses: 'verse' });
    const onVerse = threads.filter(
      (thread) => thread.chapter === chapter && thread.verse === verse,
    );
    const target =
      (threadId ? onVerse.find((thread) => thread.id === threadId) : undefined) ??
      (selectFirst ? onVerse[0] : undefined);
    if (target) {
      select(target);
      scrollToThread(target.id);
      return;
    }
    // Only the list: nothing is selected or shown in the text until the user picks a thread, and
    // the editor stays where it is (with the asking bet's focus, if it has one).
    setSelectedElsewhereId(undefined);
    if (focus?.owner === OWNER) showProjectText();
    // The list shows the asked-for verse while the editor stays.
    setListPin({ at: { chapter, verse } });
    if (onVerse[0]) scrollToThread(onVerse[0].id);
  };

  /** Adds a new thread on `anchor` with its first comment; returns it. */
  const createThread = (anchor: CommentAnchor, request: CommentRequestToSave) => {
    const verseText = anchor.chapter === 1 ? (verses[anchor.verse - 1] ?? '') : '';
    const isFormatted = !!request.rich?.some((run) => run.isBold || run.isItalic);
    const thread: Thread = {
      ...newCommentThread(anchor, request.tagId, verseText),
      id: newId('t'),
      status: request.resolve ? 'Resolved' : 'Todo',
      assignedUser: request.assign,
      comments: [
        {
          id: newId('c'),
          user: ME,
          date: nowIso(),
          contents: request.text,
          ...(isFormatted ? { rich: request.rich } : {}),
          ...(request.language && request.language !== DEFAULT_LANGUAGE
            ? { language: request.language }
            : {}),
          tagAdded: request.tagId,
          ...(request.assign ? { assignedUser: request.assign } : {}),
          ...(request.resolve ? { status: 'Resolved' as const } : {}),
        },
      ],
    };
    setThreads((current) => [...current, thread]);
    setLastTagId(request.tagId);
    return thread;
  };

  const saveNew = (resolve: boolean) => {
    if (!newComment || !isNewCommentTyped) return;
    const thread = createThread(newComment.anchor, {
      text: newComment.text.trim(),
      assign: newComment.assign,
      tagId: newComment.tagId,
      resolve,
    });
    setNewComment(undefined);
    // A new thread brings the Comments list forward with it selected.
    activateCommentsTab();
    select(thread);
    scrollToThread(thread.id);
  };

  /**
   * A status change that undoes the user's own change from the same day (resolved, then reopened,
   * or the other way round) cancels it: neither is recorded. Returns the comments without the
   * cancelled record (a comment that recorded only the status goes; one with text, an assignment or
   * a tag keeps those), or undefined when there is nothing to cancel.
   */
  const cancelStatusChange = (thread: Thread, status: Thread['status'], date: string) => {
    const index = thread.comments.findLastIndex((comment) => !!comment.status);
    const last = thread.comments[index];
    if (
      !last ||
      last.user !== ME ||
      last.status === status ||
      last.date.slice(0, 10) !== date.slice(0, 10)
    )
      return undefined;
    const rest: ThreadComment = { ...last, status: undefined };
    const isOnlyStatus = !rest.contents && rest.assignedUser === undefined && !rest.tagAdded;
    return isOnlyStatus
      ? thread.comments.filter((_, at) => at !== index)
      : thread.comments.map((comment, at) => (at === index ? rest : comment));
  };

  const saveReply = (threadId: string, request: CommentRequestToSave) => {
    setThreads((current) =>
      current.map((thread) => {
        if (thread.id !== threadId) return thread;
        const isAssignChanged = request.assign !== thread.assignedUser;
        const isTagChanged = request.tagId !== thread.tagId;
        let status: Thread['status'] | undefined;
        if (request.resolve) status = 'Resolved';
        else if (request.isUnresolved && thread.status === 'Resolved') status = 'Todo';
        const { reattach } = request;
        if (!request.text && !isAssignChanged && !isTagChanged && !status && !reattach)
          return { ...thread, isRead: true };
        const date = nowIso();
        const remaining = status ? cancelStatusChange(thread, status, date) : undefined;
        const recordedStatus = remaining ? undefined : status;
        const isFormatted = !!request.rich?.some((run) => run.isBold || run.isItalic);
        const comment: ThreadComment = {
          id: newId('c'),
          user: ME,
          date,
          contents: request.text,
          ...(isFormatted ? { rich: request.rich } : {}),
          ...(request.text && request.language && request.language !== DEFAULT_LANGUAGE
            ? { language: request.language }
            : {}),
          ...(isAssignChanged ? { assignedUser: request.assign } : {}),
          ...(isTagChanged ? { tagAdded: request.tagId } : {}),
          ...(recordedStatus ? { status: recordedStatus } : {}),
        };
        const hasRecord =
          !!request.text || isAssignChanged || isTagChanged || !!recordedStatus || !!reattach;
        // Reattaching moves the thread to the new words, its context taken from the verse as it
        // reads now.
        const anchor = reattach
          ? {
              chapter: reattach.chapter,
              verse: reattach.verse,
              selectedText: reattach.text,
              ...contextAt(verses[reattach.verse - 1] ?? '', reattach.start, reattach.text.length),
              verseAtCreation: verses[reattach.verse - 1],
            }
          : {};
        return {
          ...thread,
          ...anchor,
          comments: [...(remaining ?? thread.comments), ...(hasRecord ? [comment] : [])],
          assignedUser: request.assign,
          tagId: request.tagId,
          status: status ?? thread.status,
          isRead: true,
        };
      }),
    );
    setDraft(threadId, undefined);
    if (dialog?.threadId === threadId) setDialog(undefined);
  };

  const saveListReply = (thread: Thread, outcome?: ReplyOutcome) => {
    const draft = drafts[thread.id];
    saveReply(thread.id, {
      text: draft?.text.trim() ?? '',
      rich: draft?.rich,
      language: draft?.language,
      assign: draft?.assign ?? thread.assignedUser,
      tagId: draft?.tagId ?? thread.tagId,
      resolve: outcome === 'resolve',
      reattach: draft?.reattach,
      isUnresolved: outcome === 'reopen',
    });
  };

  /**
   * Save and resolve: puts the chosen version in the verse. The conflict's History records the
   * decision only when it differs from the last one, and the thread gets no comment row for it.
   */
  const saveChoice = (threadId: string, choice: ConflictChoice) => {
    const thread = threads.find((candidate) => candidate.id === threadId);
    if (!thread?.conflict || conflictState(thread, verses) !== 'open') return;
    const date = nowIso();
    const decision = { choice, who: ME, date };
    const lastDecided = thread.conflict.history.findLast((entry) => entry.type === 'decided');
    const isChange = lastDecided?.type !== 'decided' || lastDecided.choice !== choice;
    setVerseText(thread.verse, conflictVersion(thread.conflict, choice));
    setThreads((current) =>
      current.map((candidate) =>
        candidate.id === threadId && candidate.conflict
          ? {
              ...candidate,
              status: 'Resolved',
              isRead: true,
              conflict: {
                ...candidate.conflict,
                decision,
                history: isChange
                  ? [...candidate.conflict.history, { type: 'decided', ...decision }]
                  : candidate.conflict.history,
              },
            }
          : candidate,
      ),
    );
  };

  /**
   * Reopen: brings the choice back, and the automatic result (A) back into the verse. Not recorded
   * anywhere — only a changed decision is.
   */
  const reopen = (threadId: string) => {
    const thread = threads.find((candidate) => candidate.id === threadId);
    const conflict = thread?.conflict;
    if (!thread || !conflict?.decision || conflictState(thread, verses) !== 'decided') return;
    if (conflict.decision.choice !== 'A') setVerseText(thread.verse, conflict.a);
    setThreads((current) =>
      current.map((candidate) =>
        candidate.id === threadId
          ? {
              ...candidate,
              status: 'Todo',
              conflict: { ...conflict, decision: undefined },
            }
          : candidate,
      ),
    );
  };

  /** Edits a comment of the user's own in place, starting from its text. */
  const startEdit = (threadId: string, commentId: string) => {
    const comment = threads
      .find((thread) => thread.id === threadId)
      ?.comments.find((candidate) => candidate.id === commentId);
    if (!comment || comment.user !== ME) return;
    setEdit({ threadId, commentId, text: comment.contents, rich: comment.rich });
  };
  const saveEdit = () => {
    if (!edit || !edit.text.trim()) return;
    const isFormatted = !!edit.rich?.some((run) => run.isBold || run.isItalic);
    setThreads((current) =>
      current.map((thread) =>
        thread.id === edit.threadId
          ? {
              ...thread,
              comments: thread.comments.map((comment) =>
                comment.id === edit.commentId
                  ? {
                      ...comment,
                      contents: edit.text.trim(),
                      rich: isFormatted ? edit.rich : undefined,
                      editedDate: nowIso(),
                    }
                  : comment,
              ),
            }
          : thread,
      ),
    );
    setEdit(undefined);
  };
  /**
   * Deletes a comment of the user's own. The thread's only comment takes the thread with it; a
   * reply that assigned, tagged or resolved the thread leaves it as the comments before it did.
   */
  const deleteComment = (threadId: string, commentId: string) => {
    const thread = threads.find((candidate) => candidate.id === threadId);
    const comment = thread?.comments.find((candidate) => candidate.id === commentId);
    if (!thread || !comment || comment.user !== ME) return;
    if (edit?.commentId === commentId) setEdit(undefined);
    if (thread.comments.length === 1) {
      setThreads((current) => current.filter((candidate) => candidate.id !== threadId));
      setDraft(threadId, undefined);
      if (dialog?.threadId === threadId) setDialog(undefined);
      if (focus?.owner === OWNER && focus.cardId === threadId) showProjectText();
      if (selectedElsewhereId === threadId) setSelectedElsewhereId(undefined);
      return;
    }
    const comments = thread.comments.filter((candidate) => candidate.id !== commentId);
    let { assignedUser, tagId, status } = thread;
    if (comment.assignedUser !== undefined)
      assignedUser = comments.findLast((c) => c.assignedUser !== undefined)?.assignedUser ?? '';
    if (comment.tagAdded !== undefined)
      tagId = comments.findLast((c) => c.tagAdded !== undefined)?.tagAdded ?? thread.tagId;
    if (comment.status !== undefined)
      status = comments.findLast((c) => c.status !== undefined)?.status ?? 'Todo';
    setThreads((current) =>
      current.map((candidate) =>
        candidate.id === threadId
          ? { ...candidate, comments, assignedUser, tagId, status }
          : candidate,
      ),
    );
  };

  /**
   * A "dialog" request: the thread dialog over the current screen, for a thread on the verse or a
   * new comment there; the Comments tab and its filters stay as they are.
   */
  const openDialog = (request: Extract<CommentRequest, { kind: 'dialog' }>) => {
    const onVerse = threads.filter(
      (thread) => thread.chapter === request.chapter && thread.verse === request.verse,
    );
    const thread =
      onVerse.find((candidate) => candidate.id === request.threadId) ??
      (request.isNew ? undefined : onVerse[0]);
    if (thread) {
      setDialog({ threadId: thread.id, key: Date.now() });
      return;
    }
    const verseText = request.chapter === 1 ? (verses[request.verse - 1] ?? '') : '';
    let start = request.anchorText ? verseText.indexOf(request.anchorText) : -1;
    let text = request.anchorText ?? '';
    if (start < 0) {
      const word = wordAt(verseText, 0);
      start = word.start;
      text = verseText.slice(word.start, word.end);
    }
    setDraft(NEW_DIALOG_DRAFT_ID, {
      text: request.draft ?? tagOf(lastTagId).template,
      tagId: lastTagId,
    });
    setDialog({
      threadId: NEW_DIALOG_DRAFT_ID,
      key: Date.now(),
      anchor: { chapter: request.chapter, verse: request.verse, start, text },
    });
  };
  /** Saves the new comment written in the thread dialog; the user stays where they were. */
  const saveNewFromDialog = (resolve: boolean) => {
    const draft = drafts[NEW_DIALOG_DRAFT_ID];
    const anchor = draft?.reattach ?? dialog?.anchor;
    if (!anchor || !draft || !hasOwnText(draft.text, draft.tagId)) return;
    createThread(anchor, {
      text: draft.text.trim(),
      rich: draft.rich,
      language: draft.language,
      assign: draft.assign ?? '',
      tagId: draft.tagId ?? lastTagId,
      resolve,
    });
    setDraft(NEW_DIALOG_DRAFT_ID, undefined);
    setDialog(undefined);
  };

  // Requests from other bets, and Insert comment…'s shortcut, run against the current state. This
  // runs in the overlay, so it hears them whether or not the tab was ever shown.
  const handleRequest = (request: CommentRequest) => {
    if (request.kind === 'dialog') {
      openDialog(request);
      return;
    }
    setReturnTo(request.returnTo);
    activateCommentsTab();
    if (request.kind === 'new')
      openNew(request.chapter, request.verse, request.anchorText, request.draft);
    else showVerse(request.chapter, request.verse, request.threadId, request.selectFirst);
  };
  const insertAtSelection = () => {
    const selection = location.chapter === 1 ? selectionInProjectText() : undefined;
    const { verse } = selection ?? location;
    const verseText = location.chapter === 1 ? (verses[verse - 1] ?? '') : '';
    let anchorText: string | undefined;
    if (selection && selection.end > selection.start) {
      const { start } = wordAt(verseText, selection.start);
      const end = Math.max(
        selection.end,
        wordAt(verseText, Math.max(selection.end - 1, start)).end,
      );
      anchorText = verseText.slice(start, end).trim() || undefined;
    }
    openNew(location.chapter, verse, anchorText, undefined, selection?.start ?? 0);
  };
  const inTextActions: CommentsActions = {
    setDraft,
    saveReply: saveListReply,
    saveChoice,
    reopen,
    popOut: openThreadFromCard,
    select: (thread) => {
      select(thread);
      scrollToThread(thread.id);
    },
    setNewComment: (patch) => setNewComment((current) => current && { ...current, ...patch }),
    saveNew,
    cancelNew,
    startEdit,
    setEdit: (patch) => setEdit((current) => current && { ...current, ...patch }),
    saveEdit,
    cancelEdit: () => setEdit(undefined),
    deleteComment,
    setRead,
  };
  const insertAt = (target: EditorActionTarget) =>
    openNew(target.chapter, target.verse, target.selectedText?.trim() || undefined);
  const latest = useRef({
    handleRequest,
    insertAtSelection,
    insertAt,
    openFromIcon,
    inTextActions,
  });
  useEffect(() => {
    latest.current = { handleRequest, insertAtSelection, insertAt, openFromIcon, inTextActions };
  });
  // The thread card under a verse reads the threads and drafts from here; its actions always run
  // against the latest state.
  const liveActions = useMemo<CommentsActions>(
    () => ({
      setDraft: (...args) => latest.current.inTextActions.setDraft(...args),
      saveReply: (...args) => latest.current.inTextActions.saveReply(...args),
      saveChoice: (...args) => latest.current.inTextActions.saveChoice(...args),
      reopen: (...args) => latest.current.inTextActions.reopen(...args),
      popOut: (...args) => latest.current.inTextActions.popOut(...args),
      select: (...args) => latest.current.inTextActions.select(...args),
      setNewComment: (...args) => latest.current.inTextActions.setNewComment(...args),
      saveNew: (...args) => latest.current.inTextActions.saveNew(...args),
      cancelNew: () => latest.current.inTextActions.cancelNew(),
      startEdit: (...args) => latest.current.inTextActions.startEdit(...args),
      setEdit: (...args) => latest.current.inTextActions.setEdit(...args),
      saveEdit: () => latest.current.inTextActions.saveEdit(),
      cancelEdit: () => latest.current.inTextActions.cancelEdit(),
      deleteComment: (...args) => latest.current.inTextActions.deleteComment(...args),
      setRead: (...args) => latest.current.inTextActions.setRead(...args),
    }),
    [],
  );
  useEffect(() => {
    publishCommentsLive({
      threads,
      drafts,
      listedIds: listed.map((thread) => thread.id),
      newComment,
      edit,
      actions: liveActions,
    });
  }, [threads, drafts, listed, newComment, edit, liveActions]);
  useEffect(() => () => publishCommentsLive(undefined), []);
  useEffect(
    () => subscribeToCommentRequests((request) => latest.current.handleRequest(request)),
    [],
  );
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === INSERT_COMMENT_KEY
      ) {
        event.preventDefault();
        latest.current.insertAtSelection();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  // Each unresolved thread's icon in the project text, before the words it is anchored to.
  useEffect(() => {
    setTextDecorations(
      OWNER,
      threads
        .filter((thread) => thread.status !== 'Resolved')
        .map(
          (thread): TextDecoration => ({
            id: thread.id,
            chapter: thread.chapter,
            verse: thread.verse,
            text: thread.selectedText,
            start:
              thread.chapter === 1
                ? anchorStart(verses[thread.verse - 1] ?? '', thread)
                : undefined,
            icon: (
              <ThreadIcon
                thread={thread}
                className="tw:size-3.5"
                isUnsaved={unsavedSet.has(thread.id)}
              />
            ),
            label: unsavedSet.has(thread.id)
              ? `${iconLabel(thread, verses)}${STRINGS.unsavedIconSuffix}`
              : iconLabel(thread, verses),
            onClick: () => latest.current.openFromIcon(thread.id),
            isUnderlined: thread.type !== 'Conflict',
          }),
        ),
    );
  }, [threads, verses, unsavedSet, setTextDecorations]);
  useEffect(() => () => setTextDecorations(OWNER, []), [setTextDecorations]);

  // Insert comment… in the project text's right-click menu and the editor's ☰ menu.
  useEffect(() => {
    setEditorActions(OWNER, [
      {
        id: 'combined-comments-insert-comment',
        label: STRINGS.insertComment,
        // The editor's ☰ menu already has Insert comment; it runs this action.
        menuCommand: 'platformScriptureEditor.insertCommentAtSelection',
        onSelect: (target) => latest.current.insertAt(target),
      },
    ]);
    return () => setEditorActions(OWNER, []);
  }, [setEditorActions]);

  const isUnsavedFilter = sameFilter({ ...filter, notes: UNSAVED_NOTES }, filter);
  // A comment left unsaved brings the list to "Unsaved comments", the filter before one step back.
  // Only a rise in the count switches.
  const unsavedCountRef = useRef(unsavedCount);
  useEffect(() => {
    const isNewUnsaved = unsavedCount > unsavedCountRef.current;
    unsavedCountRef.current = unsavedCount;
    if (!isNewUnsaved || isUnsavedFilter) return;
    setListPin(undefined);
    setReturnTo(undefined);
    setFilters(({ current }) => ({
      current: { notes: UNSAVED_NOTES, verses: 'all', search: '' },
      previous: current,
    }));
  }, [unsavedCount, isUnsavedFilter]);
  // The last unsaved comment saved or cancelled: the list goes back to the filter before.
  useEffect(() => {
    if (unsavedCount > 0 || !isUnsavedFilter) return;
    setFilters(({ previous }) => ({ current: previous ?? FIRST_FILTER }));
  }, [unsavedCount, isUnsavedFilter]);

  /** Moving on in the list (filters, sort, another thread) drops the way back. */
  const movingOn =
    <Args extends unknown[]>(run: (...args: Args) => void) =>
    (...args: Args) => {
      setReturnTo(undefined);
      run(...args);
    };
  // The tab draws the list from this; its handlers run against the state of this render.
  const view: ListView = {
    filter,
    canRestoreFilter: !!filters.previous,
    // Changing the filter by hand lets the list follow the editor again.
    restoreFilter: movingOn(() => {
      setListPin(undefined);
      setFilters(({ current, previous }) => ({ current: previous ?? current }));
    }),
    applyFilter: movingOn((patch: Partial<ListFilter>) => {
      setListPin(undefined);
      applyFilter(patch);
    }),
    sort,
    setSort: movingOn(setSort),
    listed,
    waiting,
    selectedId,
    selectedElsewhereId,
    selectedThread,
    toggleSelect: movingOn(toggleSelect),
    openThread: movingOn(openThreadFromList),
    returnTo,
    goBack: () => {
      if (!returnTo) return;
      setReturnTo(undefined);
      // A comment shown in the text gives way, so what the other tab shows can take over.
      if (focus?.owner === OWNER) showProjectText();
      setSelectedElsewhereId(undefined);
      activateTab(returnTo.tabId);
      returnTo.onReturn?.();
    },
    unsavedCount,
    unsavedOf: (thread) => {
      if (!unsavedSet.has(thread.id)) return undefined;
      if (edit?.threadId === thread.id)
        return {
          label: STRINGS.unsavedEdit,
          text: edit.text,
          onSave: saveEdit,
          onCancel: () => setEdit(undefined),
        };
      return {
        label: STRINGS.unsavedReply,
        text: drafts[thread.id]?.text ?? '',
        onSave: () => saveListReply(thread),
        onCancel: () => setDraft(thread.id, undefined),
      };
    },
    leftNew: leftNew.map((draft) => {
      const drop = () => setLeftNew((list) => list.filter((entry) => entry.id !== draft.id));
      return {
        id: draft.id,
        reference: refLabel(draft.anchor.chapter, draft.anchor.verse),
        label: STRINGS.unsavedNew(draft.anchor.text),
        text: draft.text,
        onSave: () => {
          createThread(draft.anchor, {
            text: draft.text.trim(),
            assign: draft.assign,
            tagId: draft.tagId,
            resolve: false,
          });
          drop();
        },
        onCancel: drop,
        onResume: () => {
          drop();
          openNew(draft.anchor.chapter, draft.anchor.verse, draft.anchor.text, draft.text);
          setNewComment(
            (current) => current && { ...current, tagId: draft.tagId, assign: draft.assign },
          );
        },
      };
    }),
    // Shown by the user while comments are unsaved: the list shows them, the filter before one
    // step back. Not when this bet brought the tab forward itself (a save, a request).
    onShown: () => {
      if (Date.now() - activatedAtRef.current < 500) return;
      if (unsavedCount === 0 || isUnsavedFilter) return;
      setListPin(undefined);
      setReturnTo(undefined);
      applyFilter({ notes: UNSAVED_NOTES, verses: 'all', search: '' });
    },
  };
  useEffect(() => publishListView(view));
  useEffect(() => () => publishListView(undefined), []);

  const isNewInDialog = !!dialog?.anchor;
  return (
    <>
      <UnsavedTabDot count={unsavedCount} />
      {dialog && dialogThread && (
        <CommentThreadDialog
          key={dialog.key}
          thread={dialogThread}
          isNew={isNewInDialog}
          draft={drafts[dialogThread.id]}
          onDraft={(draft) => setDraft(dialogThread.id, draft)}
          onSave={(outcome) =>
            isNewInDialog ? saveNewFromDialog(false) : saveListReply(dialogThread, outcome)
          }
          onSaveChoice={(choice) => saveChoice(dialogThread.id, choice)}
          onReopen={() => reopen(dialogThread.id)}
          onClose={() => {
            setDialog(undefined);
            if (isNewInDialog) setDraft(NEW_DIALOG_DRAFT_ID, undefined);
          }}
        />
      )}
    </>
  );
}

/** The Comments tab: the list, drawn from the state {@link CommentsController} keeps. */
function CommentsListPanel() {
  const view = useListView();
  const [panel, setPanel] = useState<HTMLDivElement>();
  const panelRef = useCallback(
    (element: HTMLDivElement | null) => setPanel(element ?? undefined),
    [],
  );
  // Hidden case: the tab stays mounted in the background; showing it again counts as going to it.
  const isShown = useIsShown(panel);
  const onShownRef = useRef(view?.onShown);
  useEffect(() => {
    onShownRef.current = view?.onShown;
  });
  useEffect(() => {
    if (isShown) onShownRef.current?.();
  }, [isShown]);
  // Opened by a "show" request, the tab mounts with a thread already selected: bring it into view.
  useEffect(() => {
    const selectedId = view?.selectedId;
    if (selectedId) scrollListTo(selectedId);
    // Only on mount; later selections scroll from where they are made.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!view) return undefined;
  const {
    filter,
    canRestoreFilter,
    restoreFilter,
    applyFilter,
    sort,
    setSort,
    listed,
    waiting,
    selectedElsewhereId,
    selectedThread,
    toggleSelect,
    openThread,
    returnTo,
    goBack,
    unsavedCount,
    unsavedOf,
    leftNew,
  } = view;
  const isUnsavedShown = sameFilter({ ...filter, notes: UNSAVED_NOTES }, filter);
  const isNotesFilter = (notes: NotesFilter) => sameFilter({ ...filter, notes }, filter);
  const notesItem = (notes: NotesFilter, label: ReactNode, key: string) => (
    <DropdownMenuItem key={key} onSelect={() => applyFilter({ notes })}>
      <Check className={`tw:size-4 ${isNotesFilter(notes) ? '' : 'tw:invisible'}`} />
      {label}
    </DropdownMenuItem>
  );
  const versesLabel = VERSES_SCOPES.find((scope) => scope.id === filter.verses)?.label ?? '';
  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
  };

  return (
    <div
      ref={panelRef}
      className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background tw:text-foreground"
    >
      <div className="tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-1 tw:border-b tw:p-1">
        {/* The caption: the verses and comments filters as dropdowns, and Clear filters while
            they differ from the start. Narrow, it takes a row of its own. */}
        <div
          role="group"
          aria-label={STRINGS.filters}
          className="tw:flex tw:min-w-0 tw:items-center tw:gap-1"
        >
          <span className="tw:flex tw:min-w-0 tw:items-center tw:text-xs tw:font-medium tw:text-muted-foreground">
            <DropdownMenu>
              <FilterChipTrigger name={STRINGS.versesFilter} value={versesLabel} />
              <DropdownMenuContent collisionPadding={8} align="start">
                {VERSES_SCOPES.map((scope) => (
                  <DropdownMenuItem
                    key={scope.id}
                    onSelect={() => applyFilter({ verses: scope.id })}
                  >
                    <Check
                      className={`tw:size-4 ${filter.verses === scope.id ? '' : 'tw:invisible'}`}
                    />
                    {scope.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <span className="tw:shrink-0 tw:px-0.5" aria-hidden>
              ·
            </span>
            <DropdownMenu>
              <FilterChipTrigger
                name={STRINGS.commentsFilter}
                value={notesChipLabel(filter.notes)}
                detail={STRINGS.listedCount(listed.length)}
              />
              <DropdownMenuContent collisionPadding={8} align="start">
                {PRESETS.filter(
                  (preset) => preset.id !== 'unsaved' || unsavedCount > 0 || isUnsavedShown,
                ).map((preset) =>
                  notesItem({ kind: 'preset', id: preset.id }, preset.label, preset.id),
                )}
                <DropdownMenuSeparator />
                {PROJECT_TAGS.map((tag) =>
                  notesItem(
                    { kind: 'tag', tagId: tag.id },
                    <>
                      <TagIcon tag={tag} />
                      {tag.name}
                    </>,
                    `tag-${tag.id}`,
                  ),
                )}
                {notesItem(
                  { kind: 'conflicts' },
                  <>
                    <TagIcon tag={tagOf(-1)} />
                    {STRINGS.conflicts}
                  </>,
                  'conflicts',
                )}
                {filter.notes.kind === 'waiting' && (
                  <>
                    <DropdownMenuSeparator />
                    {notesItem({ kind: 'waiting' }, WAITING_FILTER_NAME, 'waiting')}
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            {!sameFilter(filter, FIRST_FILTER) && (
              <IconButton
                label={STRINGS.clearFilters}
                className="tw:size-6 tw:shrink-0"
                onClick={() => applyFilter(FIRST_FILTER)}
              >
                <X className="tw:size-3.5" />
              </IconButton>
            )}
          </span>
        </div>
        <SearchBox search={filter.search} onSearch={(search) => applyFilter({ search })} />
        <div className="tw:ms-auto tw:flex tw:items-center tw:gap-1">
          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="tw:size-8"
                    aria-label={STRINGS.viewOptions}
                  >
                    <EllipsisVertical />
                  </Button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent>{STRINGS.viewOptions}</TooltipContent>
            </Tooltip>
            <DropdownMenuContent collisionPadding={8} align="end">
              <DropdownMenuLabel>{STRINGS.edit}</DropdownMenuLabel>
              <WithReason
                reason={listed.length ? undefined : STRINGS.noCommentsListed}
                className="tw:block"
              >
                <DropdownMenuItem disabled={!listed.length} onSelect={() => copy(copyText(listed))}>
                  {STRINGS.copyAll}
                </DropdownMenuItem>
              </WithReason>
              <WithReason
                reason={selectedThread ? undefined : STRINGS.noCommentSelected}
                className="tw:block"
              >
                <DropdownMenuItem
                  disabled={!selectedThread}
                  onSelect={() => selectedThread && copy(copyText([selectedThread]))}
                >
                  {STRINGS.copySelected}
                </DropdownMenuItem>
              </WithReason>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>{STRINGS.view}</DropdownMenuLabel>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <ArrowUpDown className="tw:size-4" />
                  {STRINGS.sort}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent collisionPadding={8}>
                  <DropdownMenuRadioGroup
                    value={sort}
                    onValueChange={(value) =>
                      setSort(SORTS.find((option) => option.id === value)?.id ?? 'verse')
                    }
                  >
                    {SORTS.map((option) => (
                      <DropdownMenuRadioItem key={option.id} value={option.id}>
                        {option.label}
                      </DropdownMenuRadioItem>
                    ))}
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {/* After a filter change, a row like the waiting one below brings the filter back. */}
      {canRestoreFilter && (
        <div
          role="status"
          className="tw:flex tw:shrink-0 tw:items-center tw:gap-2 tw:border-b tw:px-3 tw:py-1 tw:text-xs"
        >
          <span className="tw:text-muted-foreground">{STRINGS.filterChanged}</span>
          <Button
            variant="link"
            size="sm"
            className="tw:h-auto tw:p-0 tw:text-xs"
            onClick={restoreFilter}
          >
            <ArrowLeft className="tw:size-3" />
            {STRINGS.backToPreviousFilter}
          </Button>
        </div>
      )}
      {waiting.length > 0 && filter.notes.kind !== 'waiting' && (
        <div className="tw:shrink-0 tw:border-b tw:px-3 tw:py-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="link"
                size="sm"
                className="tw:h-auto tw:p-0 tw:text-xs"
                onClick={() => applyFilter({ notes: { kind: 'waiting' }, verses: 'all' })}
              >
                {STRINGS.waiting(waiting.length)}
              </Button>
            </TooltipTrigger>
            {/* Left of the link, so it does not cover the list. The library's arrow is placed for
                tooltips above and below only, so this one goes without it. */}
            <TooltipContent side="left" sideOffset={6} showArrow={false} className="tw:max-w-xs">
              {STRINGS.waitingTooltip}
            </TooltipContent>
          </Tooltip>
        </div>
      )}
      <div
        ref={(element) => {
          listElement.current = element ?? undefined;
        }}
        role="listbox"
        aria-label={STRINGS.comments}
        className="tw:flex-1 tw:overflow-auto tw:[scrollbar-gutter:stable]"
      >
        {isUnsavedShown &&
          leftNew.map((work) => (
            <div
              key={work.id}
              role="option"
              aria-selected={false}
              tabIndex={0}
              onClick={work.onResume}
              onKeyDown={(event) => {
                if (event.target !== event.currentTarget) return;
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  work.onResume();
                }
              }}
              className="tw:cursor-pointer tw:border-b tw:px-3 tw:py-2 tw:outline-none tw:hover:bg-muted/30 tw:focus-visible:ring-1 tw:focus-visible:ring-ring"
            >
              <p className="tw:text-sm tw:font-medium">{STRINGS.newCommentAt(work.reference)}</p>
              <UnsavedBlock work={work} />
            </div>
          ))}
        {listed.map((thread) => (
          <ListThread
            key={thread.id}
            thread={thread}
            isSelectedElsewhere={selectedElsewhereId === thread.id}
            onSelect={toggleSelect}
            onOpen={openThread}
            unsaved={unsavedOf(thread)}
          />
        ))}
        {listed.length === 0 && !(isUnsavedShown && leftNew.length > 0) && (
          <p className="tw:p-4 tw:text-sm tw:text-muted-foreground">{STRINGS.noMatches}</p>
        )}
      </div>
      {returnTo && (
        <div className="tw:shrink-0 tw:border-t tw:p-2">
          <Button size="lg" className="tw:h-14 tw:w-full tw:text-base" onClick={goBack}>
            <ArrowLeft className="tw:size-5" />
            {STRINGS.backTo(returnTo.label)}
          </Button>
        </div>
      )}
    </div>
  );
}

export const commentsBet: CombinedBet = {
  id: 'comments',
  name: 'Comments',
  description:
    'The Comments tab as the Comments list: filters in its caption (after a change, “Back to previous filter” undoes it), ' +
    'search and ⋮. Click a comment, or its icon in the text: the whole thread shows under its ' +
    'verse, as a checking question does — reply, assign, Save or Resolve there; ✕ or clicking ' +
    'the card again goes back to the text. Try the conflict on 1:3 (choose A, B or Combine: the ' +
    'verse changes), “Open” for the whole thread in a dialog (from the list it leaves the text as it is; from a card the card stays), the “waiting for you in other chapters” link, ' +
    'and a new comment: select a word in the text and press Ctrl+Shift+N. Unsaved comments never ' +
    'block moving on: leave one and the Comments tab gets a dot; going to the tab lists them.',
  tabs: [
    {
      column: 'resources',
      replacesWebViewType: COMMENT_LIST_WEB_VIEW_TYPE,
      tab: {
        id: COMMENTS_TAB_ID,
        tabTitle: STRINGS.tabTitle,
        tabIconName: 'message-square',
        tabTooltip: STRINGS.tabTooltip,
        webViewType: COMMENT_LIST_WEB_VIEW_TYPE,
        content: <CommentsListPanel />,
      },
    },
  ],
  initialActiveTabIds: [COMMENTS_TAB_ID],
  overlay: <CommentsController />,
};
