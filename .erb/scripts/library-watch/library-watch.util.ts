/** Helpers for the library watcher that `npm start` runs (`watch-libraries.ts`). */

import fs from 'fs';
import path from 'path';

/** Whether an environment flag like `CI` is set: any value except empty, `false` or `0`. */
function isFlagSet(value: string | undefined): boolean {
  return value !== undefined && !['', 'false', '0'].includes(value.trim().toLowerCase());
}

/**
 * Why `npm start` should not start the library watcher, naming the variable that turned it off, or
 * `undefined` when it should start. E2E and CI never start it: they must test the committed
 * `dist/`, and a fresh build would hide a stale one.
 */
export function getLibraryWatcherSkipReason(
  env: Record<string, string | undefined>,
): string | undefined {
  if (isFlagSet(env.SKIP_START_MAIN)) return 'SKIP_START_MAIN is set (E2E)';

  if (isFlagSet(env.CI)) return `CI=${env.CI}`;

  if (env.PT_NO_LIBRARY_WATCH === 'true') return 'PT_NO_LIBRARY_WATCH=true';

  return undefined;
}

/** Whether `npm start` should start the library watcher; see {@link getLibraryWatcherSkipReason}. */
export function shouldStartLibraryWatcher(env: Record<string, string | undefined>): boolean {
  return getLibraryWatcherSkipReason(env) === undefined;
}

export type SerialDebouncedRunner = { request: () => void };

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

  return { request };
}

/** File paths in `dist/`, relative to it, mapped to their modification times in milliseconds. */
export type DistListing = Map<string, number>;

/**
 * The files in `dist/` that a build did not write: present after it with the modification time they
 * had before it. Type bundles (`*.d.ts`) are never listed, because a separate step writes them.
 */
export function findStaleDistFiles(before: DistListing, after: DistListing): string[] {
  return [...after]
    .filter(([file, modifiedAt]) => !file.endsWith('.d.ts') && before.get(file) === modifiedAt)
    .map(([file]) => file);
}

/** Lists the files under `distDir` with their modification times; empty if it does not exist. */
export function listDist(distDir: string): DistListing {
  const listing: DistListing = new Map();
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(distDir, { recursive: true, withFileTypes: true });
  } catch {
    return listing;
  }

  entries
    .filter((entry) => entry.isFile())
    .forEach((entry) => {
      const filePath = path.join(entry.parentPath, entry.name);
      listing.set(path.relative(distDir, filePath), fs.statSync(filePath).mtimeMs);
    });
  return listing;
}
