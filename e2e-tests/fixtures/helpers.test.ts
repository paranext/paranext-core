/**
 * Unit tests for the window-size precondition, targeted at the Full-HD-vs-1280x800 choice a spec
 * makes with `test.use({ requiredWindowSize })`.
 *
 * `assertDeclaredWindowSize` takes only `evaluate`, not the full Playwright `Page`, so these drive
 * it directly with a stub instead of a real browser connection.
 */
import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  assertDeclaredWindowSize,
  buildLaunchEnv,
  ASSERT_INTERFACE_MODE_TIMEOUT_MS,
  DEFAULT_WINDOW_SIZE,
  isLocalizedAboutMenuItem,
  isPopoverTriggerExpanded,
  killProcessTree,
  LAUNCH_PHASE_TIMEOUT_MS,
} from './helpers';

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

/** A stub whose `evaluate` resolves to the given window size, whatever function is passed in. */
function pageReporting(size: { width: number; height: number }): {
  evaluate: ReturnType<typeof vi.fn>;
} {
  return { evaluate: vi.fn().mockResolvedValue(size) };
}

describe('assertDeclaredWindowSize', () => {
  it('rejects a maximized-with-taskbar window against the Full HD screenshot floor', async () => {
    // A maximized Windows window under a taskbar reports roughly this — short of the 1080 floor by
    // more than the 8px Xvfb tolerance, so a spec that does not override the CDP fixture's default
    // cannot start on the only OS title-bar-reserved-space.spec.ts runs on.
    const page = pageReporting({ width: 1920, height: 1032 });

    await expect(
      assertDeclaredWindowSize(page, { width: 1920, height: 1080 }, 'resize it'),
    ).rejects.toThrow(/declares a 1920x1080 window but the Electron window is 1920x1032/);
  });

  it('accepts the same window against DEFAULT_WINDOW_SIZE', async () => {
    // A spec that does not write evidence screenshots declares DEFAULT_WINDOW_SIZE instead of
    // inheriting the Full HD floor, and the same real window that failed above satisfies it.
    const page = pageReporting({ width: 1920, height: 1032 });

    await expect(
      assertDeclaredWindowSize(page, DEFAULT_WINDOW_SIZE, 'resize it'),
    ).resolves.toBeUndefined();
  });

  it('accepts a window at exactly DEFAULT_WINDOW_SIZE', async () => {
    const page = pageReporting({ width: 1280, height: 800 });

    await expect(
      assertDeclaredWindowSize(page, DEFAULT_WINDOW_SIZE, 'resize it'),
    ).resolves.toBeUndefined();
  });
});

describe('timeout budgets', () => {
  it('gives assertInterfaceMode room to report its own diagnostic before the whole-test timeout fires', () => {
    // assertInterfaceMode runs last in a launch fixture, after phases that can themselves spend
    // part of LAUNCH_PHASE_TIMEOUT_MS, so its own poll must leave a margin rather than claim the
    // full budget — see the constants' TSDoc in helpers.ts for why.
    expect(ASSERT_INTERFACE_MODE_TIMEOUT_MS).toBeLessThan(LAUNCH_PHASE_TIMEOUT_MS);
  });
});

describe('isPopoverTriggerExpanded', () => {
  it('reports expanded when aria-expanded is the string "true"', () => {
    expect(isPopoverTriggerExpanded('true')).toBe(true);
  });

  it('reports collapsed when aria-expanded is "false"', () => {
    expect(isPopoverTriggerExpanded('false')).toBe(false);
  });

  it('reports collapsed when the attribute is absent (null)', () => {
    // getAttribute's real return type is `string | null` (a DOM/Playwright contract), so this
    // case needs an actual null, not undefined.
    // eslint-disable-next-line no-null/no-null
    expect(isPopoverTriggerExpanded(null)).toBe(false);
  });
});

describe('isLocalizedAboutMenuItem', () => {
  it('accepts the About item once its label has been localized to English', () => {
    expect(
      isLocalizedAboutMenuItem({ command: 'platform.about', label: 'About Platform.Bible' }),
    ).toBe(true);
  });

  it('rejects the About item while its label is still the raw menu.data.json placeholder', () => {
    // This is the actual pre-resync shape MenuDataDataProviderEngine's constructor seeds: the
    // command is already correct, but the label has not been through a contribution resync yet.
    expect(isLocalizedAboutMenuItem({ command: 'platform.about', label: '%mainMenu_about%' })).toBe(
      false,
    );
  });

  it('rejects a different item even when its label happens to match', () => {
    // Reject-side coverage for the `command` half of the predicate: a label match alone must not
    // be enough, or the wait could resolve against the wrong menu item.
    expect(
      isLocalizedAboutMenuItem({ command: 'platform.openSettings', label: 'About Platform.Bible' }),
    ).toBe(false);
  });

  it('rejects the About item when it has no label yet', () => {
    expect(isLocalizedAboutMenuItem({ command: 'platform.about' })).toBe(false);
  });
});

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

describe('buildLaunchEnv', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('launches quiet even when the shell exports DEV_NOISY=true', () => {
    // Both ways a launcher could read the shell: the real environment and the `childEnv` copy.
    vi.stubEnv('DEV_NOISY', 'true');
    expect(buildLaunchEnv({ DEV_NOISY: 'true' }, '/tmp/profile').DEV_NOISY).toBe('false');
  });

  it('lets envOverrides turn DEV_NOISY on', () => {
    const env = buildLaunchEnv({ DEV_NOISY: 'false' }, '/tmp/profile', {
      envOverrides: { DEV_NOISY: 'true' },
    });
    expect(env.DEV_NOISY).toBe('true');
  });

  it('hides DevTools when the shell does not set PT_NO_DEVTOOLS', () => {
    // The shell reaches buildLaunchEnv only through `childEnv`; a value in the real environment
    // that `childEnv` lacks must not leak in.
    vi.stubEnv('PT_NO_DEVTOOLS', 'false');
    expect(buildLaunchEnv({}, '/tmp/profile').PT_NO_DEVTOOLS).toBe('true');
  });

  it('shows DevTools when the shell exports PT_NO_DEVTOOLS=false', () => {
    vi.stubEnv('PT_NO_DEVTOOLS', undefined);
    expect(buildLaunchEnv({ PT_NO_DEVTOOLS: 'false' }, '/tmp/profile').PT_NO_DEVTOOLS).toBe(
      'false',
    );
  });

  it('lets envOverrides hide DevTools over the shell value', () => {
    const env = buildLaunchEnv({ PT_NO_DEVTOOLS: 'false' }, '/tmp/profile', {
      envOverrides: { PT_NO_DEVTOOLS: 'true' },
    });
    expect(env.PT_NO_DEVTOOLS).toBe('true');
  });

  it('lets the window grow larger than the screen', () => {
    expect(buildLaunchEnv({}, '/tmp/profile').PT_ALLOW_LARGER_THAN_SCREEN).toBe('true');
  });

  it('leaves the larger-than-screen window to a shell that turns it off', () => {
    expect(
      buildLaunchEnv({ PT_ALLOW_LARGER_THAN_SCREEN: 'false' }, '/tmp/profile')
        .PT_ALLOW_LARGER_THAN_SCREEN,
    ).toBe('false');
  });

  it('lets envOverrides allow a larger-than-screen window over the shell value', () => {
    const env = buildLaunchEnv({ PT_ALLOW_LARGER_THAN_SCREEN: 'false' }, '/tmp/profile', {
      envOverrides: { PT_ALLOW_LARGER_THAN_SCREEN: 'true' },
    });
    expect(env.PT_ALLOW_LARGER_THAN_SCREEN).toBe('true');
  });

  it('pins the test defaults over the shell', () => {
    const env = buildLaunchEnv(
      { NODE_ENV: 'production', PLATFORM_BIBLE_INSTALL_SAMPLE_PROJECT: 'false' },
      '/tmp/profile',
      { isolatedProjectRoot: true },
    );
    expect(env.NODE_ENV).toBe('development');
    expect(env.PLATFORM_BIBLE_INSTALL_SAMPLE_PROJECT).toBe('true');
    expect(env.PLATFORM_BIBLE_PROJECT_ROOT_FOLDER).toBe(path.join('/tmp/profile', 'projects'));
  });

  it('leaves the project root unset unless the launch asks for an isolated one', () => {
    expect(buildLaunchEnv({}, '/tmp/profile').PLATFORM_BIBLE_PROJECT_ROOT_FOLDER).toBeUndefined();
  });

  it('lets envOverrides win over the pinned test defaults', () => {
    const env = buildLaunchEnv({}, '/tmp/profile', {
      isolatedProjectRoot: true,
      envOverrides: {
        NODE_ENV: 'production',
        PLATFORM_BIBLE_INSTALL_SAMPLE_PROJECT: 'false',
        PLATFORM_BIBLE_PROJECT_ROOT_FOLDER: '/elsewhere',
      },
    });
    expect(env.NODE_ENV).toBe('production');
    expect(env.PLATFORM_BIBLE_INSTALL_SAMPLE_PROJECT).toBe('false');
    expect(env.PLATFORM_BIBLE_PROJECT_ROOT_FOLDER).toBe('/elsewhere');
  });
});
