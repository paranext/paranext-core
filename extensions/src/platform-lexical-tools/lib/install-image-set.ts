/**
 * Copies the Image set package, as marble-image-metadata's `scripts/export_package.py` writes it,
 * into `assets/image-set/`, where the Library reads it. The folder is ignored by git: the package's
 * images are far too large for a code repository, and how users choose to download them is still to
 * be decided.
 *
 *     npm run install-image-set -- <folder holding MARBLE.images.sqlite>
 */
import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync } from 'fs';
import path from 'path';

const PACKAGE_FILES = ['MARBLE.images.sqlite', 'LICENSE.md', 'SOURCE.md', 'build-info.json'];
const IMAGES_FOLDER = 'images';

const sourceFolder = process.argv[2];
if (!sourceFolder) {
  console.error('Give the folder that holds the Image set package.');
  process.exit(1);
}
const targetFolder = path.join(__dirname, '..', 'assets', 'image-set');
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
