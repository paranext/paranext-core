import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { vi } from 'vitest';
import {
  findUnappliedPatches,
  packageNameFromPatchFile,
  patchedPackageNames,
  symlinkCandidatePaths,
} from './check-patches-applied.util';

describe('patchedPackageNames', () => {
  it('names each patched package once, stacked patches included', () => {
    expect(
      patchedPackageNames([
        '/repo/patches/rc-dock+3.3.2.patch',
        '/repo/patches/@radix-ui+react-focus-scope+1.1.7.patch',
        '/repo/patches/app-builder-lib+26.18.1+001+first.patch',
        '/repo/patches/app-builder-lib+26.18.1+002+second.patch',
      ]),
    ).toEqual(['rc-dock', '@radix-ui/react-focus-scope', 'app-builder-lib']);
  });

  it('reads the file name from a Windows path', () => {
    expect(patchedPackageNames(['C:\\repo\\patches\\rc-dock+3.3.2.patch'])).toEqual(['rc-dock']);
  });
});

describe('packageNameFromPatchFile', () => {
  it('restores a scoped package name', () => {
    expect(packageNameFromPatchFile('@radix-ui+react-focus-scope+1.1.7.patch')).toBe(
      '@radix-ui/react-focus-scope',
    );
  });

  it('drops the version and the stacked-patch suffix', () => {
    expect(
      packageNameFromPatchFile('app-builder-lib+26.18.1+002+rename-gnome-platform-plug.patch'),
    ).toBe('app-builder-lib');
  });

  it('handles a plain package', () => {
    expect(packageNameFromPatchFile('rc-dock+3.3.2.patch')).toBe('rc-dock');
  });
});

describe('symlinkCandidatePaths', () => {
  it('starts at node_modules itself, which may be a link, then the package folder', () => {
    expect(symlinkCandidatePaths('rc-dock')).toEqual(['node_modules', 'node_modules/rc-dock']);
  });

  it('includes the scope folder of a scoped package', () => {
    expect(symlinkCandidatePaths('@radix-ui/react-focus-scope')).toEqual([
      'node_modules',
      'node_modules/@radix-ui',
      'node_modules/@radix-ui/react-focus-scope',
    ]);
  });
});

describe('findUnappliedPatches', () => {
  const notSymlinked = () => false;

  it('skips a patch whose package folder is a symbolic link, without asking git', () => {
    const runGit = vi.fn(() => ({ status: 1 }));
    const result = findUnappliedPatches(
      '/repo',
      ['linked+1.0.0.patch', 'real+1.0.0.patch'],
      runGit,
      (packageName) => packageName === 'linked',
    );

    expect(result).toEqual({
      unapplied: ['real+1.0.0.patch'],
      gitMissing: false,
      skipped: ['linked+1.0.0.patch'],
    });
    expect(runGit).toHaveBeenCalledTimes(1);
  });

  it('skips a scoped package whose scope folder is a symbolic link', () => {
    const runGit = vi.fn(() => ({ status: 1 }));
    const result = findUnappliedPatches(
      '/repo',
      ['@scope+name+1.0.0.patch'],
      runGit,
      // The caller decides from the scope folder too, so the name it is asked about is the full one
      (packageName) => packageName === '@scope/name',
    );

    expect(result).toEqual({
      unapplied: [],
      gitMissing: false,
      skipped: ['@scope+name+1.0.0.patch'],
    });
    expect(runGit).not.toHaveBeenCalled();
  });

  it('still checks a package that lives in a real folder', () => {
    const runGit = vi.fn(() => ({ status: 0 }));
    const result = findUnappliedPatches('/repo', ['real+1.0.0.patch'], runGit, notSymlinked);

    expect(result).toEqual({ unapplied: [], gitMissing: false, skipped: [] });
    expect(runGit).toHaveBeenCalledTimes(1);
  });

  it('reports a patch whose reverse check fails', () => {
    const result = findUnappliedPatches(
      '/repo',
      ['a+1.0.0.patch', 'b+1.0.0.patch'],
      (args) => ({
        status: args.some((arg) => arg.endsWith('b+1.0.0.patch')) ? 1 : 0,
      }),
      notSymlinked,
    );
    expect(result).toEqual({ unapplied: ['b+1.0.0.patch'], gitMissing: false, skipped: [] });
  });

  it('passes when every reverse check succeeds', () => {
    const result = findUnappliedPatches(
      '/repo',
      ['a+1.0.0.patch'],
      () => ({ status: 0 }),
      notSymlinked,
    );
    expect(result).toEqual({ unapplied: [], gitMissing: false, skipped: [] });
  });

  it('treats a missing git as a warning, not a failure', () => {
    const error = Object.assign(new Error('spawn git ENOENT'), { code: 'ENOENT' });
    const result = findUnappliedPatches(
      '/repo',
      ['a+1.0.0.patch'],
      () => ({
        // spawnSync reports a null status when the process could not start, which is what is faked.
        // eslint-disable-next-line no-null/no-null
        status: null,
        error,
      }),
      notSymlinked,
    );
    expect(result).toEqual({ unapplied: [], gitMissing: true, skipped: [] });
  });

  it('distinguishes patched from unpatched files with real git', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'check-patches-'));
    try {
      const git = (args: string[]) => spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
      git(['init', '-q']);
      fs.mkdirSync(path.join(dir, 'patches'));
      fs.writeFileSync(path.join(dir, 'file.txt'), 'one\n');
      git(['add', 'file.txt']);
      fs.writeFileSync(path.join(dir, 'file.txt'), 'two\n');
      fs.writeFileSync(path.join(dir, 'patches', 'x+1.0.0.patch'), git(['diff']).stdout);
      const runGit = (args: string[], cwd: string) =>
        spawnSync('git', args, { cwd, encoding: 'utf8' });

      // The working file holds the patched content.
      expect(findUnappliedPatches(dir, ['x+1.0.0.patch'], runGit, notSymlinked).unapplied).toEqual(
        [],
      );

      fs.writeFileSync(path.join(dir, 'file.txt'), 'one\n');
      expect(findUnappliedPatches(dir, ['x+1.0.0.patch'], runGit, notSymlinked).unapplied).toEqual([
        'x+1.0.0.patch',
      ]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
