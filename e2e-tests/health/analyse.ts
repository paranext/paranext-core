/**
 * Turns a suite's run history into the state of each test today: passing, failing (and since which
 * run), flaky (and on what evidence) or parked.
 *
 * A run as a whole is a poor signal: one failing test keeps a suite red for weeks and hides every
 * test that broke after it. So everything here follows one test at a time.
 */
import { type Outcome, type Parking, type RunRecord, isComplete } from './run-record';

/** A run, as far as a test's history needs to name it. */
export interface RunReference {
  runId: number;
  runUrl: string;
  sha: string;
  startedAt: string;
}

/**
 * Evidence that a test gives different results for the same code:
 *
 * - `passedOnRetry`: runs in which it failed and then passed on its retry.
 * - `sameCommitDisagreements`: pairs of consecutive runs of one commit in which it passed once and
 *   failed once.
 * - `flips`: times it changed between passing and failing from one run to the next. One flip is a
 *   break or a fix; several are a sign of flakiness.
 */
export interface FlakeEvidence {
  passedOnRetry: number;
  sameCommitDisagreements: number;
  flips: number;
  /** Runs in the window in which the test ran. */
  runs: number;
}

export type TestState = 'passing' | 'failing' | 'flaky' | 'parked';

/** One test's state after the latest run that included it. */
export interface TestHealth {
  key: string;
  state: TestState;
  /** Its outcome in each run of the window, oldest first; `undefined` where the run has no result. */
  outcomes: (Outcome | undefined)[];
  flake: FlakeEvidence;
  /** The test first appears in the newest run of the window. */
  isNew: boolean;
  /** For a failing test: the first run of the unbroken series of failures that reaches today. */
  failingSince?: RunReference;
  /**
   * For a failing test: the last run before `failingSince` in which it passed. Undefined when it
   * has failed for as long as the history goes back; then `firstSeenFailing` tells the two cases
   * apart.
   */
  lastPassed?: RunReference;
  /**
   * For a failing test with no `lastPassed`: the run before the test first appeared, when the
   * history has one. The test was then added already failing, by a change after that run.
   */
  runBeforeFirstSeen?: RunReference;
  /** How many runs in a row it has failed, up to the newest. */
  consecutiveFailures: number;
  /** First line of the newest failure's error. */
  error?: string;
  /** For a parked test: how it is parked, and since which run of the window. */
  parking?: Parking & { since: RunReference };
}

export interface AnalyseOptions {
  /** How many of the newest runs count. */
  window?: number;
  /** Flips at or above this count as evidence of flakiness on their own. */
  flipThreshold?: number;
  /**
   * A test that has failed this many runs in a row is reported as failing even when the window also
   * holds evidence of flakiness: it needs a fix either way, and the suspects are worth naming.
   */
  failingStreak?: number;
}

/** The whole analysis of one suite. */
export interface SuiteHealth {
  suite: string;
  repository: string;
  /** The runs of the window, oldest first. */
  runs: (RunReference & { complete: boolean; shardsMissing: number })[];
  /** Every test the newest complete-enough view of the suite contains, by key. */
  tests: TestHealth[];
}

const DEFAULTS = { window: 14, flipThreshold: 3, failingStreak: 3 } as const;

const toReference = ({ runId, runUrl, sha, startedAt }: RunRecord): RunReference => ({
  runId,
  runUrl,
  sha,
  startedAt,
});

/** An outcome in which the test showed that it can pass. */
const passedAtAll = (outcome: Outcome | undefined) => outcome === 'passed' || outcome === 'flaky';

/** Whether a test exists in the suite as of the newest run. */
function stillExists(key: string, runs: RunRecord[]): boolean {
  // Walk back from the newest run: the first complete run decides. An incomplete run can only
  // confirm that a test exists, never that it is gone.
  for (let index = runs.length - 1; index >= 0; index -= 1) {
    if (key in runs[index].tests) return true;
    if (isComplete(runs[index])) return false;
  }
  return false;
}

function countFlakeEvidence(key: string, runs: RunRecord[]): FlakeEvidence {
  const evidence: FlakeEvidence = {
    passedOnRetry: 0,
    sameCommitDisagreements: 0,
    flips: 0,
    runs: 0,
  };
  let previous: { run: RunRecord; failed: boolean } | undefined;
  runs.forEach((run) => {
    const outcome = run.tests[key]?.outcome;
    if (outcome !== 'passed' && outcome !== 'flaky' && outcome !== 'failed') return;
    evidence.runs += 1;
    if (outcome === 'flaky') evidence.passedOnRetry += 1;
    const failed = outcome === 'failed';
    if (previous && previous.failed !== failed) {
      evidence.flips += 1;
      if (previous.run.sha === run.sha) evidence.sameCommitDisagreements += 1;
    }
    previous = { run, failed };
  });
  return evidence;
}

function analyseTest(
  key: string,
  runs: RunRecord[],
  options: Required<AnalyseOptions>,
): TestHealth {
  const outcomes = runs.map((run) => {
    const outcome = run.tests[key]?.outcome;
    return outcome === 'notRun' ? undefined : outcome;
  });
  const flake = countFlakeEvidence(key, runs);
  // Indexes of the runs that have a result for this test
  const seen = outcomes.flatMap((outcome, index) => (outcome ? [index] : []));
  const newest = seen[seen.length - 1];
  const health: TestHealth = {
    key,
    state: 'passing',
    outcomes,
    flake,
    isNew: seen.length === 1 && newest === runs.length - 1 && runs.length > 1,
    consecutiveFailures: 0,
  };
  if (newest === undefined) return health;

  if (outcomes[newest] === 'parked') {
    let since = newest;
    for (let at = seen.length - 1; at >= 0 && outcomes[seen[at]] === 'parked'; at -= 1)
      since = seen[at];
    const parking = runs[newest].tests[key].parking ?? { kind: 'skip' };
    return { ...health, state: 'parked', parking: { ...parking, since: toReference(runs[since]) } };
  }

  // The unbroken series of failures that reaches the newest result
  let streakStart: number | undefined;
  for (let at = seen.length - 1; at >= 0 && outcomes[seen[at]] === 'failed'; at -= 1) {
    streakStart = seen[at];
    health.consecutiveFailures += 1;
  }

  const hasFlakeEvidence =
    flake.passedOnRetry > 0 ||
    flake.sameCommitDisagreements > 0 ||
    flake.flips >= options.flipThreshold;

  if (streakStart === undefined) {
    health.state = hasFlakeEvidence ? 'flaky' : 'passing';
    return health;
  }

  health.error = runs[newest].tests[key].error;
  if (hasFlakeEvidence && health.consecutiveFailures < options.failingStreak) {
    health.state = 'flaky';
    return health;
  }

  health.state = 'failing';
  health.failingSince = toReference(runs[streakStart]);
  const lastPassedIndex = [...seen].reverse().find((index) => passedAtAll(outcomes[index]));
  if (lastPassedIndex !== undefined) {
    health.lastPassed = toReference(runs[lastPassedIndex]);
  } else if (seen[0] > 0) {
    health.runBeforeFirstSeen = toReference(runs[seen[0] - 1]);
  }
  return health;
}

/**
 * The state of every test of a suite.
 *
 * @param history Runs of ONE suite on ONE branch, in any order. Re-runs of a run are separate
 *   records; all are used, since a re-run of the same commit is exactly what shows flakiness.
 */
export function analyseSuite(history: RunRecord[], options: AnalyseOptions = {}): SuiteHealth {
  const settings = { ...DEFAULTS, ...options };
  const runs = [...history]
    .sort(
      (a, b) =>
        a.startedAt.localeCompare(b.startedAt) || a.runId - b.runId || a.runAttempt - b.runAttempt,
    )
    .slice(-settings.window);
  const keys = new Set(runs.flatMap((run) => Object.keys(run.tests)));
  const tests = [...keys]
    .filter((key) => stillExists(key, runs))
    .sort()
    .map((key) => analyseTest(key, runs, settings));
  const newest = runs[runs.length - 1];
  return {
    suite: newest?.suite ?? '',
    repository: newest?.repository ?? '',
    runs: runs.map((run) => ({
      ...toReference(run),
      complete: isComplete(run),
      shardsMissing: Math.max(0, run.shardCount - run.shardsReported.length),
    })),
    tests,
  };
}

/**
 * Failing tests that broke together: same last passing run, same first failing run. One change
 * usually breaks several tests at once, and one report per group is what its author needs.
 */
export interface Incident {
  /** Stable for as long as the group keeps its range: used to find the incident's issue again. */
  id: string;
  failingSince: RunReference;
  /** Undefined when the tests have failed for as long as the history goes back. */
  lastPassed?: RunReference;
  /** True when `lastPassed` is the run before the tests first appeared, not a run they passed in. */
  addedFailing: boolean;
  tests: TestHealth[];
}

export function groupIncidents(health: SuiteHealth): Incident[] {
  const incidents = new Map<string, Incident>();
  health.tests.forEach((test) => {
    const { failingSince } = test;
    if (test.state !== 'failing' || !failingSince) return;
    const before = test.lastPassed ?? test.runBeforeFirstSeen;
    const id = `${before?.runId ?? 'start'}-${failingSince.runId}`;
    const incident = incidents.get(id) ?? {
      id,
      failingSince,
      lastPassed: before,
      addedFailing: false,
      tests: [],
    };
    incident.tests.push(test);
    incidents.set(id, incident);
  });
  incidents.forEach((incident) => {
    // Only when no test of the group ever passed is the earlier run "before they existed"
    incident.addedFailing =
      !!incident.lastPassed && incident.tests.every((test) => !test.lastPassed);
  });
  return [...incidents.values()].sort((a, b) =>
    b.failingSince.startedAt.localeCompare(a.failingSince.startedAt),
  );
}
