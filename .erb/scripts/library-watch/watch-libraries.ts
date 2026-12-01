/**
 * Rebuilds the in-repo libraries' `dist/` while `npm start` runs, so their changes reach the
 * running app. Each rebuild runs the library's own `vite build` and then removes what it did not
 * write, so a settled `dist/` matches `npm run build:pbr` and `build:pbu`; run with
 * NODE_ENV=production, as `build:basic` is. Type bundles are rebuilt, debounced, after each
 * rebuild.
 */
import fs from 'fs';
import path from 'path';
import { ChildProcess, spawn } from 'child_process';
import { watch as chokidarWatch } from 'chokidar';
import {
  createSerialDebouncedRunner,
  findStaleDistFiles,
  listDist,
  SerialDebouncedRunner,
} from './library-watch.util';
import { killProcessTree } from '../process-tree.util';

type WatchedLibrary = {
  name: string;
  /** Relative to the repo root. */
  dir: string;
  /** Source file that `npm run build:themes` reads, relative to `dir`. */
  themesSource?: string;
};

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const REBUILD_DEBOUNCE_MS = 200;
const TYPES_DEBOUNCE_MS = 2000;

const PLATFORM_BIBLE_REACT: WatchedLibrary = {
  name: 'platform-bible-react',
  dir: 'lib/platform-bible-react',
  themesSource: 'src/index.css',
};

const PLATFORM_BIBLE_UTILS: WatchedLibrary = {
  name: 'platform-bible-utils',
  dir: 'lib/platform-bible-utils',
};

const IS_WINDOWS = process.platform === 'win32';

/**
 * Commands still running. Each is a shell, then `npx`, then the tool, so killing only the child
 * would leave the tool running and able to write `dist/` after the watcher is gone (for example
 * after a branch switch).
 */
const runningChildren = new Set<ChildProcess>();

function killRunningChildren(): void {
  runningChildren.forEach(({ pid }) => {
    // Each child leads its own process group (see `runCommand`), so this reaches all of it
    if (pid !== undefined) killProcessTree(pid, 'SIGTERM');
  });
  runningChildren.clear();
}

['SIGINT', 'SIGTERM', 'SIGHUP'].forEach((signal) =>
  process.on(signal, () => {
    killRunningChildren();
    process.exit(0);
  }),
);
process.on('exit', killRunningChildren);

/**
 * Runs `command` through a shell. One command string rather than an args array: with `shell: true`
 * Node joins the array with spaces unescaped anyway, and Node.js 24 deprecates passing it
 * (DEP0190).
 */
function runCommand(cwd: string, command: string): Promise<void> {
  return new Promise((resolve, reject) => {
    // `detached` gives the child its own process group on POSIX, so its whole tree can be killed
    const child = spawn(command, {
      cwd,
      stdio: 'inherit',
      shell: true,
      detached: !IS_WINDOWS,
    });
    runningChildren.add(child);
    child.on('error', (error) => {
      runningChildren.delete(child);
      reject(error);
    });
    child.on('close', (code) => {
      runningChildren.delete(child);
      if (code === 0) resolve();
      else reject(new Error(`${command} exited with code ${code}`));
    });
  });
}

/**
 * Builds `library` now and again after every change under its `src/`, so its `dist/` matches a full
 * build, then rebuilds its type bundle once the changes settle.
 *
 * @param library The library to watch
 * @param onTypesBuilt Called after each successful type-bundle rebuild
 * @returns The runner for this library's type-bundle rebuild. Calling `request()` on it rebuilds
 *   the types, so another library's type changes can trigger this one's.
 */
function watchLibrary(library: WatchedLibrary, onTypesBuilt?: () => void): SerialDebouncedRunner {
  const libraryDir = path.join(REPO_ROOT, library.dir);
  const label = `[${library.name}]`;

  const types = createSerialDebouncedRunner(async () => {
    await runCommand(
      libraryDir,
      'npx dts-bundle-generator --config ./dts-bundle-generator.config.cts',
    );
    console.log(`${label} types rebuilt`);
    onTypesBuilt?.();
  }, TYPES_DEBOUNCE_MS);

  const { themesSource } = library;
  if (themesSource) {
    // Serial, so an older run that finishes last cannot overwrite the themes with stale ones
    const themes = createSerialDebouncedRunner(async () => {
      try {
        await runCommand(libraryDir, 'npm run build:themes');
      } catch (error) {
        // A failed themes build, for example mid-edit or at startup, must not stop the watcher
        console.error(`${label} build:themes failed: ${error}`);
      }
    }, REBUILD_DEBOUNCE_MS);
    themes.request();
    chokidarWatch(path.join(libraryDir, themesSource), { ignoreInitial: true })
      .on('change', () => themes.request())
      .on('error', (error) => console.error(`${label} watching ${themesSource} failed: ${error}`));
  }

  // Every rebuild is a fresh `vite build` process, as in `npm run build:pbr`, rather than a Rollup
  // watch rebuild or a repeated in-process build: Rollup's watch cache skips transforming unchanged
  // stylesheets, and Tailwind keeps every class it has seen in a long-lived process, so a class
  // used for the first time would be missing and a removed one would stay. A fresh build of this
  // library takes about two seconds.
  const distDir = path.join(libraryDir, 'dist');
  const rebuild = createSerialDebouncedRunner(async () => {
    const startedAt = Date.now();
    const before = listDist(distDir);
    try {
      // `dist/` is kept between rebuilds so the type bundles, written by a separate step, never
      // disappear while the JavaScript is rebuilt. A full build still empties it.
      await runCommand(libraryDir, 'npx vite build --emptyOutDir false');
    } catch (error) {
      console.error(`${label} build failed: ${error}`);
      return;
    }

    // Remove what a full build would not have written, such as a chunk that is no longer split out
    findStaleDistFiles(before, listDist(distDir)).forEach((file) => {
      fs.rmSync(path.join(distDir, file), { force: true });
      console.log(`${label} removed stale dist/${file}`);
    });
    console.log(`${label} dist rebuilt in ${Date.now() - startedAt} ms`);
    types.request();
  }, REBUILD_DEBOUNCE_MS);

  rebuild.request();
  chokidarWatch(path.join(libraryDir, 'src'), { ignoreInitial: true })
    .on('all', () => rebuild.request())
    // Without a listener, a watch error (for example an unreadable file) would end the watcher
    .on('error', (error) => console.error(`${label} watching src/ failed: ${error}`));

  return types;
}

function watchAll(): void {
  const reactTypes = watchLibrary(PLATFORM_BIBLE_REACT);
  // platform-bible-react's type bundle is checked against platform-bible-utils' types, so an API
  // change in platform-bible-utils rebuilds it too.
  watchLibrary(PLATFORM_BIBLE_UTILS, () => reactTypes.request());
}

watchAll();
