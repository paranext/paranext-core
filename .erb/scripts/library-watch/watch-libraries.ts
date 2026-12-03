/**
 * Rebuilds the in-repo libraries' `dist/` while `npm start` runs, so their changes reach the
 * running app. Each rebuild runs the library's own `vite build` and then removes what it did not
 * write, so a settled `dist/` matches `npm run build:pbr` and `build:pbu`; run with
 * NODE_ENV=production, as `build:basic` is. Type bundles are rebuilt, debounced, after each rebuild
 * that follows a source change. platform-bible-react's bundle embeds code from
 * platform-bible-utils, so a utils rebuild that changes its `dist/` rebuilds react's too.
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
  readDistScripts,
  readFileContents,
  readWrittenFiles,
  PARENT_PID_ENV,
  SerialDebouncedRunner,
  watchForParentExit,
} from './library-watch.util';
import { WRITTEN_FILES_LIST_ENV } from './record-written-files.vite-plugin';
import { isPidAlive, killProcessTree } from '../process-tree.util';

function areMapsEqual(a: ReadonlyMap<string, string>, b: ReadonlyMap<string, string>): boolean {
  return a.size === b.size && [...a].every(([key, value]) => b.get(key) === value);
}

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
const PARENT_CHECK_INTERVAL_MS = 2000;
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

let viteBuildQueue: Promise<void> = Promise.resolve();

/**
 * Runs `build` once every `vite build` queued before it has finished, so platform-bible-react never
 * bundles platform-bible-utils' `dist/` while utils is rewriting it.
 */
function queueViteBuild(build: () => Promise<void>): Promise<void> {
  const result = viteBuildQueue.then(build);
  viteBuildQueue = result.catch(() => {});
  return result;
}

/** Every step the watcher runs, so stopping can say which ones it cut short. */
const steps: { description: string; library: WatchedLibrary; runner: SerialDebouncedRunner }[] = [];

function shutDown(): void {
  // Killing a build mid-write is deliberate: one left running could write `dist/` after the watcher
  // is gone (for example after a branch switch). Say what was cut short instead.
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
}

['SIGINT', 'SIGTERM', 'SIGHUP'].forEach((signal) => process.on(signal, shutDown));
process.on('exit', killRunningChildren);

// `npm start` stops the watcher when it ends normally; this covers it being killed outright, which
// would otherwise leave the watcher rebuilding `dist/` (for example after a branch switch)
const parentPid = Number(process.env[PARENT_PID_ENV]);
if (Number.isInteger(parentPid) && parentPid > 0)
  watchForParentExit(
    parentPid,
    isPidAlive,
    () => {
      console.warn(`Library watcher stopping: npm start (process ${parentPid}) is gone.`);
      shutDown();
    },
    PARENT_CHECK_INTERVAL_MS,
  );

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

type LibraryWatch = {
  /** Builds the library now, then again after every change under its `src/`. */
  start: () => void;
  /** Rebuilds `dist/` without its type bundle, for a change in a library this one bundles. */
  rebuildDist: () => void;
  /** Rebuilds the type bundle, for a change in types this one is checked against. */
  rebuildTypes: () => void;
};

/**
 * Watches `library`: once started, builds it and again after every change under its `src/`, so its
 * `dist/` matches a full build, then rebuilds its type bundle once the changes settle. At startup
 * the type bundle is rebuilt only if `src/` changed after it was last written, because it takes
 * about a minute.
 *
 * @param library The library to watch
 * @param onDistChanged Called after a rebuild that changed `dist/`'s JavaScript
 * @param onTypesChanged Called after a type-bundle rebuild that changed the bundle's contents
 */
function watchLibrary(
  library: WatchedLibrary,
  onDistChanged?: () => void,
  onTypesChanged?: () => void,
): LibraryWatch {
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
  // Whether a file under `src/` changed since the last build started. A rebuild for another
  // library's change leaves this library's types alone.
  let isSrcChanged = false;
  const rebuild = createSerialDebouncedRunner(async () => {
    const isAfterSrcChange = isSrcChanged;
    isSrcChanged = false;
    let startedAt = 0;
    let scriptsBefore = new Map<string, string>();
    try {
      await queueViteBuild(async () => {
        startedAt = Date.now();
        scriptsBefore = readDistScripts(distDir);
        fs.rmSync(writtenFilesList, { force: true });
        // `dist/` is kept between rebuilds so the type bundles, written by a separate step, never
        // disappear while the JavaScript is rebuilt. A full build still empties it.
        await runCommand(libraryDir, 'npx vite build --emptyOutDir false', {
          [WRITTEN_FILES_LIST_ENV]: writtenFilesList,
        });
      });
    } catch (error) {
      console.error(`${label} build failed: ${error}`);
      // The change still needs its types rebuilt once a build succeeds
      if (isAfterSrcChange) isSrcChanged = true;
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
    if (isAfterSrcChange || (isStartupBuild && areTypeBundlesStale(typeBundlePaths, srcDir)))
      types.request();
    else if (isStartupBuild) console.log(`${label} types are up to date with src/`);
    isStartupBuild = false;
    if (!areMapsEqual(scriptsBefore, readDistScripts(distDir))) onDistChanged?.();
  }, REBUILD_DEBOUNCE_MS);
  steps.push({
    description: `${label} dist/ JavaScript`,
    library,
    runner: rebuild,
  });

  return {
    start: () => {
      rebuild.request();
      chokidarWatch(srcDir, { ignoreInitial: true })
        .on('all', () => {
          isSrcChanged = true;
          rebuild.request();
        })
        // Without a listener, a watch error (for example an unreadable file) would end the watcher
        .on('error', (error) => console.error(`${label} watching src/ failed: ${error}`));
    },
    rebuildDist: () => rebuild.request(),
    rebuildTypes: () => types.request(),
  };
}

function watchAll(): void {
  const react = watchLibrary(PLATFORM_BIBLE_REACT);
  // platform-bible-react bundles part of platform-bible-utils (its `experimental` entry) and its
  // type bundle is checked against utils' types, so a utils change that reaches either rebuilds it.
  const utils = watchLibrary(PLATFORM_BIBLE_UTILS, react.rebuildDist, react.rebuildTypes);
  // utils first, so its startup build takes the vite build queue before react's
  utils.start();
  react.start();
}

watchAll();
