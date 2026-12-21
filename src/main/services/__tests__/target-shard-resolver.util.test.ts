import { beforeEach, describe, expect, test, vi } from 'vitest';
// `vi.mock` calls are hoisted above these imports, so the resolver resolves against the stubs below
import {
  createTargetShardResolver,
  createTargetWindowShardResolver,
  getShardAnnouncementTimeoutForWindow,
  resolveShardForNamedWindow,
  resolveShardForWindow,
  WINDOW_START_TIMEOUT_MS,
} from '@main/services/target-shard-resolver.util';
import type { ServiceShardIndex } from '@main/services/service-shard-index';

const mocks = vi.hoisted(() => ({
  getTargetWindowId: vi.fn(),
  isWindowReady: vi.fn<(windowId: string) => boolean>(),
  isWindowClosing: vi.fn<(windowId: string) => boolean>(),
  isWindowAbandoned: vi.fn<(windowId: string) => boolean>(),
  isWindowTracked: vi.fn<(windowId: string) => boolean>(),
  loggerWarn: vi.fn(),
}));

vi.mock('@main/services/window-state.service', () => ({
  getTargetWindowId: mocks.getTargetWindowId,
  isWindowReady: mocks.isWindowReady,
  isWindowClosing: mocks.isWindowClosing,
  isWindowAbandoned: mocks.isWindowAbandoned,
  isWindowTracked: mocks.isWindowTracked,
}));
vi.mock('@shared/services/logger.service', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: mocks.loggerWarn, error: vi.fn() },
}));

/** A shard index over the given windows, resolving each window's shard with the given function */
function shardIndex(
  shardWindowIds: string[],
  getShard: (windowId: string) => Promise<unknown>,
): ServiceShardIndex<unknown> {
  return {
    onDidAddShard: vi.fn(() => () => true),
    onDidRemoveShard: vi.fn(() => () => true),
    getShard: vi.fn(getShard),
    getShardNetworkObjectId: vi.fn((windowId: string) =>
      shardWindowIds.includes(windowId) ? `shard-of-window-${windowId}` : undefined,
    ),
    getShardWindowIds: vi.fn(() => shardWindowIds),
  };
}

/**
 * A shard index no window has registered with yet, plus the lever a test pulls to announce one —
 * the state a window is in between becoming routable and its every shard being announced.
 */
function shardIndexAwaitingAnnouncement(getShard: (windowId: string) => Promise<unknown>) {
  const indexedWindowIds: string[] = [];
  const listeners: ((windowId: string) => void)[] = [];
  const index: ServiceShardIndex<unknown> = {
    onDidAddShard: vi.fn((listener: (windowId: string) => void) => {
      listeners.push(listener);
      return () => true;
    }),
    onDidRemoveShard: vi.fn(() => () => true),
    getShard: vi.fn(async (windowId: string) =>
      indexedWindowIds.includes(windowId) ? getShard(windowId) : undefined,
    ),
    getShardNetworkObjectId: vi.fn((windowId: string) =>
      indexedWindowIds.includes(windowId) ? `shard-of-window-${windowId}` : undefined,
    ),
    getShardWindowIds: vi.fn(() => [...indexedWindowIds]),
  };
  return {
    index,
    announceShard(windowId: string) {
      indexedWindowIds.push(windowId);
      listeners.forEach((listener) => listener(windowId));
    },
  };
}

describe('target shard resolver', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getTargetWindowId.mockReturnValue('1');
  });

  test('answers with the shard of the window calls currently route to', async () => {
    const resolve = createTargetShardResolver(
      'TestService',
      shardIndex(['1', '2'], async (windowId) => ({ servedBy: windowId })),
    );
    mocks.getTargetWindowId.mockReturnValue('2');

    expect(await resolve()).toEqual({ servedBy: '2' });
  });

  test('re-resolves per call rather than pinning the window it first answered with', async () => {
    // A router follows the user between windows; caching the first answer would pin every later
    // call to whichever window happened to be the target at startup
    const resolve = createTargetShardResolver(
      'TestService',
      shardIndex(['1', '2'], async (windowId) => ({ servedBy: windowId })),
    );

    expect(await resolve()).toEqual({ servedBy: '1' });
    mocks.getTargetWindowId.mockReturnValue('2');
    expect(await resolve()).toEqual({ servedBy: '2' });
  });

  test('refuses to route rather than guessing when there is no window to route to', async () => {
    const resolve = createTargetShardResolver(
      'TestService',
      shardIndex([], async () => undefined),
    );
    mocks.getTargetWindowId.mockReturnValue(undefined);

    await expect(resolve()).rejects.toThrow('No windows available to route TestService call');
  });

  test('waits for a shard that is moments behind rather than failing the window', async () => {
    // Routing picks a window as soon as it registers its WINDOW service, and a renderer starts all
    // of its shards together — so a call fired at a window in its first instants can arrive
    // between the two. Failing on first look makes that ordinary skew an error.
    const { index, announceShard } = shardIndexAwaitingAnnouncement(async (windowId) => ({
      servedBy: windowId,
    }));
    const resolve = createTargetShardResolver('TestService', index);

    const resolving = resolve();
    announceShard('1');

    expect(await resolving).toEqual({ servedBy: '1' });
  });

  test('says the renderer may still be starting when no shard is announced in time', async () => {
    vi.useFakeTimers();
    try {
      const resolve = createTargetShardResolver(
        'TestService',
        shardIndex([], async () => undefined),
      );

      const resolving = resolve();
      // Take hold of the rejection before advancing the clock. It happens while the timers run, and
      // a promise that rejects with nothing attached to it yet is an unhandled rejection — which
      // Vitest reports as an error against the whole file even though every test in it passed.
      resolving.catch(() => undefined);

      // The wait is bounded: a shard whose own start failed is never announced, and the call has to
      // fail visibly rather than hang on an announcement that is not coming
      await vi.runAllTimersAsync();

      await expect(resolving).rejects.toThrow(
        'TestService for window 1 is not available. The renderer may not have started yet.',
      );
      expect(mocks.loggerWarn).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  test('does not blame startup timing when the window registered a shard that would not resolve', async () => {
    // The lookup reports a genuinely absent object, a request that timed out, and a handler that
    // threw as the same `undefined`. Which one happened is not knowable here — but the window did
    // register, so "the renderer may not have started yet" is the one thing it cannot be, and
    // saying that is how an hour-old wedged window ends up looking like a normal startup race.
    const resolve = createTargetShardResolver(
      'TestService',
      shardIndex(['1'], async () => undefined),
    );

    await expect(resolve()).rejects.toThrow(
      'TestService for window 1 is registered but could not be resolved.',
    );
    expect(mocks.loggerWarn).toHaveBeenCalledWith(expect.stringContaining('window 1'));
  });

  test('lets a failing lookup say what went wrong instead of flattening it into "not available"', async () => {
    const resolve = createTargetShardResolver(
      'TestService',
      shardIndex(['1'], async () => {
        throw new Error('the websocket went away mid-lookup');
      }),
    );

    await expect(resolve()).rejects.toThrow('the websocket went away mid-lookup');
  });
});

describe('target shard resolver that reports which window answered', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getTargetWindowId.mockReturnValue('1');
  });

  test('answers with the window alongside its shard', async () => {
    // A caller that acts on what one window answered has to come back to that same window, and the
    // routing target can move in between — so the window it resolved has to travel with the shard
    // rather than being derived a second time
    const resolve = createTargetWindowShardResolver(
      'TestService',
      shardIndex(['1', '2'], async (windowId) => ({ servedBy: windowId })),
    );
    mocks.getTargetWindowId.mockReturnValue('2');

    expect(await resolve()).toEqual({ windowId: '2', shard: { servedBy: '2' } });
  });

  test('refuses to route rather than guessing when there is no window to route to', async () => {
    const resolve = createTargetWindowShardResolver(
      'TestService',
      shardIndex([], async () => undefined),
    );
    mocks.getTargetWindowId.mockReturnValue(undefined);

    await expect(resolve()).rejects.toThrow('No windows available to route TestService call');
  });
});

describe('resolveShardForWindow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('answers with the shard already indexed for the named window', async () => {
    const index = shardIndex(['1', '2'], async (windowId) => ({ servedBy: windowId }));

    expect(await resolveShardForWindow('TestService', index, '2')).toEqual({ servedBy: '2' });
  });

  test('waits for a late shard announcement for the named window and resolves when it lands', async () => {
    // Same registration skew a routed call waits out, but for a window named up front rather than
    // whichever one routing currently picks
    const { index, announceShard } = shardIndexAwaitingAnnouncement(async (windowId) => ({
      servedBy: windowId,
    }));

    const resolving = resolveShardForWindow('TestService', index, '3');
    announceShard('3');

    expect(await resolving).toEqual({ servedBy: '3' });
  });

  test('throws when the named window never announces a shard within the grace period', async () => {
    vi.useFakeTimers();
    try {
      const index = shardIndex([], async () => undefined);

      const resolving = resolveShardForWindow('TestService', index, '5');
      // Take hold of the rejection before advancing the clock, same reasoning as the equivalent
      // createTargetShardResolver test above: an unattached rejection during the timer run is
      // reported as an unhandled rejection against the whole file.
      resolving.catch(() => undefined);

      await vi.runAllTimersAsync();

      await expect(resolving).rejects.toThrow('is not available');
    } finally {
      vi.useRealTimers();
    }
  });

  test('gives up after the default bound when the caller names none', async () => {
    vi.useFakeTimers();
    try {
      const { index, announceShard } = shardIndexAwaitingAnnouncement(async (windowId) => ({
        servedBy: windowId,
      }));

      const resolving = resolveShardForWindow('TestService', index, '5');
      resolving.catch(() => undefined);

      // A shard that turns up after the default bound arrives too late to rescue this call
      await vi.advanceTimersByTimeAsync(6_000);
      announceShard('5');

      await expect(resolving).rejects.toThrow('is not available');
    } finally {
      vi.useRealTimers();
    }
  });

  test('waits as long as a caller-given bound for a window whose renderer is still starting', async () => {
    // A caller that has just created the window waits out the renderer's whole start, which takes
    // longer than the default bound allows
    vi.useFakeTimers();
    try {
      const { index, announceShard } = shardIndexAwaitingAnnouncement(async (windowId) => ({
        servedBy: windowId,
      }));

      const resolving = resolveShardForWindow('TestService', index, '5', 20_000);
      resolving.catch(() => undefined);

      await vi.advanceTimersByTimeAsync(12_000);
      announceShard('5');

      await expect(resolving).resolves.toEqual({ servedBy: '5' });
    } finally {
      vi.useRealTimers();
    }
  });

  test('still gives up once a caller-given bound runs out', async () => {
    vi.useFakeTimers();
    try {
      const { index, announceShard } = shardIndexAwaitingAnnouncement(async (windowId) => ({
        servedBy: windowId,
      }));

      const resolving = resolveShardForWindow('TestService', index, '5', 20_000);
      resolving.catch(() => undefined);

      await vi.advanceTimersByTimeAsync(21_000);
      announceShard('5');

      await expect(resolving).rejects.toThrow('is not available');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('getShardAnnouncementTimeoutForWindow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('gives a window that is not answering right now its whole renderer start', () => {
    // Never started and reloading after a crash look the same here, and need the same wait
    mocks.isWindowReady.mockReturnValue(false);

    expect(getShardAnnouncementTimeoutForWindow('3')).toBe(WINDOW_START_TIMEOUT_MS);
  });

  test('gives a window that is answering only the short wait', () => {
    mocks.isWindowReady.mockReturnValue(true);

    expect(getShardAnnouncementTimeoutForWindow('3')).toBeLessThan(WINDOW_START_TIMEOUT_MS);
  });
});

describe('resolveShardForNamedWindow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isWindowReady.mockReturnValue(true);
    mocks.isWindowClosing.mockReturnValue(false);
    mocks.isWindowAbandoned.mockReturnValue(false);
    mocks.isWindowTracked.mockReturnValue(true);
  });

  test("answers with the named window's shard when nothing stands in the way", async () => {
    const index = shardIndex(['3'], async (windowId) => ({ servedBy: windowId }));

    await expect(
      resolveShardForNamedWindow('TestService', index, '3', 'Cannot do it in window 3'),
    ).resolves.toEqual({ servedBy: '3' });
  });

  test.each([
    ['is closing', () => mocks.isWindowClosing.mockReturnValue(true), 'that window is closing.'],
    ['has closed', () => mocks.isWindowTracked.mockReturnValue(false), 'that window has closed.'],
    [
      'was given up on',
      () => mocks.isWindowAbandoned.mockReturnValue(true),
      'that window stopped working and was given up on.',
    ],
  ])('refuses a window that %s before asking for its shard', async (_state, arrange, reason) => {
    arrange();
    const index = shardIndex(['3'], async (windowId) => ({ servedBy: windowId }));

    await expect(
      resolveShardForNamedWindow('TestService', index, '3', 'Cannot do it in window 3'),
    ).rejects.toThrow(`Cannot do it in window 3: ${reason}`);
    expect(index.getShard).not.toHaveBeenCalled();
  });

  test.each([
    ['its close is decided', () => mocks.isWindowClosing.mockReturnValue(true), 'is closing'],
    ['it goes away', () => mocks.isWindowTracked.mockReturnValue(false), 'has closed'],
  ])('refuses a window when %s while it is starting', async (_event, arrange, reason) => {
    vi.useFakeTimers();
    try {
      mocks.isWindowReady.mockReturnValue(false);
      const { index, announceShard } = shardIndexAwaitingAnnouncement(async (windowId) => ({
        servedBy: windowId,
      }));

      const resolving = resolveShardForNamedWindow(
        'TestService',
        index,
        '3',
        'Cannot do it in window 3',
      );
      resolving.catch(() => undefined);

      await vi.advanceTimersByTimeAsync(12_000);
      arrange();
      announceShard('3');

      await expect(resolving).rejects.toThrow(`Cannot do it in window 3: that window ${reason}.`);
    } finally {
      vi.useRealTimers();
    }
  });

  test('does not refuse a window marked given up on once it has announced its shard', async () => {
    // A page is running in it after all: the mark is cleared only by a different service's
    // registration, which may simply not have landed yet
    vi.useFakeTimers();
    try {
      mocks.isWindowReady.mockReturnValue(false);
      const { index, announceShard } = shardIndexAwaitingAnnouncement(async (windowId) => ({
        servedBy: windowId,
      }));

      const resolving = resolveShardForNamedWindow(
        'TestService',
        index,
        '3',
        'Cannot do it in window 3',
      );
      resolving.catch(() => undefined);

      await vi.advanceTimersByTimeAsync(1_000);
      mocks.isWindowAbandoned.mockReturnValue(true);
      announceShard('3');

      await expect(resolving).resolves.toEqual({ servedBy: '3' });
    } finally {
      vi.useRealTimers();
    }
  });
});
