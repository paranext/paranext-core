/**
 * The run record: what one CI run of an end-to-end suite found, per test, reduced from Playwright's
 * JSON report to the few fields the health tooling needs. One record per run is kept for months
 * (`history/`), long after the run's own artifacts have expired, so a record must stay small and
 * must not depend on anything else to be read.
 */

/**
 * What a run found for one test:
 *
 * - `passed`: passed on its first attempt.
 * - `flaky`: failed, then passed on a retry within the same run.
 * - `failed`: failed every attempt, or passed although it is marked as expected to fail.
 * - `parked`: the test is marked `test.fixme`, `test.skip` or `test.fail`, so it did not count.
 * - `notRun`: the run ended before reaching the test (time limit, dead worker).
 */
export type Outcome = 'passed' | 'flaky' | 'failed' | 'parked' | 'notRun';

/** Why a test does not count in a run, read from its Playwright annotation. */
export interface Parking {
  /** The Playwright call that parked it. */
  kind: 'fixme' | 'skip' | 'fail';
  /** The reason given in the call, if any. */
  reason?: string;
  /** The first Jira key the reason names, if any. */
  ticket?: string;
}

/** One test's result in one run. */
export interface TestResult {
  outcome: Outcome;
  /** Time spent on all attempts, in milliseconds. */
  durationMs: number;
  /** First line of the last attempt's error, without colour codes. */
  error?: string;
  /** Present when `outcome` is `parked`. */
  parking?: Parking;
}

/** One CI run of a suite. */
export interface RunRecord {
  /** Version of this format. */
  schema: 1;
  /** Which suite ran, e.g. `e2e-nightly`. */
  suite: string;
  /** `owner/name` of the repository the run belongs to. */
  repository: string;
  runId: number;
  /** Which attempt of the run this is; a re-run of the same run has a higher number. */
  runAttempt: number;
  runUrl: string;
  /** The GitHub event that started the run, e.g. `schedule`. */
  event: string;
  branch: string;
  /** The commit the run tested. */
  sha: string;
  /** ISO time the run started. */
  startedAt: string;
  /** How many parts the suite was split into. */
  shardCount: number;
  /**
   * The parts whose report was read. A part missing here failed before or while writing its report
   * (a setup failure, a cancelled job), so its tests are absent from `tests` and say nothing.
   */
  shardsReported: number[];
  /** Results by test key: the spec file and the test's full title, joined with {@link KEY_SEPARATOR}. */
  tests: Record<string, TestResult>;
}

/** Joins the spec file and the title parts in a test key, as Playwright's list reporter prints them. */
export const KEY_SEPARATOR = ' › ';

/** The spec file of a test key, relative to `e2e-tests/tests/`. */
export const specFileOfKey = (key: string) => key.split(KEY_SEPARATOR)[0];

/** The title of a test key without its spec file. */
export const titleOfKey = (key: string) => key.split(KEY_SEPARATOR).slice(1).join(KEY_SEPARATOR);

/** Whether every part of the suite reported in `run`. */
export const isComplete = (run: RunRecord) => run.shardsReported.length >= run.shardCount;
