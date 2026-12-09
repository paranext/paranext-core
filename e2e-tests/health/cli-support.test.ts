import { describe, expect, it } from 'vitest';
import { analyzeSuite } from './analyze';
import { type GitHubGet } from './changes';
import {
  parseCommandLine,
  parseNow,
  parseWindow,
  readLabeledIssues,
  readReports,
  selectHistory,
  toExistingIssues,
  withOwnerDefaults,
} from './cli-support';
import { type HealthReport, buildReport } from './report';
import { run } from './test-helpers';

describe('parseCommandLine', () => {
  it('reads the command and the options its command allows', () => {
    expect(parseCommandLine(['issues', '--report', 'r.json', '--out', 'plan.json'])).toEqual({
      command: 'issues',
      options: { report: 'r.json', out: 'plan.json' },
    });
    expect(parseCommandLine(['digest', '--report', 'r.json', '--board-url', 'https://x'])).toEqual({
      command: 'digest',
      options: { report: 'r.json', 'board-url': 'https://x' },
    });
  });

  it('rejects a misspelled option instead of ignoring it', () => {
    expect(() => parseCommandLine(['report', '--histroy', 'x'])).toThrow(/histroy/);
  });

  it('rejects an option another command has but this one does not', () => {
    expect(() => parseCommandLine(['issues', '--history', 'x'])).toThrow(/history/);
  });

  it('takes the shard count from the reports, so record has no option for it', () => {
    expect(() =>
      parseCommandLine(['record', '--reports', 'r', '--out', 'o', '--shards', '8']),
    ).toThrow(/shards/);
  });

  it('rejects an option with no value', () => {
    expect(() => parseCommandLine(['issues', '--report'])).toThrow(/report/);
  });

  it('rejects an argument that is not an option', () => {
    expect(() => parseCommandLine(['issues', 'report.json'])).toThrow(/report\.json/);
  });

  it('rejects an unknown command and a missing one', () => {
    expect(() => parseCommandLine(['publish'])).toThrow('Unknown command "publish"');
    expect(() => parseCommandLine([])).toThrow('Unknown command ""');
  });
});

describe('selectHistory', () => {
  it('keeps the records of the suite and branch asked for, and nothing else', () => {
    const wanted = run(1, 'a', { test: 'passed' });
    const files: unknown[] = [
      wanted,
      run(2, 'b', {}, { suite: 'e2e-core' }),
      run(3, 'c', {}, { branch: 'feature' }),
      { ...run(4, 'd', {}), schema: 2 },
      { suite: 'e2e-nightly', branch: 'main', schema: 1 },
      'not a record',
      undefined,
    ];
    expect(selectHistory(files, 'e2e-nightly', 'main')).toEqual([wanted]);
  });

  it('leaves out the records of another repository when one is named', () => {
    const ours = run(1, 'a', {}, { repository: 'a/b' });
    const theirs = run(2, 'b', {}, { repository: 'c/d' });
    expect(selectHistory([ours, theirs], 'e2e-nightly', 'main', 'a/b')).toEqual([ours]);
    expect(selectHistory([ours, theirs], 'e2e-nightly', 'main')).toEqual([ours, theirs]);
  });
});

describe('toExistingIssues', () => {
  it('reads issues with their state, and leaves out pull requests', () => {
    expect(
      toExistingIssues([
        { number: 1, body: 'open one', state: 'open', state_reason: undefined },
        { number: 2, body: 'closed one', state: 'closed', state_reason: 'not_planned' },
        { number: 3, body: 'a pull request', state: 'open', pull_request: { url: 'x' } },
        // GitHub sends no body for an issue without one
        { number: 4, state: 'open' },
        'noise',
      ]),
    ).toEqual([
      { number: 1, body: 'open one', state: 'open' },
      { number: 2, body: 'closed one', state: 'closed', stateReason: 'not_planned' },
      { number: 4, body: '', state: 'open' },
    ]);
  });
});

describe('readLabeledIssues', () => {
  const issueNumbered = (number: number) => ({ number, body: `issue ${number}`, state: 'open' });

  /** A GitHub API stand-in that answers each (label, page) from `pages` and records what was asked. */
  const listing = (pages: Record<string, unknown>) => {
    const asked: { label: string; page: number }[] = [];
    const get: GitHubGet = async (apiPath) => {
      const query = new URL(`https://api.github.com/${apiPath}`).searchParams;
      const label = query.get('labels') ?? '';
      const page = Number(query.get('page'));
      asked.push({ label, page });
      return pages[`${label}:${page}`];
    };
    return { get, asked };
  };

  it('reads every page of both labels, stopping each label at its first short page', async () => {
    const full = Array.from({ length: 100 }, (_, index) => issueNumbered(index + 1));
    const { get, asked } = listing({
      'e2e-failing:1': full,
      'e2e-failing:2': [issueNumbered(101), issueNumbered(102), issueNumbered(103)],
      'e2e-flaky:1': [],
    });
    const issues = await readLabeledIssues('o/r', get);
    expect(issues).toHaveLength(103);
    expect(asked).toEqual([
      { label: 'e2e-failing', page: 1 },
      { label: 'e2e-failing', page: 2 },
      { label: 'e2e-flaky', page: 1 },
    ]);
  });

  it('leaves pull requests out of the listing', async () => {
    const { get } = listing({
      'e2e-failing:1': [issueNumbered(1), { ...issueNumbered(2), pull_request: {} }],
      'e2e-flaky:1': [issueNumbered(3)],
    });
    expect((await readLabeledIssues('o/r', get)).map((issue) => issue.number)).toEqual([1, 3]);
  });

  it('throws, naming the label, when GitHub does not answer with a list', async () => {
    const { get } = listing({ 'e2e-failing:1': [], 'e2e-flaky:1': undefined });
    await expect(readLabeledIssues('o/r', get)).rejects.toThrow(/e2e-flaky/);
  });
});

describe('readReports', () => {
  const readJson = (file: string): unknown => {
    if (file.includes('broken')) throw new SyntaxError('Unexpected end of JSON input');
    return { file };
  };

  it('leaves out a report it cannot read, with a warning naming the file', () => {
    const warnings: string[] = [];
    expect(
      readReports(['a/good.json', 'b/broken.json'], readJson, (m) => warnings.push(m)),
    ).toEqual([{ file: 'a/good.json' }]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/^::warning title=E2E report unreadable::b\/broken\.json /);
  });

  it('leaves out a file that parses to something other than an object', () => {
    const warnings: string[] = [];
    const parsed: Record<string, unknown> = { 'empty.json': JSON.parse('null'), 'n.json': 3 };
    expect(
      readReports(
        ['a/good.json', 'empty.json', 'n.json'],
        (file) => (file in parsed ? parsed[file] : { file }),
        (m) => warnings.push(m),
      ),
    ).toEqual([{ file: 'a/good.json' }]);
    expect(warnings).toHaveLength(2);
  });

  it('keeps the warning on one line, whatever the error message holds', () => {
    const warnings: string[] = [];
    readReports(
      ['a/good.json', 'b.json'],
      (file) => {
        if (file === 'b.json')
          throw new SyntaxError('Unexpected token "x\n::error::injected" 100%');
        return {};
      },
      (m) => warnings.push(m),
    );
    expect(warnings[0]).not.toMatch(/[\r\n]/);
    expect(warnings[0]).toContain('100%25');
  });

  it('throws when no report could be read', () => {
    const warnings: string[] = [];
    expect(() =>
      readReports(['broken-1.json', 'broken-2.json'], readJson, (m) => warnings.push(m)),
    ).toThrow(/None of the 2 report/);
    expect(warnings).toHaveLength(2);
  });
});

describe('parseWindow', () => {
  it('accepts a positive whole number', () => {
    expect(parseWindow('14')).toBe(14);
  });

  it.each(['7d', '0', '-1', 'abc', '', '1.5'])('rejects "%s", naming the option', (value) => {
    expect(() => parseWindow(value)).toThrow(/--window/);
  });
});

describe('parseNow', () => {
  it('accepts an ISO date', () => {
    expect(parseNow('2026-01-05T08:00:00Z')).toBe('2026-01-05T08:00:00.000Z');
  });

  it.each(['nonsense', '', '2026-13-45'])('rejects "%s", naming the option', (value) => {
    expect(() => parseNow(value)).toThrow(/--now/);
  });
});

describe('withOwnerDefaults', () => {
  const build = () =>
    buildReport(
      analyzeSuite([run(1, 'a', { test: 'passed' }), run(2, 'b', { test: 'failed' })]),
      {},
      async () => [],
      '2026-01-03T00:00:00Z',
    );

  it('gives a report saved without owner fields empty ones', async () => {
    const built = await build();
    // What a report written before owners existed looks like once parsed
    const old: HealthReport = JSON.parse(
      JSON.stringify(built, (key, value) =>
        key === 'flakyOwners' || key === 'areaOwners' ? undefined : value,
      ),
    );
    expect(old).not.toHaveProperty('flakyOwners');
    const read = withOwnerDefaults(old);
    expect(read.flakyOwners).toEqual({});
    expect(read.incidents).toHaveLength(1);
    expect(read.incidents[0].areaOwners).toEqual([]);
  });

  it('keeps the owners a report has', async () => {
    const built = await build();
    const owned = {
      ...built,
      flakyOwners: { some: 'owner' },
      incidents: built.incidents.map((incident) => ({ ...incident, areaOwners: ['dock-owner'] })),
    };
    expect(withOwnerDefaults(owned)).toEqual(owned);
  });
});
