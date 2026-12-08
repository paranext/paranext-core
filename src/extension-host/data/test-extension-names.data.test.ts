import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { TEST_EXTENSION_NAMES } from './test-extension-names.data';

// resolve(__dirname, ...) because these tests run under jsdom, where import.meta.url does not have
// a file: scheme
const REPO_ROOT = resolve(__dirname, '../../..');
const EXTENSIONS_DIR = resolve(REPO_ROOT, 'extensions/src');

/** Manifest `name` of each bundled extension, keyed by its folder under extensions/src */
function readManifestNamesByFolder(): Map<string, string> {
  const namesByFolder = new Map<string, string>();
  readdirSync(EXTENSIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .forEach(({ name: folder }) => {
      const manifestPath = resolve(EXTENSIONS_DIR, folder, 'manifest.json');
      if (!existsSync(manifestPath)) return;
      const manifest: { name?: string } = JSON.parse(readFileSync(manifestPath, 'utf8'));
      if (manifest.name) namesByFolder.set(folder, manifest.name);
    });
  return namesByFolder;
}

/** Folders listed by the strict ESLint config's override for whole extension folders */
function readStrictConfigTestExtensionFolders(): string[] {
  const strictConfig: { overrides: { files: string[] }[] } = createRequire(__filename)(
    resolve(REPO_ROOT, '.eslintrc.strict.js'),
  );
  const WHOLE_EXTENSION_FOLDER = /^extensions\/src\/([^/]+)\/\*\*$/;
  const folderOverrides = strictConfig.overrides.filter(({ files }) =>
    files.every((pattern) => WHOLE_EXTENSION_FOLDER.test(pattern)),
  );
  expect(folderOverrides).toHaveLength(1);
  return folderOverrides[0].files.map((pattern) => WHOLE_EXTENSION_FOLDER.exec(pattern)?.[1] ?? '');
}

describe('TEST_EXTENSION_NAMES', () => {
  const manifestNamesByFolder = readManifestNamesByFolder();

  it('names only extensions that exist, by their manifest name', () => {
    const manifestNames = new Set(manifestNamesByFolder.values());
    expect(TEST_EXTENSION_NAMES.filter((name) => !manifestNames.has(name))).toEqual([]);
  });

  it('matches the test extension folders the strict ESLint config exempts', () => {
    const testExtensionFolders = [...manifestNamesByFolder]
      .filter(([, name]) => TEST_EXTENSION_NAMES.includes(name))
      .map(([folder]) => folder);
    expect(readStrictConfigTestExtensionFolders().sort()).toEqual(testExtensionFolders.sort());
  });
});
