/**
 * Copies a Dictionary package, as the Alignment tool's `clause-view/export_dictionary.py` writes
 * it, into `assets/dictionary-package/`, where the Library reads it. The folder is ignored by git:
 * the package is licensed for distribution with Paratext only, so it never goes in this
 * repository.
 *
 *     npm run install-dictionary-package -- <folder holding MARBLE-en.dictionary.sqlite>
 */
import { copyFileSync, existsSync, mkdirSync } from 'fs';
import path from 'path';

const PACKAGE_FILES = ['MARBLE-en.dictionary.sqlite', 'LICENSE.md', 'SOURCE.md', 'build-info.json'];

const sourceFolder = process.argv[2];
if (!sourceFolder) {
  console.error('Give the folder that holds the Dictionary package.');
  process.exit(1);
}
const targetFolder = path.join(__dirname, '..', 'assets', 'dictionary-package');
const missing = PACKAGE_FILES.filter((file) => !existsSync(path.join(sourceFolder, file)));
if (missing.length > 0) {
  console.error(`Not found in ${sourceFolder}: ${missing.join(', ')}`);
  process.exit(1);
}
mkdirSync(targetFolder, { recursive: true });
PACKAGE_FILES.forEach((file) => {
  copyFileSync(path.join(sourceFolder, file), path.join(targetFolder, file));
  console.log(`Copied ${file}`);
});
