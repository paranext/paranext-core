import { describe, expect, it } from 'vitest';
import { type PlaywrightReport, type RunIdentity, toRunRecord } from './ingest';

const IDENTITY: RunIdentity = {
  suite: 'e2e-nightly',
  repository: 'paranext/paranext-core',
  runId: 7,
  runAttempt: 1,
  runUrl: 'https://github.com/paranext/paranext-core/actions/runs/7',
  event: 'schedule',
  branch: 'main',
  sha: 'abc',
  startedAt: '2026-01-01T02:23:00Z',
};

const FILE = 'isolated/find/find.spec.ts';

type ReportTest = NonNullable<
  NonNullable<NonNullable<PlaywrightReport['suites']>[number]['specs']>[number]['tests']
>[number];

/** A report of one spec file with one `describe` holding the given tests. */
function report(
  tests: Record<string, ReportTest>,
  shard?: { current: number; total: number },
): PlaywrightReport {
  return {
    config: { shard },
    suites: [
      {
        title: FILE,
        file: FILE,
        suites: [
          {
            title: 'Find',
            file: FILE,
            specs: Object.entries(tests).map(([title, test]) => ({
              title,
              file: FILE,
              tests: [test],
            })),
          },
        ],
      },
    ],
  };
}

const attempt = (status: string, duration: number = 10, message: string = '') => ({
  status,
  duration,
  ...(message ? { error: { message } } : {}),
});

describe('toRunRecord', () => {
  it('keys a test by its file, its describe titles and its own title', () => {
    const record = toRunRecord(
      [report({ finds: { status: 'expected', results: [attempt('passed')] } })],
      IDENTITY,
    );
    expect(Object.keys(record.tests)).toEqual([`${FILE} › Find › finds`]);
    expect(record.tests[`${FILE} › Find › finds`]).toEqual({ outcome: 'passed', durationMs: 10 });
  });

  it('maps each Playwright verdict to an outcome', () => {
    const record = toRunRecord(
      [
        report({
          passes: { status: 'expected', results: [attempt('passed')] },
          breaks: { status: 'unexpected', results: [attempt('failed'), attempt('failed')] },
          wobbles: { status: 'flaky', results: [attempt('failed'), attempt('passed')] },
          cutOff: { status: 'skipped', results: [] },
          neverStarted: { status: 'expected', results: [] },
        }),
      ],
      IDENTITY,
    );
    const outcomes = Object.fromEntries(
      Object.entries(record.tests).map(([key, result]) => [key.split(' › ')[2], result.outcome]),
    );
    expect(outcomes).toEqual({
      passes: 'passed',
      breaks: 'failed',
      wobbles: 'flaky',
      cutOff: 'notRun',
      neverStarted: 'notRun',
    });
  });

  it('reports a test parked with fixme or skip, with its reason and ticket', () => {
    const record = toRunRecord(
      [
        report({
          broken: {
            status: 'skipped',
            annotations: [{ type: 'fixme', description: 'PT-5052: two switches overlap' }],
            results: [attempt('skipped', 0)],
          },
          hidden: {
            status: 'skipped',
            // Playwright adds a second, bare annotation for the same call
            annotations: [
              { type: 'skip', description: 'Replace All is switched off' },
              { type: 'skip' },
            ],
            results: [attempt('skipped', 0)],
          },
        }),
      ],
      IDENTITY,
    );
    expect(record.tests[`${FILE} › Find › broken`]).toEqual({
      outcome: 'parked',
      durationMs: 0,
      parking: { kind: 'fixme', reason: 'PT-5052: two switches overlap', ticket: 'PT-5052' },
    });
    expect(record.tests[`${FILE} › Find › hidden`].parking).toEqual({
      kind: 'skip',
      reason: 'Replace All is switched off',
    });
  });

  it('reports a test.fail test that fails as marked as parked, and one that passes as failed', () => {
    const annotations = [{ type: 'fail', description: 'PT-5009: menu never renders' }];
    const record = toRunRecord(
      [
        report({
          failsAsMarked: { status: 'expected', annotations, results: [attempt('failed')] },
          passesAgain: { status: 'unexpected', annotations, results: [attempt('passed')] },
        }),
      ],
      IDENTITY,
    );
    expect(record.tests[`${FILE} › Find › failsAsMarked`]).toMatchObject({
      outcome: 'parked',
      parking: { kind: 'fail', ticket: 'PT-5009' },
    });
    expect(record.tests[`${FILE} › Find › passesAgain`].outcome).toBe('failed');
  });

  it('reads a parking call made inside the test body, which Playwright reports on the attempt', () => {
    const inBody = [{ type: 'fail', description: 'PT-5009: menu never renders' }];
    const record = toRunRecord(
      [
        report({
          failsAsMarked: {
            status: 'expected',
            results: [{ ...attempt('failed'), annotations: inBody }],
          },
          skippedInBody: {
            status: 'skipped',
            results: [
              {
                ...attempt('skipped', 0),
                annotations: [{ type: 'skip', description: 'No registration' }],
              },
            ],
          },
        }),
      ],
      IDENTITY,
    );
    expect(record.tests[`${FILE} › Find › failsAsMarked`]).toMatchObject({
      outcome: 'parked',
      parking: { kind: 'fail', ticket: 'PT-5009' },
    });
    expect(record.tests[`${FILE} › Find › skippedInBody`]).toMatchObject({
      outcome: 'parked',
      parking: { kind: 'skip', reason: 'No registration' },
    });
  });

  it('does not treat a slow annotation as parking', () => {
    const record = toRunRecord(
      [
        report({
          slow: {
            status: 'expected',
            annotations: [{ type: 'slow' }],
            results: [attempt('passed')],
          },
        }),
      ],
      IDENTITY,
    );
    expect(record.tests[`${FILE} › Find › slow`]).toEqual({ outcome: 'passed', durationMs: 10 });
  });

  it('keeps the first line of the last error, without colour codes, and sums the attempts', () => {
    const escape = String.fromCharCode(27);
    const record = toRunRecord(
      [
        report({
          breaks: {
            status: 'unexpected',
            results: [
              attempt('failed', 100, 'first attempt'),
              attempt(
                'failed',
                250,
                `\n${escape}[31mError: locator not found${escape}[39m\n  at find.spec.ts:12`,
              ),
            ],
          },
        }),
      ],
      IDENTITY,
    );
    expect(record.tests[`${FILE} › Find › breaks`]).toEqual({
      outcome: 'failed',
      durationMs: 350,
      error: 'Error: locator not found',
    });
  });

  it('merges the parts of a sharded run and says which parts reported', () => {
    const record = toRunRecord(
      [
        report(
          { one: { status: 'expected', results: [attempt('passed')] } },
          { current: 1, total: 3 },
        ),
        report(
          { three: { status: 'unexpected', results: [attempt('failed')] } },
          { current: 3, total: 3 },
        ),
      ],
      IDENTITY,
    );
    expect(record.shardCount).toBe(3);
    expect(record.shardsReported).toEqual([1, 3]);
    expect(Object.keys(record.tests)).toHaveLength(2);
  });

  it('records a run none of whose parts reported, with the part count it was told', () => {
    const record = toRunRecord([], IDENTITY, 8);
    expect(record).toMatchObject({
      shardCount: 8,
      shardsReported: [],
      tests: {},
      runId: 7,
      sha: 'abc',
    });
  });

  it('keeps the worse result when two projects ran the same test', () => {
    const base = report({ finds: { status: 'expected', results: [attempt('passed')] } });
    const specs = base.suites?.[0].suites?.[0].specs;
    specs?.[0].tests.push({ status: 'unexpected', results: [attempt('failed')] });
    expect(toRunRecord([base], IDENTITY).tests[`${FILE} › Find › finds`].outcome).toBe('failed');
  });
});
