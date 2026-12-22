/**
 * State the "This verse" tab shares with the bar it puts over the project text and with the title
 * bar's project plan: whether the list is filtered by the chapter's plan stage, and the plan's
 * progress in this window (stages completed, tasks checked off). They render in separate React
 * trees, so they read this module store rather than any one component's state.
 */
import { useSyncExternalStore } from 'react';
import { markProjectChanged } from '../combined-project-changes';
import { createCheckingStore } from './checking-assistant-store';
import { PLAN_STAGES, type PlanStage, startStageIndex } from './verse-overview-plan.data';

export const VERSE_OVERVIEW_TAB_ID = 'combined-verse-overview-tab';
export const VERSE_OVERVIEW_TAB_LABEL = 'This verse';

let isStageFiltered = true;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Whether the tab shows only what the chapter's plan stage is about. On when the window opens. */
export function useIsStageFiltered(): boolean {
  return useSyncExternalStore(subscribe, () => isStageFiltered);
}

export function setIsStageFiltered(next: boolean) {
  if (next === isStageFiltered) return;
  isStageFiltered = next;
  listeners.forEach((listener) => listener());
}

/**
 * Stands in for the Checking Assistant tab's store until that tab mounts (or when the window has no
 * Checking Assistant): one for the whole window, so the tab and its bar see the same answers.
 */
export const FALLBACK_CHECKING_STORE = createCheckingStore();

// #region project plan

/** A chapter's key in the plan's progress, e.g. "GEN 1". */
const chapterKey = (book: string, chapter: number) => `${book} ${chapter}`;

type PlanProgress = {
  /** Stages completed in the window, per chapter: added to where the chapter started. */
  stagesCompleted: Readonly<Record<string, number>>;
  /** Tasks checked off, as `chapter key:task id`. */
  doneTasks: readonly string[];
  /** The project plan dialog is open. */
  isPlanOpen: boolean;
};

let planProgress: PlanProgress = { stagesCompleted: {}, doneTasks: [], isPlanOpen: false };
const planListeners = new Set<() => void>();

function subscribeToPlan(listener: () => void) {
  planListeners.add(listener);
  return () => {
    planListeners.delete(listener);
  };
}

function updatePlan(change: Partial<PlanProgress>) {
  planProgress = { ...planProgress, ...change };
  planListeners.forEach((listener) => listener());
}

function usePlanProgress(): PlanProgress {
  return useSyncExternalStore(subscribeToPlan, () => planProgress);
}

/** The index (into `PLAN_STAGES`) of the stage a chapter is in, or undefined outside the plan. */
export function useStageIndex(book: string, chapter: number): number | undefined {
  const { stagesCompleted } = usePlanProgress();
  const start = startStageIndex(book, chapter);
  if (start === undefined) return undefined;
  return Math.min(
    start + (stagesCompleted[chapterKey(book, chapter)] ?? 0),
    PLAN_STAGES.length - 1,
  );
}

/** The stage a chapter is in, or undefined outside the plan. */
export function useStage(book: string, chapter: number): PlanStage | undefined {
  const index = useStageIndex(book, chapter);
  return index === undefined ? undefined : PLAN_STAGES[index];
}

/** Whether a task of a chapter is checked off. */
export function useIsTaskDone(book: string, chapter: number): (taskId: string) => boolean {
  const { doneTasks } = usePlanProgress();
  return (taskId) => doneTasks.includes(`${chapterKey(book, chapter)}:${taskId}`);
}

export function toggleTaskDone(book: string, chapter: number, taskId: string) {
  const key = `${chapterKey(book, chapter)}:${taskId}`;
  updatePlan({
    doneTasks: planProgress.doneTasks.includes(key)
      ? planProgress.doneTasks.filter((done) => done !== key)
      : [...planProgress.doneTasks, key],
  });
  markProjectChanged();
}

/** Moves a chapter on to its next stage. */
export function completeStage(book: string, chapter: number) {
  const key = chapterKey(book, chapter);
  updatePlan({
    stagesCompleted: {
      ...planProgress.stagesCompleted,
      [key]: (planProgress.stagesCompleted[key] ?? 0) + 1,
    },
  });
  markProjectChanged();
}

export function useIsPlanOpen(): boolean {
  return usePlanProgress().isPlanOpen;
}

export function setIsPlanOpen(isPlanOpen: boolean) {
  updatePlan({ isPlanOpen });
}

// #endregion
