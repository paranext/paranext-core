// @vitest-environment node

import {
  buildStatus,
  hasLibraryChanges,
  isLibraryPath,
  isTargetForRun,
  NO_RESULT_DESCRIPTION,
  noResultFailureDescription,
  splitNulTerminated,
  uncommittedBuildOutput,
  changedSnapshotPaths,
  DELETED_MARKER,
  parseTarget,
  PLACEHOLDER_DESCRIPTION,
  selectLibraryPullRequests,
  shouldReportResult,
  staleDistInstructions,
  STATUS_CONTEXT,
  SUPERSEDED_DESCRIPTION,
  UNREADABLE_RESULT_DESCRIPTION,
} from './library-dist.util';

const SHA_A = 'a'.repeat(40);
const SHA_B = 'b'.repeat(40);

describe('isLibraryPath', () => {
  it.each([
    'lib/platform-bible-react/src/index.ts',
    'lib/platform-bible-utils/vite.config.ts',
    'lib/platform-bible-react/dist/index.js',
    'package-lock.json',
    'package.json',
    'tsconfig.json',
    'dev-packages.json',
    '.gitignore',
    '.gitattributes',
    '.github/workflows/library-dist-check.yml',
    '.erb/scripts/library-dist/verify-library-dist.ts',
    '.erb/scripts/postinstall.ts',
    '.erb/scripts/stage-dev-packages.ts',
    '.erb/scripts/stage-dev-packages.util.ts',
    'patches/rc-dock+3.3.2.patch',
    'src/shared/data/themes.data.json',
  ])('treats %s as a library path', (filePath) => expect(isLibraryPath(filePath)).toBe(true));

  it.each([
    'src/renderer/index.tsx',
    'lib/papi-dts/papi.d.ts',
    'lib/platform-bible-react-extra/file.ts',
    'extensions/package-lock.json',
    'extensions/package.json',
    'lib/papi-dts/package.json',
    'extensions/tsconfig.json',
    '.github/workflows/library-dist-report.yml',
    '.github/workflows/library-dist-recheck.yml',
    '.erb/scripts/library-dist-other/a.ts',
    'extensions/.gitignore',
    'src/patches/a.patch',
  ])('does not treat %s as a library path', (filePath) =>
    expect(isLibraryPath(filePath)).toBe(false),
  );
});

describe('hasLibraryChanges', () => {
  it('is true when any path is a library path', () =>
    expect(hasLibraryChanges(['README.md', 'lib/platform-bible-utils/src/a.ts'])).toBe(true));
  it('is false for no paths', () => expect(hasLibraryChanges([])).toBe(false));
});

describe('selectLibraryPullRequests', () => {
  it('keeps only pull requests that touch a library', () => {
    const library = {
      number: 1,
      headRefOid: SHA_A,
      files: [{ path: 'lib/platform-bible-react/src/a.tsx' }],
    };
    const other = { number: 2, headRefOid: SHA_B, files: [{ path: 'src/main/main.ts' }] };
    expect(selectLibraryPullRequests([library, other])).toEqual([library]);
  });

  it('keeps a pull request whose file list is truncated at 100 files', () => {
    const truncated = {
      number: 3,
      headRefOid: SHA_A,
      files: Array.from({ length: 100 }, (_, i) => ({ path: `src/f${i}.ts` })),
    };
    expect(selectLibraryPullRequests([truncated])).toEqual([truncated]);
  });

  it('decides a pull request with a complete file list of 100 or more files by its files', () => {
    const files = Array.from({ length: 227 }, (_, i) => ({ path: `src/f${i}.ts` }));
    const other = { number: 4, headRefOid: SHA_A, files, filesComplete: true };
    const library = {
      number: 5,
      headRefOid: SHA_B,
      files: [...files, { path: 'lib/platform-bible-utils/src/a.ts' }],
      filesComplete: true,
    };
    expect(selectLibraryPullRequests([other, library])).toEqual([library]);
  });
});

describe('parseTarget', () => {
  it('reads a pull request target', () =>
    expect(
      parseTarget(JSON.stringify({ pr: 12, sha: SHA_A, attempt: 2, description: 'ok' })),
    ).toEqual({
      pr: 12,
      sha: SHA_A,
      attempt: 2,
      description: 'ok',
    }));

  it('reads a branch target without a pull request', () =>
    expect(parseTarget(JSON.stringify({ sha: SHA_A, attempt: 1, description: 'ok' }))).toEqual({
      sha: SHA_A,
      attempt: 1,
      description: 'ok',
    }));

  it.each([
    ['not JSON', '{'],
    ['a short sha', JSON.stringify({ sha: 'abc', attempt: 1, description: '' })],
    [
      'a non-numeric pr',
      JSON.stringify({ pr: '12; rm -rf /', sha: SHA_A, attempt: 1, description: '' }),
    ],
    ['a missing sha', JSON.stringify({ pr: 12, attempt: 1, description: '' })],
    ['a missing attempt', JSON.stringify({ pr: 12, sha: SHA_A, description: '' })],
    ['a non-numeric attempt', JSON.stringify({ sha: SHA_A, attempt: '1', description: '' })],
    ['a zero attempt', JSON.stringify({ sha: SHA_A, attempt: 0, description: '' })],
  ])('rejects %s', (_, json) => expect(parseTarget(json)).toBeUndefined());
});

describe('shouldReportResult', () => {
  it('reports when the checked commit is still the head', () =>
    expect(shouldReportResult(SHA_A, SHA_A)).toBe(true));
  it('discards a result for a superseded commit', () =>
    expect(shouldReportResult(SHA_A, SHA_B)).toBe(false));
});

describe('isTargetForRun', () => {
  const push = { sha: SHA_A, attempt: 1, description: 'x' };
  const pull = { pr: 7, sha: SHA_A, attempt: 1, description: 'x' };

  it('accepts a push target for the run commit without a pull request', () =>
    expect(isTargetForRun(push, 'push', SHA_A, 1)).toBe(true));
  it('rejects a push target with a pull request number', () =>
    expect(isTargetForRun(pull, 'push', SHA_A, 1)).toBe(false));
  it('rejects a push target for another commit', () =>
    expect(isTargetForRun(push, 'push', SHA_B, 1)).toBe(false));
  it('accepts a pull request target for the run head commit', () =>
    expect(isTargetForRun(pull, 'pull_request', SHA_A, 1)).toBe(true));
  it('rejects a pull request target without a pull request number', () =>
    expect(isTargetForRun(push, 'pull_request', SHA_A, 1)).toBe(false));
  it('rejects a pull request target for another commit', () =>
    expect(isTargetForRun(pull, 'pull_request', SHA_B, 1)).toBe(false));
  it('rejects a target written by a later attempt of the run', () =>
    expect(isTargetForRun({ ...pull, attempt: 2 }, 'pull_request', SHA_A, 1)).toBe(false));
  it('rejects a target left by an earlier attempt of the run', () =>
    expect(isTargetForRun(push, 'push', SHA_A, 2)).toBe(false));
  it('rejects a manual run target', () =>
    expect(isTargetForRun(pull, 'workflow_dispatch', SHA_A, 1)).toBe(false));
  it('rejects any other event', () =>
    expect(isTargetForRun(pull, 'schedule', SHA_A, 1)).toBe(false));
});

describe('noResultFailureDescription', () => {
  const target = { pr: 7, sha: SHA_A, attempt: 2, description: 'x' };

  it('describes a failed run that left no target', () =>
    expect(noResultFailureDescription(undefined, 'pull_request', SHA_A, 2, 'startup_failure')).toBe(
      NO_RESULT_DESCRIPTION,
    ));
  it("describes a failed run that left only an earlier attempt's target", () =>
    expect(noResultFailureDescription(target, 'pull_request', SHA_A, 3, 'failure')).toBe(
      NO_RESULT_DESCRIPTION,
    ));
  it('describes a successful run whose target could not be read', () =>
    expect(noResultFailureDescription(undefined, 'pull_request', SHA_A, 2, 'success')).toBe(
      UNREADABLE_RESULT_DESCRIPTION,
    ));
  it("describes a successful run that left only an earlier attempt's target", () =>
    expect(noResultFailureDescription(target, 'pull_request', SHA_A, 3, 'success')).toBe(
      UNREADABLE_RESULT_DESCRIPTION,
    ));
  it('is undefined when a failed run left its own target', () =>
    expect(
      noResultFailureDescription(target, 'pull_request', SHA_A, 2, 'failure'),
    ).toBeUndefined());
  it('is undefined when a successful run left its own target', () =>
    expect(
      noResultFailureDescription(target, 'pull_request', SHA_A, 2, 'success'),
    ).toBeUndefined());
});

describe('buildStatus', () => {
  it('maps a successful run to success', () =>
    expect(buildStatus('success', 'dist is current', 'https://x')).toEqual({
      state: 'success',
      context: STATUS_CONTEXT,
      description: 'dist is current',
      target_url: 'https://x',
    }));

  it.each(['failure', 'timed_out', 'startup_failure', 'action_required'])(
    'maps %s to failure',
    (conclusion) => expect(buildStatus(conclusion, 'x', 'https://x').state).toBe('failure'),
  );

  it('replaces the placeholder on a failed run that never wrote a description', () =>
    expect(buildStatus('failure', PLACEHOLDER_DESCRIPTION, 'https://x').description).toBe(
      'Check failed unexpectedly; see the run log',
    ));

  it('never posts success for a run that never wrote a description', () =>
    expect(buildStatus('success', PLACEHOLDER_DESCRIPTION, 'https://x')).toMatchObject({
      state: 'failure',
      description: 'Check ended without a result; re-run the check',
    }));

  it.each(['success', 'failure'])(
    'fails a %s run that was superseded, since it checked nothing',
    (conclusion) =>
      expect(buildStatus(conclusion, SUPERSEDED_DESCRIPTION, 'https://x')).toMatchObject({
        state: 'failure',
        description: 'Check skipped because the pull request had moved on; re-run the check',
      }),
  );

  it('truncates the description to 140 characters', () =>
    expect(buildStatus('failure', 'x'.repeat(200), 'https://x').description).toHaveLength(140));
});

describe('staleDistInstructions', () => {
  it('names the changed files and the commands to run', () => {
    const text = staleDistInstructions(['lib/platform-bible-react/dist/index.js']);
    expect(text).toContain('lib/platform-bible-react/dist/index.js');
    expect(text).toContain('npm run build:pbu');
    expect(text).toContain('npm run build:pbr');
  });

  it('points at an operating system difference when a rebuild does not help', () =>
    expect(staleDistInstructions(['lib/platform-bible-react/dist/index.js'])).toContain(
      'library-dist-determinism.yml',
    ));

  it('says how to start a determinism run', () =>
    expect(staleDistInstructions(['lib/platform-bible-react/dist/index.js'])).toContain(
      'Actions → Library dist determinism → Run workflow',
    ));
});

describe('splitNulTerminated', () => {
  it('returns nothing for empty output', () => expect(splitNulTerminated('')).toEqual([]));

  it('keeps paths with spaces and non-ASCII characters as written', () =>
    expect(splitNulTerminated('lib/a b.js\0src/café.json\0')).toEqual([
      'lib/a b.js',
      'src/café.json',
    ]));
});

describe('changedSnapshotPaths', () => {
  it('reports nothing when the build changed nothing', () =>
    expect(
      changedSnapshotPaths(new Map([['notes.txt', 'h1']]), new Map([['notes.txt', 'h1']])),
    ).toEqual([]));

  it('reports a file the build changed or created, inside dist or not', () =>
    expect(
      changedSnapshotPaths(
        new Map(),
        new Map([
          ['src/shared/data/themes.data.json', 'h2'],
          ['lib/platform-bible-react/dist/new.js', 'h3'],
        ]),
      ),
    ).toEqual(['lib/platform-bible-react/dist/new.js', 'src/shared/data/themes.data.json']));

  it('reports a file that was already changed and that the build rewrote differently', () =>
    expect(
      changedSnapshotPaths(
        new Map([['src/shared/data/themes.data.json', 'mine']]),
        new Map([['src/shared/data/themes.data.json', 'built']]),
      ),
    ).toEqual(['src/shared/data/themes.data.json']));

  it('reports a changed file that the build rewrote back to the committed content', () =>
    expect(
      changedSnapshotPaths(new Map([['src/shared/data/themes.data.json', 'mine']]), new Map()),
    ).toEqual(['src/shared/data/themes.data.json']));

  it('reports a file the build deleted', () =>
    expect(
      changedSnapshotPaths(
        new Map(),
        new Map([['lib/platform-bible-react/dist/old.js', DELETED_MARKER]]),
      ),
    ).toEqual(['lib/platform-bible-react/dist/old.js']));

  it('ignores an unrelated edit the build did not touch', () =>
    expect(
      changedSnapshotPaths(
        new Map([['src/main/main.ts', 'mine']]),
        new Map([
          ['src/main/main.ts', 'mine'],
          ['lib/platform-bible-react/dist/index.js', 'built'],
        ]),
      ),
    ).toEqual(['lib/platform-bible-react/dist/index.js']));
});

describe('uncommittedBuildOutput', () => {
  it('lists uncommitted files under either dist/ and the generated themes file', () =>
    expect(
      uncommittedBuildOutput([
        'lib/platform-bible-react/dist/index.js',
        'src/main/main.ts',
        'lib/platform-bible-utils/dist/index.d.ts',
        'src/shared/data/themes.data.json',
        'lib/platform-bible-react/src/index.ts',
      ]),
    ).toEqual([
      'lib/platform-bible-react/dist/index.js',
      'lib/platform-bible-utils/dist/index.d.ts',
      'src/shared/data/themes.data.json',
    ]));

  it('lists nothing when only other files are uncommitted', () =>
    expect(
      uncommittedBuildOutput(['src/main/main.ts', 'lib/platform-bible-react/distro.ts']),
    ).toEqual([]));
});
