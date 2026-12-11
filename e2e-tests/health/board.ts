/**
 * Renders the status board as Markdown, for the README of the branch that serves as the board. It
 * is static, so it can be shown anywhere that renders GitHub Markdown.
 */
import { type TestHealth } from './analyze';
import { cellText, day, daysBetween, shortSha } from './format';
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

/** The board as Markdown. */
export function renderBoardMarkdown(data: BoardData): string {
  const lines: string[] = [
    '# Test health',
    '',
    `Built ${data.generatedAt.replace('T', ' ').slice(0, 16)} UTC from the newest CI runs. 🟩 passed, 🟨 passed on retry, 🟥 failed, ⬜ parked, ▫️ no result; oldest run on the left.`,
  ];
  data.suites.forEach((report) => {
    const { totals } = report;
    const marks = (test: TestHealth) =>
      test.outcomes.map((outcome) => OUTCOME_MARK[outcome ?? 'none']).join('');
    lines.push(
      '',
      `## ${report.health.suite} (${report.health.repository})`,
      '',
      `**${totals.passing}** passing, **${totals.failing}** failing, **${totals.flaky}** flaky, **${totals.parked}** parked, over the last ${report.health.runs.length} runs.`,
    );
    report.incidents.forEach((incident) => {
      lines.push(
        '',
        `### ${incident.tests.length} failing since ${day(incident.failingSince.startedAt)}`,
        '',
      );
      if (incident.suspects.length > 0) {
        lines.push('| Suspect | Author | Why |', '| --- | --- | --- |');
        incident.suspects.slice(0, 5).forEach((suspect) => {
          const { change } = suspect;
          const home = change.repository ?? report.health.repository;
          const id = change.pullRequest ? `${home}#${change.pullRequest}` : shortSha(change.sha);
          lines.push(
            `| ${id} ${cellText(change.title)} | ${change.authorLogin ?? change.authorName ?? ''} | ${suspect.reasons.map((reason) => REASON_SHORT[reason]).join(', ')} |`,
          );
        });
        lines.push('');
      }
      incident.tests.forEach((test) =>
        lines.push(`- ${marks(test)} \`${specFileOfKey(test.key)}\` ${titleOfKey(test.key)}`),
      );
    });
    if (report.flaky.length > 0) {
      lines.push('', '### Flaky', '');
      report.flaky.forEach((test) =>
        lines.push(`- ${marks(test)} \`${specFileOfKey(test.key)}\` ${titleOfKey(test.key)}`),
      );
    }
    if (report.parked.length > 0) {
      lines.push('', '### Parked', '', '| Test | Ticket | Parked for |', '| --- | --- | --- |');
      report.parked.forEach((test) => {
        const days = test.parking
          ? daysBetween(test.parking.since.startedAt, report.generatedAt)
          : 0;
        lines.push(
          `| \`${specFileOfKey(test.key)}\` ${cellText(titleOfKey(test.key))} | ${test.parking?.ticket ?? (needsTicket(test) ? '**no ticket**' : 'not needed')} | ${days} ${days === 1 ? 'day' : 'days'} |`,
        );
      });
    }
  });
  return `${lines.join('\n')}\n`;
}
