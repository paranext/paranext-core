import { beforeEach, describe, expect, test, vi } from 'vitest';
// `vi.mock` calls are hoisted above these imports, so the service resolves against the stubs below
import {
  findWindowIdOwningWebView,
  getAllOpenWebViewDefinitionsWithReachability,
  getOpenWebViewDefinitionsForWindow,
  setWebViewWindowCreator,
  startWebViewServiceRouter,
  testingWebViewServiceRouter,
} from '@main/services/web-view.service-router';
import {
  getRegisteredRouter,
  trackSettled,
  withoutWindowShard,
  withWindows as withWindowsServingShards,
  type ShardAnnouncementListeners,
} from '@main/services/__tests__/service-router-test.util';
import type { NetworkObjectDetails } from '@shared/models/network-object.model';
import { WEB_VIEW_SERVICE_SHARD_OBJECT_TYPE } from '@shared/models/service-shard.model';
import type { SavedWebViewDefinition } from '@shared/models/web-view.model';
import type { WebViewServiceType } from '@shared/services/web-view.service-model';
import {
  forgetWindowWithholding,
  noteWindowWithheldFromActivation,
  resetWindowActivationForTesting,
} from '@main/window-activation.util';

const mocks = vi.hoisted(() => {
  // Where the router's shard index parks its subscriptions. Plain arrays rather than the subscribe
  // mocks' recorded calls, which `vi.clearAllMocks()` wipes between tests while the index — module
  // state that subscribes once at load — keeps listening.
  const shardAnnouncementListeners: ShardAnnouncementListeners = { create: [], dispose: [] };
  return {
    getTargetWindowId: vi.fn(),
    // This slice names its windows with stringified counters, so a numeric comparison recovers the
    // creation-order ranking the real function reads from the tracked list. Anything else is a
    // window this double does not know, and answers `undefined` exactly as the real one does for
    // an untracked id — never `NaN`, which compares false against everything and would leave a
    // sort silently doing nothing. A vi.fn so a test can override it.
    getWindowCreationRank: vi.fn<(windowId: string) => number | undefined>((windowId: string) => {
      const rank = Number(windowId);
      return Number.isNaN(rank) ? undefined : rank;
    }),
    getReadyWindowIds: vi.fn(),
    getUnreachableWindowIds: vi.fn(),
    getAbandonedWindowIds: vi.fn(),
    isWindowReady: vi.fn(),
    wasWindowEverReady: vi.fn(),
    isWindowClosing: vi.fn(),
    isWindowAbandoned: vi.fn<(windowId: string) => boolean>(() => false),
    isWindowTracked: vi.fn<(windowId: string) => boolean>(() => true),
    getFocusedWindowId: vi.fn(),
    isApplicationFocused: vi.fn(),
    focusWindow: vi.fn(),
    networkObjectGet: vi.fn(),
    networkObjectSet: vi.fn(),
    loggerWarn: vi.fn(),
    loggerDebug: vi.fn(),
    registerRequestHandler: vi.fn(),
    settingsGet: vi.fn(),
    clearWindowPendingContent: vi.fn(),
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

/** Wire windows whose WebView service shards are the given objects */
function withWindows(
  shardsByWindowId: Record<string, unknown>,
  options?: {
    startingWindowIds?: string[];
    unreachableWindowIds?: string[];
    abandonedWindowIds?: string[];
  },
) {
  withWindowsServingShards(mocks, WEB_VIEW_SERVICE_SHARD_OBJECT_TYPE, shardsByWindowId, options);
}

vi.mock('@main/services/window-state.service', () => ({
  getTargetWindowId: mocks.getTargetWindowId,
  getReadyWindowIds: mocks.getReadyWindowIds,
  getUnreachableWindowIds: mocks.getUnreachableWindowIds,
  getAbandonedWindowIds: mocks.getAbandonedWindowIds,
  isWindowReady: mocks.isWindowReady,
  wasWindowEverReady: mocks.wasWindowEverReady,
  isWindowClosing: mocks.isWindowClosing,
  isWindowAbandoned: mocks.isWindowAbandoned,
  isWindowTracked: mocks.isWindowTracked,
  getFocusedWindowId: mocks.getFocusedWindowId,
  isApplicationFocused: mocks.isApplicationFocused,
  focusWindow: mocks.focusWindow,
  getWindowCreationRank: mocks.getWindowCreationRank,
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
vi.mock('@shared/services/logger.service', () => ({
  logger: { info: vi.fn(), warn: mocks.loggerWarn, debug: mocks.loggerDebug, error: vi.fn() },
}));
vi.mock('@shared/services/settings.service', () => ({
  settingsService: { get: mocks.settingsGet },
}));
vi.mock('@main/services/window-layout-persistence.service', () => ({
  clearWindowPendingContent: mocks.clearWindowPendingContent,
}));

const { createFreshWindow } = testingWebViewServiceRouter;

/** Capture the router object registered under the generic name */
async function getRouter() {
  return getRegisteredRouter<WebViewServiceType>(mocks.networkObjectSet, startWebViewServiceRouter);
}

/**
 * A per-window WebView service shard whose web views are the given ids, or full definitions for
 * tests that need more than an id — a type search reads `webViewType` off of what
 * `getAllOpenWebViewDefinitions` returns.
 *
 * @param openWebViews Web views this window has open
 * @param otherDockIds Ids this window's dock holds that are not web views — tab groups, and tabs of
 *   other kinds. A dock holds its web view tabs too, so those need not be repeated here.
 */
function windowShard(
  openWebViews: (string | SavedWebViewDefinition)[],
  otherDockIds: string[] = [],
) {
  const definitions = openWebViews.map((entry) =>
    typeof entry === 'string' ? { id: entry } : entry,
  );
  return {
    getOpenWebViewDefinition: vi.fn(async (id: string) =>
      definitions.find((definition) => definition.id === id),
    ),
    getAllOpenWebViewDefinitions: vi.fn(async () => definitions),
    dockContainsTab: vi.fn(
      async (tabOrTabGroupId: string) =>
        definitions.some((definition) => definition.id === tabOrTabGroupId) ||
        otherDockIds.includes(tabOrTabGroupId),
    ),
    // Typed the way the real method is — it answers with nothing when the open did not happen
    openWebView: vi.fn<() => Promise<string | undefined>>(async () => 'opened'),
    reloadWebView: vi.fn(async () => 'reloaded'),
    closeWebView: vi.fn(async () => true),
    openSettingsTab: vi.fn(async () => undefined),
    // A window with nothing docked in it since its last emptiness report, which is what a window
    // created to receive routed content is until the content arrives
    hasContentArrivedSinceEmptyReport: vi.fn(async () => false),
  };
}

/** A per-window shard whose web views carry the given projects, keyed by web view id */
function windowShardWithProjects(projectIdsByWebViewId: Record<string, string | undefined>) {
  return {
    ...windowShard(Object.keys(projectIdsByWebViewId)),
    getOpenWebViewDefinition: vi.fn(async (id: string) =>
      id in projectIdsByWebViewId ? { id, projectId: projectIdsByWebViewId[id] } : undefined,
    ),
  };
}

/** A per-window shard extended with the content-zoom methods the zoom commands forward to */
function windowShardWithContentZoom(openWebViews: string[] = []) {
  return {
    ...windowShard(openWebViews),
    adjustContentZoom: vi.fn(async () => undefined),
    resetContentZoom: vi.fn(async () => undefined),
  };
}

/** Registrations the router made, keyed by the generic request type it claimed */
function registrations() {
  return new Map<string, { handler: Function; docs: unknown }>(
    mocks.registerRequestHandler.mock.calls.map(([requestType, handler, docs]) => [
      requestType,
      { handler, docs },
    ]),
  );
}

/** Start the router and hand back the settings command handler for the given name */
async function getCommandHandler(commandName: string) {
  mocks.networkObjectSet.mockResolvedValue(undefined);
  mocks.registerRequestHandler.mockResolvedValue(vi.fn());
  await startWebViewServiceRouter();
  const registration = registrations().get(`command:${commandName}`);
  if (!registration) throw new Error(`${commandName} was not registered`);
  return registration.handler;
}

describe('web view service router', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Which windows were created without activation, and whose focus has already been handed
    // back, is process state, not a mock — nothing else clears it between tests.
    resetWindowActivationForTesting();
    mocks.getTargetWindowId.mockReturnValue('1');
    mocks.getReadyWindowIds.mockReturnValue([]);
    mocks.getUnreachableWindowIds.mockReturnValue([]);
    mocks.getAbandonedWindowIds.mockReturnValue([]);
    mocks.isWindowReady.mockReturnValue(true);
    mocks.wasWindowEverReady.mockReturnValue(true);
    mocks.isWindowClosing.mockReturnValue(false);
    mocks.isWindowAbandoned.mockReturnValue(false);
    mocks.isWindowTracked.mockReturnValue(true);
    mocks.getFocusedWindowId.mockReturnValue('1');
    mocks.isApplicationFocused.mockReturnValue(true);
    mocks.settingsGet.mockResolvedValue('power');
  });

  describe('finding a window`s shard', () => {
    test('asks the shard by the id its window announced, not by a name built from the window id', async () => {
      // The router never spells a window-scoped name: it resolves whatever id the shard announced
      // itself under, which is why the ids the shards register here look nothing like the generic
      // service name plus a window id
      withWindows({ 1: windowShard(['a']) });
      const router = await getRouter();

      await router.getAllOpenWebViewDefinitions();

      expect(mocks.networkObjectGet).toHaveBeenCalledWith('shard-of-window-1');
    });

    test('routes to a window that registered its shard after the router started', async () => {
      // Routers start before any window exists, so every window they ever route to is one that
      // announced itself later
      withWindows({ 1: windowShard(['a']) });
      const router = await getRouter();
      expect((await router.getAllOpenWebViewDefinitions()).map(({ id }) => id)).toEqual(['a']);

      withWindows({ 1: windowShard(['a']), 2: windowShard(['b']) });

      expect((await router.getAllOpenWebViewDefinitions()).map(({ id }) => id).sort()).toEqual([
        'a',
        'b',
      ]);
    });

    test('stops asking a window once its shard has announced that it is gone', async () => {
      // A window's shard dies with the window, and the disposal announcement is the only thing that
      // says so. Asking it anyway routes a call into a window that is no longer there.
      const closing = windowShard(['owned-view']);
      withWindows({ 1: windowShard([]), 2: closing });
      const router = await getRouter();

      withoutWindowShard(mocks, '2');

      // Still a ready window as far as window state is concerned, so it counts as one that could
      // not be asked rather than one that answered that it does not own the web view
      await expect(router.reloadWebView('someType', 'owned-view')).rejects.toThrow('unreachable');
      expect(closing.getOpenWebViewDefinition).not.toHaveBeenCalled();
    });
  });

  test('gathers open web views from every window, not just the focused one', async () => {
    withWindows({ 1: windowShard(['a']), 2: windowShard(['b', 'c']) });
    const router = await getRouter();

    const all = await router.getAllOpenWebViewDefinitions();

    expect(all.map((definition) => definition.id).sort()).toEqual(['a', 'b', 'c']);
  });

  test('does not ask a window that stopped serving requests, but says it could not', async () => {
    // Asking a window whose renderer is gone stalls the whole fan-out for the network service's
    // registration retry to learn nothing. Not asking it is not the same as it answering "nothing
    // open": it was serving a moment ago and may have had editors with unsaved work in it.
    const serving = windowShard(['a']);
    const crashed = windowShard([]);
    withWindows({ 1: serving, 2: crashed }, { unreachableWindowIds: ['2'] });

    const { definitions, unreachableWindowIds } =
      await getAllOpenWebViewDefinitionsWithReachability();

    expect(crashed.getAllOpenWebViewDefinitions).not.toHaveBeenCalled();
    expect(definitions.map((definition) => definition.id)).toEqual(['a']);
    expect(unreachableWindowIds).toEqual(['2']);
  });

  test('does not report a window whose renderer has not registered anything as unreachable', async () => {
    // A window that has never been ready has never had a web view in it, so an empty answer for it
    // is the truth rather than a gap. Reporting it would make the whole read fail for the seconds
    // every new window takes to start.
    const serving = windowShard(['a']);
    const starting = windowShard([]);
    withWindows({ 1: serving, 2: starting }, { startingWindowIds: ['2'] });

    const { definitions, unreachableWindowIds } =
      await getAllOpenWebViewDefinitionsWithReachability();

    expect(starting.getAllOpenWebViewDefinitions).not.toHaveBeenCalled();
    expect(definitions.map((definition) => definition.id)).toEqual(['a']);
    expect(unreachableWindowIds).toEqual([]);
  });

  test('reports a window nothing will ever run in again apart from one that could still answer', async () => {
    // Two different facts for two different callers. Losing a window that is coming back means the
    // answer is not safe to act on at all; losing one that is not coming back means the answer is
    // the whole of what there is to know, with a gap in it that will never be filled. Merging them
    // into one list forces every caller to treat the second as the first — which for a given-up
    // window means refusing to answer for the rest of the session.
    const serving = windowShard(['a']);
    const crashed = windowShard([]);
    const givenUpOn = windowShard([]);
    withWindows(
      { 1: serving, 2: crashed, 3: givenUpOn },
      { unreachableWindowIds: ['2'], abandonedWindowIds: ['3'] },
    );

    const { definitions, unreachableWindowIds, abandonedWindowIds } =
      await getAllOpenWebViewDefinitionsWithReachability();

    expect(givenUpOn.getAllOpenWebViewDefinitions).not.toHaveBeenCalled();
    expect(definitions.map((definition) => definition.id)).toEqual(['a']);
    expect(unreachableWindowIds).toEqual(['2']);
    expect(abandonedWindowIds).toEqual(['3']);
  });

  test('still answers the merged read while a window nothing will run in again is tracked', async () => {
    // The refusal below is for a window whose tabs are coming back. A given-up window's are not, so
    // the same refusal would never lift — every "is this tab already open?" and every project read
    // in the app would throw until the user quit.
    withWindows({ 1: windowShard(['a']), 3: windowShard([]) }, { abandonedWindowIds: ['3'] });
    const router = await getRouter();

    expect((await router.getAllOpenWebViewDefinitions()).map(({ id }) => id)).toEqual(['a']);
  });

  test('refuses to answer with a list that leaves out a window that stopped serving requests', async () => {
    // The merged read is treated as the whole picture, and a window that could not be asked is
    // indistinguishable in it from a window with nothing open
    withWindows({ 1: windowShard(['a']), 2: windowShard([]) }, { unreachableWindowIds: ['2'] });
    const router = await getRouter();

    await expect(router.getAllOpenWebViewDefinitions()).rejects.toThrow('unreachable');
  });

  test('answers with the whole picture while another window is still starting', async () => {
    withWindows({ 1: windowShard(['a']), 2: windowShard([]) }, { startingWindowIds: ['2'] });
    const router = await getRouter();

    expect((await router.getAllOpenWebViewDefinitions()).map(({ id }) => id)).toEqual(['a']);
  });

  test('refuses to answer with a partial list when a ready window could not be asked', async () => {
    // Callers treat this as the whole picture. A window that failed to answer is indistinguishable
    // from one with nothing open, so quietly dropping it makes them act on tabs that do exist.
    const healthy = windowShard(['a']);
    const broken = windowShard([]);
    broken.getAllOpenWebViewDefinitions.mockRejectedValue(new Error('window went away'));
    withWindows({ 1: healthy, 2: broken });
    const router = await getRouter();

    await expect(router.getAllOpenWebViewDefinitions()).rejects.toThrow('unreachable');
  });

  test('reports which windows did not answer to callers that can act on a partial list', async () => {
    // Shutdown has one shot at this and no event stream to correct it later, so it takes what it
    // can get — but it has to know the answer is incomplete rather than reading it as "nothing open"
    const healthy = windowShard(['a']);
    const broken = windowShard([]);
    broken.getAllOpenWebViewDefinitions.mockRejectedValue(new Error('window went away'));
    withWindows({ 1: healthy, 2: broken });

    const { definitions, unreachableWindowIds } =
      await getAllOpenWebViewDefinitionsWithReachability();

    expect(definitions.map((definition) => definition.id)).toEqual(['a']);
    expect(unreachableWindowIds).toEqual(['2']);
  });

  test('reloads a web view in the window that actually owns it, not the focused one', async () => {
    const focused = windowShard([]);
    const owner = windowShard(['owned-view']);
    withWindows({ 1: focused, 2: owner });
    const router = await getRouter();

    await router.reloadWebView('someType', 'owned-view');

    expect(owner.reloadWebView).toHaveBeenCalled();
    expect(focused.reloadWebView).not.toHaveBeenCalled();
  });

  test('falls back to the focused window when no window owns the web view', async () => {
    const focused = windowShard([]);
    withWindows({ 1: focused, 2: windowShard([]) });
    const router = await getRouter();

    await router.reloadWebView('someType', 'unknown-view');

    expect(focused.reloadWebView).toHaveBeenCalled();
  });

  describe('closeWebView', () => {
    test('closes the web view in the window that owns it, not the focused one', async () => {
      const focused = windowShard([]);
      const owner = windowShard(['owned-view']);
      withWindows({ 1: focused, 2: owner });
      const router = await getRouter();

      await expect(router.closeWebView('owned-view')).resolves.toBe(true);

      expect(owner.closeWebView).toHaveBeenCalledWith('owned-view');
      expect(focused.closeWebView).not.toHaveBeenCalled();
    });

    test('answers false, and closes nothing, when every window answered and none has it', async () => {
      // No fallback to the focused window, as a reload has: closing there would close a web view
      // the caller never named
      const focused = windowShard(['other-view']);
      withWindows({ 1: focused, 2: windowShard([]) });
      const router = await getRouter();

      await expect(router.closeWebView('missing-view')).resolves.toBe(false);

      expect(focused.closeWebView).not.toHaveBeenCalled();
    });

    test('refuses rather than answering false while a window that may hold it could not be asked', async () => {
      const crashed = windowShard(['owned-view']);
      withWindows({ 1: windowShard([]), 2: crashed }, { unreachableWindowIds: ['2'] });
      const router = await getRouter();

      await expect(router.closeWebView('owned-view')).rejects.toThrow('unreachable');
      expect(crashed.closeWebView).not.toHaveBeenCalled();
    });

    test('closes it when one window claims it, even though another could not be asked', async () => {
      const owner = windowShard(['owned-view']);
      withWindows({ 1: owner, 2: windowShard([]) }, { unreachableWindowIds: ['2'] });
      const router = await getRouter();

      await expect(router.closeWebView('owned-view')).resolves.toBe(true);
      expect(owner.closeWebView).toHaveBeenCalledWith('owned-view');
    });
  });

  test('opens an existing web view in its owning window when given an existingId', async () => {
    const focused = windowShard([]);
    const owner = windowShard(['existing-view']);
    withWindows({ 1: focused, 2: owner });
    const router = await getRouter();

    await router.openWebView('someType', undefined, { existingId: 'existing-view' });

    expect(owner.openWebView).toHaveBeenCalled();
    expect(focused.openWebView).not.toHaveBeenCalled();
  });

  test('existingId "?" finds a matching web view in a window other than the routing target', async () => {
    const targetWindow = windowShard([]);
    const owner = windowShard([{ id: 'wv-2', webViewType: 'comments' }]);
    owner.openWebView.mockResolvedValue('wv-2');
    withWindows({ 1: targetWindow, 2: owner });
    const router = await getRouter();

    const result = await router.openWebView('comments', undefined, { existingId: '?' });

    expect(result).toBe('wv-2');
    expect(owner.openWebView).toHaveBeenCalled();
    expect(targetWindow.openWebView).not.toHaveBeenCalled();
  });

  test('two matching web views resolve to the routing target rather than the older window', async () => {
    // Two windows each having one open web view of a type is the ordinary simple-mode state, not a
    // violated invariant, but the router still has to pick the same one every time rather than
    // whichever window answered first
    const older = windowShard([{ id: 'wv-old', webViewType: 'comments' }]);
    const target = windowShard([{ id: 'wv-here', webViewType: 'comments' }]);
    older.openWebView.mockResolvedValue('wv-old');
    target.openWebView.mockResolvedValue('wv-here');
    withWindows({ 1: older, 2: target });
    mocks.getTargetWindowId.mockReturnValue('2');
    const router = await getRouter();

    const result = await router.openWebView('comments', undefined, { existingId: '?' });

    expect(result).toBe('wv-here');
    expect(mocks.loggerDebug).toHaveBeenCalledWith(expect.stringContaining('comments'));
    expect(mocks.loggerWarn).not.toHaveBeenCalled();
  });

  test('two windows both answering the same id search is a warned invariant violation', async () => {
    // Unlike a type search, an id search matching in more than one window means the per-window id
    // scoping that is supposed to make ids unique app-wide was bypassed somehow
    const older = windowShard(['dup-id']);
    const target = windowShard(['dup-id']);
    withWindows({ 1: older, 2: target });
    mocks.getTargetWindowId.mockReturnValue('2');
    const router = await getRouter();

    await router.reloadWebView('someType', 'dup-id');

    expect(mocks.loggerWarn).toHaveBeenCalledWith(expect.stringContaining('dup-id'));
    expect(mocks.loggerDebug).not.toHaveBeenCalled();
  });

  test('finds a `?` match even when a window that could not be asked sorts ahead of it', async () => {
    // getReadyWindowIds() lists window 1 before window 2, so an implementation that gave up as soon
    // as it hit a window it could not ask — instead of waiting for every ready window to answer
    // before deciding — would report this as unreachable without ever reaching window 2, where the
    // match actually is
    const owner = windowShard([{ id: 'wv-2', webViewType: 'comments' }]);
    withWindows({ 1: undefined, 2: owner });
    const router = await getRouter();

    await expect(router.openWebView('comments', undefined, { existingId: '?' })).resolves.toBe(
      'opened',
    );
    expect(owner.openWebView).toHaveBeenCalled();
  });

  test('a probe returns not-found rather than throwing when a window could not be asked', async () => {
    // Nothing claimed the web view, and window 2 could not be asked at all — a probe has nothing
    // to lose by treating that as not-found rather than failing the call
    const target = windowShard([]);
    // What the real shard answers for a probe it cannot satisfy
    target.openWebView.mockResolvedValue(undefined);
    withWindows({ 1: target, 2: windowShard([]) }, { unreachableWindowIds: ['2'] });
    const router = await getRouter();

    await expect(
      router.openWebView('comments', undefined, { existingId: '?', createNewIfNotFound: false }),
    ).resolves.toBeUndefined();
    // The not-found answer has to be the routing target's own, reached by falling through to it —
    // a decline that short-circuits before asking would answer "not found" for a web view sitting
    // in the very window it never asked
    expect(target.openWebView).toHaveBeenCalled();
  });

  test('an open that names a web view refuses to guess when a window could not be asked', async () => {
    // The window that could not be asked may be the one already holding this exact web view, so
    // creating here risks minting a second copy of a view meant to be unique app-wide
    withWindows({ 1: windowShard([]), 2: windowShard([]) }, { unreachableWindowIds: ['2'] });
    const router = await getRouter();

    await expect(
      router.openWebView('comments', undefined, {
        existingId: 'named-view',
        createNewIfNotFound: true,
      }),
    ).rejects.toThrow(/unreachable/i);
  });

  test('an open that names a web view refuses to guess with createNewIfNotFound left off', async () => {
    // Creating is the default, and no production caller passes the flag at all — so the refusal has
    // to hold for an absent flag, not only for an explicit `true`
    withWindows({ 1: windowShard([]), 2: windowShard([]) }, { unreachableWindowIds: ['2'] });
    const router = await getRouter();

    await expect(
      router.openWebView('comments', undefined, { existingId: 'named-view' }),
    ).rejects.toThrow(/unreachable/i);
  });

  test('a `?` open lands in the routing target rather than failing when a window could not be asked', async () => {
    // `?` means "the one in the app", and every caller of it is an entry point the user just
    // clicked. Refusing would make Open Comments, Get Resources and Find do nothing at all for as
    // long as one window is unreachable — for a crashed renderer, the rest of the session. A second
    // copy opening where the user is looking is the cheaper way to be wrong.
    const target = windowShard([]);
    withWindows({ 1: target, 2: windowShard([]) }, { unreachableWindowIds: ['2'] });
    const router = await getRouter();

    await expect(router.openWebView('comments', undefined, { existingId: '?' })).resolves.toBe(
      'opened',
    );
    expect(target.openWebView).toHaveBeenCalled();
  });

  test('an open that names a web view goes ahead when a window has been given up on', async () => {
    // The refusal above is worth its cost because the window it protects is coming back with the
    // web view still in it. Nothing is coming back from a window the reload path gave up on, so
    // holding the refusal there would make opening a named web view — the Scripture editor, Open
    // Comments — throw for the rest of the session over a window that will never hold one again.
    const target = windowShard([]);
    withWindows({ 1: target, 3: windowShard([]) }, { abandonedWindowIds: ['3'] });
    const router = await getRouter();

    await expect(
      router.openWebView('comments', undefined, { existingId: 'named-view' }),
    ).resolves.toBe('opened');
    expect(target.openWebView).toHaveBeenCalled();
  });

  test('an open that names a web view goes ahead while another window is still starting', async () => {
    // The whole of a window's startup used to fail every one of these: opening a project in the
    // Scripture editor, Open Comments, Get Resources. A window that has never registered anything
    // has never held a web view, so it cannot be the one already showing this id.
    const target = windowShard([]);
    withWindows({ 1: target, 2: windowShard([]) }, { startingWindowIds: ['2'] });
    const router = await getRouter();

    await expect(
      router.openWebView('comments', undefined, { existingId: 'named-view' }),
    ).resolves.toBe('opened');
    expect(target.openWebView).toHaveBeenCalled();
  });

  test('a `?` search ignores an open web view of a different type in another window', async () => {
    // A type search matches on `webViewType`, and the other window's only web view is not one.
    // Treating whatever it has open as the match would raise that window and hand the caller back
    // an unrelated tab.
    const target = windowShard([]);
    const other = windowShard([{ id: 'wv-notes', webViewType: 'notes' }]);
    withWindows({ 1: target, 2: other });
    const router = await getRouter();

    await router.openWebView('comments', undefined, { existingId: '?' });

    expect(other.openWebView).not.toHaveBeenCalled();
    expect(target.openWebView).toHaveBeenCalled();
  });

  test('picks the lowest window id when the routing target owns no match', async () => {
    // Two windows hold a web view of this type and the call is headed for neither, so the answer
    // has to be the same one every time rather than whichever window replied first — hence window
    // id order, not answer order.
    const lower = windowShard([{ id: 'wv-lower', webViewType: 'comments' }]);
    const higher = windowShard([{ id: 'wv-higher', webViewType: 'comments' }]);
    lower.openWebView.mockResolvedValue('wv-lower');
    higher.openWebView.mockResolvedValue('wv-higher');
    withWindows({ 1: lower, 2: higher });
    // The order windows are asked in is not window id order here, and must not decide the answer
    mocks.getReadyWindowIds.mockReturnValue(['2', '1']);
    mocks.getTargetWindowId.mockReturnValue('99');
    const router = await getRouter();

    const result = await router.openWebView('comments', undefined, { existingId: '?' });

    expect(result).toBe('wv-lower');
    expect(higher.openWebView).not.toHaveBeenCalled();
  });

  test('refuses to reuse a web view in a window whose close was decided while it was being found', async () => {
    // The search asks every window, which takes as long as the slowest of them — long enough for
    // the window that answered to be told it is closing in the meantime. Opening into it anyway
    // reports success and then loses the tab when the close lands.
    const focused = windowShard([]);
    const owner = windowShard(['named-view']);
    owner.getOpenWebViewDefinition.mockImplementation(async (id: string) => {
      mocks.isWindowClosing.mockImplementation((windowId: string) => windowId === '2');
      return id === 'named-view' ? { id } : undefined;
    });
    withWindows({ 1: focused, 2: owner });
    const router = await getRouter();

    await expect(
      router.openWebView('comments', undefined, { existingId: 'named-view' }),
    ).rejects.toThrow(/that window is closing/);

    expect(owner.openWebView).not.toHaveBeenCalled();
    expect(focused.openWebView).not.toHaveBeenCalled();
  });

  describe('a window layout opens into a new window', () => {
    test('creates a window and opens the web view in it', async () => {
      const focused = windowShard([]);
      const created = windowShard([]);
      withWindows({ 1: focused, 7: created });
      setWebViewWindowCreator({
        createPendingContentWindow: vi.fn(async () => '7'),
        closeWindow: vi.fn(),
      });
      const router = await getRouter();

      const openedId = await router.openWebView('someType', { type: 'window' });

      expect(created.openWebView).toHaveBeenCalledWith(
        'someType',
        { type: 'tab' },
        undefined,
        false,
      );
      expect(focused.openWebView).not.toHaveBeenCalled();
      expect(openedId).toBe('opened');
    });

    test('a window created without activation opens the view without taking document focus', async () => {
      const focused = windowShard([]);
      const created = windowShard([]);
      withWindows({ 1: focused, 7: created });
      setWebViewWindowCreator({
        createPendingContentWindow: vi.fn(async () => '7'),
        closeWindow: vi.fn(),
      });
      const router = await getRouter();
      // What the window creator does for a web view's own window: brings it into being without
      // activating it, so the content that lands must not activate it either
      noteWindowWithheldFromActivation('7');

      await router.openWebView('someType', { type: 'window' });

      expect(created.openWebView).toHaveBeenCalledWith(
        'someType',
        { type: 'tab' },
        undefined,
        true,
      );
    });

    test('a window the user has activated opens the view normally', async () => {
      const focused = windowShard([]);
      const created = windowShard([]);
      withWindows({ 1: focused, 7: created });
      setWebViewWindowCreator({
        createPendingContentWindow: vi.fn(async () => '7'),
        closeWindow: vi.fn(),
      });
      const router = await getRouter();
      noteWindowWithheldFromActivation('7');
      // The user clicked into it before the content arrived, so it is an ordinary window now
      forgetWindowWithholding('7');

      await router.openWebView('someType', { type: 'window' });

      expect(created.openWebView).toHaveBeenCalledWith(
        'someType',
        { type: 'tab' },
        undefined,
        false,
      );
    });

    test('degrades to a tab in the focused window in simple mode', async () => {
      mocks.settingsGet.mockResolvedValue('simple');
      const focused = windowShard([]);
      withWindows({ 1: focused });
      const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
      setWebViewWindowCreator(creator);
      const router = await getRouter();

      await router.openWebView('someType', { type: 'window' });

      expect(creator.createPendingContentWindow).not.toHaveBeenCalled();
      expect(focused.openWebView).toHaveBeenCalledWith(
        'someType',
        { type: 'tab' },
        undefined,
        false,
      );
    });

    test('degrades to a tab when the interface mode cannot be read', async () => {
      mocks.settingsGet.mockRejectedValue(new Error('settings unavailable'));
      const focused = windowShard([]);
      withWindows({ 1: focused });
      const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
      setWebViewWindowCreator(creator);
      const router = await getRouter();

      await router.openWebView('someType', { type: 'window' });

      expect(creator.createPendingContentWindow).not.toHaveBeenCalled();
      expect(focused.openWebView).toHaveBeenCalled();
    });

    test('refuses once the bound is exceeded when power mode has no window creator wired up', async () => {
      // `windowCreator` is module-level state that outlives any one test — every other test in
      // this describe block sets it explicitly before opening — so seeing the state a router has
      // before anything ever wires a creator needs a module instance of its own, not reliance on
      // running before whichever test would otherwise set it first.
      //
      // Fake timers are installed before the fresh import: the wiring latch's own bounded wait is
      // scheduled the moment the module loads, so it has to be constructed under the fake clock for
      // `runAllTimersAsync` below to reach it rather than waiting out the real 30 seconds.
      vi.useFakeTimers();
      try {
        vi.resetModules();
        const freshRouterModule = await import('@main/services/web-view.service-router');
        const focused = windowShard([]);
        withWindows({ 1: focused });
        const router = await getRegisteredRouter<WebViewServiceType>(
          mocks.networkObjectSet,
          freshRouterModule.startWebViewServiceRouter,
        );

        const opening = router.openWebView('someType', { type: 'window' });
        // Take hold of the rejection before advancing the clock — same reasoning as
        // target-shard-resolver.util.test.ts: an unattached rejection during the timer run is
        // reported as an unhandled rejection against the whole file.
        opening.catch(() => undefined);

        await vi.runAllTimersAsync();

        await expect(opening).rejects.toThrow('window creator was never wired up');
        expect(focused.openWebView).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    test('closes the created window when its shard never appears', async () => {
      vi.useFakeTimers();
      try {
        const focused = windowShard([]);
        withWindows({ 1: focused });
        const creator = {
          createPendingContentWindow: vi.fn(async () => '99'),
          closeWindow: vi.fn(),
        };
        setWebViewWindowCreator(creator);
        const router = await getRouter();

        const opening = router.openWebView('someType', { type: 'window' });
        // Take hold of the rejection before advancing the clock — same reasoning as
        // target-shard-resolver.util.test.ts: an unattached rejection during the timer run is
        // reported as an unhandled rejection against the whole file.
        opening.catch(() => undefined);

        await vi.runAllTimersAsync();

        await expect(opening).rejects.toThrow();
        expect(creator.closeWindow).toHaveBeenCalledWith('99');
        expect(focused.openWebView).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    test('surfaces the original failure rather than a failed cleanup close, closing only once', async () => {
      // The shard-never-appears failure is the one the caller needs to see; a close that also
      // fails on the way out must not steal that error out from under it.
      vi.useFakeTimers();
      try {
        const focused = windowShard([]);
        withWindows({ 1: focused });
        const creator = {
          createPendingContentWindow: vi.fn(async () => '99'),
          closeWindow: vi.fn(() => {
            throw new Error('window already gone');
          }),
        };
        setWebViewWindowCreator(creator);
        const router = await getRouter();

        const opening = router.openWebView('someType', { type: 'window' });
        opening.catch(() => undefined);

        await vi.runAllTimersAsync();

        await expect(opening).rejects.toThrow('is not available');
        expect(creator.closeWindow).toHaveBeenCalledTimes(1);
        expect(creator.closeWindow).toHaveBeenCalledWith('99');
      } finally {
        vi.useRealTimers();
      }
    });

    test('closes the created window and answers nothing when the provider declines', async () => {
      const focused = windowShard([]);
      const created = windowShard([]);
      created.openWebView.mockResolvedValue(undefined);
      withWindows({ 1: focused, 7: created });
      const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
      setWebViewWindowCreator(creator);
      const router = await getRouter();

      const openedId = await router.openWebView('someType', { type: 'window' });

      expect(openedId).toBeUndefined();
      expect(creator.closeWindow).toHaveBeenCalledWith('7');
    });

    test('still answers nothing for a decline even when the cleanup close itself fails, closing only once', async () => {
      const focused = windowShard([]);
      const created = windowShard([]);
      created.openWebView.mockResolvedValue(undefined);
      withWindows({ 1: focused, 7: created });
      const creator = {
        createPendingContentWindow: vi.fn(async () => '7'),
        closeWindow: vi.fn(() => {
          throw new Error('window already gone');
        }),
      };
      setWebViewWindowCreator(creator);
      const router = await getRouter();

      const openedId = await router.openWebView('someType', { type: 'window' });

      expect(openedId).toBeUndefined();
      expect(creator.closeWindow).toHaveBeenCalledTimes(1);
      expect(creator.closeWindow).toHaveBeenCalledWith('7');
    });

    test('degrades to a tab when a `?` search could not be answered', async () => {
      // The search fell through without an answer, so this open may well be about to mint a second
      // copy of a web view the app means to have one of. A tab in the window the user is looking at
      // is a duplicate they can see and close; a whole window popping up on top of everything is
      // not, and the window it duplicates may be sitting behind it on another monitor.
      const target = windowShard([]);
      withWindows({ 1: target, 2: windowShard([]) }, { unreachableWindowIds: ['2'] });
      const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
      setWebViewWindowCreator(creator);
      const router = await getRouter();

      await router.openWebView('comments', { type: 'window' }, { existingId: '?' });

      expect(creator.createPendingContentWindow).not.toHaveBeenCalled();
      // Substituted, not skipped: the window that ends up serving this must be handed a layout it
      // can act on, and rc-dock acts on `window` by popping the tab out on its own
      expect(target.openWebView).toHaveBeenCalledWith(
        'comments',
        { type: 'tab' },
        { existingId: '?' },
        false,
      );
    });

    test('still opens a window when the `?` search came back clean', async () => {
      // Every window answered and none had one: the caller asked for a window and gets a window
      const focused = windowShard([]);
      const created = windowShard([]);
      withWindows({ 1: focused, 7: created });
      const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
      setWebViewWindowCreator(creator);
      const router = await getRouter();

      await router.openWebView('comments', { type: 'window' }, { existingId: '?' });

      expect(creator.createPendingContentWindow).toHaveBeenCalled();
      expect(created.openWebView).toHaveBeenCalledWith(
        'comments',
        { type: 'tab' },
        { existingId: '?' },
        false,
      );
    });

    test('a probe that declined creation resolves not-found without a window ever appearing', async () => {
      // A passive reuse probe can carry a window layout: the layout only says where a CREATED web
      // view would go, and this caller declined creation. The reuse search found nothing, so the
      // answer is "not found" — reaching the window creator first would pop up (and focus) a real
      // window just for its shard to decline and the scaffold to close it again.
      const focused = windowShard([]);
      withWindows({ 1: focused, 2: windowShard([]) });
      const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
      setWebViewWindowCreator(creator);
      const router = await getRouter();

      await expect(
        router.openWebView(
          'comments',
          { type: 'window' },
          { existingId: '?', createNewIfNotFound: false },
        ),
      ).resolves.toBeUndefined();

      expect(creator.createPendingContentWindow).not.toHaveBeenCalled();
      expect(focused.openWebView).not.toHaveBeenCalled();
    });

    test('refuses a window layout combined with a target window id', async () => {
      const focused = windowShard([]);
      withWindows({ 1: focused });
      const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
      setWebViewWindowCreator(creator);
      const router = await getRouter();

      await expect(
        router.openWebView('someType', { type: 'window' }, { targetWindowId: '1' }),
      ).rejects.toThrow('one or the other');

      expect(creator.createPendingContentWindow).not.toHaveBeenCalled();
      expect(focused.openWebView).not.toHaveBeenCalled();
    });

    test('refuses a window layout combined with a target window id before any search runs', async () => {
      // The contradiction is in the arguments alone, so what it is refused for cannot depend on
      // whether a reuse search happened to find a match — and a call that cannot be honored must
      // not fan a search out to every window on its way to being refused
      const owner = windowShard(['existing-view']);
      withWindows({ 1: windowShard([]), 2: owner });
      const router = await getRouter();

      await expect(
        router.openWebView(
          'someType',
          { type: 'window' },
          { targetWindowId: '1', existingId: 'existing-view' },
        ),
      ).rejects.toThrow('one or the other');

      expect(owner.getOpenWebViewDefinition).not.toHaveBeenCalled();
      expect(owner.openWebView).not.toHaveBeenCalled();
    });

    test('clears the pending-content mark when the routed open succeeds', async () => {
      const focused = windowShard([]);
      const created = windowShard([]);
      withWindows({ 1: focused, 7: created });
      setWebViewWindowCreator({
        createPendingContentWindow: vi.fn(async () => '7'),
        closeWindow: vi.fn(),
      });
      const router = await getRouter();

      await router.openWebView('someType', { type: 'window' });

      // The routed content landed, so the window's pending-content mark comes off — a reload
      // before its first layout push must not leave it waiting forever.
      expect(mocks.clearWindowPendingContent).toHaveBeenCalledWith('7');
    });

    test('does not clear the pending-content mark when the provider declines', async () => {
      const focused = windowShard([]);
      const created = windowShard([]);
      created.openWebView.mockResolvedValue(undefined);
      withWindows({ 1: focused, 7: created });
      const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
      setWebViewWindowCreator(creator);
      const router = await getRouter();

      await router.openWebView('someType', { type: 'window' });

      // The window closes instead, which clears the pending-content mark via removal — clearing
      // it here too would be redundant and, worse, would race a removal that has not happened yet.
      expect(mocks.clearWindowPendingContent).not.toHaveBeenCalled();
    });

    test('keeps a created window that gained content while its open was failing', async () => {
      // An open whose request timed out can still have landed in the window afterwards. Closing on
      // the timeout would destroy a web view that is open in front of the user, and this is the
      // only window that knows.
      const focused = windowShard([]);
      const created = windowShard([]);
      created.openWebView.mockRejectedValue(new Error('the request timed out'));
      created.hasContentArrivedSinceEmptyReport.mockResolvedValue(true);
      withWindows({ 1: focused, 7: created });
      const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
      setWebViewWindowCreator(creator);
      const router = await getRouter();

      await expect(router.openWebView('someType', { type: 'window' })).rejects.toThrow(
        'the request timed out',
      );

      expect(creator.closeWindow).not.toHaveBeenCalled();
      // Without this the window would stay unroutable and reload as pending forever, waiting for
      // content that is already in it
      expect(mocks.clearWindowPendingContent).toHaveBeenCalledWith('7');
    });

    test('closes a created window that cannot say whether content arrived', async () => {
      // The opposite failure rule to the emptiness re-check: a wrongly kept pending-content window
      // never reports born-empty and never docks Home, so it is a blank window with no way back.
      const focused = windowShard([]);
      const created = windowShard([]);
      created.openWebView.mockRejectedValue(new Error('the request timed out'));
      created.hasContentArrivedSinceEmptyReport.mockRejectedValue(new Error('unreachable'));
      withWindows({ 1: focused, 7: created });
      const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
      setWebViewWindowCreator(creator);
      const router = await getRouter();

      await expect(router.openWebView('someType', { type: 'window' })).rejects.toThrow(
        'the request timed out',
      );

      expect(creator.closeWindow).toHaveBeenCalledWith('7');
      expect(mocks.clearWindowPendingContent).not.toHaveBeenCalled();
    });

    test('a second close of a created window joins the first instead of issuing another', async () => {
      // Two closes on one window is not a louder version of one: the second lands on a window whose
      // close is already running, which trips the force-close escape hatch and abandons the first
      // close's close-time work. The scaffold is what holds that off, so the calls overlap the way
      // a caller that fires one without awaiting the one before it does — a guard read at entry and
      // set after the awaits inside lets both through.
      const focused = windowShard([]);
      const created = windowShard([]);
      withWindows({ 1: focused, 7: created });
      const creator = { createPendingContentWindow: vi.fn(async () => '7'), closeWindow: vi.fn() };
      setWebViewWindowCreator(creator);
      await getRouter();
      const freshWindow = await createFreshWindow('someType', false);

      await Promise.all([freshWindow.discard(), freshWindow.discard()]);

      expect(creator.closeWindow).toHaveBeenCalledTimes(1);
      // The whole attempt is what the second call joins, re-check included: asking a window that is
      // already going away whether content reached it is a round trip whose answer nothing acts on
      expect(created.hasContentArrivedSinceEmptyReport).toHaveBeenCalledTimes(1);
    });
  });

  describe('opens into a window the caller named with targetWindowId', () => {
    test('opens in the window the options name', async () => {
      const focused = windowShard([]);
      const named = windowShard([]);
      withWindows({ 1: focused, 2: named });
      const router = await getRouter();

      await router.openWebView('someType', { type: 'tab' }, { targetWindowId: '2' });

      expect(named.openWebView).toHaveBeenCalledWith(
        'someType',
        { type: 'tab' },
        { targetWindowId: '2' },
        false,
      );
      expect(focused.openWebView).not.toHaveBeenCalled();
    });

    test('a named window that is still in the background keeps its content from focusing it', async () => {
      // A caller can name a window created for an earlier web view, which may never have been
      // activated — the second open must not do what the first was stopped from doing.
      const focused = windowShard([]);
      const named = windowShard([]);
      withWindows({ 1: focused, 2: named });
      const router = await getRouter();
      noteWindowWithheldFromActivation('2');

      await router.openWebView('someType', { type: 'tab' }, { targetWindowId: '2' });

      expect(named.openWebView).toHaveBeenCalledWith(
        'someType',
        { type: 'tab' },
        { targetWindowId: '2' },
        true,
      );

      forgetWindowWithholding('2');
    });

    test('waits out the renderer start of a named window that has not finished starting', async () => {
      // A window can be open, and named by a caller, while its renderer is still loading; it
      // registers its services only once that is done
      vi.useFakeTimers();
      try {
        const focused = windowShard([]);
        const named = windowShard([]);
        // Window 2 is open but has announced no shard yet; it is listed once its renderer is up
        withWindows({ 1: focused });
        mocks.isWindowTracked.mockImplementation((windowId: string) =>
          ['1', '2'].includes(windowId),
        );
        mocks.isWindowReady.mockImplementation((windowId: string) => windowId !== '2');
        const router = await getRouter();

        const opening = router.openWebView('someType', { type: 'tab' }, { targetWindowId: '2' });
        const openingWatch = trackSettled(opening);

        await vi.advanceTimersByTimeAsync(12_000);
        withWindows({ 1: focused, 2: named });
        // Well short of the start-up bound: what ends the wait is the announcement, not the bound
        await vi.advanceTimersByTimeAsync(100);
        expect(openingWatch.hasSettled()).toBe(true);

        await expect(opening).resolves.toBe('opened');
        expect(named.openWebView).toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    test('does not open into a named window whose close is decided while it is still starting', async () => {
      // The wait for a window that has not finished starting is long enough for its close to be
      // decided in the meantime, and a closing window still registers before it goes
      vi.useFakeTimers();
      try {
        const focused = windowShard([]);
        const named = windowShard([]);
        withWindows({ 1: focused });
        mocks.isWindowTracked.mockImplementation((windowId: string) =>
          ['1', '2'].includes(windowId),
        );
        mocks.isWindowReady.mockImplementation((windowId: string) => windowId !== '2');
        const router = await getRouter();

        const opening = router.openWebView('someType', { type: 'tab' }, { targetWindowId: '2' });
        opening.catch(() => undefined);

        await vi.advanceTimersByTimeAsync(12_000);
        mocks.isWindowClosing.mockImplementation((windowId: string) => windowId === '2');
        await vi.advanceTimersByTimeAsync(100);
        withWindows({ 1: focused, 2: named });
        await vi.runAllTimersAsync();

        await expect(opening).rejects.toThrow(/that window is closing/);
        expect(named.openWebView).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    test('does not open into a named window that goes away while it is still starting', async () => {
      // A close that completes clears the closing mark along with the window, so the window being
      // gone has to be asked separately
      vi.useFakeTimers();
      try {
        const focused = windowShard([]);
        const named = windowShard([]);
        withWindows({ 1: focused });
        mocks.isWindowTracked.mockImplementation((windowId: string) =>
          ['1', '2'].includes(windowId),
        );
        mocks.isWindowReady.mockImplementation((windowId: string) => windowId !== '2');
        const router = await getRouter();

        const opening = router.openWebView('someType', { type: 'tab' }, { targetWindowId: '2' });
        opening.catch(() => undefined);

        await vi.advanceTimersByTimeAsync(12_000);
        withWindows({ 1: focused, 2: named });
        // The window announced its shard on its way out, and is gone by the time the open looks again
        mocks.isWindowTracked.mockImplementation((windowId: string) => windowId === '1');
        await vi.runAllTimersAsync();

        await expect(opening).rejects.toThrow(/that window has closed/);
        expect(named.openWebView).not.toHaveBeenCalled();
        expect(focused.openWebView).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    test('gives a named window that is answering only the short wait for its shard', async () => {
      // A window that was serving requests only has registration skew to wait out, so a shard that
      // has not come within that allowance is reported rather than waited on
      vi.useFakeTimers();
      try {
        const focused = windowShard([]);
        const named = windowShard([]);
        withWindows({ 1: focused });
        mocks.isWindowTracked.mockImplementation((windowId: string) =>
          ['1', '2'].includes(windowId),
        );
        const router = await getRouter();

        const opening = router.openWebView('someType', { type: 'tab' }, { targetWindowId: '2' });
        opening.catch(() => undefined);

        await vi.advanceTimersByTimeAsync(6_000);
        withWindows({ 1: focused, 2: named });
        await vi.runAllTimersAsync();

        await expect(opening).rejects.toThrow('is not available');
        expect(named.openWebView).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    });

    test('refuses a named window that was given up on without waiting for it', async () => {
      // A window whose renderer kept dying is left down for good, so nothing will ever register in
      // it. No fake timers here on purpose: needing them would mean the refusal waited first.
      const focused = windowShard([]);
      withWindows({ 1: focused });
      mocks.isWindowTracked.mockImplementation((windowId: string) => ['1', '2'].includes(windowId));
      mocks.isWindowReady.mockImplementation((windowId: string) => windowId !== '2');
      mocks.isWindowAbandoned.mockImplementation((windowId: string) => windowId === '2');
      const router = await getRouter();

      await expect(
        router.openWebView('someType', { type: 'tab' }, { targetWindowId: '2' }),
      ).rejects.toThrow(/that window stopped working/);
      expect(focused.openWebView).not.toHaveBeenCalled();
    });

    test('fails rather than guessing when the named window does not exist', async () => {
      // `options` reaches this over the network, so the id is the caller's word — fabricated, or
      // real until the window closed while the caller was deciding. Rejected on the spot rather
      // than at shard resolution, which would spend its announcement grace period on an id it has
      // never indexed and then fail as though a real window had been slow to answer. No fake
      // timers here on purpose: needing them would mean the check had moved back down the stack.
      const focused = windowShard([]);
      withWindows({ 1: focused });
      const router = await getRouter();

      await expect(
        router.openWebView('someType', { type: 'tab' }, { targetWindowId: '42' }),
      ).rejects.toThrow(/window id 42, which no open window has/);
      expect(focused.openWebView).not.toHaveBeenCalled();
    });

    test('lets an existing web view decide the window before the named target does', async () => {
      const existingOwner = windowShard(['existing-view']);
      const named = windowShard([]);
      withWindows({ 1: windowShard([]), 2: existingOwner, 3: named });
      const router = await getRouter();

      await router.openWebView(
        'someType',
        { type: 'tab' },
        { existingId: 'existing-view', targetWindowId: '3' },
      );

      expect(existingOwner.openWebView).toHaveBeenCalled();
      expect(named.openWebView).not.toHaveBeenCalled();
    });

    test('refuses a window no open window has even when a reusable web view could take the open', async () => {
      // Reuse decides which window serves the open, but it does not excuse the caller from naming
      // a window that exists: the contract is that naming one means wanting that one, so a name
      // nothing answers to is a caller error however the open would otherwise have been satisfied.
      const existingOwner = windowShard(['existing-view']);
      withWindows({ 1: windowShard([]), 2: existingOwner });
      const router = await getRouter();

      await expect(
        router.openWebView(
          'someType',
          { type: 'tab' },
          { existingId: 'existing-view', targetWindowId: '42' },
        ),
      ).rejects.toThrow(/window id 42, which no open window has/);
      expect(existingOwner.openWebView).not.toHaveBeenCalled();
    });

    test('a named window whose close is already decided fails the open before anything opens', async () => {
      // Same rule the move commands apply to their target: a window whose close has been decided
      // is a stale target the caller cannot know about — opening into it would report success and
      // then lose the web view when the close lands
      const focused = windowShard([]);
      const named = windowShard([]);
      withWindows({ 1: focused, 2: named });
      mocks.isWindowClosing.mockImplementation((windowId: string) => windowId === '2');
      const router = await getRouter();

      await expect(
        router.openWebView('someType', { type: 'tab' }, { targetWindowId: '2' }),
      ).rejects.toThrow(/that window is closing/);

      expect(named.openWebView).not.toHaveBeenCalled();
      expect(focused.openWebView).not.toHaveBeenCalled();
    });

    test('refuses a target window id combined with a replace-tab layout', async () => {
      const focused = windowShard([]);
      const named = windowShard(['target-tab']);
      withWindows({ 1: focused, 2: named });
      const router = await getRouter();

      await expect(
        router.openWebView(
          'someType',
          { type: 'replace-tab', targetTabId: 'target-tab' },
          { targetWindowId: '2' },
        ),
      ).rejects.toThrow('names its own window');

      expect(named.openWebView).not.toHaveBeenCalled();
      expect(focused.openWebView).not.toHaveBeenCalled();
    });

    test('refuses a target window id with a replace-tab layout before any search runs', async () => {
      // Same pure-argument contradiction as the window layout above: a reuse search that finds the
      // web view returns from the owner rung without ever reaching this check, so enforcement would
      // otherwise depend on what the docks happened to hold
      const owner = windowShard(['existing-view']);
      withWindows({ 1: windowShard([]), 2: owner });
      const router = await getRouter();

      await expect(
        router.openWebView(
          'someType',
          { type: 'replace-tab', targetTabId: 'target-tab' },
          { targetWindowId: '1', existingId: 'existing-view' },
        ),
      ).rejects.toThrow('names its own window');

      expect(owner.getOpenWebViewDefinition).not.toHaveBeenCalled();
      expect(owner.openWebView).not.toHaveBeenCalled();
    });
  });

  describe('a layout that names a tab to open next to', () => {
    // A layout naming a target tab names the window that tab is in just as surely as `existingId`
    // does, and the tab it names is routinely in a window other than the one the user is working in
    // — a comment panel opened beside an editor, a resource opened beside the tab it came from

    test('opens next to a panel layout`s target tab in the window that owns it', async () => {
      const focused = windowShard([]);
      const owner = windowShard(['target-tab']);
      withWindows({ 1: focused, 2: owner });
      const router = await getRouter();

      await router.openWebView('someType', { type: 'panel', targetTabId: 'target-tab' });

      expect(owner.openWebView).toHaveBeenCalled();
      expect(focused.openWebView).not.toHaveBeenCalled();
    });

    test('opens over a replace-tab layout`s target tab in the window that owns it', async () => {
      const focused = windowShard([]);
      const owner = windowShard(['target-tab']);
      withWindows({ 1: focused, 2: owner });
      const router = await getRouter();

      await router.openWebView('someType', { type: 'replace-tab', targetTabId: 'target-tab' });

      expect(owner.openWebView).toHaveBeenCalled();
      expect(focused.openWebView).not.toHaveBeenCalled();
    });

    test('opens in the window whose dock holds the tab group a tab layout names', async () => {
      // The dock's "+" button sends a command naming the tab group it was clicked in, and that
      // command comes back through the router from the extension host — by which point the window
      // it started in is no longer necessarily the one this call is headed for
      const focused = windowShard([]);
      const owner = windowShard([], ['tab-group-9']);
      withWindows({ 1: focused, 2: owner });
      const router = await getRouter();

      await router.openWebView('comments', { type: 'tab', parentTabGroupId: 'tab-group-9' });

      expect(owner.openWebView).toHaveBeenCalled();
      expect(focused.openWebView).not.toHaveBeenCalled();
    });

    test('opens in the window whose dock holds a target tab that is no web view', async () => {
      // A tab is not always a web view — settings tabs and dialogs are tabs too. Asking which
      // window has the web view with that id answers "none" for those, and the window it then falls
      // back to is the one window that is sure to reject the layout as naming a tab it does not have
      const focused = windowShard([]);
      const owner = windowShard([], ['settings-tab']);
      withWindows({ 1: focused, 2: owner });
      const router = await getRouter();

      await router.openWebView('comments', { type: 'panel', targetTabId: 'settings-tab' });

      expect(owner.openWebView).toHaveBeenCalled();
      expect(focused.openWebView).not.toHaveBeenCalled();
    });

    test('keeps a tab group id that several windows use in the window the call is headed for', async () => {
      // Tab group ids are minted per window, so two windows routinely hold the same one and the
      // window a call is already headed for is the only thing that tells them apart. Picking the
      // lowest window id instead would send every "+" click in a later window to an unrelated tab
      // group in the first one.
      const other = windowShard([], ['+1']);
      const target = windowShard([], ['+1']);
      withWindows({ 1: other, 2: target });
      mocks.getTargetWindowId.mockReturnValue('2');
      const router = await getRouter();

      await router.openWebView('comments', { type: 'tab', parentTabGroupId: '+1' });

      expect(target.openWebView).toHaveBeenCalled();
      expect(other.openWebView).not.toHaveBeenCalled();
    });

    test('fails a replace-tab open when a window that could not be asked might hold the target', async () => {
      // Unlike `panel`, replacing IS the operation: sending it to a guessed window risks a
      // throw after the provider has already run. Same reachability rule as a concrete
      // `existingId`: a window that stopped serving requests may be the one holding the target.
      const focused = windowShard([]);
      const crashed = windowShard(['target-tab']);
      withWindows({ 1: focused, 2: crashed }, { unreachableWindowIds: ['2'] });
      const router = await getRouter();

      await expect(
        router.openWebView('someType', { type: 'replace-tab', targetTabId: 'target-tab' }),
      ).rejects.toThrow('unreachable');

      expect(focused.openWebView).not.toHaveBeenCalled();
    });

    test('fails when the window holding a panel layout`s target tab is already closing', async () => {
      // Same rule a named targetWindowId gets: a window whose close has been decided is a stale
      // target the caller cannot know about, and routing content into it would report success and
      // then lose it when the close lands. The layout named the tab, not the window, so the caller
      // has even less way of knowing.
      const focused = windowShard([]);
      const closingOwner = windowShard(['target-tab']);
      withWindows({ 1: focused, 2: closingOwner });
      mocks.isWindowClosing.mockImplementation((windowId: string) => windowId === '2');
      const router = await getRouter();

      await expect(
        router.openWebView('someType', { type: 'panel', targetTabId: 'target-tab' }),
      ).rejects.toThrow(/that window is closing/);

      expect(closingOwner.openWebView).not.toHaveBeenCalled();
      expect(focused.openWebView).not.toHaveBeenCalled();
    });

    test('fails when the window holding a replace-tab target is already closing', async () => {
      const focused = windowShard([]);
      const closingOwner = windowShard(['target-tab']);
      withWindows({ 1: focused, 2: closingOwner });
      mocks.isWindowClosing.mockImplementation((windowId: string) => windowId === '2');
      const router = await getRouter();

      await expect(
        router.openWebView('someType', { type: 'replace-tab', targetTabId: 'target-tab' }),
      ).rejects.toThrow(/that window is closing/);

      expect(closingOwner.openWebView).not.toHaveBeenCalled();
      expect(focused.openWebView).not.toHaveBeenCalled();
    });

    test('opens over a replace-tab target that is no web view while another window is unreachable', async () => {
      // A replace-tab target is routinely a settings tab or a dialog, which an ownership lookup
      // cannot see by construction — so treating its "nobody" as inconclusive took every such open
      // down for as long as one window stayed unreachable, which for a crashed renderer is the rest
      // of the session. A dock that positively holds the target settles where this goes, and a
      // window that could not answer cannot make that answer wrong.
      const focused = windowShard([], ['settings-tab']);
      const crashed = windowShard([]);
      withWindows({ 1: focused, 2: crashed }, { unreachableWindowIds: ['2'] });
      const router = await getRouter();

      await router.openWebView('someType', { type: 'replace-tab', targetTabId: 'settings-tab' });

      expect(focused.openWebView).toHaveBeenCalled();
    });

    test('still falls back to the focused window when every window answers no to a replace-tab target', async () => {
      // The owner search only sees web views. A replace-tab target can be a settings tab or
      // dialog, which no window will claim — the focused window is still the right guess then.
      const focused = windowShard([]);
      withWindows({ 1: focused, 2: windowShard([]) });
      const router = await getRouter();

      await router.openWebView('someType', { type: 'replace-tab', targetTabId: 'settings-tab' });

      expect(focused.openWebView).toHaveBeenCalled();
    });

    test('lets an existing web view decide the window before the layout target does', async () => {
      // The window shard brings an existing web view to the front and returns before it ever looks
      // at the layout, so routing has to put the two in the same order the shard does
      const focused = windowShard([]);
      const existingOwner = windowShard(['existing-view']);
      const targetOwner = windowShard(['target-tab']);
      withWindows({ 1: focused, 2: existingOwner, 3: targetOwner });
      const router = await getRouter();

      await router.openWebView(
        'someType',
        { type: 'panel', targetTabId: 'target-tab' },
        { existingId: 'existing-view' },
      );

      expect(existingOwner.openWebView).toHaveBeenCalled();
      expect(targetOwner.openWebView).not.toHaveBeenCalled();
    });

    test('falls back to the focused window when no window owns the layout target', async () => {
      const focused = windowShard([]);
      withWindows({ 1: focused, 2: windowShard([]) });
      const router = await getRouter();

      await router.openWebView('someType', { type: 'panel', targetTabId: 'tab-nobody-has' });

      expect(focused.openWebView).toHaveBeenCalled();
    });

    test('still opens when a window that could not be asked might have had the target', async () => {
      // An `existingId` naming one specific web view fails the call, because guessing wrong there
      // mints a second copy of a view meant to be unique. Guessing wrong about a layout target costs
      // placement and nothing else — and a crashed window stays unaskable for the rest of the
      // session, so failing would take every tab-naming open down with it
      const focused = windowShard([]);
      const crashed = windowShard(['target-tab']);
      withWindows({ 1: focused, 2: crashed }, { unreachableWindowIds: ['2'] });
      const router = await getRouter();

      await router.openWebView('someType', { type: 'panel', targetTabId: 'target-tab' });

      expect(focused.openWebView).toHaveBeenCalled();
    });

    test('picks the lowest window id when the call is headed for neither holder', async () => {
      // Same tie-break as the `existingId` search: two windows hold the tab group, the call is
      // headed for neither, and the answer has to be the same one every time rather than whichever
      // window replied first
      const lower = windowShard([], ['+1']);
      const higher = windowShard([], ['+1']);
      withWindows({ 1: lower, 2: higher });
      // The order windows are asked in is not window id order here, and must not decide the answer
      mocks.getReadyWindowIds.mockReturnValue(['2', '1']);
      mocks.getTargetWindowId.mockReturnValue('99');
      const router = await getRouter();

      await router.openWebView('comments', { type: 'tab', parentTabGroupId: '+1' });

      expect(lower.openWebView).toHaveBeenCalled();
      expect(higher.openWebView).not.toHaveBeenCalled();
    });

    test('does not go looking for an owner when the layout names nothing', async () => {
      // A layout that names neither a tab nor a tab group means "wherever the user is", so
      // searching the windows for one would be a cross-process fan-out per open that can only ever
      // come back empty
      const focused = windowShard([]);
      const other = windowShard([]);
      withWindows({ 1: focused, 2: other });
      const router = await getRouter();

      await router.openWebView('someType', { type: 'tab' });

      expect(focused.openWebView).toHaveBeenCalled();
      expect(other.dockContainsTab).not.toHaveBeenCalled();
    });
  });

  describe('raising the window an open was routed to', () => {
    // Routing an open to another window puts the tab where it belongs, but the window it went to is
    // behind the one the user is looking at — so without raising it the whole operation is invisible

    test('raises the window that owns an existing web view', async () => {
      const owner = windowShard(['existing-view']);
      // A found-existing open resolves to the id it searched for, not a placeholder only a freshly
      // created web view would produce — pinning the raise to that returned value keeps this test
      // from passing against an implementation that raises only for a genuinely new id.
      owner.openWebView.mockResolvedValue('existing-view');
      withWindows({ 1: windowShard([]), 2: owner });
      const router = await getRouter();

      await router.openWebView('someType', undefined, { existingId: 'existing-view' });

      expect(mocks.focusWindow).toHaveBeenCalledWith('2');
    });

    test('raises the window that owns the layout`s target tab', async () => {
      withWindows({ 1: windowShard([]), 2: windowShard(['target-tab']) });
      const router = await getRouter();

      await router.openWebView('someType', { type: 'panel', targetTabId: 'target-tab' });

      expect(mocks.focusWindow).toHaveBeenCalledWith('2');
    });

    test('leaves the window the user is already working in alone', async () => {
      // Raising the window a call was already going to steals focus from whatever the user is
      // doing — a dialog they are typing in, another app — to show them a tab that is already there
      const focused = windowShard(['existing-view']);
      withWindows({ 1: focused, 2: windowShard([]) });
      const router = await getRouter();

      await router.openWebView('someType', undefined, { existingId: 'existing-view' });

      expect(focused.openWebView).toHaveBeenCalled();
      expect(mocks.focusWindow).not.toHaveBeenCalled();
    });

    test('does not raise a window for an open that did not happen', async () => {
      // Raising a window to show a tab that never appeared is worse than not raising it
      const owner = windowShard(['existing-view']);
      owner.openWebView.mockResolvedValue(undefined);
      withWindows({ 1: windowShard([]), 2: owner });
      const router = await getRouter();

      await router.openWebView('someType', undefined, { existingId: 'existing-view' });

      expect(mocks.focusWindow).not.toHaveBeenCalled();
    });

    test('does not take focus from another application', async () => {
      // An open routed here is not necessarily something the user just asked for — an extension can
      // re-open a web view by id at any moment — so with the app in the background, raising a
      // window would pull it in front of whatever the user is actually working in.
      //
      // The focused window id stays SET while the app is in the background — it answers "the window
      // the user was last working in", which is what routing falls back to — so it is the
      // application-focus answer, and only that, which says whether a raise may happen here.
      mocks.getFocusedWindowId.mockReturnValue('1');
      mocks.isApplicationFocused.mockReturnValue(false);
      withWindows({ 1: windowShard([]), 2: windowShard(['existing-view']) });
      const router = await getRouter();

      await router.openWebView('someType', undefined, { existingId: 'existing-view' });

      expect(mocks.focusWindow).not.toHaveBeenCalled();
    });

    test('does not raise anything when the open went to the focused window by fallback', async () => {
      withWindows({ 1: windowShard([]), 2: windowShard([]) });
      const router = await getRouter();

      await router.openWebView('someType');

      expect(mocks.focusWindow).not.toHaveBeenCalled();
    });

    test('does not raise the owning window for a passive probe that opted out of bringToFront', async () => {
      // A probe that already declined to be brought to the front is not something the user is
      // watching for — raising a window at it would steal focus every time it happened to run
      const owner = windowShard([{ id: 'wv-2', webViewType: 'comments' }]);
      owner.openWebView.mockResolvedValue('wv-2');
      withWindows({ 1: windowShard([]), 2: owner });
      const router = await getRouter();

      await router.openWebView('comments', undefined, {
        existingId: '?',
        createNewIfNotFound: false,
        bringToFront: false,
      });

      expect(mocks.focusWindow).not.toHaveBeenCalled();
    });

    test('does not raise the owning window when bringToFront is the only thing declined', async () => {
      // The opt-out that decides this is `bringToFront`, and nothing else: a caller that declined
      // only the raise — leaving `createNewIfNotFound` at its default — must not be raised at
      // either level. Pinning this separately from the probe above is what keeps the gate from
      // silently reading the other flag.
      const owner = windowShard([{ id: 'wv-2', webViewType: 'comments' }]);
      owner.openWebView.mockResolvedValue('wv-2');
      withWindows({ 1: windowShard([]), 2: owner });
      const router = await getRouter();

      await router.openWebView('comments', undefined, { existingId: '?', bringToFront: false });

      expect(owner.openWebView).toHaveBeenCalled();
      expect(mocks.focusWindow).not.toHaveBeenCalled();
    });

    test('raises the owning window when the caller explicitly asks to be brought to front', async () => {
      const owner = windowShard([{ id: 'wv-2', webViewType: 'comments' }]);
      owner.openWebView.mockResolvedValue('wv-2');
      withWindows({ 1: windowShard([]), 2: owner });
      const router = await getRouter();

      await router.openWebView('comments', undefined, { existingId: '?', bringToFront: true });

      expect(mocks.focusWindow).toHaveBeenCalledWith('2');
    });

    test('withholds document focus from the shard when about to raise across windows, so the raise below has a tab left waiting to catch up on', async () => {
      // `focusWindow` below runs an OS-level raise of a window that is, at the moment the shard's
      // own `openWebView` call runs above it, still backgrounded. A `focus()` call made then would
      // set that document's active element without raising the window — latently, not lost — and
      // stay open to being overwritten by whatever else in that window calls `focus()` before the
      // raise actually happens. Withholding here leaves that decision to the shard's own catch-up at
      // raise time, so this open is the one that ends up owning the caret.
      const owner = windowShard(['existing-view']);
      owner.openWebView.mockResolvedValue('existing-view');
      withWindows({ 1: windowShard([]), 2: owner });
      const router = await getRouter();

      await router.openWebView('someType', undefined, { existingId: 'existing-view' });

      expect(owner.openWebView).toHaveBeenCalledWith(
        'someType',
        undefined,
        { existingId: 'existing-view' },
        true,
      );
    });

    test('does not withhold document focus when the routed window is already the one the user is in (no raise happening)', async () => {
      const focused = windowShard(['existing-view']);
      withWindows({ 1: focused, 2: windowShard([]) });
      const router = await getRouter();

      await router.openWebView('someType', undefined, { existingId: 'existing-view' });

      expect(focused.openWebView).toHaveBeenCalledWith(
        'someType',
        undefined,
        { existingId: 'existing-view' },
        false,
      );
    });

    test('does not withhold document focus for a passive probe that opted out of bringToFront', async () => {
      // The pre-open snapshot mirrors the same `bringToFront` opt-out the post-open raise already
      // respects — a probe that declined the raise must not have its content withheld either.
      const owner = windowShard([{ id: 'wv-2', webViewType: 'comments' }]);
      owner.openWebView.mockResolvedValue('wv-2');
      withWindows({ 1: windowShard([]), 2: owner });
      const router = await getRouter();

      await router.openWebView('comments', undefined, {
        existingId: '?',
        createNewIfNotFound: false,
        bringToFront: false,
      });

      expect(owner.openWebView).toHaveBeenCalledWith(
        'comments',
        undefined,
        { existingId: '?', createNewIfNotFound: false, bringToFront: false },
        false,
      );
    });
  });

  test('opens a brand new web view in the focused window', async () => {
    const focused = windowShard([]);
    const other = windowShard([]);
    withWindows({ 1: focused, 2: other });
    const router = await getRouter();

    await router.openWebView('someType');

    expect(focused.openWebView).toHaveBeenCalled();
    expect(other.openWebView).not.toHaveBeenCalled();
  });

  test('asks the owning window for a definition once, and answers with what it already fetched', async () => {
    // Finding the owner means fetching the definition, so fetching it again to return it is a
    // second cross-process round trip for an answer already in hand — and the two can disagree
    const owner = windowShard(['owned-view']);
    withWindows({ 1: windowShard([]), 2: owner });
    const router = await getRouter();

    const definition = await router.getOpenWebViewDefinition('owned-view');

    expect(definition?.id).toBe('owned-view');
    expect(owner.getOpenWebViewDefinition).toHaveBeenCalledTimes(1);
  });

  test('answers with the definition when another window claims it despite a window that could not be asked', async () => {
    // Mirrors "still answers when another window claims the web view" below for reloadWebView — a
    // match found in one window short-circuits regardless of another window being unreachable
    const owner = windowShard(['owned-view']);
    withWindows({ 1: owner, 2: windowShard([]) }, { unreachableWindowIds: ['2'] });
    const router = await getRouter();

    await expect(router.getOpenWebViewDefinition('owned-view')).resolves.toEqual({
      id: 'owned-view',
    });
  });

  test('findWindowIdOwningWebView resolves the id of the window that owns a web view', async () => {
    const owner = windowShard(['owned-view']);
    withWindows({ 1: windowShard([]), 2: owner });

    const { windowId, hadUnreachableWindows } = await findWindowIdOwningWebView(
      'owned-view',
      'test operation',
    );

    expect(windowId).toBe('2');
    expect(hadUnreachableWindows).toBe(false);
  });

  test('findWindowIdOwningWebView answers undefined when no window owns the web view', async () => {
    withWindows({ 1: windowShard([]), 2: windowShard([]) });

    const { windowId, hadUnreachableWindows } = await findWindowIdOwningWebView(
      'missing-view',
      'test operation',
    );

    expect(windowId).toBeUndefined();
    expect(hadUnreachableWindows).toBe(false);
  });

  test('findWindowIdOwningWebView reports unreachable windows rather than guessing', async () => {
    withWindows({ 1: windowShard([]), 2: windowShard([]) }, { unreachableWindowIds: ['2'] });

    const { windowId, hadUnreachableWindows } = await findWindowIdOwningWebView(
      'some-view',
      'test operation',
    );

    expect(windowId).toBeUndefined();
    expect(hadUnreachableWindows).toBe(true);
  });

  test('refuses to answer that nobody owns a web view while a window that stopped serving may hold it', async () => {
    // The window that could not be asked is the one holding the web view here. Answering
    // "undefined" would tell the caller it does not exist, and the caller acts on that — by opening
    // a second copy, or by dropping what it was doing to it.
    const crashed = windowShard(['owned-view']);
    withWindows({ 1: windowShard([]), 2: crashed }, { unreachableWindowIds: ['2'] });
    const router = await getRouter();

    await expect(router.getOpenWebViewDefinition('owned-view')).rejects.toThrow(/unreachable/);
    expect(crashed.getOpenWebViewDefinition).not.toHaveBeenCalled();
  });

  test('does not ask a window that stopped serving requests who owns a web view, and will not fall back to focus', async () => {
    // The window that could not be asked is the one holding the web view here, which is exactly why
    // falling back to focus is wrong: it would reload whatever the focused window is showing
    const focused = windowShard([]);
    const crashed = windowShard(['owned-view']);
    withWindows({ 1: focused, 2: crashed }, { unreachableWindowIds: ['2'] });
    const router = await getRouter();

    await expect(router.reloadWebView('someType', 'owned-view')).rejects.toThrow('unreachable');
    expect(crashed.getOpenWebViewDefinition).not.toHaveBeenCalled();
    expect(focused.reloadWebView).not.toHaveBeenCalled();
  });

  test('reloads in the routing target rather than refusing when a window has been given up on', async () => {
    // A reload names one specific web view, so a window that might be holding it fails the call —
    // but a given-up window is not holding anything any more, and it never stops being tracked, so
    // the same refusal would make every reload in the app throw for the rest of the session
    const focused = windowShard([]);
    withWindows({ 1: focused, 3: windowShard([]) }, { abandonedWindowIds: ['3'] });
    const router = await getRouter();

    await expect(router.reloadWebView('someType', 'some-view')).resolves.toBe('reloaded');
    expect(focused.reloadWebView).toHaveBeenCalled();
  });

  test('refuses to route rather than guessing when no window is available', async () => {
    mocks.getTargetWindowId.mockReturnValue(undefined);
    withWindows({});
    const router = await getRouter();

    await expect(router.openWebView('someType')).rejects.toThrow('No windows available');
  });

  describe('a ready window whose WebView service has not registered yet', () => {
    // Readiness is keyed on the WINDOW service. A renderer starts its window, web view, notification
    // and dialog services concurrently, so a window can be ready while its WebView service is still
    // moments away — a window that cannot be asked, which is not a window that answered "nothing".

    test('refuses to answer with a list that leaves it out', async () => {
      withWindows({ 1: windowShard(['a']), 2: undefined });
      const router = await getRouter();

      await expect(router.getAllOpenWebViewDefinitions()).rejects.toThrow('unreachable');
    });

    test('reports it as unreachable to callers that can act on a partial list', async () => {
      withWindows({ 1: windowShard(['a']), 2: undefined });

      const { definitions, unreachableWindowIds } =
        await getAllOpenWebViewDefinitionsWithReachability();

      expect(definitions.map((definition) => definition.id)).toEqual(['a']);
      expect(unreachableWindowIds).toEqual(['2']);
    });

    test('refuses to route an operation to the focused window as if nobody owned the web view', async () => {
      // Falling back would reload whatever the focused window happens to be showing instead of the
      // web view the caller named — which may well be in the window that could not be asked
      withWindows({ 1: windowShard([]), 2: undefined });
      const router = await getRouter();

      await expect(router.reloadWebView('someType', 'owned-view')).rejects.toThrow('unreachable');
    });

    test('still answers when another window claims the web view', async () => {
      // A window that could not be asked only matters when nobody claimed the id
      const owner = windowShard(['owned-view']);
      withWindows({ 1: owner, 2: undefined });
      const router = await getRouter();

      await expect(router.reloadWebView('someType', 'owned-view')).resolves.toBe('reloaded');
    });
  });

  describe('asking one specific window what it has open', () => {
    test('answers with what that window has open', async () => {
      withWindows({ 1: windowShard(['a', 'b']) });

      const definitions = await getOpenWebViewDefinitionsForWindow('1');

      expect(definitions.map((definition) => definition.id)).toEqual(['a', 'b']);
    });

    test('refuses to answer "nothing open" for a window that was serving requests', async () => {
      // This is the read a closing window's sync depends on, and that window's own service is the
      // only thing that could ever list its editors. An empty answer here is indistinguishable from
      // the truth, so its unsynced work would be dropped with nothing to correct it later.
      withWindows({ 1: undefined });
      mocks.isWindowReady.mockReturnValue(true);
      mocks.wasWindowEverReady.mockReturnValue(true);

      await expect(getOpenWebViewDefinitionsForWindow('1')).rejects.toThrow('could not be read');
    });

    test('refuses to answer "nothing open" for a window whose renderer has since died', async () => {
      // The case the readiness check used to get wrong. A crashed window is marked not-ready, so a
      // guard reading "is ready now" falls through to the empty answer for the very window most
      // likely to be holding unsaved work — silently, on the one path that cannot ask again later.
      withWindows({ 1: undefined });
      mocks.isWindowReady.mockReturnValue(false);
      mocks.wasWindowEverReady.mockReturnValue(true);

      await expect(getOpenWebViewDefinitionsForWindow('1')).rejects.toThrow('could not be read');
    });

    test('answers nothing open for a window whose renderer never registered', async () => {
      // A window that was never ready never had a web view in it, so there is nothing to warn about
      withWindows({ 1: undefined });
      mocks.isWindowReady.mockReturnValue(false);
      mocks.wasWindowEverReady.mockReturnValue(false);

      await expect(getOpenWebViewDefinitionsForWindow('1')).resolves.toEqual([]);
    });
  });

  describe('the settings commands', () => {
    test('claims all three settings command names', async () => {
      await getCommandHandler('platform.openSettings');

      // A subset check, not an exhaustive one: the router also claims other command names (e.g.
      // the move commands) registered in the same startup call, which this test is not about.
      expect([...registrations().keys()]).toEqual(
        expect.arrayContaining([
          'command:platform.openProjectSettings',
          'command:platform.openSettings',
          'command:platform.openUserSettings',
        ]),
      );
    });

    test('leaves the three settings commands unmarked, exactly as they were before', async () => {
      await getCommandHandler('platform.openSettings');

      // None of these carried the experimental mark, and two are deprecated aliases whose
      // documentation is what tells a caller to move off them. Adding or dropping either flag is a
      // change to the published surface. Scoped to the settings commands specifically — the router
      // also claims other command names in the same startup call that this test is not about.
      const settingsCommandNames = [
        'command:platform.openSettings',
        'command:platform.openProjectSettings',
        'command:platform.openUserSettings',
      ];
      const publishedFlags = [...registrations()]
        .filter(([name]) => settingsCommandNames.includes(name))
        .map(([name, { docs }]) => {
          const method = Reflect.get(Object(docs), 'method') ?? {};
          return [
            name,
            {
              experimental: Reflect.get(method, 'x-experimental'),
              deprecated: Reflect.get(method, 'deprecated'),
            },
          ];
        });

      expect(Object.fromEntries(publishedFlags)).toEqual({
        'command:platform.openSettings': { experimental: undefined, deprecated: undefined },
        'command:platform.openProjectSettings': { experimental: undefined, deprecated: true },
        'command:platform.openUserSettings': { experimental: undefined, deprecated: true },
      });
    });

    test('opens the settings for a named web view in the window that owns it', async () => {
      // Focus is on window 1, but window 2 is showing this web view — its settings must open there,
      // where the web view (and so its project) actually is
      const shards = {
        1: windowShardWithProjects({}),
        2: windowShardWithProjects({ 'owned-view': 'project-2' }),
      };
      withWindows(shards);
      const openSettings = await getCommandHandler('platform.openSettings');

      await openSettings('owned-view');

      expect(shards[2].openSettingsTab).toHaveBeenCalledWith('project-2');
      expect(shards[1].openSettingsTab).not.toHaveBeenCalled();
    });

    test('passes the project the ownership search already read, without asking again', async () => {
      // The owner lookup returns the definition it fetched; a second read would be another
      // cross-process round trip that can come back with something different
      const shard = windowShardWithProjects({ 'owned-view': 'project-2' });
      withWindows({ 2: shard });
      const openSettings = await getCommandHandler('platform.openSettings');

      await openSettings('owned-view');

      expect(shard.getOpenWebViewDefinition).toHaveBeenCalledTimes(1);
      expect(shard.openSettingsTab).toHaveBeenCalledWith('project-2');
    });

    test('routes the deprecated openProjectSettings by ownership too', async () => {
      const shards = {
        1: windowShardWithProjects({}),
        2: windowShardWithProjects({ 'owned-view': 'project-2' }),
      };
      withWindows(shards);
      const openProjectSettings = await getCommandHandler('platform.openProjectSettings');

      await openProjectSettings('owned-view');

      expect(shards[2].openSettingsTab).toHaveBeenCalledWith('project-2');
    });

    test('routes openProjectSettingsForWebView by ownership, like openSettings', async () => {
      const shards = {
        1: windowShardWithProjects({}),
        2: windowShardWithProjects({ 'owned-view': 'project-2' }),
      };
      withWindows(shards);
      const openProjectSettingsForWebView = await getCommandHandler(
        'platform.openProjectSettingsForWebView',
      );

      await openProjectSettingsForWebView('owned-view');

      expect(shards[2].openSettingsTab).toHaveBeenCalledWith('project-2');
      expect(shards[1].openSettingsTab).not.toHaveBeenCalled();
    });

    test('publishes openProjectSettingsForWebView as experimental and not deprecated', async () => {
      await getCommandHandler('platform.openProjectSettingsForWebView');

      const method =
        Reflect.get(
          Object(registrations().get('command:platform.openProjectSettingsForWebView')?.docs),
          'method',
        ) ?? {};
      expect({
        experimental: Reflect.get(method, 'x-experimental'),
        deprecated: Reflect.get(method, 'deprecated'),
      }).toEqual({ experimental: true, deprecated: undefined });
    });

    test('follows focus for openUserSettings, which names no web view', async () => {
      // `platform.openUserSettings` opens the same tab but is declared to take no arguments, so it
      // has no owner to route by and belongs to the window the user is in. Losing this distinction
      // would send it to whichever window happens to own some web view.
      const shards = {
        1: windowShardWithProjects({}),
        2: windowShardWithProjects({ 'owned-view': 'project-2' }),
      };
      withWindows(shards);
      const openUserSettings = await getCommandHandler('platform.openUserSettings');

      await openUserSettings();

      expect(shards[1].openSettingsTab).toHaveBeenCalledWith(undefined);
      expect(shards[2].openSettingsTab).not.toHaveBeenCalled();
      // No ownership fan-out at all for a command that names nothing
      expect(shards[2].getOpenWebViewDefinition).not.toHaveBeenCalled();
    });

    test('opens unlimited settings in the focused window when openSettings names no web view', async () => {
      const shards = {
        1: windowShardWithProjects({}),
        2: windowShardWithProjects({ 'owned-view': 'project-2' }),
      };
      withWindows(shards);
      const openSettings = await getCommandHandler('platform.openSettings');

      await openSettings();

      expect(shards[1].openSettingsTab).toHaveBeenCalledWith(undefined);
      expect(shards[2].getOpenWebViewDefinition).not.toHaveBeenCalled();
    });

    test('falls back to the focused window when no window owns the named web view', async () => {
      const shards = { 1: windowShardWithProjects({}), 2: windowShardWithProjects({}) };
      withWindows(shards);
      const openSettings = await getCommandHandler('platform.openSettings');

      await openSettings('gone-view');

      expect(shards[1].openSettingsTab).toHaveBeenCalledWith(undefined);
    });

    test('fails the call rather than running it in the wrong window when a window stopped serving', async () => {
      // Falling back to focus here opens the settings for a web view in a window that does not have
      // it, against whichever project that window happens to be showing. The window that stopped
      // serving is the one holding the web view, so nobody left can say which project that is.
      const shards = {
        1: windowShardWithProjects({}),
        2: windowShardWithProjects({ 'owned-view': 'project-2' }),
      };
      withWindows(shards, { unreachableWindowIds: ['2'] });
      const openSettings = await getCommandHandler('platform.openSettings');

      await expect(openSettings('owned-view')).rejects.toThrow('unreachable');
      expect(shards[1].openSettingsTab).not.toHaveBeenCalled();
      expect(shards[2].openSettingsTab).not.toHaveBeenCalled();
    });

    test('still opens settings while a window is merely starting', async () => {
      // A window whose renderer has not registered anything yet holds no web view, so it cannot be
      // the one holding this id. Failing on its account would break every openSettings for the
      // seconds a window takes to start.
      const shards = {
        1: windowShardWithProjects({}),
        2: windowShardWithProjects({ 'owned-view': 'project-2' }),
      };
      withWindows(shards, { startingWindowIds: ['2'] });
      const openSettings = await getCommandHandler('platform.openSettings');

      await expect(openSettings('owned-view')).resolves.toBeUndefined();
      // Nobody who could be asked claims the id, so this is the "no window owns it" fallback
      expect(shards[1].openSettingsTab).toHaveBeenCalledWith(undefined);
      expect(shards[2].getOpenWebViewDefinition).not.toHaveBeenCalled();
    });

    test.each([
      'platform.openSettings',
      'platform.openProjectSettings',
      'platform.openUserSettings',
    ])('%s refuses to route rather than guessing when no window is available', async (name) => {
      const handler = await getCommandHandler(name);
      mocks.getTargetWindowId.mockReturnValue(undefined);
      withWindows({});

      await expect(handler('owned-view')).rejects.toThrow('No windows available');
    });
  });

  test('marks the three content zoom commands experimental, with no deprecated flag', async () => {
    await getCommandHandler('platform.webViewContentZoomIn');

    const contentZoomCommandNames = [
      'command:platform.webViewContentZoomIn',
      'command:platform.webViewContentZoomOut',
      'command:platform.webViewContentZoomReset',
    ];
    const publishedFlags = [...registrations()]
      .filter(([name]) => contentZoomCommandNames.includes(name))
      .map(([name, { docs }]) => {
        const method = Reflect.get(Object(docs), 'method') ?? {};
        return [
          name,
          {
            experimental: Reflect.get(method, 'x-experimental'),
            deprecated: Reflect.get(method, 'deprecated'),
          },
        ];
      });

    expect(Object.fromEntries(publishedFlags)).toEqual({
      'command:platform.webViewContentZoomIn': { experimental: true, deprecated: undefined },
      'command:platform.webViewContentZoomOut': { experimental: true, deprecated: undefined },
      'command:platform.webViewContentZoomReset': { experimental: true, deprecated: undefined },
    });
  });

  describe('content zoom commands', () => {
    test('forwards an explicit web view id and area to its owning window shard', async () => {
      const owner = windowShardWithContentZoom(['wv-1']);
      withWindows({ 1: windowShardWithContentZoom([]), 2: owner });
      const zoomIn = await getCommandHandler('platform.webViewContentZoomIn');
      const zoomOut = await getCommandHandler('platform.webViewContentZoomOut');
      const zoomReset = await getCommandHandler('platform.webViewContentZoomReset');

      await zoomIn('wv-1', 'footnotes');
      await zoomOut('wv-1', undefined);
      await zoomReset('wv-1', 'main');

      expect(owner.adjustContentZoom).toHaveBeenNthCalledWith(1, 'wv-1', 1, 'footnotes');
      expect(owner.adjustContentZoom).toHaveBeenNthCalledWith(2, 'wv-1', -1, undefined);
      expect(owner.resetContentZoom).toHaveBeenCalledWith('wv-1', 'main');
    });

    test('with no id, forwards to the focused window`s shard with an undefined target and area', async () => {
      const focused = windowShardWithContentZoom([]);
      withWindows({ 1: focused, 2: windowShardWithContentZoom([]) });
      mocks.getFocusedWindowId.mockReturnValue('1');
      const zoomIn = await getCommandHandler('platform.webViewContentZoomIn');

      await zoomIn(undefined, undefined);

      expect(focused.adjustContentZoom).toHaveBeenCalledWith(undefined, 1, undefined);
    });

    test('does nothing, and does not throw, when no id is given and no window is focused', async () => {
      const shards = { 1: windowShardWithContentZoom([]), 2: windowShardWithContentZoom([]) };
      withWindows(shards);
      mocks.getFocusedWindowId.mockReturnValue(undefined);
      const zoomIn = await getCommandHandler('platform.webViewContentZoomIn');

      await expect(zoomIn(undefined, undefined)).resolves.toBeUndefined();
      expect(shards[1].adjustContentZoom).not.toHaveBeenCalled();
      expect(shards[2].adjustContentZoom).not.toHaveBeenCalled();
      expect(mocks.loggerWarn).not.toHaveBeenCalled();
      expect(mocks.loggerDebug).toHaveBeenCalledWith(
        expect.stringContaining('no window is focused'),
      );
    });

    test('does nothing, and does not throw, when no window owns the named web view', async () => {
      const shards = { 1: windowShardWithContentZoom([]), 2: windowShardWithContentZoom([]) };
      withWindows(shards);
      const zoomIn = await getCommandHandler('platform.webViewContentZoomIn');

      await expect(zoomIn('gone-view', undefined)).resolves.toBeUndefined();
      expect(shards[1].adjustContentZoom).not.toHaveBeenCalled();
      expect(shards[2].adjustContentZoom).not.toHaveBeenCalled();
      expect(mocks.loggerWarn).toHaveBeenCalledWith(
        expect.stringContaining('no window owns web view'),
      );
    });

    test('rejects rather than guessing when a window that could hold the named web view is unreachable', async () => {
      // The window that could not be asked is the one holding the web view here — falling back to
      // "not found" would zoom nothing when the id may well be open in the window that never
      // answered; see the sibling case for moveWebView/reloadWebView above.
      const crashed = windowShardWithContentZoom(['wv-1']);
      withWindows(
        { 1: windowShardWithContentZoom([]), 2: crashed },
        { unreachableWindowIds: ['2'] },
      );
      const zoomIn = await getCommandHandler('platform.webViewContentZoomIn');

      await expect(zoomIn('wv-1', undefined)).rejects.toThrow('unreachable');
      expect(crashed.adjustContentZoom).not.toHaveBeenCalled();
    });

    test('rejects a non-string web view id or area id', async () => {
      withWindows({ 1: windowShardWithContentZoom(['wv-1']) });
      const zoomIn = await getCommandHandler('platform.webViewContentZoomIn');

      await expect(zoomIn(42, undefined)).rejects.toThrow('web view id');
      await expect(zoomIn('wv-1', 7)).rejects.toThrow('area id');
    });
  });
});

describe('ordering windows that hold the same thing', () => {
  const { byWindowAge } = testingWebViewServiceRouter;

  it('puts the older window first', () => {
    expect(byWindowAge({ windowId: '1' }, { windowId: '2' })).toBeLessThan(0);
    expect(byWindowAge({ windowId: '2' }, { windowId: '1' })).toBeGreaterThan(0);
  });

  it('sorts a window the tracker no longer knows last, not first', () => {
    // `getWindowCreationRank` answers `undefined` for an id it is not tracking. Treating that as
    // rank zero ranked a window that has already gone ahead of every live one, so an open or a move
    // could be dispatched to a shard whose window was away.
    mocks.getWindowCreationRank.mockImplementation((windowId: string) =>
      windowId === 'gone' ? undefined : Number(windowId),
    );

    expect(byWindowAge({ windowId: 'gone' }, { windowId: '2' })).toBeGreaterThan(0);
    expect(byWindowAge({ windowId: '2' }, { windowId: 'gone' })).toBeLessThan(0);
    // And it still loses to the newest live window, not just the oldest
    expect(byWindowAge({ windowId: 'gone' }, { windowId: '99' })).toBeGreaterThan(0);
  });
});
