/**
 * Command line of the e2e health tooling. Each command reads files and writes files, so a workflow
 * can chain them and a developer can run any of them on downloaded data.
 *
 *     tsx e2e-tests/health/cli.ts record  --reports <dir> --out <history dir> [--suite <name>]
 *     tsx e2e-tests/health/cli.ts report  --history <dir> --out <report.json> [--suite <name>]
 *     tsx e2e-tests/health/cli.ts issues  --report <report.json> [--apply]
 *     tsx e2e-tests/health/cli.ts board   --report <report.json> --out <dir> [--repositories <json>]
 *     tsx e2e-tests/health/cli.ts digest  --report <report.json> [--board-url <url>]
 *
 * `issues` only prints what it would do unless `--apply` is given.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { type SubsetSources } from '../e2e-recommendations';
import { analyseSuite } from './analyse';
import {
  type BoardData,
  type RepositoryStatus,
  renderBoardHtml,
  renderBoardMarkdown,
} from './board';
import {
  gitHubGetWith,
  gitIn,
  readChanges,
  readDependencyChanges,
  readMovingDependencies,
  withPullRequests,
} from './changes';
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
import { type RunRecord } from './run-record';

const REPOSITORY_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DEFAULT_SUITE = 'e2e-nightly';

function readOptions(args: string[]): Record<string, string> {
  const options: Record<string, string> = {};
  for (let index = 0; index < args.length; index += 1) {
    const name = args[index];
    if (!name.startsWith('--')) throw new Error(`Unexpected argument: ${name}`);
    const value = args[index + 1];
    if (value === undefined || value.startsWith('--')) options[name.slice(2)] = 'true';
    else {
      options[name.slice(2)] = value;
      index += 1;
    }
  }
  return options;
}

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
  return fs
    .readdirSync(directory, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name === 'e2e-results.json')
    .map((entry) => path.join(entry.parentPath, entry.name));
}

/**
 * Writes the run record of the reports under `--reports`. The run's identity comes from the
 * environment a GitHub Actions job provides; `HEALTH_*` variables override it, for a job that
 * records another run than its own (one triggered by that run's completion).
 */
function record(options: Record<string, string>): void {
  const reportFiles = findReports(required(options, 'reports'));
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
    `Recorded ${Object.keys(run.tests).length} tests from ${reports.length} report(s), parts ${run.shardsReported.join(',') || 'none'} of ${run.shardCount}: ${file}\n`,
  );
}

function readHistory(directory: string, suite: string, branch: string): RunRecord[] {
  return (
    fs
      .readdirSync(directory)
      .filter((name) => name.endsWith('.json'))
      // The history directory holds only records this tooling wrote
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      .map((name) => readJson(path.join(directory, name)) as RunRecord)
      .filter((run) => run.schema === 1 && run.suite === suite && run.branch === branch)
  );
}

async function report(options: Record<string, string>): Promise<void> {
  const suite = options.suite ?? DEFAULT_SUITE;
  const history = readHistory(required(options, 'history'), suite, options.branch ?? 'main');
  if (history.length === 0) throw new Error(`No ${suite} runs in ${options.history}`);
  const health = analyseSuite(history, options.window ? { window: Number(options.window) } : {});
  // The map is checked against its type by `e2e-recommendations.test.ts`
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  const sources = readJson(
    path.join(REPOSITORY_ROOT, 'e2e-tests/tests/isolated/subset-sources.json'),
  ) as SubsetSources;
  const git = gitIn(options['repository-root'] ?? REPOSITORY_ROOT);
  const get = gitHubGetWith(process.env.GITHUB_TOKEN);
  const dependencies = readMovingDependencies(REPOSITORY_ROOT);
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
  process.stdout.write(
    `${suite}: ${built.totals.passing} passing, ${built.totals.failing} failing in ${built.incidents.length} group(s), ${built.totals.flaky} flaky, ${built.totals.parked} parked\n`,
  );
}

const readReport = (options: Record<string, string>) =>
  // A report file is this tooling's own output
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  readJson(required(options, 'report')) as HealthReport;

async function gitHub(
  method: string,
  apiPath: string,
  body?: unknown,
): Promise<{ ok: boolean; status: number; json: unknown }> {
  const response = await fetch(`https://api.github.com/${apiPath}`, {
    method,
    headers: {
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      authorization: `Bearer ${requiredEnvironment('GITHUB_TOKEN')}`,
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return {
    ok: response.ok,
    status: response.status,
    json: await response.json().catch(() => undefined),
  };
}

async function readOpenIssues(repository: string): Promise<ExistingIssue[]> {
  const openIssues: ExistingIssue[] = [];
  // Two labels, so two listings: the API's `labels` filter means "all of", not "any of"
  // eslint-disable-next-line no-restricted-syntax
  for (const label of [INCIDENT_LABEL, FLAKY_LABEL]) {
    for (let page = 1; ; page += 1) {
      // Pages are read in order: the loop ends on the first short page
      // eslint-disable-next-line no-await-in-loop
      const result = await gitHub(
        'GET',
        `repos/${repository}/issues?state=open&labels=${label}&per_page=100&page=${page}`,
      );
      if (!result.ok || !Array.isArray(result.json)) {
        throw new Error(`Could not list ${label} issues of ${repository}: HTTP ${result.status}`);
      }
      result.json.forEach((issue) => {
        if (typeof issue?.number === 'number' && !issue.pull_request) {
          openIssues.push({
            number: issue.number,
            title: issue.title ?? '',
            body: issue.body ?? '',
          });
        }
      });
      if (result.json.length < 100) break;
    }
  }
  return openIssues;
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

async function apply(action: IssueAction, repository: string): Promise<void> {
  const base = `repos/${repository}/issues`;
  let results: { ok: boolean; status: number }[];
  if (action.kind === 'create') {
    results = [
      await gitHub('POST', base, { title: action.title, body: action.body, labels: action.labels }),
    ];
  } else if (action.kind === 'update') {
    results = [await gitHub('PATCH', `${base}/${action.number}`, { body: action.body })];
  } else {
    results = [
      await gitHub('POST', `${base}/${action.number}/comments`, { body: action.comment }),
      await gitHub('PATCH', `${base}/${action.number}`, {
        state: 'closed',
        state_reason: 'completed',
      }),
    ];
  }
  const failed = results.find((result) => !result.ok);
  if (failed) throw new Error(`GitHub refused to ${action.kind} an issue: HTTP ${failed.status}`);
}

async function issues(options: Record<string, string>): Promise<void> {
  const built = readReport(options);
  const { repository } = built.health;
  const isApplying = options.apply === 'true';
  // Without a token a dry run still shows every issue the report calls for, as if none existed
  const existing = process.env.GITHUB_TOKEN ? await readOpenIssues(repository) : [];
  const actions = planIssues(built, existing);
  const divider = `\n${'='.repeat(78)}\n`;
  process.stdout.write(
    `${actions.length} issue change(s) for ${repository}${isApplying ? '' : ' (dry run: nothing is sent)'}${divider}`,
  );
  // One at a time, so a refusal stops before the rest is sent
  // eslint-disable-next-line no-restricted-syntax
  for (const action of actions) {
    process.stdout.write(`${describe(action)}${divider}`);
    // Still one at a time, for the same reason
    // eslint-disable-next-line no-await-in-loop
    if (isApplying) await apply(action, repository);
  }
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;
/** A repository nobody pushed to for this long is left off the board. */
const ACTIVE_WITHIN_DAYS = 120;

/**
 * Writes the newest result of each workflow on the default branch of every active repository of
 * `--org`. `--notes` names a JSON object from repository name to a few words on what its tests
 * cover; it is kept outside this repository, since it names private repositories.
 */
async function repositories(options: Record<string, string>): Promise<void> {
  const org = required(options, 'org');
  const get = gitHubGetWith(requiredEnvironment('GITHUB_TOKEN'));
  // A hand-kept object of strings
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  const notes = (options.notes ? readJson(options.notes) : {}) as Record<string, string>;
  const listed = await get(`orgs/${org}/repos?per_page=100&type=all`);
  if (!Array.isArray(listed)) throw new Error(`Could not list the repositories of ${org}`);
  const now = Date.parse(options.now ?? new Date().toISOString());
  const active = listed.filter(
    (repo) =>
      !repo.archived &&
      !repo.fork &&
      now - Date.parse(repo.pushed_at ?? '') < ACTIVE_WITHIN_DAYS * MS_PER_DAY,
  );
  const statuses: RepositoryStatus[] = await Promise.all(
    active.map(async (repo): Promise<RepositoryStatus> => {
      const runs = await get(
        `repos/${repo.full_name}/actions/runs?branch=${encodeURIComponent(repo.default_branch)}&per_page=50&exclude_pull_requests=true`,
      );
      const workflowRuns: unknown[] =
        typeof runs === 'object' &&
        runs &&
        'workflow_runs' in runs &&
        Array.isArray(runs.workflow_runs)
          ? runs.workflow_runs
          : [];
      const newestByName = new Map<string, RepositoryStatus['workflows'][number]>();
      workflowRuns.forEach((run) => {
        if (typeof run !== 'object' || !run) return;
        const {
          name,
          path: workflowFile,
          event,
          conclusion,
          html_url: url,
          created_at: ranAt,
        } = Object.fromEntries(Object.entries(run));
        // Keyed by workflow file: a workflow whose name is built per run would otherwise show once
        // per name. Runs come newest first, so the first one seen per workflow is the newest.
        if (typeof name !== 'string' || typeof workflowFile !== 'string') return;
        if (newestByName.has(workflowFile)) return;
        if (event !== 'push' && event !== 'schedule' && event !== 'workflow_dispatch') return;
        newestByName.set(workflowFile, {
          name,
          ...(typeof conclusion === 'string' ? { conclusion } : {}),
          url: String(url),
          ranAt: String(ranAt),
        });
      });
      return {
        repository: repo.full_name,
        isPrivate: !!repo.private,
        workflows: [...newestByName.values()].sort((a, b) => a.name.localeCompare(b.name)),
        ...(notes[repo.name] ? { tests: notes[repo.name] } : {}),
      };
    }),
  );
  statuses.sort((a, b) => a.repository.localeCompare(b.repository));
  fs.writeFileSync(required(options, 'out'), `${JSON.stringify(statuses, undefined, 2)}\n`);
  process.stdout.write(`Read ${statuses.length} active repositories of ${org}\n`);
}

function board(options: Record<string, string>): void {
  const built = readReport(options);
  const repositoryStatuses = options.repositories
    ? // Written by the workflow step that queries the API, in the shape `board.ts` declares
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      (readJson(options.repositories) as RepositoryStatus[])
    : [];
  const data: BoardData = {
    generatedAt: built.generatedAt,
    suites: [built],
    repositories: repositoryStatuses,
  };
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
    case 'repositories':
      await repositories(options);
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
