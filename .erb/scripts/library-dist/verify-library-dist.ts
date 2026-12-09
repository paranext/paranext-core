/**
 * Rebuilds both libraries and fails when the build changes any file, that is, when the committed
 * build output is out of date. CI runs this same command. Runs under bare `node` with type
 * stripping.
 *
 * Library builds may write outside `dist/` (pbr's `build:themes` writes
 * `src/shared/data/themes.data.json`), and everything they write must be committed, so the
 * comparison covers the whole working tree rather than the `dist/` folders. Do not narrow it back
 * to `dist/`.
 *
 * Exits with `STALE_BUILD_OUTPUT_EXIT_CODE` only when the build changed files. A failed build or
 * comparison throws, which exits 1, so the check never tells the author to rebuild when the build
 * itself is broken.
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
// Explicit `.ts`: bare `node` does not resolve extensionless TypeScript files.
const {
  changedSnapshotPaths,
  DELETED_MARKER,
  splitNulTerminated,
  STALE_BUILD_OUTPUT_EXIT_CODE,
  staleDistInstructions,
  uncommittedBuildOutput,
} = require('./library-dist.util.ts');

const REPO_ROOT: string = path.resolve(__dirname, '..', '..', '..');

// `platform-bible-react` builds against `platform-bible-utils`, so the utils library builds first.
const BUILD_ORDER: string[] = ['lib/platform-bible-utils', 'lib/platform-bible-react'];

// Room for a long list of untracked files in a local working tree.
const MAX_BUFFER = 256 * 1024 * 1024;

function git(args: string, input?: string): string {
  return execSync(`git ${args}`, {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    input,
    maxBuffer: MAX_BUFFER,
  });
}

/**
 * Hashes every file git reports as modified, deleted or untracked (honoring `.gitignore`). Every
 * other file matches the commit. In CI the checkout is clean, so this is empty before the build;
 * locally it holds your own edits, which then count only if the build rewrites them.
 */
function snapshotChangedFiles(): Map<string, string> {
  const files: string[] = splitNulTerminated(git('ls-files -z -m -o --exclude-standard'));
  const existing: string[] = files.filter((file: string) =>
    fs.existsSync(path.join(REPO_ROOT, file)),
  );
  // `git hash-object` writes nothing to `.git`. It reads one path per line, so a path containing a
  // newline is not supported.
  const hashes: string[] =
    existing.length > 0
      ? git('hash-object --stdin-paths', existing.join('\n')).trim().split('\n')
      : [];
  const snapshot = new Map<string, string>(files.map((file: string) => [file, DELETED_MARKER]));
  existing.forEach((file: string, index: number) => snapshot.set(file, hashes[index]));
  return snapshot;
}

const before: Map<string, string> = snapshotChangedFiles();

// Only possible locally: in CI the checkout is clean.
const uncommitted: string[] = uncommittedBuildOutput([...before.keys()]);
if (uncommitted.length > 0) {
  console.warn(
    [
      'Warning: you have uncommitted build output. The build reproduces it, so this check can pass,',
      'but CI builds from your commit and will report it as stale. Commit these files:',
      ...uncommitted.map((file: string) => `  ${file}`),
      '',
    ].join('\n'),
  );
}

BUILD_ORDER.forEach((libraryDir) => {
  execSync('npm run build:basic', { cwd: path.join(REPO_ROOT, libraryDir), stdio: 'inherit' });
});

const changedFiles: string[] = changedSnapshotPaths(before, snapshotChangedFiles());

if (changedFiles.length > 0) {
  console.error(staleDistInstructions(changedFiles));
  process.exit(STALE_BUILD_OUTPUT_EXIT_CODE);
}
