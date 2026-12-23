/** The parts of the command line that decide something, kept apart from the file and network access. */
import { parseArgs } from 'util';
import { type GitHubGet } from './changes';
import { isRecord } from './format';
import { type ExistingIssue, FLAKY_LABEL, INCIDENT_LABEL } from './issues';
import { type HealthReport } from './report';
import { type RunRecord } from './run-record';

/**
 * The options each command takes. Every option takes a value; an option a command does not list is
 * an error, so a misspelling cannot be silently ignored.
 */
const COMMAND_OPTIONS: Record<string, string[]> = {
  record: ['reports', 'out'],
  report: ['history', 'out', 'branch', 'window', 'now', 'repository-root'],
  issues: ['report', 'out'],
  board: ['report', 'out'],
  digest: ['report', 'board-url'],
};

export interface CommandLine {
  command: string;
  options: Record<string, string | undefined>;
}

/**
 * The command and its options from the arguments after `cli.ts`.
 *
 * @throws When the command is unknown, or an option is unknown for it, has no value or is not an
 *   option at all.
 */
export function parseCommandLine(argv: string[]): CommandLine {
  const [command = '', ...rest] = argv;
  const allowed = COMMAND_OPTIONS[command];
  if (!allowed) {
    throw new Error(
      `Unknown command "${command}"; the commands are ${Object.keys(COMMAND_OPTIONS).join(', ')}`,
    );
  }
  const { values } = parseArgs({
    args: rest,
    strict: true,
    allowPositionals: false,
    options: Object.fromEntries(allowed.map((name) => [name, { type: 'string' as const }])),
  });
  const options: Record<string, string | undefined> = {};
  Object.entries(values).forEach(([name, value]) => {
    if (typeof value === 'string') options[name] = value;
  });
  return { command, options };
}

/**
 * The run records among `files` that belong to one suite on one branch. Anything else in the
 * history directory (another suite's records, a file in a format this version does not read) is
 * left out rather than misread.
 *
 * @param repository When given, records of another repository are left out too.
 */
export function selectHistory(
  files: unknown[],
  suite: string,
  branch: string,
  repository?: string,
): RunRecord[] {
  return files.filter(
    (file): file is RunRecord =>
      isRecord(file) &&
      file.schema === 1 &&
      file.suite === suite &&
      file.branch === branch &&
      (repository === undefined || file.repository === repository) &&
      typeof file.runId === 'number' &&
      isRecord(file.tests),
  );
}

/**
 * The issues in one page of GitHub's issue listing. The listing mixes in pull requests, which are
 * not issues to this tooling.
 */
export function toExistingIssues(page: unknown[]): ExistingIssue[] {
  return page.flatMap((item) => {
    if (!isRecord(item) || typeof item.number !== 'number' || item.pull_request) return [];
    return [
      {
        number: item.number,
        body: typeof item.body === 'string' ? item.body : '',
        state: item.state === 'closed' ? 'closed' : 'open',
        ...(typeof item.state_reason === 'string' ? { stateReason: item.state_reason } : {}),
      },
    ];
  });
}

const ISSUES_PER_PAGE = 100;

/** Every issue, open or closed, that carries one of the tooling's labels. */
export async function readLabeledIssues(
  repository: string,
  get: GitHubGet,
): Promise<ExistingIssue[]> {
  const found: ExistingIssue[] = [];
  // Two labels, so two listings: the API's `labels` filter means "all of", not "any of"
  // eslint-disable-next-line no-restricted-syntax
  for (const label of [INCIDENT_LABEL, FLAKY_LABEL]) {
    for (let page = 1; ; page += 1) {
      // Pages are read in order: the loop ends on the first short page
      // eslint-disable-next-line no-await-in-loop
      const listed = await get(
        `repos/${repository}/issues?state=all&labels=${label}&per_page=${ISSUES_PER_PAGE}&page=${page}`,
      );
      // Planning without the existing issues would file every one of them again
      if (!Array.isArray(listed))
        throw new Error(`Could not list ${label} issues of ${repository}`);
      found.push(...toExistingIssues(listed));
      if (listed.length < ISSUES_PER_PAGE) break;
    }
  }
  return found;
}

/**
 * The parsed content of each report file that can be read. A file that cannot be read (truncated by
 * a killed job, say) is reported through `warn` and left out: its part then shows as one that did
 * not report, and the other parts still count.
 *
 * @throws When no file could be read, since a run with no readable report says nothing.
 */
export function readReports(
  files: string[],
  readJson: (file: string) => unknown,
  warn: (message: string) => void,
): unknown[] {
  // A workflow command ends at the first line break, so the message is escaped the way Actions
  // expects: a parse error quotes part of the file, which can hold anything
  const leaveOut = (file: string, reason: string) => {
    const escaped = reason.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
    warn(`::warning title=E2E report unreadable::${file} was left out: ${escaped}`);
  };
  const reports = files.flatMap((file) => {
    let parsed: unknown;
    try {
      parsed = readJson(file);
    } catch (error) {
      leaveOut(file, error instanceof Error ? error.message : String(error));
      return [];
    }
    if (!isRecord(parsed)) {
      leaveOut(file, 'it is not a Playwright JSON report');
      return [];
    }
    return [parsed];
  });
  if (reports.length === 0) throw new Error(`None of the ${files.length} report(s) could be read`);
  return reports;
}

/**
 * Whether `value` has the top-level shape of a report this version writes. The fields are not
 * checked one by one: a report is this tooling's own output, and what goes wrong in practice is a
 * report saved by an older version.
 */
function isHealthReport(value: unknown): value is HealthReport {
  return (
    isRecord(value) &&
    typeof value.generatedAt === 'string' &&
    isRecord(value.health) &&
    Array.isArray(value.health.runs) &&
    Array.isArray(value.health.tests) &&
    Array.isArray(value.health.newlyFlaky) &&
    Array.isArray(value.incidents) &&
    Array.isArray(value.flaky) &&
    Array.isArray(value.parked) &&
    isRecord(value.totals)
  );
}

/**
 * The report read from `file`, checked to have the shape this version writes.
 *
 * @throws When it does not, saying to build the report again.
 */
export function toHealthReport(value: unknown, file: string): HealthReport {
  if (!isHealthReport(value)) {
    throw new Error(
      `${file} is not a report this version of the tooling can read, perhaps one saved by an older version. Build it again with \`cli.ts report\`.`,
    );
  }
  return value;
}

/**
 * The number of runs `--window` asks for.
 *
 * @throws When it is not a positive whole number.
 */
export function parseWindow(value: string): number {
  if (!/^[1-9]\d*$/.test(value)) {
    throw new Error(`--window must be a positive whole number of runs, not "${value}"`);
  }
  return Number(value);
}

/**
 * The time `--now` names, as an ISO string.
 *
 * @throws When it is not a date.
 */
export function parseNow(value: string): string {
  const time = Date.parse(value);
  if (!/^\d{4}-\d{2}-\d{2}/.test(value) || Number.isNaN(time)) {
    throw new Error(`--now must be an ISO date such as 2026-01-05T08:00:00Z, not "${value}"`);
  }
  return new Date(time).toISOString();
}
