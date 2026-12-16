import { describe, expect, it } from 'vitest';
import { analyzeSuite } from './analyze';
import { renderBoardMarkdown } from './board';
import { type HealthReport, buildReport } from './report';
import { type RunRecord, type TestResult } from './run-record';
import { type Change } from './suspects';
import { run } from './test-helpers';

const NOW = '2026-01-06T06:00:00Z';
const FAILING = 'find/find.spec.ts › replaces in all books';
const FLAKY = 'find/find.spec.ts › keeps the history';
const STEADY = 'settings/theme.spec.ts › switches theme';
const PARKED = 'tools/tools.spec.ts › old tool';

const failed = (error: string): TestResult => ({ outcome: 'failed', durationMs: 0, error });

function changes(count: number): Change[] {
  return Array.from({ length: count }, (_, index) => ({
    sha: `${index}`.repeat(7),
    title: `Change number ${index} (#${index + 10})`,
    files: ['src/other.ts'],
    pullRequest: index + 10,
    authorLogin: `author${index}`,
  }));
}

async function render(
  runs: RunRecord[],
  readChanges: Change[] = [],
  now = NOW,
): Promise<{ markdown: string; report: HealthReport }> {
  const report = await buildReport(analyzeSuite(runs), {}, async () => readChanges, now);
  return { markdown: renderBoardMarkdown({ generatedAt: now, suites: [report] }), report };
}

const tests = (overrides: Record<string, TestResult | 'passed' | 'flaky' | 'parked'>) => ({
  [STEADY]: 'passed' as const,
  ...overrides,
});

/** Mon pass, Tue part 2 missing, Wed failing: the FLAKY test passes on retry on the way. */
const history = (): RunRecord[] => [
  run(1, 'sha1', tests({ [FAILING]: 'passed', [FLAKY]: 'passed' })),
  run(2, 'sha2', tests({ [FAILING]: 'passed', [FLAKY]: 'flaky' }), {
    shardCount: 2,
    shardsReported: [1],
  }),
  run(3, 'sha3', tests({ [FAILING]: failed('Timeout 5000ms exceeded'), [FLAKY]: 'flaky' })),
];

/** Counts the tags outside code spans, which is where a renderer would read them. */
const tagsOutsideCode = (markdown: string, tag: string) =>
  (markdown.replace(/`[^`]*`/g, '').match(new RegExp(tag, 'g')) ?? []).length;

describe('renderBoardMarkdown', () => {
  it('links every run in a strip: a number for failures, ❔ for a run a machine skipped', async () => {
    const { markdown } = await render(history());
    expect(markdown).toContain(
      'Runs: [🟩](https://github.com/paranext/paranext-core/actions/runs/1) ' +
        '[❔](https://github.com/paranext/paranext-core/actions/runs/2) ' +
        '[🟥 1](https://github.com/paranext/paranext-core/actions/runs/3)',
    );
    expect(markdown).toContain('❔ a run in which a machine did not report');
  });

  it('shows each failing group with its range, a compare link, suspects, tests and errors', async () => {
    const { markdown } = await render(history(), changes(7));
    expect(markdown).toMatch(/### 1 failing since 2026-01-03 \(3 days\)/);
    expect(markdown).toContain('/compare/sha2...sha3');
    expect(markdown).toContain('| Suspect | Author | Why |');
    expect(markdown).toContain('- 🟩🟩🟥 `find/find.spec.ts` `replaces in all books`');
    // Five suspects in the table, the other two folded away with the errors
    expect(markdown).toContain('<summary>Errors and 2 more suspects</summary>');
    expect(markdown).toContain(
      '- `find/find.spec.ts` `replaces in all books`: `Timeout 5000ms exceeded`',
    );
  });

  it('says why a range could not be read', async () => {
    const report = await buildReport(
      analyzeSuite(history()),
      {},
      async () => {
        throw new Error('bad object `abc`');
      },
      NOW,
    );
    const markdown = renderBoardMarkdown({ generatedAt: NOW, suites: [report] });
    expect(markdown).toContain("`bad object 'abc'`");
  });

  it('gives a flaky test its evidence', async () => {
    const { markdown } = await render(history());
    expect(markdown).toMatch(
      /### Flaky\n\n- .* `keeps the history` — .*passed on retry.*in 3 runs/,
    );
  });

  it('spells out how long a test has been switched off, with its ticket and reason', async () => {
    const parked: TestResult = {
      outcome: 'parked',
      durationMs: 0,
      parking: { kind: 'fixme', ticket: 'PT-1234', reason: 'PT-1234 | broken\nbadly' },
    };
    const { markdown } = await render([
      run(1, 'sha1', tests({ [PARKED]: parked })),
      run(2, 'sha2', tests({ [PARKED]: parked })),
    ]);
    expect(markdown).toContain('⬜ switched off');
    expect(markdown).toContain('**1** switched off, over the last 2 runs');
    expect(markdown).toContain('### Switched off\n\n| Test | Ticket | Reason | Switched off for |');
    expect(markdown).not.toMatch(/parked/i);
    expect(markdown).toMatch(/PT-1234 \| `PT-1234 ¦ broken badly` \| 5 days \|/);
  });

  it('counts the runs in the singular when there is only one', async () => {
    const { markdown } = await render([run(1, 'sha1', tests({}))]);
    expect(markdown).toContain('switched off, over the last 1 run.');
  });

  it('lists every test by area, folded', async () => {
    const { markdown } = await render(history());
    expect(markdown).toContain('<summary>Every test (3), by area</summary>');
    expect(markdown).toContain('<summary>find (2)</summary>');
    expect(markdown).toContain('<summary>settings (1)</summary>');
    expect(markdown).toMatch(/- 🟩🟨🟨 `find\/find\.spec\.ts` `keeps the history`/);
  });

  it('leaves a blank line after every </summary> and before every </details>', async () => {
    const { markdown } = await render(history(), changes(7));
    // Test titles and errors are code spans and may hold anything: only the tags outside count
    const outside = markdown.replace(/`[^`]*`/g, '');
    expect(outside).not.toMatch(/<\/summary>\n[^\n]/);
    expect(outside).not.toMatch(/[^\n]\n<\/details>/);
    // The per-area blocks inside "Every test" are nested folds with the same blank lines
    expect(markdown).toMatch(
      /<details>\n<summary>find \(2\)<\/summary>\n\n- [^\n]*\n- [^\n]*\n\n<\/details>/,
    );
    expect(tagsOutsideCode(markdown, '<details>')).toBeGreaterThan(2);
    expect(tagsOutsideCode(markdown, '<details>')).toBe(tagsOutsideCode(markdown, '</details>'));
  });

  describe('text that came from a test, a commit or an error', () => {
    const NASTY_KEY = 'a/spec.ts › a</details><b>|x';
    const nasty = (): RunRecord[] => [
      run(1, 'sha1', tests({ [NASTY_KEY]: 'passed' })),
      run(2, 'sha2', tests({ [NASTY_KEY]: failed('boom `quoted`\nsecond line </details>') })),
    ];
    const hostile: Change[] = [
      { sha: 'a'.repeat(40), title: 'x</details>|`y`\n@nobody #12', files: [], authorLogin: 'a' },
    ];

    it('shows a title, an error and a change title only as code or escaped text', async () => {
      const { markdown } = await render(nasty(), hostile);
      expect(markdown).toContain('`a</details><b>¦x`');
      expect(markdown).toContain("`boom 'quoted' second line </details>`");
      expect(markdown).toContain("`x</details>¦'y' @nobody #12`");
      // Nothing outside a code span can open or close anything
      const outside = markdown.replace(/`[^`]*`/g, '');
      expect(outside).not.toContain('<b>');
      expect(outside).not.toContain('@nobody');
      expect(tagsOutsideCode(markdown, '<details>')).toBe(tagsOutsideCode(markdown, '</details>'));
    });

    it('escapes what goes into a <summary>', async () => {
      const { markdown } = await render([
        run(1, 'sha1', tests({ 'x & y/<z>/a.spec.ts › t': 'passed' })),
      ]);
      expect(markdown).toContain('<summary>x &amp; y/&lt;z&gt; (1)</summary>');
    });
  });
});
