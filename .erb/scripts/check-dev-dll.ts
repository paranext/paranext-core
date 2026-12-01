/**
 * Fails when the renderer's dev DLL contains a module from a root `file:` package. Those must stay
 * out of the DLL so it can never serve a stale copy of their rebuilt output. Runs after
 * `build:dll`.
 */
import fs from 'fs';
import path from 'path';
import webpackPaths from '../configs/webpack.paths';
import packageJson from '../../package.json';
import { DllManifest, findFileLinkedModules, getFileLinkedPackages } from './dev-dll.util';

const manifestPath = path.join(webpackPaths.dllPath, 'renderer.json');
const manifest: DllManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const leaked = findFileLinkedModules(
  manifest,
  getFileLinkedPackages(packageJson, ['dependencies', 'devDependencies']),
);

if (leaked.length > 0) {
  console.error(
    `The dev DLL contains modules from file: packages, which must be read live instead:\n${leaked
      .map((modulePath) => `  ${modulePath}`)
      .join('\n')}`,
  );
  process.exit(1);
}
