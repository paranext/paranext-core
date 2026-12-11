/**
 * The short text summary of a health report, for a chat channel: what changed since the last run
 * first, then what still needs someone.
 */
import { MS_PER_DAY, day, daysBetween, shortSha, specName as specNameOf } from './format';
import { type HealthReport, PARKED_TOO_LONG_DAYS, needsTicket } from './report';
import { specFileOfKey } from './run-record';
import { isCloseSuspect } from './suspects';

const MAX_LISTED = 5;
const specName = (key: string) => specNameOf(specFileOfKey(key));

/**
 * @param boardUrl Where the board is served, when it is.
 * @returns Markdown as Discord renders it. No mentions: a channel post reaches everyone anyway.
 */
export function renderDigest(report: HealthReport, boardUrl?: string): string {
  const { totals, health } = report;
  const newest = health.runs[health.runs.length - 1];
  const total = totals.passing + totals.failing + totals.flaky + totals.parked;
  const lines = [
    `**${health.suite}** ${newest ? day(newest.startedAt) : ''}: ${totals.passing} of ${total} passing, ${totals.failing} failing, ${totals.flaky} flaky, ${totals.parked} parked`,
  ];
  const fresh = report.incidents.filter(
    (incident) => incident.failingSince.runId === newest?.runId,
  );
  if (fresh.length > 0) {
    lines.push('', '**New since the last run**');
    fresh.forEach((incident) => {
      const specs = [...new Set(incident.tests.map((test) => specName(test.key)))];
      const own = incident.suspects.filter((suspect) => !suspect.change.repository);
      // Only a ranking that says something earns "look first"; otherwise the digest only counts
      let named = own.filter(isCloseSuspect);
      if (incident.confidence === 'single') named = own;
      const lookFirst =
        (incident.confidence === 'single' || incident.confidence === 'ranked') && named.length > 0;
      let pointer = '';
      if (lookFirst) {
        const names = named
          .slice(0, 3)
          .map((suspect) =>
            suspect.change.pullRequest
              ? `#${suspect.change.pullRequest}`
              : shortSha(suspect.change.sha),
          );
        pointer = `; look first at ${names.join(', ')}`;
      } else if (own.length > 0) {
        pointer = `; ${own.length} change(s) in range`;
      }
      lines.push(
        `- ${incident.tests.length} test(s) in ${specs.slice(0, 3).join(', ')}${specs.length > 3 ? ', …' : ''}${pointer}`,
      );
    });
  }
  const older = report.incidents.filter(
    (incident) => incident.failingSince.runId !== newest?.runId,
  );
  if (older.length > 0) {
    lines.push('', '**Still failing**');
    older.slice(0, MAX_LISTED).forEach((incident) => {
      const days = daysBetween(incident.failingSince.startedAt, report.generatedAt);
      const specs = [...new Set(incident.tests.map((test) => specName(test.key)))];
      lines.push(
        `- ${days} ${days === 1 ? 'day' : 'days'}: ${incident.tests.length} test(s) in ${specs.slice(0, 3).join(', ')}${specs.length > 3 ? ', …' : ''}`,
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
