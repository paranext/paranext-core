import { describe, expect, it } from 'vitest';
import { type SubsetSources } from '../e2e-recommendations';
import { analyzeSuite } from './analyze';
import { renderBoardMarkdown } from './board';
import { renderDigest } from './digest';
import { type ExistingIssue, FLAKY_LABEL, INCIDENT_LABEL, planIssues } from './issues';
import { type HealthReport, buildReport } from './report';
import { type RunRecord } from './run-record';
import { type Change } from './suspects';
import { run } from './test-helpers';

const SOURCES: SubsetSources = {
  find: { main: ['extensions/src/platform-scripture/src/find/'], incidental: [] },
  docking: { main: ['src/renderer/components/docking/'], incidental: [] },
};
const FIND = 'isolated/find/find.spec.ts › Find › finds';
const REPLACE = 'isolated/find/replace.spec.ts › Replace › replaces';
const DOCK = 'isolated/docking/dock.spec.ts › Docking › docks';
const NOW = '2026-01-05T08:00:00Z';
const REWRITTEN_NOTE = 'This text is rewritten after every run: add notes as comments, not here.';

const FIND_CHANGE: Change = {
  sha: 'b'.repeat(40),
  title: 'Rework Find (#12)',
  files: ['extensions/src/platform-scripture/src/find/find.web-view.tsx'],
  pullRequest: 12,
  authorLogin: 'find-author',
};
const DOCS_CHANGE: Change = {
  sha: 'c'.repeat(40),
  title: 'Update the docs | and tables (#13)',
  files: ['README.md'],
  pullRequest: 13,
  authorLogin: 'docs-author',
};

const report = (history: RunRecord[], changes: Change[] = []): Promise<HealthReport> =>
  buildReport(analyzeSuite(history), SOURCES, async () => changes, NOW);

/** Find and Replace pass, then both fail from run 2 on; Docking passes throughout. */
const BROKEN = [
  run(1, 'a'.repeat(40), { [FIND]: 'passed', [REPLACE]: 'passed', [DOCK]: 'passed' }),
  run(2, 'b'.repeat(40), {
    [FIND]: { outcome: 'failed', durationMs: 1, error: 'Error: no `results` list' },
    [REPLACE]: 'failed',
    [DOCK]: 'passed',
  }),
];
const FIXED = [
  ...BROKEN,
  run(3, 'd'.repeat(40), { [FIND]: 'passed', [REPLACE]: 'passed', [DOCK]: 'passed' }),
];

const asExisting = (actions: ReturnType<typeof planIssues>): ExistingIssue[] =>
  actions.flatMap((action, index) =>
    action.kind === 'create'
      ? [{ number: 100 + index, body: action.body, state: 'open' as const }]
      : [],
  );

describe('planIssues', () => {
  it('opens one issue for tests that broke together, naming the ranked suspects', async () => {
    const actions = planIssues(await report(BROKEN, [DOCS_CHANGE, FIND_CHANGE]), []);
    expect(actions).toHaveLength(1);
    const [action] = actions;
    if (action.kind !== 'create') throw new Error('expected a create');
    expect(action.labels).toEqual([INCIDENT_LABEL]);
    expect(action.title).toBe(
      'E2E: 2 tests failing since 2026-01-02 (find.spec.ts, replace.spec.ts)',
    );
    expect(action.body).toContain('<!-- e2e-health incident e2e-nightly 1-2 -->');
    expect(action.body.endsWith(REWRITTEN_NOTE)).toBe(true);
    expect(action.body).toContain('`isolated/find/find.spec.ts`: `Find › finds`');
    // Backticks in an error would end the code span
    expect(action.body).toContain("`Error: no 'results' list`");
    expect(action.body).toContain(
      'npm run test:e2e:isolated e2e-tests/tests/isolated/find/find.spec.ts',
    );
    // The change to the tested code is listed first and is the only one asked to look
    expect(action.body.indexOf('| #12 |')).toBeGreaterThan(-1);
    expect(action.body.indexOf('| #12 |')).toBeLessThan(action.body.indexOf('| #13 |'));
    expect(action.body).toContain('@find-author: could you take a look?');
    expect(action.body).not.toContain('@docs-author');
    // A pipe in a title would end its table cell
    expect(action.body).toContain('`Update the docs ¦ and tables (#13)`');
    expect(action.body).not.toContain('docs |');
  });

  it('mentions nobody when no change stands out', async () => {
    const other = { ...FIND_CHANGE, files: ['package.json'] };
    const [action] = planIssues(await report(BROKEN, [DOCS_CHANGE, other]), []);
    if (action.kind !== 'create') throw new Error('expected a create');
    expect(action.body).toContain('None stands out');
    expect(action.body).not.toMatch(/@[a-z]/);
  });

  it('mentions the author of the only change in the range', async () => {
    const [action] = planIssues(await report(BROKEN, [DOCS_CHANGE]), []);
    if (action.kind !== 'create') throw new Error('expected a create');
    expect(action.body).toContain('One change was merged');
    expect(action.body).toContain('@docs-author: could you take a look?');
  });

  it('calls a break on an unchanged commit flaky instead of naming suspects', async () => {
    const sameCommit = [
      run(1, 'a'.repeat(40), { [FIND]: 'passed' }),
      // Three failures in a row, so the evidence of flakiness does not keep it out of "failing"
      run(2, 'a'.repeat(40), { [FIND]: 'failed' }),
      run(3, 'a'.repeat(40), { [FIND]: 'failed' }),
      run(4, 'a'.repeat(40), { [FIND]: 'failed' }),
    ];
    const [action] = planIssues(await report(sameCommit), []);
    if (action.kind !== 'create') throw new Error('expected a create');
    expect(action.body).toContain('tested the same commit');
    expect(action.body).not.toContain('| Change |');
  });

  it('says there is no range for tests that failed in every run on record', async () => {
    const [action] = planIssues(await report([run(1, 'a'.repeat(40), { [FIND]: 'failed' })]), []);
    if (action.kind !== 'create') throw new Error('expected a create');
    expect(action.body).toContain('failed in every run on record');
  });

  it('does nothing when the issue already says what the report says', async () => {
    const built = await report(BROKEN, [FIND_CHANGE]);
    expect(planIssues(built, asExisting(planIssues(built, [])))).toEqual([]);
  });

  it('updates the issue, found by its marker and not its title, when the report changes', async () => {
    const existing = asExisting(planIssues(await report(BROKEN, [FIND_CHANGE]), []));
    const next = [
      ...BROKEN,
      run(3, 'd'.repeat(40), { [FIND]: 'failed', [REPLACE]: 'passed', [DOCK]: 'passed' }),
    ];
    const actions = planIssues(await report(next, [FIND_CHANGE]), existing);
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ kind: 'update', number: existing[0].number });
    if (actions[0].kind !== 'update') throw new Error('expected an update');
    expect(actions[0].body).toContain('find.spec.ts`: `Find');
    expect(actions[0].body).not.toContain('replace.spec.ts`: `Replace');
  });

  it('closes the issue once its tests pass again', async () => {
    const existing = asExisting(planIssues(await report(BROKEN, [FIND_CHANGE]), []));
    const actions = planIssues(await report(FIXED), existing);
    expect(actions).toEqual([
      {
        kind: 'close',
        number: existing[0].number,
        comment: expect.stringContaining('No test listed here is failing'),
      },
    ]);
  });

  it("leaves another suite's issue and an unmarked issue alone", async () => {
    const existing: ExistingIssue[] = [
      { number: 1, state: 'open', body: '<!-- e2e-health incident e2e-core 1-2 -->' },
      { number: 2, state: 'open', body: 'The nightly is red' },
    ];
    expect(planIssues(await report(FIXED), existing)).toEqual([]);
  });

  it('opens one issue per flaky test, with the evidence, and closes it when the evidence is gone', async () => {
    const flaky = [
      run(1, 'a'.repeat(40), { [FIND]: 'passed', [DOCK]: 'passed' }),
      run(2, 'b'.repeat(40), { [FIND]: 'flaky', [DOCK]: 'passed' }),
    ];
    const actions = planIssues(await report(flaky), []);
    expect(actions).toHaveLength(1);
    const [action] = actions;
    if (action.kind !== 'create') throw new Error('expected a create');
    expect(action.labels).toEqual([FLAKY_LABEL]);
    expect(action.title).toBe('E2E flaky: find.spec.ts: finds');
    expect(action.body).toContain('failed and then passed on its retry in 1 of 2 runs');
    // The command comes from the one place that knows how to run a spec, shown as code
    expect(action.body).toContain(
      '`npm run test:e2e:isolated e2e-tests/tests/isolated/find/find.spec.ts -- --repeat-each=20`',
    );
    expect(action.body.endsWith(REWRITTEN_NOTE)).toBe(true);

    const calm = [run(3, 'c'.repeat(40), { [FIND]: 'passed', [DOCK]: 'passed' })];
    expect(planIssues(await report(calm), asExisting(actions))).toEqual([
      { kind: 'close', number: 100, comment: expect.stringContaining('No sign of flakiness') },
    ]);
  });
});

describe('planIssues over time', () => {
  const closed = (actions: ReturnType<typeof planIssues>, stateReason: string): ExistingIssue[] =>
    asExisting(actions).map((issue) => ({ ...issue, state: 'closed', stateReason }));

  it('keeps one issue for a failure that outlasts the window', async () => {
    const day = (index: number, outcome: 'passed' | 'failed') =>
      run(index, String(index).repeat(40).slice(0, 40), { [FIND]: outcome, [DOCK]: 'passed' });
    const history = [day(1, 'passed'), day(2, 'failed')];
    const first = planIssues(await report(history, [FIND_CHANGE]), []);
    expect(first).toHaveLength(1);
    const [issue] = asExisting(first);
    const nights = Array.from({ length: 23 }, (_, offset) => offset + 3);
    await nights.reduce(async (earlier, index) => {
      await earlier;
      history.push(day(index, 'failed'));
      const actions = planIssues(await report(history, [FIND_CHANGE]), [issue]);
      // Never a second issue, never a close: at most the one issue's text moves on
      expect(actions.filter((action) => action.kind !== 'update')).toEqual([]);
      const update = actions.find((action) => action.kind === 'update');
      if (update?.kind === 'update') issue.body = update.body;
    }, Promise.resolve());
    // Past the window the range and the suspect are still named
    expect(issue.body).toContain('| #12 |');
  });

  it('does not open an incident issue again after a person closed it', async () => {
    const built = await report(BROKEN, [FIND_CHANGE]);
    const first = planIssues(built, []);
    expect(planIssues(built, closed(first, 'completed'))).toEqual([]);
    expect(planIssues(built, closed(first, 'not_planned'))).toEqual([]);
  });

  it('opens a flaky issue again after it closed by itself, but not after "not planned"', async () => {
    const flaky = [
      run(1, 'a'.repeat(40), { [FIND]: 'passed' }),
      run(2, 'b'.repeat(40), { [FIND]: 'flaky' }),
    ];
    const built = await report(flaky);
    const first = planIssues(built, []);
    expect(planIssues(built, closed(first, 'completed'))).toMatchObject([{ kind: 'create' }]);
    expect(planIssues(built, closed(first, 'not_planned'))).toEqual([]);
  });

  it('says why when a flaky issue closes because the test now fails outright', async () => {
    const flaky = [
      run(1, 'a'.repeat(40), { [FIND]: 'passed' }),
      run(2, 'b'.repeat(40), { [FIND]: 'flaky' }),
    ];
    const existing = asExisting(planIssues(await report(flaky), []));
    const failing = [3, 4, 5].map((index) =>
      run(index, String(index).repeat(40), { [FIND]: 'failed' }),
    );
    const actions = planIssues(await report([...flaky, ...failing]), existing);
    expect(actions).toEqual([
      expect.objectContaining({ kind: 'create', labels: [INCIDENT_LABEL] }),
      {
        kind: 'close',
        number: existing[0].number,
        comment: expect.stringContaining('now fails in every run'),
      },
    ]);
  });

  it('keeps mentions and references in titles and errors from becoming live', async () => {
    const noisy = '@playwright/test fixes #123';
    const key = `isolated/find/find.spec.ts › handles ${noisy}`;
    const history = [
      run(1, 'a'.repeat(40), { [key]: 'passed' }),
      run(2, 'b'.repeat(40), { [key]: { outcome: 'failed', durationMs: 1, error: noisy } }),
    ];
    const change = { ...FIND_CHANGE, title: `Bump ${noisy}`, authorName: '@someone' };
    const [action] = planIssues(await report(history, [change, DOCS_CHANGE]), []);
    if (action.kind !== 'create') throw new Error('expected a create');
    // Outside code spans, the only "@" is the deliberate mention and the only "#" the change links
    const outsideCode = action.body.replace(/```[^]*?```/g, '').replace(/`[^`\n]*`/g, '');
    expect(outsideCode.match(/@[\w-]+/g)).toEqual(['@find-author']);
    expect(outsideCode.match(/#\d+/g)).toEqual(['#12', '#13']);
    // The control: the noisy text did reach the body
    expect(action.body).toContain(`\`Bump ${noisy}\``);
  });

  it('finds the issue of a flaky test again whatever its title holds', async () => {
    const key = 'isolated/find/find.spec.ts › closes --> and reopens <!-- comments';
    const flaky = [
      run(1, 'a'.repeat(40), { [key]: 'passed' }),
      run(2, 'b'.repeat(40), { [key]: 'flaky' }),
    ];
    const built = await report(flaky);
    const first = planIssues(built, []);
    expect(first).toMatchObject([{ kind: 'create', labels: [FLAKY_LABEL] }]);
    expect(planIssues(built, asExisting(first))).toEqual([]);
    // And it is still recognised as that test's issue when the flakiness is gone
    const calm = [run(3, 'c'.repeat(40), { [key]: 'passed' })];
    expect(planIssues(await report(calm), asExisting(first))).toEqual([
      { kind: 'close', number: 100, comment: expect.stringContaining('No sign of flakiness') },
    ]);
  });

  it('still plans the other issues when one marker was damaged by hand', async () => {
    const existing: ExistingIssue[] = [
      { number: 5, state: 'open', body: '<!-- e2e-health flaky e2e-nightly %zz -->' },
    ];
    const actions = planIssues(await report(BROKEN, [FIND_CHANGE]), existing);
    expect(actions).toEqual([
      expect.objectContaining({ kind: 'create', labels: [INCIDENT_LABEL] }),
      { kind: 'close', number: 5, comment: expect.stringContaining('no longer part of') },
    ]);
  });

  it('names no suspect, and says why, when a range cannot be read', async () => {
    const built = await buildReport(
      analyzeSuite(BROKEN),
      SOURCES,
      async () => {
        throw new Error('fatal: Invalid revision range\nmore detail');
      },
      NOW,
    );
    expect(built.incidents[0]).toMatchObject({
      suspects: [],
      rangeError: 'fatal: Invalid revision range',
    });
    const [action] = planIssues(built, []);
    if (action.kind !== 'create') throw new Error('expected a create');
    expect(action.body).toContain('could not be read');
    expect(action.body).not.toContain('tested the same commit');
  });

  it('points to the newest run a test failed in, not to the newest run', async () => {
    const history = [...BROKEN, run(3, 'c'.repeat(40), { [DOCK]: 'passed' }, { shardCount: 2 })];
    const [action] = planIssues(await report(history, [FIND_CHANGE]), []);
    if (action.kind !== 'create') throw new Error('expected a create');
    expect(action.body).toContain('artifacts of [the run of 2026-01-02]');
  });
});

describe('asking the owner of an area', () => {
  const OWNED: SubsetSources = {
    find: { ...SOURCES.find, owner: 'find-owner' },
    docking: { ...SOURCES.docking, owner: 'dock-owner' },
  };
  const owned = (history: RunRecord[], changes: Change[] = []) =>
    buildReport(analyzeSuite(history), OWNED, async () => changes, NOW);
  const bodyOf = (actions: ReturnType<typeof planIssues>) => {
    const [action] = actions;
    if (action.kind !== 'create') throw new Error('expected a create');
    return action.body;
  };

  it('asks the owner when no change stands out, and nobody else', async () => {
    const other = { ...FIND_CHANGE, files: ['package.json'] };
    const body = bodyOf(planIssues(await owned(BROKEN, [DOCS_CHANGE, other]), []));
    expect(body).toContain('@find-owner: no change stands out');
    expect(body).not.toContain('@find-author');
    expect(body).not.toContain('@dock-owner');
  });

  it('asks the owner when the tests failed in every run on record', async () => {
    const body = bodyOf(
      planIssues(await owned([run(1, 'a'.repeat(40), { [FIND]: 'failed' })]), []),
    );
    expect(body).toContain('@find-owner: no change stands out');
  });

  it('leaves the owner out when an author is asked', async () => {
    const body = bodyOf(planIssues(await owned(BROKEN, [DOCS_CHANGE, FIND_CHANGE]), []));
    expect(body).toContain('@find-author: could you take a look?');
    expect(body).not.toContain('@find-owner');
  });

  it('asks every owner once when the failing tests span areas', async () => {
    const history = [
      run(1, 'a'.repeat(40), { [FIND]: 'passed', [REPLACE]: 'passed', [DOCK]: 'passed' }),
      run(2, 'b'.repeat(40), { [FIND]: 'failed', [REPLACE]: 'failed', [DOCK]: 'failed' }),
    ];
    const other = { ...FIND_CHANGE, files: ['package.json'] };
    const body = bodyOf(planIssues(await owned(history, [DOCS_CHANGE, other]), []));
    expect(body).toContain('@dock-owner @find-owner: no change stands out');
    // Two failing Find tests, one owner mention
    expect(body.split('@find-owner')).toHaveLength(2);
  });

  it('asks the owner when the range could not be read, and when nothing was merged in it', async () => {
    const unreadable = await buildReport(
      analyzeSuite(BROKEN),
      OWNED,
      async () => {
        throw new Error('fatal: Invalid revision range');
      },
      NOW,
    );
    expect(bodyOf(planIssues(unreadable, []))).toContain('@find-owner: no change stands out');
    expect(bodyOf(planIssues(await owned(BROKEN, []), []))).toContain(
      '@find-owner: no change stands out',
    );
  });

  it('shows the owner on the board', async () => {
    const other = { ...FIND_CHANGE, files: ['package.json'] };
    const built = await owned(BROKEN, [DOCS_CHANGE, other]);
    const data = { generatedAt: NOW, suites: [built] };
    // The board names the area's owner whoever the issue asks: it says who owns the area, and its
    // label says when that person is asked
    const withAuthor = {
      generatedAt: NOW,
      suites: [await owned(BROKEN, [DOCS_CHANGE, FIND_CHANGE])],
    };
    expect(renderBoardMarkdown(data)).toContain(
      'Area owner: `find-owner` (asked when no author is)',
    );
    expect(renderBoardMarkdown(withAuthor)).toContain(
      'Area owner: `find-owner` (asked when no author is)',
    );
    // And nothing where no owner is recorded
    const plain = { generatedAt: NOW, suites: [await report(BROKEN, [DOCS_CHANGE, other])] };
    expect(renderBoardMarkdown(plain)).not.toContain('Area owner');
  });

  it('asks the owner of a flaky test, and nobody where no owner is recorded', async () => {
    const flaky = [
      run(1, 'a'.repeat(40), { [FIND]: 'passed' }),
      run(2, 'b'.repeat(40), { [FIND]: 'flaky' }),
    ];
    expect(bodyOf(planIssues(await owned(flaky), []))).toContain(
      '@find-owner: this comes to you as owner of the area',
    );
    expect(bodyOf(planIssues(await report(flaky), []))).not.toMatch(/@[a-z]/);
  });
});

describe('the digest and the board', () => {
  const parked = {
    outcome: 'parked' as const,
    durationMs: 0,
    parking: { kind: 'fixme' as const, reason: 'PT-9: <broken> & waiting', ticket: 'PT-9' },
  };
  /** Marked broken without naming a ticket: the one parked test that breaks the rule. */
  const bare = {
    outcome: 'parked' as const,
    durationMs: 0,
    parking: { kind: 'fixme' as const, reason: 'broken somehow' },
  };
  /** Skipped because it cannot run on the runner: needs a reason, not a ticket. */
  const cannotRunHere = {
    outcome: 'parked' as const,
    durationMs: 0,
    parking: { kind: 'skip' as const, reason: 'No registration on this machine' },
  };
  const history = [
    run(1, 'a'.repeat(40), {
      [FIND]: 'passed',
      [DOCK]: 'passed',
      parkedTest: parked,
      bare,
      cannotRunHere,
    }),
    run(2, 'b'.repeat(40), {
      [FIND]: 'failed',
      [DOCK]: 'flaky',
      parkedTest: parked,
      bare,
      cannotRunHere,
    }),
  ];

  it('leads the digest with what broke in the newest run and where to look', async () => {
    const digest = renderDigest(await report(history, [FIND_CHANGE]), 'https://board.example');
    expect(digest).toContain(
      '**e2e-nightly** 2026-01-02: 0 of 5 passing, 1 failing, 1 flaky, 3 parked',
    );
    expect(digest).toContain(
      '**New since the last run**\n- 1 test(s) in find.spec.ts; look first at #12',
    );
    expect(digest).toContain('**Flaky**: 1 test(s) in dock.spec.ts');
    expect(digest).toContain('1 without a ticket');
    expect(digest.split('\n').pop()).toBe('https://board.example');
    expect(digest).not.toContain('Still failing');
  });

  it('renders every state on the board', async () => {
    const built = await report(history, [FIND_CHANGE]);
    const markdown = renderBoardMarkdown({ generatedAt: NOW, suites: [built] });
    expect(markdown).toContain('### 1 failing since 2026-01-02');
    expect(markdown).toContain('🟩🟥 `isolated/find/find.spec.ts` `Find › finds`');
    expect(markdown).toContain('| **no ticket** |');
  });
});
