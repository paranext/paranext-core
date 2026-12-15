/**
 * Reads the changes between two commits: from git for this repository, and from the GitHub API for
 * who merged them and for dependencies that are built from a moving branch.
 */
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { PULL_REQUEST_IN_TITLE, isRecord } from './format';
import { type Change } from './suspects';

const FIELD = '\u001f';
const RECORD = '\u001e';

/** Runs git in `repositoryRoot` and returns its output. */
export type Git = (...args: string[]) => string;

export const gitIn =
  (repositoryRoot: string): Git =>
  (...args) =>
    execFileSync('git', args, {
      cwd: repositoryRoot,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });

/**
 * The changes on the main line after `fromSha` up to and including `toSha`, newest first.
 *
 * Only the main line (`--first-parent`): a merge that brings in a side history, such as a template
 * update, is one change here, with every file it brought (`-m`), not one per commit of that
 * history.
 */
export function readChanges(git: Git, fromSha: string, toSha: string): Change[] {
  if (fromSha === toSha) return [];
  const output = git(
    'log',
    '--first-parent',
    '-m',
    '--name-only',
    `--format=${RECORD}%H${FIELD}%an${FIELD}%s${FIELD}`,
    `${fromSha}..${toSha}`,
  );
  return output
    .split(RECORD)
    .filter((record) => record.trim() !== '')
    .map((record) => {
      const [sha, authorName, title, fileList = ''] = record.split(FIELD);
      const pullRequest = PULL_REQUEST_IN_TITLE.exec(title)?.[1];
      return {
        sha,
        title,
        authorName,
        files: fileList.split('\n').filter((file) => file.trim() !== ''),
        ...(pullRequest ? { pullRequest: Number(pullRequest) } : {}),
      };
    });
}

/** Fetches a GitHub API path and returns the parsed JSON, or undefined when the request fails. */
export type GitHubGet = (apiPath: string) => Promise<unknown>;

export const gitHubGetWith =
  (token: string | undefined): GitHubGet =>
  async (apiPath) => {
    try {
      const response = await fetch(`https://api.github.com/${apiPath}`, {
        headers: {
          accept: 'application/vnd.github+json',
          'x-github-api-version': '2022-11-28',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!response.ok) return undefined;
      return await response.json();
    } catch {
      // No network, or a body that is not JSON: the same to a caller as a refused request
      return undefined;
    }
  };

const readString = (value: unknown, ...keys: string[]): string | undefined => {
  const found = keys.reduce<unknown>(
    (current, key) => (isRecord(current) ? current[key] : undefined),
    value,
  );
  return typeof found === 'string' ? found : undefined;
};

/** How many pull request lookups run at the same time. */
const LOOKUPS_AT_ONCE = 10;

/**
 * Adds to each change the pull request that merged it and its author's login. A change the API
 * cannot place keeps what its commit title says.
 */
export async function withPullRequests(
  changes: Change[],
  repository: string,
  get: GitHubGet,
  warn: (message: string) => void = (message) => process.stderr.write(`${message}\n`),
): Promise<Change[]> {
  let lookupFailed = false;
  const placeOne = async (change: Change): Promise<Change> => {
    const pulls = await get(`repos/${repository}/commits/${change.sha}/pulls`);
    // No answer at all (a refused request, a missing permission) is not "no pull request"
    if (pulls === undefined) lookupFailed = true;
    const pull = Array.isArray(pulls) ? pulls.find(isRecord) : undefined;
    if (!pull) return change;
    const authorLogin = readString(pull, 'user', 'login');
    return {
      ...change,
      ...(typeof pull.number === 'number' ? { pullRequest: pull.number } : {}),
      ...(authorLogin ? { authorLogin } : {}),
    };
  };
  // A wide range would otherwise fire one request per change at once and trip GitHub's rate limit
  const placed: Change[] = [];
  for (let start = 0; start < changes.length; start += LOOKUPS_AT_ONCE) {
    // Batches run one after the other on purpose
    // eslint-disable-next-line no-await-in-loop
    placed.push(
      ...(await Promise.all(changes.slice(start, start + LOOKUPS_AT_ONCE).map(placeOne))),
    );
  }
  if (lookupFailed) {
    warn(
      `could not look up pull requests of ${repository}: GitHub did not answer for at least one commit (a missing permission shows up this way); authors will not be mentioned`,
    );
  }
  return placed;
}

/**
 * A dependency that every build takes from the tip of a branch, so it changes without a commit
 * here.
 */
export interface MovingDependency {
  /** `owner/name` on GitHub. */
  repository: string;
  branch: string;
}

const DEPENDENCY_COMMITS_PER_PAGE = 100;
const GITHUB_CLONE_URL = /github\.com[/:]([^/]+\/[^/]+?)(?:\.git)?$/;
const FULL_SHA = /^[0-9a-f]{40}$/;

/** The dependencies `dev-packages.json` builds from a branch rather than from a fixed commit. */
export function readMovingDependencies(repositoryRoot: string): MovingDependency[] {
  const file = path.join(repositoryRoot, 'dev-packages.json');
  if (!fs.existsSync(file)) return [];
  const parsed: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
  const repos = isRecord(parsed) && Array.isArray(parsed.repos) ? parsed.repos : [];
  return repos.flatMap((repo) => {
    const repository = GITHUB_CLONE_URL.exec(readString(repo, 'cloneUrl') ?? '')?.[1];
    const branch = readString(repo, 'revision');
    return repository && branch && !FULL_SHA.test(branch) ? [{ repository, branch }] : [];
  });
}

/**
 * The commits that landed on a moving dependency's branch between two runs. Files are not read:
 * such a change ranks as a dependency change, whatever it touched.
 */
export async function readDependencyChanges(
  dependency: MovingDependency,
  since: string,
  until: string,
  get: GitHubGet,
  warn: (message: string) => void = (message) => process.stderr.write(`${message}\n`),
): Promise<Change[]> {
  const query = new URLSearchParams({
    sha: dependency.branch,
    since,
    until,
    per_page: String(DEPENDENCY_COMMITS_PER_PAGE),
  });
  const commits = await get(`repos/${dependency.repository}/commits?${query.toString()}`);
  if (!Array.isArray(commits)) return [];
  // The request reads one page and never asks for the next
  if (commits.length >= DEPENDENCY_COMMITS_PER_PAGE) {
    warn(
      `the list of changes in ${dependency.repository} may be cut short: GitHub returned ${DEPENDENCY_COMMITS_PER_PAGE} commits, the most one page holds`,
    );
  }
  return commits.filter(isRecord).flatMap((commit) => {
    const sha = readString(commit, 'sha');
    if (!sha) return [];
    const title = (readString(commit, 'commit', 'message') ?? '').split('\n')[0];
    const pullRequest = PULL_REQUEST_IN_TITLE.exec(title)?.[1];
    const authorLogin = readString(commit, 'author', 'login');
    const authorName = readString(commit, 'commit', 'author', 'name');
    return [
      {
        sha,
        title,
        files: [],
        repository: dependency.repository,
        ...(pullRequest ? { pullRequest: Number(pullRequest) } : {}),
        ...(authorLogin ? { authorLogin } : {}),
        ...(authorName ? { authorName } : {}),
      },
    ];
  });
}
