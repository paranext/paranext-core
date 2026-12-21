import { beforeEach, describe, expect, test, vi } from 'vitest';
// `vi.mock` calls are hoisted above these imports, so the service resolves against the stubs below
import {
  getAllOpenWebViewDefinitionsWithReachability,
  getOpenWebViewDefinitionsForWindow,
  setWebViewWindowCreator,
  startWebViewServiceRouter,
  testingWebViewServiceRouter,
} from '@main/services/web-view.service-router';
import {
  getRegisteredRouter,
  settle,
  trackSettled,
  withWindows as withWindowsServingShards,
  type ShardAnnouncementListeners,
} from '@main/services/__tests__/service-router-test.util';
import type { WebViewServiceType } from '@shared/services/web-view.service-model';
import { WEB_VIEW_SERVICE_SHARD_OBJECT_TYPE } from '@shared/models/service-shard.model';
import type { NetworkObjectDetails } from '@shared/models/network-object.model';
import type { SavedWebViewDefinition, WebViewId } from '@shared/models/web-view.model';
import { getWebViewMoveFailureDisposition } from '@shared/models/web-view-move.model';
import {
  forgetWindowWithholding,
  noteWindowWithheldFromActivation,
  resetWindowActivationForTesting,
} from '@main/window-activation.util';
import { getErrorMessage } from 'platform-bible-utils';
import type { InternalRequestHandler } from '@shared/data/rpc.model';

const mocks = vi.hoisted(() => {
  // Where the router's shard index parks its subscriptions — module state that outlives one test,
  // same reasoning as the pre-existing `web-view.service-router.test.ts`.
  const shardAnnouncementListeners: ShardAnnouncementListeners = { create: [], dispose: [] };
  const getFocusedWindowId = vi.fn();
  return {
    getTargetWindowId: vi.fn(),
    getReadyWindowIds: vi.fn(),
    getUnreachableWindowIds: vi.fn(),
    getAbandonedWindowIds: vi.fn(),
    isWindowReady: vi.fn(),
    isWindowClosing: vi.fn(),
    isWindowAbandoned: vi.fn<(windowId: string) => boolean>(() => false),
    isWindowTracked: vi.fn<(windowId: string) => boolean>(() => true),
    wasWindowEverReady: vi.fn<(windowId: string) => boolean>(() => true),
    getWindowCreationRank: vi.fn<(windowId: string) => number | undefined>(() => undefined),
    getFocusedWindowId,
    // The real answer is false only while no window holds OS focus, which in this suite is exactly
    // when getFocusedWindowId answers undefined — derived so the focus-driven tests keep meaning
    // what they say
    isApplicationFocused: vi.fn(() => getFocusedWindowId() !== undefined),
    focusWindow: vi.fn(),
    networkObjectGet: vi.fn(),
    networkObjectSet: vi.fn(),
    registerRequestHandler:
      vi.fn<
        (requestType: string, handler: InternalRequestHandler, ...rest: unknown[]) => unknown
      >(),
    settingsGet: vi.fn(),
    clearWindowPendingContent: vi.fn(),
    loggerWarn: vi.fn(),
    loggerError: vi.fn(),
    loggerDebug: vi.fn(),
    shardAnnouncementListeners,
    onDidCreateNetworkObject: vi.fn((listener: (details: NetworkObjectDetails) => void) => {
      shardAnnouncementListeners.create.push(listener);
      return () => {};
    }),
    onDidDisposeNetworkObject: vi.fn((listener: (networkObjectId: string) => void) => {
      shardAnnouncementListeners.dispose.push(listener);
      return () => {};
    }),
  };
});

/** Wire windows whose WebView service shards are the given objects. */
function withWindows(
  shardsByWindowId: Record<string, WindowShard>,
  options?: { startingWindowIds?: string[]; unreachableWindowIds?: string[] },
) {
  withWindowsServingShards(mocks, WEB_VIEW_SERVICE_SHARD_OBJECT_TYPE, shardsByWindowId, options);
}

vi.mock('@main/services/window-state.service', () => ({
  getTargetWindowId: mocks.getTargetWindowId,
  getReadyWindowIds: mocks.getReadyWindowIds,
  getUnreachableWindowIds: mocks.getUnreachableWindowIds,
  getAbandonedWindowIds: mocks.getAbandonedWindowIds,
  isWindowReady: mocks.isWindowReady,
  isWindowClosing: mocks.isWindowClosing,
  isWindowAbandoned: mocks.isWindowAbandoned,
  isWindowTracked: mocks.isWindowTracked,
  wasWindowEverReady: mocks.wasWindowEverReady,
  getWindowCreationRank: mocks.getWindowCreationRank,
  getFocusedWindowId: mocks.getFocusedWindowId,
  isApplicationFocused: mocks.isApplicationFocused,
  focusWindow: mocks.focusWindow,
}));
vi.mock('@shared/services/network-object.service', () => ({
  networkObjectService: { get: mocks.networkObjectGet, set: mocks.networkObjectSet },
  onDidCreateNetworkObject: mocks.onDidCreateNetworkObject,
  onDidDisposeNetworkObject: mocks.onDidDisposeNetworkObject,
}));
vi.mock('@shared/services/network.service', () => ({
  getNetworkEvent: () => vi.fn(),
  registerRequestHandler: mocks.registerRequestHandler,
}));
vi.mock('@shared/services/settings.service', () => ({
  settingsService: { get: mocks.settingsGet },
}));
vi.mock('@main/services/window-layout-persistence.service', () => ({
  clearWindowPendingContent: mocks.clearWindowPendingContent,
}));
vi.mock('@shared/services/logger.service', () => ({
  logger: {
    warn: mocks.loggerWarn,
    error: mocks.loggerError,
    info: vi.fn(),
    debug: mocks.loggerDebug,
  },
}));

const { moveWebView, seedMoveInFlightForTesting, clearMovesInFlightForTesting } =
  testingWebViewServiceRouter;

/** Start the router and hand back the object it registered under the generic name */
async function getRouter() {
  return getRegisteredRouter<WebViewServiceType>(mocks.networkObjectSet, startWebViewServiceRouter);
}

/** Start the router and hand back the handler registered for the given command name */
async function getCommandHandler(commandName: string): Promise<InternalRequestHandler> {
  mocks.networkObjectSet.mockResolvedValue(undefined);
  mocks.registerRequestHandler.mockResolvedValue(vi.fn());
  await startWebViewServiceRouter();
  const call = mocks.registerRequestHandler.mock.calls.find(
    ([requestType]) => requestType === `command:${commandName}`,
  );
  if (!call) throw new Error(`${commandName} was not registered`);
  return call[1];
}

/**
 * A per-window WebView service shard whose web views are the given ids, extended with the move
 * primitives `moveWebView` drives. `captureAndCloseWebView` answers a definition only for ids this
 * window holds, matching the real shard's "not mine" answer of `undefined`; `adoptWebView` accepts
 * every move and answers with the same id it was handed — a web view keeps the id it was minted
 * with for its whole life, across any number of moves.
 */
function windowShard(openWebViewIds: string[]) {
  return {
    getOpenWebViewDefinition: vi.fn(async (id: string) =>
      openWebViewIds.includes(id) ? { id } : undefined,
    ),
    getAllOpenWebViewDefinitions: vi.fn(async () => openWebViewIds.map((id) => ({ id }))),
    openWebView: vi.fn<() => Promise<string | undefined>>(async () => 'opened'),
    reloadWebView: vi.fn(async () => 'reloaded'),
    openSettingsTab: vi.fn(async () => undefined),
    captureAndCloseWebView: vi.fn<
      (webViewId: WebViewId) => Promise<SavedWebViewDefinition | undefined>
    >(async (id) => (openWebViewIds.includes(id) ? { id, webViewType: 'test.type' } : undefined)),
    adoptWebView: vi.fn<
      (savedWebViewDefinition: SavedWebViewDefinition) => Promise<WebViewId | undefined>
    >(async (savedWebViewDefinition) => savedWebViewDefinition.id),
    // A window with nothing docked in it since its last emptiness report, which is what a window
    // created to receive a moved web view is until the adopt lands. A stand-in without this answers
    // every re-check with a TypeError, and the closes below would all reach the window through the
    // "could not ask" branch instead of the "nothing arrived, so close it" one they describe.
    hasContentArrivedSinceEmptyReport: vi.fn(async () => false),
  };
}

/** A window's WebView service shard stand-in, as {@link windowShard} builds it */
type WindowShard = ReturnType<typeof windowShard>;

/**
 * Run a move that must fail and hand back what it rejected with. A failed move's answer is not only
 * its prose: it names where the web view ended up as a disposition, which is what a caller telling
 * the user about the failure acts on.
 */
async function failedMove(moving: Promise<WebViewId>): Promise<unknown> {
  return moving.then(
    (movedWebViewId) => {
      throw new Error(`Expected the move to fail; it answered ${movedWebViewId}`);
    },
    (error: unknown) => error,
  );
}

/**
 * When a window's shard was resolved, on the same clock `vi`'s `invocationCallOrder` counts on — so
 * an ordering assertion can name a step that is not a call on any one window's stand-in. A shard is
 * resolved by asking the network object service for it by id, which is the only place that
 * happens.
 */
function resolvedShardOfWindowAt(windowId: string): number {
  const resolutionIndex = mocks.networkObjectGet.mock.calls.findIndex(
    (call: unknown[]) => call[0] === `shard-of-window-${windowId}`,
  );
  if (resolutionIndex < 0) throw new Error(`Window ${windowId}'s shard was never resolved`);
  return mocks.networkObjectGet.mock.invocationCallOrder[resolutionIndex];
}

describe('moveWebView', () => {
  beforeEach(() => {
    // Same reason as the sibling block below: the register is module state, and a test that leaves
    // a record behind is read by the next one. No test here leaks today, which is exactly when it
    // is cheap to stop one from starting to.
    clearMovesInFlightForTesting();
    vi.clearAllMocks();
    // Which windows were created without activation, and whose focus has already been handed
    // back, is process state, not a mock — nothing else clears it between tests.
    resetWindowActivationForTesting();
    mocks.getTargetWindowId.mockReturnValue('1');
    mocks.getReadyWindowIds.mockReturnValue([]);
    mocks.getUnreachableWindowIds.mockReturnValue([]);
    mocks.getAbandonedWindowIds.mockReturnValue([]);
    mocks.isWindowReady.mockReturnValue(true);
    mocks.isWindowClosing.mockReturnValue(false);
    mocks.wasWindowEverReady.mockReturnValue(true);
    mocks.isWindowAbandoned.mockReturnValue(false);
    mocks.isWindowTracked.mockReturnValue(true);
    mocks.getFocusedWindowId.mockReturnValue('1');
    mocks.settingsGet.mockResolvedValue('power');
  });

  test('refuses a second move of the same web view while the first is still running', async () => {
    // Two moves of one tab race for a capture only one of them can win. Nothing stopped that: the
    // in-flight register is filled only after the source window answers the capture, several
    // awaits in, so both calls are past it before either records anything.
    //
    // Double-clicking the menu item is enough to reach it — the item has no disabled state — so
    // this is refused at the door instead.
    const owner = windowShard(['view-1']);
    const target = windowShard([]);
    let releaseAdopt: (webViewId: WebViewId) => void = () => {};
    target.adoptWebView.mockImplementation(
      async () =>
        new Promise<WebViewId>((resolve) => {
          releaseAdopt = resolve;
        }),
    );
    withWindows({ 2: owner, 3: target });

    const firstMove = moveWebView('view-1', { kind: 'window', windowId: '3' });
    await settle();

    const refusal = await failedMove(moveWebView('view-1', { kind: 'window', windowId: '3' }));
    expect(getErrorMessage(refusal)).toContain('it is already being moved');
    // The refused call never touched the tab — the still-running first call owns it — so the
    // caller has to be able to tell this apart from a failure that actually moved or lost the tab,
    // rather than reading the generic "could not move" fallback a marker-less rejection gets.
    expect(getWebViewMoveFailureDisposition(refusal)).toBe('already-moving');
    // And it was refused before touching anything: one capture, from the first move only. Without
    // this the second capture is what returns undefined and produces the false "may have closed".
    expect(owner.captureAndCloseWebView).toHaveBeenCalledTimes(1);

    releaseAdopt('view-1');
    await firstMove;

    // The refusal lasts exactly as long as the move does. A guard that leaked would make this web
    // view unmovable for the rest of the session, so with the target answering promptly the next
    // move of the same view has to go through.
    target.adoptWebView.mockImplementation(async () => 'view-1');
    await expect(moveWebView('view-1', { kind: 'window', windowId: '3' })).resolves.toBe('view-1');
  });

  test('a target that finishes closing during the capture gets no adopt, and the web view goes back', async () => {
    // A completed close clears the closing mark along with the window, so the last check before
    // the adopt has to ask whether the target is still there at all
    const owner = windowShard(['view-1']);
    const target = windowShard([]);
    withWindows({ 2: owner, 3: target });
    const capture = owner.captureAndCloseWebView.getMockImplementation();
    owner.captureAndCloseWebView.mockImplementation(async (...args: [string]) => {
      const captured = await capture?.(...args);
      mocks.isWindowTracked.mockImplementation((windowId: string) => windowId !== '3');
      return captured;
    });

    await expect(moveWebView('view-1', { kind: 'window', windowId: '3' })).rejects.toThrow(
      /reopened-in-source/,
    );
    expect(target.adoptWebView).not.toHaveBeenCalled();
    // The recovery reopens the captured web view where it came from
    expect(owner.adoptWebView).toHaveBeenCalledTimes(1);
    expect(owner.adoptWebView.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({ id: 'view-1' }),
    );
  });

  test('a target whose close is decided after its adopt succeeds resolves to the destination without a second adopt', async () => {
    // The check before the adopt catches a close decided up to that moment. The adopt then waits on
    // a provider with no bound of its own, and a close decided inside that wait is invisible to it —
    // but by the time it lands, the destination already owns the web view. That is its own close
    // path's problem to handle, not a reason to re-adopt the same id into a second window while the
    // destination may still hold it live.
    const owner = windowShard(['view-1']);
    const target = windowShard([]);
    let targetClosing = false;
    mocks.isWindowClosing.mockImplementation(
      (windowId: string) => windowId === '3' && targetClosing,
    );
    target.adoptWebView.mockImplementation(async () => {
      // The close lands right after the adopt succeeds, which is the whole point
      targetClosing = true;
      return 'view-1';
    });
    withWindows({ 2: owner, 3: target });

    await expect(moveWebView('view-1', { kind: 'window', windowId: '3' })).resolves.toBe('view-1');

    // No second adopt: the destination already has the web view, so nothing reopens it elsewhere
    expect(owner.adoptWebView).not.toHaveBeenCalled();
    expect(target.adoptWebView).toHaveBeenCalledTimes(1);
    expect(mocks.loggerDebug).toHaveBeenCalledWith(
      expect.stringContaining('close was decided while the adopt was running'),
    );
  });

  test('moves to an existing window: captures in the owner, adopts in the target, answers the id', async () => {
    const owner = windowShard(['view-1']);
    const target = windowShard([]);
    withWindows({ 2: owner, 3: target });

    const movedId = await moveWebView('view-1', { kind: 'window', windowId: '3' });

    expect(owner.captureAndCloseWebView).toHaveBeenCalledWith('view-1');
    // No placement goes as an explicit `undefined`, which the JSON-RPC wire carries as `null` and the
    // receiving window's deserialize turns back into `undefined`
    expect(target.adoptWebView).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'view-1', webViewType: 'test.type' }),
      undefined,
      undefined,
    );
    // Close-before-adopt, not merely both-happened: a one-instance web view cannot be opened in the
    // target while the source instance is alive, so capturing has to finish before the target adopts
    expect(owner.captureAndCloseWebView.mock.invocationCallOrder[0]).toBeLessThan(
      target.adoptWebView.mock.invocationCallOrder[0],
    );
    // The target's answer, not an id the move assumes: the move reports whatever the adopt handed
    // back, and — since a web view keeps the id it was minted with for its whole life — that is the
    // same id passed in.
    expect(movedId).toBe('view-1');
  });

  test('raises the target window after a successful move while the app holds focus', async () => {
    const owner = windowShard(['view-1']);
    const target = windowShard([]);
    withWindows({ 2: owner, 3: target });
    mocks.getFocusedWindowId.mockReturnValue('2');

    await moveWebView('view-1', { kind: 'window', windowId: '3' });

    expect(mocks.focusWindow).toHaveBeenCalledWith('3');
  });

  test('does not raise any window when the app does not hold focus', async () => {
    const owner = windowShard(['view-1']);
    const target = windowShard([]);
    withWindows({ 2: owner, 3: target });
    mocks.getFocusedWindowId.mockReturnValue(undefined);

    await moveWebView('view-1', { kind: 'window', windowId: '3' });

    expect(mocks.focusWindow).not.toHaveBeenCalled();
  });

  test('an unknown target window fails the move before anything closes', async () => {
    // resolveShardForNamedWindow waits out the shard-announcement grace period for a window id it has
    // never indexed before giving up — same reasoning as the pre-existing suite's equivalent test.
    vi.useFakeTimers();
    try {
      const owner = windowShard(['view-1']);
      withWindows({ 2: owner });

      const moving = moveWebView('view-1', { kind: 'window', windowId: '99' });
      moving.catch(() => undefined);

      await vi.runAllTimersAsync();

      await expect(moving).rejects.toThrow();
      expect(owner.captureAndCloseWebView).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  test('a move into an open window that has not finished starting waits out its renderer start', async () => {
    // The tab menu offers every open window as a target, including one whose renderer is still
    // loading and has registered nothing yet
    vi.useFakeTimers();
    try {
      const owner = windowShard(['view-1']);
      const target = windowShard([]);
      withWindows({ 2: owner });
      // Window 3 is open but has announced no shard yet
      mocks.isWindowTracked.mockImplementation((windowId: string) => ['2', '3'].includes(windowId));
      mocks.isWindowReady.mockImplementation((windowId: string) => windowId !== '3');

      const moving = moveWebView('view-1', { kind: 'window', windowId: '3' });
      const movingWatch = trackSettled(moving);

      await vi.advanceTimersByTimeAsync(12_000);
      withWindows({ 2: owner, 3: target });
      // Well short of the start-up bound: what ends the wait is the announcement, not the bound
      await vi.advanceTimersByTimeAsync(100);
      expect(movingWatch.hasSettled()).toBe(true);

      await expect(moving).resolves.toBe('view-1');
      expect(target.adoptWebView).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'view-1' }),
        undefined,
        undefined,
      );
    } finally {
      vi.useRealTimers();
    }
  });

  test('a move into a window reloading after its renderer died waits out its renderer start', async () => {
    // A reload loads the renderer bundle and reconnects exactly as a first start does, so a window
    // that was serving before but is not answering now has the same start ahead of it
    vi.useFakeTimers();
    try {
      const owner = windowShard(['view-1']);
      const target = windowShard([]);
      withWindows({ 2: owner });
      // Window 3 is open but has announced no shard yet
      mocks.isWindowTracked.mockImplementation((windowId: string) => ['2', '3'].includes(windowId));
      mocks.isWindowReady.mockImplementation((windowId: string) => windowId !== '3');
      mocks.wasWindowEverReady.mockReturnValue(true);

      const moving = moveWebView('view-1', { kind: 'window', windowId: '3' });
      moving.catch(() => undefined);

      await vi.advanceTimersByTimeAsync(12_000);
      withWindows({ 2: owner, 3: target });
      await vi.advanceTimersByTimeAsync(100);

      await expect(moving).resolves.toBe('view-1');
      expect(target.adoptWebView).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'view-1' }),
        undefined,
        undefined,
      );
    } finally {
      vi.useRealTimers();
    }
  });

  test('a target whose close is decided during its start-up wait fails the move before anything closes', async () => {
    // The wait can last a window's whole renderer start, and a closing window still registers
    // before it goes — so the target is checked again once its shard is in hand
    vi.useFakeTimers();
    try {
      const owner = windowShard(['view-1']);
      const target = windowShard([]);
      withWindows({ 2: owner });
      // Window 3 is open but has announced no shard yet
      mocks.isWindowTracked.mockImplementation((windowId: string) => ['2', '3'].includes(windowId));
      mocks.isWindowReady.mockImplementation((windowId: string) => windowId !== '3');

      const moving = moveWebView('view-1', { kind: 'window', windowId: '3' });
      moving.catch(() => undefined);

      await vi.advanceTimersByTimeAsync(12_000);
      mocks.isWindowClosing.mockImplementation((windowId: string) => windowId === '3');
      withWindows({ 2: owner, 3: target });
      await vi.runAllTimersAsync();

      await expect(moving).rejects.toThrow(/that window is closing/);
      expect(owner.captureAndCloseWebView).not.toHaveBeenCalled();
      expect(target.adoptWebView).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  test('a target that goes away during its start-up wait fails the move before anything closes', async () => {
    // A close that completes clears the closing mark along with the window, so the target being
    // gone has to be asked separately
    vi.useFakeTimers();
    try {
      const owner = windowShard(['view-1']);
      const target = windowShard([]);
      withWindows({ 2: owner });
      // Window 3 is open but has announced no shard yet
      mocks.isWindowTracked.mockImplementation((windowId: string) => ['2', '3'].includes(windowId));
      mocks.isWindowReady.mockImplementation((windowId: string) => windowId !== '3');

      const moving = moveWebView('view-1', { kind: 'window', windowId: '3' });
      moving.catch(() => undefined);

      await vi.advanceTimersByTimeAsync(12_000);
      withWindows({ 2: owner, 3: target });
      // The window announced its shard on its way out, and is gone by the time the move looks again
      mocks.isWindowTracked.mockImplementation((windowId: string) => windowId !== '3');
      await vi.runAllTimersAsync();

      await expect(moving).rejects.toThrow(/that window has closed/);
      expect(owner.captureAndCloseWebView).not.toHaveBeenCalled();
      expect(target.adoptWebView).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  test('a move into a window that is answering keeps the short wait for its shard', async () => {
    // A window that was serving requests only has registration skew to wait out, so a shard that
    // has not come within that window is reported rather than waited on
    vi.useFakeTimers();
    try {
      const owner = windowShard(['view-1']);
      const target = windowShard([]);
      withWindows({ 2: owner });
      // Window 3 is open but has announced no shard yet
      mocks.isWindowTracked.mockImplementation((windowId: string) => ['2', '3'].includes(windowId));

      const moving = moveWebView('view-1', { kind: 'window', windowId: '3' });
      moving.catch(() => undefined);

      await vi.advanceTimersByTimeAsync(6_000);
      withWindows({ 2: owner, 3: target });
      await vi.runAllTimersAsync();

      await expect(moving).rejects.toThrow('is not available');
      expect(owner.captureAndCloseWebView).not.toHaveBeenCalled();
      expect(target.adoptWebView).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  test('a target window that was given up on fails the move at once, before anything closes', async () => {
    // A window whose renderer kept dying is left down for good. Its shard is still indexed here, so
    // only the refusal itself can keep the move from going ahead.
    const owner = windowShard(['view-1']);
    const target = windowShard([]);
    withWindows({ 2: owner, 3: target });
    mocks.isWindowAbandoned.mockImplementation((windowId: string) => windowId === '3');

    await expect(moveWebView('view-1', { kind: 'window', windowId: '3' })).rejects.toThrow(
      /that window stopped working/,
    );
    expect(owner.captureAndCloseWebView).not.toHaveBeenCalled();
    expect(target.adoptWebView).not.toHaveBeenCalled();
  });

  test('a target window whose close is already decided fails the move before anything closes', async () => {
    const owner = windowShard(['view-1']);
    const target = windowShard([]);
    withWindows({ 2: owner, 3: target });
    mocks.isWindowClosing.mockImplementation((windowId: string) => windowId === '3');

    await expect(moveWebView('view-1', { kind: 'window', windowId: '3' })).rejects.toThrow(
      /that window is closing/,
    );

    // Adopting into a window on its way out would report success and then lose the view
    expect(owner.captureAndCloseWebView).not.toHaveBeenCalled();
    expect(target.adoptWebView).not.toHaveBeenCalled();
  });

  test('an unknown web view fails the move', async () => {
    withWindows({ 2: windowShard([]) });

    await expect(moveWebView('missing-view', { kind: 'window', windowId: '2' })).rejects.toThrow(
      'no window has it open',
    );
  });

  test('a web view already in the target window is left alone', async () => {
    const owner = windowShard(['view-1']);
    withWindows({ 2: owner });

    const movedId = await moveWebView('view-1', { kind: 'window', windowId: '2' });

    // Unchanged, because no window adopted it: nothing that would echo a different id ever ran
    expect(movedId).toBe('view-1');
    expect(owner.captureAndCloseWebView).not.toHaveBeenCalled();
    expect(owner.adoptWebView).not.toHaveBeenCalled();
    expect(mocks.focusWindow).not.toHaveBeenCalled();
  });

  test('moving to a new window uses the pending-content scaffold', async () => {
    const owner = windowShard(['view-1']);
    const created = windowShard([]);
    withWindows({ 2: owner, 7: created });
    const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
    setWebViewWindowCreator(creator);

    const movedId = await moveWebView('view-1', { kind: 'new' });

    expect(creator.createPendingContentWindow).toHaveBeenCalled();
    expect(owner.captureAndCloseWebView).toHaveBeenCalledWith('view-1');
    expect(created.adoptWebView).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'view-1', webViewType: 'test.type' }),
      expect.anything(),
    );
    // Close-before-adopt holds for the fresh window too: the capture has to finish before the
    // window created for the view adopts it
    expect(owner.captureAndCloseWebView.mock.invocationCallOrder[0]).toBeLessThan(
      created.adoptWebView.mock.invocationCallOrder[0],
    );
    expect(mocks.clearWindowPendingContent).toHaveBeenCalledWith('7');
    // Same id as any other target's answer: a web view keeps the id it was minted with
    expect(movedId).toBe('view-1');
  });

  test('a move a person asked for creates a window that comes to the front', async () => {
    // The case this whole mechanism exists to get right, and the one most easily lost: the tab's own
    // context menu is a person asking, so the window it creates must activate normally. Withholding
    // here would leave the user's own click producing a window behind the one they are looking at.
    const owner = windowShard(['view-1']);
    const created = windowShard([]);
    withWindows({ 2: owner, 7: created });
    const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
    setWebViewWindowCreator(creator);

    await moveWebView('view-1', { kind: 'new' }, true);

    expect(creator.createPendingContentWindow).toHaveBeenCalledWith(true, undefined);
  });

  test("a torn-off tab's window is created where the drag dropped it", async () => {
    const owner = windowShard(['view-1']);
    const created = windowShard([]);
    withWindows({ 2: owner, 7: created });
    const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
    setWebViewWindowCreator(creator);
    const placement = {
      dropPoint: { x: 500, y: 400 },
      tabGroupSize: { width: 800, height: 600 },
      grabOffset: { x: 30, y: 10 },
      dockOffset: { x: 8, y: 47 },
      dockChrome: { width: 16, height: 55 },
    };

    await moveWebView('view-1', { kind: 'new', placement }, true);

    expect(creator.createPendingContentWindow).toHaveBeenCalledWith(true, placement);
  });

  test('a tab dropped into another window lands where it was dropped', async () => {
    const owner = windowShard(['view-1']);
    const target = windowShard([]);
    withWindows({ 2: owner, 3: target });
    const placement = { kind: 'split' as const, tabGroupId: 'group-1', side: 'left' as const };

    await moveWebView('view-1', { kind: 'window', windowId: '3', placement }, true);

    expect(target.adoptWebView).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'view-1' }),
      undefined,
      placement,
    );
  });

  test('a move nobody asked for creates a window that does not', async () => {
    // The positive control for the case above: omitting the flag must not silently activate.
    const owner = windowShard(['view-1']);
    const created = windowShard([]);
    withWindows({ 2: owner, 7: created });
    const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
    setWebViewWindowCreator(creator);

    await moveWebView('view-1', { kind: 'new' });

    expect(creator.createPendingContentWindow).toHaveBeenCalledWith(false, undefined);
  });

  test('a window created without activation adopts the view without taking document focus', async () => {
    const owner = windowShard(['view-1']);
    const created = windowShard([]);
    withWindows({ 2: owner, 7: created });
    const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
    setWebViewWindowCreator(creator);
    // What the window creator does for a move: brings the window into being without activating it
    noteWindowWithheldFromActivation('7');

    await moveWebView('view-1', { kind: 'new' });

    expect(created.adoptWebView).toHaveBeenCalledWith(expect.anything(), true);
  });

  test('a window the user has activated adopts the view normally', async () => {
    const owner = windowShard(['view-1']);
    const created = windowShard([]);
    withWindows({ 2: owner, 7: created });
    const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
    setWebViewWindowCreator(creator);
    noteWindowWithheldFromActivation('7');
    // The user clicked into it while the move was still in flight, so it is an ordinary window now
    forgetWindowWithholding('7');

    await moveWebView('view-1', { kind: 'new' });

    expect(created.adoptWebView).toHaveBeenCalledWith(expect.anything(), false);
  });

  test('a move to a new window waits for that window to be reachable before the source tab closes', async () => {
    // A window created for a move is a cold renderer start: bundle, network service, shard
    // registration. Waiting that out while the web view is open in no window is what puts the
    // user's tab at the mercy of a start that may be slow or may never finish, so the wait belongs
    // before the capture, while the tab is still where the user left it.
    const owner = windowShard(['view-1']);
    const created = windowShard([]);
    // Window 7 has not announced a shard: its renderer is still starting, so nothing can be routed
    // to it yet
    withWindows({ 2: owner });
    const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
    setWebViewWindowCreator(creator);

    const moving = moveWebView('view-1', { kind: 'new' });
    await settle();

    expect(creator.createPendingContentWindow).toHaveBeenCalled();
    expect(owner.captureAndCloseWebView).not.toHaveBeenCalled();

    // The new window's renderer finishes starting and registers its shard
    withWindows({ 2: owner, 7: created });

    await expect(moving).resolves.toBe('view-1');
    expect(owner.captureAndCloseWebView).toHaveBeenCalledWith('view-1');
    // Resolve-before-capture, not merely both-happened: the ordering is the whole protection, and
    // an implementation that captured first would still pass every other assertion here
    expect(resolvedShardOfWindowAt('7')).toBeLessThan(
      owner.captureAndCloseWebView.mock.invocationCallOrder[0],
    );
  });

  test('a move to a new window waits out a cold renderer start that takes longer than the shard registration skew', async () => {
    // The created window's renderer has to load its bundle and connect before it registers
    // anything, which takes seconds — longer on a slow machine than the moments a window that is
    // already running takes between registering one shard and the next. A move that gave the new
    // window only that short skew allowance would fail, and close the window again, on any machine
    // that starts a renderer more slowly.
    vi.useFakeTimers();
    try {
      const owner = windowShard(['view-1']);
      const created = windowShard([]);
      withWindows({ 2: owner });
      const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
      setWebViewWindowCreator(creator);

      const moving = moveWebView('view-1', { kind: 'new' });
      const movingWatch = trackSettled(moving);

      // Well past the few seconds a running window's shards may register apart, well inside what a
      // cold start on a slow machine takes
      await vi.advanceTimersByTimeAsync(12_000);
      withWindows({ 2: owner, 7: created });
      // Well short of the start-up bound: what ends the wait is the announcement, not the bound
      await vi.advanceTimersByTimeAsync(100);
      expect(movingWatch.hasSettled()).toBe(true);

      await expect(moving).resolves.toBe('view-1');
      expect(created.adoptWebView).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'view-1' }),
        expect.anything(),
      );
      expect(creator.closeWindow).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  test('a new window that never becomes reachable fails the move with the web view untouched', async () => {
    // createFreshWindow waits, bounded, for the created window's renderer to start before giving
    // up — the fake clock runs that bound out.
    vi.useFakeTimers();
    try {
      const owner = windowShard(['view-1']);
      // Nothing ever announces a shard for window 7, so the window the move created never becomes
      // somewhere the web view can go
      withWindows({ 2: owner });
      const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
      setWebViewWindowCreator(creator);

      const moving = moveWebView('view-1', { kind: 'new' });
      moving.catch(() => undefined);

      await vi.runAllTimersAsync();

      const failure = await failedMove(moving);

      // Nothing took the web view out of its window, so there is nothing to recover: the user's tab
      // is still where it was, and the failure is a delay and an error rather than a tab in limbo
      expect(owner.captureAndCloseWebView).not.toHaveBeenCalled();
      expect(owner.adoptWebView).not.toHaveBeenCalled();
      // Which is what a caller must be able to read off the rejection: no disposition means nothing
      // about where the web view lives changed
      expect(getWebViewMoveFailureDisposition(failure)).toBeUndefined();
      // The window it created is an empty shell the user never asked to manage
      expect(creator.closeWindow).toHaveBeenCalledWith('7');
    } finally {
      vi.useRealTimers();
    }
  });

  test('move-to-new-window outside power mode leaves the view where it is', async () => {
    mocks.settingsGet.mockResolvedValue('simple');
    const owner = windowShard(['view-1']);
    withWindows({ 2: owner });

    const movedId = await moveWebView('view-1', { kind: 'new' });

    expect(movedId).toBe('view-1');
    expect(owner.captureAndCloseWebView).not.toHaveBeenCalled();
  });

  test('an unreadable interface mode fails the move rather than reporting it done', async () => {
    // Only Simple mode means "there is nowhere else to move to, so leave it alone". A mode that
    // could not be read is not that answer: treating it as one resolves the move successfully
    // having moved nothing, so the caller — and the tab-title notification it drives — tells the
    // user the web view is in a new window while it sits exactly where it was.
    mocks.settingsGet.mockRejectedValue(new Error('settings service is down'));
    const owner = windowShard(['view-1']);
    withWindows({ 2: owner });

    await expect(moveWebView('view-1', { kind: 'new' })).rejects.toThrow(/interface mode/);

    expect(owner.captureAndCloseWebView).not.toHaveBeenCalled();
  });

  test('a capture that comes back empty fails the move, saying the tab may be gone', async () => {
    const owner = windowShard(['view-1']);
    owner.captureAndCloseWebView.mockResolvedValue(undefined);
    withWindows({ 2: owner, 3: windowShard([]) });

    const failure = await failedMove(moveWebView('view-1', { kind: 'window', windowId: '3' }));

    expect(getErrorMessage(failure)).toContain('no longer had it');
    // The window that held it a moment ago says it does not: the tab is not where the user left
    // it, and a caller told only that the move failed would report an action that did nothing
    expect(getWebViewMoveFailureDisposition(failure)).toBe('possibly-closed');
    // That disposition sends the user to the log for what became of their tab, so the owner
    // search's definition has to be there — an empty capture says nothing itself, so without this
    // the log holds only that the window did not have it
    expect(mocks.loggerError).toHaveBeenCalledWith(
      expect.stringContaining(JSON.stringify({ id: 'view-1' })),
    );
  });

  test('a capture that comes back empty closes the window the move created to receive the view', async () => {
    // The other way a move to a new window ends holding a window nothing will ever fill: the owner
    // answers that it does not have the web view, rather than failing to hand it over. The window is
    // just as empty either way.
    const owner = windowShard(['view-1']);
    owner.captureAndCloseWebView.mockResolvedValue(undefined);
    const created = windowShard([]);
    withWindows({ 2: owner, 7: created });
    const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
    setWebViewWindowCreator(creator);

    await expect(moveWebView('view-1', { kind: 'new' })).rejects.toThrow(/no longer had it/);

    expect(created.adoptWebView).not.toHaveBeenCalled();
    expect(creator.closeWindow).toHaveBeenCalledWith('7');
    // Closed because the window answered that nothing reached it, not because it could not be
    // asked: a stand-in the re-check cannot run against closes every window in this file through
    // the "could not ask" branch, which makes every close assertion here pass for a reason none of
    // them describe
    expect(created.hasContentArrivedSinceEmptyReport).toHaveBeenCalled();
    expect(mocks.loggerWarn).not.toHaveBeenCalledWith(
      expect.stringContaining('whether content reached it'),
    );
  });

  test('a capture that throws fails the move with the owner-search definition in the log', async () => {
    const owner = windowShard(['view-1']);
    owner.captureAndCloseWebView.mockRejectedValue(new Error('capture round trip lost'));
    const target = windowShard([]);
    withWindows({ 2: owner, 3: target });

    const failure = await failedMove(moveWebView('view-1', { kind: 'window', windowId: '3' }));

    expect(getErrorMessage(failure)).toMatch(
      /Could not move webview view-1 to window 3: capturing it failed/,
    );
    // A capture that failed across processes can have closed the tab without delivering anything,
    // so where the web view is cannot be told from here. Reporting it as a failure that changed
    // nothing tells the user their action did nothing while the tab may be gone from the screen.
    expect(getWebViewMoveFailureDisposition(failure)).toBe('possibly-closed');
    // The owner search's own answer is what gets logged — the only definition still in hand once
    // the capture itself is the thing that failed
    expect(mocks.loggerError).toHaveBeenCalledWith(
      expect.stringContaining(JSON.stringify({ id: 'view-1' })),
    );
    // No recovery attempt: re-adopting from the owner search's definition could duplicate a view
    // whose tab never actually closed
    expect(owner.adoptWebView).not.toHaveBeenCalled();
    expect(target.adoptWebView).not.toHaveBeenCalled();
  });

  test('a capture that throws closes the window the move created to receive the view', async () => {
    const owner = windowShard(['view-1']);
    owner.captureAndCloseWebView.mockRejectedValue(new Error('capture round trip lost'));
    const created = windowShard([]);
    withWindows({ 2: owner, 7: created });
    const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
    setWebViewWindowCreator(creator);

    await expect(moveWebView('view-1', { kind: 'new' })).rejects.toThrow(/capturing it failed/);

    // The window is ready and nothing is ever coming to fill it, so it must not outlive the move
    // that created it: an empty window is a shell the user never asked to manage
    expect(created.adoptWebView).not.toHaveBeenCalled();
    expect(creator.closeWindow).toHaveBeenCalledWith('7');
  });

  test('a failed target adopt reopens the view in the source window and still rejects', async () => {
    const owner = windowShard(['view-1']);
    const target = windowShard([]);
    target.adoptWebView.mockRejectedValue(new Error('provider exploded'));
    withWindows({ 2: owner, 3: target });

    const failure = await failedMove(moveWebView('view-1', { kind: 'window', windowId: '3' }));

    expect(getErrorMessage(failure)).toMatch(/window 2, where it came from/);
    // Nothing about where the view lives changed, and the rejection has to say so in the one form a
    // caller can act on — the prose is for the log
    expect(getWebViewMoveFailureDisposition(failure)).toBe('reopened-in-source-window');
    expect(owner.adoptWebView).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'view-1', webViewType: 'test.type' }),
    );
  });

  test('a closing source window is skipped and the view reopens in the focused window', async () => {
    const owner = windowShard(['view-1']);
    const target = windowShard([]);
    target.adoptWebView.mockRejectedValue(new Error('provider exploded'));
    const focused = windowShard([]);
    withWindows({ 1: focused, 2: owner, 3: target });
    mocks.isWindowClosing.mockImplementation((windowId: string) => windowId === '2');
    mocks.getTargetWindowId.mockReturnValue('1');

    const failure = await failedMove(moveWebView('view-1', { kind: 'window', windowId: '3' }));

    expect(getErrorMessage(failure)).toMatch(/the focused window/);
    // The view DID move, just not where the caller asked — an outcome a caller must be able to tell
    // apart from the one where nothing happened
    expect(getWebViewMoveFailureDisposition(failure)).toBe('reopened-in-focused-window');
    expect(owner.adoptWebView).not.toHaveBeenCalled();
    expect(focused.adoptWebView).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'view-1', webViewType: 'test.type' }),
    );
  });

  test('a source window that began closing while it readopted does not count as recovered', async () => {
    // Capturing out of the source is what emptied it, so its close can be decided at any moment —
    // including while the readopt that is putting the web view back is in flight. Reporting that as
    // where the view ended up would name a window that is on its way out.
    const owner = windowShard(['view-1']);
    const target = windowShard([]);
    const focused = windowShard([]);
    target.adoptWebView.mockRejectedValue(new Error('provider exploded'));
    let hasSourceCloseBeenDecided = false;
    owner.adoptWebView.mockImplementation(async (savedWebViewDefinition) => {
      hasSourceCloseBeenDecided = true;
      return savedWebViewDefinition.id;
    });
    withWindows({ 1: focused, 2: owner, 3: target });
    mocks.isWindowClosing.mockImplementation(
      (windowId: string) => windowId === '2' && hasSourceCloseBeenDecided,
    );
    mocks.getTargetWindowId.mockReturnValue('1');

    await expect(moveWebView('view-1', { kind: 'window', windowId: '3' })).rejects.toThrow(
      /the focused window/,
    );

    expect(owner.adoptWebView).toHaveBeenCalled();
    expect(focused.adoptWebView).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'view-1', webViewType: 'test.type' }),
    );
  });

  test('a provider decline in a new window closes that window and enters recovery', async () => {
    const owner = windowShard(['view-1']);
    const created = windowShard([]);
    created.adoptWebView.mockResolvedValue(undefined);
    withWindows({ 2: owner, 7: created });
    const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
    setWebViewWindowCreator(creator);

    await expect(moveWebView('view-1', { kind: 'new' })).rejects.toThrow();

    expect(creator.closeWindow).toHaveBeenCalledWith('7');
    // Recovery entered: the source window is offered the definition back
    expect(owner.adoptWebView).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'view-1', webViewType: 'test.type' }),
    );
  });

  test('a fresh window whose close is decided after its adopt succeeds resolves to that window without a second adopt', async () => {
    // Same race as the numbered-target case above, but for a window the move itself created: content
    // reaches it and its close is decided in the interval the request has no way to observe. By then
    // the created window already owns the web view, so its own close path is what handles it — not a
    // second adopt into somewhere else while it may still be live there.
    const owner = windowShard(['view-1']);
    const created = windowShard([]);
    let createdWindowClosing = false;
    mocks.isWindowClosing.mockImplementation(
      (windowId: string) => windowId === '7' && createdWindowClosing,
    );
    created.adoptWebView.mockImplementation(async () => {
      // The close lands right after the adopt succeeds, which is the whole point
      createdWindowClosing = true;
      return 'view-1';
    });
    withWindows({ 2: owner, 7: created });
    const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
    setWebViewWindowCreator(creator);

    await expect(moveWebView('view-1', { kind: 'new' })).resolves.toBe('view-1');

    expect(owner.adoptWebView).not.toHaveBeenCalled();
    expect(created.adoptWebView).toHaveBeenCalledTimes(1);
    expect(creator.closeWindow).not.toHaveBeenCalled();
  });

  test('when nothing can reopen the view, the move rejects and the definition is in the log', async () => {
    const owner = windowShard(['view-1']);
    const target = windowShard([]);
    target.adoptWebView.mockRejectedValue(new Error('provider exploded'));
    owner.adoptWebView.mockRejectedValue(new Error('source is gone too'));
    const focused = windowShard([]);
    focused.adoptWebView.mockRejectedValue(new Error('focused window is gone too'));
    withWindows({ 1: focused, 2: owner, 3: target });

    const failure = await failedMove(moveWebView('view-1', { kind: 'window', windowId: '3' }));

    expect(getErrorMessage(failure)).toContain('captured definition is in the log');
    // The web view is open in no window at all. A caller told only that the move failed would
    // report an action that did nothing, while the user's tab is gone from the screen.
    expect(getWebViewMoveFailureDisposition(failure)).toBe('not-reopened');
    expect(mocks.loggerError).toHaveBeenCalledWith(
      expect.stringContaining(JSON.stringify({ id: 'view-1', webViewType: 'test.type' })),
    );
  });
});

describe('a web view that is between windows on a move', () => {
  /** A move whose target adopt hangs until the test releases it, holding the capture→adopt gap open */
  /**
   * A source window whose capture really closes the tab, the way the real shard's does. The shared
   * stand-in above leaves its list alone, which no window does — and the whole point of the gap is
   * that the source stops answering for the web view before the target starts.
   */
  function sourceWindowShard(
    webViewId: WebViewId,
    extraCapturedFields: Partial<SavedWebViewDefinition> = {},
  ) {
    const shard = windowShard([webViewId]);
    shard.captureAndCloseWebView.mockImplementation(async (id) => {
      if (id !== webViewId) return undefined;
      shard.getOpenWebViewDefinition.mockResolvedValue(undefined);
      shard.getAllOpenWebViewDefinitions.mockResolvedValue([]);
      return { id: webViewId, webViewType: 'test.type', ...extraCapturedFields };
    });
    return shard;
  }

  async function moveWithHangingAdopt() {
    const owner = sourceWindowShard('view-1');
    const target = windowShard([]);
    let releaseAdopt: (webViewId: WebViewId) => void = () => {};
    target.adoptWebView.mockImplementation(
      async () =>
        new Promise<WebViewId>((resolve) => {
          releaseAdopt = resolve;
        }),
    );
    withWindows({ 2: owner, 3: target });
    const router = await getRouter();

    const moving = moveWebView('view-1', { kind: 'window', windowId: '3' });
    await settle();
    return { router, moving, releaseAdopt: (webViewId: WebViewId) => releaseAdopt(webViewId) };
  }

  beforeEach(() => {
    // The in-flight set is module state shared by every test in this file, and each mid-move test
    // releases its adopts AFTER its assertions — so one failing test leaves its records behind and
    // the next test counts them, turning one failure into a cascade of misleading numbers.
    clearMovesInFlightForTesting();
    vi.clearAllMocks();
    mocks.getTargetWindowId.mockReturnValue('1');
    mocks.getReadyWindowIds.mockReturnValue([]);
    mocks.getUnreachableWindowIds.mockReturnValue([]);
    mocks.getAbandonedWindowIds.mockReturnValue([]);
    mocks.isWindowReady.mockReturnValue(true);
    mocks.isWindowClosing.mockReturnValue(false);
    mocks.getFocusedWindowId.mockReturnValue('1');
    mocks.settingsGet.mockResolvedValue('power');
  });

  test('a search landing in the capture-to-adopt gap is told the question could not be answered', async () => {
    // The source tab closes before the target opens it, so for that gap the web view is open in NO
    // window: every window answers the search truthfully and the search still comes back wrong. A
    // caller that creates on a miss would mint a second copy of a view meant to be unique.
    const { router, moving, releaseAdopt } = await moveWithHangingAdopt();

    await expect(router.getOpenWebViewDefinition('view-1')).rejects.toThrow(/unreachable/);

    // At `debug`, for the same reason the fold-in below says it: a move overlapping a search is an
    // expected, handled condition on a path any caller can reach at any time, so an ordinary tab
    // drag must not raise an operator-facing warning about nothing. The caller is still refused —
    // the level says how loudly to say it, not whether the search was answered.
    expect(mocks.loggerDebug).toHaveBeenCalledWith(
      expect.stringContaining('is between windows on a move'),
    );
    expect(mocks.loggerWarn).not.toHaveBeenCalledWith(
      expect.stringContaining('is between windows on a move'),
    );

    releaseAdopt('view-1');
    await moving;
  });

  test('a completed move stops answering that way', async () => {
    const { router, moving, releaseAdopt } = await moveWithHangingAdopt();

    releaseAdopt('view-1');
    await moving;

    // The gap is over, so searches answer for themselves again. Left standing, the entry would
    // make every later search for this id refuse for the rest of the session
    await expect(router.getOpenWebViewDefinition('view-1')).resolves.toBeUndefined();
  });

  test('a move that failed and recovered stops answering that way', async () => {
    // Recovery reopens the web view somewhere and then rejects, so the gap is over on that exit
    // too — as it is on every other one
    const owner = sourceWindowShard('view-1');
    const target = windowShard([]);
    target.adoptWebView.mockRejectedValue(new Error('provider exploded'));
    withWindows({ 2: owner, 3: target });
    const router = await getRouter();

    await expect(moveWebView('view-1', { kind: 'window', windowId: '3' })).rejects.toThrow(
      /where it came from/,
    );

    await expect(router.getOpenWebViewDefinition('view-1')).resolves.toBeUndefined();
  });

  test('the fan-out folds in a web view captured mid-move, with its project and state intact', async () => {
    // Both windows answer the fan-out truthfully — the source closed the tab on capture, and the
    // target has not adopted yet — so without folding in the move record a writable Scripture
    // editor mid-move would be missing from a shutdown sync's project selection even though both
    // windows are healthy and nothing looks unreachable.
    const owner = sourceWindowShard('view-1', {
      projectId: 'project-1',
      state: { isReadOnly: false },
    });
    const target = windowShard([]);
    let releaseAdopt: (webViewId: WebViewId) => void = () => {};
    target.adoptWebView.mockImplementation(
      async () =>
        new Promise<WebViewId>((resolve) => {
          releaseAdopt = resolve;
        }),
    );
    withWindows({ 2: owner, 3: target });

    const moving = moveWebView('view-1', { kind: 'window', windowId: '3' });
    await settle();

    const { definitions } = await getAllOpenWebViewDefinitionsWithReachability();

    expect(definitions).toContainEqual(
      expect.objectContaining({
        id: 'view-1',
        projectId: 'project-1',
        state: { isReadOnly: false },
      }),
    );
    // The fold-in is invisible in the result — a folded-in definition looks exactly like one a
    // window reported — so the log line is the only way anyone reading a log can tell this read
    // covered a gap rather than finding nothing to cover.
    expect(mocks.loggerDebug).toHaveBeenCalledWith(
      expect.stringContaining('view-1 are between windows on a move'),
    );

    releaseAdopt('view-1');
    await moving;
  });

  test('does not report a web view twice when the window it is now open in already reports it', async () => {
    // A window can come to report the view a move record still tracks two ways — a target that
    // adopted it, or a source a failed move's recovery handed it back to — and either way it is
    // reported under the exact id the move record carries, since a web view keeps the id it was
    // minted with for its whole life. The fold-in guard matches on that id, so the already-reported
    // view is not added a second time.
    const source = windowShard(['view-1']);
    withWindows({ 2: source });
    seedMoveInFlightForTesting({
      webViewType: 'test.type',
      projectId: 'project-1',
      destinationWindowId: '2',
      capturedDefinition: { id: 'view-1', webViewType: 'test.type', projectId: 'project-1' },
    });

    const { definitions } = await getAllOpenWebViewDefinitionsWithReachability();

    expect(definitions.filter((definition) => definition.id === 'view-1')).toHaveLength(1);
  });

  test('does not report a web view twice when a late-landing adopt reaches the target before the move record clears', async () => {
    // A late-landing adopt (the router's own request timed out, but the target's state already has
    // it) clears the move record only once its own probe confirms — so for a stretch the target
    // already reports the definition AND the move record is still in the set. Because a web view
    // never changes id across a move, the target reports it under the exact id the move record
    // carries, so the fold-in guard recognizes the two describe the same view and does not add it a
    // second time.
    const owner = sourceWindowShard('view-1', { projectId: 'project-1' });
    const target = windowShard([]);
    let releaseAdopt: (webViewId: WebViewId) => void = () => {};
    target.adoptWebView.mockImplementation(
      async () =>
        new Promise<WebViewId>((resolve) => {
          releaseAdopt = resolve;
        }),
    );
    withWindows({ 2: owner, 3: target });

    const moving = moveWebView('view-1', { kind: 'window', windowId: '3' });
    await settle();

    const alreadyAdoptedDefinition: SavedWebViewDefinition = {
      id: 'view-1',
      webViewType: 'test.type',
      projectId: 'project-1',
    };
    target.getAllOpenWebViewDefinitions.mockResolvedValue([alreadyAdoptedDefinition]);

    const { definitions } = await getAllOpenWebViewDefinitionsWithReachability();

    expect(definitions.filter((definition) => definition.id === 'view-1')).toHaveLength(1);
    expect(mocks.loggerDebug).not.toHaveBeenCalledWith(
      expect.stringContaining('are between windows on a move'),
    );

    releaseAdopt('view-1');
    await moving;
  });

  test('folds in two simultaneous moves, each keeping its own id', async () => {
    // Two power-mode windows moving their own Home tab at once: nothing about the ids collides, so
    // both records belong in the fan-out untouched while both are open in no window.
    const sourceA = sourceWindowShard('home-1', { projectId: 'project-a' });
    const sourceB = sourceWindowShard('home-2', { projectId: 'project-b' });
    const targetA = windowShard([]);
    const targetB = windowShard([]);
    let releaseAdoptA: (webViewId: WebViewId) => void = () => {};
    let releaseAdoptB: (webViewId: WebViewId) => void = () => {};
    targetA.adoptWebView.mockImplementation(
      async () =>
        new Promise<WebViewId>((resolve) => {
          releaseAdoptA = resolve;
        }),
    );
    targetB.adoptWebView.mockImplementation(
      async () =>
        new Promise<WebViewId>((resolve) => {
          releaseAdoptB = resolve;
        }),
    );
    withWindows({ 2: sourceA, 3: sourceB, 4: targetA, 5: targetB });

    const movingA = moveWebView('home-1', { kind: 'window', windowId: '4' });
    const movingB = moveWebView('home-2', { kind: 'window', windowId: '5' });
    await settle();

    const { definitions } = await getAllOpenWebViewDefinitionsWithReachability();

    expect(definitions).toContainEqual(
      expect.objectContaining({ id: 'home-1', projectId: 'project-a' }),
    );
    expect(definitions).toContainEqual(
      expect.objectContaining({ id: 'home-2', projectId: 'project-b' }),
    );

    releaseAdoptA('home-1');
    releaseAdoptB('home-2');
    await Promise.all([movingA, movingB]);
  });

  test('folds in a dragged view while its former window still reports another view untouched', async () => {
    // A window can hold several distinct views at once, each with its own id, so dragging one out
    // must fold in only that one and leave what the window reports for the rest alone.
    const holderWebViewIds = ['dragged-view', 'sibling-view'];
    const holder = windowShard(holderWebViewIds);
    holder.captureAndCloseWebView.mockImplementation(async (id) => {
      const index = holderWebViewIds.indexOf(id);
      if (index < 0) return undefined;
      // The capture closes the dragged tab; the sibling stays open and keeps being reported
      holderWebViewIds.splice(index, 1);
      return { id, webViewType: 'test.type', projectId: 'project-dragged' };
    });
    const target = windowShard([]);
    let releaseAdopt: (webViewId: WebViewId) => void = () => {};
    target.adoptWebView.mockImplementation(
      async () =>
        new Promise<WebViewId>((resolve) => {
          releaseAdopt = resolve;
        }),
    );
    withWindows({ 2: holder, 4: target });

    const move = moveWebView('dragged-view', { kind: 'window', windowId: '4' });
    await settle();

    const { definitions } = await getAllOpenWebViewDefinitionsWithReachability();

    expect(definitions).toContainEqual(
      expect.objectContaining({ id: 'dragged-view', projectId: 'project-dragged' }),
    );
    expect(definitions.some((definition) => definition.id === 'sibling-view')).toBe(true);
    expect(definitions.filter((definition) => definition.id === 'dragged-view')).toHaveLength(1);

    releaseAdopt('dragged-view');
    await move;
  });

  test('a closing window enumeration folds in a move heading to that window', async () => {
    // A window closes while an adopt into it is still running: the window's own close-time
    // enumeration resolves almost immediately, but the adopt is a slow, multi-hop round trip. Without
    // folding the move in, the closing window's snapshot would truthfully report nothing new and the
    // moved view's project would be silently absent from a caller like the shutdown sync's
    // writable-project selection.
    const owner = sourceWindowShard('view-1', {
      projectId: 'project-1',
      state: { isReadOnly: false },
    });
    const target = windowShard([]);
    let releaseAdopt: (webViewId: WebViewId) => void = () => {};
    target.adoptWebView.mockImplementation(
      async () =>
        new Promise<WebViewId>((resolve) => {
          releaseAdopt = resolve;
        }),
    );
    withWindows({ 2: owner, 3: target });

    const moving = moveWebView('view-1', { kind: 'window', windowId: '3' });
    await settle();

    const definitions = await getOpenWebViewDefinitionsForWindow('3');

    expect(definitions).toContainEqual(
      expect.objectContaining({
        id: 'view-1',
        projectId: 'project-1',
        state: { isReadOnly: false },
      }),
    );

    releaseAdopt('view-1');
    await moving;
  });

  test('a closing window enumeration does not fold in a move heading to a different window', async () => {
    // The discrimination test: without matching on the destination, the fold-in above could match
    // every open move regardless of where it is headed and still look like it fixed the gap. A
    // window's own close-time sync must not pick up a project that has nothing to do with it. A web
    // view id distinct from the sibling test's, so this one's outcome never depends on whether that
    // one's own move finished releasing.
    const owner = sourceWindowShard('view-2', { projectId: 'project-2' });
    const target = windowShard([]);
    const uninvolvedWindow = windowShard([]);
    let releaseAdopt: (webViewId: WebViewId) => void = () => {};
    target.adoptWebView.mockImplementation(
      async () =>
        new Promise<WebViewId>((resolve) => {
          releaseAdopt = resolve;
        }),
    );
    withWindows({ 2: owner, 3: target, 4: uninvolvedWindow });

    const moving = moveWebView('view-2', { kind: 'window', windowId: '3' });
    await settle();

    const definitions = await getOpenWebViewDefinitionsForWindow('4');

    expect(definitions.some((definition) => definition.id === 'view-2')).toBe(false);

    releaseAdopt('view-2');
    await moving;
  });

  test("a move recovering into the source window folds the view into that window's own enumeration", async () => {
    // The target's adopt failed, so recovery is readopting the view back into the source window it
    // came from — not the target named in the original call. While that readopt is still pending,
    // the source window is exactly as "between windows" as a live move's target is, so its own
    // close-time enumeration must fold the view in the same way.
    const owner = sourceWindowShard('view-3', { projectId: 'project-3' });
    const target = windowShard([]);
    target.adoptWebView.mockRejectedValue(new Error('provider exploded'));
    let releaseSourceReadopt: (webViewId: WebViewId) => void = () => {};
    owner.adoptWebView.mockImplementation(
      async () =>
        new Promise<WebViewId>((resolve) => {
          releaseSourceReadopt = resolve;
        }),
    );
    withWindows({ 2: owner, 3: target });

    const moving = moveWebView('view-3', { kind: 'window', windowId: '3' });
    await settle();

    const definitions = await getOpenWebViewDefinitionsForWindow('2');

    expect(definitions).toContainEqual(
      expect.objectContaining({ id: 'view-3', projectId: 'project-3' }),
    );

    releaseSourceReadopt('view-3');
    await failedMove(moving);
  });

  test('a move recovering into the source window stops folding into the target that just failed', async () => {
    // The discrimination test for the sibling above: a record left pointing at the failed target
    // would still make that target's own enumeration report the view, even though the move gave up
    // on it and is now trying the source window instead.
    const owner = sourceWindowShard('view-4', { projectId: 'project-4' });
    const target = windowShard([]);
    target.adoptWebView.mockRejectedValue(new Error('provider exploded'));
    let releaseSourceReadopt: (webViewId: WebViewId) => void = () => {};
    owner.adoptWebView.mockImplementation(
      async () =>
        new Promise<WebViewId>((resolve) => {
          releaseSourceReadopt = resolve;
        }),
    );
    withWindows({ 2: owner, 3: target });

    const moving = moveWebView('view-4', { kind: 'window', windowId: '3' });
    await settle();

    const definitions = await getOpenWebViewDefinitionsForWindow('3');

    expect(definitions.some((definition) => definition.id === 'view-4')).toBe(false);

    releaseSourceReadopt('view-4');
    await failedMove(moving);
  });

  test("a move recovering into the focused window folds the view into that window's own enumeration", async () => {
    // The source window is also closing, so recovery skips the source rung entirely and falls
    // through to the focused window via getTargetWebViewWindowShard — the second rung. While that
    // readopt is still pending, the focused window is exactly as "between windows" as a live move's
    // target is, so its own close-time enumeration must fold the view in the same way the
    // source-window rung's does.
    const owner = sourceWindowShard('view-5', { projectId: 'project-5' });
    const target = windowShard([]);
    target.adoptWebView.mockRejectedValue(new Error('provider exploded'));
    const focused = windowShard([]);
    let releaseFocusedReadopt: (webViewId: WebViewId) => void = () => {};
    focused.adoptWebView.mockImplementation(
      async () =>
        new Promise<WebViewId>((resolve) => {
          releaseFocusedReadopt = resolve;
        }),
    );
    withWindows({ 1: focused, 2: owner, 3: target });
    mocks.isWindowClosing.mockImplementation((windowId: string) => windowId === '2');

    const moving = moveWebView('view-5', { kind: 'window', windowId: '3' });
    await settle();

    const definitions = await getOpenWebViewDefinitionsForWindow('1');

    expect(definitions).toContainEqual(
      expect.objectContaining({ id: 'view-5', projectId: 'project-5' }),
    );

    releaseFocusedReadopt('view-5');
    await failedMove(moving);
  });

  test('a move falling through to the focused window does not fold into the target it just gave up on while still choosing where to land', async () => {
    // The source window is also closing, so recovery skips it and heads straight into
    // getTargetWebViewWindowShard() — an await during which the move has not yet chosen where it is
    // headed next. Window 1 (the focused window, per getTargetWindowId's default) is deliberately
    // left out of the initial wiring, so that await hangs waiting for its shard to be announced, the
    // same wait a real cold-started window would cause — which is what lets this test observe state
    // while that resolution is still in flight. Before it resolves, the target this move just gave
    // up on must not still be named as where it is headed: that target's own close-time enumeration
    // must not fold the view in.
    const owner = sourceWindowShard('view-6', { projectId: 'project-6' });
    const target = windowShard([]);
    target.adoptWebView.mockRejectedValue(new Error('provider exploded'));
    withWindows({ 2: owner, 3: target });
    mocks.isWindowClosing.mockImplementation((windowId: string) => windowId === '2');

    const moving = moveWebView('view-6', { kind: 'window', windowId: '3' });
    await settle();

    const definitions = await getOpenWebViewDefinitionsForWindow('3');
    expect(definitions.some((definition) => definition.id === 'view-6')).toBe(false);

    // Let the focused window's shard become reachable so recovery — and the move — can finish
    const focused = windowShard([]);
    withWindows({ 1: focused, 2: owner, 3: target });

    await failedMove(moving);
  });

  test('a source window whose own readopt genuinely failed does not get folded into while recovery is still choosing the next window', async () => {
    // The third gap in this invariant. Unlike the sibling test above, the source rung here actually
    // RUNS — nothing is closing when recovery starts — and its own readopt genuinely fails: a
    // rejected adopt, not a close decided mid-flight (that is the separate "began closing while it
    // readopted" case covered elsewhere in this file). The gap is what happens next: recovery has
    // given up on the source and has not yet picked its next window, which takes an await on
    // getTargetWebViewWindowShard() — window 1 (the focused window, per getTargetWindowId's
    // default) is deliberately left out of the initial wiring so that await hangs waiting for its
    // shard to be announced, the same wait a real cold-started window would cause, letting the test
    // observe state while it is pending. Only once the source rung has already failed does its own
    // close get decided — simulating the race this invariant exists to close. Without clearing the
    // field the instant the source's readopt settles, it stays pointing at the source window all
    // through the following await, and that window's own close-time enumeration would wrongly fold
    // the view in.
    const owner = sourceWindowShard('view-7', { projectId: 'project-7' });
    const target = windowShard([]);
    target.adoptWebView.mockRejectedValue(new Error('target provider exploded'));
    owner.adoptWebView.mockRejectedValue(new Error('source provider exploded'));
    withWindows({ 2: owner, 3: target });
    mocks.getTargetWindowId.mockReturnValue('1');

    const moving = moveWebView('view-7', { kind: 'window', windowId: '3' });
    await settle();

    // Only now — after the source window's own readopt has already failed — is its close decided
    mocks.isWindowClosing.mockImplementation((windowId: string) => windowId === '2');

    const definitions = await getOpenWebViewDefinitionsForWindow('2');
    expect(definitions.some((definition) => definition.id === 'view-7')).toBe(false);

    // Let the focused window's shard become reachable so recovery — and the move — can finish
    const focused = windowShard([]);
    withWindows({ 1: focused, 2: owner, 3: target });

    await failedMove(moving);
  });
});

describe('the move commands', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('the new-window command rejects a non-string web view id', async () => {
    const handler = await getCommandHandler('platform.moveWebViewToNewWindow');

    await expect(handler(42)).rejects.toThrow(/web view id/);
  });

  test('the to-window command rejects a non-string web view id', async () => {
    const handler = await getCommandHandler('platform.moveWebViewToWindow');

    await expect(handler(42, 3)).rejects.toThrow(/web view id/);
  });

  test('the to-window command rejects a non-string target window id', async () => {
    const handler = await getCommandHandler('platform.moveWebViewToWindow');

    await expect(handler('view-1', 42)).rejects.toThrow(/target window id/);
  });

  test('the to-window command rejects a window id no open window has, before asking a shard', async () => {
    // A window id is the caller's word for something only main can confirm: fabricated, or real
    // until the window closed while the caller was deciding. Refused here rather than at shard
    // resolution, which would spend its announcement grace period first and then fail as though a
    // real window had been slow to answer.
    // Set up through the window fixture rather than by overriding the mock here: this suite's
    // `beforeEach` runs `vi.clearAllMocks()`, which forgets recorded calls but keeps
    // implementations, so a hand-set one would outlive this test and reject window ids in every
    // later test that never re-drives the fixture.
    withWindows({ 1: windowShard([]) });
    const handler = await getCommandHandler('platform.moveWebViewToWindow');

    await expect(handler('view-1', '999')).rejects.toThrow(
      /window id 999, which no open window has/,
    );
    expect(mocks.networkObjectGet).not.toHaveBeenCalled();
  });

  test('the commands are declared owner-routed with a first webViewId param', async () => {
    // `assertCommandRoutingMatchesDocs` runs synchronously inside `startWebViewServiceRouter` and
    // throws in dev mode on any mismatch between a command's routing and what its params document
    // — so a router that registers without throwing is one where the move commands' `webViewId`
    // first, owner-routed declarations agree with their docs.
    await expect(getCommandHandler('platform.moveWebViewToNewWindow')).resolves.toBeDefined();
  });
});

describe('the move-in-flight testing seams', () => {
  test('are reachable only through the guarded router bundle, not directly off web-view-ownership.util', async () => {
    // Production code seeds and clears the move-in-flight register only through a real move
    // (`addMoveInFlight`/`deleteMoveInFlight`, both legitimately exported there); a bare seed or a
    // whole-register clear is a testing-only shortcut, so it belongs beside `moveWebView` in the
    // bundle guarded "not for use in development" rather than sitting importable off the module that
    // owns the register.
    const webViewOwnershipUtil = await import('@main/services/web-view-ownership.util');
    expect('seedMoveInFlightForTesting' in webViewOwnershipUtil).toBe(false);
    expect('clearMovesInFlightForTesting' in webViewOwnershipUtil).toBe(false);
    expect(testingWebViewServiceRouter.seedMoveInFlightForTesting).toBeTypeOf('function');
    expect(testingWebViewServiceRouter.clearMovesInFlightForTesting).toBeTypeOf('function');
  });
});
