/**
 * Command line of the e2e health tooling. Each command reads files and writes files, so a workflow
 * can chain them and a developer can run any of them on downloaded data. No command changes
 * anything on GitHub: `issues` writes a plan, which the workflow's publishing job carries out.
 *
 *     tsx e2e-tests/health/cli.ts record --reports <dir> --out <history dir> [--shards <n>]
 *     tsx e2e-tests/health/cli.ts report --history <dir> --out <report.json>
 *     tsx e2e-tests/health/cli.ts issues --report <report.json> [--out <plan.json>]
 *     tsx e2e-tests/health/cli.ts board  --report <report.json> --out <dir>
 *     tsx e2e-tests/health/cli.ts digest --report <report.json> [--board-url <url>]
 *
 * Every command takes `--suite <name>` (default `e2e-nightly`).
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { type SubsetSources } from '../e2e-recommendations';
import { analyseSuite } from './analyse';
import { renderBoardHtml, renderBoardMarkdown } from './board';
import {
  type MovingDependency,
  gitHubGetWith,
  gitIn,
  readChanges,
  readDependencyChanges,
  readMovingDependencies,
  withPullRequests,
} from './changes';
import { readOptions, selectHistory, toExistingIssues } from './cli-support';
import { renderDigest } from './digest';
import { type PlaywrightReport, toRunRecord } from './ingest';
import {
  type ExistingIssue,
  FLAKY_LABEL,
  INCIDENT_LABEL,
  type IssueAction,
  planIssues,
} from './issues';
import { type HealthReport, buildReport } from './report';

const REPOSITORY_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DEFAULT_SUITE = 'e2e-nightly';
const ISSUES_PER_PAGE = 100;

function required(options: Record<string, string>, name: string): string {
  const value = options[name];
  if (!value) throw new Error(`Missing --${name}`);
  return value;
}

function requiredEnvironment(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Environment variable ${name} is not set`);
  return value;
}

const readJson = (file: string): unknown => JSON.parse(fs.readFileSync(file, 'utf8'));

/** Every file named `e2e-results.json` under `directory`, at any depth. */
function findReports(directory: string): string[] {
  if (!fs.existsSync(directory)) return [];
  return fs
    .readdirSync(directory, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name === 'e2e-results.json')
    .map((entry) => path.join(entry.parentPath, entry.name));
}

/**
 * Writes the run record of the reports under `--reports`. The run's identity comes from the
 * environment a GitHub Actions job provides; `HEALTH_*` variables override it, for a job that
 * records another run than its own (one triggered by that run's completion).
 *
 * A run with no report at all (cancelled, or failed before any part ran its specs) is not recorded:
 * it says nothing about any test.
 */
function record(options: Record<string, string>): void {
  const reportFiles = findReports(required(options, 'reports'));
  if (reportFiles.length === 0) {
    process.stdout.write('No per-test results found: nothing recorded\n');
    return;
  }
  // The reports are Playwright's own output; only the fields `ingest.ts` reads are relied on
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  const reports = reportFiles.map((file) => readJson(file) as PlaywrightReport);
  const repository = process.env.HEALTH_REPOSITORY ?? requiredEnvironment('GITHUB_REPOSITORY');
  const runId = Number(process.env.HEALTH_RUN_ID ?? requiredEnvironment('GITHUB_RUN_ID'));
  const runAttempt = Number(process.env.HEALTH_RUN_ATTEMPT ?? process.env.GITHUB_RUN_ATTEMPT ?? 1);
  const run = toRunRecord(
    reports,
    {
      suite: options.suite ?? DEFAULT_SUITE,
      repository,
      runId,
      runAttempt,
      runUrl: `https://github.com/${repository}/actions/runs/${runId}`,
      event: process.env.HEALTH_EVENT ?? requiredEnvironment('GITHUB_EVENT_NAME'),
      branch: process.env.HEALTH_BRANCH ?? requiredEnvironment('GITHUB_REF_NAME'),
      sha: process.env.HEALTH_SHA ?? requiredEnvironment('GITHUB_SHA'),
      startedAt: process.env.HEALTH_STARTED_AT ?? new Date().toISOString(),
    },
    Number(options.shards ?? 1),
  );
  const outDirectory = required(options, 'out');
  fs.mkdirSync(outDirectory, { recursive: true });
  const file = path.join(outDirectory, `${run.suite}-${run.runId}-${run.runAttempt}.json`);
  fs.writeFileSync(file, `${JSON.stringify(run)}\n`);
  process.stdout.write(
    `Recorded ${Object.keys(run.tests).length} tests from ${reports.length} report(s), parts ${run.shardsReported.join(',')} of ${run.shardCount}: ${file}\n`,
  );
}

/** The moving dependencies, or none when `dev-packages.json` cannot be read: suspects still rank. */
function readMovingDependenciesSafely(): MovingDependency[] {
  try {
    return readMovingDependencies(REPOSITORY_ROOT);
  } catch (error) {
    process.stderr.write(
      `dev-packages.json could not be read, so dependency changes are not listed: ${String(error)}\n`,
    );
    return [];
  }
}

async function report(options: Record<string, string>): Promise<void> {
  const suite = options.suite ?? DEFAULT_SUITE;
  const historyDirectory = required(options, 'history');
  const history = selectHistory(
    fs
      .readdirSync(historyDirectory)
      .filter((name) => name.endsWith('.json'))
      .map((name) => {
        try {
          return readJson(path.join(historyDirectory, name));
        } catch {
          // One damaged record must not stop the report on all the others
          process.stdout.write(
            `::warning title=E2E health record skipped::${name} in the history is not valid JSON and was left out\n`,
          );
          return undefined;
        }
      }),
    suite,
    options.branch ?? 'main',
  );
  if (history.length === 0) throw new Error(`No ${suite} runs in ${historyDirectory}`);
  const health = analyseSuite(history, options.window ? { window: Number(options.window) } : {});
  // The map is checked against its type by `e2e-recommendations.test.ts`
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  const sources = readJson(
    path.join(REPOSITORY_ROOT, 'e2e-tests/tests/isolated/subset-sources.json'),
  ) as SubsetSources;
  const git = gitIn(options['repository-root'] ?? REPOSITORY_ROOT);
  const get = gitHubGetWith(process.env.GITHUB_TOKEN);
  const dependencies = readMovingDependenciesSafely();
  const built = await buildReport(
    health,
    sources,
    async (before, after) => {
      const own = await withPullRequests(
        readChanges(git, before.sha, after.sha),
        health.repository,
        get,
      );
      const fromDependencies = await Promise.all(
        dependencies.map((dependency) =>
          readDependencyChanges(dependency, before.startedAt, after.startedAt, get),
        ),
      );
      return [...own, ...fromDependencies.flat()];
    },
    options.now ?? new Date().toISOString(),
  );
  fs.writeFileSync(required(options, 'out'), `${JSON.stringify(built, undefined, 2)}\n`);
  built.incidents
    .filter((incident) => incident.rangeError)
    .forEach((incident) =>
      process.stderr.write(
        `Range of group ${incident.id} could not be read: ${incident.rangeError}\n`,
      ),
    );
  process.stdout.write(
    `${suite}: ${built.totals.passing} passing, ${built.totals.failing} failing in ${built.incidents.length} group(s), ${built.totals.flaky} flaky, ${built.totals.parked} parked\n`,
  );
}

const readReport = (options: Record<string, string>) =>
  // A report file is this tooling's own output
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  readJson(required(options, 'report')) as HealthReport;

/** Every issue, open or closed, that carries one of the tooling's labels. */
async function readLabelledIssues(repository: string, token: string): Promise<ExistingIssue[]> {
  const get = gitHubGetWith(token);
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

function describe(action: IssueAction): string {
  switch (action.kind) {
    case 'create':
      return `CREATE [${action.labels.join(', ')}] ${action.title}\n\n${action.body}`;
    case 'update':
      return `UPDATE #${action.number}\n\n${action.body}`;
    default:
      return `CLOSE #${action.number}\n\n${action.comment}`;
  }
}

/**
 * Prints the issue changes the report calls for and, with `--out`, writes them as JSON for the
 * workflow to carry out. Without `GITHUB_TOKEN` it plans as if no issue existed yet, which is what
 * a look at the tooling's output on a developer machine wants.
 */
async function issues(options: Record<string, string>): Promise<void> {
  const built = readReport(options);
  const { repository } = built.health;
  const token = process.env.GITHUB_TOKEN;
  const actions = planIssues(built, token ? await readLabelledIssues(repository, token) : []);
  if (options.out) fs.writeFileSync(options.out, `${JSON.stringify(actions, undefined, 2)}\n`);
  const divider = `\n${'='.repeat(78)}\n`;
  process.stdout.write(
    `${actions.length} issue change(s) for ${repository}${token ? '' : ' (no token: planned as if no issue existed)'}${divider}`,
  );
  actions.forEach((action) => process.stdout.write(`${describe(action)}${divider}`));
}

function board(options: Record<string, string>): void {
  const built = readReport(options);
  const data = { generatedAt: built.generatedAt, suites: [built] };
  const outDirectory = required(options, 'out');
  fs.mkdirSync(outDirectory, { recursive: true });
  fs.writeFileSync(path.join(outDirectory, 'index.html'), renderBoardHtml(data));
  fs.writeFileSync(path.join(outDirectory, 'README.md'), renderBoardMarkdown(data));
  process.stdout.write(`Wrote index.html and README.md to ${outDirectory}\n`);
}

async function main(): Promise<void> {
  const [command, ...rest] = process.argv.slice(2);
  const options = readOptions(rest);
  switch (command) {
    case 'record':
      record(options);
      break;
    case 'report':
      await report(options);
      break;
    case 'issues':
      await issues(options);
      break;
    case 'board':
      board(options);
      break;
    case 'digest':
      process.stdout.write(`${renderDigest(readReport(options), options['board-url'])}\n`);
      break;
    default:
      throw new Error(`Unknown command "${command ?? ''}"; see the top of e2e-tests/health/cli.ts`);
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
