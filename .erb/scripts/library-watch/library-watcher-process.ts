/**
 * Starts and stops the library watcher (`watch-libraries.ts`) from `npm start`'s renderer dev
 * server, which rebuilds platform-bible-react and platform-bible-utils while the app runs.
 */
import { spawn, type SpawnOptions } from 'child_process';
import { killProcessTree, type Signal } from '../process-tree.util';
import { getLibraryWatcherSkipReason, PARENT_PIPE_ENV } from './library-watch.util';

/** The part of a spawned `ChildProcess` the watcher's lifecycle reads. */
export interface LibraryWatcherChild {
  readonly pid?: number;
  on(event: 'close', listener: (code: number | null) => void): unknown;
  on(event: 'error', listener: (error: Error) => void): unknown;
}

/** Signals and the `exit` event the watcher stops on. */
export type LibraryWatcherStopEvent = 'exit' | 'SIGINT' | 'SIGTERM' | 'SIGHUP';

/** Seams {@link startLibraryWatcher} calls through, so a test can watch or fake them. */
export interface LibraryWatcherDeps {
  platform: typeof process.platform;
  spawn: (command: string, options: SpawnOptions) => LibraryWatcherChild;
  killProcessTree: (pid: number, signal: Signal, platform: typeof process.platform) => void;
  onProcessEvent: (event: LibraryWatcherStopEvent, listener: () => void) => void;
  exit: (code: number) => void;
  log: (message: string) => void;
  warn: (message: string) => void;
  error: (error: Error) => void;
}

const defaultLibraryWatcherDeps: LibraryWatcherDeps = {
  platform: process.platform,
  spawn,
  killProcessTree,
  onProcessEvent: (event, listener) => {
    if (event === 'exit') process.on('exit', listener);
    else process.on(event, listener);
  },
  exit: (code) => process.exit(code),
  log: (message) => console.log(message),
  warn: (message) => console.warn(message),
  error: (error) => console.error(error),
};

export type LibraryWatcher = { stop: () => void };

/**
 * Starts the library watcher unless `env` turns it off (see {@link getLibraryWatcherSkipReason}),
 * and stops it when this process ends. Returns `undefined` when it was not started.
 *
 * The watcher is deliberately not tied to the other `npm start` children: when one of those closes,
 * they are all killed and `npm start` exits. The watcher is a convenience; if it stops, the app
 * keeps running without library hot reload, and a warning says so.
 */
export function startLibraryWatcher(
  env: Record<string, string | undefined>,
  deps: LibraryWatcherDeps = defaultLibraryWatcherDeps,
): LibraryWatcher | undefined {
  const skipReason = getLibraryWatcherSkipReason(env);
  if (skipReason !== undefined) {
    deps.log(`Library watcher not started: ${skipReason}.`);
    return undefined;
  }

  deps.log('Starting library watcher...');
  // On POSIX the watcher leads its own process group, so the whole tree (shell, npm, tsx) can be
  // ended at once. Killing only the shell would orphan the watcher.
  const watcher = deps.spawn('npm run start:libraries', {
    // The listeners below miss this process being killed outright, so it also holds the watcher's
    // stdin open: the operating system closes that pipe when this process ends, however it ends,
    // and the watcher stops when it sees it close
    env: { ...env, [PARENT_PIPE_ENV]: '1' },
    shell: true,
    stdio: ['pipe', 'inherit', 'inherit'],
    detached: deps.platform !== 'win32',
  });
  let isClosed = false;
  let isStopping = false;

  const stop = () => {
    const { pid } = watcher;
    if (pid === undefined || isClosed || isStopping) return;

    isStopping = true;
    deps.killProcessTree(pid, 'SIGTERM', deps.platform);
  };

  watcher.on('close', (code) => {
    isClosed = true;
    if (isStopping) return;

    deps.warn(
      `Library watcher stopped (code ${code}). Library changes will not reload until npm start restarts.`,
    );
  });
  watcher.on('error', (error) => deps.error(error));

  deps.onProcessEvent('exit', stop);
  // The watcher is in its own process group, so a terminal's Ctrl+C does not reach it. These
  // listeners only stop it: webpack-dev-server's own SIGINT and SIGTERM listeners still close the
  // compiler (which writes the persistent cache) and exit.
  deps.onProcessEvent('SIGINT', stop);
  deps.onProcessEvent('SIGTERM', stop);
  // webpack-dev-server does not handle SIGHUP, and listening for it replaces Node's default of
  // exiting, so exit as that default would (128 + 1)
  deps.onProcessEvent('SIGHUP', () => {
    stop();
    deps.exit(129);
  });

  return { stop };
}
