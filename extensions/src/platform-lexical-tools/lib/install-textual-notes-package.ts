/**
 * Copies the Textual notes package, as the Alignment tool's `clause-view/export_textual_notes.py`
 * writes it, into `assets/textual-notes-package/`, where the Library reads it. The folder is
 * ignored by git: the package is published to paranext/dependencies with its licence files.
 *
 *     npm run install-textual-notes-package -- <folder holding MARBLE.hottp.sqlite>
 */
import { copyFileSync, existsSync, mkdirSync } from 'fs';
import path from 'path';

const PACKAGE_FILES = ['MARBLE.hottp.sqlite', 'LICENSE.md', 'SOURCE.md', 'build-info.json'];

const sourceFolder = process.argv[2];
if (!sourceFolder) {
  console.error('Give the folder that holds the Textual notes package.');
  process.exit(1);
}
const targetFolder = path.join(__dirname, '..', 'assets', 'textual-notes-package');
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
