import { describe, expect, it } from 'vitest';
import { analyzeSuite, groupIncidents } from './analyze';
import { historyOf, run } from './test-helpers';

const KEY = 'isolated/find/find.spec.ts › Find › finds';
const stateOf = (pattern: string, shas?: string[]) =>
  analyzeSuite(historyOf(KEY, pattern, shas)).tests[0];

describe('analyzeSuite', () => {
  it('reports a test that always passed as passing, with no flake evidence', () => {
    const test = stateOf('PPPPP');
    expect(test.state).toBe('passing');
    expect(test.flake).toEqual({ passedOnRetry: 0, sameCommitDisagreements: 0, flips: 0, runs: 5 });
  });

  it('names the last passing run and the first failing run of a break', () => {
    const test = stateOf('PPFFF');
    expect(test.state).toBe('failing');
    expect(test.lastPassed?.runId).toBe(2);
    expect(test.failingSince?.runId).toBe(3);
    expect(test.consecutiveFailures).toBe(3);
  });

  it('reports a break after a single failing run', () => {
    // The run already retried the test, so one failed run is two failed attempts
    const test = stateOf('PPPF');
    expect(test.state).toBe('failing');
    expect(test.failingSince?.runId).toBe(4);
  });

  it('reports a break that was fixed as passing', () => {
    expect(stateOf('PFFPP').state).toBe('passing');
  });

  it('treats a pass on retry as flaky, not as passing', () => {
    const test = stateOf('PPKPP');
    expect(test.state).toBe('flaky');
    expect(test.flake.passedOnRetry).toBe(1);
  });

  it('treats a different result for the same commit as flaky', () => {
    const test = stateOf('PFP', ['a', 'a', 'b']);
    expect(test.state).toBe('flaky');
    expect(test.flake.sameCommitDisagreements).toBe(1);
  });

  it('does not call one break and one fix on different commits flaky', () => {
    const test = stateOf('PFP');
    expect(test.flake.flips).toBe(2);
    expect(test.state).toBe('passing');
  });

  it('treats repeated flips as flaky even on different commits', () => {
    expect(stateOf('PFPFP').state).toBe('flaky');
  });

  it('reports a flaky test as failing once it has failed three runs in a row', () => {
    const test = stateOf('PKPFFF');
    expect(test.state).toBe('failing');
    expect(test.failingSince?.runId).toBe(4);
  });

  it('keeps a flaky test flaky while its failing streak is short', () => {
    expect(stateOf('PKPFF').state).toBe('flaky');
  });

  it('has no last passing run for a test that failed in every run on record', () => {
    const test = stateOf('FFF');
    expect(test.state).toBe('failing');
    expect(test.failingSince?.runId).toBe(1);
    expect(test.lastPassed).toBeUndefined();
    expect(test.runBeforeFirstSeen).toBeUndefined();
  });

  it('names the run before a test first appeared when the test was added failing', () => {
    const test = stateOf('..FF');
    expect(test.lastPassed).toBeUndefined();
    expect(test.runBeforeFirstSeen?.runId).toBe(2);
  });

  it('reports a parked test as parked, since the first run of its parked streak', () => {
    const history = historyOf(KEY, 'PPSS');
    history[3].tests[KEY].parking = { kind: 'fixme', reason: 'PT-1: broken', ticket: 'PT-1' };
    const test = analyzeSuite(history).tests[0];
    expect(test.state).toBe('parked');
    expect(test.parking).toMatchObject({ kind: 'fixme', ticket: 'PT-1', since: { runId: 3 } });
  });

  it('skips a run the test did not run in, on either side of a break', () => {
    const history = historyOf(KEY, 'P.F');
    const test = analyzeSuite(history).tests[0];
    expect(test.lastPassed?.runId).toBe(1);
    expect(test.failingSince?.runId).toBe(3);
    expect(test.outcomes).toEqual(['passed', undefined, 'failed']);
  });

  it('keeps a test whose part did not report in the newest run', () => {
    const history = [
      run(1, 'a', { [KEY]: 'failed' }),
      run(2, 'b', {}, { shardCount: 2, shardsReported: [1] }),
    ];
    const health = analyzeSuite(history);
    expect(health.tests.map((test) => test.key)).toEqual([KEY]);
    expect(health.tests[0].state).toBe('failing');
    expect(health.runs[1]).toMatchObject({ complete: false, shardsMissing: 1 });
  });

  it('drops a test that a complete newest run no longer contains', () => {
    const history = [run(1, 'a', { [KEY]: 'failed' }), run(2, 'b', { other: 'passed' })];
    expect(analyzeSuite(history).tests.map((test) => test.key)).toEqual(['other']);
  });

  it('looks only at the newest runs of the window', () => {
    const test = analyzeSuite(historyOf(KEY, 'KPPP'), { window: 3 }).tests[0];
    expect(test.state).toBe('passing');
    expect(test.outcomes).toHaveLength(3);
  });

  it('traces a failure back past the window, to the run it broke in', () => {
    const test = analyzeSuite(historyOf(KEY, `PP${'F'.repeat(20)}`)).tests[0];
    expect(test.state).toBe('failing');
    expect(test.lastPassed?.runId).toBe(2);
    expect(test.failingSince?.runId).toBe(3);
    expect(test.consecutiveFailures).toBe(20);
    expect(test.outcomes).toHaveLength(14);
  });

  it('counts two attempts of one run as one run, and a disagreement between them as flakiness', () => {
    const history = [
      run(1, 'a', { [KEY]: 'passed', steady: 'failed' }),
      run(2, 'b', { [KEY]: 'failed', steady: 'failed' }),
      // A re-run of the failed part only: the steady test's part did not run again
      run(2, 'b', { [KEY]: 'passed' }, { runAttempt: 2 }),
    ];
    const health = analyzeSuite(history);
    expect(health.runs).toHaveLength(2);
    const [flaky, steady] = health.tests;
    expect(flaky).toMatchObject({ key: KEY, state: 'flaky', outcomes: ['passed', 'passed'] });
    expect(flaky.flake.sameCommitDisagreements).toBe(1);
    expect(steady).toMatchObject({ key: 'steady', state: 'failing', consecutiveFailures: 2 });
  });

  it('keeps a run in its place when it is run again days later', () => {
    const history = [
      run(1, 'a', { [KEY]: 'failed' }),
      run(2, 'b', { [KEY]: 'passed' }),
      // Run 1 again, after run 2: it still tested the older commit
      run(1, 'a', { [KEY]: 'failed' }, { runAttempt: 2, startedAt: '2026-01-09T10:00:00Z' }),
    ];
    const health = analyzeSuite(history);
    expect(health.runs.map((entry) => entry.runId)).toEqual([1, 2]);
    // Also when the earlier attempt is the one recorded with the later time
    const swapped = [
      run(1, 'a', { [KEY]: 'failed' }, { startedAt: '2026-01-09T10:00:00Z' }),
      run(1, 'a', { [KEY]: 'failed' }, { runAttempt: 2 }),
      run(2, 'b', { [KEY]: 'passed' }),
    ];
    expect(analyzeSuite(swapped).runs.map((entry) => entry.runId)).toEqual([1, 2]);
    expect(health.tests[0]).toMatchObject({ state: 'passing', outcomes: ['failed', 'passed'] });
  });

  it("keeps an earlier attempt's result when a later attempt never reached the test", () => {
    const history = [
      run(1, 'a', { [KEY]: 'failed' }),
      run(1, 'a', { [KEY]: 'notRun' }, { runAttempt: 2 }),
    ];
    expect(analyzeSuite(history).tests[0]).toMatchObject({
      state: 'failing',
      outcomes: ['failed'],
    });
  });

  it('starts the range of a test that fails after being parked at the last parked run', () => {
    const neverPassed = stateOf('SSSFF');
    expect(neverPassed.state).toBe('failing');
    expect(neverPassed.lastPassed?.runId).toBe(3);
    expect(neverPassed.runBeforeFirstSeen).toBeUndefined();
    // With a pass before the parking, the range still starts where the parking ended
    expect(stateOf('PSSFF').lastPassed?.runId).toBe(3);
  });

  it('names the newest failing run of a failing and of a flaky test', () => {
    expect(stateOf('PPFF').newestFailure?.runId).toBe(4);
    expect(stateOf('PFPFP').newestFailure?.runId).toBe(4);
    expect(stateOf('PPPP').newestFailure).toBeUndefined();
  });

  it('orders runs by start time, whatever order they are given in', () => {
    const history = historyOf(KEY, 'PPF').reverse();
    expect(analyzeSuite(history).tests[0].failingSince?.runId).toBe(3);
  });
});

describe('groupIncidents', () => {
  it('groups tests that broke in the same run and separates those that broke in another', () => {
    const history = [
      run(1, 'a', { one: 'passed', two: 'passed', three: 'passed' }),
      run(2, 'b', { one: 'failed', two: 'failed', three: 'passed' }),
      run(3, 'c', { one: 'failed', two: 'failed', three: 'failed' }),
    ];
    const incidents = groupIncidents(analyzeSuite(history));
    expect(incidents.map((incident) => incident.tests.map((test) => test.key))).toEqual([
      ['three'],
      ['one', 'two'],
    ]);
    expect(incidents[1]).toMatchObject({
      id: '1-2',
      lastPassed: { sha: 'a' },
      failingSince: { sha: 'b' },
      addedFailing: false,
    });
  });

  it('marks a group of tests that never passed and first appeared mid-history as added failing', () => {
    const history = [
      run(1, 'a', { old: 'passed' }),
      run(2, 'b', { old: 'passed', added: 'failed' }),
    ];
    const [incident] = groupIncidents(analyzeSuite(history));
    expect(incident).toMatchObject({ id: '1-2', addedFailing: true, lastPassed: { sha: 'a' } });
  });

  it('gives tests that failed in every run on record a group without a range', () => {
    const [incident] = groupIncidents(analyzeSuite(historyOf(KEY, 'FF')));
    expect(incident.id).toBe('start-1');
    expect(incident.lastPassed).toBeUndefined();
    expect(incident.addedFailing).toBe(false);
  });

  it('keeps the id of a group while its range slides out of the window', () => {
    const idAfter = (failures: number) =>
      groupIncidents(analyzeSuite(historyOf(KEY, `PP${'F'.repeat(failures)}`)))[0].id;
    expect(idAfter(1)).toBe('2-3');
    expect(idAfter(13)).toBe('2-3');
    expect(idAfter(30)).toBe('2-3');
  });

  it('does not open a group for flaky, parked or passing tests', () => {
    const history = [
      run(1, 'a', { flaky: 'passed', fine: 'passed' }),
      run(2, 'b', { flaky: 'flaky', fine: 'passed' }),
    ];
    expect(groupIncidents(analyzeSuite(history))).toEqual([]);
  });
});

describe('analyzeSuite, newly flaky tests', () => {
  const newlyFlaky = (pattern: string) => analyzeSuite(historyOf(KEY, pattern)).newlyFlaky;

  it('names a test that became flaky with the newest run', () => {
    expect(newlyFlaky('PPK')).toEqual([KEY]);
  });

  it('does not name a test that was already flaky the run before', () => {
    expect(newlyFlaky('PKP')).toEqual([]);
  });

  it('does not name a test that is not flaky', () => {
    expect(newlyFlaky('PPF')).toEqual([]);
  });

  it('does not name a failing test that passes on a retry, since it is already tracked', () => {
    expect(newlyFlaky('PPFFFK')).toEqual([]);
  });

  it('names every flaky test when there is no run before the newest', () => {
    expect(newlyFlaky('K')).toEqual([KEY]);
  });

  it('leaves out every attempt of the newest run when judging the run before', () => {
    const history = [
      run(1, 'a', { [KEY]: 'passed' }),
      run(2, 'b', { [KEY]: 'failed' }),
      run(2, 'b', { [KEY]: 'passed' }, { runAttempt: 2 }),
    ];
    expect(analyzeSuite(history).newlyFlaky).toEqual([KEY]);
  });
});
