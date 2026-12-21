import path from 'path';
import { packageNameFromPatchFile } from '../scripts/check-patches-applied.util';
import webpackPaths, { patchedPackageFolder } from './webpack.paths';

describe('patchedPackageFolder', () => {
  const nodeModules = path.join(path.sep, 'repo', 'node_modules');

  it('nests a scoped package under its scope folder', () => {
    expect(patchedPackageFolder(nodeModules, '@radix-ui/react-focus-scope')).toBe(
      `${path.join(nodeModules, '@radix-ui', 'react-focus-scope')}${path.sep}`,
    );
  });

  it('ends with a separator, so a package is no prefix of a longer name', () => {
    const folder = patchedPackageFolder(nodeModules, 'rc-dock');
    expect(folder).toBe(`${path.join(nodeModules, 'rc-dock')}${path.sep}`);
    expect(path.join(nodeModules, 'rc-dock-extra', 'index.js').startsWith(folder)).toBe(false);
  });
});

describe('webpackPaths.patchedPackagePaths', () => {
  it('lists the folder of every package a patch file targets', () => {
    const expected = new Set(
      webpackPaths.patchFiles.map((patchFile: string) =>
        patchedPackageFolder(
          webpackPaths.rootNodeModulesPath,
          packageNameFromPatchFile(path.basename(patchFile)),
        ),
      ),
    );
    expect(new Set(webpackPaths.patchedPackagePaths)).toEqual(expected);
  });
});
