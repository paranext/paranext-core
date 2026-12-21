import { describe, expect, it } from 'vitest';
import { type SubsetSources } from '../e2e-recommendations';
import { analyzeSuite } from './analyze';
import { renderDigest, renderDigestIfNeeded } from './digest';
import { type HealthReport, buildReport } from './report';
import { type RunRecord } from './run-record';
import { type Change } from './suspects';
import { run } from './test-helpers';

const SOURCES: SubsetSources = {
  find: { main: ['extensions/src/platform-scripture/src/find/'], incidental: [] },
};
const FIND = 'isolated/find/find.spec.ts › Find › finds';
const SECOND = 'isolated/find/replace.spec.ts › Replace › replaces';

const change = (letter: string, pullRequest: number, file: string): Change => ({
  sha: letter.repeat(40),
  title: `Change ${pullRequest} (#${pullRequest})`,
  files: [file],
  pullRequest,
});
const FIND_CHANGE = change('b', 12, 'extensions/src/platform-scripture/src/find/find.web-view.tsx');
const DOCS_CHANGE = change('c', 13, 'README.md');
const OTHER_DOCS_CHANGE = change('d', 14, 'docs/other.md');

const report = (history: RunRecord[], changes: Change[], now: string): Promise<HealthReport> =>
  buildReport(analyzeSuite(history), SOURCES, async () => changes, now);

/** One test passes in run 1 and fails in run 2, the newest run. */
const NEWEST_BREAK = [
  run(1, 'a'.repeat(40), { [FIND]: 'passed' }),
  run(2, 'b'.repeat(40), { [FIND]: 'failed' }),
];
/** Two tests that broke together in run 2 and still fail in run 3, the newest run. */
const OLDER_BREAK = [
  run(1, 'a'.repeat(40), { [FIND]: 'passed', [SECOND]: 'passed' }),
  run(2, 'b'.repeat(40), { [FIND]: 'failed', [SECOND]: 'failed' }),
  run(3, 'e'.repeat(40), { [FIND]: 'failed', [SECOND]: 'failed' }),
];

describe('renderDigest, new failures', () => {
  const newLine = async (changes: Change[]) =>
    (await renderDigest(await report(NEWEST_BREAK, changes, '2026-01-02T08:00:00Z'))).split(
      '\n',
    )[3];

  it('names the one change when it is the only one in range', async () => {
    expect(await newLine([DOCS_CHANGE])).toBe('- 1 test(s) in find.spec.ts; look first at #13');
  });

  it('names only the close suspects when the ranking found some', async () => {
    expect(await newLine([DOCS_CHANGE, FIND_CHANGE])).toBe(
      '- 1 test(s) in find.spec.ts; look first at #12',
    );
  });

  it('only counts the changes when the ranking found none closer than the others', async () => {
    expect(await newLine([DOCS_CHANGE, OTHER_DOCS_CHANGE])).toBe(
      '- 1 test(s) in find.spec.ts; 2 change(s) in range',
    );
  });

  it('says nothing about suspects when no change is in range', async () => {
    expect(await newLine([])).toBe('- 1 test(s) in find.spec.ts');
  });
});

describe('renderDigest, still failing', () => {
  it('writes how long, with a space after the colon', async () => {
    const digest = renderDigest(await report(OLDER_BREAK, [], '2026-01-05T08:00:00Z'));
    expect(digest).toContain(
      '**Still failing**\n- 3 days: 2 test(s) in find.spec.ts, replace.spec.ts',
    );
  });

  it('uses the singular for one day', async () => {
    const digest = renderDigest(await report(OLDER_BREAK, [], '2026-01-03T08:00:00Z'));
    expect(digest).toContain('- 1 day: 2 test(s) in');
  });
});

describe('renderDigestIfNeeded', () => {
  const NOW = '2026-01-05T08:00:00Z';
  const SWITCHED_OFF = {
    outcome: 'parked' as const,
    durationMs: 0,
    parking: { kind: 'fixme' as const, reason: 'broken somehow' },
  };
  const digestAfter = async (history: RunRecord[]) =>
    renderDigestIfNeeded(await report(history, [], NOW), 'https://board.example');

  it('writes the digest after a run in which a test broke', async () => {
    expect(await digestAfter(NEWEST_BREAK)).toContain('**New since the last run**');
  });

  it('writes the digest again every run while a test is still failing', async () => {
    expect(await digestAfter(OLDER_BREAK)).toContain('**Still failing**');
  });

  it('writes nothing after a run in which every test passed', async () => {
    expect(
      await digestAfter([
        run(1, 'a'.repeat(40), { [FIND]: 'passed' }),
        run(2, 'b'.repeat(40), { [FIND]: 'passed' }),
      ]),
    ).toBe('');
  });

  it('writes the digest after the run in which a test became flaky', async () => {
    const digest = await digestAfter([
      run(1, 'a'.repeat(40), { [FIND]: 'passed' }),
      run(2, 'b'.repeat(40), { [FIND]: 'flaky' }),
    ]);
    expect(digest).toContain('**Flaky**: 1 test(s) in find.spec.ts');
  });

  it('names the test that became flaky, and not the one that was flaky already', async () => {
    const digest = await digestAfter([
      run(1, 'a'.repeat(40), { [FIND]: 'flaky', [SECOND]: 'passed' }),
      run(2, 'b'.repeat(40), { [FIND]: 'passed', [SECOND]: 'flaky' }),
    ]);
    expect(digest).toContain(
      '**Flaky**: 2 test(s) in find.spec.ts, replace.spec.ts\nFlaky since this run:\n- `replace.spec.ts: replaces`\n',
    );
    expect(digest).not.toContain('find.spec.ts: finds');
  });

  it('writes nothing after a run in which a test was flaky already the run before', async () => {
    expect(
      await digestAfter([
        run(1, 'a'.repeat(40), { [FIND]: 'passed' }),
        run(2, 'b'.repeat(40), { [FIND]: 'flaky' }),
        run(3, 'c'.repeat(40), { [FIND]: 'passed' }),
      ]),
    ).toBe('');
  });

  it('writes nothing for switched-off tests that need a decision alone', async () => {
    expect(
      await digestAfter([
        run(1, 'a'.repeat(40), { [FIND]: SWITCHED_OFF }),
        run(2, 'b'.repeat(40), { [FIND]: SWITCHED_OFF }),
      ]),
    ).toBe('');
  });

  it('lists switched-off tests that need a decision when there is a message anyway', async () => {
    const digest = await digestAfter([
      run(1, 'a'.repeat(40), { [FIND]: 'passed', [SECOND]: SWITCHED_OFF }),
      run(2, 'b'.repeat(40), { [FIND]: 'failed', [SECOND]: SWITCHED_OFF }),
    ]);
    expect(digest).toContain(
      '**e2e-nightly** 2026-01-02: 0 of 2 passing, 1 failing, 0 flaky, 1 switched off',
    );
    expect(digest).toContain(
      '**Switched-off tests that need a decision**: 1 without a ticket, 0 switched off 14 days or longer',
    );
    expect(digest).not.toMatch(/parked/i);
  });
});
