import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { findUnappliedPatches, packageNameFromPatchFile } from './check-patches-applied.util';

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

describe('findUnappliedPatches', () => {
  it('reports a patch whose reverse check fails', () => {
    const result = findUnappliedPatches('/repo', ['a+1.0.0.patch', 'b+1.0.0.patch'], (args) => ({
      status: args.some((arg) => arg.endsWith('b+1.0.0.patch')) ? 1 : 0,
    }));
    expect(result).toEqual({ unapplied: ['b+1.0.0.patch'], gitMissing: false });
  });

  it('passes when every reverse check succeeds', () => {
    const result = findUnappliedPatches('/repo', ['a+1.0.0.patch'], () => ({ status: 0 }));
    expect(result).toEqual({ unapplied: [], gitMissing: false });
  });

  it('treats a missing git as a warning, not a failure', () => {
    const error = Object.assign(new Error('spawn git ENOENT'), { code: 'ENOENT' });
    const result = findUnappliedPatches('/repo', ['a+1.0.0.patch'], () => ({
      // spawnSync reports a null status when the process could not start, which is what is faked.
      // eslint-disable-next-line no-null/no-null
      status: null,
      error,
    }));
    expect(result).toEqual({ unapplied: [], gitMissing: true });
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
      expect(findUnappliedPatches(dir, ['x+1.0.0.patch'], runGit).unapplied).toEqual([]);

      fs.writeFileSync(path.join(dir, 'file.txt'), 'one\n');
      expect(findUnappliedPatches(dir, ['x+1.0.0.patch'], runGit).unapplied).toEqual([
        'x+1.0.0.patch',
      ]);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
