/**
 * Unit tests for {@link killProcessTree}, which the e2e harness and `npm start`'s library watcher
 * both use to end a process and everything it started. Every OS call goes through injected spies,
 * so no real process is signalled.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { killProcessTree } from './process-tree.util';

afterEach(() => {
  vi.restoreAllMocks();
});

/** A {@link killProcessTree} `deps` bundle whose calls are all spies a test can assert on. */
function killProcessTreeDeps() {
  return {
    isPidAlive: vi.fn().mockReturnValue(true),
    execFileSync: vi.fn(),
    kill: vi.fn().mockReturnValue(true),
  };
}

describe('killProcessTree', () => {
  describe('on win32', () => {
    it('walks the whole tree with taskkill when the pid is alive', () => {
      const deps = killProcessTreeDeps();

      killProcessTree(4242, 'SIGKILL', 'win32', deps);

      expect(deps.isPidAlive).toHaveBeenCalledExactlyOnceWith(4242);
      expect(deps.execFileSync).toHaveBeenCalledExactlyOnceWith(
        'taskkill',
        ['/pid', '4242', '/t', '/f'],
        { stdio: 'pipe', timeout: 10_000 },
      );
      expect(deps.kill).not.toHaveBeenCalled();
    });

    it('does not call taskkill when the pid is not alive', () => {
      const deps = killProcessTreeDeps();
      deps.isPidAlive.mockReturnValue(false);

      killProcessTree(4242, 'SIGKILL', 'win32', deps);

      expect(deps.execFileSync).not.toHaveBeenCalled();
    });

    it('warns, but does not throw, when taskkill itself fails', () => {
      const deps = killProcessTreeDeps();
      deps.execFileSync.mockImplementation(() => {
        throw new Error('no such process');
      });
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      expect(() => killProcessTree(4242, 'SIGKILL', 'win32', deps)).not.toThrow();

      expect(warnSpy).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('no such process'));
    });
  });

  describe('on POSIX (darwin/linux)', () => {
    it('signals the process group first, and never falls back when that succeeds', () => {
      const deps = killProcessTreeDeps();

      killProcessTree(4242, 'SIGKILL', 'linux', deps);

      expect(deps.kill).toHaveBeenCalledExactlyOnceWith(-4242, 'SIGKILL');
      expect(deps.execFileSync).not.toHaveBeenCalled();
      expect(deps.isPidAlive).not.toHaveBeenCalled();
    });

    it('falls back to the bare pid when the group signal throws', () => {
      const deps = killProcessTreeDeps();
      deps.kill.mockImplementationOnce(() => {
        throw new Error('ESRCH');
      });

      killProcessTree(4242, 'SIGKILL', 'darwin', deps);

      expect(deps.kill).toHaveBeenNthCalledWith(1, -4242, 'SIGKILL');
      expect(deps.kill).toHaveBeenNthCalledWith(2, 4242, 'SIGKILL');
    });

    it('does not throw when both the group and bare-pid signals fail', () => {
      const deps = killProcessTreeDeps();
      deps.kill.mockImplementation(() => {
        throw new Error('ESRCH');
      });

      expect(() => killProcessTree(4242, 'SIGKILL', 'linux', deps)).not.toThrow();
      expect(deps.kill).toHaveBeenCalledTimes(2);
    });
  });
});
