/**
 * Rebuilds the in-repo libraries' `dist/` while `npm start` runs, so their changes reach the
 * running app. Each rebuild runs the library's own `vite build` and then removes what it did not
 * write, so a settled `dist/` matches `npm run build:pbr` and `build:pbu`; run with
 * NODE_ENV=production, as `build:basic` is. Type bundles are rebuilt, debounced, after each
 * rebuild.
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { ChildProcess, spawn } from 'child_process';
import { watch as chokidarWatch } from 'chokidar';
import {
  areTypeBundlesStale,
  createSerialDebouncedRunner,
  findStaleDistFiles,
  formatInterruptedStepsWarning,
  listDist,
  readFileContents,
  readWrittenFiles,
  SerialDebouncedRunner,
} from './library-watch.util';
import { WRITTEN_FILES_LIST_ENV } from './record-written-files.vite-plugin';
import { killProcessTree } from '../process-tree.util';

type WatchedLibrary = {
  name: string;
  /** Relative to the repo root. */
  dir: string;
  /** Source file that `npm run build:themes` reads, relative to `dir`. */
  themesSource?: string;
  /**
   * The repo-root commands that rebuild this library's whole `dist/`, and its themes, suggested
   * when the watcher stops mid-build. Each is one of {@link FULL_BUILD_COMMANDS}.
   */
  fullBuildCommands: string[];
};

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const REBUILD_DEBOUNCE_MS = 200;
const TYPES_DEBOUNCE_MS = 2000;
/** What `dts-bundle-generator.config.cts` writes in each library, relative to its `dist/`. */
const TYPE_BUNDLES = ['index.d.ts', 'experimental.d.ts'];

/** Every library's full build, in the order they must run: platform-bible-react embeds utils. */
const FULL_BUILD_COMMANDS = ['npm run build:pbu', 'npm run build:pbr'];

const PLATFORM_BIBLE_REACT: WatchedLibrary = {
  name: 'platform-bible-react',
  dir: 'lib/platform-bible-react',
  themesSource: 'src/index.css',
  fullBuildCommands: ['npm run build:pbr'],
};

const PLATFORM_BIBLE_UTILS: WatchedLibrary = {
  name: 'platform-bible-utils',
  dir: 'lib/platform-bible-utils',
  // platform-bible-react's bundle embeds this library's, so it has to be rebuilt after it
  fullBuildCommands: ['npm run build:pbu', 'npm run build:pbr'],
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

/** Every step the watcher runs, so stopping can say which ones it cut short. */
const steps: { description: string; library: WatchedLibrary; runner: SerialDebouncedRunner }[] = [];

['SIGINT', 'SIGTERM', 'SIGHUP'].forEach((signal) =>
  process.on(signal, () => {
    // Killing a build mid-write is deliberate: one left running could write `dist/` after the
    // watcher is gone (for example after a branch switch). Say what was cut short instead.
    const interrupted = steps.filter(({ runner }) => runner.isBusy());
    const warning = formatInterruptedStepsWarning(
      interrupted.map(({ description }) => description),
      FULL_BUILD_COMMANDS.filter((command) =>
        interrupted.some(({ library }) => library.fullBuildCommands.includes(command)),
      ),
    );
    if (warning) console.warn(warning);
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
function runCommand(cwd: string, command: string, env: Record<string, string> = {}): Promise<void> {
  return new Promise((resolve, reject) => {
    // `detached` gives the child its own process group on POSIX, so its whole tree can be killed
    const child = spawn(command, {
      cwd,
      env: { ...process.env, ...env },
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
 * build, then rebuilds its type bundle once the changes settle. At startup the type bundle is
 * rebuilt only if `src/` changed after it was last written, because it takes about a minute.
 *
 * @param library The library to watch
 * @param onTypesChanged Called after a type-bundle rebuild that changed the bundle's contents
 * @returns The runner for this library's type-bundle rebuild. Calling `request()` on it rebuilds
 *   the types, so another library's type changes can trigger this one's.
 */
function watchLibrary(library: WatchedLibrary, onTypesChanged?: () => void): SerialDebouncedRunner {
  const libraryDir = path.join(REPO_ROOT, library.dir);
  const srcDir = path.join(libraryDir, 'src');
  const distDir = path.join(libraryDir, 'dist');
  const label = `[${library.name}]`;
  const typeBundlePaths = TYPE_BUNDLES.map((bundle) => path.join(distDir, bundle));

  const types = createSerialDebouncedRunner(async () => {
    const contentsBefore = readFileContents(typeBundlePaths);
    await runCommand(
      libraryDir,
      'npx dts-bundle-generator --config ./dts-bundle-generator.config.cts',
    );
    const isChanged = readFileContents(typeBundlePaths).some(
      (contents, index) => contents !== contentsBefore[index],
    );
    console.log(`${label} types rebuilt${isChanged ? '' : ' (unchanged)'}`);
    if (isChanged) onTypesChanged?.();
  }, TYPES_DEBOUNCE_MS);
  steps.push({
    description: `${label} type bundle`,
    library,
    runner: types,
  });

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
    steps.push({
      description: `${label} themes (src/shared/data/themes.data.json)`,
      library,
      runner: themes,
    });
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
  const writtenFilesList = path.join(
    os.tmpdir(),
    `pt-library-watch-${process.pid}-${library.name}-written.txt`,
  );
  let isStartupBuild = true;
  const rebuild = createSerialDebouncedRunner(async () => {
    const startedAt = Date.now();
    fs.rmSync(writtenFilesList, { force: true });
    try {
      // `dist/` is kept between rebuilds so the type bundles, written by a separate step, never
      // disappear while the JavaScript is rebuilt. A full build still empties it.
      await runCommand(libraryDir, 'npx vite build --emptyOutDir false', {
        [WRITTEN_FILES_LIST_ENV]: writtenFilesList,
      });
    } catch (error) {
      console.error(`${label} build failed: ${error}`);
      return;
    }

    // Remove what a full build would not have written, such as a chunk that is no longer split out
    const writtenFiles = readWrittenFiles(writtenFilesList);
    fs.rmSync(writtenFilesList, { force: true });
    if (writtenFiles) {
      findStaleDistFiles(listDist(distDir), writtenFiles).forEach((file) => {
        fs.rmSync(path.join(distDir, file), { force: true });
        console.log(`${label} removed stale dist/${file}`);
      });
    } else {
      console.warn(
        `${label} the build did not record the files it wrote (is recordWrittenFiles() in its ` +
          'vite.config.ts?), so no stale files were removed from dist/',
      );
    }
    console.log(`${label} dist rebuilt in ${Date.now() - startedAt} ms`);
    // Every later build follows a source change, which may have changed the types
    if (!isStartupBuild || areTypeBundlesStale(typeBundlePaths, srcDir)) types.request();
    else console.log(`${label} types are up to date with src/`);
    isStartupBuild = false;
  }, REBUILD_DEBOUNCE_MS);
  steps.push({
    description: `${label} dist/ JavaScript`,
    library,
    runner: rebuild,
  });

  rebuild.request();
  chokidarWatch(srcDir, { ignoreInitial: true })
    .on('all', () => rebuild.request())
    // Without a listener, a watch error (for example an unreadable file) would end the watcher
    .on('error', (error) => console.error(`${label} watching src/ failed: ${error}`));

  return types;
}

function watchAll(): void {
  const reactTypes = watchLibrary(PLATFORM_BIBLE_REACT);
  // platform-bible-react's type bundle is checked against platform-bible-utils' types, so a rebuild
  // that changes platform-bible-utils' type bundle rebuilds it too.
  watchLibrary(PLATFORM_BIBLE_UTILS, () => reactTypes.request());
}

watchAll();
