/**
 * Pure core of `check-patches-applied.ts`, also loaded by `.erb/configs/webpack.paths.ts`. Plain
 * TypeScript with no imports so it loads under bare `node` (type stripping) during an install,
 * where only the standard library is safe, and through Node's own `require` when Vitest loads the
 * webpack paths.
 */

/** The slice of `child_process.spawnSync`'s result this check reads. */
export type GitRunResult = { status: number | null; error?: Error };

export type RunGit = (args: string[], cwd: string) => GitRunResult;

/** Whether the installed package (`name` or `@scope/name`) sits behind a symbolic link. */
export type IsSymlinked = (packageName: string) => boolean;

/**
 * Package name a patch-package patch file targets: `@scope+name+1.2.3.patch` is `@scope/name`, and
 * `name+1.2.3+002+suffix.patch` is `name`. The first `+` after the name starts the version.
 */
export function packageNameFromPatchFile(patchFile: string): string {
  const base = patchFile.replace(/\.patch$/, '');
  const parts = base.split('+');
  return parts[0].startsWith('@') ? `${parts[0]}/${parts[1]}` : parts[0];
}

/**
 * Each package the patch files target, once, in the order first seen. Stacked patches
 * (`name+1.0.0+001+x.patch`, `…+002+y.patch`) name the same package.
 *
 * @param patchFiles Paths of patch files; only each file's name is read, so either separator works
 */
export function patchedPackageNames(patchFiles: string[]): string[] {
  const names = patchFiles.map((patchFile) =>
    packageNameFromPatchFile(patchFile.split(/[\\/]/).pop() ?? patchFile),
  );
  return [...new Set(names)];
}

/**
 * The folders, relative to the repository root, any of which being a symbolic link puts the
 * installed package beyond a link: `node_modules` itself, the `@scope` folder of a scoped package,
 * and the package folder.
 */
export function symlinkCandidatePaths(packageName: string): string[] {
  const parts = packageName.split('/');
  return [
    'node_modules',
    ...parts.map((_part, index) => ['node_modules', ...parts.slice(0, index + 1)].join('/')),
  ];
}

/**
 * Lists the patch files whose changes are not present in the installed packages.
 *
 * `git apply --reverse --check` succeeds exactly when the patch's resulting content is on disk, so
 * a non-zero status means a hunk is missing. patch-package itself leaves a package patched with an
 * older version of a changed patch without complaint; this catches that.
 *
 * Limit: patches stacked on one package (`name+1.0.0+001+x.patch`, `…+002+y.patch`) are each
 * checked on their own, which is exact for patches touching different files or hunks and may
 * misreport when a later patch rewrites lines an earlier one added.
 *
 * A package folder (or its `@scope` folder) that is a symbolic link cannot be checked: `git apply`
 * refuses paths beyond a symbolic link. Those patches are not checked and are returned as
 * `skipped`.
 *
 * `repoRoot` must be the top level of the repository: run from a subdirectory of another git
 * repository, git ignores paths outside that subdirectory and reports success.
 */
export function findUnappliedPatches(
  repoRoot: string,
  patchFiles: string[],
  runGit: RunGit,
  isSymlinked: IsSymlinked,
): { unapplied: string[]; gitMissing: boolean; skipped: string[] } {
  const skipped = patchFiles.filter((patchFile) =>
    isSymlinked(packageNameFromPatchFile(patchFile)),
  );
  const results = patchFiles
    .filter((patchFile) => !skipped.includes(patchFile))
    .map((patchFile) => ({
      patchFile,
      result: runGit(['apply', '--reverse', '--check', `patches/${patchFile}`], repoRoot),
    }));
  const gitMissing = results.some(
    ({ result }) => result.error && 'code' in result.error && result.error.code === 'ENOENT',
  );
  if (gitMissing) return { unapplied: [], gitMissing, skipped };
  return {
    unapplied: results
      .filter(({ result }) => result.status !== 0)
      .map(({ patchFile }) => patchFile),
    gitMissing,
    skipped,
  };
}
