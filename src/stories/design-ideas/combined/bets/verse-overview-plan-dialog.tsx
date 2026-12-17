/**
 * The project plan in the title bar: a badge with the stage of the editor's chapter, right after
 * the main menus, and the dialog it opens on the left half of the window — the chapter's stages,
 * then the tasks and checks of its current stage, and Complete stage. ‹ › and the chapter dropdown
 * move the dialog between chapters without moving the editor; "Go to …" closes the dialog, moves
 * the editor to the chapter shown and brings the task's tab forward.
 */
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from 'platform-bible-react';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Redo2,
  X,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { type EditorLocation, useCombinedEditor } from '../combined-editor.context';
import { COMBINED_BOOK } from '../combined-text.data';
import {
  PLAN_BOOKS,
  PLAN_STAGES,
  type PlanCheck,
  type PlanTarget,
  type PlanTask,
} from './verse-overview-plan.data';
import {
  completeStage,
  setIsPlanOpen,
  toggleTaskDone,
  useIsPlanOpen,
  useIsTaskDone,
  useStageIndex,
} from './verse-overview-store';
import {
  FULL_APP_DIALOG_HEIGHT_CLASS_NAME,
  FULL_APP_DIALOG_OVERLAY_CLASS_NAME,
} from '../combined-full-app-dialog';

const STRINGS = {
  badgeTitle: (at: number, count: number, name: string) =>
    `Project plan: stage ${at} of ${count}, ${name}. Click to open the plan.`,
  dialogTitle: 'Project plan',
  dialogDescription: 'The stages of this chapter, and the tasks and checks of its current stage.',
  nextStep: 'Your next step',
  stageOf: (at: number, count: number) => `Stage ${at}/${count}`,
  previousChapter: 'Previous chapter',
  nextChapter: 'Next chapter',
  chapter: 'Chapter',
  chapterName: (bookName: string, chapter: number) => `${bookName} ${chapter}`,
  close: 'Close',
  stages: 'Stages',
  collapse: 'Collapse',
  expand: 'Expand',
  here: 'Here',
  steps: 'Steps in this stage',
  tasks: 'Tasks',
  checks: 'Checks',
  noChecks: 'No checks in this stage.',
  recommended: 'Recommended',
  waiting: 'Waiting',
  waitingTitle: 'Waits on someone else’s work; it doesn’t hold the stage.',
  isNew: 'New',
  goTo: (label: string) => `Go to ${label}`,
  editor: 'Editor',
  completeStage: 'Complete stage',
  completeFirst: 'Check off every task first (tasks that are waiting don’t count).',
  lastStage: 'This is the last stage.',
  skip: 'Not part of this design sketch',
  skipLabel: 'Skip this stage',
};

type ChapterRef = { book: string; chapter: number };

/** The chapters the plan covers, in order. */
const PLAN_CHAPTERS: readonly ChapterRef[] = PLAN_BOOKS.flatMap(({ book, chapterCount }) =>
  Array.from({ length: chapterCount }, (_, index) => ({ book, chapter: index + 1 })),
);

const chapterValue = ({ book, chapter }: ChapterRef) => `${book} ${chapter}`;
const bookName = (book: string) =>
  PLAN_BOOKS.find((planBook) => planBook.book === book)?.name ?? book;

/** The editor's chapter, or Genesis 1 when the editor is in a book outside the plan. */
function planChapterOf(location: EditorLocation): ChapterRef {
  const isInPlan = PLAN_CHAPTERS.some(
    (ref) => ref.book === location.book && ref.chapter === location.chapter,
  );
  return isInPlan
    ? { book: location.book, chapter: location.chapter }
    : { book: COMBINED_BOOK, chapter: 1 };
}

// #region parts

const SECTION_HEADING =
  'tw:text-xs tw:font-semibold tw:tracking-wider tw:text-muted-foreground tw:uppercase';

function NewDot() {
  return (
    <span
      role="img"
      aria-label={STRINGS.isNew}
      className="tw:size-2 tw:shrink-0 tw:rounded-full tw:bg-blue-500"
    />
  );
}

function GoToButton({
  target,
  onGoTo,
}: {
  target: PlanTarget;
  onGoTo: (target: PlanTarget) => void;
}) {
  return (
    <Button
      variant="ghost"
      size="xs"
      className="tw:shrink-0 tw:bg-primary/10 tw:text-primary tw:hover:bg-primary/20"
      onClick={() => onGoTo(target)}
    >
      {STRINGS.goTo(target === 'editor' ? STRINGS.editor : target.label)}
      <ArrowRight />
    </Button>
  );
}

function TaskCard({
  task,
  isDone,
  chapterName,
  onToggle,
  onGoTo,
}: {
  task: PlanTask;
  isDone: boolean;
  chapterName: string;
  onToggle: () => void;
  onGoTo: (target: PlanTarget) => void;
}) {
  const id = `project-plan-task-${task.id}`;
  const isHighlighted = task.isRecommended && !isDone && !task.isWaiting;
  return (
    <li
      className={`tw:space-y-1.5 tw:rounded-lg tw:border tw:px-3 tw:py-2.5 ${
        isHighlighted ? 'tw:border-primary/40 tw:bg-primary/5' : 'tw:bg-background'
      } ${task.isWaiting ? 'tw:opacity-60' : ''}`}
    >
      <div className="tw:flex tw:items-center tw:gap-2.5">
        <Checkbox id={id} checked={isDone} disabled={task.isWaiting} onCheckedChange={onToggle} />
        <label
          htmlFor={id}
          className={`tw:min-w-0 tw:truncate tw:text-[15px] ${isDone ? 'tw:text-muted-foreground tw:line-through' : ''}`}
        >
          {task.title}
        </label>
        {task.isRecommended && !isDone && (
          <Badge
            variant="outline"
            className="tw:shrink-0 tw:border-transparent tw:bg-primary/10 tw:text-[10px] tw:font-semibold tw:tracking-wide tw:text-primary tw:uppercase"
          >
            {STRINGS.recommended}
          </Badge>
        )}
        <span className="tw:flex-1" />
        {task.isWaiting ? (
          <Badge
            variant="outline"
            title={STRINGS.waitingTitle}
            className="tw:shrink-0 tw:gap-1 tw:rounded-full tw:font-normal"
          >
            <Clock className="tw:size-3.5" />
            {STRINGS.waiting}
          </Badge>
        ) : (
          task.isNew && !isDone && <NewDot />
        )}
      </div>
      {!task.isWaiting && (
        <div className="tw:flex tw:items-center tw:gap-2 tw:ps-6.5">
          <span
            className="tw:min-w-0 tw:flex-1 tw:truncate tw:text-xs tw:text-muted-foreground"
            title={`${chapterName}: ${task.description}`}
          >
            {chapterName}: {task.description}
          </span>
          <GoToButton target={task.goTo} onGoTo={onGoTo} />
        </div>
      )}
    </li>
  );
}

function CheckCard({ check, onGoTo }: { check: PlanCheck; onGoTo: (target: PlanTarget) => void }) {
  return (
    <li className="tw:flex tw:items-center tw:gap-2.5 tw:rounded-lg tw:border tw:bg-background tw:px-3 tw:py-2.5">
      <span className="tw:text-[15px]">{check.name}</span>
      <Badge variant="muted" className="tw:tabular-nums">
        {check.count}
      </Badge>
      <span className="tw:flex-1" />
      {check.isNew && <NewDot />}
      <GoToButton target={check.goTo} onGoTo={onGoTo} />
    </li>
  );
}

function SectionHeading({ children, count }: { children: ReactNode; count?: number }) {
  return (
    <h4 className={`tw:m-0 tw:flex tw:items-center tw:gap-2 ${SECTION_HEADING}`}>
      {children}
      {count !== undefined && <span className="tw:font-normal tw:tabular-nums">{count}</span>}
    </h4>
  );
}

// #endregion

/** The dialog's content: mounted while it is open, so each opening starts at the editor's chapter. */
function ProjectPlanBody() {
  const { location, goTo, activateTab } = useCombinedEditor();
  const [shown, setShown] = useState<ChapterRef>(() => planChapterOf(location));
  const [isStagesCollapsed, setIsStagesCollapsed] = useState(false);
  const stageIndex = useStageIndex(shown.book, shown.chapter) ?? 0;
  const isTaskDone = useIsTaskDone(shown.book, shown.chapter);
  const stage = PLAN_STAGES[stageIndex];
  const chapterName = STRINGS.chapterName(bookName(shown.book), shown.chapter);
  const at = PLAN_CHAPTERS.findIndex(
    (ref) => ref.book === shown.book && ref.chapter === shown.chapter,
  );
  const previous = PLAN_CHAPTERS[at - 1];
  const next = PLAN_CHAPTERS[at + 1];
  const isLastStage = stageIndex === PLAN_STAGES.length - 1;
  const isEveryTaskDone = stage.tasks.every((task) => task.isWaiting || isTaskDone(task.id));
  let completeReason: string | undefined;
  if (isLastStage) completeReason = STRINGS.lastStage;
  else if (!isEveryTaskDone) completeReason = STRINGS.completeFirst;

  const handleGoTo = (target: PlanTarget) => {
    setIsPlanOpen(false);
    if (shown.book !== location.book || shown.chapter !== location.chapter)
      goTo({ book: shown.book, chapter: shown.chapter, verse: 1 });
    if (target !== 'editor') activateTab(target.tabId);
  };

  const stageRows = PLAN_STAGES.map((planStage, index) => ({ planStage, index })).filter(
    ({ index }) => !isStagesCollapsed || index === stageIndex,
  );

  return (
    <>
      <DialogTitle className="tw:sr-only">{STRINGS.dialogTitle}</DialogTitle>
      <DialogDescription className="tw:sr-only">{STRINGS.dialogDescription}</DialogDescription>
      <div className="tw:relative tw:shrink-0 tw:border-b tw:px-6 tw:pt-5 tw:pb-4">
        <div className="tw:flex tw:items-center tw:gap-2">
          <span className={`${SECTION_HEADING} tw:text-primary`}>{STRINGS.nextStep}</span>
          <Badge variant="secondary" className="tw:font-normal">
            {STRINGS.stageOf(stageIndex + 1, PLAN_STAGES.length)}
          </Badge>
        </div>
        <div className="tw:mt-1 tw:flex tw:items-center tw:gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={STRINGS.previousChapter}
            title={STRINGS.previousChapter}
            disabled={!previous}
            onClick={() => previous && setShown(previous)}
          >
            <ChevronLeft className="tw:size-5" />
          </Button>
          <Select
            value={chapterValue(shown)}
            onValueChange={(value) => {
              const ref = PLAN_CHAPTERS.find((candidate) => chapterValue(candidate) === value);
              if (ref) setShown(ref);
            }}
          >
            <SelectTrigger
              aria-label={STRINGS.chapter}
              className="tw:h-auto tw:w-auto tw:gap-2 tw:border-0 tw:bg-transparent tw:px-1 tw:py-0 tw:font-serif tw:text-3xl tw:font-semibold tw:shadow-none tw:dark:bg-transparent"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="tw:max-h-80">
              {PLAN_BOOKS.map((planBook) => (
                <SelectGroup key={planBook.book}>
                  <SelectLabel>{planBook.name}</SelectLabel>
                  {PLAN_CHAPTERS.filter((ref) => ref.book === planBook.book).map((ref) => (
                    <SelectItem key={chapterValue(ref)} value={chapterValue(ref)}>
                      {STRINGS.chapterName(planBook.name, ref.chapter)}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={STRINGS.nextChapter}
            title={STRINGS.nextChapter}
            disabled={!next}
            onClick={() => next && setShown(next)}
          >
            <ChevronRight className="tw:size-5" />
          </Button>
        </div>
        <DialogClose asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className="tw:absolute tw:end-4 tw:top-4"
            aria-label={STRINGS.close}
            title={STRINGS.close}
          >
            <X className="tw:size-5" />
          </Button>
        </DialogClose>
      </div>

      <div className="tw:min-h-0 tw:flex-1 tw:overflow-y-auto tw:bg-muted/30">
        <section className="tw:space-y-2 tw:border-b tw:px-6 tw:py-4">
          <div className="tw:flex tw:items-center tw:justify-between">
            <SectionHeading>{STRINGS.stages}</SectionHeading>
            <Button
              variant="ghost"
              size="xs"
              className="tw:text-muted-foreground"
              aria-expanded={!isStagesCollapsed}
              onClick={() => setIsStagesCollapsed((collapsed) => !collapsed)}
            >
              {isStagesCollapsed ? STRINGS.expand : STRINGS.collapse}
              {isStagesCollapsed ? <ChevronDown /> : <ChevronUp />}
            </Button>
          </div>
          <ol className="tw:m-0 tw:list-none tw:space-y-0.5 tw:p-0">
            {stageRows.map(({ planStage, index }) => {
              const isCurrent = index === stageIndex;
              const isDoneStage = index < stageIndex;
              let dotClassName = 'tw:bg-muted-foreground/40';
              if (isCurrent) dotClassName = 'tw:bg-violet-500';
              else if (isDoneStage) dotClassName = 'tw:bg-green-600';
              return (
                <li
                  key={planStage.id}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`tw:flex tw:items-center tw:gap-3 tw:rounded-lg tw:border tw:px-3 tw:py-1.5 tw:text-[15px] ${
                    isCurrent
                      ? 'tw:border-border tw:bg-background tw:shadow-sm'
                      : 'tw:border-transparent'
                  } ${index > stageIndex ? 'tw:text-muted-foreground' : ''}`}
                >
                  <span className={`tw:size-1.5 tw:shrink-0 tw:rounded-full ${dotClassName}`} />
                  <span className="tw:w-3 tw:text-xs tw:text-muted-foreground tw:tabular-nums">
                    {index + 1}
                  </span>
                  <span className="tw:min-w-0 tw:flex-1 tw:truncate">{planStage.name}</span>
                  {isCurrent && (
                    <Badge
                      variant="outline"
                      className="tw:border-violet-300 tw:text-[10px] tw:font-semibold tw:tracking-wide tw:text-violet-700 tw:uppercase tw:dark:border-violet-700 tw:dark:text-violet-300"
                    >
                      {STRINGS.here}
                    </Badge>
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        <section className="tw:space-y-3 tw:px-6 tw:py-4">
          <h3 className="tw:m-0 tw:text-base tw:font-semibold">{STRINGS.steps}</h3>
          <SectionHeading count={stage.tasks.length}>{STRINGS.tasks}</SectionHeading>
          <ul className="tw:m-0 tw:list-none tw:space-y-2 tw:p-0">
            {stage.tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                isDone={isTaskDone(task.id)}
                chapterName={chapterName}
                onToggle={() => toggleTaskDone(shown.book, shown.chapter, task.id)}
                onGoTo={handleGoTo}
              />
            ))}
          </ul>
          <SectionHeading count={stage.checks.length}>{STRINGS.checks}</SectionHeading>
          {stage.checks.length === 0 ? (
            <p className="tw:m-0 tw:text-xs tw:text-muted-foreground">{STRINGS.noChecks}</p>
          ) : (
            <ul className="tw:m-0 tw:list-none tw:space-y-2 tw:p-0">
              {stage.checks.map((check) => (
                <CheckCard key={check.id} check={check} onGoTo={handleGoTo} />
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="tw:flex tw:shrink-0 tw:gap-3 tw:border-t tw:bg-background tw:px-6 tw:py-4">
        {/* A disabled button gets no pointer events, so the spans carry the tooltips. */}
        <span className="tw:flex tw:flex-1" title={completeReason}>
          <Button
            size="lg"
            className="tw:h-11 tw:flex-1 tw:text-base"
            disabled={!!completeReason}
            onClick={() => completeStage(shown.book, shown.chapter)}
          >
            {STRINGS.completeStage}
            <ArrowRight />
          </Button>
        </span>
        <span className="tw:inline-flex" title={STRINGS.skip}>
          <Button
            variant="outline"
            size="icon-lg"
            className="tw:size-11"
            aria-label={STRINGS.skipLabel}
            disabled
          >
            <Redo2 />
          </Button>
        </span>
      </div>
    </>
  );
}

/**
 * The title bar's stage badge for the editor's chapter, and the project plan dialog it opens.
 * Nothing shows for a book outside the plan.
 */
export function ProjectPlanBadge() {
  const { location } = useCombinedEditor();
  const stageIndex = useStageIndex(location.book, location.chapter);
  const isOpen = useIsPlanOpen();
  const stage = stageIndex === undefined ? undefined : PLAN_STAGES[stageIndex];
  return (
    <>
      {stage && stageIndex !== undefined && (
        <Badge asChild variant="outline" className="tw:h-6 tw:shrink-0 tw:gap-1.5 tw:px-2">
          <button
            type="button"
            title={STRINGS.badgeTitle(stageIndex + 1, PLAN_STAGES.length, stage.name)}
            onClick={() => setIsPlanOpen(true)}
            className="tw:cursor-pointer tw:hover:bg-muted"
          >
            <span className="tw:size-1.5 tw:rounded-full tw:bg-violet-500" />
            {stage.name}
          </button>
        </Badge>
      )}
      <Dialog open={isOpen} onOpenChange={setIsPlanOpen}>
        <DialogContent
          showCloseButton={false}
          // The window's left half, below the title bar.
          className={`${FULL_APP_DIALOG_HEIGHT_CLASS_NAME} tw:start-0 tw:flex tw:w-[50vw] tw:max-w-none tw:flex-col tw:gap-0 tw:overflow-hidden tw:p-0 tw:sm:max-w-none`}
          overlayClassName={FULL_APP_DIALOG_OVERLAY_CLASS_NAME}
        >
          <ProjectPlanBody />
        </DialogContent>
      </Dialog>
    </>
  );
}
