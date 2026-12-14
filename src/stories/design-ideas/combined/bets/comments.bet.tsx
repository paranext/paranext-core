/**
 * The Comments bet: Simple's Comments tab rebuilt as the Comments list of the "Comments and
 * Conflict Notes" design sketch — Paratext 9's project notes, called comments. Its caption holds
 * the filters (verses, comments, with previous and next filter settings), then search, Expand all
 * and view options; a link under it counts the comments waiting for the user in other chapters.
 * Each thread is a card: its tag icon, reference, author and assignee, the words it is anchored to
 * in context, and its last comment; selecting it expands it with every comment and a reply box
 * (Assign to, Save or Save and resolve). Conflict comments offer the choice of which change to
 * keep, and putting a choice in changes the project text. "Open" opens the thread in the comment
 * window, a dialog that also starts new comments.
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
  Textarea,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from 'platform-bible-react';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  ChevronUp,
  EllipsisVertical,
  Search,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import type { CombinedBet } from '../combined-bet.model';
import {
  type CommentRequest,
  publishCommentSummaries,
  subscribeToCommentRequests,
} from '../combined-comments.store';
import {
  cardSelectionClassName,
  type CardSelection,
  type TextDecoration,
  useCardSelection,
  useCombinedEditor,
} from '../combined-editor.context';
import { COMBINED_BOOK } from '../combined-text.data';
import {
  AssignSelect,
  CommentRows,
  ConflictBody,
  ConflictSummary,
  SaveSplit,
  TagIcon,
  ThreadHeader,
  ThreadIcon,
} from './comments-thread';
import {
  anchorStart,
  canResolve,
  type ConflictChoice,
  conflictHeading,
  conflictState,
  conflictVersion,
  contextAt,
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
  TAGS,
  tagOf,
  type Thread,
  type ThreadComment,
  VERSES_SCOPES,
  WAITING_FILTER_NAME,
  wordAt,
} from './comments-data';
import {
  type CommentAnchor,
  type CommentRequestToSave,
  CommentWindow,
  type CommentWindowState,
} from './comments-window';
import { InTextThreadCard } from './comments-in-text';
import { type CommentsActions, publishCommentsLive, type ReplyDraft } from './comments-live.store';

const STRINGS = {
  tabTitle: '%webView_legacyCommentManager_commentList_title%',
  tabTooltip: 'Comments (formerly called Notes)',
  filters: 'Filters',
  previousFilter: 'Previous filter settings',
  nextFilter: 'Next filter settings',
  versesFilter: 'Verses filter',
  commentsFilter: 'Comments filter',
  listedCount: (count: number) => `${count} listed`,
  conflicts: 'Conflicts',
  clearFilters: 'Clear filters',
  search: 'Search comment content',
  expandAll: 'Expand all',
  collapseAll: 'Collapse all',
  viewOptions: 'View options',
  edit: 'Edit',
  view: 'View',
  copyAll: 'Copy all comments',
  copySelected: 'Copy selected comment',
  sort: 'Sort',
  comments: 'Comments',
  noMatches: 'No comments match your filter settings (in the toolbar of this window).',
  waiting: (count: number) =>
    `${count} ${count === 1 ? 'comment' : 'comments'} waiting for you in other chapters`,
  waitingTooltip:
    'Show the unread or unresolved comments in other chapters that are assigned to you or are in discussions you started or replied to',
  open: 'Open',
  expandComment: 'Expand comment',
  collapseComment: 'Collapse comment',
  cancel: 'Cancel',
  collapse: 'Collapse',
  alreadyResolved: 'This comment is already resolved.',
  restricted: (tag: string) => `Only the comment’s creator can resolve a “${tag}” comment.`,
};

const OWNER = 'comments';
const COMMENTS_TAB_ID = 'combined-comments-tab';
const COMMENT_LIST_WEB_VIEW_TYPE = 'legacyCommentManager.commentListPanel';
/** The editor focus a new comment's window shows: its anchored words marked. */
const NEW_COMMENT_CARD_ID = 'combined-comments-new-comment';
/** Insert comment… on the words selected in the project text, as Paratext's editor binds it. */
const INSERT_COMMENT_KEY = 'n';

/** Which threads Expand all, or the user, expanded or collapsed. */
type ExpandedIds = { expandAll: boolean; expanded: string[]; collapsed: string[] };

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
    <Tooltip>
      <TooltipTrigger asChild>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="tw:h-6 tw:max-w-56 tw:min-w-0 tw:shrink tw:gap-0.5 tw:px-1 tw:text-xs tw:font-medium"
            aria-label={name}
          >
            <span className="tw:truncate">{value}</span>
            <ChevronDown className="tw:size-3 tw:shrink-0" />
          </Button>
        </DropdownMenuTrigger>
      </TooltipTrigger>
      <TooltipContent>{`${name}: ${value}${detail ? ` · ${detail}` : ''}`}</TooltipContent>
    </Tooltip>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  className = '',
  variant = 'ghost',
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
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
          disabled={disabled}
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

type ListThreadProps = {
  thread: Thread;
  /** Selected while it has no project text to focus (another chapter). */
  isSelectedElsewhere: boolean;
  expandedIds: ExpandedIds;
  draft: ReplyDraft | undefined;
  onSelect: (thread: Thread, isActive: boolean) => void;
  onOpen: (thread: Thread) => void;
  onToggleExpanded: (threadId: string, isExpanded: boolean) => void;
  onDraft: (threadId: string, draft: ReplyDraft | undefined) => void;
  onSave: (thread: Thread, resolve: boolean) => void;
  onSaveChoice: (threadId: string, choice: ConflictChoice) => void;
  onReopen: (threadId: string) => void;
};

/** One thread in the Comments list: a card that expands with its comments and a reply box. */
function ListThread({
  thread,
  isSelectedElsewhere,
  expandedIds,
  draft,
  onSelect,
  onOpen,
  onToggleExpanded,
  onDraft,
  onSave,
  onSaveChoice,
  onReopen,
}: ListThreadProps) {
  const editorSelection = useCardSelection(OWNER, thread.id);
  const selection: CardSelection = editorSelection ?? (isSelectedElsewhere ? 'active' : undefined);
  const isActive = selection === 'active';
  const isExpanded =
    !expandedIds.collapsed.includes(thread.id) &&
    (expandedIds.expandAll || expandedIds.expanded.includes(thread.id) || isActive);
  const isResolved = thread.status === 'Resolved';
  const hasReply = !isResolved || !!draft;
  const hasText = !!draft?.text.trim();
  let resolveReason: string | undefined;
  if (isResolved) resolveReason = STRINGS.alreadyResolved;
  else if (!canResolve(thread)) resolveReason = STRINGS.restricted(tagOf(thread.tagId).name);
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
          <button
            type="button"
            className="tw:text-sm tw:text-primary tw:underline tw:underline-offset-2"
            onClick={(event) => {
              event.stopPropagation();
              onOpen(thread);
            }}
          >
            {STRINGS.open}
          </button>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="tw:inline-flex tw:items-center tw:gap-0.5 tw:text-sm tw:text-muted-foreground"
                aria-expanded={isExpanded}
                aria-label={isExpanded ? STRINGS.collapseComment : STRINGS.expandComment}
                onClick={(event) => {
                  event.stopPropagation();
                  onToggleExpanded(thread.id, !isExpanded);
                }}
              >
                {thread.comments.length}
                {isExpanded ? (
                  <ChevronUp className="tw:size-3.5" />
                ) : (
                  <ChevronDown className="tw:size-3.5" />
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent>
              {isExpanded ? STRINGS.collapseComment : STRINGS.expandComment}
            </TooltipContent>
          </Tooltip>
        </span>
      </ThreadHeader>
      {isExpanded && (
        <div className="tw:mt-2 tw:space-y-2 tw:ps-1">
          <CommentRows
            thread={thread}
            conflictBody={
              thread.type === 'Conflict' ? (
                <ConflictBody
                  thread={thread}
                  onSaveChoice={(choice) => onSaveChoice(thread.id, choice)}
                  onReopen={() => onReopen(thread.id)}
                />
              ) : undefined
            }
          />
          {hasReply && (
            // Typing and saving a reply happen in the card without selecting or deselecting it.
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
            <div
              className="tw:cursor-auto tw:space-y-2 tw:rounded-md tw:border tw:bg-background tw:p-2"
              onClick={(event) => event.stopPropagation()}
            >
              <Textarea
                aria-label={STRINGS.comments}
                className="tw:min-h-16 tw:text-sm"
                value={draft?.text ?? ''}
                onFocus={() => {
                  if (!isActive) onSelect(thread, false);
                }}
                onChange={(event) => onDraft(thread.id, { ...draft, text: event.target.value })}
                onKeyDown={(event) => {
                  if ((event.ctrlKey || event.altKey) && event.key === 'Enter') {
                    event.preventDefault();
                    onSave(thread, false);
                  } else if (event.key === 'Escape') onDraft(thread.id, undefined);
                }}
              />
              <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:text-sm">
                <AssignSelect
                  id={`comments-assign-${thread.id}`}
                  value={draft?.assign ?? thread.assignedUser}
                  onChange={(assign) => onDraft(thread.id, { text: draft?.text ?? '', assign })}
                  isSmall
                />
                <div className="tw:ms-auto tw:flex tw:shrink-0 tw:items-center tw:gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="tw:h-7"
                    onClick={() => {
                      onDraft(thread.id, undefined);
                      if (!hasText) onToggleExpanded(thread.id, false);
                    }}
                  >
                    {hasText ? STRINGS.cancel : STRINGS.collapse}
                  </Button>
                  <SaveSplit
                    isSmall
                    resolveReason={resolveReason}
                    onSave={() => onSave(thread, false)}
                    onSaveResolve={() => onSave(thread, true)}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      {!isExpanded && thread.type === 'Conflict' && <ConflictSummary thread={thread} />}
      {!isExpanded && thread.type !== 'Conflict' && lastContents && (
        <p className="tw:mt-1 tw:line-clamp-1 tw:text-sm tw:text-muted-foreground">
          {lastContents}
        </p>
      )}
    </div>
  );
}

function CommentsPanel() {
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
  } = useCombinedEditor();
  const [threads, setThreads] = useState<Thread[]>(sampleThreads);
  const [filterHistory, setFilterHistory] = useState({ list: [FIRST_FILTER], index: 0 });
  const filter = filterHistory.list[filterHistory.index];
  const [sort, setSort] = useState<SortOrder>('verse');
  const [expandIds, setExpandIds] = useState<ExpandedIds>({
    expandAll: false,
    expanded: [],
    collapsed: [],
  });
  const [drafts, setDrafts] = useState<Record<string, ReplyDraft>>({});
  const [commentWindow, setCommentWindow] = useState<CommentWindowState>();
  const [lastTagId, setLastTagId] = useState(TAGS[0].id);
  const [selectedElsewhereId, setSelectedElsewhereId] = useState<string>();
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const listRef = useRef<HTMLDivElement>(null);

  const draftIds = useMemo(() => new Set(Object.keys(drafts)), [drafts]);
  const listed = useMemo(
    () => listedThreads(threads, filter, sort, location, verses, draftIds),
    [threads, filter, sort, location, verses, draftIds],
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

  // A thread stays unread while it is selected, so its highlight shows what was new; moving on
  // marks it read.
  const previousSelectedRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    const previous = previousSelectedRef.current;
    previousSelectedRef.current = selectedId;
    if (!previous || previous === selectedId) return;
    setThreads((current) =>
      current.map((thread) => (thread.id === previous ? { ...thread, isRead: true } : thread)),
    );
  }, [selectedId]);

  // Sorted by verse, the list follows the editor's reference to the first thread at or after it.
  // Hidden case: intentionally not caught up on activation — scrolling a hidden tab does nothing,
  // and the next verse move scrolls it again; a "show" request scrolls after bringing it forward.
  useEffect(() => {
    if (sort !== 'verse') return;
    const first = listed.find(
      (thread) => thread.chapter === location.chapter && thread.verse >= location.verse,
    );
    if (!first) return;
    listRef.current
      ?.querySelector(`[data-comment-thread="${first.id}"]`)
      ?.scrollIntoView({ block: 'nearest' });
    // Only a move of the reference scrolls, not a change to the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  const applyFilter = (patch: Partial<ListFilter>) =>
    setFilterHistory(({ list, index }) => {
      const next = { ...list[index], ...patch };
      if (sameFilter(next, list[index])) return { list, index };
      return { list: [...list.slice(0, index + 1), next], index: index + 1 };
    });
  const setExpanded = (threadId: string, isExpanded: boolean) =>
    setExpandIds((ids) => ({
      ...ids,
      expanded: isExpanded
        ? [...ids.expanded.filter((id) => id !== threadId), threadId]
        : ids.expanded.filter((id) => id !== threadId),
      collapsed: isExpanded
        ? ids.collapsed.filter((id) => id !== threadId)
        : [...ids.collapsed.filter((id) => id !== threadId), threadId],
    }));
  const setDraft = (threadId: string, draft: ReplyDraft | undefined) =>
    setDrafts((current) => {
      const next = { ...current };
      if (draft) next[threadId] = draft;
      else delete next[threadId];
      return next;
    });
  const scrollToThread = (threadId: string) =>
    // After the tab is brought forward and the list has the thread.
    window.setTimeout(
      () =>
        listRef.current
          ?.querySelector(`[data-comment-thread="${threadId}"]`)
          ?.scrollIntoView({ block: 'nearest' }),
      50,
    );

  /**
   * Selects a thread. In Genesis 1 the editor dims around its verse, marks its words and, unless
   * the comment window shows it instead (`isInText` false), shows the thread under the verse.
   */
  const select = (thread: Thread, isInText = true) => {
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
        annotation: isInText ? <InTextThreadCard threadId={thread.id} /> : undefined,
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
  const toggleSelect = (thread: Thread, isActive: boolean) => {
    if (!isActive) select(thread);
    else if (thread.chapter === 1) showProjectText();
    else setSelectedElsewhereId(undefined);
  };

  const closeWindow = () => {
    setCommentWindow(undefined);
    if (focus?.owner === OWNER && focus.cardId === NEW_COMMENT_CARD_ID) showProjectText();
  };

  /** Starts a new comment on `anchorText` in the verse, or on the word at `start` without it. */
  const openNew = (chapter: number, verse: number, anchorText?: string, draft?: string, at = 0) => {
    const verseText = chapter === 1 ? (verses[verse - 1] ?? '') : '';
    let start = anchorText ? verseText.indexOf(anchorText) : -1;
    let text = anchorText ?? '';
    if (start < 0) {
      const word = wordAt(verseText, at);
      start = word.start;
      text = verseText.slice(word.start, word.end);
    }
    setCommentWindow({
      kind: 'new',
      anchor: { chapter, verse, start, text },
      draft,
      key: Date.now(),
    });
    if (chapter === 1 && text)
      showFocus({
        owner: OWNER,
        cardId: NEW_COMMENT_CARD_ID,
        range: { start: verse, end: verse },
        marks: [{ verse, text, start }],
        isOutsideDimmed: false,
        endsOnClick: 'outsideRange',
      });
    else goTo({ book: COMBINED_BOOK, chapter, verse });
  };

  /** A thread's icon in the text shows the thread under its verse. */
  const openFromIcon = (threadId: string) => {
    const thread = threads.find((candidate) => candidate.id === threadId);
    if (thread) select(thread);
  };

  /** "Open": the thread in the comment window, still selected, no longer under its verse. */
  const openThread = (thread: Thread) => {
    select(thread, false);
    setCommentWindow({ kind: 'thread', threadId: thread.id, key: Date.now() });
  };

  /** Shows a verse's comments: every comment on the current verse, the thread selected. */
  const showVerse = (chapter: number, verse: number, threadId?: string) => {
    applyFilter({ notes: { kind: 'preset', id: 'all' }, verses: 'verse' });
    const onVerse = threads.filter(
      (thread) => thread.chapter === chapter && thread.verse === verse,
    );
    const target = onVerse.find((thread) => thread.id === threadId) ?? onVerse[0];
    if (!target) {
      goTo({ book: COMBINED_BOOK, chapter, verse });
      return;
    }
    select(target);
    setExpanded(target.id, true);
    scrollToThread(target.id);
  };

  const saveNew = (anchor: CommentAnchor, request: CommentRequestToSave) => {
    const verseText = anchor.chapter === 1 ? (verses[anchor.verse - 1] ?? '') : '';
    const thread: Thread = {
      id: newId('t'),
      chapter: anchor.chapter,
      verse: anchor.verse,
      selectedText: anchor.text,
      ...contextAt(verseText, anchor.start, anchor.text.length),
      status: request.resolve ? 'Resolved' : 'Todo',
      type: 'Normal',
      assignedUser: request.assign,
      isRead: true,
      tagId: request.tagId,
      comments: [
        {
          id: newId('c'),
          user: ME,
          date: nowIso(),
          contents: request.text,
          tagAdded: request.tagId,
          ...(request.assign ? { assignedUser: request.assign } : {}),
          ...(request.resolve ? { status: 'Resolved' as const } : {}),
        },
      ],
    };
    setThreads((current) => [...current, thread]);
    setLastTagId(request.tagId);
    setCommentWindow(undefined);
    // A new thread brings the Comments list forward with it selected.
    activateTab(COMMENTS_TAB_ID);
    select(thread);
    scrollToThread(thread.id);
  };

  const saveReply = (threadId: string, request: CommentRequestToSave) => {
    setThreads((current) =>
      current.map((thread) => {
        if (thread.id !== threadId) return thread;
        const isAssignChanged = request.assign !== thread.assignedUser;
        const isTagChanged = request.tagId !== thread.tagId;
        const status = request.resolve ? 'Resolved' : undefined;
        if (!request.text && !isAssignChanged && !isTagChanged && !status)
          return { ...thread, isRead: true };
        const comment: ThreadComment = {
          id: newId('c'),
          user: ME,
          date: nowIso(),
          contents: request.text,
          ...(isAssignChanged ? { assignedUser: request.assign } : {}),
          ...(isTagChanged ? { tagAdded: request.tagId } : {}),
          ...(status ? { status } : {}),
        };
        return {
          ...thread,
          comments: [...thread.comments, comment],
          assignedUser: request.assign,
          tagId: request.tagId,
          status: status ?? thread.status,
          isRead: true,
        };
      }),
    );
    setDraft(threadId, undefined);
    if (commentWindow?.kind === 'thread' && commentWindow.threadId === threadId)
      setCommentWindow(undefined);
  };

  const saveListReply = (thread: Thread, resolve: boolean) =>
    saveReply(thread.id, {
      text: drafts[thread.id]?.text.trim() ?? '',
      assign: drafts[thread.id]?.assign ?? thread.assignedUser,
      tagId: thread.tagId,
      resolve,
    });

  /** Save and resolve: puts the chosen version in the verse and records the decision. */
  const saveChoice = (threadId: string, choice: ConflictChoice) => {
    const thread = threads.find((candidate) => candidate.id === threadId);
    if (!thread?.conflict || conflictState(thread, verses) !== 'open') return;
    const date = nowIso();
    const decision = { choice, who: ME, date };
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
                history: [...candidate.conflict.history, { type: 'decided', ...decision }],
              },
              comments: [
                ...candidate.comments,
                { id: newId('c'), user: ME, date, contents: '', status: 'Resolved' },
              ],
            }
          : candidate,
      ),
    );
  };

  /** Reopen: brings the choice back, and the automatic result (A) back into the verse. */
  const reopen = (threadId: string) => {
    const thread = threads.find((candidate) => candidate.id === threadId);
    const conflict = thread?.conflict;
    if (!thread || !conflict?.decision || conflictState(thread, verses) !== 'decided') return;
    const date = nowIso();
    if (conflict.decision.choice !== 'A') setVerseText(thread.verse, conflict.a);
    setThreads((current) =>
      current.map((candidate) =>
        candidate.id === threadId
          ? {
              ...candidate,
              status: 'Todo',
              conflict: {
                ...conflict,
                decision: undefined,
                history: [...conflict.history, { type: 'reopened', who: ME, date }],
              },
              comments: [
                ...candidate.comments,
                { id: newId('c'), user: ME, date, contents: '', status: 'Todo' },
              ],
            }
          : candidate,
      ),
    );
  };

  // Requests from other bets, and Insert comment…'s shortcut, run against the current state. The
  // tab is always mounted (hidden while another tab is in front), so it always hears them.
  const handleRequest = (request: CommentRequest) => {
    activateTab(COMMENTS_TAB_ID);
    if (request.kind === 'new')
      openNew(request.chapter, request.verse, request.anchorText, request.draft);
    else showVerse(request.chapter, request.verse, request.threadId);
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
    popOut: openThread,
  };
  const latest = useRef({ handleRequest, insertAtSelection, openFromIcon, inTextActions });
  useEffect(() => {
    latest.current = { handleRequest, insertAtSelection, openFromIcon, inTextActions };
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
    }),
    [],
  );
  useEffect(() => {
    publishCommentsLive({ threads, drafts, actions: liveActions });
  }, [threads, drafts, liveActions]);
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
            icon: <ThreadIcon thread={thread} className="tw:size-3.5" />,
            label: iconLabel(thread, verses),
            onClick: () => latest.current.openFromIcon(thread.id),
            isUnderlined: thread.type !== 'Conflict',
          }),
        ),
    );
  }, [threads, verses, setTextDecorations]);
  useEffect(() => () => setTextDecorations(OWNER, []), [setTextDecorations]);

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
    <div className="tw:flex tw:h-full tw:flex-col tw:overflow-hidden tw:bg-background tw:text-foreground">
      <div className="tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-1 tw:border-b tw:p-1">
        {/* The caption: previous and next filter settings, the verses and comments filters as
            dropdowns, and Clear filters while they differ from the start. Narrow, it takes a row
            of its own. */}
        <div
          role="group"
          aria-label={STRINGS.filters}
          className="tw:flex tw:min-w-0 tw:items-center tw:gap-1"
        >
          <div className="tw:flex tw:shrink-0">
            <IconButton
              label={STRINGS.previousFilter}
              variant="outline"
              className="tw:rounded-e-none"
              disabled={filterHistory.index === 0}
              onClick={() => setFilterHistory((h) => ({ ...h, index: h.index - 1 }))}
            >
              <ChevronLeft />
            </IconButton>
            <IconButton
              label={STRINGS.nextFilter}
              variant="outline"
              className="tw:rounded-s-none tw:border-s-0"
              disabled={filterHistory.index >= filterHistory.list.length - 1}
              onClick={() => setFilterHistory((h) => ({ ...h, index: h.index + 1 }))}
            >
              <ChevronRight />
            </IconButton>
          </div>
          <span className="tw:flex tw:min-w-0 tw:items-center tw:text-xs tw:font-medium tw:text-muted-foreground">
            <DropdownMenu>
              <FilterChipTrigger name={STRINGS.versesFilter} value={versesLabel} />
              <DropdownMenuContent align="start">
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
              <DropdownMenuContent align="start" className="tw:max-h-[70vh] tw:overflow-auto">
                {PRESETS.map((preset) =>
                  notesItem({ kind: 'preset', id: preset.id }, preset.label, preset.id),
                )}
                <DropdownMenuSeparator />
                {TAGS.map((tag) =>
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
          <IconButton
            label={expandIds.expandAll ? STRINGS.collapseAll : STRINGS.expandAll}
            onClick={() =>
              setExpandIds((ids) => ({
                expandAll: !ids.expandAll,
                expanded: [],
                // Selecting a thread expands it, so Collapse all collapses the selected one too.
                collapsed: ids.expandAll && selectedId ? [selectedId] : [],
              }))
            }
          >
            {expandIds.expandAll ? <ChevronsDownUp /> : <ChevronsUpDown />}
          </IconButton>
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
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>{STRINGS.edit}</DropdownMenuLabel>
              <DropdownMenuItem disabled={!listed.length} onSelect={() => copy(copyText(listed))}>
                {STRINGS.copyAll}
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!selectedThread}
                onSelect={() => selectedThread && copy(copyText([selectedThread]))}
              >
                {STRINGS.copySelected}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>{STRINGS.view}</DropdownMenuLabel>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <ArrowUpDown className="tw:size-4" />
                  {STRINGS.sort}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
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
            <TooltipContent className="tw:max-w-xs">{STRINGS.waitingTooltip}</TooltipContent>
          </Tooltip>
        </div>
      )}
      <div
        ref={listRef}
        role="listbox"
        aria-label={STRINGS.comments}
        className="tw:flex-1 tw:overflow-auto tw:[scrollbar-gutter:stable]"
      >
        {listed.map((thread) => (
          <ListThread
            key={thread.id}
            thread={thread}
            isSelectedElsewhere={selectedElsewhereId === thread.id}
            expandedIds={expandIds}
            draft={drafts[thread.id]}
            onSelect={toggleSelect}
            onOpen={openThread}
            onToggleExpanded={setExpanded}
            onDraft={setDraft}
            onSave={saveListReply}
            onSaveChoice={saveChoice}
            onReopen={reopen}
          />
        ))}
        {listed.length === 0 && (
          <p className="tw:p-4 tw:text-sm tw:text-muted-foreground">{STRINGS.noMatches}</p>
        )}
      </div>
      {commentWindow && (
        <CommentWindow
          key={commentWindow.key}
          window={commentWindow}
          thread={
            commentWindow.kind === 'thread'
              ? threads.find((thread) => thread.id === commentWindow.threadId)
              : undefined
          }
          lastTagId={lastTagId}
          onSaveNew={saveNew}
          onSaveReply={saveReply}
          onSaveChoice={saveChoice}
          onReopen={reopen}
          onClose={closeWindow}
        />
      )}
    </div>
  );
}

export const commentsBet: CombinedBet = {
  id: 'comments',
  name: 'Comments',
  description:
    'The Comments tab as the Comments list: filters in its caption (‹ › steps back through them), ' +
    'search, Expand all and ⋮. Click a comment, or its icon in the text: the whole thread shows ' +
    'under its verse, as a checking question does — reply, assign or Save and resolve there or in ' +
    'the list; ✕ or clicking the card again goes back to the text. Try the conflict on 1:3 (choose ' +
    'A, B or Combine: the verse changes), “Open” for the comment window, the “waiting for you in ' +
    'other chapters” link, and a new comment: select a word in the text and press Ctrl+Shift+N.',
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
        content: <CommentsPanel />,
      },
    },
  ],
  initialActiveTabIds: [COMMENTS_TAB_ID],
};
