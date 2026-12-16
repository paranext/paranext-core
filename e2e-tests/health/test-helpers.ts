/** Builders for the health tooling's unit tests. */
import { type Outcome, type RunRecord, type TestResult } from './run-record';

/**
 * A run record whose `tests` are given as outcomes. Runs are a day apart in the order of `index`.
 *
 * @param index Position of the run in the history, from 1.
 */
export function run(
  index: number,
  sha: string,
  outcomes: Record<string, Outcome | TestResult>,
  overrides: Partial<RunRecord> = {},
): RunRecord {
  return {
    schema: 1,
    suite: 'e2e-nightly',
    repository: 'paranext/paranext-core',
    runId: index,
    runAttempt: 1,
    runUrl: `https://github.com/paranext/paranext-core/actions/runs/${index}`,
    event: 'schedule',
    branch: 'main',
    sha,
    startedAt: `2026-01-${String(index).padStart(2, '0')}T02:23:00Z`,
    shardCount: 1,
    shardsReported: [1],
    tests: Object.fromEntries(
      Object.entries(outcomes).map(([key, value]) => [
        key,
        typeof value === 'string' ? { outcome: value, durationMs: 0 } : value,
      ]),
    ),
    ...overrides,
  };
}

/**
 * A history of one test from a string of outcomes, one character per run: `P` passed, `F` failed,
 * `K` flaky (passed on retry), `S` parked, `.` absent. Every run tests a new commit unless `shas`
 * says otherwise.
 */
export function historyOf(key: string, pattern: string, shas?: string[]): RunRecord[] {
  const outcomeOf: Record<string, Outcome> = { P: 'passed', F: 'failed', K: 'flaky', S: 'parked' };
  return [...pattern].map((character, position) =>
    run(
      position + 1,
      shas?.[position] ?? `sha${position + 1}`,
      character === '.' ? {} : { [key]: outcomeOf[character] },
    ),
  );
}
