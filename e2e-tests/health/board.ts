/**
 * Renders the status board as Markdown, for the README of the branch that serves as the board. It
 * is static, so it can be shown anywhere that renders GitHub Markdown.
 *
 * Text that came from a test title, an error, a commit or a person is always a code span or a table
 * cell (see `format.ts`). A `<details>` block is Markdown inside only when a blank line follows its
 * `<summary>` and precedes its `</details>`, and its `<summary>` holds plain text with `&`, `<` and
 * `>` escaped.
 */
import { type TestHealth } from './analyze';
import { cellCode, code, day, daysBetween, shortSha } from './format';
import { type HealthReport, needsTicket } from './report';
import { type Outcome, specFileOfKey, titleOfKey } from './run-record';
import { type SuspectReason } from './suspects';

export interface BoardData {
  generatedAt: string;
  suites: HealthReport[];
}

const REASON_SHORT: Record<SuspectReason, string> = {
  onlyChange: 'only change in range',
  changedTheSpec: 'changes the spec',
  changedTestedCode: 'changes tested code',
  changedTestSupport: 'changes e2e support code',
  changedDrivenCode: 'changes code the spec passes through',
  unpinnedDependency: 'moving dependency',
  inRange: 'in range',
};

const OUTCOME_MARK: Record<Outcome | 'none', string> = {
  passed: '🟩',
  flaky: '🟨',
  failed: '🟥',
  parked: '⬜',
  notRun: '▫️',
  none: '▫️',
};

const SUSPECTS_SHOWN = 5;

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** Text for a `<summary>`, which holds no Markdown: escaped, and on one line. */
const summaryText = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\s+/g, ' ');

/** A folded block. The blank lines are what make GitHub render the Markdown inside it. */
function folded(summary: string, content: string[]): string[] {
  return [
    '<details>',
    `<summary>${summaryText(summary)}</summary>`,
    '',
    ...content,
    '',
    '</details>',
  ];
}

/** The directory the first two path segments of a spec name, or the file itself at the top level. */
function areaOf(specFile: string): string {
  const directories = specFile.split('/').slice(0, -1);
  return directories.length > 0 ? directories.slice(0, 2).join('/') : specFile;
}

const testLine = (marks: string, key: string) =>
  `- ${marks} ${cellCode(specFileOfKey(key))} ${cellCode(titleOfKey(key))}`;

const flakeEvidence = (test: TestHealth) => {
  const { flake } = test;
  const parts = [
    flake.passedOnRetry > 0 ? `${flake.passedOnRetry}× passed on retry` : '',
    flake.sameCommitDisagreements > 0
      ? `${flake.sameCommitDisagreements}× differed on one commit`
      : '',
    flake.flips > 0 ? `${flake.flips}× flipped between passing and failing` : '',
  ].filter(Boolean);
  return `${parts.join(', ') || 'no evidence left'}, in ${plural(flake.runs, 'run')}`;
};

/** The board as Markdown. */
export function renderBoardMarkdown(data: BoardData): string {
  const lines: string[] = [
    '# Test health',
    '',
    `Built ${data.generatedAt.replace('T', ' ').slice(0, 16)} UTC from the newest CI runs. 🟩 passed, 🟨 passed on retry, 🟥 failed, ⬜ parked, ▫️ no result for a test, ❔ a run in which a machine did not report; oldest run on the left.`,
  ];
  data.suites.forEach((report) => {
    const { totals } = report;
    const marks = (test: TestHealth) =>
      test.outcomes.map((outcome) => OUTCOME_MARK[outcome ?? 'none']).join('');
    const failedIn = (index: number) =>
      report.health.tests.filter((test) => test.outcomes[index] === 'failed').length;
    const runStrip = report.health.runs.map((run, index) => {
      const failures = failedIn(index);
      const mark = run.complete ? '🟩' : '❔';
      return `[${failures > 0 ? `${run.complete ? '🟥' : mark} ${failures}` : mark}](${run.runUrl})`;
    });
    lines.push(
      '',
      `## ${report.health.suite} (${report.health.repository})`,
      '',
      `**${totals.passing}** passing, **${totals.failing}** failing, **${totals.flaky}** flaky, **${totals.parked}** parked, over the last ${report.health.runs.length} runs.`,
      '',
      `Runs: ${runStrip.join(' ')}`,
    );
    report.incidents.forEach((incident) => {
      const range = incident.compareUrl
        ? ` · [${shortSha(incident.lastPassed?.sha ?? '')}...${shortSha(incident.failingSince.sha)}](${incident.compareUrl})`
        : '';
      lines.push(
        '',
        `### ${incident.tests.length} failing since ${day(incident.failingSince.startedAt)} (${plural(daysBetween(incident.failingSince.startedAt, report.generatedAt), 'day')})${range}`,
        '',
      );
      if (incident.rangeError) {
        lines.push(
          `The changes in the range could not be read: ${cellCode(incident.rangeError)}`,
          '',
        );
      }
      const suspectRows = (suspects: typeof incident.suspects) =>
        suspects.map((suspect) => {
          const { change } = suspect;
          const home = change.repository ?? report.health.repository;
          const id = change.pullRequest ? `${home}#${change.pullRequest}` : shortSha(change.sha);
          const author = change.authorLogin ?? change.authorName;
          return `| ${id} ${cellCode(change.title)} | ${author ? cellCode(author) : ''} | ${suspect.reasons.map((reason) => REASON_SHORT[reason]).join(', ')} |`;
        });
      const suspectTable = (suspects: typeof incident.suspects) => [
        '| Suspect | Author | Why |',
        '| --- | --- | --- |',
        ...suspectRows(suspects),
      ];
      if (incident.suspects.length > 0) {
        lines.push(...suspectTable(incident.suspects.slice(0, SUSPECTS_SHOWN)), '');
      }
      if (incident.areaOwners.length > 0) {
        lines.push(
          `${incident.areaOwners.length === 1 ? 'Area owner' : 'Area owners'}: ${incident.areaOwners.map((owner) => code(owner)).join(', ')} (asked when no author is)`,
          '',
        );
      }
      incident.tests.forEach((test) => lines.push(testLine(marks(test), test.key)));
      const moreSuspects = incident.suspects.slice(SUSPECTS_SHOWN);
      const errors = incident.tests.filter((test) => test.error);
      const foldedParts = [
        errors.length > 0 ? 'Errors' : '',
        moreSuspects.length > 0 ? plural(moreSuspects.length, 'more suspect') : '',
      ].filter(Boolean);
      if (foldedParts.length > 0) {
        lines.push(
          '',
          ...folded(foldedParts.join(' and '), [
            ...(moreSuspects.length > 0 ? [...suspectTable(moreSuspects), ''] : []),
            ...errors.map(
              (test) =>
                `- ${cellCode(specFileOfKey(test.key))} ${cellCode(titleOfKey(test.key))}: ${cellCode(test.error ?? '')}`,
            ),
          ]),
        );
      }
    });
    if (report.flaky.length > 0) {
      lines.push('', '### Flaky', '');
      report.flaky.forEach((test) =>
        lines.push(`${testLine(marks(test), test.key)} — ${flakeEvidence(test)}`),
      );
    }
    if (report.parked.length > 0) {
      lines.push(
        '',
        '### Parked',
        '',
        '| Test | Ticket | Reason | Parked for |',
        '| --- | --- | --- | --- |',
      );
      report.parked.forEach((test) => {
        const days = test.parking
          ? daysBetween(test.parking.since.startedAt, report.generatedAt)
          : 0;
        const reason = test.parking?.reason;
        lines.push(
          `| ${cellCode(specFileOfKey(test.key))} ${cellCode(titleOfKey(test.key))} | ${test.parking?.ticket ?? (needsTicket(test) ? '**no ticket**' : 'not needed')} | ${reason ? cellCode(reason) : ''} | ${plural(days, 'day')} |`,
        );
      });
    }
    const areas = new Map<string, TestHealth[]>();
    report.health.tests.forEach((test) => {
      const area = areaOf(specFileOfKey(test.key));
      areas.set(area, [...(areas.get(area) ?? []), test]);
    });
    lines.push(
      '',
      ...folded(
        `Every test (${report.health.tests.length}), by area`,
        [...areas.entries()]
          .sort(([first], [second]) => first.localeCompare(second))
          .flatMap(([area, areaTests], index) => [
            ...(index > 0 ? [''] : []),
            ...folded(
              `${area} (${areaTests.length})`,
              areaTests.map((test) => testLine(marks(test), test.key)),
            ),
          ]),
      ),
    );
  });
  return `${lines.join('\n')}\n`;
}
