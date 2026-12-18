/**
 * Ending an OS process together with everything it started. Shared by the e2e harness
 * (`e2e-tests/fixtures/helpers.ts` re-exports it) and by `npm start`'s library watcher, so the
 * platform differences are handled, and tested, in one place.
 *
 * Imports only the Node standard library: the e2e harness loads this outside webpack, and the
 * renderer dev config loads it while webpack starts.
 */
import { execFileSync, type ExecFileSyncOptions } from 'node:child_process';
import { constants } from 'node:os';

/**
 * A signal name, the same type as `Signal`. Named through `os.constants` because ESLint's
 * `no-undef` does not see TypeScript's global `NodeJS` namespace in `.erb`.
 */
export type Signal = keyof typeof constants.signals;

/**
 * Whether a process is still running.
 *
 * EPERM counts as ALIVE. The signal was refused, which only happens for a process that exists — on
 * Windows, and for a pid owned by another user. Reading that as dead is the dangerous direction,
 * because every caller uses this to decide whether destroying a developer's files is safe.
 */
export function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // `.code` is the only way to tell EPERM from ESRCH
    return error instanceof Error && 'code' in error && error.code === 'EPERM';
  }
}

/** Seams {@link killProcessTree} calls through, so a test can watch or fake them. */
export interface KillProcessTreeDeps {
  isPidAlive: (pid: number) => boolean;
  execFileSync: (file: string, args: readonly string[], options: ExecFileSyncOptions) => unknown;
  kill: (pid: number, signal: Signal) => boolean;
}

const defaultKillProcessTreeDeps: KillProcessTreeDeps = {
  isPidAlive,
  execFileSync,
  kill: (pid, signal) => process.kill(pid, signal),
};

/**
 * Kill an OS process AND everything it spawned, addressed the way the platform actually makes that
 * possible.
 *
 * On POSIX, `-pid` signals the whole process group a `detached: true` launch put the process in;
 * `pid` alone is the fallback for whatever that misses. Windows has no process groups, so `-pid`
 * throws there and a plain `process.kill(pid, …)` reaches exactly one process. A process launched
 * through `shell: true` is a `cmd.exe` wrapper, so that one process is not even the program:
 * killing it leaves the program and its whole tree running. For an Electron app launched by
 * Playwright (which starts Electron through `shell: true`, see
 * `playwright-core/lib/server/electron/electron.js`) that tree is the renderer and utility
 * processes, the extension host, and the `dotnet watch` .NET data provider with its own
 * descendants. The orphaned app keeps the fixed WebSocket port bound, so the next launch's server
 * fails with EADDRINUSE and its renderer connects to the leftover app instead of its own, and it
 * holds the Chromium cache files the profile cleanup then cannot delete.
 *
 * `taskkill /pid <pid> /t /f` asks Windows to walk the tree down from that wrapper instead.
 *
 * `deps` lets a test substitute every OS call this makes without touching a real process.
 *
 * On win32, `signal` is not used: `taskkill /f` is always a forced kill, so passing `'SIGTERM'`
 * there does not ask for — or get — a graceful stop.
 */
export function killProcessTree(
  pid: number,
  signal: Signal,
  platform: typeof process.platform = process.platform,
  deps: KillProcessTreeDeps = defaultKillProcessTreeDeps,
): void {
  if (platform === 'win32') {
    if (!deps.isPidAlive(pid)) return;

    try {
      deps.execFileSync('taskkill', ['/pid', String(pid), '/t', '/f'], {
        stdio: 'pipe',
        timeout: 10_000,
      });
    } catch (error) {
      console.warn(
        `taskkill for pid ${pid} did not complete cleanly: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
    return;
  }

  try {
    deps.kill(-pid, signal);
  } catch {
    // Process group may already be gone — fall back to single-process kill
    try {
      deps.kill(pid, signal);
    } catch {
      /* already dead */
    }
  }
}
