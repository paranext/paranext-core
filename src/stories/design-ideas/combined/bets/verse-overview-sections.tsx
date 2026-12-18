/**
 * The body of the "This verse" tab: the plan-stage filter row, then the sections of the editor's
 * current verse — Biblical terms, source-language words, comments and check results. With the
 * filter on, the stage's sections come first with only the entries its work is about; the others
 * follow collapsed. Clicking an entry shows it in context in the project text (see
 * `useOpenVerseEntry`); clicking it again goes back to the text.
 */
import { Badge, Button } from 'platform-bible-react';
import {
  Ban,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  CircleX,
  ListFilter,
  MessageSquare,
  MessageSquarePlus,
  X,
} from 'lucide-react';
import { type ReactNode, useRef, useState } from 'react';
import { requestComments } from '../combined-comments.store';
import { steppedIndex, useListStepper } from '../combined-list-steps';
import {
  cardSelectionClassName,
  type EditorLocation,
  useCardSelection,
} from '../combined-editor.context';
import { Renderings } from './biblical-terms-panel';
import { type OccurrenceStatus, termScript } from './biblical-terms-data';
import { COMBINED_BOOK } from '../combined-text.data';
import { AnswerChip, ResultChip } from './checking-assistant-question-card';
import { creatorOf, shortDate } from './comments-data';
import { ThreadIcon } from './comments-thread';
import { entryScript, LEXICON } from './exegetical-chapters';
import {
  type CheckEntry,
  type CommentEntry,
  type TermEntry,
  useOpenVerseEntry,
  useVerseOverview,
  type VerseEntry,
  type VerseSection,
  type WordEntry,
} from './verse-overview-entries';
import type { VerseSectionId } from './verse-overview-plan.data';
import {
  setIsPlanOpen,
  setIsStageFiltered,
  VERSE_OVERVIEW_TAB_ID,
  VERSE_OVERVIEW_TAB_LABEL,
} from './verse-overview-store';

const STRINGS = {
  stage: (name: string) => `Stage: ${name}`,
  clearStage: (name: string) => `Clear the ${name} filter and show everything in this verse`,
  filterByStage: (name: string) => `Filter by ${name}`,
  filterByStageTitle: (name: string) => `Show only what the ${name} stage is about`,
  allShown: 'Showing everything',
  projectPlan: 'Project plan',
  projectPlanTitle: 'Open the project plan for this chapter',
  sectionTitles: {
    terms: 'Biblical terms',
    dictionary: 'Dictionary',
    comments: 'Comments',
    checks: 'Check results',
  } satisfies Record<VerseSectionId, string>,
  none: 'None in this verse',
  noneForStage: (name: string, hidden: number) =>
    `Nothing for ${name} here · ${hidden} more without the filter`,
  notInStage: (name: string) => `Not in ${name}`,
  partCount: (shown: number, all: number) => `${shown} of ${all}`,
  expand: (title: string) => `Show ${title}`,
  collapse: (title: string) => `Hide ${title}`,
  entryTitle: 'Show in the verse',
  status: {
    found: 'Rendering found in this verse',
    missing: 'Rendering missing in this verse',
    denied: 'Denied: this verse doesn’t need the term',
  } satisfies Record<OccurrenceStatus, string>,
  senseInVerse: (sense: number, gloss: string) => `Here: sense ${sense}, ${gloss}`,
  addComment: 'Add comment',
  commentsOnlyGenesis: 'Comments in this sketch are in Genesis only',
  resolved: 'Resolved',
  commentOnVerse: 'Comment on this verse',
};

const ROW_CLASS =
  'tw:block tw:w-full tw:rounded-md tw:px-2 tw:py-1.5 tw:text-start tw:focus-visible:ring-2 tw:focus-visible:ring-ring tw:focus-visible:outline-none';

// #region filter row

/**
 * The plan-stage filter: a chip with ✕ while on, a way to put it back once cleared, and the way to
 * the project plan.
 */
function StageFilterRow({ stageName, isFiltered }: { stageName: string; isFiltered: boolean }) {
  return (
    <div className="tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-2 tw:border-b tw:px-3 tw:py-1.5">
      {isFiltered ? (
        <span className="tw:inline-flex tw:h-6 tw:items-center tw:gap-1 tw:rounded-full tw:border tw:border-primary tw:bg-primary/10 tw:ps-2.5 tw:pe-0.5 tw:text-xs tw:font-medium">
          <ListFilter className="tw:size-3.5" />
          {STRINGS.stage(stageName)}
          <Button
            variant="ghost"
            size="icon"
            className="tw:size-5 tw:rounded-full"
            aria-label={STRINGS.clearStage(stageName)}
            title={STRINGS.clearStage(stageName)}
            onClick={() => setIsStageFiltered(false)}
          >
            <X className="tw:size-3" />
          </Button>
        </span>
      ) : (
        <span className="tw:flex tw:items-center tw:gap-1 tw:text-xs tw:text-muted-foreground">
          {STRINGS.allShown} ·
          <Button
            variant="link"
            className="tw:h-auto tw:p-0 tw:text-xs"
            title={STRINGS.filterByStageTitle(stageName)}
            onClick={() => setIsStageFiltered(true)}
          >
            {STRINGS.filterByStage(stageName)}
          </Button>
        </span>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="tw:ms-auto tw:h-6 tw:px-2 tw:text-xs"
        title={STRINGS.projectPlanTitle}
        onClick={() => setIsPlanOpen(true)}
      >
        {STRINGS.projectPlan}
      </Button>
    </div>
  );
}

// #endregion

// #region section shell

/**
 * A section: a muted header bar (chevron, title, count) that collapses and expands its body. A
 * section outside the stage starts collapsed and says so; one whose entries the stage filters out
 * says how many more there are without the filter.
 */
function OverviewSection({
  section,
  stageName,
  action,
  renderEntry,
}: {
  section: VerseSection;
  stageName: string | undefined;
  action?: ReactNode;
  renderEntry: (entry: VerseEntry) => ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(section.isInStage);
  const title = STRINGS.sectionTitles[section.id];
  const listed = section.isInStage ? section.shown : section.all;
  const isPart = section.isInStage && section.shown.length < section.all.length;
  const Chevron = isOpen ? ChevronDown : ChevronRight;
  let empty: string | undefined;
  if (section.all.length === 0) empty = STRINGS.none;
  else if (listed.length === 0 && stageName)
    empty = STRINGS.noneForStage(stageName, section.all.length);
  return (
    <section className="tw:border-b">
      <div className="tw:flex tw:min-h-8 tw:items-center tw:gap-2 tw:bg-muted/60 tw:pe-2">
        <button
          type="button"
          aria-expanded={isOpen}
          title={isOpen ? STRINGS.collapse(title) : STRINGS.expand(title)}
          onClick={() => setIsOpen((open) => !open)}
          className="tw:flex tw:min-w-0 tw:flex-1 tw:items-center tw:gap-1.5 tw:self-stretch tw:ps-2 tw:text-start tw:text-xs tw:font-semibold tw:text-muted-foreground tw:hover:text-foreground"
        >
          <Chevron className="tw:size-4 tw:shrink-0" />
          <span className="tw:shrink-0">{title}</span>
          <Badge variant="muted" className="tw:h-4 tw:px-1.5 tw:text-[11px] tw:tabular-nums">
            {isPart
              ? STRINGS.partCount(section.shown.length, section.all.length)
              : section.all.length}
          </Badge>
          {section.task && (
            <span className="tw:min-w-0 tw:truncate tw:font-normal">{section.task}</span>
          )}
          {!section.isInStage && stageName && (
            <span className="tw:min-w-0 tw:truncate tw:font-normal tw:italic">
              {STRINGS.notInStage(stageName)}
            </span>
          )}
        </button>
        {action}
      </div>
      {isOpen &&
        (empty ? (
          <p className="tw:m-0 tw:px-3 tw:py-2 tw:text-xs tw:text-muted-foreground">{empty}</p>
        ) : (
          <div className="tw:space-y-1 tw:p-1.5">{listed.map(renderEntry)}</div>
        ))}
    </section>
  );
}

/** A clickable entry: selected while it shows in the verse, muted once it was the last one shown. */
function EntryButton({
  entry,
  onToggle,
  className = '',
  children,
}: {
  entry: VerseEntry;
  onToggle: (entry: VerseEntry) => void;
  className?: string;
  children: ReactNode;
}) {
  const selection = useCardSelection(entry.owner, entry.cardId);
  return (
    <button
      type="button"
      title={STRINGS.entryTitle}
      aria-pressed={selection === 'active'}
      onClick={() => onToggle(entry)}
      className={`${ROW_CLASS} ${className} ${selection === 'active' ? '' : 'tw:hover:bg-muted/50'} ${cardSelectionClassName(selection)}`}
    >
      {children}
    </button>
  );
}

// #endregion

// #region rows

function TermStatusIcon({ status }: { status: OccurrenceStatus }) {
  const className = 'tw:mt-0.5 tw:size-4 tw:shrink-0';
  let icon = <CircleX className={`${className} tw:text-destructive`} />;
  if (status === 'found') icon = <CircleCheck className={`${className} tw:text-green-700`} />;
  if (status === 'denied') icon = <Ban className={`${className} tw:text-muted-foreground`} />;
  return (
    <span title={STRINGS.status[status]} className="tw:inline-flex">
      {icon}
      <span className="tw:sr-only">{STRINGS.status[status]}</span>
    </span>
  );
}

function TermRow({ entry }: { entry: TermEntry }) {
  const { term } = entry;
  return (
    <span className="tw:flex tw:gap-2">
      <TermStatusIcon status={entry.status} />
      <span className="tw:min-w-0 tw:flex-1">
        <span className="tw:flex tw:min-w-0 tw:items-baseline tw:gap-2">
          <span
            lang={termScript(term).lang}
            dir={termScript(term).dir}
            className="tw:text-[14.5px] tw:font-semibold tw:whitespace-nowrap"
          >
            {term.lemma}
          </span>
          <span className="tw:truncate tw:text-[13px] tw:text-muted-foreground">{term.gloss}</span>
        </span>
        <span className="tw:block tw:text-[13px] tw:leading-snug tw:break-words">
          <Renderings renderings={entry.renderings} isGuessed={entry.isGuessed} />
        </span>
      </span>
    </span>
  );
}

function WordRow({ entry }: { entry: WordEntry }) {
  const lexical = LEXICON[entry.lemmaId];
  const sense = lexical.senses[entry.word.sense - 1];
  return (
    <>
      <span className="tw:flex tw:min-w-0 tw:flex-wrap tw:items-baseline tw:gap-x-2">
        <span
          lang={entryScript(entry.lemmaId).lang}
          dir={entryScript(entry.lemmaId).dir}
          className="tw:font-serif tw:text-base"
        >
          {lexical.lemma}
        </span>
        <span className="tw:text-[13px] tw:italic">{lexical.transliteration}</span>
        <span className="tw:min-w-0 tw:truncate tw:text-[13px] tw:text-muted-foreground">
          {lexical.senses[0].gloss}
        </span>
      </span>
      {entry.word.sense > 1 && sense && (
        <span className="tw:block tw:text-xs tw:text-muted-foreground">
          {STRINGS.senseInVerse(entry.word.sense, sense.gloss)}
        </span>
      )}
    </>
  );
}

function CommentRow({ entry }: { entry: CommentEntry }) {
  const { thread, summary } = entry;
  const first = thread?.comments.find((comment) => comment.contents) ?? thread?.comments[0];
  return (
    <span className="tw:flex tw:gap-2">
      <span className="tw:mt-0.5 tw:shrink-0">
        {thread ? (
          <ThreadIcon thread={thread} />
        ) : (
          <MessageSquare className="tw:size-4 tw:text-muted-foreground" aria-hidden />
        )}
      </span>
      <span className="tw:min-w-0 tw:flex-1">
        <span className="tw:flex tw:items-center tw:gap-2 tw:text-xs tw:text-muted-foreground">
          {thread ? (
            <>
              <b className="tw:truncate tw:font-semibold tw:text-foreground">{creatorOf(thread)}</b>
              {first && <span className="tw:shrink-0">{shortDate(first.date)}</span>}
            </>
          ) : (
            <span>{STRINGS.commentOnVerse}</span>
          )}
          {summary.isResolved && (
            <Badge variant="muted" className="tw:ms-auto tw:shrink-0">
              {STRINGS.resolved}
            </Badge>
          )}
        </span>
        {first?.contents && (
          <span className="tw:block tw:truncate tw:text-[13px]">
            {first.contents.split('\n')[0]}
          </span>
        )}
      </span>
    </span>
  );
}

function CheckRow({ entry }: { entry: CheckEntry }) {
  return (
    <span className="tw:block tw:space-y-1">
      <span className="tw:flex tw:flex-wrap tw:items-center tw:gap-1.5">
        <ResultChip result={entry.result} />
        <span className="tw:flex-1" />
        <AnswerChip answer={entry.answer} />
      </span>
      <span className="tw:block tw:text-[13px] tw:leading-snug">{entry.result.question}</span>
    </span>
  );
}

// #endregion

/**
 * The filter row and the sections for the editor's current verse. Each section's collapsed state
 * starts again when the filter is cleared or put back, so the stage's sections open and the others
 * close.
 */
export function VerseOverviewSections({ location }: { location: EditorLocation }) {
  const overview = useVerseOverview();
  const { toggle, open } = useOpenVerseEntry(overview.checkingStore);
  const { stage, isFiltered, sections } = overview;
  const hasComments = location.book === COMBINED_BOOK;
  // Alt+↓ and Alt+↑ open the next or previous entry while none shows in the editor (its bar steps
  // them then), from the last one opened.
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const listRef = useRef<HTMLDivElement>(null);
  const lastEntryKey = useRef<string | undefined>(undefined);
  useListStepper(
    VERSE_OVERVIEW_TAB_ID,
    () => listRef.current,
    (by) => {
      const { entries } = overview;
      const at = entries.findIndex((entry) => entry.key === lastEntryKey.current);
      const index = steppedIndex(at, by, entries.length);
      if (index === undefined) return;
      lastEntryKey.current = entries[index].key;
      open(entries[index]);
    },
  );
  const toggleEntry = (entry: VerseEntry) => {
    lastEntryKey.current = entry.key;
    toggle(entry);
  };
  const stageName = isFiltered ? stage?.name : undefined;

  const renderEntry = (entry: VerseEntry) => {
    let row: ReactNode;
    if (entry.kind === 'term') row = <TermRow entry={entry} />;
    else if (entry.kind === 'word') row = <WordRow entry={entry} />;
    else if (entry.kind === 'comment') row = <CommentRow entry={entry} />;
    else row = <CheckRow entry={entry} />;
    return (
      <EntryButton key={entry.key} entry={entry} onToggle={toggleEntry}>
        {row}
      </EntryButton>
    );
  };

  return (
    <>
      {stage && <StageFilterRow stageName={stage.name} isFiltered={isFiltered} />}
      <div ref={listRef} className="tw:min-h-0 tw:flex-1 tw:overflow-y-auto">
        {sections.map((section) => (
          <OverviewSection
            key={`${section.id}-${isFiltered}`}
            section={section}
            stageName={stageName}
            renderEntry={renderEntry}
            action={
              section.id === 'comments' ? (
                // A disabled button gets no pointer events, so the span carries the tooltip.
                <span
                  className="tw:inline-flex"
                  title={hasComments ? undefined : STRINGS.commentsOnlyGenesis}
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    className="tw:h-6 tw:gap-1 tw:px-1.5 tw:text-xs"
                    disabled={!hasComments}
                    onClick={() =>
                      // The new comment's card shows under the verse; the Comments tab offers a way
                      // back here.
                      requestComments({
                        kind: 'new',
                        chapter: location.chapter,
                        verse: location.verse,
                        returnTo: { tabId: VERSE_OVERVIEW_TAB_ID, label: VERSE_OVERVIEW_TAB_LABEL },
                      })
                    }
                  >
                    <MessageSquarePlus className="tw:size-3.5" />
                    {STRINGS.addComment}
                  </Button>
                </span>
              ) : undefined
            }
          />
        ))}
      </div>
    </>
  );
}
