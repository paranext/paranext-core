import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  type GitHubGet,
  gitIn,
  readChanges,
  readDependencyChanges,
  readMovingDependencies,
  withPullRequests,
} from './changes';

const FIELD = '\u001f';
const RECORD = '\u001e';

/**
 * The real-repository test spawns git about twenty times, synchronously. That takes a second on an
 * idle machine and over ten when the whole suite runs at once, so it and its clean-up get a budget
 * of their own.
 */
const GIT_REPOSITORY_TIMEOUT_MS = 60_000;

describe('readChanges', () => {
  let directory: string | undefined;
  afterEach(() => {
    if (directory) fs.rmSync(directory, { recursive: true, force: true });
    directory = undefined;
  }, GIT_REPOSITORY_TIMEOUT_MS);

  it(
    'reads the main line of a real repository, a merge as one change with the files it brought',
    () => {
      directory = fs.mkdtempSync(path.join(os.tmpdir(), 'health-git-'));
      const root = directory;
      const git = gitIn(root);
      const run = (...args: string[]) =>
        git(
          '-c',
          'user.name=Test Author',
          '-c',
          'user.email=author@example.com',
          '-c',
          'commit.gpgsign=false',
          ...args,
        ).trim();
      const commit = (file: string, title: string) => {
        fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
        fs.writeFileSync(path.join(root, file), `${title}\n`);
        run('add', file);
        run('commit', '-q', '-m', title);
        return run('rev-parse', 'HEAD');
      };

      run('init', '-q', '-b', 'main');
      const base = commit('base.txt', 'Start');
      const first = commit('src/first.ts', 'First change (#1)');
      run('checkout', '-q', '-b', 'template-update');
      commit('extensions/a.json', 'Template: a');
      commit('extensions/b.json', 'Template: b');
      run('checkout', '-q', 'main');
      run('merge', '-q', '--no-ff', '-m', 'Merge template updates (#2)', 'template-update');
      const merge = run('rev-parse', 'HEAD');
      const last = commit('src/last.ts', 'Last change');

      const changes = readChanges(git, base, last);

      expect(changes.map((change) => change.sha)).toEqual([last, merge, first]);
      expect(changes.map((change) => change.title)).toEqual([
        'Last change',
        'Merge template updates (#2)',
        'First change (#1)',
      ]);
      expect(changes.map((change) => change.pullRequest)).toEqual([undefined, 2, 1]);
      expect(changes[0].files).toEqual(['src/last.ts']);
      expect([...changes[1].files].sort()).toEqual(['extensions/a.json', 'extensions/b.json']);
      expect(changes[2].files).toEqual(['src/first.ts']);
      expect(changes[0].authorName).toBe('Test Author');
    },
    GIT_REPOSITORY_TIMEOUT_MS,
  );

  it('parses each change with its files and the pull request its title names', () => {
    const output = [
      `${RECORD}sha2${FIELD}Ann Author${FIELD}Fix Find (#12)${FIELD}\n\nsrc/a.ts\nsrc/b.ts\n`,
      `${RECORD}sha1${FIELD}Ben${FIELD}Merge template updates${FIELD}\n\nextensions/x.json\n`,
      `${RECORD}sha0${FIELD}Cy${FIELD}Empty change (#9)${FIELD}\n`,
    ].join('\n');
    expect(readChanges(() => output, 'aaa', 'bbb')).toEqual([
      {
        sha: 'sha2',
        authorName: 'Ann Author',
        title: 'Fix Find (#12)',
        files: ['src/a.ts', 'src/b.ts'],
        pullRequest: 12,
      },
      {
        sha: 'sha1',
        authorName: 'Ben',
        title: 'Merge template updates',
        files: ['extensions/x.json'],
      },
      { sha: 'sha0', authorName: 'Cy', title: 'Empty change (#9)', files: [], pullRequest: 9 },
    ]);
  });

  it('reads nothing, without asking git, when both runs tested the same commit', () => {
    expect(
      readChanges(
        () => {
          throw new Error('git must not run');
        },
        'aaa',
        'aaa',
      ),
    ).toEqual([]);
  });
});

describe('withPullRequests', () => {
  it("adds the pull request and its author's login, and keeps a change the API cannot place", async () => {
    const get: GitHubGet = async (apiPath) =>
      apiPath === 'repos/o/r/commits/sha1/pulls'
        ? [{ number: 77, user: { login: 'ann' } }]
        : undefined;
    const changes = await withPullRequests(
      [
        { sha: 'sha1', title: 'One', files: [] },
        { sha: 'sha2', title: 'Two (#5)', files: [], pullRequest: 5 },
      ],
      'o/r',
      get,
      () => {},
    );
    expect(changes).toEqual([
      { sha: 'sha1', title: 'One', files: [], pullRequest: 77, authorLogin: 'ann' },
      { sha: 'sha2', title: 'Two (#5)', files: [], pullRequest: 5 },
    ]);
  });

  it('warns once, however many lookups fail, so a missing permission shows in the log', async () => {
    const warnings: string[] = [];
    const changes = await withPullRequests(
      [
        { sha: 'sha1', title: 'One', files: [] },
        { sha: 'sha2', title: 'Two', files: [] },
      ],
      'o/r',
      async () => undefined,
      (message) => warnings.push(message),
    );
    expect(changes).toHaveLength(2);
    expect(warnings).toEqual([expect.stringContaining('could not look up pull requests')]);
    expect(warnings[0]).toContain('authors will not be mentioned');
  });

  it('looks up at most 10 pull requests at once and keeps the order of the changes', async () => {
    let inFlight = 0;
    let mostInFlight = 0;
    const get: GitHubGet = async (apiPath) => {
      inFlight += 1;
      mostInFlight = Math.max(mostInFlight, inFlight);
      await new Promise((resolve) => {
        setTimeout(resolve, 1);
      });
      inFlight -= 1;
      return [{ number: Number(/commits\/sha(\d+)\//.exec(apiPath)?.[1]) }];
    };
    const input = Array.from({ length: 25 }, (_, index) => ({
      sha: `sha${index}`,
      title: `Change ${index}`,
      files: [],
    }));
    const changes = await withPullRequests(input, 'o/r', get, () => {});
    expect(mostInFlight).toBeGreaterThan(1);
    expect(mostInFlight).toBeLessThanOrEqual(10);
    expect(changes.map((change) => change.sha)).toEqual(input.map((change) => change.sha));
    expect(changes.map((change) => change.pullRequest)).toEqual(input.map((_, index) => index));
  });

  it('does not warn when every lookup is answered, even with no pull request', async () => {
    const warnings: string[] = [];
    await withPullRequests(
      [{ sha: 'sha1', title: 'One', files: [] }],
      'o/r',
      async () => [],
      (message) => warnings.push(message),
    );
    expect(warnings).toEqual([]);
  });
});

describe('readMovingDependencies', () => {
  let directory: string | undefined;
  afterEach(() => {
    if (directory) fs.rmSync(directory, { recursive: true, force: true });
    directory = undefined;
  });

  const withDevPackages = (repos: unknown[]) => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'health-'));
    fs.writeFileSync(path.join(directory, 'dev-packages.json'), JSON.stringify({ repos }));
    return directory;
  };

  it('lists a dependency built from a branch and leaves out one pinned to a commit', () => {
    const root = withDevPackages([
      { cloneUrl: 'https://github.com/paranext/scripture-editors.git', revision: 'platform-yalc' },
      { cloneUrl: 'https://github.com/paranext/pinned.git', revision: 'a'.repeat(40) },
    ]);
    expect(readMovingDependencies(root)).toEqual([
      { repository: 'paranext/scripture-editors', branch: 'platform-yalc' },
    ]);
  });

  it('lists nothing where there is no dev-packages.json', () => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'health-'));
    expect(readMovingDependencies(directory)).toEqual([]);
  });
});

describe('readDependencyChanges', () => {
  it('asks for the commits on the branch between the two runs and marks them as the dependency', async () => {
    const asked: string[] = [];
    const get: GitHubGet = async (apiPath) => {
      asked.push(apiPath);
      return [
        {
          sha: 'e1',
          commit: { message: 'Fix caret (#61)\n\nbody', author: { name: 'Ira' } },
          author: { login: 'ira' },
        },
      ];
    };
    const changes = await readDependencyChanges(
      { repository: 'paranext/scripture-editors', branch: 'platform-yalc' },
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      get,
    );
    expect(asked[0]).toContain('repos/paranext/scripture-editors/commits?sha=platform-yalc');
    expect(asked[0]).toContain('since=2026-01-01T00%3A00%3A00Z');
    expect(changes).toEqual([
      {
        sha: 'e1',
        title: 'Fix caret (#61)',
        files: [],
        repository: 'paranext/scripture-editors',
        pullRequest: 61,
        authorLogin: 'ira',
        authorName: 'Ira',
      },
    ]);
  });

  it('warns when a full page came back, since the list may be cut short', async () => {
    const commit = (index: number) => ({
      sha: `e${index}`,
      commit: { message: `Change ${index}` },
    });
    const warnings: string[] = [];
    const dependency = { repository: 'o/r', branch: 'b' };
    const full = await readDependencyChanges(
      dependency,
      'x',
      'y',
      async () => Array.from({ length: 100 }, (_, index) => commit(index)),
      (message) => warnings.push(message),
    );
    expect(full).toHaveLength(100);
    expect(warnings).toEqual([expect.stringContaining('o/r may be cut short')]);
    await readDependencyChanges(
      dependency,
      'x',
      'y',
      async () => [commit(1)],
      (message) => warnings.push(message),
    );
    expect(warnings).toHaveLength(1);
  });

  it('reads nothing when the request fails', async () => {
    expect(
      await readDependencyChanges(
        { repository: 'o/r', branch: 'b' },
        'x',
        'y',
        async () => undefined,
      ),
    ).toEqual([]);
  });
});
