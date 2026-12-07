import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ProcessType } from '@shared/global-this.model';
import type {
  Layout,
  LayoutInfo,
  PapiDockLayout,
  WebViewTabProps,
} from '@shared/models/docking-framework.model';
import type {
  SavedWebViewDefinition,
  WebViewDefinition,
  WebViewId,
} from '@shared/models/web-view.model';

// The service shard logs through the shared logger, which warns on every call when it cannot tell
// which process it is running in
globalThis.processType = ProcessType.Renderer;

const mocks = vi.hoisted(() => ({
  settingsGet: vi.fn(),
  settingsSubscribe: vi.fn<
    (
      key: string,
      callback: (newSetting: unknown) => Promise<void>,
    ) => Promise<() => Promise<boolean>>
  >(async () => async () => true),
  networkRequest: vi.fn(),
  bufferedEmitters: new Map<string, { emit: ReturnType<typeof vi.fn> }>(),
}));

// Same file-level mock set as `web-view.service-shard.test.ts` — this file imports the same
// module, which still needs its whole dependency graph stubbed to import cleanly, even though
// these tests never exercise most of it.
vi.mock('@renderer/components/docking/default-layout-supplement.json', () => ({
  default: { tabs: [] },
}));
vi.mock('@shared/services/settings.service', () => ({
  settingsService: { get: mocks.settingsGet, subscribe: mocks.settingsSubscribe },
}));
vi.mock('@shared/services/logger.service');
vi.mock('@shared/services/network.service', () => ({
  createBufferedNetworkEventEmitter: (eventName: string) => {
    const emitter = { emit: vi.fn(), dispose: vi.fn() };
    mocks.bufferedEmitters.set(eventName, emitter);
    return emitter;
  },
  getNetworkEvent: () => vi.fn(),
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

// Mock dock layouts and the published shard object both cross the shared model's opaque
// `LayoutInfo`/`PapiDockLayout` boundary, the same reason `web-view.service-shard.test.ts` disables
// this rule file-wide rather than per cast.
/* eslint-disable no-type-assertion/no-type-assertion */

/**
 * Layout with no tab anywhere — good enough for `loadLayout`'s background work, which these tests
 * don't assert on
 */
const EMPTY_LAYOUT = { dockbox: { mode: 'horizontal', children: [] } } as unknown as LayoutInfo;

/**
 * Narrow view of the published shard covering the two move methods under test, and `closeWebView`,
 * which closes a tab the same way the move's close half does
 */
type MoveShard = {
  captureAndCloseWebView(webViewId: WebViewId): Promise<SavedWebViewDefinition | undefined>;
  adoptWebView(savedWebViewDefinition: SavedWebViewDefinition): Promise<WebViewId | undefined>;
  closeWebView(webViewId: WebViewId): Promise<boolean>;
};

/**
 * Register the shard over a dock layout stand-in holding one web view definition, or none.
 *
 * `getWebViewDefinition` answers only for the id that definition carries, exactly as the real dock
 * does. A stand-in that answered for every id can only pin that a guard was reached, never that it
 * asked about the right web view — so a test of any id-dependent behaviour would pass whether or
 * not the code looked up the id it meant to.
 *
 * `setWebViewDefinition` changes what the dock holds mid-test, which is what lets a test put a web
 * view into the dock while an adopt is parked in its provider. It also tracks
 * `removeTabFromDock`/`addWebViewToDock` calls so capture/adopt tests can assert on them.
 */
async function shardOverDockLayout(initialWebViewDefinition: WebViewDefinition | undefined) {
  let webViewDefinition = initialWebViewDefinition;
  const module = await import('@renderer/services/web-view.service-shard');
  const { networkObjectService } = await import('@shared/services/network-object.service');
  const removedTabIds: string[] = [];
  const addWebViewToDockCalls: WebViewTabProps[] = [];
  const dockLayout = {
    onLayoutChangeRef: { current: undefined },
    loadLayout: () => {},
    getAllWebViewDefinitions: () => [],
    getOpenTabCount: () => 0,
    getWebViewDefinition: (id: string) =>
      webViewDefinition?.id === id ? webViewDefinition : undefined,
    removeTabFromDock: (tabId: string) => {
      removedTabIds.push(tabId);
      return true;
    },
    addWebViewToDock: (webView: WebViewTabProps, layout: Layout) => {
      addWebViewToDockCalls.push(webView);
      return layout;
    },
    simpleLayout: EMPTY_LAYOUT,
    testLayout: EMPTY_LAYOUT,
  } as unknown as PapiDockLayout;
  module.registerDockLayout(dockLayout);
  await module.startWebViewServiceShard();
  const [, shard] = vi.mocked(networkObjectService.set).mock.calls[0];
  return {
    shard: shard as unknown as MoveShard,
    removedTabIds,
    addWebViewToDockCalls,
    setWebViewDefinition: (definition: WebViewDefinition | undefined) => {
      webViewDefinition = definition;
    },
  };
}

/** Stub the web view provider (and the theme it needs) so `adoptWebView`'s open path can run */
async function primeProvider(getWebView: (saved: SavedWebViewDefinition) => Promise<unknown>) {
  const { webViewProviderService } = await import('@shared/services/web-view-provider.service');
  const { localThemeService } = await import('@renderer/services/theme.service');
  // `webViewProviderService` and `localThemeService` are mocked as `{}` (file-level mocks above);
  // attaching stub methods needs a type assertion because the plain-object mock type doesn't model
  // them — same reasoning as the equivalent stubs in `web-view.service-shard.test.ts`.
  (webViewProviderService as { getWebViewProvider?: unknown }).getWebViewProvider = vi.fn(
    async () => ({ getWebView }),
  );
  (localThemeService as { getCurrentThemeSync?: unknown }).getCurrentThemeSync = vi.fn(() => ({
    cssVariables: {},
  }));
}

// Starting the shard deletes `globalThis.open` so web views cannot make popups. That is a one-way
// change to the real `window`, which these tests share across every re-import.
const openWindow = globalThis.open;

beforeEach(() => {
  vi.clearAllMocks();
  vi.resetModules();
  mocks.bufferedEmitters.clear();
  globalThis.open = openWindow;
  localStorage.clear();
  globalThis.windowId = '2';
  mocks.settingsGet.mockImplementation(async (key: string) =>
    key === 'platform.interfaceMode' ? 'power' : false,
  );
  mocks.networkRequest.mockImplementation(async (requestType: string) =>
    requestType === 'windowLayout:get' ? { kind: 'empty' } : undefined,
  );
});

const EXISTING_DEFINITION: WebViewDefinition = {
  id: 'abc-w2',
  webViewType: 'test.type',
  contentType: 'html',
  content: '<p>hi</p>',
  state: { existing: true },
};

describe('captureAndCloseWebView', () => {
  test('capture answers undefined when this window does not hold the web view', async () => {
    const { shard, removedTabIds } = await shardOverDockLayout(undefined);

    expect(await shard.captureAndCloseWebView('missing-id')).toBeUndefined();
    expect(removedTabIds).toEqual([]);
  });

  test("capture carries the definition state, not this window's stored copy", async () => {
    // The definition is where a `useWebViewState` write lands, and the same write is mirrored into
    // storage, so the two agree in production and only a mock can make them disagree. Making them
    // disagree here is the point: it pins that the capture reads the definition, so a stored copy
    // that somehow fell behind can never travel to the target in place of the live value.
    const { getFullWebViewStateById } = await import('@renderer/services/web-view-state.service');
    vi.mocked(getFullWebViewStateById).mockReturnValue({ scroll: 5 });
    const { shard } = await shardOverDockLayout(EXISTING_DEFINITION);

    const captured = await shard.captureAndCloseWebView('abc-w2');

    expect(captured?.state).toEqual({ existing: true });
  });

  test("capture leaves this window's stored state in place", async () => {
    const { deleteFullWebViewStateById } = await import(
      '@renderer/services/web-view-state.service'
    );
    const { shard } = await shardOverDockLayout(EXISTING_DEFINITION);

    await shard.captureAndCloseWebView('abc-w2');

    expect(deleteFullWebViewStateById).not.toHaveBeenCalled();
  });

  test('capture closes the tab it captured', async () => {
    const { shard, removedTabIds } = await shardOverDockLayout(EXISTING_DEFINITION);

    await shard.captureAndCloseWebView('abc-w2');

    expect(removedTabIds).toEqual(['abc-w2']);
  });
});

describe('closeWebView', () => {
  test('closes the tab of a web view this window holds, and answers true', async () => {
    const { shard, removedTabIds } = await shardOverDockLayout(EXISTING_DEFINITION);

    await expect(shard.closeWebView('abc-w2')).resolves.toBe(true);

    expect(removedTabIds).toEqual(['abc-w2']);
  });

  test('answers false, and closes nothing, for a web view this window does not hold', async () => {
    const { shard, removedTabIds } = await shardOverDockLayout(EXISTING_DEFINITION);

    await expect(shard.closeWebView('missing-id')).resolves.toBe(false);

    expect(removedTabIds).toEqual([]);
  });

  test('refuses, and closes nothing, for a tab the user cannot close', async () => {
    // Simple mode's fixed layout is made of such tabs; the user has no way to bring one back
    const { shard, removedTabIds } = await shardOverDockLayout({
      ...EXISTING_DEFINITION,
      isClosable: false,
    });

    await expect(shard.closeWebView('abc-w2')).rejects.toThrow(/isClosable: false/);

    expect(removedTabIds).toEqual([]);
  });

  test('closes a tab that is explicitly closable', async () => {
    const { shard, removedTabIds } = await shardOverDockLayout({
      ...EXISTING_DEFINITION,
      isClosable: true,
    });

    await expect(shard.closeWebView('abc-w2')).resolves.toBe(true);

    expect(removedTabIds).toEqual(['abc-w2']);
  });

  test('refuses a web view id that is not a string', async () => {
    const { shard, removedTabIds } = await shardOverDockLayout(EXISTING_DEFINITION);

    // The wire has no types; a caller can send whatever it likes
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    await expect(shard.closeWebView(42 as unknown as string)).rejects.toThrow(
      /closeWebView needs a web view id/,
    );
    expect(removedTabIds).toEqual([]);
  });
});

describe('argument validation', () => {
  // Both halves of the move are registered network-object methods, so any process can call them
  // with anything. These pin that they check rather than trust.

  test('capture refuses a web view id that is not a string', async () => {
    const { shard } = await shardOverDockLayout(EXISTING_DEFINITION);

    // The wire has no types; a caller can send whatever it likes
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    await expect(shard.captureAndCloseWebView(42 as unknown as string)).rejects.toThrow(
      /needs a web view id/,
    );
  });

  test('adopt refuses a bundle that is missing its web view type', async () => {
    const { shard } = await shardOverDockLayout(undefined);

    // The assertion is the point of the test: it constructs the malformed bundle a wire caller can
    // send, which by definition does not satisfy the type
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    const bundle = { id: 'abc' } as unknown as SavedWebViewDefinition;

    await expect(shard.adoptWebView(bundle)).rejects.toThrow(/webViewType/);
  });

  test('adopt writes no state for a bundle it rejects', async () => {
    // The reason validation has to come first rather than anywhere else in the adopt: the state
    // seed runs before the provider, so without this an arbitrary caller could park a blob under
    // any web view id it named and have the adopt fail afterwards, leaving the blob behind.
    const { setFullWebViewStateById } = await import('@renderer/services/web-view-state.service');
    vi.mocked(setFullWebViewStateById).mockClear();
    const { shard } = await shardOverDockLayout(undefined);

    // Same as above — a well-typed bundle could not carry the malformed shape under test
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    const bundle = {
      id: 'victim-id',
      state: { injected: true },
    } as unknown as SavedWebViewDefinition;

    await expect(shard.adoptWebView(bundle)).rejects.toThrow();
    expect(setFullWebViewStateById).not.toHaveBeenCalled();
  });
});

describe('adoptWebView', () => {
  const SAVED_DEFINITION: SavedWebViewDefinition = {
    id: 'moved-view',
    webViewType: 'test.type',
    state: { scroll: 5 },
  };

  test('adopt seeds the captured state before the provider runs', async () => {
    const order: string[] = [];
    const { setFullWebViewStateById } = await import('@renderer/services/web-view-state.service');
    vi.mocked(setFullWebViewStateById).mockImplementation(() => {
      order.push('setFullWebViewStateById');
    });
    const { shard } = await shardOverDockLayout(undefined);
    await primeProvider(async () => {
      order.push('getWebView');
      return undefined;
    });

    await shard.adoptWebView(SAVED_DEFINITION);

    expect(order).toEqual(['setFullWebViewStateById', 'getWebView']);
  });

  test('adopt opens as a tab and answers the id', async () => {
    const { shard, addWebViewToDockCalls } = await shardOverDockLayout(undefined);
    await primeProvider(async (saved) => ({
      id: saved.id,
      webViewType: saved.webViewType,
      contentType: 'html',
      content: '<p>moved</p>',
      state: {},
    }));

    const id = await shard.adoptWebView(SAVED_DEFINITION);

    expect(id).toBe('moved-view');
    expect(addWebViewToDockCalls).toEqual([
      expect.objectContaining({ id: 'moved-view', webViewType: 'test.type' }),
    ]);
  });

  test('adopt answers undefined when the provider declines', async () => {
    const { shard } = await shardOverDockLayout(undefined);
    await primeProvider(async () => undefined);

    expect(await shard.adoptWebView(SAVED_DEFINITION)).toBeUndefined();
  });

  test('a declined adopt leaves no seeded state behind', async () => {
    // The seed has to happen before the provider runs, so an adopt that does not complete has
    // already written this window's storage. Leaving it parks a moved view's state under an id
    // this window does not hold; the source window still has its own copy for the recovery.
    const { deleteFullWebViewStateById } = await import(
      '@renderer/services/web-view-state.service'
    );
    vi.mocked(deleteFullWebViewStateById).mockClear();
    const { shard } = await shardOverDockLayout(undefined);
    await primeProvider(async () => undefined);

    await shard.adoptWebView(SAVED_DEFINITION);

    expect(deleteFullWebViewStateById).toHaveBeenCalledWith('moved-view');
  });

  test('a declined adopt keeps the state of a view that reached the dock while the provider ran', async () => {
    // The refusal at the top of the adopt speaks for the moment the adopt arrived. The cleanup
    // below runs after an unbounded wait on provider code, and the dock can gain this id during
    // it — a second adopt of the same view landing, or a layout load re-docking the persisted
    // layout. Deleting then would evict the state of a view this window is showing.
    const { deleteFullWebViewStateById } = await import(
      '@renderer/services/web-view-state.service'
    );
    vi.mocked(deleteFullWebViewStateById).mockClear();
    const { shard, setWebViewDefinition } = await shardOverDockLayout(undefined);

    let releaseProvider: () => void = () => {};
    const providerParked = new Promise<void>((resolve) => {
      releaseProvider = resolve;
    });
    await primeProvider(async () => {
      // Docked while the provider is still running, which is the whole window this guard covers
      setWebViewDefinition({
        id: 'moved-view',
        webViewType: 'test.type',
        contentType: 'html',
        content: '<p>landed</p>',
        state: { existing: true },
      });
      await providerParked;
      return undefined;
    });

    const adopting = shard.adoptWebView(SAVED_DEFINITION);
    releaseProvider();
    await adopting;

    expect(deleteFullWebViewStateById).not.toHaveBeenCalled();
  });

  test('adopt refuses an id this window already holds docked, without touching its state', async () => {
    // The seed runs before the provider, so a shape-valid bundle naming a view this window already
    // has docked would overwrite that live view's state — and the decline and throw paths would
    // then delete it outright. Refused before either can happen, so the docked view is untouched.
    const { setFullWebViewStateById, deleteFullWebViewStateById } = await import(
      '@renderer/services/web-view-state.service'
    );
    vi.mocked(setFullWebViewStateById).mockClear();
    vi.mocked(deleteFullWebViewStateById).mockClear();
    const alreadyDocked = {
      id: 'moved-view',
      webViewType: 'test.type',
      contentType: 'html',
      content: '<p>the live view</p>',
    } as unknown as WebViewDefinition;
    const { shard } = await shardOverDockLayout(alreadyDocked);
    await primeProvider(async () => undefined);

    await expect(shard.adoptWebView(SAVED_DEFINITION)).rejects.toThrow(/already/i);

    expect(setFullWebViewStateById).not.toHaveBeenCalled();
    expect(deleteFullWebViewStateById).not.toHaveBeenCalled();
  });

  test('a failed adopt leaves no seeded state behind', async () => {
    const { deleteFullWebViewStateById } = await import(
      '@renderer/services/web-view-state.service'
    );
    vi.mocked(deleteFullWebViewStateById).mockClear();
    const { shard } = await shardOverDockLayout(undefined);
    await primeProvider(async () => {
      throw new Error('provider blew up');
    });

    await expect(shard.adoptWebView(SAVED_DEFINITION)).rejects.toThrow();
    expect(deleteFullWebViewStateById).toHaveBeenCalledWith('moved-view');
  });
});
