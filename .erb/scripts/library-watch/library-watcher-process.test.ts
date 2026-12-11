import { EventEmitter } from 'events';
import { describe, expect, it, vi } from 'vitest';
import {
  type LibraryWatcherDeps,
  type LibraryWatcherStopEvent,
  startLibraryWatcher,
  WINDOWS_GRACEFUL_STOP_MS,
} from './library-watcher-process';

/** A spawned watcher the test can close by emitting `close`. */
class FakeWatcherChild extends EventEmitter {
  readonly stdin = { destroy: vi.fn() };

  constructor(readonly pid: number | undefined) {
    super();
  }
}

/** Deps whose calls are all spies, plus the fake child and the process listeners they registered. */
function fakeDeps(platform: typeof process.platform = 'linux') {
  const child = new FakeWatcherChild(4242);
  const processListeners = new Map<LibraryWatcherStopEvent, () => void>();
  const timers: { callback: () => void; ms: number }[] = [];
  const deps = {
    platform,
    spawn: vi.fn(() => child),
    killProcessTree: vi.fn(),
    onProcessEvent: vi.fn((event: LibraryWatcherStopEvent, listener: () => void) => {
      processListeners.set(event, listener);
    }),
    setTimer: vi.fn((callback: () => void, ms: number) => {
      timers.push({ callback, ms });
    }),
    exit: vi.fn(),
    log: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  } satisfies LibraryWatcherDeps;
  /** Runs the listener the watcher registered for `event`, as the process would. */
  const emitProcessEvent = (event: LibraryWatcherStopEvent) => processListeners.get(event)?.();
  /** Runs every timer the watcher set, as if they had all come due. */
  const runTimers = () => timers.splice(0).forEach(({ callback }) => callback());
  return { child, deps, emitProcessEvent, runTimers };
}

const DEV_ENV = { HOME: '/home/dev' };

describe('startLibraryWatcher', () => {
  it('does not start when the environment turns it off', () => {
    const { deps } = fakeDeps();

    expect(startLibraryWatcher({ CI: 'true' }, deps)).toBeUndefined();

    expect(deps.spawn).not.toHaveBeenCalled();
    expect(deps.onProcessEvent).not.toHaveBeenCalled();
    expect(deps.log).toHaveBeenCalledWith(expect.stringContaining('not started'));
  });

  it('spawns the watcher detached on POSIX, so it leads its own process group', () => {
    const { deps } = fakeDeps('linux');

    startLibraryWatcher(DEV_ENV, deps);

    expect(deps.spawn).toHaveBeenCalledExactlyOnceWith('npm run start:libraries', {
      env: { HOME: '/home/dev', PT_LIBRARY_WATCH_PARENT_PIPE: '1' },
      shell: true,
      stdio: ['pipe', 'inherit', 'inherit'],
      detached: true,
    });
  });

  it('spawns the watcher attached on Windows, which has no process groups', () => {
    const { deps } = fakeDeps('win32');

    startLibraryWatcher(DEV_ENV, deps);

    expect(deps.spawn).toHaveBeenCalledWith(
      'npm run start:libraries',
      expect.objectContaining({ detached: false }),
    );
  });

  it('kills the whole watcher tree with SIGTERM on the platform it was started on', () => {
    const { deps } = fakeDeps('darwin');

    startLibraryWatcher(DEV_ENV, deps)?.stop();

    expect(deps.killProcessTree).toHaveBeenCalledExactlyOnceWith(4242, 'SIGTERM', 'darwin');
  });

  it("on Windows, closes the watcher's stdin so it stops itself, and kills it only after a grace period", () => {
    const { child, deps, runTimers } = fakeDeps('win32');

    startLibraryWatcher(DEV_ENV, deps)?.stop();

    expect(child.stdin.destroy).toHaveBeenCalledOnce();
    expect(deps.killProcessTree).not.toHaveBeenCalled();
    expect(deps.setTimer).toHaveBeenCalledExactlyOnceWith(
      expect.any(Function),
      WINDOWS_GRACEFUL_STOP_MS,
    );

    runTimers();

    expect(deps.killProcessTree).toHaveBeenCalledExactlyOnceWith(4242, 'SIGTERM', 'win32');
  });

  it('on Windows, does not kill a watcher that stopped itself within the grace period', () => {
    const { child, deps, runTimers } = fakeDeps('win32');

    startLibraryWatcher(DEV_ENV, deps)?.stop();
    child.emit('close', 0);
    runTimers();

    expect(deps.killProcessTree).not.toHaveBeenCalled();
    expect(deps.warn).not.toHaveBeenCalled();
  });

  it("on Windows, closes the watcher's stdin rather than killing it when this process exits", () => {
    const { child, deps, emitProcessEvent } = fakeDeps('win32');
    startLibraryWatcher(DEV_ENV, deps);

    emitProcessEvent('exit');

    expect(child.stdin.destroy).toHaveBeenCalledOnce();
    expect(deps.killProcessTree).not.toHaveBeenCalled();
  });

  it("on POSIX, kills the watcher's tree without touching its stdin", () => {
    const { child, deps } = fakeDeps('linux');

    startLibraryWatcher(DEV_ENV, deps)?.stop();

    expect(child.stdin.destroy).not.toHaveBeenCalled();
    expect(deps.setTimer).not.toHaveBeenCalled();
  });

  it('stops only once, however many times it is asked', () => {
    const { deps, emitProcessEvent } = fakeDeps();
    const watcher = startLibraryWatcher(DEV_ENV, deps);

    watcher?.stop();
    emitProcessEvent('SIGINT');
    emitProcessEvent('exit');

    expect(deps.killProcessTree).toHaveBeenCalledOnce();
  });

  it('does not kill a watcher that has already closed', () => {
    const { child, deps } = fakeDeps();
    const watcher = startLibraryWatcher(DEV_ENV, deps);

    child.emit('close', 1);
    watcher?.stop();

    expect(deps.killProcessTree).not.toHaveBeenCalled();
  });

  it('does not kill anything when the spawn produced no pid', () => {
    const { deps } = fakeDeps();
    deps.spawn.mockReturnValue(new FakeWatcherChild(undefined));

    startLibraryWatcher(DEV_ENV, deps)?.stop();

    expect(deps.killProcessTree).not.toHaveBeenCalled();
  });

  it('warns when the watcher closes on its own', () => {
    const { child, deps } = fakeDeps();
    startLibraryWatcher(DEV_ENV, deps);

    child.emit('close', 1);

    expect(deps.warn).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('Library watcher stopped (code 1)'),
    );
  });

  it('does not warn when the watcher closes because it was stopped', () => {
    const { child, deps } = fakeDeps();
    const watcher = startLibraryWatcher(DEV_ENV, deps);

    watcher?.stop();
    child.emit('close', 143);

    expect(deps.warn).not.toHaveBeenCalled();
  });

  it('stops the watcher on SIGINT, SIGTERM and exit without exiting itself', () => {
    (['SIGINT', 'SIGTERM', 'exit'] as const).forEach((event) => {
      const { deps, emitProcessEvent } = fakeDeps();
      startLibraryWatcher(DEV_ENV, deps);

      emitProcessEvent(event);

      expect(deps.killProcessTree).toHaveBeenCalledOnce();
      // webpack-dev-server's own listeners decide how the process ends
      expect(deps.exit).not.toHaveBeenCalled();
    });
  });

  it('stops the watcher on SIGHUP and exits with 129, as Node would without a listener', () => {
    const { deps, emitProcessEvent } = fakeDeps();
    startLibraryWatcher(DEV_ENV, deps);

    emitProcessEvent('SIGHUP');

    expect(deps.killProcessTree).toHaveBeenCalledOnce();
    expect(deps.exit).toHaveBeenCalledExactlyOnceWith(129);
  });

  it('reports a spawn error without stopping npm start', () => {
    const { child, deps } = fakeDeps();
    startLibraryWatcher(DEV_ENV, deps);
    const spawnError = new Error('spawn npm ENOENT');

    child.emit('error', spawnError);

    expect(deps.error).toHaveBeenCalledExactlyOnceWith(spawnError);
    expect(deps.exit).not.toHaveBeenCalled();
  });
});
