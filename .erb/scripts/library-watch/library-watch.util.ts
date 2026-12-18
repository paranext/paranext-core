/** Helpers for the library watcher that `npm start` runs (`watch-libraries.ts`). */

import fs from 'fs';
import path from 'path';
import type { Readable } from 'stream';

/** Whether an environment flag like `CI` is set: any value except empty, `false` or `0`. */
function isFlagSet(value: string | undefined): boolean {
  return value !== undefined && !['', 'false', '0'].includes(value.trim().toLowerCase());
}

/**
 * Environment variable `npm start` sets when it holds the watcher's stdin open, so the watcher can
 * exit once that pipe closes (see {@link onInputClosed}). Without it, stdin may be a terminal or
 * already at its end, and says nothing about the parent.
 */
export const PARENT_PIPE_ENV = 'PT_LIBRARY_WATCH_PARENT_PIPE';

/**
 * Why `npm start` should not start the library watcher, naming the variable that turned it off, or
 * `undefined` when it should start. CI never starts it, and the E2E setup sets
 * `PT_NO_LIBRARY_WATCH`: both must test the committed `dist/`, and a fresh build would hide a stale
 * one.
 */
export function getLibraryWatcherSkipReason(
  env: Record<string, string | undefined>,
): string | undefined {
  if (isFlagSet(env.CI)) return `CI=${env.CI}`;

  if (isFlagSet(env.PT_NO_LIBRARY_WATCH)) return `PT_NO_LIBRARY_WATCH=${env.PT_NO_LIBRARY_WATCH}`;

  return undefined;
}

/** Whether `npm start` should start the library watcher; see {@link getLibraryWatcherSkipReason}. */
export function shouldStartLibraryWatcher(env: Record<string, string | undefined>): boolean {
  return getLibraryWatcherSkipReason(env) === undefined;
}

export type SerialDebouncedRunner = {
  request: () => void;
  /** Whether a run is in progress or waiting to start, so stopping now would lose it. */
  isBusy: () => boolean;
};

/**
 * Runs `run` `delayMs` after the last request, never two at once. A request made while a run is in
 * progress schedules one more run after it. A failed run is logged and does not stop later ones.
 */
export function createSerialDebouncedRunner(
  run: () => Promise<void>,
  delayMs: number,
): SerialDebouncedRunner {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isRunning = false;
  let isRequestedDuringRun = false;

  // Never rejects: a failed run is logged here, so the timer that calls it has nothing to handle.
  async function start(): Promise<void> {
    timer = undefined;
    if (isRunning) {
      isRequestedDuringRun = true;
      return;
    }

    isRunning = true;
    try {
      await run();
    } catch (error) {
      console.error(error);
    } finally {
      isRunning = false;
      if (isRequestedDuringRun) {
        isRequestedDuringRun = false;
        request();
      }
    }
  }

  function request(): void {
    if (timer) clearTimeout(timer);
    timer = setTimeout(start, delayMs);
  }

  return { request, isBusy: () => timer !== undefined || isRunning };
}

/**
 * The warning to print when the watcher stops with steps unfinished, or `undefined` when none were.
 * A stopped build can leave `dist/` half-written or behind `src/`, which the developer would
 * otherwise find out about only from CI.
 *
 * @param interrupted Descriptions of the steps that were running or waiting to run, for example
 *   `[platform-bible-react] type bundle`
 * @param rerunCommands Repo-root commands that redo them, in the order they must run
 */
export function formatInterruptedStepsWarning(
  interrupted: readonly string[],
  rerunCommands: readonly string[],
): string | undefined {
  if (interrupted.length === 0) return undefined;

  return [
    'Library watcher stopped before these finished, so the files they write may be out of date or',
    'half-written:',
    ...interrupted.map((description) => `  - ${description}`),
    `Before committing, run: ${rerunCommands.join(' && ')}`,
  ].join('\n');
}

/**
 * The files in `dist/` that a build did not write, so a full build would not have left them. Type
 * bundles (`*.d.ts`) are never listed, because a separate step writes them.
 *
 * @param distFiles Every file in `dist/` after the build, relative to it
 * @param writtenFiles The files the build wrote, relative to `dist/`
 */
export function findStaleDistFiles(
  distFiles: readonly string[],
  writtenFiles: ReadonlySet<string>,
): string[] {
  return distFiles.filter((file) => !file.endsWith('.d.ts') && !writtenFiles.has(file));
}

/** Lists the files under `distDir`, relative to it; empty if it does not exist. */
export function listDist(distDir: string): string[] {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(distDir, { recursive: true, withFileTypes: true });
  } catch {
    return [];
  }

  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(distDir, path.join(entry.parentPath, entry.name)));
}

/**
 * Reads the list of written files that `record-written-files.vite-plugin.ts` kept, with each path
 * in this platform's form. `undefined` when the build recorded nothing (the list is missing or
 * empty), so a caller never takes "no list" to mean "every file is stale".
 */
export function readWrittenFiles(listFile: string): Set<string> | undefined {
  let contents: string;
  try {
    contents = fs.readFileSync(listFile, 'utf-8');
  } catch {
    return undefined;
  }

  const files = contents
    .split(/\r?\n/)
    .filter((line) => line !== '')
    .map((line) => path.normalize(line));
  return files.length > 0 ? new Set(files) : undefined;
}

/**
 * Whether a library's type bundles may be behind its source: one of them is missing, or a file
 * under `srcDir` was modified no earlier than the oldest of them. A tie counts as behind, because
 * timestamp resolution can hide an edit made in the same instant. A pull or branch switch that
 * changes a source file gives it a new modification time, so it counts as behind too.
 */
export function areTypeBundlesStale(typeBundlePaths: readonly string[], srcDir: string): boolean {
  let oldestBundleModifiedAt: number;
  let srcEntries: fs.Dirent[];
  try {
    oldestBundleModifiedAt = Math.min(
      ...typeBundlePaths.map((bundlePath) => fs.statSync(bundlePath).mtimeMs),
    );
    srcEntries = fs.readdirSync(srcDir, { recursive: true, withFileTypes: true });
  } catch {
    // A missing bundle, or a source folder that cannot be read: rebuilding is the safe answer
    return true;
  }

  return srcEntries.some(
    (entry) =>
      entry.isFile() &&
      fs.statSync(path.join(entry.parentPath, entry.name)).mtimeMs >= oldestBundleModifiedAt,
  );
}

/** The contents of each file, or `undefined` for one that cannot be read. */
export function readFileContents(filePaths: readonly string[]): (string | undefined)[] {
  return filePaths.map((filePath) => {
    try {
      return fs.readFileSync(filePath, 'utf-8');
    } catch {
      return undefined;
    }
  });
}

/**
 * The JavaScript in `dist/`, each file's path relative to it mapped to its contents, to tell
 * whether a build changed it. Type bundles and source maps are left out.
 */
export function readDistScripts(distDir: string): Map<string, string> {
  const scripts = new Map<string, string>();
  listDist(distDir)
    .filter((file) => !file.endsWith('.d.ts') && !file.endsWith('.map'))
    .forEach((file) => {
      const [contents] = readFileContents([path.join(distDir, file)]);
      if (contents !== undefined) scripts.set(file, contents);
    });
  return scripts;
}

/**
 * Calls `onClosed` once, when `input` ends, closes or fails. For the watcher's stdin, whose other
 * end `npm start` holds, that happens when `npm start` exits however it exits, killed outright
 * included. Unlike polling the parent's process id, this cannot be fooled by the id being reused.
 */
export function onInputClosed(input: Readable, onClosed: () => void): void {
  let isClosed = false;
  const handleClosed = () => {
    if (isClosed) return;

    isClosed = true;
    onClosed();
  };
  input.on('end', handleClosed);
  input.on('close', handleClosed);
  input.on('error', handleClosed);
  // `end` is only emitted once the stream is read
  input.resume();
}
