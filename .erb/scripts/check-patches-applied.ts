/**
 * Fails when an installed package does not carry its `patches/*.patch` change.
 *
 * Patch-package leaves a package that was patched with an older version of a changed patch as it
 * is, with no warning, so a developer keeps running stale code. The root `postinstall` runs this
 * right after `postinstall:build` (which runs `patch-package`), and it runs alone as `npm run
 * verify:patches` to check an existing install.
 *
 * Plain Node importing only the standard library, like `postinstall.ts`.
 */

const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
// Explicit `.ts`: bare `node` with type stripping does not resolve extensionless TypeScript.
const {
  findUnappliedPatches,
  packageNameFromPatchFile,
} = require('./check-patches-applied.util.ts');

function resolveRepoRoot(): string {
  const fallback: string = path.resolve(__dirname, '..', '..');
  const result = spawnSync('git', ['rev-parse', '--show-toplevel'], {
    cwd: fallback,
    encoding: 'utf8',
  });
  return result.status === 0 && result.stdout.trim()
    ? path.resolve(result.stdout.trim())
    : fallback;
}

/** Whether `node_modules/<package>` or its `@scope` folder is a symbolic link; absent is not. */
function isSymlinkedPackage(repoRoot: string, packageName: string): boolean {
  const parts = packageName.split('/');
  return parts.some((_part, index) => {
    try {
      return fs
        .lstatSync(path.join(repoRoot, 'node_modules', ...parts.slice(0, index + 1)))
        .isSymbolicLink();
    } catch {
      return false;
    }
  });
}

function main(): void {
  const repoRoot = resolveRepoRoot();
  const patchesDir = path.join(repoRoot, 'patches');
  if (!fs.existsSync(patchesDir)) return;
  const patchFiles: string[] = fs
    .readdirSync(patchesDir)
    .filter((file: string) => file.endsWith('.patch'))
    .sort();

  const { unapplied, gitMissing, skipped } = findUnappliedPatches(
    repoRoot,
    patchFiles,
    (args: string[], cwd: string) => spawnSync('git', args, { cwd, encoding: 'utf8' }),
    (packageName: string) => isSymlinkedPackage(repoRoot, packageName),
  );

  skipped.forEach((patchFile: string) => {
    console.warn(
      `patches/${patchFile} could not be checked because the folder of ${packageNameFromPatchFile(patchFile)} in node_modules is a symbolic link.`,
    );
  });

  if (gitMissing) {
    console.warn('git was not found, so the check that every patch is applied was skipped.');
    return;
  }
  if (unapplied.length === 0) return;

  console.error('\nAn installed package does not carry its patch:\n');
  unapplied.forEach((patchFile: string) => {
    const pkg = packageNameFromPatchFile(patchFile);
    console.error(
      `  node_modules/${pkg} does not match patches/${patchFile}. Move node_modules/${pkg} aside (or delete it), run \`npm install\`, then \`npm run build:dll\`.`,
    );
  });
  console.error('');
  process.exitCode = 1;
}

main();
