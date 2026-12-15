import { renderHook, act } from '@testing-library/react';
import { vi } from 'vitest';
import { sendCommand } from '@shared/services/command.service';
import { getNetworkEvent } from '@shared/services/network.service';
import { projectLookupService } from '@shared/services/project-lookup.service';
import {
  resetSyncActivity,
  setSyncActivity,
  setSyncActivityUnknown,
} from '@renderer/services/sync-activity-store';
import type { SyncProgressEvent, SyncState } from 'paratext-bible-send-receive';
import type { UnsyncedChangeSets } from './use-unsynced-changes.hook';
import {
  SYNC_SEED_RETRY_INTERVAL_MS,
  SYNC_SEED_RETRY_WINDOW_MS,
  SYNC_SETTLE_TIMEOUT_MS,
  useSyncStatus,
} from './use-sync-status.hook';

vi.mock('@shared/services/command.service', () => ({ sendCommand: vi.fn() }));
vi.mock('@shared/services/network.service', () => ({
  getNetworkEvent: vi.fn(() => vi.fn(() => vi.fn())),
  // `network-object.service` reaches this module through a namespace import and subscribes at
  // module scope, so the factory has to carry this export even though no test here fires it.
  onDidDisconnectClient: vi.fn(() => vi.fn()),
}));
vi.mock('@shared/services/logger.service', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
vi.mock('@shared/services/project-lookup.service', () => ({
  projectLookupService: { getMetadataForAllProjects: vi.fn(async () => []) },
}));

/**
 * What the mocked `useUnsyncedChanges` returns. A held value rather than a fresh object per call,
 * because the real hook keeps the sets' identity while they are unchanged and the name lookup is
 * keyed on it — a new object on every render would re-run the lookup forever.
 */
const unsyncedChanges = vi.hoisted(() => {
  const state: { sets: UnsyncedChangeSets | undefined } = { sets: undefined };
  return state;
});
vi.mock('./use-unsynced-changes.hook', () => ({ useUnsyncedChanges: () => unsyncedChanges.sets }));

/** Frozen sets in the shape `useUnsyncedChanges` reports. */
function unsyncedSets(
  toSend: readonly string[],
  toReceive: readonly string[] = [],
  isRechecking = false,
): UnsyncedChangeSets {
  return Object.freeze({
    toSend: Object.freeze([...toSend]),
    toReceive: Object.freeze([...toReceive]),
    isRechecking,
  });
}

// --- Helpers ---

/**
 * Captures the callbacks the hook subscribes to each network event with, keyed by event name, so
 * tests can fire them individually. Must be installed before `renderHook`.
 */
function captureEventCallbacks() {
  const callbacks = new Map<string, (payload: unknown) => void>();
  vi.mocked(getNetworkEvent).mockImplementation(
    (eventName: string) =>
      // getNetworkEvent returns PlatformEvent, whose generic signature (parameterized per event
      // name) is incompatible with a single vi.fn implementation shared across every event name.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      vi.fn((cb: (payload: unknown) => void) => {
        callbacks.set(eventName, cb);
        return vi.fn();
      }) as never,
  );
  return {
    emitSyncStateChanged: (payload: SyncProgressEvent) => {
      const cb = callbacks.get('paratextBibleSendReceive.onSyncStateChanged');
      if (!cb) throw new Error('onSyncStateChanged callback was not captured');
      act(() => cb(payload));
    },
    emitExtensionsReloaded: () => {
      const cb = callbacks.get('platform.onDidReloadExtensions');
      if (!cb) throw new Error('onDidReloadExtensions callback was not captured');
      act(() => cb(undefined));
    },
  };
}

/** A queued answer that `sendCommand` resolves only after some fake time has passed. */
type DelayedAnswer = { delayMs: number; answer: unknown };

/**
 * Marks a queued answer as slow, so the read stays in flight across a microtask flush. That is the
 * only way to observe what the hook shows WHILE a read is pending, since a flush would otherwise
 * settle the read and the rendering it drives in the same step.
 */
function delayedAnswer(answer: unknown, delayMs: number): DelayedAnswer {
  return { delayMs, answer };
}

function isDelayedAnswer(answer: unknown): answer is DelayedAnswer {
  if (typeof answer !== 'object' || !answer) return false;
  return 'delayMs' in answer && 'answer' in answer;
}

/**
 * Routes `sendCommand` to per-command answer queues so `getSyncState` and `getSyncActivity` can be
 * mocked independently in the same test. Each command repeats its last answer once its queue is
 * exhausted, matching `mockAvailabilityAnswers`'s style in the sibling
 * `use-send-receive-availability.hook.test.ts`.
 */
function mockCommands() {
  const queues = new Map<string, (unknown | Error)[]>();
  const indices = new Map<string, number>();

  const implementation = async (command: string) => {
    const queue = queues.get(command);
    if (!queue || queue.length === 0) throw new Error(`No mocked answer for ${command}`);
    const index = Math.min((indices.get(command) ?? -1) + 1, queue.length - 1);
    indices.set(command, index);
    const answer = queue[index];
    if (answer instanceof Error) throw answer;
    if (isDelayedAnswer(answer)) {
      await new Promise((resolve) => {
        setTimeout(resolve, answer.delayMs);
      });
      return answer.answer;
    }
    return answer;
  };
  // sendCommand's return type is resolved from the command name, so no single implementation
  // satisfies its generic signature; every mock of it in this repo asserts through.
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  vi.mocked(sendCommand).mockImplementation(implementation as unknown as typeof sendCommand);

  return {
    mockGetSyncState: (...answers: (Partial<SyncState> | DelayedAnswer | Error)[]) =>
      queues.set('paratextBibleSendReceive.getSyncState', answers),
    countGetSyncStateCalls: () =>
      vi
        .mocked(sendCommand)
        .mock.calls.filter((call) => call[0] === 'paratextBibleSendReceive.getSyncState').length,
  };
}

function mockProjectNames(namesById: Record<string, string>) {
  const metadata = Object.entries(namesById).map(([id, name]) => ({ id, name }));
  // mockResolvedValue's parameter type comes from the real service's full metadata shape; the hook
  // reads only `id`/`name`, so asserting through avoids fabricating every other required field.
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  vi.mocked(projectLookupService.getMetadataForAllProjects).mockResolvedValue(metadata as never);
}

function mockProjectName(projectId: string, name: string) {
  mockProjectNames({ [projectId]: name });
}

/**
 * A snapshot of a session whose last sync has finished, carrying `resultsInfo` verbatim so a test
 * can hand the hook the malformed shapes it has to survive as well as well-formed ones.
 */
function completedStateWithResults(
  resultsInfo: unknown,
  sendReceiveDate = '2026-08-24T00:00:00Z',
): Partial<SyncState> {
  return {
    isSyncing: false,
    lastRequestedProjectIds: [],
    // `resultsInfo` is deliberately typed `unknown` here: these tests cover what the hook does with
    // wire data that does NOT match the declared shape, which is unexpressible through `ResultsData`.
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    lastResults: {
      sendReceiveDate,
      resultsInfo,
    } as SyncState['lastResults'],
  };
}

/**
 * A completed sync in which each project reported the given `resultStatus`. `sendReceiveDate` dates
 * the verdict, which is what orders it against the backend's own outcome time. Omitted, it is a
 * fixed date earlier than any outcome time these tests use, not an absent one; see
 * {@link undatedCompletedStateFor} for results that carry no date.
 */
function completedStateFor(
  statusByProjectId: Record<string, string>,
  sendReceiveDate?: string,
): Partial<SyncState> {
  return completedStateWithResults(
    Object.fromEntries(
      Object.entries(statusByProjectId).map(([projectId, resultStatus]) => [
        projectId,
        { id: projectId, resultStatus },
      ]),
    ),
    sendReceiveDate,
  );
}

/** As {@link completedStateFor}, but from a build whose results carry no date at all. */
function undatedCompletedStateFor(statusByProjectId: Record<string, string>): Partial<SyncState> {
  const state = completedStateFor(statusByProjectId);
  return {
    ...state,
    // The declared shape requires `sendReceiveDate`; this covers wire data that omits it.
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    lastResults: { resultsInfo: state.lastResults?.resultsInfo } as SyncState['lastResults'],
  };
}

/**
 * Pre-seeds the shared sync-activity store, standing in for `initSyncActivityService` having
 * already seeded it before this hook renders. Called BEFORE `renderHook`.
 *
 * The activity signal is no longer this hook's to fetch: one startup service owns the subscription,
 * the seed and its retries, and every consumer reads the store. So these tests supply that input
 * directly, and the seeding/retry/validation behaviour is covered in
 * `src/renderer/services/sync-activity-service.test.ts`.
 */
function seedActivity(snapshot: Parameters<typeof setSyncActivity>[0]) {
  setSyncActivity(snapshot);
}

/** Pushes a later activity snapshot while the hook is mounted. */
function pushActivity(snapshot: Parameters<typeof setSyncActivity>[0]) {
  act(() => setSyncActivity(snapshot));
}

/** Puts the activity signal back to "could not tell". */
function pushActivityUnknown() {
  act(() => setSyncActivityUnknown());
}

describe('useSyncStatus', () => {
  let commands: ReturnType<typeof mockCommands>;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    resetSyncActivity();
    commands = mockCommands();
    // Quiet baseline so a test that only sets up the claim doesn't hang on an unmocked queue, and so
    // the activity signal contributes nothing unless a test says otherwise.
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    seedActivity({ isSyncing: false, projectIds: [] });
    // Not yet known, which is what the unsynced-changes hook reports before its own seed answers.
    unsyncedChanges.sets = undefined;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reports syncing when only the backend activity signal says so', async () => {
    // Regression guard for the Simple-mode startup case this feature exists for:
    // startup-tasks.ts calls the dotnet command directly, so the extension raises no claim and
    // getSyncState answers isSyncing: false. Without the activity union this reports idle.
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    seedActivity({ isSyncing: true, projectIds: [] });

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('syncing');
    expect(result.current.syncingProjects).toEqual([]);
  });

  it('advances runEpoch only when a run opens after another ended, with status syncing throughout', async () => {
    commands.mockGetSyncState({ isSyncing: true, lastRequestedProjectIds: [] });
    seedActivity({ isSyncing: true, projectIds: [] });
    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    // The first run opening is not a change of run.
    expect(result.current.runEpoch).toBe(0);

    pushActivity({ isSyncing: false, projectIds: [], outcome: 'failed' });
    pushActivity({ isSyncing: true, projectIds: ['b'] });

    // The claim still says `syncing`, so the status cannot show the change of run.
    expect(result.current.status).toBe('syncing');
    expect(result.current.runEpoch).toBe(1);
  });

  it('does not advance runEpoch when the backend reports a run the claim announced after the last one ended', async () => {
    const { emitSyncStateChanged } = captureEventCallbacks();
    commands.mockGetSyncState(
      { isSyncing: true, lastRequestedProjectIds: [] },
      completedStateFor({ a: 'succeeded' }),
      { isSyncing: true, lastRequestedProjectIds: [], syncingProjectIds: ['b'] },
    );
    seedActivity({ isSyncing: true, projectIds: ['a'] });
    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    // Run A ends on both signals.
    pushActivity({ isSyncing: false, projectIds: [], outcome: 'succeeded' });
    emitSyncStateChanged({ isSyncing: false });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('synced');

    // The claim announces run B, and only then does the backend report it.
    emitSyncStateChanged({ isSyncing: true });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    pushActivity({ isSyncing: true, projectIds: ['b'] });

    expect(result.current.status).toBe('syncing');
    expect(result.current.runEpoch).toBe(0);
  });

  it('names projects once the backend resolves its merge set', async () => {
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    seedActivity({ isSyncing: true, projectIds: [] });
    mockProjectName('PROJ1', 'HNF');
    captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('syncing');

    pushActivity({ isSyncing: true, projectIds: ['PROJ1'] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.syncingProjects).toEqual([{ projectId: 'PROJ1', name: 'HNF' }]);
  });

  it('stays syncing while either input says syncing, and clearing only one does not drop to idle', async () => {
    commands.mockGetSyncState({
      isSyncing: true,
      syncingProjectIds: ['PROJ1'],
      lastRequestedProjectIds: [],
    });
    seedActivity({ isSyncing: true, projectIds: ['PROJ1'] });
    captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('syncing');

    // The backend clears first; the extension claim has not released yet.
    pushActivity({ isSyncing: false, projectIds: [] });

    expect(result.current.status).toBe('syncing');
  });

  it('falls back to the claim alone when the activity command is unavailable', async () => {
    // Public Platform.Bible, or a Paratext 10 build predating this signal: getSyncActivity
    // rejects (rather than answering) for the life of the hook, and the toolbar must still be
    // truthful about a claim-visible sync.
    commands.mockGetSyncState({
      isSyncing: true,
      syncingProjectIds: ['PROJ1'],
      lastRequestedProjectIds: [],
    });
    // No activity snapshot at all: the store's initial "could not tell".

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('syncing');
  });

  it('keeps activity-derived project ids through a claim event that clears the claim set', async () => {
    // Regression guard for two writers on one piece of state: handleSyncStateChanged deliberately
    // clears syncingProjectIds before re-reading it. If the activity handler wrote into that same
    // state, this clear would wipe the activity-derived ids too, and the activity signal's PROJ1
    // would be gone for good once the claim's re-read came back naming no projects of its own.
    commands.mockGetSyncState(
      { isSyncing: true, syncingProjectIds: ['PROJ1'], lastRequestedProjectIds: [] },
      // The re-read after the event: the claim no longer names any project, so what the hook shows
      // from here on can only come from the activity signal's own state.
      { isSyncing: false, lastRequestedProjectIds: [] },
    );
    seedActivity({ isSyncing: true, projectIds: ['PROJ1'] });
    mockProjectName('PROJ1', 'HNF');
    const { emitSyncStateChanged } = captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.syncingProjects).toEqual([{ projectId: 'PROJ1', name: 'HNF' }]);

    emitSyncStateChanged({ isSyncing: true });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('syncing');
    expect(result.current.syncingProjects).toEqual([{ projectId: 'PROJ1', name: 'HNF' }]);
  });

  it('names no projects while the claim re-read is in flight, rather than a stale activity set', async () => {
    // handleSyncStateChanged clears the claim set before re-reading it, so an empty claim set means
    // "the claim names nothing" only once that read has answered. Treating the deliberate clear as
    // an answer would hand the gap to the activity signal, whose snapshot can still name the
    // project the claim has just stopped reporting — a name the user would see for the read's
    // length. PROJ2 is that project: the claim drops it, the stale activity snapshot still has it.
    const slowReadMs = 5000;
    commands.mockGetSyncState(
      { isSyncing: true, syncingProjectIds: ['PROJ1', 'PROJ2'], lastRequestedProjectIds: [] },
      delayedAnswer(
        { isSyncing: true, syncingProjectIds: ['PROJ1'], lastRequestedProjectIds: [] },
        slowReadMs,
      ),
    );
    seedActivity({ isSyncing: true, projectIds: ['PROJ1', 'PROJ2'] });
    mockProjectNames({ PROJ1: 'HNF', PROJ2: 'XYZ' });
    const { emitSyncStateChanged } = captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.syncingProjects).toEqual([
      { projectId: 'PROJ1', name: 'HNF' },
      { projectId: 'PROJ2', name: 'XYZ' },
    ]);

    // PROJ2 finished, so the claim releases it and reports the shrunken set as `isSyncing: true`.
    emitSyncStateChanged({ isSyncing: true });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    // Mid-read: nothing is named. The activity signal must not fill the gap with PROJ2.
    expect(result.current.syncingProjects).toEqual([]);
    // The status never goes quiet during the window — only the names are withheld.
    expect(result.current.status).toBe('syncing');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(slowReadMs);
    });

    expect(result.current.syncingProjects).toEqual([{ projectId: 'PROJ1', name: 'HNF' }]);
  });

  it('reports syncing when the claim read fails but the activity signal says syncing', async () => {
    // Regression guard: `unknown` means "the claim could not tell", not "nothing is syncing". The
    // union must win over an `unknown` claim just as it wins over `idle`.
    commands.mockGetSyncState(new Error('extension host not ready'));
    seedActivity({ isSyncing: true, projectIds: [] });

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SYNC_SEED_RETRY_WINDOW_MS + 1000);
    });

    expect(result.current.status).toBe('syncing');
  });

  it('reports unknown once the claim seed exhausts its retry window with no answer', async () => {
    // The other half of the same case: with no activity signal claiming a sync either, running out
    // of retry budget must be reported as `unknown`, and must never fall back to `idle` — that
    // would claim nothing has synced on the strength of a read that never succeeded.
    commands.mockGetSyncState(new Error('extension host not ready'));
    seedActivity({ isSyncing: false, projectIds: [] });

    const { result } = renderHook(() => useSyncStatus());
    const readsAfterFirstAttempt = commands.countGetSyncStateCalls();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SYNC_SEED_RETRY_INTERVAL_MS);
    });
    // Inside the window the status is unreadable either way, so what separates "still retrying"
    // from "gave up" is another attempt having been made.
    expect(commands.countGetSyncStateCalls()).toBeGreaterThan(readsAfterFirstAttempt);
    expect(result.current.status).not.toBe('idle');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(SYNC_SEED_RETRY_WINDOW_MS);
    });

    expect(result.current.status).toBe('unknown');
  });

  it('stops the claim seed on unmount, both its pending retry and its in-flight read', async () => {
    // Both halves of the seed's teardown. A pending retry that outlives the hook keeps reading for
    // the rest of the retry window, and a read still in flight at unmount comes back to schedule
    // the next retry — and to set state on a hook that no longer exists — unless its run is
    // recognised as abandoned.
    commands.mockGetSyncState(new Error('extension host not ready'));

    const withPendingRetry = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(commands.countGetSyncStateCalls()).toBe(1);

    withPendingRetry.unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SYNC_SEED_RETRY_INTERVAL_MS * 3);
    });
    expect(commands.countGetSyncStateCalls()).toBe(1);

    // Unmounting before any flush leaves the mount read in flight, which is the other half.
    vi.mocked(sendCommand).mockClear();
    const withReadInFlight = renderHook(() => useSyncStatus());
    withReadInFlight.unmount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SYNC_SEED_RETRY_INTERVAL_MS * 3);
    });

    expect(commands.countGetSyncStateCalls()).toBe(1);
  });

  it('reports idle when nothing has synced and neither signal says otherwise', async () => {
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    seedActivity({ isSyncing: false, projectIds: [] });

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('idle');
    expect(result.current.syncingProjects).toEqual([]);
  });

  it('names a project whose metadata casing differs from the id send/receive reported', async () => {
    // getMetadataForAllProjects filters includeProjectIds case-insensitively, and the metadata it
    // returns carries the casing of whichever factory reported the project first. So the filter can
    // return the project while a raw-id map lookup misses it, labelling it with its bare id.
    commands.mockGetSyncState({
      isSyncing: true,
      syncingProjectIds: ['proj1'],
      lastRequestedProjectIds: [],
    });
    seedActivity({ isSyncing: false, projectIds: [] });
    mockProjectName('PROJ1', 'HNF');

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    // The id keeps the casing send/receive reported — only the NAME comes from the metadata.
    expect(result.current.syncingProjects).toEqual([{ projectId: 'proj1', name: 'HNF' }]);
  });

  it('treats the same project ids in a different casing as an unchanged set', async () => {
    // A casing flip is not a set change: reporting one would re-run the whole metadata lookup and
    // re-render for projects that never changed.
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    seedActivity({ isSyncing: true, projectIds: ['PROJ1'] });
    mockProjectName('PROJ1', 'HNF');
    captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    const projectsBefore = result.current.syncingProjects;
    expect(projectsBefore).toEqual([{ projectId: 'PROJ1', name: 'HNF' }]);

    // The same project, reported in the other casing.
    pushActivity({ isSyncing: true, projectIds: ['proj1'] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    // Same array identity: the set was recognised as unchanged, so nothing was re-resolved.
    expect(result.current.syncingProjects).toBe(projectsBefore);
  });

  it('reports syncing from the claim alone, unaffected by an idle activity signal', async () => {
    commands.mockGetSyncState({
      isSyncing: true,
      syncingProjectIds: ['PROJ1'],
      lastRequestedProjectIds: [],
    });
    seedActivity({ isSyncing: false, projectIds: [] });
    mockProjectName('PROJ1', 'HNF');

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('syncing');
    expect(result.current.syncingProjects).toEqual([{ projectId: 'PROJ1', name: 'HNF' }]);
  });

  // --- What a completed sync's results are allowed to claim ---

  it('reports synced when every project in the last sync reported a success status', async () => {
    commands.mockGetSyncState(completedStateFor({ PROJ1: 'succeeded', PROJ2: 'initialSend' }));

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('synced');
  });

  it('reports failed when any project in the last sync did not succeed', async () => {
    commands.mockGetSyncState(completedStateFor({ PROJ1: 'succeeded', PROJ2: 'failed' }));

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('failed');
  });

  it.each([
    {
      name: 'synced when the only project that did not sync is on another server',
      otherStatus: 'succeeded',
      expected: 'synced',
    },
    {
      name: 'failed when a project failed beside one on another server',
      otherStatus: 'failed',
      expected: 'failed',
    },
    {
      name: 'failed when every project is on another server',
      otherStatus: undefined,
      expected: 'failed',
    },
  ])('reports $name', async ({ otherStatus, expected }) => {
    commands.mockGetSyncState(
      completedStateWithResults({
        ...(otherStatus ? { PROJ1: { id: 'PROJ1', resultStatus: otherStatus } } : {}),
        PROJ2: { id: 'PROJ2', resultStatus: 'failed', otherServer: 'Development' },
      }),
    );

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe(expected);
  });

  it.each([
    {
      name: 'failed when the only requested project is on another server and a connected one synced',
      requested: ['proj2'],
      expected: 'failed',
    },
    {
      name: 'synced when another requested project synced beside the one on another server',
      requested: ['proj1', 'proj2'],
      expected: 'synced',
    },
  ])('reports $name', async ({ requested, expected }) => {
    commands.mockGetSyncState({
      ...completedStateWithResults({
        PROJ1: { id: 'PROJ1', resultStatus: 'succeeded' },
        PROJ2: { id: 'PROJ2', resultStatus: 'failed', otherServer: 'Development' },
      }),
      lastRequestedProjectIds: requested,
    });

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe(expected);
  });

  it('reports unknown for a completed sync that carries no per-project outcomes', async () => {
    // An empty results map satisfies `every` vacuously, so reading it as a success would put a green
    // check on a sync that reported nothing whatsoever about what happened to any project.
    commands.mockGetSyncState(completedStateWithResults({}));

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('unknown');
  });

  it('reports unknown for a completed sync whose results are not a readable map', async () => {
    commands.mockGetSyncState(completedStateWithResults('garbage'));

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('unknown');
  });

  it('reports unknown for a result status this build does not recognize', async () => {
    // Send/receive may add statuses. Treating an unclassifiable one as a success by omission — which
    // is what checking only a known-FAILURE set does — reports a success on no evidence at all.
    commands.mockGetSyncState(completedStateFor({ PROJ1: 'cancelled' }));

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('unknown');
  });

  it('reports unknown for a result carrying no resultStatus at all', async () => {
    commands.mockGetSyncState(completedStateWithResults({ PROJ1: { id: 'PROJ1' } }));

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('unknown');
  });

  // --- Which sync a verdict is allowed to describe ---

  it('does not present the claim’s earlier verdict as the outcome of an activity-only sync', async () => {
    // The Simple-mode startup sync is invisible to the claim, so when it ends the claim's `synced`
    // describes an earlier, unrelated sync. Inheriting it would decorate this sync with a green
    // check — and would do so even if this sync had failed. With no outcome from the activity signal
    // either — a build that cannot say — `unknown` is the whole of what is knowable.
    commands.mockGetSyncState(completedStateFor({ PROJ1: 'succeeded' }));
    seedActivity({ isSyncing: false, projectIds: [] });
    captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('synced');

    pushActivity({ isSyncing: true, projectIds: [] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('syncing');

    pushActivity({ isSyncing: false, projectIds: [] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('unknown');
    // The claim's detail describes that earlier sync, so a caller must not offer it for this one.
    expect(result.current.isVerdictFromBackendOnly).toBe(true);
  });

  it.each([
    { outcome: 'succeeded', earlierClaimResult: 'failed', expected: 'synced' },
    { outcome: 'failed', earlierClaimResult: 'succeeded', expected: 'failed' },
  ] as const)(
    'reports an activity-only sync as $expected when the backend says it $outcome',
    async ({ outcome, earlierClaimResult, expected }) => {
      // The activity signal's outcome is the one verdict that describes a sync the claim never saw.
      // The claim's own verdict is deliberately the OPPOSITE here, so a derivation that fell back to
      // that earlier, unrelated sync cannot pass by agreeing with it.
      commands.mockGetSyncState(completedStateFor({ PROJ1: earlierClaimResult }));
      seedActivity({ isSyncing: false, projectIds: [] });
      captureEventCallbacks();

      const { result } = renderHook(() => useSyncStatus());
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });

      pushActivity({ isSyncing: true, projectIds: [] });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(result.current.status).toBe('syncing');

      pushActivity({ isSyncing: false, projectIds: [], outcome });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });

      expect(result.current.status).toBe(expected);
      // The verdict came from the backend, so a caller offering the claim's detail has none to show.
      expect(result.current.isVerdictFromBackendOnly).toBe(true);
    },
  );

  it('keeps the claim’s verdict for a sync it saw, even when the outcome disagrees', async () => {
    // When the claim saw the sync too, its verdict describes THAT sync, so the suppression above
    // must not reach it — otherwise every ordinary sync would end in `unknown`. Its per-project
    // results are also the richer account of that same run, so they win over a coarse outcome that
    // contradicts them rather than both being consulted.
    commands.mockGetSyncState(
      { isSyncing: true, syncingProjectIds: ['PROJ1'], lastRequestedProjectIds: [] },
      completedStateFor({ PROJ1: 'succeeded' }),
    );
    seedActivity({ isSyncing: true, projectIds: ['PROJ1'] });
    const { emitSyncStateChanged } = captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('syncing');

    emitSyncStateChanged({ isSyncing: false });
    pushActivity({ isSyncing: false, projectIds: [], outcome: 'failed' });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('synced');
  });

  it('reports a failed claimless run that opened while the claim’s end-of-sync read was in flight', async () => {
    // A claimed run ends; its end event arrives but the follow-up read is still in flight, so the
    // claim still says `syncing`. A claimless run (picker, startup) opens in that window, then
    // fails, dated after the claim's results. The verdict shown must be this run's failure, not the
    // earlier claimed run's success.
    commands.mockGetSyncState(
      { isSyncing: true, syncingProjectIds: ['PROJ1'], lastRequestedProjectIds: [] },
      delayedAnswer(completedStateFor({ PROJ1: 'succeeded' }, '2026-09-18T10:00:00Z'), 1000),
    );
    seedActivity({ isSyncing: true, projectIds: ['PROJ1'] });
    const { emitSyncStateChanged } = captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('syncing');

    // The claimed run's backend bracket closes and the claim's end event arrives; its read is in
    // flight for the next second.
    pushActivity({
      isSyncing: false,
      projectIds: [],
      outcome: 'succeeded',
      completedAt: '2026-09-18T10:00:00Z',
    });
    emitSyncStateChanged({ isSyncing: false });
    // A claimless run opens before that read answers.
    pushActivity({ isSyncing: true, projectIds: ['PROJ2'] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    // The claimless run fails, dated after the claim's results.
    pushActivity({
      isSyncing: false,
      projectIds: [],
      outcome: 'failed',
      completedAt: '2026-09-18T10:05:00Z',
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('failed');
    expect(result.current.isVerdictFromBackendOnly).toBe(true);
  });

  it('does not let a claimless run inherit the previous run’s sighting by the claim', async () => {
    // The claim saw the run before this one, not this one. Undated, so only the per-run record of
    // what the claim saw can tell the claim's verdict apart from this run's.
    commands.mockGetSyncState(
      { isSyncing: true, syncingProjectIds: ['PROJ1'], lastRequestedProjectIds: [] },
      completedStateFor({ PROJ1: 'succeeded' }),
    );
    seedActivity({ isSyncing: true, projectIds: ['PROJ1'] });
    const { emitSyncStateChanged } = captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    emitSyncStateChanged({ isSyncing: false });
    pushActivity({ isSyncing: false, projectIds: [], outcome: 'succeeded' });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('synced');

    pushActivity({ isSyncing: true, projectIds: ['PROJ2'] });
    pushActivity({ isSyncing: false, projectIds: [], outcome: 'failed' });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('failed');
    expect(result.current.isVerdictFromBackendOnly).toBe(true);
  });

  it('keeps the claim’s verdict for a run it did not see open when both are dated alike', async () => {
    // A watchdog re-query in flight when a run closes can replay "still syncing" after the claim's
    // results have landed, so the run looks like one the claim never saw. The tie says the claim's
    // results are this run's, so its verdict, and the detail behind it, still stand.
    commands.mockGetSyncState(completedStateFor({ PROJ1: 'succeeded' }, '2026-09-18T10:00:00Z'));
    seedActivity({ isSyncing: false, projectIds: [] });
    captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    pushActivity({ isSyncing: true, projectIds: ['PROJ1'] });
    pushActivity({
      isSyncing: false,
      projectIds: [],
      outcome: 'failed',
      completedAt: '2026-09-18T10:00:00Z',
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('synced');
    expect(result.current.isVerdictFromBackendOnly).toBe(false);
  });

  it('offers the claim’s detail when it cannot classify results dated alike with the outcome', async () => {
    // The claim's results describe this run but carry a status this build does not recognize. The
    // backend's outcome supplies the verdict; the detail view still describes this sync.
    commands.mockGetSyncState(completedStateFor({ PROJ1: 'cancelled' }, '2026-09-18T10:00:00Z'));
    seedActivity({
      isSyncing: false,
      projectIds: [],
      outcome: 'failed',
      completedAt: '2026-09-18T10:00:00Z',
    });
    captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('failed');
    expect(result.current.isVerdictFromBackendOnly).toBe(false);
  });

  it('withholds the claim’s detail when it cannot classify results older than the outcome', async () => {
    commands.mockGetSyncState(completedStateFor({ PROJ1: 'cancelled' }, '2026-09-18T10:00:00Z'));
    seedActivity({
      isSyncing: false,
      projectIds: [],
      outcome: 'failed',
      completedAt: '2026-09-18T10:05:00Z',
    });
    captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('failed');
    expect(result.current.isVerdictFromBackendOnly).toBe(true);
  });

  it('reports the backend outcome when it describes a later run than the claim’s verdict', async () => {
    // Two verdicts describing different syncs. The backend signal sees every sync path, so when its
    // run finished later it is the one that just happened, and the claim's belongs to an older sync
    // it saw and the backend's outcome has since superseded.
    commands.mockGetSyncState(completedStateFor({ PROJ1: 'succeeded' }, '2026-09-18T10:00:00Z'));
    seedActivity({
      isSyncing: false,
      projectIds: [],
      outcome: 'failed',
      completedAt: '2026-09-18T10:05:00Z',
    });
    captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('failed');
  });

  it('keeps the claim’s verdict when it describes a later run than the backend outcome', async () => {
    // The other direction: an outcome left over from an earlier run must not replace the verdict for
    // the sync that finished after it.
    commands.mockGetSyncState(completedStateFor({ PROJ1: 'succeeded' }, '2026-09-18T10:05:00Z'));
    seedActivity({
      isSyncing: false,
      projectIds: [],
      outcome: 'failed',
      completedAt: '2026-09-18T10:00:00Z',
    });
    captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('synced');
  });

  it('keeps the claim’s verdict when the backend does not date its outcome', async () => {
    // A build reporting an outcome but no time leaves the two unorderable, and the claim's
    // per-project verdict is the richer of the two.
    commands.mockGetSyncState(completedStateFor({ PROJ1: 'succeeded' }));
    seedActivity({ isSyncing: false, projectIds: [], outcome: 'failed' });
    captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('synced');
  });

  it('keeps the claim’s verdict for a run it saw when only the outcome is dated', async () => {
    // A claim build whose results carry no date leaves the two unorderable, so the record of the
    // claim seeing this run is what keeps its verdict.
    commands.mockGetSyncState(
      { isSyncing: true, syncingProjectIds: ['PROJ1'], lastRequestedProjectIds: [] },
      undatedCompletedStateFor({ PROJ1: 'succeeded' }),
    );
    seedActivity({ isSyncing: true, projectIds: ['PROJ1'] });
    const { emitSyncStateChanged } = captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    emitSyncStateChanged({ isSyncing: false });
    pushActivity({
      isSyncing: false,
      projectIds: [],
      outcome: 'failed',
      completedAt: '2026-09-18T10:00:00Z',
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('synced');
    expect(result.current.isVerdictFromBackendOnly).toBe(false);
  });

  it('reports the outcome for a run the claim never saw when only the outcome is dated', async () => {
    commands.mockGetSyncState(undatedCompletedStateFor({ PROJ1: 'succeeded' }));
    seedActivity({ isSyncing: false, projectIds: [] });
    captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('synced');

    pushActivity({ isSyncing: true, projectIds: ['PROJ2'] });
    pushActivity({
      isSyncing: false,
      projectIds: [],
      outcome: 'failed',
      completedAt: '2026-09-18T10:00:00Z',
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('failed');
    expect(result.current.isVerdictFromBackendOnly).toBe(true);
  });

  it('keeps the claim’s verdict for its own run when both are dated alike', async () => {
    // Mounted after the run ended (a Simple/Power toggle, a reload), this hook never saw the claim
    // join it, so only the dates relate the two verdicts. The backend dates a run no later than the
    // claim's results for it, so a tie must keep the claim's verdict and the detail behind it.
    commands.mockGetSyncState(completedStateFor({ PROJ1: 'failed' }, '2026-09-18T10:00:00Z'));
    seedActivity({
      isSyncing: false,
      projectIds: [],
      outcome: 'failed',
      completedAt: '2026-09-18T10:00:00Z',
    });
    captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('failed');
    expect(result.current.isVerdictFromBackendOnly).toBe(false);
  });

  it('reports the outcome when the claim only answers after the sync has ended', async () => {
    // The Simple-mode startup case: send/receive activates while the sync is already running, so the
    // claim's first answer lands after it finished. That answer carries no verdict of its own — the
    // claim never saw this sync — and must not bury the one verdict that describes it.
    commands.mockGetSyncState(new Error('not registered yet'), new Error('not registered yet'), {
      isSyncing: false,
      lastRequestedProjectIds: [],
    });
    seedActivity({ isSyncing: true, projectIds: [] });
    captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    pushActivity({ isSyncing: false, projectIds: [], outcome: 'failed' });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('failed');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(SYNC_SEED_RETRY_INTERVAL_MS * 3);
    });

    expect(result.current.status).toBe('failed');
  });

  it('still reports the outcome after a remount, as a Simple/Power toggle causes', async () => {
    // The stale-verdict flag is this hook's own state, so a remount starts it over. The store
    // outlives the hook, so the outcome is still there to be reported.
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    seedActivity({ isSyncing: true, projectIds: [] });
    captureEventCallbacks();

    const first = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    pushActivity({ isSyncing: false, projectIds: [], outcome: 'failed' });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(first.result.current.status).toBe('failed');
    first.unmount();

    const second = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(second.result.current.status).toBe('failed');
  });

  // --- Recovering from a read that could not answer ---

  it('recovers a real answer after an event whose own follow-up read failed', async () => {
    // The event applied nothing: its read failed, so the `unknown` it produced came from the failure
    // rather than from a snapshot. The mount seed is retired by then — the handler retires it on
    // entry, which is what stops a snapshot read BEFORE the sync ended from resurrecting it — so the
    // retry has to come from the event path, or that `unknown` is the session's final answer.
    commands.mockGetSyncState(
      new Error('extension host not ready'),
      new Error('extension host not ready'),
      { isSyncing: false, lastRequestedProjectIds: [] },
    );
    const { emitSyncStateChanged } = captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    // The first read failed, so nothing has answered yet.
    expect(result.current.status).toBe('unknown');

    emitSyncStateChanged({ isSyncing: false });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SYNC_SEED_RETRY_INTERVAL_MS);
    });

    expect(result.current.status).toBe('idle');
  });

  it('does not let a slow seed read resurrect a sync that has already ended', async () => {
    // The failure the event-entry retirement exists for. On a cold start the seed's `getSyncState` can
    // still be in flight when the sync ends: the closing event arrives, its own follow-up read fails,
    // and then the seed's original read resolves carrying `isSyncing: true`. Applying it puts the
    // indicator back to "Syncing PROJ1" — with a live Cancel over a finished sync — and nothing
    // arrives later to correct it, so it stands until the renderer reloads.
    commands.mockGetSyncState(
      // The seed's read: slow, and describing the sync as still running.
      delayedAnswer(
        { isSyncing: true, syncingProjectIds: ['PROJ1'], lastRequestedProjectIds: [] },
        5000,
      ),
      // The closing event's follow-up read: unreadable.
      new Error('extension host not ready'),
      new Error('extension host not ready'),
    );
    mockProjectName('PROJ1', 'HNF');
    const { emitSyncStateChanged } = captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    emitSyncStateChanged({ isSyncing: false });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6000);
    });

    expect(result.current.status).not.toBe('syncing');
    expect(result.current.syncingProjects).toEqual([]);
  });

  it('re-seeds when extensions reload, so an exhausted retry window is not permanent', async () => {
    // Nothing fires between syncs, so a status pinned at `unknown` by an exhausted window has no
    // other way back — a send/receive installed or restarted mid-session would go unnoticed until
    // the renderer reloaded.
    commands.mockGetSyncState(new Error('extension host not ready'));
    const { emitExtensionsReloaded } = captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SYNC_SEED_RETRY_WINDOW_MS + SYNC_SEED_RETRY_INTERVAL_MS);
    });
    expect(result.current.status).toBe('unknown');

    commands.mockGetSyncState({
      isSyncing: true,
      syncingProjectIds: [],
      lastRequestedProjectIds: [],
    });
    emitExtensionsReloaded();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('syncing');
  });

  it('stops claiming a sync is running once the activity seed exhausts after a reload', async () => {
    // On the first mount an exhausted activity seed leaves `activitySyncing` at its initial
    // `undefined`, so there is nothing to unsay. A reload restarts the seed with whatever the last
    // snapshot left behind — so send/receive going away while the activity signal last reported
    // `isSyncing: true` would otherwise pin the union at `syncing`, spinner and live Cancel included,
    // for the life of the renderer.
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    seedActivity({ isSyncing: true, projectIds: [] });
    const { emitExtensionsReloaded } = captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('syncing');

    // Send/receive is gone after the reload: the claim's reads reject, and the activity signal can
    // no longer tell either. Its service reports that as UNKNOWN rather than idle, and the union has
    // to stop claiming a sync on the strength of a snapshot nothing can still confirm.
    commands.mockGetSyncState(new Error('method not found'));
    pushActivityUnknown();
    emitExtensionsReloaded();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SYNC_SEED_RETRY_WINDOW_MS + SYNC_SEED_RETRY_INTERVAL_MS);
    });

    expect(result.current.status).not.toBe('syncing');
  });

  it('honors isSyncing when the optional project id field arrives as null', async () => {
    // Several JSON serializers render an omitted optional as `null`. Rejecting the whole payload for
    // it discards a perfectly good `isSyncing` — and since every retry gets the same `null`, pins
    // the status at `unknown` for a build that was reporting the sync correctly all along.
    // Parsed from JSON rather than written as a literal, which is both how the payload really reaches
    // the hook and the only way to express a `null` that `SyncState` does not declare.
    commands.mockGetSyncState(
      JSON.parse('{"isSyncing":true,"syncingProjectIds":null,"lastRequestedProjectIds":[]}'),
    );
    seedActivity({ isSyncing: false, projectIds: [] });

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('syncing');
    expect(result.current.syncingProjects).toEqual([]);
  });

  // --- Local changes not yet sent ---

  it('reports unsynced when idle and the set is non-empty', async () => {
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    unsyncedChanges.sets = unsyncedSets(['PROJ1', 'PROJ2']);
    // Names chosen so name order and id order disagree, which is what shows the list is sorted by
    // name rather than left in the order the set arrived in.
    mockProjectNames({ PROJ1: 'ZZZ', PROJ2: 'AAA' });

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('unsynced');
    expect(result.current.unsyncedProjects).toEqual([
      { projectId: 'PROJ2', name: 'AAA', direction: 'send' },
      { projectId: 'PROJ1', name: 'ZZZ', direction: 'send' },
    ]);
    expect(result.current.unsyncedDirection).toBe('send');
    // Unsent projects are not syncing ones: the two lists must not bleed into each other.
    expect(result.current.syncingProjects).toEqual([]);
  });

  it('reports unsynced after a successful sync when the set is non-empty', async () => {
    // The last sync finishing says nothing about edits made since it ran. Mounting after a sync
    // never starts a hold, even while the backend reports rechecking.
    commands.mockGetSyncState(completedStateFor({ PROJ1: 'succeeded' }));
    unsyncedChanges.sets = unsyncedSets(['PROJ1'], [], true);

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('unsynced');
  });

  it('reports failed rather than unsynced when the last sync failed', async () => {
    // A failed sync already implies work was not sent, and it is the more actionable of the two.
    commands.mockGetSyncState(completedStateFor({ PROJ1: 'failed' }));
    unsyncedChanges.sets = unsyncedSets(['PROJ1']);

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('failed');
  });

  it('reports syncing rather than unsynced while a sync runs', async () => {
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    seedActivity({ isSyncing: true, projectIds: [] });
    unsyncedChanges.sets = unsyncedSets(['PROJ1']);

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('syncing');
  });

  it('reports unsynced when the claim is unknown but the set is non-empty', async () => {
    // The set is a positive fact read from the repository; an unreadable claim does not unmake it.
    commands.mockGetSyncState(completedStateWithResults({}));
    unsyncedChanges.sets = unsyncedSets(['PROJ1']);

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('unsynced');
  });

  it('reports unsynced rather than a stale verdict after an activity-only sync', async () => {
    // Same reasoning for the claim's stale verdict: how the activity-only sync went is unknowable,
    // but that projects still hold unsent changes is not.
    commands.mockGetSyncState(completedStateFor({ PROJ1: 'succeeded' }));
    unsyncedChanges.sets = unsyncedSets(['PROJ1']);
    captureEventCallbacks();

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    pushActivity({ isSyncing: true, projectIds: [] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('syncing');

    pushActivity({ isSyncing: false, projectIds: [] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('unsynced');
  });

  it.each([
    { outcome: 'failed', expected: 'failed', isVerdictFromBackendOnly: true },
    { outcome: 'succeeded', expected: 'unsynced', isVerdictFromBackendOnly: false },
  ] as const)(
    'reports $expected when an activity-only sync the backend says $outcome leaves changes waiting',
    async ({ outcome, expected, isVerdictFromBackendOnly }) => {
      // The backend's verdict ranks against waiting changes exactly as the claim's does: a failure
      // keeps the indicator, and a success gives way to the changes still waiting.
      commands.mockGetSyncState(completedStateFor({ PROJ1: 'succeeded' }));
      unsyncedChanges.sets = unsyncedSets(['PROJ1']);
      captureEventCallbacks();

      const { result } = renderHook(() => useSyncStatus());
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      pushActivity({ isSyncing: true, projectIds: [] });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(result.current.status).toBe('syncing');

      pushActivity({ isSyncing: false, projectIds: [], outcome });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });

      expect(result.current.status).toBe(expected);
      expect(result.current.isVerdictFromBackendOnly).toBe(isVerdictFromBackendOnly);
    },
  );

  it('never reports unsynced while the set is not known', async () => {
    // Positive control first: the same claim WITH a non-empty set reports unsynced, so an
    // `idle` below is the unknown set's doing rather than a claim that could never yield it.
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    unsyncedChanges.sets = unsyncedSets(['PROJ1']);
    const { result, rerender } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.status).toBe('unsynced');

    unsyncedChanges.sets = undefined;
    rerender();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('idle');
    expect(result.current.unsyncedProjects).toEqual([]);
  });

  // --- Sync direction ---

  it('reports unsynced with direction receive when only the server holds changes', async () => {
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    unsyncedChanges.sets = unsyncedSets([], ['PROJ1']);
    mockProjectNames({ PROJ1: 'ONE' });

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('unsynced');
    expect(result.current.unsyncedDirection).toBe('receive');
    expect(result.current.unsyncedProjects).toEqual([
      { projectId: 'PROJ1', name: 'ONE', direction: 'receive' },
    ]);
  });

  it('reports both for a project in both sets', async () => {
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    unsyncedChanges.sets = unsyncedSets(['PROJ1'], ['PROJ1']);
    mockProjectNames({ PROJ1: 'ONE' });

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('unsynced');
    expect(result.current.unsyncedDirection).toBe('both');
    expect(result.current.unsyncedProjects).toEqual([
      { projectId: 'PROJ1', name: 'ONE', direction: 'both' },
    ]);
  });

  it('reports both overall when one project is send-only and another receive-only', async () => {
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    unsyncedChanges.sets = unsyncedSets(['PROJ1'], ['PROJ2']);
    mockProjectNames({ PROJ1: 'ONE', PROJ2: 'TWO' });

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.unsyncedDirection).toBe('both');
    expect(result.current.unsyncedProjects).toEqual([
      { projectId: 'PROJ1', name: 'ONE', direction: 'send' },
      { projectId: 'PROJ2', name: 'TWO', direction: 'receive' },
    ]);
  });

  it('reports failed rather than unsynced when only the server holds changes', async () => {
    commands.mockGetSyncState(completedStateFor({ PROJ1: 'failed' }));
    unsyncedChanges.sets = unsyncedSets([], ['PROJ1']);

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('failed');
  });

  it('reports no direction and not unsynced when both sets are empty', async () => {
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    unsyncedChanges.sets = unsyncedSets([], []);

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('idle');
    expect(result.current.unsyncedDirection).toBeUndefined();
    expect(result.current.unsyncedProjects).toEqual([]);
  });

  it('reports no direction while the sets are not known', async () => {
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    unsyncedChanges.sets = undefined;

    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.unsyncedDirection).toBeUndefined();
  });

  it('does not name a project the sets have released while the new names are still loading', async () => {
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    unsyncedChanges.sets = unsyncedSets(['PROJ1']);
    mockProjectNames({ PROJ1: 'ONE' });
    const { result, rerender } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.unsyncedProjects).toEqual([
      { projectId: 'PROJ1', name: 'ONE', direction: 'send' },
    ]);

    // The lookup for the new set never answers, so only the previous names are available.
    vi.mocked(projectLookupService.getMetadataForAllProjects).mockReturnValue(
      new Promise(() => {}),
    );
    unsyncedChanges.sets = unsyncedSets([], ['PROJ2']);
    rerender();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.unsyncedDirection).toBe('receive');
    expect(result.current.unsyncedProjects).toEqual([]);
  });

  // --- Just-synced projects are held out of the unsynced count until the backend rechecked ---

  /**
   * Mounts idle, then runs one sync through the event path: a start, then an end whose follow-up
   * read answers with `endState`. Returns after the end event's read has settled.
   */
  async function runSyncThroughEvents(
    endState: Partial<SyncState>,
    options: { projectNames?: Record<string, string> } = {},
  ) {
    commands.mockGetSyncState(
      { isSyncing: false, lastRequestedProjectIds: [] },
      { isSyncing: true, lastRequestedProjectIds: [] },
      endState,
    );
    if (options.projectNames) mockProjectNames(options.projectNames);
    const { emitSyncStateChanged } = captureEventCallbacks();
    const rendered = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    emitSyncStateChanged({ isSyncing: true });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    emitSyncStateChanged({ isSyncing: false });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    return { ...rendered, emitSyncStateChanged };
  }

  /** Re-renders with new unsynced sets, as the real hook does when the backend pushes a snapshot. */
  async function pushUnsyncedSets(
    rerender: () => void,
    sets: UnsyncedChangeSets | undefined,
  ): Promise<void> {
    unsyncedChanges.sets = sets;
    rerender();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
  }

  it('does not count a just-synced project while the backend is still rechecking', async () => {
    // the lists can still describe the moment before the sync, so the project the sync just
    // exchanged is left out until the backend says it rechecked.
    unsyncedChanges.sets = unsyncedSets(['PROJ1'], [], true);
    const { result } = await runSyncThroughEvents(completedStateFor({ PROJ1: 'succeeded' }));

    expect(result.current.status).toBe('synced');
    expect(result.current.unsyncedProjects).toEqual([]);
    expect(result.current.unsyncedDirection).toBeUndefined();
  });

  it('still reports at once a project the sync did not exchange', async () => {
    unsyncedChanges.sets = unsyncedSets(['PROJ1', 'PROJ2'], [], true);
    const { result } = await runSyncThroughEvents(completedStateFor({ PROJ1: 'succeeded' }), {
      projectNames: { PROJ1: 'ONE', PROJ2: 'TWO' },
    });

    expect(result.current.status).toBe('unsynced');
    expect(result.current.unsyncedProjects).toEqual([
      { projectId: 'PROJ2', name: 'TWO', direction: 'send' },
    ]);
    expect(result.current.unsyncedDirection).toBe('send');
  });

  it('shows the project once the backend has finished rechecking', async () => {
    unsyncedChanges.sets = unsyncedSets(['PROJ1'], [], true);
    const { result, rerender } = await runSyncThroughEvents(
      completedStateFor({ PROJ1: 'succeeded' }),
      { projectNames: { PROJ1: 'ONE' } },
    );
    expect(result.current.status).toBe('synced');

    await pushUnsyncedSets(rerender, unsyncedSets(['PROJ1'], [], false));

    expect(result.current.status).toBe('unsynced');
    expect(result.current.unsyncedProjects).toEqual([
      { projectId: 'PROJ1', name: 'ONE', direction: 'send' },
    ]);
  });

  it('does not hold when the backend already finished rechecking at the end of the sync', async () => {
    unsyncedChanges.sets = unsyncedSets(['PROJ1'], [], false);
    const { result } = await runSyncThroughEvents(completedStateFor({ PROJ1: 'succeeded' }));

    expect(result.current.status).toBe('unsynced');
  });

  it('releases the hold after the settle timeout when the backend never clears the flag', async () => {
    unsyncedChanges.sets = unsyncedSets(['PROJ1'], [], true);
    const { result } = await runSyncThroughEvents(completedStateFor({ PROJ1: 'succeeded' }));
    expect(result.current.status).toBe('synced');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(SYNC_SETTLE_TIMEOUT_MS - 1);
    });
    expect(result.current.status).toBe('synced');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(result.current.status).toBe('unsynced');
  });

  it('does not hold a project the sync failed to exchange', async () => {
    unsyncedChanges.sets = unsyncedSets(['PROJ1', 'PROJ2'], [], true);
    const { result } = await runSyncThroughEvents(
      completedStateFor({ PROJ1: 'failed', PROJ2: 'succeeded' }),
      { projectNames: { PROJ1: 'ONE', PROJ2: 'TWO' } },
    );

    expect(result.current.status).toBe('failed');
    expect(result.current.unsyncedProjects).toEqual([
      { projectId: 'PROJ1', name: 'ONE', direction: 'send' },
    ]);
  });

  it('holds a just-synced project in both directions', async () => {
    unsyncedChanges.sets = unsyncedSets(['PROJ1'], ['PROJ1'], true);
    const { result } = await runSyncThroughEvents(completedStateFor({ PROJ1: 'succeeded' }));

    expect(result.current.status).toBe('synced');
    expect(result.current.unsyncedDirection).toBeUndefined();
  });

  it('does not let a later failed sync inherit the previous sync hold', async () => {
    unsyncedChanges.sets = unsyncedSets(['PROJ1'], [], true);
    const { result, emitSyncStateChanged } = await runSyncThroughEvents(
      completedStateFor({ PROJ1: 'succeeded' }),
      { projectNames: { PROJ1: 'ONE' } },
    );
    expect(result.current.status).toBe('synced');

    // Same flag, a second sync that fails for the same project.
    commands.mockGetSyncState(
      { isSyncing: true, lastRequestedProjectIds: [] },
      completedStateFor({ PROJ1: 'failed' }),
    );
    emitSyncStateChanged({ isSyncing: true });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    emitSyncStateChanged({ isSyncing: false });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('failed');
    expect(result.current.unsyncedProjects).toEqual([
      { projectId: 'PROJ1', name: 'ONE', direction: 'send' },
    ]);
  });

  it('holds the projects an activity-only sync announced', async () => {
    // no claim saw this sync, so the outcome is unknown, and the announced project is still
    // held out of the count until the backend rechecked it.
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    unsyncedChanges.sets = unsyncedSets(['PROJ1'], [], true);
    captureEventCallbacks();
    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    pushActivity({ isSyncing: true, projectIds: ['PROJ1'] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    pushActivity({ isSyncing: false, projectIds: [] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('unknown');
    expect(result.current.unsyncedProjects).toEqual([]);
  });

  it('holds every project an activity-only sync announced, even as the announced set changes', async () => {
    commands.mockGetSyncState({ isSyncing: false, lastRequestedProjectIds: [] });
    unsyncedChanges.sets = unsyncedSets(['PROJ1', 'PROJ2'], [], true);
    captureEventCallbacks();
    const { result } = renderHook(() => useSyncStatus());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    // The announced set grows and then shrinks while the sync runs; no single snapshot names both
    // projects at the end.
    pushActivity({ isSyncing: true, projectIds: ['PROJ1'] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    pushActivity({ isSyncing: true, projectIds: ['PROJ1', 'PROJ2'] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    pushActivity({ isSyncing: true, projectIds: ['PROJ2'] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    pushActivity({ isSyncing: false, projectIds: [] });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.status).toBe('unknown');
    expect(result.current.unsyncedProjects).toEqual([]);
  });
});
