/**
 * Turns a suite's run history into the state of each test today: passing, failing (and since which
 * run), flaky (and on what evidence) or parked.
 *
 * A run as a whole is a poor signal: one failing test keeps a suite red for weeks and hides every
 * test that broke after it. So everything here follows one test at a time.
 *
 * Two spans of history are in play. The WINDOW (the newest runs) is what flakiness is judged on and
 * what the board draws. The WHOLE history is what a failure is traced back through, so that a test
 * broken for longer than the window still names the run it broke in.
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
 * Evidence, within the window, that a test gives different results for the same code:
 *
 * - `passedOnRetry`: runs in which it failed and then passed on its retry.
 * - `sameCommitDisagreements`: times it passed once and failed once on one commit, in consecutive
 *   runs or in two attempts of one run.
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
  /** For a failing test: the first run of the unbroken series of failures that reaches today. */
  failingSince?: RunReference;
  /**
   * For a failing test: the last run before `failingSince` that has a result for it, in which it
   * was therefore not failing: it passed, or was parked. Undefined when it has failed in every run
   * that has a result for it; then `runBeforeFirstSeen` tells the two cases apart.
   */
  lastPassed?: RunReference;
  /**
   * For a failing test with no `lastPassed`: the run before the test first appeared, when the
   * history has one. The test was then added already failing, by a change after that run.
   */
  runBeforeFirstSeen?: RunReference;
  /** The newest run in which it failed, for a failing or flaky test: where its traces are. */
  newestFailure?: RunReference;
  /** How many runs in a row it has failed, up to the newest. */
  consecutiveFailures: number;
  /** First line of the newest failure's error. */
  error?: string;
  /** For a parked test: how it is parked, and since which run. */
  parking?: Parking & { since: RunReference };
}

export interface AnalyzeOptions {
  /** How many of the newest runs flakiness is judged on and the board draws. */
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
  /** Every test the suite contains as of the newest run, by key. */
  tests: TestHealth[];
  /**
   * Keys of the tests that are flaky now and were neither flaky nor failing as of the run before
   * the newest one. With no run before the newest, every flaky test is new.
   */
  newlyFlaky: string[];
}

const DEFAULTS = { window: 14, flipThreshold: 3, failingStreak: 3 } as const;

const toReference = ({ runId, runUrl, sha, startedAt }: RunRecord): RunReference => ({
  runId,
  runUrl,
  sha,
  startedAt,
});

/** The outcome of `key` in `run`, with "the run never reached it" read as no result at all. */
function outcomeIn(run: RunRecord, key: string): Outcome | undefined {
  const outcome = run.tests[key]?.outcome;
  return outcome === 'notRun' ? undefined : outcome;
}

/** An outcome in which the test showed that it can pass. */
const passedAtAll = (outcome: Outcome | undefined) => outcome === 'passed' || outcome === 'flaky';

/** An outcome that says whether the test passes: not parked, not missing. */
const isVerdict = (outcome: Outcome | undefined) => passedAtAll(outcome) || outcome === 'failed';

/**
 * One run per run id: its newest attempt, plus the keys of the tests whose earlier attempt
 * disagreed with it. Re-running a run repeats the same commit, so a test that failed in one attempt
 * and passed in another is flaky; and counting both attempts as runs would count every other test
 * twice.
 */
function mergeAttempts(history: RunRecord[]): { run: RunRecord; disagreed: Set<string> }[] {
  const byRunId = new Map<number, RunRecord[]>();
  history.forEach((record) => {
    byRunId.set(record.runId, [...(byRunId.get(record.runId) ?? []), record]);
  });
  return [...byRunId.values()]
    .map((attempts) => {
      const ordered = [...attempts].sort((a, b) => a.runAttempt - b.runAttempt);
      const newest = ordered[ordered.length - 1];
      // "Re-run failed jobs" re-runs some parts only; the others keep the earlier attempt's result
      const tests: RunRecord['tests'] = {};
      ordered.forEach((attempt) =>
        Object.entries(attempt.tests).forEach(([key, result]) => {
          // A later attempt that never reached a test does not erase what an earlier one found
          if (result.outcome !== 'notRun' || !(key in tests)) tests[key] = result;
        }),
      );
      const shardsReported = [...new Set(ordered.flatMap((attempt) => attempt.shardsReported))];
      const disagreed = new Set<string>();
      Object.keys(tests).forEach((key) => {
        const verdicts = ordered.map((attempt) => outcomeIn(attempt, key)).filter(isVerdict);
        if (verdicts.includes('failed') && verdicts.some(passedAtAll)) disagreed.add(key);
      });
      return {
        run: {
          ...newest,
          // When the run first started: a re-run days later must not move it past newer runs
          startedAt: ordered.map((attempt) => attempt.startedAt).sort()[0],
          tests,
          shardsReported: shardsReported.sort((a, b) => a - b),
        },
        disagreed,
      };
    })
    .sort((a, b) => a.run.startedAt.localeCompare(b.run.startedAt) || a.run.runId - b.run.runId);
}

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

function countFlakeEvidence(
  key: string,
  window: { run: RunRecord; disagreed: Set<string> }[],
): FlakeEvidence {
  const evidence: FlakeEvidence = {
    passedOnRetry: 0,
    sameCommitDisagreements: 0,
    flips: 0,
    runs: 0,
  };
  let previous: { run: RunRecord; failed: boolean } | undefined;
  window.forEach(({ run, disagreed }) => {
    if (disagreed.has(key)) evidence.sameCommitDisagreements += 1;
    const outcome = outcomeIn(run, key);
    if (!isVerdict(outcome)) return;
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

function analyzeTest(
  key: string,
  all: { run: RunRecord; disagreed: Set<string> }[],
  options: Required<AnalyzeOptions>,
): TestHealth {
  const window = all.slice(-options.window);
  const flake = countFlakeEvidence(key, window);
  const runs = all.map(({ run }) => run);
  const everyOutcome = runs.map((run) => outcomeIn(run, key));
  // Indexes, into the whole history, of the runs that have a result for this test
  const seen = everyOutcome.flatMap((outcome, index) => (outcome ? [index] : []));
  const newest = seen[seen.length - 1];
  const health: TestHealth = {
    key,
    state: 'passing',
    outcomes: everyOutcome.slice(-options.window),
    flake,
    consecutiveFailures: 0,
  };
  if (newest === undefined) return health;

  if (everyOutcome[newest] === 'parked') {
    let since = newest;
    for (let at = seen.length - 1; at >= 0 && everyOutcome[seen[at]] === 'parked'; at -= 1) {
      since = seen[at];
    }
    const parking = runs[newest].tests[key].parking ?? { kind: 'skip' };
    return { ...health, state: 'parked', parking: { ...parking, since: toReference(runs[since]) } };
  }

  // The unbroken series of failures that reaches the newest result
  let streakStart: number | undefined;
  for (let at = seen.length - 1; at >= 0 && everyOutcome[seen[at]] === 'failed'; at -= 1) {
    streakStart = seen[at];
    health.consecutiveFailures += 1;
  }

  const hasFlakeEvidence =
    flake.passedOnRetry > 0 ||
    flake.sameCommitDisagreements > 0 ||
    flake.flips >= options.flipThreshold;
  const newestFailureIndex = [...seen].reverse().find((index) => everyOutcome[index] === 'failed');
  const isInWindow = (index: number) => index >= runs.length - window.length;

  if (streakStart === undefined) {
    if (hasFlakeEvidence) {
      health.state = 'flaky';
      if (newestFailureIndex !== undefined && isInWindow(newestFailureIndex)) {
        health.newestFailure = toReference(runs[newestFailureIndex]);
        health.error = runs[newestFailureIndex].tests[key].error;
      }
    }
    return health;
  }

  health.newestFailure = toReference(runs[newest]);
  health.error = runs[newest].tests[key].error;
  if (hasFlakeEvidence && health.consecutiveFailures < options.failingStreak) {
    health.state = 'flaky';
    return health;
  }

  health.state = 'failing';
  health.failingSince = toReference(runs[streakStart]);
  // The result just before the streak is a pass or a parked run: the streak stops at anything
  // that is not a failure. Either way the test was not failing then, so the range starts there.
  const beforeStreak = seen[seen.indexOf(streakStart) - 1];
  if (beforeStreak !== undefined) {
    health.lastPassed = toReference(runs[beforeStreak]);
  } else if (streakStart > 0) {
    health.runBeforeFirstSeen = toReference(runs[streakStart - 1]);
  }
  return health;
}

/** The state of every test that exists as of the newest of `all`, sorted by key. */
function analyzeTests(
  all: { run: RunRecord; disagreed: Set<string> }[],
  settings: Required<AnalyzeOptions>,
): TestHealth[] {
  const runs = all.map(({ run }) => run);
  const keys = new Set(runs.flatMap((run) => Object.keys(run.tests)));
  return [...keys]
    .filter((key) => stillExists(key, runs))
    .sort()
    .map((key) => analyzeTest(key, all, settings));
}

/**
 * The state of every test of a suite.
 *
 * @param history Runs of ONE suite on ONE branch, in any order, as far back as they are kept.
 *   Several attempts of one run count as one run.
 */
export function analyzeSuite(history: RunRecord[], options: AnalyzeOptions = {}): SuiteHealth {
  const settings = { ...DEFAULTS, ...options };
  const all = mergeAttempts(history);
  const runs = all.map(({ run }) => run);
  const window = runs.slice(-settings.window);
  const tests = analyzeTests(all, settings);
  // A second analysis, without the newest run, only to work out `newlyFlaky`. A test already
  // tracked as failing is not news when it passes on a retry, so it counts as known too.
  const trackedBefore = new Set(
    analyzeTests(all.slice(0, -1), settings)
      .filter((test) => test.state === 'flaky' || test.state === 'failing')
      .map((test) => test.key),
  );
  const newest = runs[runs.length - 1];
  return {
    suite: newest?.suite ?? '',
    repository: newest?.repository ?? '',
    runs: window.map((run) => ({
      ...toReference(run),
      complete: isComplete(run),
      shardsMissing: Math.max(0, run.shardCount - run.shardsReported.length),
    })),
    tests,
    newlyFlaky: tests
      .filter((test) => test.state === 'flaky' && !trackedBefore.has(test.key))
      .map((test) => test.key),
  };
}

/**
 * Failing tests that broke together: same last passing run, same first failing run. One change
 * usually breaks several tests at once, and one report per group is what its author needs.
 */
export interface Incident {
  /**
   * Names the group for as long as it fails: the run ids of its range. Both come from the whole
   * history, so the id does not change as the window moves on.
   */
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
