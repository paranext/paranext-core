/**
 * Copies an Encyclopedia package, as the Alignment tool's `clause-view/export_encyclopedia.py`
 * writes it, into `assets/encyclopedia-package/`, where the Library reads it. The folder is ignored
 * by git: the package is published to paranext/dependencies with its licence files, and its images
 * are too large for a code repository.
 *
 *     npm run install-encyclopedia-package -- <folder holding MARBLE-en.encyclopedia.sqlite>
 */
import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync } from 'fs';
import path from 'path';

const PACKAGE_FILES = [
  'MARBLE-en.encyclopedia.sqlite',
  'LICENSE.md',
  'SOURCE.md',
  'build-info.json',
];
const IMAGES_FOLDER = 'images';

const sourceFolder = process.argv[2];
if (!sourceFolder) {
  console.error('Give the folder that holds the Encyclopedia package.');
  process.exit(1);
}
const targetFolder = path.join(__dirname, '..', 'assets', 'encyclopedia-package');
const missing = [...PACKAGE_FILES, IMAGES_FOLDER].filter(
  (file) => !existsSync(path.join(sourceFolder, file)),
);
if (missing.length > 0) {
  console.error(`Not found in ${sourceFolder}: ${missing.join(', ')}`);
  process.exit(1);
}
mkdirSync(targetFolder, { recursive: true });
PACKAGE_FILES.forEach((file) => {
  copyFileSync(path.join(sourceFolder, file), path.join(targetFolder, file));
  console.log(`Copied ${file}`);
});
// Replaced as a whole, so images an earlier package had and this one has not do not linger
rmSync(path.join(targetFolder, IMAGES_FOLDER), { recursive: true, force: true });
cpSync(path.join(sourceFolder, IMAGES_FOLDER), path.join(targetFolder, IMAGES_FOLDER), {
  recursive: true,
});
console.log(`Copied ${IMAGES_FOLDER}/`);
