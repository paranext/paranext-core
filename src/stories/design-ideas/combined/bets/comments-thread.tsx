/**
 * The parts of a comment thread the Comments list, the cards in the text and the thread dialog
 * share: the tag icon, the header (icon, reference, author, assignee, the anchored words in
 * context), the comments, a conflict's choice, the assignee picker and the Save button with its
 * "Save and resolve" menu.
 */
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  Label,
  RadioGroup,
  RadioGroupItem,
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
  ChevronDown,
  Circle,
  CircleCheck,
  CircleHelp,
  Flag,
  GitCompare,
  Palette,
  TriangleAlert,
} from 'lucide-react';
import { type ReactNode, useState, useSyncExternalStore } from 'react';
import { useCombinedEditor } from '../combined-editor.context';
import { COMBINED_BOOK } from '../combined-text.data';
import {
  ASSIGNEES,
  assigneeLabel,
  canActOnConflict,
  CHOOSE_CHANGE,
  type CommentTag,
  type ConflictChoice,
  conflictState,
  conflictVersion,
  creatorOf,
  DIFF_STYLES,
  type DiffStyle,
  historyText,
  ME,
  refLabel,
  shortDate,
  TEAM,
  type TagIconName,
  tagOf,
  type Thread,
  TAGS,
  wordDiff,
} from './comments-data';

/**
 * Gives a disabled control its reason as a tooltip: a disabled button gets no pointer events, so a
 * span around it carries the title. Without a `reason` the control is returned as it is.
 */
export function WithReason({
  reason,
  className = 'tw:inline-flex',
  children,
}: {
  reason: string | undefined;
  className?: string;
  children: ReactNode;
}) {
  if (!reason) return children;
  return (
    <span className={className} title={reason}>
      {children}
    </span>
  );
}

/** A field whose unsent text holds the editor where it is. */
export const WARNING_BORDER = 'tw:border-warning tw:ring-2 tw:ring-warning/30';

const STRINGS = {
  conflict: 'Conflict',
  goToVerse: 'Go to this verse',
  markedResolved: 'Marked as resolved',
  reopened: 'Re-opened',
  assignedTo: 'assigned to',
  assignToLabel: 'Assign to:',
  assignToTooltip: 'Assign this comment to a user',
  save: 'Save',
  saveAndResolve: 'Save and resolve',
  moreWaysToSave: 'More ways to save',
  conflictingChanges: 'Conflicting changes',
  resolvedAutomatically: ' · resolved automatically',
  whichChange: 'Which change to keep',
  before: 'Before',
  after: (choice: string) => `After · ${choice}`,
  current: 'Current',
  currentColon: 'Current:',
  kept: 'Kept: ',
  notAssigned: 'Assign this conflict to yourself to choose which change to keep.',
  superseded:
    'The verse has changed since this conflict was recorded. To change, manually edit the text.',
  mergedItself: (reason: string) =>
    `Paratext merged this itself (${reason}). To change, manually edit the text.`,
  reopen: 'Reopen to choose which change to keep.',
  reopenRefused:
    'This choice can’t be reopened, because the verse was edited after the choice was made. To go back to an earlier version, use Verse history.',
  history: 'History:',
  changeTag: 'Change comment tag (Alt+T)',
  showChanges: (isShown: boolean) =>
    `${isShown ? 'Hide' : 'Show'} changes since this comment was created`,
  displayStyle: 'Change display style',
  displayChangesAs: 'Display changes as',
  old: 'old',
  new: 'new',
};

const TAG_ICONS: Record<TagIconName, typeof Flag> = {
  flag: Flag,
  question: CircleHelp,
  conflict: TriangleAlert,
};

/** Tag colours are project data (the colour each tag is given): red or light blue. */
const TAG_COLOR_CLASS: Record<CommentTag['color'], string> = {
  red: 'tw:text-destructive',
  blue: 'tw:text-sky-600 tw:dark:text-sky-400',
};

export function TagIcon({ tag, className = 'tw:size-4' }: { tag: CommentTag; className?: string }) {
  const Icon = TAG_ICONS[tag.icon];
  return (
    <span className={`tw:inline-flex tw:items-center ${TAG_COLOR_CLASS[tag.color]}`}>
      <Icon className={`${className} tw:fill-current/30`} aria-hidden />
    </span>
  );
}

/**
 * A thread's icon: its tag's icon and colour; grey when it is assigned to someone else; a check
 * when resolved; a highlight while unread.
 */
export function ThreadIcon({
  thread,
  className = 'tw:size-4',
}: {
  thread: Thread;
  className?: string;
}) {
  if (thread.status === 'Resolved')
    return <CircleCheck className={`${className} tw:text-muted-foreground`} aria-hidden />;
  const tag = tagOf(thread.type === 'Conflict' ? -1 : thread.tagId);
  const isOthers =
    !!thread.assignedUser && thread.assignedUser !== ME && thread.assignedUser !== TEAM;
  const Icon = TAG_ICONS[tag.icon];
  return (
    <span
      className={`tw:inline-flex tw:items-center tw:rounded-sm ${isOthers ? 'tw:text-muted-foreground' : TAG_COLOR_CLASS[tag.color]} ${thread.isRead ? '' : 'tw:bg-yellow-300/60 tw:ring-1 tw:ring-foreground tw:dark:bg-yellow-600/60'}`}
    >
      <Icon className={`${className} tw:fill-current/30`} aria-hidden />
    </span>
  );
}

/** A dropdown of the project's tags (icon and name) on `children`, its trigger. */
export function TagMenu({
  onPick,
  isOpen,
  onOpenChange,
  children,
}: {
  onPick: (tagId: number) => void;
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  children: ReactNode;
}) {
  return (
    <DropdownMenu open={isOpen} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {TAGS.map((tag) => (
          <DropdownMenuItem key={tag.id} onSelect={() => onPick(tag.id)}>
            <TagIcon tag={tag} />
            {tag.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * A comment's icon that is also its tag picker: clicking it lists the tags. With a `reason` the tag
 * can't be changed; the icon then only explains why.
 */
export function TagIconPicker({
  icon,
  reason,
  onPick,
}: {
  icon: ReactNode;
  reason?: string;
  onPick: (tagId: number) => void;
}) {
  if (reason)
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="tw:inline-flex">{icon}</span>
        </TooltipTrigger>
        <TooltipContent>{reason}</TooltipContent>
      </Tooltip>
    );
  return (
    <TagMenu onPick={onPick}>
      <button
        type="button"
        aria-label={STRINGS.changeTag}
        title={STRINGS.changeTag}
        className="tw:-m-0.5 tw:inline-flex tw:items-center tw:gap-0.5 tw:rounded-sm tw:p-0.5 tw:hover:bg-muted tw:focus-visible:ring-2 tw:focus-visible:ring-ring tw:focus-visible:outline-none"
      >
        {icon}
        <ChevronDown className="tw:size-3 tw:text-muted-foreground" aria-hidden />
      </button>
    </TagMenu>
  );
}

/** The anchored words in their context, as the list and the window show them. */
export function AnchorContext({
  before,
  text,
  after,
}: {
  before: string;
  text: string;
  after: string;
}) {
  return (
    <p className="tw:font-serif tw:text-sm tw:text-muted-foreground">
      {before}
      <b className="tw:text-foreground">{text}</b>
      {after}
    </p>
  );
}

/**
 * Icon, reference, author and date, assignee, then `children`; the anchored words in context under
 * them unless `isContextShown` is false (the project text already shows them).
 */
export function ThreadHeader({
  thread,
  isContextShown = true,
  icon,
  children,
}: {
  thread: Thread;
  isContextShown?: boolean;
  /** In place of the thread's icon, such as a {@link TagIconPicker}. */
  icon?: ReactNode;
  children?: ReactNode;
}) {
  const { goTo } = useCombinedEditor();
  const tag = tagOf(thread.tagId);
  const wasEverAssigned = thread.comments.some((c) => c.assignedUser !== undefined);
  return (
    <div className="tw:space-y-1">
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-x-2 tw:gap-y-1 tw:text-sm">
        {icon ?? (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="tw:inline-flex">
                <ThreadIcon thread={thread} />
              </span>
            </TooltipTrigger>
            <TooltipContent>
              {thread.type === 'Conflict' ? STRINGS.conflict : tag.name}
            </TooltipContent>
          </Tooltip>
        )}
        <button
          type="button"
          title={STRINGS.goToVerse}
          className="tw:font-medium tw:whitespace-nowrap tw:underline tw:underline-offset-2"
          onClick={(event) => {
            event.stopPropagation();
            goTo({ book: COMBINED_BOOK, chapter: thread.chapter, verse: thread.verse });
          }}
        >
          {refLabel(thread.chapter, thread.verse)}
        </button>
        <span className="tw:min-w-0 tw:truncate tw:text-muted-foreground">
          {`${creatorOf(thread)} ${shortDate(thread.comments[0]?.date ?? '')}`}
        </span>
        {wasEverAssigned && (
          <span className="tw:min-w-0 tw:truncate tw:text-muted-foreground">
            {`→ ${assigneeLabel(thread.assignedUser)}`}
          </span>
        )}
        {children}
      </div>
      {isContextShown && thread.selectedText && (
        <AnchorContext
          before={thread.contextBefore}
          text={thread.selectedText}
          after={thread.contextAfter}
        />
      )}
    </div>
  );
}

/**
 * Each comment: author, date, assignment and text, starting at the left edge of the content. A tag
 * or resolved icon shows only where it says something (a changed tag, resolved, reopened), inline
 * before the author.
 */
export function CommentRows({
  thread,
  conflictBody,
  hasAuthorColumn = false,
}: {
  thread: Thread;
  /** A conflict's details, shown in its first comment. */
  conflictBody?: ReactNode;
  /**
   * Where there is room (by the rows' own width), each comment's author and date go in a column
   * left of its text; narrower, they stay above it.
   */
  hasAuthorColumn?: boolean;
}) {
  // All rows share one grid, so the author column is as wide as its widest entry (up to 10rem) and
  // every comment's text starts at the same place.
  const columns = hasAuthorColumn
    ? {
        list: 'tw:@lg:grid tw:@lg:grid-cols-[fit-content(10rem)_minmax(0,1fr)] tw:@lg:gap-x-3 tw:@lg:space-y-0',
        row: 'tw:@lg:col-span-2 tw:@lg:grid tw:@lg:grid-cols-subgrid',
        content: 'tw:@lg:contents',
        meta: 'tw:@lg:flex-col tw:@lg:items-start tw:@lg:gap-0',
      }
    : { list: '', row: '', content: '', meta: '' };
  const list = (
    <div className={`tw:space-y-2 ${columns.list}`}>
      {thread.comments.map((comment, index) => {
        const changedTag = comment.tagAdded !== undefined && index > 0;
        let statusLine: string | undefined;
        if (comment.status === 'Resolved') statusLine = STRINGS.markedResolved;
        else if (comment.status === 'Todo') statusLine = STRINGS.reopened;
        return (
          <div
            key={comment.id}
            className={`tw:border-t tw:pt-2 tw:first:border-t-0 tw:first:pt-0 ${columns.row}`}
          >
            <div className={`tw:min-w-0 tw:space-y-1 ${columns.content}`}>
              <div
                className={`tw:flex tw:flex-wrap tw:items-baseline tw:gap-x-2 tw:text-xs tw:text-muted-foreground ${columns.meta}`}
              >
                <span className="tw:inline-flex tw:items-center tw:gap-1 tw:font-medium tw:text-foreground">
                  {comment.status === 'Resolved' && (
                    <CircleCheck className="tw:size-3.5 tw:text-muted-foreground" aria-hidden />
                  )}
                  {comment.status !== 'Resolved' && (changedTag || comment.status === 'Todo') && (
                    <TagIcon
                      tag={tagOf(comment.tagAdded ?? thread.tagId)}
                      className="tw:size-3.5"
                    />
                  )}
                  {comment.user}
                </span>
                <span>{shortDate(comment.date)}</span>
                {comment.assignedUser !== undefined && index > 0 && (
                  <span>{`${STRINGS.assignedTo} ${assigneeLabel(comment.assignedUser)}`}</span>
                )}
              </div>
              <div className="tw:min-w-0 tw:space-y-1">
                {index === 0 && conflictBody}
                {comment.contents && (
                  <p
                    className="tw:text-sm tw:whitespace-pre-wrap"
                    lang={comment.language === 'Hunde' ? 'hnf' : undefined}
                  >
                    {comment.rich
                      ? comment.rich.map((run, runIndex) => (
                          <span
                            // Runs never move or change once saved, so their position keys them.
                            // eslint-disable-next-line react/no-array-index-key
                            key={runIndex}
                            className={`${run.isBold ? 'tw:font-bold' : ''} ${run.isItalic ? 'tw:italic' : ''}`}
                          >
                            {run.text}
                          </span>
                        ))
                      : comment.contents}
                  </p>
                )}
                {statusLine && !comment.contents && (
                  <p className="tw:text-sm tw:text-muted-foreground tw:italic">{statusLine}</p>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
  // The container query reads the width of an ancestor, so the grid sits inside the container.
  return hasAuthorColumn ? <div className="tw:@container">{list}</div> : list;
}

// How changed words show, and whether a comment's changes since it was made show: one setting for
// every diff, as Paratext's paintbrush is, so the thread dialog and a conflict's versions agree.
let diffOptions: { style: DiffStyle; isChangesShown: boolean } = {
  style: 'greenRed',
  isChangesShown: false,
};
const diffOptionListeners = new Set<() => void>();
function setDiffOptions(patch: Partial<typeof diffOptions>) {
  diffOptions = { ...diffOptions, ...patch };
  diffOptionListeners.forEach((listener) => listener());
}
function subscribeToDiffOptions(listener: () => void) {
  diffOptionListeners.add(listener);
  return () => {
    diffOptionListeners.delete(listener);
  };
}
export function useDiffOptions() {
  return useSyncExternalStore(subscribeToDiffOptions, () => diffOptions);
}

const DIFF_CLASSES: Record<DiffStyle, { ins: string; del: string }> = {
  greenRed: {
    ins: 'tw:rounded-sm tw:bg-green-500/25 tw:no-underline',
    del: 'tw:rounded-sm tw:bg-red-500/25 tw:no-underline',
  },
  blueGray: {
    ins: 'tw:rounded-sm tw:bg-sky-500/30 tw:no-underline',
    del: 'tw:rounded-sm tw:bg-muted tw:text-muted-foreground tw:no-underline',
  },
  underlineStrike: {
    ins: 'tw:underline',
    del: 'tw:text-destructive tw:line-through',
  },
  underlineSuper: {
    ins: 'tw:underline',
    del: 'tw:align-super tw:text-[0.7em] tw:text-destructive tw:no-underline',
  },
};

/** Show changes (since the comment was made) and the display style of every diff. */
export function DiffOptions() {
  const { style, isChangesShown } = useDiffOptions();
  return (
    <div className="tw:inline-flex">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant={isChangesShown ? 'secondary' : 'outline'}
            size="icon"
            className="tw:size-8 tw:rounded-e-none"
            aria-label={STRINGS.showChanges(isChangesShown)}
            aria-pressed={isChangesShown}
            onClick={() => setDiffOptions({ isChangesShown: !isChangesShown })}
          >
            <GitCompare />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{STRINGS.showChanges(isChangesShown)}</TooltipContent>
      </Tooltip>
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="tw:size-8 tw:rounded-s-none tw:border-s-0"
                aria-label={STRINGS.displayStyle}
              >
                <Palette />
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>{STRINGS.displayStyle}</TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="start">
          <DropdownMenuLabel>{STRINGS.displayChangesAs}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={style}
            onValueChange={(value) =>
              setDiffOptions({
                style: DIFF_STYLES.find((option) => option.id === value)?.id ?? 'greenRed',
              })
            }
          >
            {DIFF_STYLES.map((option) => (
              <DropdownMenuRadioItem key={option.id} value={option.id}>
                <span>
                  <del className={DIFF_CLASSES[option.id].del}>{STRINGS.old}</del>{' '}
                  <ins className={DIFF_CLASSES[option.id].ins}>{STRINGS.new}</ins>
                </span>
                <span className="tw:ms-2">{option.label}</span>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/** One version of a verse as its differences from another, in the chosen display style. */
export function DiffText({
  before,
  after,
  side,
}: {
  before: string;
  after: string;
  /** Show only what that side has: 'after' drops deletions, 'before' drops insertions. */
  side?: 'before' | 'after';
}) {
  const classes = DIFF_CLASSES[useDiffOptions().style];
  let offset = 0;
  return (
    <p className="tw:font-serif tw:text-sm tw:leading-6">
      {wordDiff(before, after)
        .filter(
          (part) =>
            !(
              (side === 'after' && part.kind === 'del') ||
              (side === 'before' && part.kind === 'ins')
            ),
        )
        .map((part) => {
          // Each part's offset in the joined parts is unique, so it keys the part.
          const key = `${part.kind}-${offset}`;
          offset += part.text.length;
          if (part.kind === 'same') return <span key={key}>{part.text}</span>;
          if (part.kind === 'ins')
            return (
              <ins key={key} className={classes.ins}>
                {part.text}
              </ins>
            );
          return (
            <del key={key} className={classes.del}>
              {part.text}
            </del>
          );
        })}
    </p>
  );
}

/** A conflict comment's summary in the list: its heading and the current verse's changes. */
export function ConflictSummary({ thread }: { thread: Thread }) {
  const { verses } = useCombinedEditor();
  const { conflict } = thread;
  if (!conflict) return undefined;
  const state = conflictState(thread, verses);
  const current = verses[thread.verse - 1] ?? conflict.a;
  return (
    <div className="tw:mt-1 tw:space-y-0.5 tw:text-sm">
      <p className="tw:font-medium">
        {state === 'open' && canActOnConflict(thread)
          ? `${STRINGS.conflict} · ${CHOOSE_CHANGE}`
          : STRINGS.conflict}
      </p>
      <div className="tw:flex tw:gap-1">
        <span className="tw:shrink-0 tw:text-muted-foreground">{STRINGS.currentColon}</span>
        {state === 'superseded' || state === 'other' || !conflict.base ? (
          <span className="tw:font-serif">{current}</span>
        ) : (
          <DiffText before={conflict.base} after={current} side="after" />
        )}
      </div>
    </div>
  );
}

/**
 * A conflict comment's details. Open, and assigned to the user: A, B and (when the changes don't
 * overlap) Combine, with Save and resolve. Decided: the versions with the kept one marked, and
 * "Reopen to choose which change to keep." Superseded: the versions and the current verse. Merged
 * by Paratext itself: what it kept, the other version, and why. `isSideBySide` (the comment
 * window): the verse before the conflict and the chosen version in two columns.
 */
export function ConflictBody({
  thread,
  isSideBySide = false,
  onSaveChoice,
  onReopen,
}: {
  thread: Thread;
  isSideBySide?: boolean;
  onSaveChoice: (choice: ConflictChoice) => void;
  onReopen: () => void;
}) {
  const { verses } = useCombinedEditor();
  const [picked, setPicked] = useState<ConflictChoice>('A');
  const { conflict } = thread;
  if (!conflict) return undefined;
  const state = conflictState(thread, verses);
  const canAct = canActOnConflict(thread);
  const isChoosing = state === 'open';
  const options: ConflictChoice[] = ['A', 'B', ...(conflict.combine ? ['Combine' as const] : [])];
  const shownOptions: ConflictChoice[] =
    conflict.decision?.choice === 'Combine' ? ['A', 'B', 'Combine'] : ['A', 'B'];
  const isSuperseded = state === 'superseded';
  const kept: ConflictChoice | undefined = isSuperseded
    ? undefined
    : (conflict.decision?.choice ?? 'A');
  const version = (choice: ConflictChoice) =>
    state === 'other' || !conflict.base ? (
      <span className="tw:font-serif tw:leading-6">{conflictVersion(conflict, choice)}</span>
    ) : (
      <DiffText before={conflict.base} after={conflictVersion(conflict, choice)} />
    );
  const row = (isMarked: boolean, label: string, text: ReactNode, key: string) => (
    <div key={key} className="tw:grid tw:grid-cols-[1rem_4.5rem_1fr] tw:items-baseline tw:gap-1">
      <span aria-hidden>{isMarked && <Circle className="tw:size-2.5 tw:fill-current" />}</span>
      <span className="tw:text-muted-foreground">
        {isMarked && <span className="tw:sr-only">{STRINGS.kept}</span>}
        {label}
      </span>
      {text}
    </div>
  );
  const hasColumns = isSideBySide && !!conflict.base && state !== 'other';
  const afterText = isSuperseded
    ? (verses[thread.verse - 1] ?? '')
    : conflictVersion(conflict, isChoosing ? picked : (kept ?? 'A'));
  const afterLabel = isSuperseded
    ? STRINGS.current
    : STRINGS.after(isChoosing ? picked : (kept ?? 'A'));
  const beforeAfter = hasColumns && conflict.base && (
    <div className="tw:grid tw:grid-cols-1 tw:gap-2 tw:@md:grid-cols-2">
      {(
        [
          ['before', STRINGS.before],
          ['after', afterLabel],
        ] as const
      ).map(([side, label]) => (
        <div key={side} className="tw:min-w-0 tw:rounded tw:bg-muted/40 tw:p-2">
          <p className="tw:text-xs tw:font-medium tw:text-muted-foreground">{label}</p>
          <DiffText before={conflict.base ?? ''} after={afterText} side={side} />
        </div>
      ))}
    </div>
  );
  let reopenReason: string | undefined;
  if (!canAct) reopenReason = STRINGS.notAssigned;
  else if (isSuperseded) reopenReason = STRINGS.reopenRefused;
  let headingEnd = '';
  if (state === 'other') headingEnd = STRINGS.resolvedAutomatically;
  else if (isChoosing) headingEnd = ` · ${CHOOSE_CHANGE}`;

  return (
    // The clicks inside belong to the conflict, not to the list card around it.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div
      className="tw:@container tw:space-y-2 tw:rounded-md tw:border tw:p-2 tw:text-sm"
      onClick={(event) => event.stopPropagation()}
    >
      <p className="tw:font-medium">
        {STRINGS.conflictingChanges}
        {headingEnd}
      </p>
      {isChoosing && (
        <div title={canAct ? undefined : STRINGS.notAssigned}>
          <RadioGroup
            value={picked}
            disabled={!canAct}
            aria-label={STRINGS.whichChange}
            onValueChange={(value) => setPicked(value === 'B' || value === 'Combine' ? value : 'A')}
            className={hasColumns ? 'tw:flex tw:flex-wrap tw:gap-4' : 'tw:gap-1'}
          >
            {options.map((choice) =>
              hasColumns ? (
                <div key={choice} className="tw:flex tw:items-center tw:gap-1.5">
                  <RadioGroupItem value={choice} id={`comments-choice-${thread.id}-${choice}`} />
                  <Label
                    htmlFor={`comments-choice-${thread.id}-${choice}`}
                    className="tw:font-normal"
                  >
                    {choice}
                  </Label>
                </div>
              ) : (
                <div
                  key={choice}
                  className="tw:grid tw:grid-cols-[1rem_4.5rem_1fr] tw:items-baseline tw:gap-1"
                >
                  <RadioGroupItem
                    value={choice}
                    id={`comments-choice-${thread.id}-${choice}`}
                    className="tw:translate-y-[2px]"
                  />
                  <Label
                    htmlFor={`comments-choice-${thread.id}-${choice}`}
                    className="tw:font-normal"
                  >
                    {choice}
                  </Label>
                  {version(choice)}
                </div>
              ),
            )}
          </RadioGroup>
          {hasColumns && <div className="tw:mt-2">{beforeAfter}</div>}
          <WithReason reason={canAct ? undefined : STRINGS.notAssigned} className="tw:mt-2 tw:flex">
            <Button size="sm" disabled={!canAct} onClick={() => onSaveChoice(picked)}>
              {STRINGS.saveAndResolve}
            </Button>
          </WithReason>
        </div>
      )}
      {!isChoosing && hasColumns && (
        <div className="tw:space-y-2">
          <p className="tw:flex tw:flex-wrap tw:gap-4">
            {shownOptions.map((choice) => (
              <span
                key={choice}
                className={`tw:inline-flex tw:items-center tw:gap-1.5 ${kept === choice ? 'tw:font-medium' : 'tw:text-muted-foreground'}`}
              >
                {kept === choice && <Circle className="tw:size-2.5 tw:fill-current" aria-hidden />}
                {kept === choice && <span className="tw:sr-only">{STRINGS.kept}</span>}
                {choice}
              </span>
            ))}
          </p>
          {beforeAfter}
        </div>
      )}
      {!isChoosing && !hasColumns && (
        <div className="tw:space-y-1">
          {shownOptions.map((choice) => row(kept === choice, choice, version(choice), choice))}
          {isSuperseded &&
            row(
              true,
              STRINGS.currentColon,
              <span className="tw:font-serif tw:leading-6">{verses[thread.verse - 1]}</span>,
              'current',
            )}
        </div>
      )}
      {isSuperseded && <p>{STRINGS.superseded}</p>}
      {state === 'other' && <p>{STRINGS.mergedItself(conflict.reason ?? '')}</p>}
      {conflict.decision && state !== 'other' && (
        <WithReason reason={reopenReason}>
          <Button
            variant="link"
            size="sm"
            className="tw:h-auto tw:p-0"
            disabled={!canAct || isSuperseded}
            onClick={onReopen}
          >
            {STRINGS.reopen}
          </Button>
        </WithReason>
      )}
      <div>
        <p className="tw:text-muted-foreground">{STRINGS.history}</p>
        <ul className="tw:list-disc tw:ps-5">
          {conflict.history.map((entry, index) => (
            <li key={`${entry.type}-${'date' in entry ? entry.date : ''}`}>
              {historyText(
                entry,
                isSuperseded,
                conflict.history.slice(0, index).some((earlier) => earlier.type === 'decided'),
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const NO_ONE = '__none';

/** "Assign to:" and its picker of the team's users, the team, or no one. */
export function AssignSelect({
  id,
  value,
  onChange,
  isSmall = false,
}: {
  id: string;
  value: string;
  onChange: (assignee: string) => void;
  isSmall?: boolean;
}) {
  return (
    <>
      <Label htmlFor={id} className="tw:text-sm">
        {STRINGS.assignToLabel}
      </Label>
      <Select
        value={value || NO_ONE}
        onValueChange={(next) => onChange(next === NO_ONE ? '' : next)}
      >
        <SelectTrigger
          id={id}
          title={STRINGS.assignToTooltip}
          className={`tw:bg-background ${isSmall ? 'tw:h-7 tw:w-36' : 'tw:h-8 tw:w-40'}`}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {ASSIGNEES.map((assignee) => (
            <SelectItem key={assignee || NO_ONE} value={assignee || NO_ONE}>
              {assigneeLabel(assignee)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );
}

/** Save, with "Save and resolve" behind its chevron; a reason disables the one it names. */
export function SaveSplit({
  saveReason,
  resolveReason,
  onSave,
  onSaveResolve,
  isSmall = false,
}: {
  saveReason?: string;
  resolveReason?: string;
  onSave: () => void;
  onSaveResolve: () => void;
  isSmall?: boolean;
}) {
  const height = isSmall ? 'tw:h-7' : '';
  return (
    <div role="group" aria-label={STRINGS.save} className="tw:flex">
      <WithReason reason={saveReason}>
        <Button
          size="sm"
          className={`tw:rounded-e-none ${height}`}
          disabled={!!saveReason}
          onClick={onSave}
        >
          {STRINGS.save}
        </Button>
      </WithReason>
      <DropdownMenu>
        <WithReason reason={saveReason && resolveReason ? saveReason : undefined}>
          <DropdownMenuTrigger asChild disabled={!!saveReason && !!resolveReason}>
            <Button
              size="sm"
              className={`tw:rounded-s-none tw:border-s tw:border-s-primary-foreground/30 tw:px-1.5 ${height}`}
              aria-label={STRINGS.moreWaysToSave}
              title={STRINGS.moreWaysToSave}
            >
              <ChevronDown className="tw:size-4" />
            </Button>
          </DropdownMenuTrigger>
        </WithReason>
        <DropdownMenuContent align="end">
          <WithReason reason={saveReason} className="tw:block">
            <DropdownMenuItem disabled={!!saveReason} onSelect={onSave}>
              {STRINGS.save}
            </DropdownMenuItem>
          </WithReason>
          <WithReason reason={resolveReason} className="tw:block">
            <DropdownMenuItem disabled={!!resolveReason} onSelect={onSaveResolve}>
              {STRINGS.saveAndResolve}
            </DropdownMenuItem>
          </WithReason>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
