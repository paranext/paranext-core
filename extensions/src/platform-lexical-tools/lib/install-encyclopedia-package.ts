/**
 * Copies an Encyclopedia package, as the Alignment tool's `clause-view/export_encyclopedia.py`
 * writes it, into `assets/encyclopedia-package/`, where the Library reads it. The folder is ignored
 * by git: the package is published to paranext/dependencies with its licence files. Its pictures
 * come from the Image set package (`npm run install-image-set`).
 *
 *     npm run install-encyclopedia-package -- <folder holding MARBLE-en.encyclopedia.sqlite>
 */
import { copyFileSync, existsSync, mkdirSync, rmSync } from 'fs';
import path from 'path';

const PACKAGE_FILES = [
  'MARBLE-en.encyclopedia.sqlite',
  'LICENSE.md',
  'SOURCE.md',
  'build-info.json',
];
/** Where an earlier package kept its own copies of the pictures, which the Image set now supplies */
const OLD_IMAGES_FOLDER = 'images';

const sourceFolder = process.argv[2];
if (!sourceFolder) {
  console.error('Give the folder that holds the Encyclopedia package.');
  process.exit(1);
}
const targetFolder = path.join(__dirname, '..', 'assets', 'encyclopedia-package');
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
rmSync(path.join(targetFolder, OLD_IMAGES_FOLDER), { recursive: true, force: true });
