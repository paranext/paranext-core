/**
 * The short text summary of a health report, for a chat channel: what changed since the last run
 * first, then what still needs someone.
 */
import { PARKED_TOO_LONG_DAYS, needsTicket } from './board';
import { type HealthReport } from './report';
import { specFileOfKey } from './run-record';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MAX_LISTED = 5;
const specName = (key: string) => specFileOfKey(key).split('/').pop() ?? key;

/**
 * @param boardUrl Where the board is served, when it is.
 * @returns Markdown as Discord renders it. No mentions: a channel post reaches everyone anyway.
 */
export function renderDigest(report: HealthReport, boardUrl?: string): string {
  const { totals, health } = report;
  const newest = health.runs[health.runs.length - 1];
  const total = totals.passing + totals.failing + totals.flaky + totals.parked;
  const lines = [
    `**${health.suite}** ${newest ? newest.startedAt.slice(0, 10) : ''}: ${totals.passing} of ${total} passing, ${totals.failing} failing, ${totals.flaky} flaky, ${totals.parked} parked`,
  ];
  const fresh = report.incidents.filter(
    (incident) => incident.failingSince.runId === newest?.runId,
  );
  if (fresh.length > 0) {
    lines.push('', '**New since the last run**');
    fresh.forEach((incident) => {
      const specs = [...new Set(incident.tests.map((test) => specName(test.key)))];
      const suspects = incident.suspects
        .filter((suspect) => !suspect.change.repository)
        .slice(0, 3)
        .map((suspect) =>
          suspect.change.pullRequest
            ? `#${suspect.change.pullRequest}`
            : suspect.change.sha.slice(0, 7),
        );
      lines.push(
        `- ${incident.tests.length} test(s) in ${specs.slice(0, 3).join(', ')}${specs.length > 3 ? ', …' : ''}${suspects.length > 0 ? `; look first at ${suspects.join(', ')}` : ''}`,
      );
    });
  }
  const older = report.incidents.filter(
    (incident) => incident.failingSince.runId !== newest?.runId,
  );
  if (older.length > 0) {
    lines.push('', '**Still failing**');
    older.slice(0, MAX_LISTED).forEach((incident) => {
      const days = Math.round(
        (Date.parse(report.generatedAt) - Date.parse(incident.failingSince.startedAt)) / MS_PER_DAY,
      );
      const specs = [...new Set(incident.tests.map((test) => specName(test.key)))];
      lines.push(
        `- ${days} d: ${incident.tests.length} test(s) in ${specs.slice(0, 3).join(', ')}${specs.length > 3 ? ', …' : ''}`,
      );
    });
    if (older.length > MAX_LISTED) lines.push(`- and ${older.length - MAX_LISTED} more groups`);
  }
  if (report.flaky.length > 0) {
    const specs = [...new Set(report.flaky.map((test) => specName(test.key)))];
    lines.push(
      '',
      `**Flaky**: ${report.flaky.length} test(s) in ${specs.slice(0, MAX_LISTED).join(', ')}${specs.length > MAX_LISTED ? ', …' : ''}`,
    );
  }
  const noTicket = report.parked.filter(needsTicket);
  const tooLong = report.parked.filter(
    (test) =>
      test.parking &&
      Date.parse(report.generatedAt) - Date.parse(test.parking.since.startedAt) >=
        PARKED_TOO_LONG_DAYS * MS_PER_DAY,
  );
  if (noTicket.length > 0 || tooLong.length > 0) {
    lines.push(
      '',
      `**Parked tests that need a decision**: ${noTicket.length} without a ticket, ${tooLong.length} parked ${PARKED_TOO_LONG_DAYS} days or longer`,
    );
  }
  if (boardUrl) lines.push('', boardUrl);
  return lines.join('\n');
}
