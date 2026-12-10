import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type DockLayout from 'rc-dock';
import { ProcessType } from '@shared/global-this.model';
import type { Layout, LayoutInfo, PapiDockLayout } from '@shared/models/docking-framework.model';
import type {
  SavedWebViewDefinition,
  WebViewDefinition,
  WebViewId,
} from '@shared/models/web-view.model';

// The service shard logs through the shared logger, which warns on every call when it cannot tell
// which process it is running in
globalThis.processType = ProcessType.Renderer;

const mocks = vi.hoisted(() => ({
  networkRequest: vi.fn(),
  loggerInfo: vi.fn(),
  loggerWarn: vi.fn(),
}));

// Same file-level mock set as `web-view.service-shard.initial-load.test.ts`: the shard needs its
// whole dependency graph stubbed to import cleanly, even though these tests drive only the adopt
vi.mock('@renderer/components/docking/default-layout-supplement.json', () => ({
  default: { tabs: [] },
}));
vi.mock('@shared/services/settings.service', () => ({
  settingsService: {
    get: vi.fn(async (key: string) => (key === 'platform.interfaceMode' ? 'power' : false)),
    subscribe: vi.fn(async () => async () => true),
  },
}));
// A factory, so the lines the placement path logs can be asserted on
vi.mock('@shared/services/logger.service', () => ({
  logger: { debug: vi.fn(), info: mocks.loggerInfo, warn: mocks.loggerWarn, error: vi.fn() },
}));
vi.mock('@shared/services/network.service', () => ({
  createBufferedNetworkEventEmitter: () => ({ emit: vi.fn(), dispose: vi.fn() }),
  getNetworkEvent: () => vi.fn(() => () => true),
  request: mocks.networkRequest,
}));
vi.mock('@shared/services/network-object.service', () => ({
  networkObjectService: { set: vi.fn() },
}));
vi.mock('@shared/services/command.service', () => ({ registerCommand: vi.fn() }));
vi.mock('@shared/services/web-view-provider.service', () => ({ webViewProviderService: {} }));
vi.mock('@renderer/services/theme.service', () => ({ localThemeService: {} }));
vi.mock('@renderer/services/web-view-state.service', () => ({
  deleteFullWebViewStateById: vi.fn(),
  getFullWebViewStateById: vi.fn(),
  setFullWebViewStateById: vi.fn(),
}));
// The real guard locks this jsdom window's `Error` and `Document.prototype` and refuses a second
// install; see "The renderer's `createElement` guard" in Security-Guide.md
vi.mock('@renderer/services/renderer-create-element-guard.util', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@renderer/services/renderer-create-element-guard.util')
  >()),
  installCreateElementGuard: vi.fn(() => ({ rendererBundleFileName: '' })),
}));
vi.mock('@renderer/components/settings-tabs/settings-tab.component', () => ({
  TAB_TYPE_SETTINGS_TAB: 'settings-tab',
}));
vi.mock('@renderer/services/usersnap.service', () => ({
  closeOpenUsersnapForm: vi.fn(),
  isUsersnapFormCurrentlyOpen: vi.fn(),
  openUsersnapForm: vi.fn(),
}));

// Stand-ins for the dock layouts and the published shard cross the shared model's opaque
// `LayoutInfo`/`PapiDockLayout` boundary and rc-dock's class, the same reason the other shard test
// files disable this rule file-wide rather than per cast.
/* eslint-disable no-type-assertion/no-type-assertion */

/** Narrow view of the published shard covering only the method these tests drive */
type AdoptingShard = {
  adoptWebView(
    savedWebViewDefinition: SavedWebViewDefinition,
    activateWithoutDocumentFocus?: boolean,
    placement?: unknown,
  ): Promise<WebViewId | undefined>;
};

const MOVED_VIEW: SavedWebViewDefinition = { id: 'moved-view', webViewType: 'test.type' };

/** The info lines saying an adopted tab stayed where it opened because its placement missed */
function missedPlacementInfoLines() {
  return mocks.loggerInfo.mock.calls.filter(([message]) =>
    /moved-view stays in the tab group it opened into/i.test(String(message)),
  );
}

/** A tab already in `group-1`, which a drop on its tab header places the adopted tab beside */
const NEIGHBOR_TAB_ID = 'neighbor-tab';

/**
 * The rc-dock instance the window registers for cross-window drops, reduced to what placing a tab
 * reads and calls. The adopted tab is missing from it until the test says the dock has committed
 * it, which is the stretch the adopt's retry waits out.
 */
function makeCrossWindowDock() {
  const tabGroup = {
    id: 'group-1',
    tabs: [],
    parent: { id: 'root', mode: 'horizontal', children: [] },
  };
  const state = { isAdoptedTabCommitted: false };
  const find = vi.fn((id: string) => {
    if (id === 'group-1') return tabGroup;
    if (id === NEIGHBOR_TAB_ID) return { id, title: 'Neighbor', parent: tabGroup };
    if (id === MOVED_VIEW.id && state.isAdoptedTabCommitted)
      return { id, title: 'Moved', parent: tabGroup };
    return undefined;
  });
  const dockMove = vi.fn();
  return {
    dock: { find, dockMove } as unknown as DockLayout,
    find,
    dockMove,
    tabGroup,
    commitAdoptedTab: () => {
      state.isAdoptedTabCommitted = true;
    },
  };
}

/**
 * Replace `requestAnimationFrame` with one the test drives: each request runs `onFrame` and then
 * calls back on the next turn, or never calls back at all for a window that is not painting
 */
function stubAnimationFrames({
  onFrame = () => {},
  isPainting = true,
}: { onFrame?: (frame: number) => void; isPainting?: boolean } = {}) {
  let frames = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames += 1;
    const frame = frames;
    if (isPainting)
      setTimeout(() => {
        onFrame(frame);
        callback(frame);
      }, 0);
    return frame;
  });
  return { framesRequested: () => frames };
}

/**
 * Start the shard in a window whose initial load has finished, with a dock layout that records the
 * layout each web view was added with, and the cross-window dock registered
 */
async function startWindowWithCrossWindowDock() {
  mocks.networkRequest.mockImplementation(async (requestType: string) => {
    if (requestType === 'windowLayout:get') return { kind: 'empty' };
    // `stay`, so the born-empty report this empty window sends docks nothing unasked
    if (requestType === 'windowLayout:emptied') return { action: 'stay' };
    return undefined;
  });
  const module = await import('@renderer/services/web-view.service-shard');
  const { networkObjectService } = await import('@shared/services/network-object.service');
  const { webViewProviderService } = await import('@shared/services/web-view-provider.service');
  const { localThemeService } = await import('@renderer/services/theme.service');
  const { registerCrossWindowDock } = await import(
    '@renderer/components/docking/cross-window-dock.util'
  );

  const loadedLayouts: LayoutInfo[] = [];
  const adds: { webView: WebViewDefinition; layout: Layout }[] = [];
  const dockLayout = {
    onLayoutChangeRef: { current: undefined },
    loadLayout: (layout: LayoutInfo) => {
      loadedLayouts.push(layout);
    },
    getAllWebViewDefinitions: () => adds.map(({ webView }) => webView),
    getWebViewDefinition: (webViewId: string) =>
      adds.find(({ webView }) => webView.id === webViewId)?.webView,
    addWebViewToDock: (webView: WebViewDefinition, layout: Layout) => {
      adds.push({ webView, layout });
      return layout;
    },
    addTabToDock: (_savedTabInfo: unknown, layout: Layout) => layout,
  } as unknown as PapiDockLayout;
  module.registerDockLayout(dockLayout);
  await module.startWebViewServiceShard();
  // `webViewProviderService` and `localThemeService` are mocked as `{}` above; attaching the stub
  // methods the open path calls needs the same assertion `web-view.service-shard.test.ts` makes
  (webViewProviderService as { getWebViewProvider?: unknown }).getWebViewProvider = vi.fn(
    async () => ({
      getWebView: async (saved: SavedWebViewDefinition) => ({
        id: saved.id,
        webViewType: saved.webViewType,
        contentType: 'html',
        content: '<p>moved</p>',
      }),
    }),
  );
  (localThemeService as { getCurrentThemeSync?: unknown }).getCurrentThemeSync = vi.fn(() => ({
    cssVariables: {},
  }));
  await vi.waitFor(() => expect(loadedLayouts.length).toBe(1));

  const crossWindowDock = makeCrossWindowDock();
  const unregisterCrossWindowDock = registerCrossWindowDock(crossWindowDock.dock);
  const [, shard] = vi.mocked(networkObjectService.set).mock.calls[0];
  return {
    module,
    shard: shard as unknown as AdoptingShard,
    crossWindowDock,
    unregisterCrossWindowDock,
    /** The layout each adopted web view was docked with, by web view id */
    layoutOf: (webViewId: string) => adds.find(({ webView }) => webView.id === webViewId)?.layout,
  };
}

/** A window {@link startWindowWithCrossWindowDock} started */
type StartedWindow = Awaited<ReturnType<typeof startWindowWithCrossWindowDock>>;

// Starting the shard deletes `globalThis.open` so web views cannot make popups. That is a one-way
// change to the real `window`, which these tests share across every re-import.
const openWindow = globalThis.open;

beforeEach(() => {
  vi.clearAllMocks();
  vi.resetModules();
  globalThis.open = openWindow;
  localStorage.clear();
  globalThis.windowId = '7';
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('adoptWebView with a placement from a cross-window drop', () => {
  test('a placement naming a tab group opens the tab straight into that tab group', async () => {
    const { shard, crossWindowDock, layoutOf } = await startWindowWithCrossWindowDock();
    crossWindowDock.commitAdoptedTab();

    await expect(
      shard.adoptWebView(MOVED_VIEW, undefined, { kind: 'join', tabGroupId: 'group-1' }),
    ).resolves.toBe('moved-view');

    expect(layoutOf('moved-view')).toEqual({ type: 'tab', parentTabGroupId: 'group-1' });
    // Appending to the tab group is where the open already put it: nothing further to move
    expect(crossWindowDock.dockMove).not.toHaveBeenCalled();
  });

  test('an adopt without a placement opens where a move from the tab menu puts it', async () => {
    const { shard, crossWindowDock, layoutOf } = await startWindowWithCrossWindowDock();

    await expect(shard.adoptWebView(MOVED_VIEW)).resolves.toBe('moved-view');

    expect(layoutOf('moved-view')).toEqual({ type: 'tab' });
    expect(crossWindowDock.dockMove).not.toHaveBeenCalled();
    expect(mocks.loggerWarn).not.toHaveBeenCalledWith(expect.stringMatching(/placement/i));
  });

  test('a malformed placement is logged and the web view adopted as if none came', async () => {
    const { shard, crossWindowDock, layoutOf } = await startWindowWithCrossWindowDock();
    crossWindowDock.commitAdoptedTab();

    // Names a real tab group, so routing the open by it would be visible in the layout below
    const adoptedId = await shard.adoptWebView(MOVED_VIEW, undefined, {
      kind: 'diagonal',
      tabGroupId: 'group-1',
    });

    expect(adoptedId).toBe('moved-view');
    expect(mocks.loggerWarn).toHaveBeenCalledWith(
      expect.stringMatching(/malformed placement.*moved-view/i),
    );
    expect(layoutOf('moved-view')).toEqual({ type: 'tab' });
    expect(crossWindowDock.dockMove).not.toHaveBeenCalled();
  });

  test('a split is made once the dock has committed the adopted tab', async () => {
    const { shard, crossWindowDock, layoutOf } = await startWindowWithCrossWindowDock();
    // The open's add is not in the dock yet; it shows up after the first paint the adopt waits for
    const frames = stubAnimationFrames({ onFrame: () => crossWindowDock.commitAdoptedTab() });

    await expect(
      shard.adoptWebView(MOVED_VIEW, undefined, {
        kind: 'split',
        tabGroupId: 'group-1',
        side: 'left',
      }),
    ).resolves.toBe('moved-view');

    expect(layoutOf('moved-view')).toEqual({ type: 'tab', parentTabGroupId: 'group-1' });
    expect(frames.framesRequested()).toBeGreaterThan(0);
    expect(crossWindowDock.dockMove).toHaveBeenCalledTimes(1);
    expect(crossWindowDock.dockMove).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'moved-view' }),
      crossWindowDock.tabGroup,
      'left',
    );
  });

  test('a join beside a tab moves the opened tab next to that tab', async () => {
    const { shard, crossWindowDock, layoutOf } = await startWindowWithCrossWindowDock();
    crossWindowDock.commitAdoptedTab();

    await expect(
      shard.adoptWebView(MOVED_VIEW, undefined, {
        kind: 'join',
        tabGroupId: 'group-1',
        nextTo: { tabId: NEIGHBOR_TAB_ID, position: 'before-tab' },
      }),
    ).resolves.toBe('moved-view');

    expect(layoutOf('moved-view')).toEqual({ type: 'tab', parentTabGroupId: 'group-1' });
    expect(crossWindowDock.dockMove).toHaveBeenCalledTimes(1);
    expect(crossWindowDock.dockMove).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'moved-view' }),
      expect.objectContaining({ id: NEIGHBOR_TAB_ID }),
      'before-tab',
    );
    expect(missedPlacementInfoLines()).toHaveLength(0);
  });

  test.each([
    [
      'its neighbor tab has gone',
      {
        kind: 'join',
        tabGroupId: 'group-1',
        nextTo: { tabId: 'closed-tab', position: 'after-tab' },
      },
      () => {},
    ],
    [
      'moving the tab throws',
      { kind: 'split', tabGroupId: 'group-1', side: 'left' },
      ({ crossWindowDock }: StartedWindow) => {
        crossWindowDock.dockMove.mockImplementation(() => {
          throw new Error('dock in a bad state');
        });
      },
    ],
    [
      'the dock is not ready',
      { kind: 'split', tabGroupId: 'group-1', side: 'left' },
      ({ unregisterCrossWindowDock }: StartedWindow) => {
        unregisterCrossWindowDock();
      },
    ],
  ])(
    'a placement that cannot be applied (%s) still adopts, and says the tab stayed put',
    async (_, placement, breakPlacement) => {
      const started = await startWindowWithCrossWindowDock();
      started.crossWindowDock.commitAdoptedTab();
      breakPlacement(started);

      await expect(started.shard.adoptWebView(MOVED_VIEW, undefined, placement)).resolves.toBe(
        'moved-view',
      );

      expect(missedPlacementInfoLines()).toHaveLength(1);
    },
  );

  test('gives up on a tab the dock never shows, leaving it where the open put it', async () => {
    const { shard, crossWindowDock } = await startWindowWithCrossWindowDock();
    const frames = stubAnimationFrames();

    await expect(
      shard.adoptWebView(MOVED_VIEW, undefined, {
        kind: 'split',
        tabGroupId: 'group-1',
        side: 'left',
      }),
    ).resolves.toBe('moved-view');

    // Bounded: a handful of paints, not a wait for as long as the tab stays missing
    expect(frames.framesRequested()).toBeGreaterThan(0);
    expect(frames.framesRequested()).toBeLessThanOrEqual(20);
    expect(crossWindowDock.dockMove).not.toHaveBeenCalled();
    expect(mocks.loggerWarn).toHaveBeenCalledWith(
      expect.stringMatching(/cannot place dropped tab moved-view/i),
    );
  });

  test('still finishes the adopt in a window that is not painting', async () => {
    // A minimized or covered window never runs animation frame callbacks, so each wait for a paint
    // has to end on its own
    const { module, shard, crossWindowDock } = await startWindowWithCrossWindowDock();
    // Timers only: faked animation frames would run on every advance, which is a painting window
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const frames = stubAnimationFrames({ isPainting: false });

    let hasAdopted = false;
    const adopting = shard
      .adoptWebView(MOVED_VIEW, undefined, { kind: 'split', tabGroupId: 'group-1', side: 'left' })
      .then((id) => {
        hasAdopted = true;
        return id;
      });
    await vi.advanceTimersByTimeAsync(module.PAINT_WAIT_TIMEOUT_MS * 20);

    expect(hasAdopted).toBe(true);
    await expect(adopting).resolves.toBe('moved-view');
    expect(frames.framesRequested()).toBeGreaterThan(0);
    expect(crossWindowDock.dockMove).not.toHaveBeenCalled();
  });
});
