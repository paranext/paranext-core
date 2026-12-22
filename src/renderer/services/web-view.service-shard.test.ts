import vm from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, test, vi } from 'vitest';
import { ProcessType } from '@shared/global-this.model';
import { TAB_TYPE_WEBVIEW } from '@shared/models/docking-framework.model';
import type {
  Layout,
  LayoutInfo,
  PapiDockLayout,
  SavedTabInfo,
  WebViewTabProps,
} from '@shared/models/docking-framework.model';
import {
  SCRIPTURE_EDITOR_WEBVIEW_TYPE,
  type SavedWebViewDefinition,
  type WebViewDefinition,
} from '@shared/models/web-view.model';
import {
  EVENT_NAME_ON_DID_CLOSE_WEB_VIEW,
  EVENT_NAME_ON_DID_OPEN_WEB_VIEW,
  EVENT_NAME_ON_DID_UPDATE_WEB_VIEW,
} from '@shared/services/web-view.service-model';
import { SAVE_WINDOW_LAYOUT_REQUEST_TYPE } from '@shared/data/window-layout-persistence.model';
import { serialize } from 'platform-bible-utils';

// The service shard logs through the shared logger, which warns on every call when it cannot tell
// which process it is running in
globalThis.processType = ProcessType.Renderer;

// Matches the real default-layout-supplement.json's anchor (platformScriptureEditor.bibleTexts) so
// the same mocked supplement entry can anchor onto both the window-scoping suite's synthetic layout
// and the handleSwitchToSimpleMode suite's `bible-texts-tab` fixture below.
const ANCHOR_WEB_VIEW_TYPE = 'platformScriptureEditor.bibleTexts';
const SUPPLEMENT_TAB_ID = 'supplement-tab';
/**
 * The setting the mocked supplement entry is gated on. A supplement entry without one is enabled
 * unconditionally, which would leave the flag-off branch of the load unreachable from this file,
 * and the flag read itself unobservable.
 */
const SUPPLEMENT_FLAG_SETTING = 'test.isSupplementEnabled';

const mocks = vi.hoisted(() => ({
  networkRequest: vi.fn(),
  bufferedEmitters: new Map<string, { emit: ReturnType<typeof vi.fn> }>(),
}));

// The supplement is product-specific data; supply our own so these tests describe the merge
// behavior rather than whichever tabs the shipped file happens to contain. Gated behind
// `flagSetting` (not omitted) so the enabled/disabled merge tests below exercise the real
// filter-then-merge behavior rather than an entry that's unconditionally included.
vi.mock('@renderer/components/docking/default-layout-supplement.json', () => ({
  default: {
    tabs: [
      {
        anchorWebViewType: ANCHOR_WEB_VIEW_TYPE,
        flagSetting: SUPPLEMENT_FLAG_SETTING,
        tab: {
          id: SUPPLEMENT_TAB_ID,
          tabType: TAB_TYPE_WEBVIEW,
          data: {
            webViewType: 'test.supplement',
            id: SUPPLEMENT_TAB_ID,
            contentType: 'react',
            state: {},
          },
        },
      },
    ],
  },
}));

// web-view.service-shard.ts creates buffered network event emitters and network-backed events at
// module load (`getNetworkEvent`, `createBufferedNetworkEventEmitter`). Stub the network layer so
// importing the module never tries to talk to a real websocket. `getNetworkEvent` is a controllable
// fake (not a bare no-op): most subscribers (e.g. the tabs-resolved tracker) never need their
// callback invoked, but the Simple-mode project-cache subscription tests below need to fire a
// specific event by name to simulate a webview open/update.
const { getNetworkEventMock, emitNetworkEvent, clearNetworkEventHandlers } = vi.hoisted(() => {
  type Handler = (event: unknown) => void;
  const handlersByEventName = new Map<string, Set<Handler>>();
  return {
    getNetworkEventMock: vi.fn((eventName: string) => (callback: Handler) => {
      let handlers = handlersByEventName.get(eventName);
      if (!handlers) {
        handlers = new Set();
        handlersByEventName.set(eventName, handlers);
      }
      handlers.add(callback);
      return () => handlers?.delete(callback) ?? false;
    }),
    emitNetworkEvent: (eventName: string, event: unknown) => {
      handlersByEventName.get(eventName)?.forEach((handler) => handler(event));
    },
    clearNetworkEventHandlers: () => handlersByEventName.clear(),
  };
});
vi.mock('@shared/services/network.service', () => ({
  createBufferedNetworkEventEmitter: (eventName: string) => {
    const emitter = { emit: vi.fn(), dispose: vi.fn() };
    mocks.bufferedEmitters.set(eventName, emitter);
    return emitter;
  },
  getNetworkEvent: getNetworkEventMock,
  request: mocks.networkRequest,
}));

vi.mock('@shared/services/logger.service', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('@shared/services/network-object.service', () => ({
  networkObjectService: { set: vi.fn() },
}));
const { getWebViewProviderMock } = vi.hoisted(() => ({ getWebViewProviderMock: vi.fn() }));
vi.mock('@shared/services/web-view-provider.service', () => ({
  webViewProviderService: { getWebViewProvider: getWebViewProviderMock },
}));

// theme.service.ts calls `window.matchMedia` at module load to seed its dark-mode default, which
// jsdom does not implement. Stub the whole module — none of the functions under test read the
// theme, except `trackSimpleEditorReplaceTab`'s coverage, which drives `openOrReloadWebView` far
// enough to need a minimal-but-real-shaped theme object.
vi.mock('@renderer/services/theme.service', () => ({
  localThemeService: {
    getCurrentThemeSync: vi.fn(() => ({ id: 'test-theme', cssVariables: {} })),
  },
}));
vi.mock('@renderer/services/web-view-state.service', () => ({
  deleteFullWebViewStateById: vi.fn(),
  getFullWebViewStateById: vi.fn(),
  setFullWebViewStateById: vi.fn(),
}));

// Stubbed whole: content-zoom wiring is covered below by the 'content zoom wiring' suite, which
// asserts on these mocks directly rather than exercising the real service's settings/memory logic
// (covered separately by that service's own test file).
const {
  getInitialContentZoomForWebViewMock,
  adjustContentZoomMock,
  resetContentZoomMock,
  setContentZoomAreasMock,
  setContentZoomActiveAreaMock,
} = vi.hoisted(() => ({
  getInitialContentZoomForWebViewMock: vi.fn(async () => ({
    defaultZoom: 1.3,
    levels: { main: 1.2, footnotes: 0.9 },
  })),
  adjustContentZoomMock: vi.fn(async () => undefined),
  resetContentZoomMock: vi.fn(async () => undefined),
  setContentZoomAreasMock: vi.fn(),
  setContentZoomActiveAreaMock: vi.fn(),
}));
vi.mock('@renderer/services/web-view-content-zoom.service', () => ({
  getInitialContentZoomForWebView: getInitialContentZoomForWebViewMock,
  adjustContentZoom: adjustContentZoomMock,
  resetContentZoom: resetContentZoomMock,
  setContentZoomAreas: setContentZoomAreasMock,
  setContentZoomActiveArea: setContentZoomActiveAreaMock,
}));

// The real guard locks this jsdom window's `Error` and `Document.prototype` and refuses a second
// install; see "The renderer's `createElement` guard" in Security-Guide.md
vi.mock('@renderer/services/renderer-create-element-guard.util', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@renderer/services/renderer-create-element-guard.util')
  >()),
  installCreateElementGuard: vi.fn(() => ({ rendererBundleFileName: '' })),
}));

// The host only needs the `TAB_TYPE_SETTINGS_TAB` string constant from this component file, but
// the real file transitively imports the entire `papi-frontend.service` service graph (dozens of
// unrelated services). Stub it directly rather than mocking that whole graph.
vi.mock('@renderer/components/settings-tabs/settings-tab.component', () => ({
  TAB_TYPE_SETTINGS_TAB: 'settings-tab',
}));
vi.mock('@renderer/services/usersnap.service', () => ({
  closeOpenUsersnapForm: vi.fn(),
  isUsersnapFormCurrentlyOpen: vi.fn(),
  openUsersnapForm: vi.fn(),
}));

const { settingsGetMock, settingsSubscribeMock } = vi.hoisted(() => ({
  // Typed broadly (not narrowed to the default implementation's `'simple' | false`) so tests can
  // also mock other settings keys (e.g. default-layout-supplement flag settings) returning `true`.
  settingsGetMock: vi.fn(
    async (key: string): Promise<string | boolean> =>
      key === 'platform.interfaceMode' ? 'simple' : false,
  ),
  // Typed explicitly (not inferred from the default zero-arg implementation) so tests can also
  // replace the implementation with one that reads its `key`/`callback` arguments (e.g. the
  // interface-mode subscription tests below, which capture `callback` to drive mode changes).
  settingsSubscribeMock: vi.fn<
    (
      key: string,
      callback: (newSetting: unknown) => Promise<void>,
    ) => Promise<() => Promise<boolean>>
  >(async () => async () => true),
}));
vi.mock('@shared/services/settings.service', () => ({
  settingsService: { get: settingsGetMock, subscribe: settingsSubscribeMock },
}));

const { getMetadataForProjectMock } = vi.hoisted(() => ({
  getMetadataForProjectMock: vi.fn(),
}));
vi.mock('@shared/services/project-lookup.service', () => ({
  projectLookupService: { getMetadataForProject: getMetadataForProjectMock },
}));

const { dataProviderGetMock } = vi.hoisted(() => ({ dataProviderGetMock: vi.fn() }));
vi.mock('@shared/services/data-provider.service', () => ({
  dataProviderService: { get: dataProviderGetMock },
}));

const { sendCommandMock } = vi.hoisted(() => ({ sendCommandMock: vi.fn() }));
vi.mock('@shared/services/command.service', () => ({
  registerCommand: vi.fn(async () => async () => true),
  sendCommand: sendCommandMock,
}));

// Spies on the real `newNonce` (rather than replacing it) so minted nonces stay realistic random
// strings, while letting the `isWebViewNonceCorrect` tests below assert on call count — the
// behavior under test is whether *checking* a nonce ever mints one as a side effect.
const { newNonceMock } = vi.hoisted(() => ({ newNonceMock: vi.fn() }));
vi.mock('@shared/utils/util', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@shared/utils/util')>();
  newNonceMock.mockImplementation(actual.newNonce);
  return { ...actual, newNonce: newNonceMock };
});

// Spies on the real `startWorkspaceUpdate` (rather than replacing it) so the many tests that assert
// on real overlay state via `getWorkspaceUpdating()` keep working unchanged; only the one test that
// needs `startWorkspaceUpdate` itself to throw overrides this with `mockImplementationOnce`.
const { startWorkspaceUpdateMock } = vi.hoisted(() => ({ startWorkspaceUpdateMock: vi.fn() }));
vi.mock('@renderer/services/workspace-updating-store', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@renderer/services/workspace-updating-store')>();
  startWorkspaceUpdateMock.mockImplementation(actual.startWorkspaceUpdate);
  return { ...actual, startWorkspaceUpdate: startWorkspaceUpdateMock };
});

// Capturing `buildSimpleLayoutForProject`'s `projectId` argument is the primary assertion point
// below. `VISIBLE_SIMPLE_LAYOUT_TAB_IDS` is mocked to `[]` so the (real, separately-tested)
// tabs-resolved tracker resolves immediately instead of waiting on webview open/update events that
// never fire in this test. The dockbox includes a `platformScriptureEditor.bibleTexts` tab,
// matching `ANCHOR_WEB_VIEW_TYPE` above, so the real (unmocked) default-layout-supplement merge
// logic has a matching anchor to attach the mocked supplement's `SUPPLEMENT_TAB_ID` tab to (see the
// merge tests below) - the merge/filter logic itself is real production code, only the
// supplement's own content is mocked.
const {
  applyProjectIdToTabsMock,
  buildSimpleLayoutForProjectMock,
  simpleLayoutEditorTabIdMock,
  visibleSimpleLayoutTabIdsMock,
} = vi.hoisted(() => {
  // Mutable (not a frozen empty array) so individual tests can populate
  // `visibleSimpleLayoutTabIdsMock` to exercise logic keyed off real Simple-mode tab ids, while
  // defaulting to empty for every other test (matching real `VISIBLE_SIMPLE_LAYOUT_TAB_IDS`'s
  // shape without needing to know its actual values). Declared as its own explicitly-typed
  // variable (rather than an inline `[] as string[]`) so the array's element type doesn't need a
  // type assertion.
  const visibleSimpleLayoutTabIds: string[] = [];
  return {
    // Identity stand-in for the projectId bake. What matters at this seam is only that the shard
    // routes the *merged* layout through it; what the bake writes is covered directly by
    // `simple-layout.builder.test.ts`.
    applyProjectIdToTabsMock: vi.fn<(layout: unknown, projectId: string) => unknown>(
      (layout) => layout,
    ),
    // Real `buildSimpleLayoutForProject` returns `{ layout, mintedIds }`; the mock's `mintedIds`
    // maps `SIMPLE_LAYOUT_EDITOR_TAB_ID_MOCK` (the fixture's stand-in for the baked slot id) to the
    // one live tab id this fixture's layout actually carries, so `trackFreshSimpleEditorTabId` and
    // the `VISIBLE_SIMPLE_LAYOUT_TAB_IDS` translation in production code have something real to
    // resolve against.
    buildSimpleLayoutForProjectMock: vi.fn((projectId: string) => ({
      layout: {
        dockbox: {
          mode: 'horizontal' as const,
          children: [
            {
              mode: 'vertical' as const,
              children: [
                {
                  tabs: [
                    {
                      id: 'bible-texts-tab',
                      // `tabType` because the real builder deep-clones `simpleLayout`, whose every
                      // tab carries it — and the supplement merge reads it to tell a web view tab
                      // from one that merely names a type
                      tabType: TAB_TYPE_WEBVIEW,
                      data: { webViewType: 'platformScriptureEditor.bibleTexts' },
                    },
                  ],
                },
              ],
            },
          ],
        },
        builtForProjectId: projectId,
      },
      mintedIds: new Map([['simple-layout-editor-tab-id-mock', 'bible-texts-tab']]),
    })),
    simpleLayoutEditorTabIdMock: 'simple-layout-editor-tab-id-mock',
    visibleSimpleLayoutTabIdsMock: visibleSimpleLayoutTabIds,
  };
});
vi.mock('@renderer/components/docking/simple-layout.builder', () => ({
  applyProjectIdToTabs: applyProjectIdToTabsMock,
  buildSimpleLayoutForProject: buildSimpleLayoutForProjectMock,
  SIMPLE_LAYOUT_EDITOR_TAB_ID: simpleLayoutEditorTabIdMock,
  VISIBLE_SIMPLE_LAYOUT_TAB_IDS: visibleSimpleLayoutTabIdsMock,
}));

// `LayoutInfo` is deliberately opaque in the shared model, so building a layout fixture and reading
// tab ids back out of one both have to cross that boundary.
/* eslint-disable no-type-assertion/no-type-assertion */

/** Layout with one panel holding a web view of the type the supplement entry anchors to */
function layoutWithAnchor(extraTabs: SavedTabInfo[] = []): LayoutInfo {
  return {
    dockbox: {
      mode: 'horizontal',
      children: [
        {
          tabs: [
            {
              id: 'anchor-tab',
              tabType: TAB_TYPE_WEBVIEW,
              data: { id: 'anchor-tab', webViewType: ANCHOR_WEB_VIEW_TYPE, state: {} },
            },
            ...extraTabs,
          ],
        },
      ],
    },
  } as unknown as LayoutInfo;
}

/** Layout with one panel holding one web view tab with the given id */
function layoutWithTab(tabId: string): LayoutInfo {
  return {
    dockbox: {
      mode: 'horizontal',
      children: [
        {
          tabs: [
            {
              id: tabId,
              tabType: TAB_TYPE_WEBVIEW,
              data: { id: tabId, webViewType: 'test.type', state: {} },
            },
          ],
        },
      ],
    },
  } as unknown as LayoutInfo;
}

/** Layout with no tab anywhere — only the empty placeholder panel in the dock */
function layoutWithNoTabsAnywhere(): LayoutInfo {
  return {
    dockbox: { mode: 'horizontal', children: [{ id: '+0', tabs: [] }] },
  } as unknown as LayoutInfo;
}

/** Every tab id anywhere in a layout, in order */
function tabIdsIn(layout: LayoutInfo): string[] {
  const ids: string[] = [];
  const walk = (box: { tabs?: { id?: string }[]; children?: unknown[] }) => {
    box.tabs?.forEach((tab) => tab.id && ids.push(tab.id));
    box.children?.forEach((child) => {
      if (child && typeof child === 'object')
        walk(child as { tabs?: { id?: string }[]; children?: unknown[] });
    });
  };
  walk((layout as unknown as { dockbox: { tabs?: []; children?: [] } }).dockbox);
  return ids;
}

/**
 * Minimal stand-in for the registered dock layout. Only the pieces `loadLayout` touches are real;
 * `loadLayout` records the layout it is handed so tests can assert on the final ids.
 */
function makeDockLayout(simpleLayout: LayoutInfo) {
  const loadedLayouts: LayoutInfo[] = [];
  const dockLayout = {
    onLayoutChangeRef: { current: undefined },
    loadLayout: (layout: LayoutInfo) => {
      loadedLayouts.push(layout);
    },
    getAllWebViewDefinitions: () => [],
    getWebViewDefinition: () => undefined,
    simpleLayout,
    testLayout: simpleLayout,
  } as unknown as PapiDockLayout;
  return { dockLayout, loadedLayouts };
}

/** Register a dock layout and wait for the fire-and-forget initial `loadLayout` to land */
async function registerWindow(simpleLayout: LayoutInfo) {
  const { registerDockLayout } = await import('@renderer/services/web-view.service-shard');
  const { dockLayout, loadedLayouts } = makeDockLayout(simpleLayout);
  registerDockLayout(dockLayout);
  await vi.waitFor(() => expect(loadedLayouts.length).toBeGreaterThan(0));
  return { dockLayout, loadedLayouts };
}

/**
 * A dock layout stand-in that also records `addWebViewToDock` calls, so a test can observe
 * `reportDockEmptied` actually opening Home as a tab rather than just the `windowLayout:emptied`
 * request going out.
 *
 * `vi.spyOn` on this module's own `openWebView` export was tried first (the harness's usual way to
 * observe a web view open), but it does not see calls `reportDockEmptied` makes internally: Vitest
 * only redirects a same-module caller to a spied export for some export forms, and it does not do
 * so here — confirmed with a minimal caller/callee repro in this same test environment. Standing up
 * the real path (as "a failed dock add rolls back what the open already did" below already does for
 * the failure case) is the reliable alternative.
 */
function makeDockLayoutThatTracksAdds(simpleLayout: LayoutInfo) {
  const loadedLayouts: LayoutInfo[] = [];
  const addWebViewToDockCalls: WebViewTabProps[] = [];
  const dockLayout = {
    onLayoutChangeRef: { current: undefined },
    loadLayout: (layout: LayoutInfo) => {
      loadedLayouts.push(layout);
    },
    getAllWebViewDefinitions: () => [],
    addWebViewToDock: (webView: WebViewTabProps, layout: Layout) => {
      addWebViewToDockCalls.push(webView);
      return layout;
    },
    simpleLayout,
    testLayout: simpleLayout,
  } as unknown as PapiDockLayout;
  return { dockLayout, loadedLayouts, addWebViewToDockCalls };
}

/**
 * A dock layout stand-in that tracks whether the one web view `initialLayout` carries is present,
 * following it under whatever id it is most recently loaded with — including a freshly minted one,
 * if `initialLayout` is loaded as a baked default (see `mint-web-view-ids.util.ts`), since the id a
 * caller sees before that load cannot be known in advance. The same shape a real dock takes, where
 * `loadLayout` replaces the dock's whole contents and later lookups reflect that. Modeled on
 * `makeDockLayoutThatTracksAdds` rather than extending `makeDockLayout`, so no existing test's
 * behavior shifts.
 */
function makeDockLayoutTrackingOneWebView(initialLayout: LayoutInfo) {
  const loadedLayouts: LayoutInfo[] = [];
  const removeTabFromDockCalls: string[] = [];
  let currentWebViewId: string | undefined = tabIdsIn(initialLayout)[0];
  const webViewDefinitionFor = (id: string) =>
    ({
      id,
      webViewType: 'test.type',
      contentType: 'html',
      content: '<p>captured</p>',
      state: {},
      // This stand-in only carries the fields the code under test reads.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
    }) as unknown as WebViewTabProps;
  const dockLayout = {
    onLayoutChangeRef: { current: undefined },
    loadLayout: (layout: LayoutInfo) => {
      loadedLayouts.push(layout);
      [currentWebViewId] = tabIdsIn(layout);
    },
    getAllWebViewDefinitions: () =>
      currentWebViewId ? [webViewDefinitionFor(currentWebViewId)] : [],
    getWebViewDefinition: (id: string) =>
      currentWebViewId === id ? webViewDefinitionFor(id) : undefined,
    removeTabFromDock: (id: string) => {
      removeTabFromDockCalls.push(id);
    },
    simpleLayout: initialLayout,
    testLayout: initialLayout,
    // This stand-in only carries the fields the code under test reads.
    // eslint-disable-next-line no-type-assertion/no-type-assertion
  } as unknown as PapiDockLayout;
  return {
    dockLayout,
    loadedLayouts,
    removeTabFromDockCalls,
    getCurrentWebViewId: () => currentWebViewId,
  };
}

/** Wire up a web view provider and theme so `openWebView`'s dock-add path can run to completion */
async function primeWebViewOpenPath() {
  const module = await import('@renderer/services/web-view.service-shard');
  const { localThemeService } = await import('@renderer/services/theme.service');
  // Configure the provider through the hoisted mock the module-level `vi.mock` factory installed,
  // rather than assigning over `webViewProviderService.getWebViewProvider`. `vi.resetModules()` does
  // not re-run mock factories, so the mocked service object — and any property assigned onto it —
  // outlives every test in this file: an assignment here would silently detach
  // `getWebViewProviderMock` for the rest of the run, leaving later tests that configure or assert
  // on it wired to nothing.
  getWebViewProviderMock.mockImplementation(async () => ({
    getWebView: async (saved: { id: string; webViewType: string }) => ({
      id: saved.id,
      webViewType: saved.webViewType,
      contentType: 'html',
      content: '<p>Home</p>',
      state: {},
    }),
  }));
  // `localThemeService` is mocked as `{}`; attaching a stub method to it needs a type assertion
  // because the plain-object mock type doesn't model it. Same reasoning as "a failed dock add rolls
  // back what the open already did" below.
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  (localThemeService as { getCurrentThemeSync?: unknown }).getCurrentThemeSync = vi.fn(() => ({
    cssVariables: {},
  }));
  await module.startWebViewServiceShard();
  return module;
}

/**
 * The shard object this window registered, as the main process's router calls it. Only the members
 * a test reaches for are named; the shard's own type carries the rest.
 */
async function registeredShard() {
  const { networkObjectService } = await import('@shared/services/network-object.service');
  const set = networkObjectService.set as unknown as ReturnType<typeof vi.fn>;
  const lastSetCall = set.mock.calls[set.mock.calls.length - 1];
  return lastSetCall[1] as {
    hasContentArrivedSinceEmptyReport: () => Promise<boolean>;
    openSettingsTab: (projectIdToLimitSettings?: string) => Promise<unknown>;
    openWebView: (webViewType: string) => Promise<string | undefined>;
    adoptWebView: (savedWebViewDefinition: unknown) => Promise<string | undefined>;
    captureAndCloseWebView: (webViewId: string) => Promise<unknown>;
    adjustContentZoom: (
      webViewId: string | undefined,
      deltaSteps: number,
      areaId?: string,
    ) => Promise<void>;
    resetContentZoom: (webViewId: string | undefined, areaId?: string) => Promise<void>;
  };
}

/** Register a dock layout and return the layout the initial load landed on */
async function loadLayoutInWindow(simpleLayout: LayoutInfo) {
  const { loadedLayouts } = await registerWindow(simpleLayout);
  return loadedLayouts[loadedLayouts.length - 1];
}

/**
 * Answer `windowLayout:get` with the given response and `windowLayout:emptied` with `open-home`;
 * every other request resolves undefined.
 *
 * The emptied answer matters even for tests that are not about emptiness: several of them load a
 * layout with no tabs in it, and a report the shard cannot read an action out of is a failed
 * attempt — which puts the report into a retry loop that runs for seconds, fire-and-forget, past
 * the end of the test that started it.
 *
 * `open-home` is what the main process actually answers for the windows these tests stand up — a
 * window that reports itself born empty, or is the last one standing when its report is decided.
 * `closing` is reached by a window emptied by removal while other windows remain, whichever window
 * that is: windows are equal siblings and no window is exempt by being the first or the one whose
 * layout is persisted as main. So a test that wants `closing` has to ask for it — answering it here
 * would latch every window as closing and make each later dock operation throw.
 */
function respondToGetLayout(response: unknown) {
  mocks.networkRequest.mockImplementation(async (requestType: string) => {
    if (requestType === 'windowLayout:get') return response;
    if (requestType === 'windowLayout:emptied') return { action: 'open-home' };
    return undefined;
  });
}

/**
 * Hold every `windowLayout:get` open the way a slow main process would, so a test can act while a
 * load is mid-flight. Returns a function that answers the request made so far.
 */
function holdGetLayout() {
  let answer: ((response: unknown) => void) | undefined;
  mocks.networkRequest.mockImplementation(async (requestType: string) => {
    if (requestType !== 'windowLayout:get') return undefined;
    return new Promise((resolve) => {
      answer = resolve;
    });
  });
  return {
    hasRequest: () => answer !== undefined,
    answerWith: (response: unknown) => {
      if (!answer) throw new Error('the saved-layout request was never made');
      answer(response);
    },
  };
}

/** All `windowLayout:save` pushes made so far, as [windowId, layout] pairs */
function layoutPushes() {
  return mocks.networkRequest.mock.calls
    .filter(([requestType]) => requestType === 'windowLayout:save')
    .map(([, windowId, layout]) => [windowId, layout]);
}

// Starting the shard deletes `globalThis.open` so web views cannot make popups. That is a one-way
// change to the real `window`, which these tests share across every re-import — and the module
// aliases `window.open` while it is being evaluated, so the second import after a start would throw
// on a `window` the first one had already stripped.
const openWindow = globalThis.open;

beforeEach(() => {
  vi.clearAllMocks();
  vi.resetModules();
  mocks.bufferedEmitters.clear();
  globalThis.open = openWindow;
  localStorage.clear();
  globalThis.windowId = '2';
  respondToGetLayout({ kind: 'empty' });
  // vi.clearAllMocks() above clears call history but not a prior test's mockImplementation, so
  // without a fresh one here a describe that never sets its own `platform.getWindows` answer would
  // run against whatever an earlier describe left behind — including a window id that no longer
  // matches globalThis.windowId, which reads as this window not being the primary. Derived from
  // whatever window id the test is running as, so it cannot fight a test that chooses its own.
  sendCommandMock.mockReset();
  sendCommandMock.mockImplementation(async (command: string) =>
    command === 'platform.getWindows'
      ? [{ windowId: globalThis.windowId, label: '', isMain: true }]
      : undefined,
  );
});

describe('loadLayout mints fresh web view ids for a baked-default layout', () => {
  beforeEach(() => {
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? 'simple' : true,
    );
  });

  test('mints a fresh id for a tab in the shared baked layout', async () => {
    const loaded = await loadLayoutInWindow(layoutWithAnchor());

    expect(tabIdsIn(loaded)).not.toContain('anchor-tab');
  });

  test('mints the supplement tab a fresh id too, merged in after the base layout is minted', async () => {
    const loaded = await loadLayoutInWindow(layoutWithAnchor());

    // Reusing the baked id verbatim would let two windows' copies of this supplement tab collide
    // on the same id
    expect(tabIdsIn(loaded)).not.toContain(SUPPLEMENT_TAB_ID);
  });

  test('gives two windows different minted ids for the very same shared layout object', async () => {
    const sharedLayout = layoutWithAnchor();

    globalThis.windowId = '1';
    const inWindow1 = tabIdsIn(await loadLayoutInWindow(sharedLayout));
    vi.resetModules();
    globalThis.windowId = '2';
    const inWindow2 = tabIdsIn(await loadLayoutInWindow(sharedLayout));

    inWindow1.forEach((id) => expect(inWindow2).not.toContain(id));
  });

  test('keeps a supplement tab’s id and its data id in agreement', async () => {
    const loaded = await loadLayoutInWindow(layoutWithAnchor());

    const { dockbox } = loaded as unknown as { dockbox: { children: { tabs: SavedTabInfo[] }[] } };
    const supplementTab = dockbox.children[0].tabs.find(
      (tab) =>
        (tab.data as { webViewType?: string } | undefined)?.webViewType === 'test.supplement',
    );
    expect(supplementTab?.id).toBeDefined();
    expect((supplementTab?.data as { id: string }).id).toBe(supplementTab?.id);
  });

  test('does not re-mint or duplicate a supplement tab a persisted layout already carries', async () => {
    // Power mode restores a genuinely persisted layout as-is (see `getPersistedLayout`'s
    // `isBakedDefault: false`) — its ids, including a previously-minted supplement tab's, pass
    // through untouched, and the merge recognizes the tab by webViewType so it is never duplicated.
    const previouslyMintedSupplementTab: SavedTabInfo = {
      id: 'previously-minted-supplement-id',
      tabType: TAB_TYPE_WEBVIEW,
      data: { id: 'previously-minted-supplement-id', webViewType: 'test.supplement', state: {} },
    } as unknown as SavedTabInfo;
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? 'power' : true,
    );
    respondToGetLayout({
      kind: 'entry',
      layout: layoutWithAnchor([previouslyMintedSupplementTab]),
    });

    const loaded = await loadLayoutInWindow(layoutWithAnchor());

    expect(tabIdsIn(loaded).filter((id) => id === 'previously-minted-supplement-id')).toEqual([
      'previously-minted-supplement-id',
    ]);
  });
});

/**
 * Minimal fake dock layout, cast to `PapiDockLayout` — replicating every member of that large
 * interface just for a test double would be significantly worse than one justified cast (mirrors
 * the LayoutInfo/LayoutBase casts already used at this same boundary in the host file).
 */
function createFakeDockLayout(simpleLayoutOverride?: LayoutInfo): PapiDockLayout {
  const fake = {
    onLayoutChangeRef: { current: undefined },
    loadLayout: vi.fn(),
    findFirstWebViewDefinitionByType: vi.fn(() => undefined),
    addTabToDock: vi.fn(),
    addWebViewToDock: vi.fn(),
    removeTabFromDock: vi.fn(),
    floatTabById: vi.fn(),
    getAllWebViewDefinitions: vi.fn(() => []),
    getWebViewDefinition: vi.fn(() => undefined),
    updateTabPartial: vi.fn(),
    updateWebViewDefinition: vi.fn(),
    getTabInfoByDirectionFromTab: vi.fn(),
    getTabInfoByElement: vi.fn(),
    getTabInfoById: vi.fn(),
    focusTab: vi.fn(),
    testLayout: { dockbox: { mode: 'horizontal' as const, children: [] } },
    simpleLayout: simpleLayoutOverride ?? {
      dockbox: { mode: 'horizontal' as const, children: [] },
    },
  };
  // See the function-level comment above: casting a partial fake to the full interface is the
  // deliberate choice here, not an oversight.
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  return fake as unknown as PapiDockLayout;
}

async function importHost() {
  return import('@renderer/services/web-view.service-shard');
}

// Every import of the shard after `vi.resetModules()` starts its own dock layout `AsyncVariable`,
// and so does unregistering one. Each rejects after a 10-second timeout if no dock layout registers,
// and most tests never register one (or unregister it and never register again). Nothing awaits
// that rejection, so it would surface as an unhandled error in whichever test is running 10 seconds
// later, failing the run whenever this file takes longer than that, as it does on slow CI runners.
// Handling the variable of the instance the test ends with keeps it quiet. In a test that never
// imported the shard, this import evaluates a fresh instance only so its timeout is handled as well.
// This reaches only the instance in the module registry when the test ends: a test that calls
// `vi.resetModules()` partway through must register a dock layout on each earlier instance, or
// catch that instance's `getDockLayout()` itself.
afterEach(async () => {
  const host = await importHost();
  host.getDockLayout().catch(() => {
    // The rejection only reports that no dock layout registered, which is expected in a test.
  });
});

// File-wide, not per-describe: several describes register a dock layout (which subscribes to
// webview open/update events for the last-opened-project cache), and few of them ever call the
// returned unregister function. Without this, a still-subscribed handler from an earlier test
// would keep firing (and writing to the real localStorage-backed cache) when a later test emits an
// event, independent of which describe block either test lives in.
afterEach(() => {
  clearNetworkEventHandlers();
});

describe('handleSwitchToSimpleMode', () => {
  beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
    settingsGetMock.mockReset();
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? 'simple' : false,
    );
    settingsSubscribeMock.mockReset();
    settingsSubscribeMock.mockImplementation(async () => async () => true);
    getMetadataForProjectMock.mockReset();
    // Absent isPublished means "not published" (see project-metadata.model.ts), so the default
    // fixture is a normal, cacheable project unless a test overrides it.
    getMetadataForProjectMock.mockResolvedValue({});
    dataProviderGetMock.mockReset();
    dataProviderGetMock.mockResolvedValue(undefined);
    sendCommandMock.mockReset();
    // A real one-window answer for `platform.getWindows`, so the whole suite reaches the switch by
    // the ordinary route. Answering `undefined` made every test here arrive through a TypeError the
    // gate's catch swallowed: the switch ran only because the question had failed, and the suite
    // could not tell that from the question being answered.
    sendCommandMock.mockImplementation(async (command: string) =>
      command === 'platform.getWindows' ? [{ windowId: '1', label: '', isMain: true }] : undefined,
    );
    globalThis.windowId = '1';
    buildSimpleLayoutForProjectMock.mockClear();
    visibleSimpleLayoutTabIdsMock.length = 0;
  });

  afterEach(() => {
    localStorage.clear();
  });

  /** Answer `platform.getWindows` with these summaries, and this window's own id */
  function setWindowsAndThisWindow(
    windows: { windowId: string; label: string; isMain: boolean }[],
    thisWindowId: string,
  ) {
    globalThis.windowId = thisWindowId;
    sendCommandMock.mockImplementation(async (command: string) =>
      command === 'platform.getWindows' ? windows : undefined,
    );
  }

  /**
   * Runs a switch whose lookup hangs, on fake timers advanced just past the cold-start bound plus
   * the two paint waits around it, so the bound is what ends the switch rather than a real wait.
   */
  async function switchToSimpleModePastTheColdStartBound(
    host: Awaited<ReturnType<typeof importHost>>,
  ): Promise<void> {
    vi.useFakeTimers();
    try {
      const switching = host.handleSwitchToSimpleMode();
      await vi.advanceTimersByTimeAsync(
        host.COLD_START_LOOKUP_TIMEOUT_MS + 2 * host.PAINT_WAIT_TIMEOUT_MS,
      );
      await switching;
    } finally {
      vi.useRealTimers();
    }
  }

  it('a window that is not the primary does no switch work at all', async () => {
    // Main closes this window as part of the same switch, and the switch writes state shared by
    // every window — a send/receive, the shared layout apply, the recently-opened record, and a
    // browser-storage cache under one key for all windows. Running it here duplicates all four.
    setWindowsAndThisWindow(
      [
        { windowId: '1', label: '', isMain: true },
        { windowId: '2', label: '', isMain: false },
      ],
      '2',
    );
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject, getLastOpenedProject } = await import(
      '@renderer/services/last-opened-project-cache'
    );
    setLastOpenedProject({ id: 'proj-cached' });
    buildSimpleLayoutForProjectMock.mockClear();

    await host.handleSwitchToSimpleMode();

    // The three things the switch would otherwise do, each of which is shared by every window:
    // build and load a project-bound layout, finalize the project switch, and write the
    // application-wide last-opened cache
    expect(buildSimpleLayoutForProjectMock).not.toHaveBeenCalled();
    expect(sendCommandMock).not.toHaveBeenCalledWith(
      'platformScriptureEditor.finalizeProjectSwitch',
      expect.anything(),
    );
    expect(getLastOpenedProject()?.id).toBe('proj-cached');
  });

  it('the primary window runs the switch', async () => {
    setWindowsAndThisWindow([{ windowId: '1', label: '', isMain: true }], '1');
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-cached' });
    buildSimpleLayoutForProjectMock.mockClear();

    await host.handleSwitchToSimpleMode();

    expect(buildSimpleLayoutForProjectMock).toHaveBeenCalledWith('proj-cached');
  });

  it('a window missing from the list does no switch work', async () => {
    // Main records a window as closing just before it closes it, and the window list leaves out
    // windows already recorded that way — so an absent id means this window is on its way out
    setWindowsAndThisWindow([{ windowId: '1', label: '', isMain: true }], '2');
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-cached' });
    buildSimpleLayoutForProjectMock.mockClear();

    await host.handleSwitchToSimpleMode();

    expect(buildSimpleLayoutForProjectMock).not.toHaveBeenCalled();
  });

  it('a question that cannot be answered runs the switch rather than refusing it', async () => {
    globalThis.windowId = '2';
    sendCommandMock.mockImplementation(async (command: string) => {
      if (command === 'platform.getWindows') throw new Error('no answer');
      return undefined;
    });
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-cached' });
    buildSimpleLayoutForProjectMock.mockClear();

    await host.handleSwitchToSimpleMode();

    expect(buildSimpleLayoutForProjectMock).toHaveBeenCalledWith('proj-cached');
  });

  it('a window with no id of its own fails the switch rather than quietly running it here', async () => {
    // Unlike the question genuinely going unanswered above, a missing window id is this window's
    // own precondition failing before it ever asks anything — not a case the primary-window
    // question's own fail-open concession covers.
    globalThis.windowId = undefined;
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-cached' });
    buildSimpleLayoutForProjectMock.mockClear();

    await host.handleSwitchToSimpleMode();

    const { logger } = await import('@shared/services/logger.service');
    expect(buildSimpleLayoutForProjectMock).not.toHaveBeenCalled();
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('Switching to Simple mode failed unexpectedly'),
    );
  });

  it('a list naming no primary at all stands the window down', async () => {
    // Fail closed. A list with no primary means the primary is absent from it — given up on, or
    // already recorded as closing — not that this window is it. Inferring otherwise let every
    // secondary run the switch at once, duplicating the shared writes and putting the fixed
    // simple-mode tab ids in several windows together.
    setWindowsAndThisWindow(
      [
        { windowId: '2', label: '', isMain: false },
        { windowId: '3', label: '', isMain: false },
      ],
      '2',
    );
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-cached' });
    buildSimpleLayoutForProjectMock.mockClear();

    await host.handleSwitchToSimpleMode();

    expect(buildSimpleLayoutForProjectMock).not.toHaveBeenCalled();
  });

  it('fast path: builds the layout for the cached project id', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-cached' });

    await host.handleSwitchToSimpleMode();

    expect(buildSimpleLayoutForProjectMock).toHaveBeenCalledWith('proj-cached');
    expect(fakeDockLayout.loadLayout).toHaveBeenCalledWith(
      expect.objectContaining({ builtForProjectId: 'proj-cached' }),
    );
    // The fast path must never fall through to the slow-path recents *lookup*
    // (getMostRecentProjectId's getRecentProjects call) - proven by the cached id reaching
    // buildSimpleLayoutForProject directly above. dataProviderGetMock is legitimately still called
    // with this same id post-switch, for the unrelated recordProjectOpened side effect (see the
    // dedicated tests for that behavior below). Nor is the cached id looked up again: only a
    // project whose lookup succeeded and showed it usable is ever cached.
    expect(getMetadataForProjectMock).not.toHaveBeenCalled();
  });

  it('fast path: resolves quickly when the visible-tabs list is empty', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-visible-tabs' });
    // Leave the visible-tabs list empty (the file-wide `beforeEach` default) - the tabs-resolved
    // tracker has nothing to wait on and should resolve on the next tick rather than blocking on
    // its real timeout.

    const start = Date.now();
    await host.handleSwitchToSimpleMode();
    const elapsedMs = Date.now() - start;

    // Well under the tracker's 3s timeout - proves the switch didn't block waiting on the tracker.
    expect(elapsedMs).toBeLessThan(1000);
    const { logger } = await import('@shared/services/logger.service');
    expect(logger.warn).not.toHaveBeenCalledWith(expect.stringContaining('timed out'));
  }, 6000);

  it('fast path: warns when the visible-tabs tracker times out before every tab resolves', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-visible-tabs-timeout' });
    // Non-empty visible-tab list whose id never fires an open/update event - forces the tracker to
    // resolve via its real (production) timeout rather than immediately.
    visibleSimpleLayoutTabIdsMock.push('visible-tab-1');

    await host.handleSwitchToSimpleMode();

    const { logger } = await import('@shared/services/logger.service');
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('timed out'));
  }, 6000);

  it('fast path: resolves via a real matching webview event, not just the timeout', async () => {
    // Regression/coverage for the load-bearing assumption `runProjectBoundSimpleSwitch` depends
    // on: a tab's `id` IS its web view id, so a real webview-open event for that id actually
    // reaches and resolves the tabs-resolved tracker before its timeout. The two tests above only
    // ever use ids that never receive a matching event (proving the timeout paths); this one
    // proves the event path that makes the fast path actually fast in production.
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-visible-tab-resolves' });
    const VISIBLE_TAB_ID = 'visible-tab-real-event';
    visibleSimpleLayoutTabIdsMock.push(VISIBLE_TAB_ID);

    const switchPromise = host.handleSwitchToSimpleMode();
    let settled = false;
    switchPromise
      .then(() => {
        settled = true;
        return undefined;
      })
      .catch(() => {
        settled = true;
      });
    // The tracker only subscribes after several awaits inside the switch (the paint wait, the
    // supplement-settings read), so the exact moment it starts listening isn't observable from
    // here. Re-emit on each retry instead of guessing the timing - duplicate events for the same
    // id are idempotent (see the tracker's own doc comment), so repeating this is safe. If event
    // delivery were broken, `settled` would never flip and this throws via `vi.waitFor`'s own
    // (much shorter than the tracker's 3s) timeout, distinguishing failure from a false pass.
    await vi.waitFor(() => {
      emitNetworkEvent(EVENT_NAME_ON_DID_OPEN_WEB_VIEW, {
        webView: {
          id: VISIBLE_TAB_ID,
          webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE,
          projectId: 'proj-visible-tab-resolves',
        },
      });
      if (!settled) throw new Error('switch has not resolved yet');
    });

    const { logger } = await import('@shared/services/logger.service');
    expect(logger.warn).not.toHaveBeenCalledWith(expect.stringContaining('timed out'));
  });

  it('slow path: resolves the most recent project and seeds the cache', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const getRecentProjects = vi.fn(async () => ['proj-recent']);
    dataProviderGetMock.mockImplementation(async (dataProviderId: string) =>
      dataProviderId === 'platformScripture.recentlyOpenedProjects'
        ? { getRecentProjects }
        : undefined,
    );

    await host.handleSwitchToSimpleMode();

    expect(buildSimpleLayoutForProjectMock).toHaveBeenCalledWith('proj-recent');

    const { getLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    expect(getLastOpenedProject()).toEqual({ id: 'proj-recent' });
  });

  it('slow path: tries the next recent candidate when the most-recent one is a published resource', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const getRecentProjects = vi.fn(async () => ['proj-resource', 'proj-editable-fallback']);
    dataProviderGetMock.mockImplementation(async (dataProviderId: string) =>
      dataProviderId === 'platformScripture.recentlyOpenedProjects'
        ? { getRecentProjects }
        : undefined,
    );
    getMetadataForProjectMock.mockImplementation(async (projectId: string) =>
      projectId === 'proj-resource' ? { isPublished: true } : {},
    );

    await host.handleSwitchToSimpleMode();

    expect(buildSimpleLayoutForProjectMock).toHaveBeenCalledWith('proj-editable-fallback');
    const { getLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    expect(getLastOpenedProject()).toEqual({ id: 'proj-editable-fallback' });
  });

  it('slow path: tries the next recent candidate when the most-recent one carries an unsupportedReason', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const getRecentProjects = vi.fn(async () => ['proj-sba', 'proj-p1']);
    dataProviderGetMock.mockImplementation(async (dataProviderId: string) =>
      dataProviderId === 'platformScripture.recentlyOpenedProjects'
        ? { getRecentProjects }
        : undefined,
    );
    getMetadataForProjectMock.mockImplementation(async (projectId: string) =>
      projectId === 'proj-sba'
        ? { unsupportedReason: '%project_unsupported_studyBibleAdditions%' }
        : {},
    );

    await host.handleSwitchToSimpleMode();

    expect(buildSimpleLayoutForProjectMock).toHaveBeenCalledWith('proj-p1');
    const { getLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    expect(getLastOpenedProject()).toEqual({ id: 'proj-p1' });
  });

  it('slow path: falls back to the bare layout when every recent candidate is a published resource, and does not cache any of them', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const getRecentProjects = vi.fn(async () => ['proj-resource-1', 'proj-resource-2']);
    dataProviderGetMock.mockImplementation(async (dataProviderId: string) =>
      dataProviderId === 'platformScripture.recentlyOpenedProjects'
        ? { getRecentProjects }
        : undefined,
    );
    getMetadataForProjectMock.mockResolvedValue({ isPublished: true });

    await host.handleSwitchToSimpleMode();

    expect(buildSimpleLayoutForProjectMock).not.toHaveBeenCalled();
    const { getLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    expect(getLastOpenedProject()).toBeUndefined();
  });

  it('slow path: checks every recent candidate concurrently, so a run of published resources ahead of an editable project cannot exhaust the cold-start bound', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    // Eight resources ahead of the one usable project. A build whose titlebar picker offered
    // resources recorded each one opened in the recents list, so a head like this can still occur.
    const resourceIds = Array.from({ length: 8 }, (_unused, index) => `proj-resource-${index}`);
    const getRecentProjects = vi.fn(async () => [...resourceIds, 'proj-editable']);
    dataProviderGetMock.mockImplementation(async (dataProviderId: string) =>
      dataProviderId === 'platformScripture.recentlyOpenedProjects'
        ? { getRecentProjects }
        : undefined,
    );
    // Concurrency is asserted directly rather than inferred from wall-clock time: every lookup
    // parks on one gate, so all nine can only be in flight at once if the walk fans them out.
    // A sequential walk reaches exactly one and this never gets past `waitFor`.
    const inFlight: string[] = [];
    let releaseLookups = () => {};
    const gate = new Promise<void>((resolve) => {
      releaseLookups = resolve;
    });
    getMetadataForProjectMock.mockImplementation(async (projectId: string) => {
      inFlight.push(projectId);
      await gate;
      return projectId === 'proj-editable' ? {} : { isPublished: true };
    });

    const switching = host.handleSwitchToSimpleMode();
    await vi.waitFor(() => expect(inFlight).toHaveLength(resourceIds.length + 1));
    releaseLookups();
    await switching;

    expect(buildSimpleLayoutForProjectMock).toHaveBeenCalledWith('proj-editable');
    const { logger } = await import('@shared/services/logger.service');
    expect(logger.warn).not.toHaveBeenCalledWith(expect.stringContaining('Timed out'));
  });

  it('slow path: opens a recent candidate whose usability lookup failed, but does not cache it', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const getRecentProjects = vi.fn(async () => ['proj-lookup-failed']);
    dataProviderGetMock.mockImplementation(async (dataProviderId: string) =>
      dataProviderId === 'platformScripture.recentlyOpenedProjects'
        ? { getRecentProjects }
        : undefined,
    );
    getMetadataForProjectMock.mockRejectedValue(new Error('PDP unreachable'));

    await host.handleSwitchToSimpleMode();

    // A failed lookup must never lock the user out of a real project, so the switch still opens
    // it. Caching it would make every later switch take it unchecked.
    expect(buildSimpleLayoutForProjectMock).toHaveBeenCalledWith('proj-lookup-failed');
    const { getLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    expect(getLastOpenedProject()).toBeUndefined();
  });

  it('slow path: falls back to the bare layout, warns, and caches nothing if resolving whether the project is usable hangs past the cold-start bound', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const getRecentProjects = vi.fn(async () => ['proj-recent-slow-usable-check']);
    dataProviderGetMock.mockImplementation(async (dataProviderId: string) =>
      dataProviderId === 'platformScripture.recentlyOpenedProjects'
        ? { getRecentProjects }
        : undefined,
    );
    // Never resolves within this test's lifetime - simulates a hung PDP-factory wait.
    getMetadataForProjectMock.mockImplementation(() => new Promise(() => {}));

    await switchToSimpleModePastTheColdStartBound(host);

    expect(buildSimpleLayoutForProjectMock).not.toHaveBeenCalled();
    const { logger } = await import('@shared/services/logger.service');
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('Timed out'));
    const { getLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    expect(getLastOpenedProject()).toBeUndefined();
  });

  it('fallback: with no cache and no resolvable recent project, skips the project-bound layout entirely and loads the bare layout instead', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    // `registerDockLayout`'s own fire-and-forget initial `loadLayout()` call would otherwise
    // dirty this spy before `handleSwitchToSimpleMode` even runs, making "loadLayout was called"
    // trivially true regardless of what the fallback path does. Wait for it to land, then clear,
    // so the assertions below prove this test's own fallback load, not the unrelated initial one.
    await vi.waitFor(() => expect(fakeDockLayout.loadLayout).toHaveBeenCalled());
    vi.mocked(fakeDockLayout.loadLayout).mockClear();
    dataProviderGetMock.mockResolvedValue(undefined);

    await host.handleSwitchToSimpleMode();

    expect(buildSimpleLayoutForProjectMock).not.toHaveBeenCalled();
    // The negative above would also hold if the switch did nothing at all - assert the positive
    // too: the fallback path actually loads the bare layout rather than leaving the dock untouched.
    expect(fakeDockLayout.loadLayout).toHaveBeenCalled();
    const { lastCall } = vi.mocked(fakeDockLayout.loadLayout).mock;
    expect(lastCall?.[0]).not.toEqual(
      expect.objectContaining({ builtForProjectId: expect.anything() }),
    );
  });

  it('slow path: warns distinctly when the recents provider itself fails, not just on a timeout', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const getRecentProjects = vi.fn(async () => {
      throw new Error('PDP unreachable');
    });
    dataProviderGetMock.mockImplementation(async (dataProviderId: string) =>
      dataProviderId === 'platformScripture.recentlyOpenedProjects'
        ? { getRecentProjects }
        : undefined,
    );

    await host.handleSwitchToSimpleMode();

    expect(buildSimpleLayoutForProjectMock).not.toHaveBeenCalled();
    const { logger } = await import('@shared/services/logger.service');
    // Same underlying `undefined` result as an empty/absent recents list, but this path is a
    // genuine failure - must be distinguishable in the logs from both silence (the fallback test
    // above) and a timeout (a different message, asserted elsewhere in this describe block).
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('Could not resolve a usable recent project'),
    );
    expect(logger.warn).not.toHaveBeenCalledWith(expect.stringContaining('Timed out'));
  }, 15000);

  it('slow path: falls back to the bare layout and warns if resolving the most recent project hangs past the cold-start bound', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    // Never resolves within this test's lifetime - simulates a hung recents-provider round trip
    // (e.g. the early-startup PDP-factory wait).
    const getRecentProjects = vi.fn(() => new Promise<string[]>(() => {}));
    dataProviderGetMock.mockImplementation(async (dataProviderId: string) =>
      dataProviderId === 'platformScripture.recentlyOpenedProjects'
        ? { getRecentProjects }
        : undefined,
    );

    await switchToSimpleModePastTheColdStartBound(host);

    expect(buildSimpleLayoutForProjectMock).not.toHaveBeenCalled();
    const { logger } = await import('@shared/services/logger.service');
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('Timed out'));
  });

  it('fast path: merges an enabled default-layout supplement entry into the project-bound layout', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    settingsGetMock.mockImplementation(async (key: string) => {
      if (key === 'platform.interfaceMode') return 'simple';
      if (key === SUPPLEMENT_FLAG_SETTING) return true;
      return false;
    });
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-supplement' });

    await host.handleSwitchToSimpleMode();

    const { lastCall } = vi.mocked(fakeDockLayout.loadLayout).mock;
    expect(lastCall).toBeDefined();
    const [loadedLayoutArg] = lastCall ?? [];
    // The loaded layout's shape is dynamic — narrow only the fields this test reads.
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    const loadedLayout = loadedLayoutArg as {
      dockbox: {
        children: { children: { tabs: { id: string; data?: { webViewType?: string } }[] }[] }[];
      };
    };
    const bibleTextsPanelTabs = loadedLayout.dockbox.children[0].children[0].tabs;
    // A merged supplement tab's `id` is freshly minted (see `mint-web-view-ids.util.ts`), so this
    // reads `webViewType` instead - the one property the merged tab keeps in common with the entry
    // that describes it.
    expect(bibleTextsPanelTabs.map((tab) => tab.data?.webViewType)).toContain('test.supplement');
  });

  it('fast path: bakes the project id into the layout after the supplement is merged in', async () => {
    // The bake has to run over the merged layout, not the pre-merge one, or the supplement tab
    // loads with no project — see `applyProjectIdToTabs`.
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    settingsGetMock.mockImplementation(async (key: string) => {
      if (key === 'platform.interfaceMode') return 'simple';
      if (key === SUPPLEMENT_FLAG_SETTING) return true;
      return false;
    });
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-supplement' });

    await host.handleSwitchToSimpleMode();

    const { lastCall } = applyProjectIdToTabsMock.mock;
    expect(lastCall).toBeDefined();
    const [bakedLayoutArg, bakedProjectId] = lastCall ?? [];
    expect(bakedProjectId).toBe('proj-supplement');
    // The layout handed to the bake must already contain the supplement tab. Its shape is dynamic —
    // narrow only the fields this test reads.
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    const bakedLayout = bakedLayoutArg as {
      dockbox: {
        children: { children: { tabs: { id: string; data?: { webViewType?: string } }[] }[] }[];
      };
    };
    // A merged supplement tab's `id` is freshly minted (see `mint-web-view-ids.util.ts`), so this
    // reads `webViewType` instead - the one property the merged tab keeps in common with the entry
    // that describes it.
    expect(
      bakedLayout.dockbox.children[0].children[0].tabs.map((tab) => tab.data?.webViewType),
    ).toContain('test.supplement');
  });

  it('fast path: does not merge a disabled default-layout supplement entry', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    // Default settingsGetMock (from beforeEach) resolves every flag setting to false.
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-no-supplement' });

    await host.handleSwitchToSimpleMode();

    const { lastCall } = vi.mocked(fakeDockLayout.loadLayout).mock;
    expect(lastCall).toBeDefined();
    const [loadedLayoutArg] = lastCall ?? [];
    // The loaded layout's shape is dynamic — narrow only the fields this test reads.
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    const loadedLayout = loadedLayoutArg as {
      dockbox: {
        children: { children: { tabs: { id: string; data?: { webViewType?: string } }[] }[] }[];
      };
    };
    const bibleTextsPanelTabs = loadedLayout.dockbox.children[0].children[0].tabs;
    expect(bibleTextsPanelTabs.map((tab) => tab.data?.webViewType)).not.toContain(
      'test.supplement',
    );
  });

  it('a superseded switch never reaches loadLayout, even if its own async work finishes after a newer switch started', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-stale' });

    // Start two overlapping switches without awaiting the first - simulates the user changing
    // their mind mid-switch. Both calls' synchronous prefixes (including capturing their own
    // switch generation) run before either call's first await resumes, so the ordering here is
    // deterministic, not racy.
    const firstSwitch = host.handleSwitchToSimpleMode();
    setLastOpenedProject({ id: 'proj-latest' });
    const secondSwitch = host.handleSwitchToSimpleMode();
    await Promise.all([firstSwitch, secondSwitch]);

    // The superseded (first) switch must never even build a layout for the stale project, let
    // alone load one.
    expect(buildSimpleLayoutForProjectMock).not.toHaveBeenCalledWith('proj-stale');
    expect(fakeDockLayout.loadLayout).toHaveBeenCalledWith(
      expect.objectContaining({ builtForProjectId: 'proj-latest' }),
    );
  });

  it('a superseded switch finalizes its project at most once, not once per switch that resolved to it', async () => {
    // Both switches below end up resolving `cached.id` to the same project: `getLastOpenedProject`
    // is read from the same (real, shared) localStorage-backed cache in both, and the first
    // switch's read happens after its own first await - by which point the second `setLastOpenedProject`
    // call below has already landed. So without the `finally` block's own generation re-check, the
    // superseded (first) switch's `switchedProjectId` still gets set (its inner
    // `runProjectBoundSimpleSwitch` call returns early on the generation mismatch without loading a
    // layout, but `handleSwitchToSimpleMode` itself has no way to know that) and it would finalize
    // the same project a second time.
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-stale' });

    const firstSwitch = host.handleSwitchToSimpleMode();
    setLastOpenedProject({ id: 'proj-latest' });
    const secondSwitch = host.handleSwitchToSimpleMode();
    await Promise.all([firstSwitch, secondSwitch]);

    const finalizeCalls = sendCommandMock.mock.calls.filter(
      ([command]) => command === 'platformScriptureEditor.finalizeProjectSwitch',
    );
    expect(finalizeCalls).toEqual([
      ['platformScriptureEditor.finalizeProjectSwitch', 'proj-latest'],
    ]);
  });

  it('never persists the Simple-mode layout to the Power storage key, even when currentInterfaceMode currently reads power', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    // Everything (including the interfaceMode registerDockLayout seeds on its own initial load)
    // reads 'power' here - simulating a moment where currentInterfaceMode has moved on to 'power'
    // while this Simple-mode switch's tail is still running, independent of whether the
    // switch-generation guard also would have caught it.
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? 'power' : false,
    );
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-1' });
    mocks.networkRequest.mockClear();

    await host.handleSwitchToSimpleMode();

    // The fast path loads the Simple-mode layout via `loadLayout(layout, { persist: false })`, so
    // saveLayout's network push must never fire — proving the Simple-mode layout never overwrote
    // this window's persisted Power-mode layout in the main process's structure.
    const saveCalls = mocks.networkRequest.mock.calls.filter(
      ([requestType]) => requestType === SAVE_WINDOW_LAYOUT_REQUEST_TYPE,
    );
    expect(saveCalls).toEqual([]);
  });

  it('recovers to the bare layout and releases the overlay when the project-bound layout fails to load', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    // Throw only for the project-bound layout (identified by the mock builder's distinctive
    // `builtForProjectId` field), not for `registerDockLayout`'s own fire-and-forget initial bare
    // load or the bare-layout recovery attempt this test expects - matching on the layout's shape
    // avoids depending on exactly which call number is which.
    vi.mocked(fakeDockLayout.loadLayout).mockImplementation((layout) => {
      if (layout && typeof layout === 'object' && 'builtForProjectId' in layout) {
        throw new Error('rc-dock explosion');
      }
    });
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-1' });

    await host.handleSwitchToSimpleMode();

    // Recovered via the bare-layout fallback, instead of leaving the dock stuck on whatever it
    // showed when the project-bound load threw.
    const { lastCall } = vi.mocked(fakeDockLayout.loadLayout).mock;
    expect(lastCall?.[0]).not.toEqual(
      expect.objectContaining({ builtForProjectId: expect.anything() }),
    );
    const { logger } = await import('@shared/services/logger.service');
    // Both warnings genuinely fire on this path: `runProjectBoundSimpleSwitch`'s own catch logs and
    // rethrows, then `handleSwitchToSimpleMode`'s outer catch logs again before calling
    // `loadLayoutWithWarning` (the actual bare-layout recovery). A bare `toHaveBeenCalled()` here
    // would still pass with either one deleted — pin both specifically instead.
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('Dock layout failed to load project-bound Simple-mode layout'),
    );
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('Switching to Simple mode failed unexpectedly'),
    );
    const { getWorkspaceUpdating } = await import('@renderer/services/workspace-updating-store');
    expect(getWorkspaceUpdating()).toBe(false);
  });

  it('raises the overlay before any lookup begins, not just before the layout swap', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-1' });
    const { getWorkspaceUpdating } = await import('@renderer/services/workspace-updating-store');

    const switchPromise = host.handleSwitchToSimpleMode();
    // Up while the switch is still running, and raised before any lookup — which is what this
    // guards. Awaited rather than read synchronously because the switch first asks the main
    // process whether this window is the one that should run it, and that question is a round
    // trip; the overlay is the first thing after it, still ahead of every lookup below.
    await vi.waitFor(() => expect(getWorkspaceUpdating()).toBe(true));

    await switchPromise;
    expect(getWorkspaceUpdating()).toBe(false);
  });

  it('catches a throw from startWorkspaceUpdate itself rather than letting it escape as an unhandled rejection', async () => {
    // Regression test: `startWorkspaceUpdate()` and the paint wait right after it used to sit
    // BEFORE the try block, so a throw here would skip catch/finally entirely - never releasing
    // the overlay (though in this exact case nothing was raised yet either) and, more importantly,
    // producing an unhandled rejection in the `platform.interfaceMode` subscription callback that
    // calls this function instead of the "failed unexpectedly" warning + bare-layout fallback every
    // other failure in this switch goes through.
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-1' });
    startWorkspaceUpdateMock.mockImplementationOnce(() => {
      throw new Error('workspace-updating-store exploded');
    });

    await expect(host.handleSwitchToSimpleMode()).resolves.toBeUndefined();

    const { logger } = await import('@shared/services/logger.service');
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('Switching to Simple mode failed unexpectedly'),
    );
    const { getWorkspaceUpdating } = await import('@renderer/services/workspace-updating-store');
    expect(getWorkspaceUpdating()).toBe(false);
  });

  it('does not hang indefinitely waiting for a paint that never happens (e.g. a hidden/occluded window)', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-hidden-window' });
    // Simulate a hidden/occluded window: Chromium's backgroundThrottling stops rAF callbacks from
    // ever firing (it doesn't remove requestAnimationFrame or make it throw - the callback just
    // never runs), so a bare double-rAF wait with no bound would hang here forever.
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn(() => 0),
    );

    const start = Date.now();
    await host.handleSwitchToSimpleMode();
    const elapsedMs = Date.now() - start;

    expect(elapsedMs).toBeLessThan(3000);
    vi.unstubAllGlobals();
  }, 5000);

  it('fast path: finalizes the project switch non-blocking after the switch completes', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-side-effects' });

    await host.handleSwitchToSimpleMode();

    // The switch itself doesn't await this command - it's kicked off synchronously (call is
    // observable immediately) but not awaited by handleSwitchToSimpleMode, so the switch's
    // perceived completion time isn't gated on its network round trip.
    expect(sendCommandMock).toHaveBeenCalledWith(
      'platformScriptureEditor.finalizeProjectSwitch',
      'proj-side-effects',
    );
  });

  it('fallback: does not finalize a project switch when no project-bound switch happened', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    host.registerDockLayout(fakeDockLayout);
    dataProviderGetMock.mockResolvedValue(undefined);

    await host.handleSwitchToSimpleMode();

    // Named rather than blanket: the switch asks which window should run it before it does
    // anything, so a bare "sent no command" would now be true of a switch that finalized too
    expect(sendCommandMock).not.toHaveBeenCalledWith(
      'platformScriptureEditor.finalizeProjectSwitch',
      expect.anything(),
    );
  });
});

// Matches the mocked `simple-layout.builder` module's `SIMPLE_LAYOUT_EDITOR_TAB_ID` (see the
// hoisted mock above) - the baked slot id `loadLayout`'s no-arg branch mints a fresh id from.
const BAKED_EDITOR_TAB_ID = simpleLayoutEditorTabIdMock;

/** A layout whose one tab is the Simple editor slot `loadLayout`'s no-arg branch mints from */
function editorSlotLayout(): LayoutInfo {
  return {
    dockbox: {
      mode: 'horizontal',
      children: [
        {
          tabs: [
            {
              id: BAKED_EDITOR_TAB_ID,
              tabType: TAB_TYPE_WEBVIEW,
              data: {
                id: BAKED_EDITOR_TAB_ID,
                webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE,
                state: {},
              },
            },
          ],
        },
      ],
    },
    // This fixture only carries the fields the code under test reads.
    // eslint-disable-next-line no-type-assertion/no-type-assertion
  } as unknown as LayoutInfo;
}

/**
 * Waits for a just-registered dock layout carrying the Simple editor slot to have its
 * fire-and-forget no-arg `loadLayout` mint that slot a fresh id, via the real `mintFreshWebViewIds`
 * rather than a seeded fixture. `simpleEditorTabIds` (the set `cacheLastOpenedSimpleProject`,
 * `trackSimpleEditorReplaceTab` and `getSimpleEditorProjectId` filter against) only ever grows from
 * a real materialization's minted ids, so that is the only way a test can produce an id these tests
 * need to be tracked.
 */
async function mintEditorTabId(fakeDockLayout: PapiDockLayout): Promise<string> {
  await vi.waitFor(() => expect(fakeDockLayout.loadLayout).toHaveBeenCalled());
  const [loadedLayout] = vi.mocked(fakeDockLayout.loadLayout).mock.calls[0];
  const mintedId = tabIdsIn(loadedLayout).find((id) => id !== BAKED_EDITOR_TAB_ID);
  if (!mintedId) throw new Error('expected the Simple editor tab to receive a freshly minted id');
  return mintedId;
}

describe('a switch from Simple to Power mode syncs what was typed in Simple', () => {
  const SYNC_ON_SWITCH_TO_POWER = 'platformScriptureEditor.syncOnSwitchToPower';
  // The id the mocked `buildSimpleLayoutForProject` mints for the Simple editor slot, so the switch
  // to Simple tracks it as the Simple-mode Scripture Editor tab
  const SIMPLE_EDITOR_TAB_ID = 'bible-texts-tab';

  let interfaceMode: 'simple' | 'power';
  let interfaceModeCallback: ((newMode: unknown) => Promise<void>) | undefined;
  /** What happened, in order: each dock layout load, and each switch-to-Power sync request */
  let events: string[];

  beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
    interfaceMode = 'power';
    interfaceModeCallback = undefined;
    events = [];
    settingsGetMock.mockReset();
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? interfaceMode : false,
    );
    settingsSubscribeMock.mockReset();
    settingsSubscribeMock.mockImplementation(async (_key, callback) => {
      interfaceModeCallback = callback;
      return async () => true;
    });
    getMetadataForProjectMock.mockReset();
    getMetadataForProjectMock.mockResolvedValue({});
    dataProviderGetMock.mockReset();
    dataProviderGetMock.mockResolvedValue(undefined);
    sendCommandMock.mockReset();
    sendCommandMock.mockImplementation(async (command: string, ...args: unknown[]) => {
      if (command === SYNC_ON_SWITCH_TO_POWER) events.push(`sync ${String(args[0])}`);
      return command === 'platform.getWindows'
        ? [{ windowId: '1', label: '', isMain: true }]
        : undefined;
    });
    globalThis.windowId = '1';
    buildSimpleLayoutForProjectMock.mockClear();
    visibleSimpleLayoutTabIdsMock.length = 0;
  });

  afterEach(() => {
    localStorage.clear();
  });

  /**
   * A window whose dock holds a Scripture Editor tab with the given id, showing `projectId`, and
   * which records each layout load into `events`.
   */
  async function registerWindowShowingEditor(editorTabId: string, projectId: string) {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout();
    vi.mocked(fakeDockLayout.getAllWebViewDefinitions).mockImplementation(() => [
      // Partial: the switch reads only these fields
      {
        id: editorTabId,
        webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE,
        projectId,
      } as WebViewDefinition,
    ]);
    vi.mocked(fakeDockLayout.loadLayout).mockImplementation(() => {
      events.push('load');
    });
    host.registerDockLayout(fakeDockLayout);
    await vi.waitFor(() => expect(interfaceModeCallback).toBeDefined());
    return host;
  }

  async function changeModeTo(mode: 'simple' | 'power') {
    if (!interfaceModeCallback) throw new Error('interface mode subscription never registered');
    interfaceMode = mode;
    await interfaceModeCallback(mode);
  }

  /** Switch to Simple mode on the project-bound path, so the Simple editor tab is tracked */
  async function switchToSimpleShowing(projectId: string) {
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: projectId });
    await changeModeTo('simple');
  }

  it('asks for the Simple editor’s project to be synced once the Power layout has loaded', async () => {
    await registerWindowShowingEditor(SIMPLE_EDITOR_TAB_ID, 'proj-1');
    await switchToSimpleShowing('proj-1');
    events = [];

    await changeModeTo('power');

    expect(events).toEqual(['load', 'sync proj-1']);
  });

  it('asks for the project of the Simple editor the app started with', async () => {
    interfaceMode = 'simple';
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout(editorSlotLayout());
    host.registerDockLayout(fakeDockLayout);
    const editorTabId = await mintEditorTabId(fakeDockLayout);
    vi.mocked(fakeDockLayout.getAllWebViewDefinitions).mockReturnValue([
      // Partial: the switch reads only these fields
      {
        id: editorTabId,
        webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE,
        projectId: 'proj-startup',
      } as WebViewDefinition,
    ]);
    vi.mocked(fakeDockLayout.loadLayout).mockImplementation(() => {
      events.push('load');
    });
    await vi.waitFor(() => expect(interfaceModeCallback).toBeDefined());

    await changeModeTo('power');

    expect(events).toEqual(['load', 'sync proj-startup']);
  });

  it('asks for the project an in-Simple project switch moved the Simple editor to', async () => {
    const host = await registerWindowShowingEditor(SIMPLE_EDITOR_TAB_ID, 'proj-1');
    await switchToSimpleShowing('proj-1');
    // The in-Simple switch replaces the Simple editor tab with one that has a fresh id
    const NEW_EDITOR_TAB_ID = 'replacement-editor-tab';
    getWebViewProviderMock.mockResolvedValue({
      getWebView: vi.fn(async () => ({
        id: NEW_EDITOR_TAB_ID,
        webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE,
        content: '',
      })),
    });
    await host.openOrReloadWebView(
      { id: NEW_EDITOR_TAB_ID, webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE },
      { type: 'replace-tab', targetTabId: SIMPLE_EDITOR_TAB_ID },
      {},
    );
    vi.mocked(host.getDockLayoutSync().getAllWebViewDefinitions).mockReturnValue([
      // Partial: the switch reads only these fields
      {
        id: NEW_EDITOR_TAB_ID,
        webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE,
        projectId: 'proj-2',
      } as WebViewDefinition,
    ]);
    events = [];

    await changeModeTo('power');

    expect(events).toEqual(['load', 'sync proj-2']);
  });

  it('asks for no such sync on a switch to Simple', async () => {
    await registerWindowShowingEditor(SIMPLE_EDITOR_TAB_ID, 'proj-1');

    await switchToSimpleShowing('proj-1');

    expect(events.filter((event) => event.startsWith('sync'))).toEqual([]);
  });

  it('asks for no sync when no tracked Simple editor is open, even with a cached project', async () => {
    // A window left in Simple mode by a failed close never loaded the Simple layout, and the cache
    // is one key for the whole application: syncing its project would duplicate the primary's sync
    await registerWindowShowingEditor(SIMPLE_EDITOR_TAB_ID, 'proj-1');
    // No cached project and no recents, so the switch loads the bare layout and tracks no editor
    await changeModeTo('simple');
    const { setLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    setLastOpenedProject({ id: 'proj-cached' });
    events = [];

    await changeModeTo('power');

    expect(events).toContain('load');
    expect(events.filter((event) => event.startsWith('sync'))).toEqual([]);
  });

  it('asks for no sync when the user switches back to Simple before the Power layout loads', async () => {
    await registerWindowShowingEditor(SIMPLE_EDITOR_TAB_ID, 'proj-1');
    await switchToSimpleShowing('proj-1');
    events = [];

    if (!interfaceModeCallback) throw new Error('interface mode subscription never registered');
    interfaceMode = 'power';
    const toPower = interfaceModeCallback('power');
    interfaceMode = 'simple';
    const backToSimple = interfaceModeCallback('simple');
    await Promise.all([toPower, backToSimple]);

    expect(events.filter((event) => event.startsWith('sync'))).toEqual([]);
  });

  it('still switches, and asks for no sync, when the dock cannot say what was open', async () => {
    await registerWindowShowingEditor(SIMPLE_EDITOR_TAB_ID, 'proj-1');
    await switchToSimpleShowing('proj-1');
    const { getDockLayoutSync } = await importHost();
    // Only the first read fails: the Power layout load reads the dock too, and must still work
    vi.mocked(getDockLayoutSync().getAllWebViewDefinitions).mockImplementationOnce(() => {
      throw new Error('dock unavailable');
    });
    const { logger } = await import('@shared/services/logger.service');
    vi.mocked(logger.warn).mockClear();
    events = [];

    await changeModeTo('power');

    expect(events).toEqual(['load']);
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('Could not read which project'),
    );
  });

  it('does not let a failed sync request escape the switch', async () => {
    await registerWindowShowingEditor(SIMPLE_EDITOR_TAB_ID, 'proj-1');
    await switchToSimpleShowing('proj-1');
    sendCommandMock.mockImplementation(async (command: string) => {
      if (command === SYNC_ON_SWITCH_TO_POWER) throw new Error('extension not loaded');
      return undefined;
    });
    const { logger } = await import('@shared/services/logger.service');
    vi.mocked(logger.warn).mockClear();

    await changeModeTo('power');

    await vi.waitFor(() =>
      expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('proj-1')),
    );
  });
});

describe('Scripture Editor tab events keep last-opened-project-cache current', () => {
  beforeEach(() => {
    vi.resetModules();
    clearNetworkEventHandlers();
    localStorage.clear();
    settingsGetMock.mockReset();
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? 'simple' : false,
    );
    settingsSubscribeMock.mockReset();
    settingsSubscribeMock.mockImplementation(async () => async () => true);
    getMetadataForProjectMock.mockReset();
    // Absent isPublished means "not published" (see project-metadata.model.ts), so the default
    // fixture is a normal, cacheable project unless a test overrides it.
    getMetadataForProjectMock.mockResolvedValue({});
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('caches the project when the Simple editor tab opens', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout(editorSlotLayout());
    host.registerDockLayout(fakeDockLayout);
    const editorTabId = await mintEditorTabId(fakeDockLayout);
    const { getLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');

    emitNetworkEvent(EVENT_NAME_ON_DID_OPEN_WEB_VIEW, {
      webView: {
        id: editorTabId,
        webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE,
        projectId: 'proj-simple-opened',
      },
    });

    await vi.waitFor(() => expect(getLastOpenedProject()).toEqual({ id: 'proj-simple-opened' }));
  });

  it('caches the project when the Simple editor tab updates to a different project', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout(editorSlotLayout());
    host.registerDockLayout(fakeDockLayout);
    const editorTabId = await mintEditorTabId(fakeDockLayout);
    const { getLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');

    emitNetworkEvent(EVENT_NAME_ON_DID_UPDATE_WEB_VIEW, {
      webView: {
        id: editorTabId,
        webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE,
        projectId: 'proj-simple-updated',
      },
    });

    await vi.waitFor(() => expect(getLastOpenedProject()).toEqual({ id: 'proj-simple-updated' }));
  });

  it('does not cache a Power-mode editor tab, whose id was never minted for the Simple editor slot', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout(editorSlotLayout());
    host.registerDockLayout(fakeDockLayout);
    await mintEditorTabId(fakeDockLayout);
    const { getLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');

    emitNetworkEvent(EVENT_NAME_ON_DID_OPEN_WEB_VIEW, {
      webView: {
        id: 'power-mode-editor-tab',
        webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE,
        projectId: 'proj-power',
      },
    });

    expect(getMetadataForProjectMock).not.toHaveBeenCalled();
    expect(getLastOpenedProject()).toBeUndefined();
  });

  it('does not cache a non-editor tab, even if it happens to carry the Simple editor slot’s minted id', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout(editorSlotLayout());
    host.registerDockLayout(fakeDockLayout);
    const editorTabId = await mintEditorTabId(fakeDockLayout);
    const { getLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');

    emitNetworkEvent(EVENT_NAME_ON_DID_OPEN_WEB_VIEW, {
      webView: {
        id: editorTabId,
        webViewType: 'platformScriptureEditor.bibleTexts',
        projectId: 'proj-not-editor',
      },
    });

    expect(getMetadataForProjectMock).not.toHaveBeenCalled();
    expect(getLastOpenedProject()).toBeUndefined();
  });

  it('never caches a published resource as the last-opened Simple-mode project', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout(editorSlotLayout());
    host.registerDockLayout(fakeDockLayout);
    const editorTabId = await mintEditorTabId(fakeDockLayout);
    getMetadataForProjectMock.mockResolvedValue({ isPublished: true });
    const { getLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');

    emitNetworkEvent(EVENT_NAME_ON_DID_OPEN_WEB_VIEW, {
      webView: {
        id: editorTabId,
        webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE,
        projectId: 'proj-resource',
      },
    });

    await vi.waitFor(() => expect(getMetadataForProjectMock).toHaveBeenCalledWith('proj-resource'));
    expect(getLastOpenedProject()).toBeUndefined();
  });

  it('never caches a project with an unsupportedReason as the last-opened Simple-mode project', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout(editorSlotLayout());
    host.registerDockLayout(fakeDockLayout);
    const editorTabId = await mintEditorTabId(fakeDockLayout);
    getMetadataForProjectMock.mockResolvedValue({
      unsupportedReason: '%project_unsupported_studyBibleAdditions%',
    });
    const { getLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');

    emitNetworkEvent(EVENT_NAME_ON_DID_OPEN_WEB_VIEW, {
      webView: {
        id: editorTabId,
        webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE,
        projectId: 'proj-sba',
      },
    });

    await vi.waitFor(() => expect(getMetadataForProjectMock).toHaveBeenCalledWith('proj-sba'));
    expect(getLastOpenedProject()).toBeUndefined();
  });

  it('logs a warning and does not cache when the metadata lookup rejects', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout(editorSlotLayout());
    host.registerDockLayout(fakeDockLayout);
    const editorTabId = await mintEditorTabId(fakeDockLayout);
    getMetadataForProjectMock.mockRejectedValue(new Error('PDP unavailable'));
    const { getLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');
    const { logger } = await import('@shared/services/logger.service');

    emitNetworkEvent(EVENT_NAME_ON_DID_OPEN_WEB_VIEW, {
      webView: {
        id: editorTabId,
        webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE,
        projectId: 'proj-lookup-fails',
      },
    });

    await vi.waitFor(() => expect(logger.warn).toHaveBeenCalled());
    expect(getLastOpenedProject()).toBeUndefined();
  });

  it('stops caching after the dock layout is unregistered', async () => {
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout(editorSlotLayout());
    const unregister = host.registerDockLayout(fakeDockLayout);
    const editorTabId = await mintEditorTabId(fakeDockLayout);
    unregister();
    const { getLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');

    emitNetworkEvent(EVENT_NAME_ON_DID_OPEN_WEB_VIEW, {
      webView: {
        id: editorTabId,
        webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE,
        projectId: 'proj-after-unregister',
      },
    });

    expect(getMetadataForProjectMock).not.toHaveBeenCalled();
    expect(getLastOpenedProject()).toBeUndefined();
  });

  it('keeps caching after an in-Simple project switch replaces the editor tab’s minted id (replace-tab)', async () => {
    // Regression test: an in-Simple project switch (e.g. Paratext -> Open while already in Simple
    // mode) does NOT reuse the Simple editor tab's id - `resolveOpenEditorDispatch` dispatches it
    // as `{ kind: 'replace-tab', targetTabId: <current editor id> }`, and `addWebViewToDock`'s
    // `replace-tab` case swaps the WHOLE tab (including its id) for the new webview's freshly
    // generated one. A filter keyed on the original minted id alone would silently stop matching
    // after this single switch, for the rest of the session.
    //
    // Drives the real `openOrReloadWebView` for the tracking half (where the regression actually
    // lived - the fresh id never getting recognized) rather than asserting on a synthetic event
    // alone. `createBufferedNetworkEventEmitter`/`getNetworkEvent` are separately-mocked layers in
    // this test file with no bridge between them (matching real production, where the emit crosses
    // an actual network round trip before a subscriber sees it) - so a synthetic event for the new
    // id is still used to prove the cache reacts, exactly like every other test in this describe
    // block, but only after `openOrReloadWebView` has run for real and updated the tracked id set.
    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout(editorSlotLayout());
    host.registerDockLayout(fakeDockLayout);
    const editorTabId = await mintEditorTabId(fakeDockLayout);
    const { getLastOpenedProject } = await import('@renderer/services/last-opened-project-cache');

    // Initial Power -> Simple switch: the no-arg load always mints the editor tab an id.
    emitNetworkEvent(EVENT_NAME_ON_DID_OPEN_WEB_VIEW, {
      webView: {
        id: editorTabId,
        webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE,
        projectId: 'proj-initial',
      },
    });
    await vi.waitFor(() => expect(getLastOpenedProject()).toEqual({ id: 'proj-initial' }));

    // In-Simple project switch: a freshly-generated id replaces the minted one via `replace-tab`.
    const NEW_EDITOR_TAB_ID = 'freshly-generated-guid';
    getWebViewProviderMock.mockResolvedValue({
      getWebView: vi.fn(async () => ({
        id: NEW_EDITOR_TAB_ID,
        webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE,
        content: '',
      })),
    });

    await host.openOrReloadWebView(
      { id: NEW_EDITOR_TAB_ID, webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE },
      { type: 'replace-tab', targetTabId: editorTabId },
      {},
    );
    expect(getWebViewProviderMock).toHaveBeenCalledWith(SCRIPTURE_EDITOR_WEBVIEW_TYPE, false);

    // The fresh id must now be recognized - not just the original minted one.
    emitNetworkEvent(EVENT_NAME_ON_DID_UPDATE_WEB_VIEW, {
      webView: {
        id: NEW_EDITOR_TAB_ID,
        webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE,
        projectId: 'proj-switched',
      },
    });

    await vi.waitFor(() => expect(getLastOpenedProject()).toEqual({ id: 'proj-switched' }));
  });
});

describe('loadLayout restores this window’s layout from the main process', () => {
  beforeEach(() => {
    // Power mode with the supplement flag off, so these tests see exactly the restored layout
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? 'power' : false,
    );
  });

  test('a window assigned an entry loads it, keeping the persisted tab’s id unchanged', async () => {
    respondToGetLayout({ kind: 'entry', layout: layoutWithTab('saved-tab-id') });

    const loaded = await loadLayoutInWindow(layoutWithAnchor());

    expect(mocks.networkRequest).toHaveBeenCalledWith('windowLayout:get', '2');
    // A genuinely-persisted layout is never re-minted or rescoped - a web view keeps the one id it
    // was minted with for its whole life (see `mint-web-view-ids.util.ts`).
    expect(tabIdsIn(loaded)).toEqual(['saved-tab-id']);
  });

  test('a legacy window loads the unprefixed legacy layout from localStorage, id unchanged', async () => {
    localStorage.setItem('dock-saved-layout', serialize(layoutWithTab('legacy-tab')));
    respondToGetLayout({ kind: 'legacy' });

    const loaded = await loadLayoutInWindow(layoutWithAnchor());

    expect(tabIdsIn(loaded)).toEqual(['legacy-tab']);
  });

  test('a legacy window heals a legacy layout that holds tab groups rc-dock would not draw', async () => {
    // Saved by a build that docked a panel beside a floating tab group: rc-dock wrapped both groups
    // in a box inside the floating layer, which draws only the tab groups directly inside it
    const webViewTab = (tabId: string) => ({
      id: tabId,
      tabType: TAB_TYPE_WEBVIEW,
      data: { id: tabId, webViewType: 'test.type', state: {} },
    });
    localStorage.setItem(
      'dock-saved-layout',
      serialize({
        dockbox: { mode: 'horizontal', children: [{ tabs: [webViewTab('legacy-docked')] }] },
        floatbox: {
          mode: 'float',
          children: [
            {
              mode: 'horizontal',
              children: [
                { tabs: [webViewTab('legacy-floating')], x: 10, y: 20, w: 400, h: 300 },
                { tabs: [webViewTab('legacy-find')] },
              ],
            },
          ],
        },
      }),
    );
    respondToGetLayout({ kind: 'legacy' });

    const loaded = await loadLayoutInWindow(layoutWithAnchor());

    expect(tabIdsIn(loaded)).toEqual(['legacy-docked', 'legacy-floating', 'legacy-find']);
    const floatbox = loaded.floatbox as { children?: unknown[] } | undefined;
    expect(floatbox?.children ?? []).toEqual([]);
  });

  test.each(['null', 'false', '0', '""', 'true', '1', '"abc"', '[]'])(
    'a legacy window falls back to the default layout when the stored legacy layout is %s',
    async (storedValue) => {
      localStorage.setItem('dock-saved-layout', storedValue);
      respondToGetLayout({ kind: 'legacy' });

      const loaded = await loadLayoutInWindow(layoutWithAnchor());

      expect(tabIdsIn(loaded)).not.toContain('anchor-tab');
      expect(tabIdsIn(loaded).length).toBeGreaterThan(0);
      expect(loaded.dockbox).toBeTruthy();
    },
  );

  test('a legacy window prefers a window-prefixed legacy key over the stale unprefixed one', async () => {
    // Builds that scoped localStorage per window (before layouts moved into the main process's
    // structure) wrote the dock layout only under prefixed keys, so when one exists the unprefixed
    // key is the older layout
    localStorage.setItem('dock-saved-layout', serialize(layoutWithTab('stale-tab')));
    localStorage.setItem('1_dock-saved-layout', serialize(layoutWithTab('prefixed-tab')));
    respondToGetLayout({ kind: 'legacy' });

    const loaded = await loadLayoutInWindow(layoutWithAnchor());

    expect(tabIdsIn(loaded)).toEqual(['prefixed-tab']);
  });

  test('with several window-prefixed legacy keys, the lowest window id wins', async () => {
    // The lowest id was the earliest-created (main) window of the session that wrote the keys —
    // and notably NOT this window's own id (this harness runs as window 2)
    localStorage.setItem('3_dock-saved-layout', serialize(layoutWithTab('higher-tab')));
    localStorage.setItem('1_dock-saved-layout', serialize(layoutWithTab('lowest-tab')));
    respondToGetLayout({ kind: 'legacy' });

    const loaded = await loadLayoutInWindow(layoutWithAnchor());

    expect(tabIdsIn(loaded)).toEqual(['lowest-tab']);
  });

  test('a second window never receives the legacy layout — the clone fallback is gone', async () => {
    // The legacy layout is present, but main says this window has no entry: it must start empty
    // instead of cloning window 1's legacy layout
    localStorage.setItem('dock-saved-layout', serialize(layoutWithTab('legacy-tab')));
    respondToGetLayout({ kind: 'empty' });

    const loaded = await loadLayoutInWindow(layoutWithAnchor());

    expect(tabIdsIn(loaded)).toEqual([]);
  });

  test('a window with no entry loads an empty layout — neither testLayout nor simpleLayout', async () => {
    respondToGetLayout({ kind: 'empty' });

    // The harness's simpleLayout and testLayout both hold the anchor tab, so any tab at all would
    // mean one of them leaked in
    const loaded = await loadLayoutInWindow(layoutWithAnchor());

    expect(tabIdsIn(loaded)).toEqual([]);
  });

  test('falls back to testLayout only when legacy storage is empty too, minting the fallback a fresh id', async () => {
    respondToGetLayout({ kind: 'legacy' });

    const loaded = await loadLayoutInWindow(layoutWithAnchor());

    // The dev-fresh-profile behavior: no saved entry and no legacy layout loads testLayout (which
    // here holds the anchor tab; the supplement then merges onto that anchor as usual). testLayout
    // is a baked-default fallback, not a genuinely persisted layout, so its tab receives a freshly
    // minted id rather than keeping the baked `anchor-tab` literal.
    expect(tabIdsIn(loaded)).not.toContain('anchor-tab');
    expect(tabIdsIn(loaded).length).toBeGreaterThan(0);
  });

  test('a window created for pending content starts truly empty', async () => {
    respondToGetLayout({ kind: 'pending-content' });

    const loaded = await loadLayoutInWindow(layoutWithAnchor());

    expect(tabIdsIn(loaded)).toEqual([]);
  });

  test('a window created for pending content skips the default-layout supplement even when its flag is enabled', async () => {
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? 'power' : true,
    );
    respondToGetLayout({ kind: 'pending-content' });

    const loaded = await loadLayoutInWindow(layoutWithAnchor());

    expect(tabIdsIn(loaded)).toEqual([]);
    // The empty base has no anchor panel for a supplement tab to attach to, so an empty result
    // alone says nothing about whether the supplement was considered. The pending-content path
    // leaves before the entries are fetched at all — which is exactly what the unread flag shows.
    expect(settingsGetMock).not.toHaveBeenCalledWith(SUPPLEMENT_FLAG_SETTING);
  });

  test('a window created for pending content is not held back from pushing its layout', async () => {
    respondToGetLayout({ kind: 'pending-content' });

    // Unlike the every-attempt-failed fallback (which holds pushes because the dock does not hold
    // the user's real saved layout), a pending-content answer is a genuine answer: the dock's
    // (empty) contents are the real state to persist once this window's content arrives.
    const { dockLayout } = await registerWindow(layoutWithAnchor());
    await dockLayout.onLayoutChangeRef.current?.(layoutWithTab('routed-in'), undefined, undefined);

    expect(layoutPushes()).toHaveLength(1);
  });
});

describe('loadLayout reports a dock that landed empty', () => {
  /** Let any already-scheduled fire-and-forget continuation run before asserting a negative */
  async function flushMicrotasks() {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
  }

  /** Answer `windowLayout:get` and `windowLayout:emptied`; every other request resolves undefined */
  function respondToGetLayoutAndEmptied(getResponse: unknown, emptiedResponse: unknown) {
    mocks.networkRequest.mockImplementation(async (requestType: string) => {
      if (requestType === 'windowLayout:get') return getResponse;
      if (requestType === 'windowLayout:emptied') return emptiedResponse;
      return undefined;
    });
  }

  beforeEach(() => {
    // Power mode with the supplement flag off: `loadLayout` takes the direct-load (unmerged) branch
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? 'power' : false,
    );
  });

  test('a window that lands empty reports born-empty and opens Home when main says to', async () => {
    respondToGetLayoutAndEmptied({ kind: 'empty' }, { action: 'open-home' });
    const module = await primeWebViewOpenPath();
    const { dockLayout, addWebViewToDockCalls } = makeDockLayoutThatTracksAdds(layoutWithAnchor());

    module.registerDockLayout(dockLayout);

    await vi.waitFor(() =>
      expect(mocks.networkRequest).toHaveBeenCalledWith('windowLayout:emptied', '2', 'born-empty'),
    );
    await vi.waitFor(() =>
      expect(addWebViewToDockCalls).toEqual([
        expect.objectContaining({ webViewType: 'platformGetResources.home' }),
      ]),
    );
  });

  test('a window that lands empty via the merged-supplement branch also reports born-empty', async () => {
    // Flag on, so `loadLayout` takes the supplemented branch instead of the direct-load one above —
    // but the base (empty) layout has no anchor panel for the supplement tab to attach to, so
    // merging still leaves the loaded layout with zero tabs
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? 'power' : true,
    );
    respondToGetLayoutAndEmptied({ kind: 'empty' }, { action: 'closing' });

    await loadLayoutInWindow(layoutWithAnchor());

    await vi.waitFor(() =>
      expect(mocks.networkRequest).toHaveBeenCalledWith('windowLayout:emptied', '2', 'born-empty'),
    );
  });

  test('a window created for pending content does not report emptiness', async () => {
    respondToGetLayoutAndEmptied({ kind: 'pending-content' }, { action: 'open-home' });

    await loadLayoutInWindow(layoutWithAnchor());
    await flushMicrotasks();

    expect(mocks.networkRequest).not.toHaveBeenCalledWith(
      'windowLayout:emptied',
      expect.anything(),
      expect.anything(),
    );
  });

  test('a window whose loaded layout has a tab does not report emptiness', async () => {
    respondToGetLayoutAndEmptied(
      { kind: 'entry', layout: layoutWithTab('t1') },
      { action: 'open-home' },
    );

    await loadLayoutInWindow(layoutWithAnchor());
    await flushMicrotasks();

    expect(mocks.networkRequest).not.toHaveBeenCalledWith(
      'windowLayout:emptied',
      expect.anything(),
      expect.anything(),
    );
  });

  test('main answering closing does not open Home', async () => {
    respondToGetLayoutAndEmptied({ kind: 'empty' }, { action: 'closing' });
    const module = await primeWebViewOpenPath();
    const { dockLayout, addWebViewToDockCalls } = makeDockLayoutThatTracksAdds(layoutWithAnchor());

    module.registerDockLayout(dockLayout);

    await vi.waitFor(() =>
      expect(mocks.networkRequest).toHaveBeenCalledWith('windowLayout:emptied', '2', 'born-empty'),
    );
    await flushMicrotasks();
    expect(addWebViewToDockCalls).toEqual([]);
  });

  describe('when the emptied round trip fails', () => {
    /**
     * Every `windowLayout:emptied` report made so far.
     *
     * The request mock is shared by the whole file, and a report's retries are fire-and-forget, so
     * counting reports here only says something about THIS test as long as no other test leaves a
     * report retrying (see `respondToGetLayout`) — an abandoned retry lands in whichever test is
     * running when its delay elapses.
     */
    function emptiedReports() {
      return mocks.networkRequest.mock.calls.filter(
        ([requestType]) => requestType === 'windowLayout:emptied',
      );
    }

    /** Stand up the open path, register a dock layout, and drive the report's retry delays */
    async function registerThroughEmptiedRetries() {
      const module = await primeWebViewOpenPath();
      const { dockLayout, loadedLayouts, addWebViewToDockCalls } =
        makeDockLayoutThatTracksAdds(layoutWithAnchor());
      vi.useFakeTimers();
      try {
        module.registerDockLayout(dockLayout);
        await vi.advanceTimersByTimeAsync(60_000);
      } finally {
        vi.useRealTimers();
      }
      expect(loadedLayouts.length).toBeGreaterThan(0);
      return { addWebViewToDockCalls };
    }

    test('retries the report and acts on the answer a later attempt brings', async () => {
      // Home-on-empty hangs off this one round trip, so a transport hiccup that would have been
      // over by the next attempt otherwise decides what the window shows for the rest of the
      // session
      let emptiedCalls = 0;
      mocks.networkRequest.mockImplementation(async (requestType: string) => {
        if (requestType === 'windowLayout:get') return { kind: 'empty' };
        if (requestType !== 'windowLayout:emptied') return undefined;
        emptiedCalls += 1;
        if (emptiedCalls < 3) throw new Error('transport not up yet');
        return { action: 'closing' };
      });

      const { addWebViewToDockCalls } = await registerThroughEmptiedRetries();

      expect(emptiedReports()).toHaveLength(3);
      // The answer that finally arrived says this window is on its way out, so nothing is docked
      // into it
      expect(addWebViewToDockCalls).toEqual([]);
    });

    test('docks Home locally when every attempt fails, without reporting again', async () => {
      // No answer is coming, and an empty dock offers the user no way to open anything. Home is
      // the one outcome that cannot strand them; closing is not this side's decision to take.
      mocks.networkRequest.mockImplementation(async (requestType: string) => {
        if (requestType === 'windowLayout:get') return { kind: 'empty' };
        if (requestType === 'windowLayout:emptied') throw new Error('transport is down');
        return undefined;
      });

      const { addWebViewToDockCalls } = await registerThroughEmptiedRetries();

      expect(addWebViewToDockCalls).toEqual([
        expect.objectContaining({ webViewType: 'platformGetResources.home' }),
      ]);
      expect(emptiedReports()).toHaveLength(3);
    });
  });

  describe('a dock that lost its last docked tab', () => {
    /**
     * Layout with one tab floating above a dock that holds nothing but the empty placeholder panel
     * rc-dock puts in a root box with no panels left
     */
    function layoutWithOnlyAFloatingTab(): LayoutInfo {
      return {
        dockbox: { mode: 'horizontal', children: [{ id: '+0', tabs: [] }] },
        floatbox: {
          mode: 'float',
          children: [
            {
              tabs: [
                {
                  id: 'floated-tab',
                  tabType: TAB_TYPE_WEBVIEW,
                  data: { id: 'floated-tab', webViewType: 'test.type', state: {} },
                },
              ],
            },
          ],
        },
      } as unknown as LayoutInfo;
    }

    /** Stand up the open path and a registered dock layout, with the initial load already landed */
    async function windowHoldingOneTab() {
      respondToGetLayoutAndEmptied(
        { kind: 'entry', layout: layoutWithTab('t1') },
        { action: 'closing' },
      );
      const module = await primeWebViewOpenPath();
      const { dockLayout, loadedLayouts, addWebViewToDockCalls } =
        makeDockLayoutThatTracksAdds(layoutWithAnchor());
      module.registerDockLayout(dockLayout);
      await vi.waitFor(() => expect(loadedLayouts.length).toBeGreaterThan(0));
      return { module, addWebViewToDockCalls };
    }

    test('a tab floated out of the dock keeps the window: Home fills the dock, nothing is reported', async () => {
      const { module, addWebViewToDockCalls } = await windowHoldingOneTab();

      await module.handleDockedAreaEmptied(layoutWithOnlyAFloatingTab());

      // Reporting here would have the main process close a window whose floating tab (or open
      // dialog, which is also a float) is very much still there
      expect(mocks.networkRequest).not.toHaveBeenCalledWith(
        'windowLayout:emptied',
        expect.anything(),
        'emptied-by-removal',
      );
      expect(addWebViewToDockCalls).toEqual([
        expect.objectContaining({ webViewType: 'platformGetResources.home' }),
      ]);
    });

    test('the last tab in the window leaving reports the dock emptied', async () => {
      const { module, addWebViewToDockCalls } = await windowHoldingOneTab();

      await module.handleDockedAreaEmptied(layoutWithNoTabsAnywhere());

      expect(mocks.networkRequest).toHaveBeenCalledWith(
        'windowLayout:emptied',
        '2',
        'emptied-by-removal',
      );
      // Main answered `closing`, so nothing is docked into a window on its way out
      expect(addWebViewToDockCalls).toEqual([]);
    });

    describe('Home is docked once however many requests ask for it', () => {
      const homeWebViewDefinition = (saved: { id: string; webViewType: string }) => ({
        id: saved.id,
        webViewType: saved.webViewType,
        contentType: 'html',
        content: '<p>Home</p>',
        state: {},
      });

      /**
       * Hold every web view provider lookup until the test lets it go, so a Home open stays pending
       * for as long as the test needs. `lookups` counts the opens that reached the provider.
       */
      function holdHomeOpens() {
        const waiting: (() => void)[] = [];
        let isOpen = false;
        getWebViewProviderMock.mockImplementation(async () => {
          if (!isOpen)
            await new Promise<void>((resolve) => {
              waiting.push(resolve);
            });
          return {
            getWebView: async (saved: { id: string; webViewType: string }) =>
              homeWebViewDefinition(saved),
          };
        });
        return {
          lookups: () => getWebViewProviderMock.mock.calls.length,
          /** Let the opens waiting now continue, and any later one pass straight through */
          releaseAndStayOpen: () => {
            isOpen = true;
            waiting.splice(0).forEach((resolve) => resolve());
          },
          /** Let the opens waiting now continue; a later one waits again */
          releaseWaiting: () => {
            waiting.splice(0).forEach((resolve) => resolve());
          },
        };
      }

      async function letPendingWorkRun() {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, 0);
        });
      }

      test('two emptyings while the first Home is on its way open one Home', async () => {
        const { module, addWebViewToDockCalls } = await windowHoldingOneTab();
        getWebViewProviderMock.mockClear();
        const home = holdHomeOpens();

        const first = module.handleDockedAreaEmptied(layoutWithOnlyAFloatingTab());
        await vi.waitFor(() => expect(home.lookups()).toBe(1));
        const second = module.handleDockedAreaEmptied(layoutWithOnlyAFloatingTab());
        await letPendingWorkRun();
        expect(home.lookups()).toBe(1);

        home.releaseAndStayOpen();
        await Promise.all([first, second]);

        expect(addWebViewToDockCalls).toEqual([
          expect.objectContaining({ webViewType: 'platformGetResources.home' }),
        ]);
      });

      test('an emptying after the first Home landed opens a fresh Home', async () => {
        const { module, addWebViewToDockCalls } = await windowHoldingOneTab();
        const home = holdHomeOpens();
        home.releaseAndStayOpen();

        await module.handleDockedAreaEmptied(layoutWithOnlyAFloatingTab());
        await module.handleDockedAreaEmptied(layoutWithOnlyAFloatingTab());

        expect(addWebViewToDockCalls).toHaveLength(2);
      });

      test('a Home open that failed does not block the next request', async () => {
        const { module, addWebViewToDockCalls } = await windowHoldingOneTab();
        let attempts = 0;
        getWebViewProviderMock.mockImplementation(async () => {
          attempts += 1;
          if (attempts === 1) throw new Error('provider is not ready');
          return {
            getWebView: async (saved: { id: string; webViewType: string }) =>
              homeWebViewDefinition(saved),
          };
        });

        await module.handleDockedAreaEmptied(layoutWithOnlyAFloatingTab());
        expect(addWebViewToDockCalls).toEqual([]);
        await module.handleDockedAreaEmptied(layoutWithOnlyAFloatingTab());

        expect(addWebViewToDockCalls).toEqual([
          expect.objectContaining({ webViewType: 'platformGetResources.home' }),
        ]);
      });

      test('a request waiting on a Home open that fails opens Home itself', async () => {
        const { module, addWebViewToDockCalls } = await windowHoldingOneTab();
        getWebViewProviderMock.mockClear();
        let failFirst: ((error: Error) => void) | undefined;
        getWebViewProviderMock.mockImplementation(async () => {
          if (!failFirst)
            await new Promise<void>((_resolve, reject) => {
              failFirst = reject;
            });
          return {
            getWebView: async (saved: { id: string; webViewType: string }) =>
              homeWebViewDefinition(saved),
          };
        });

        const first = module.handleDockedAreaEmptied(layoutWithOnlyAFloatingTab());
        await vi.waitFor(() => expect(failFirst).toBeDefined());
        const joiner = module.handleDockedAreaEmptied(layoutWithOnlyAFloatingTab());
        await letPendingWorkRun();
        failFirst?.(new Error('provider is not ready'));
        await Promise.all([first, joiner]);

        // The dock the joiner asked about is still empty, so it does not inherit the failure
        expect(addWebViewToDockCalls).toEqual([
          expect.objectContaining({ webViewType: 'platformGetResources.home' }),
        ]);
        // ...which is reported once, by the request whose open failed
        const { logger } = await import('@shared/services/logger.service');
        const failureWarnings = vi
          .mocked(logger.warn)
          .mock.calls.filter(
            ([message]) =>
              String(message).includes('Could not dock Home') &&
              String(message).includes('provider is not ready'),
          );
        expect(failureWarnings).toHaveLength(1);
      });

      test('Home docked locally before main answers open-home is not docked a second time', async () => {
        const { module, addWebViewToDockCalls } = await windowHoldingOneTab();
        let answerReport: ((response: unknown) => void) | undefined;
        mocks.networkRequest.mockImplementation(async (requestType: string) => {
          if (requestType !== 'windowLayout:emptied') return undefined;
          return new Promise((resolve) => {
            answerReport = resolve;
          });
        });
        getWebViewProviderMock.mockClear();
        const home = holdHomeOpens();

        // A float closes over an empty docked area: Home is on its way
        const localRefill = module.handleDockedAreaEmptied(layoutWithOnlyAFloatingTab());
        await vi.waitFor(() => expect(home.lookups()).toBe(1));
        // The last float closes and the window reports itself empty while Home is still on its way
        const report = module.handleDockedAreaEmptied(layoutWithNoTabsAnywhere());
        await vi.waitFor(() => expect(answerReport).toBeDefined());
        // Home lands, then main's answer to the now out-of-date report arrives
        home.releaseAndStayOpen();
        await localRefill;
        answerReport?.({ action: 'open-home' });
        await report;

        expect(addWebViewToDockCalls).toHaveLength(1);
      });

      test('a Home open that docked nothing is opened again by the request that was waiting on it', async () => {
        respondToGetLayoutAndEmptied(
          { kind: 'entry', layout: layoutWithTab('t1') },
          { action: 'closing' },
        );
        const module = await primeWebViewOpenPath();
        const original = makeDockLayoutThatTracksAdds(layoutWithAnchor());
        const unregisterOriginal = module.registerDockLayout(original.dockLayout);
        await vi.waitFor(() => expect(original.loadedLayouts.length).toBeGreaterThan(0));
        getWebViewProviderMock.mockClear();
        const home = holdHomeOpens();

        const first = module.handleDockedAreaEmptied(layoutWithOnlyAFloatingTab());
        await vi.waitFor(() => expect(home.lookups()).toBe(1));
        const joiner = module.handleDockedAreaEmptied(layoutWithOnlyAFloatingTab());
        await letPendingWorkRun();
        // A layout load replaces the dock while the first Home is being created, so that open
        // drops its web view instead of docking it
        unregisterOriginal();
        const replacement = makeDockLayoutThatTracksAdds(layoutWithAnchor());
        module.registerDockLayout(replacement.dockLayout);
        await vi.waitFor(() => expect(replacement.loadedLayouts.length).toBeGreaterThan(0));
        home.releaseAndStayOpen();
        await Promise.all([first, joiner]);

        // The request that waited on the dropped open opened Home itself, in the dock that is there
        expect(original.addWebViewToDockCalls).toEqual([]);
        expect(replacement.addWebViewToDockCalls).toEqual([
          expect.objectContaining({ webViewType: 'platformGetResources.home' }),
        ]);
      });
    });
  });

  describe('the arrival flag the main process re-checks a report against', () => {
    test('says content arrived once Home is docked in answer to the report', async () => {
      respondToGetLayoutAndEmptied({ kind: 'empty' }, { action: 'open-home' });
      const module = await primeWebViewOpenPath();
      const { dockLayout, addWebViewToDockCalls } =
        makeDockLayoutThatTracksAdds(layoutWithAnchor());

      module.registerDockLayout(dockLayout);
      await vi.waitFor(() => expect(addWebViewToDockCalls.length).toBeGreaterThan(0));

      // The report went out while this dock was empty and Home landed after it. A main process
      // still deciding what to do about that report has to be able to see it is out of date.
      await expect((await registeredShard()).hasContentArrivedSinceEmptyReport()).resolves.toBe(
        true,
      );
    });

    test('says nothing arrived while the window is as empty as it reported', async () => {
      respondToGetLayoutAndEmptied({ kind: 'empty' }, { action: 'closing' });
      const module = await primeWebViewOpenPath();
      const { dockLayout, addWebViewToDockCalls } =
        makeDockLayoutThatTracksAdds(layoutWithAnchor());

      module.registerDockLayout(dockLayout);
      await vi.waitFor(() =>
        expect(mocks.networkRequest).toHaveBeenCalledWith(
          'windowLayout:emptied',
          '2',
          'born-empty',
        ),
      );
      await flushMicrotasks();

      expect(addWebViewToDockCalls).toEqual([]);
      await expect((await registeredShard()).hasContentArrivedSinceEmptyReport()).resolves.toBe(
        false,
      );
    });

    test('a settings tab counts as content arriving, the same as a web view', async () => {
      respondToGetLayoutAndEmptied(
        { kind: 'entry', layout: layoutWithTab('t1') },
        { action: 'closing' },
      );
      const module = await primeWebViewOpenPath();
      const { dockLayout, loadedLayouts } = makeDockLayoutThatTracksAdds(layoutWithAnchor());
      // A settings tab goes in through `addTabToDock`, which the shared stand-in does not carry
      (dockLayout as unknown as { addTabToDock: unknown }).addTabToDock = vi.fn(() => ({
        type: 'float',
      }));
      module.registerDockLayout(dockLayout);
      await vi.waitFor(() => expect(loadedLayouts.length).toBeGreaterThan(0));
      const shard = await registeredShard();
      await expect(shard.hasContentArrivedSinceEmptyReport()).resolves.toBe(false);

      await shard.openSettingsTab();

      await expect(shard.hasContentArrivedSinceEmptyReport()).resolves.toBe(true);
    });

    test('a window that has held content still answers for the report it is sending now', async () => {
      // The flag answers one question — has anything reached this dock SINCE the report the main
      // process is holding — so every report starts it over. A window that keeps the answer it
      // earned from earlier content says "content arrived" to every report it ever sends, and the
      // main process, which re-checks before acting, then never closes it.
      let releaseEmptiedReport: ((response: unknown) => void) | undefined;
      mocks.networkRequest.mockImplementation(async (requestType: string) => {
        if (requestType === 'windowLayout:get')
          return { kind: 'entry', layout: layoutWithTab('t1') };
        if (requestType !== 'windowLayout:emptied') return undefined;
        // Held open, because the flag has to be read at the moment the main process reads it:
        // while the report it describes is still in flight
        return new Promise((resolve) => {
          releaseEmptiedReport = resolve;
        });
      });
      const module = await primeWebViewOpenPath();
      const { dockLayout, loadedLayouts } = makeDockLayoutThatTracksAdds(layoutWithAnchor());
      // A settings tab goes in through `addTabToDock`, which the shared stand-in does not carry
      (dockLayout as unknown as { addTabToDock: unknown }).addTabToDock = vi.fn(() => ({
        type: 'float',
      }));
      module.registerDockLayout(dockLayout);
      await vi.waitFor(() => expect(loadedLayouts.length).toBeGreaterThan(0));
      const shard = await registeredShard();

      // Content arrives, putting this window on record as having had some
      await shard.openSettingsTab();
      await expect(shard.hasContentArrivedSinceEmptyReport()).resolves.toBe(true);

      // That content goes away again and the window reports the dock emptied. Deliberately not
      // awaited: the report is what this test reads the flag underneath, so it has to still be in
      // flight — the same fire-and-forget shape the dock layout's change handler uses.
      module.handleDockedAreaEmptied(layoutWithNoTabsAnywhere());
      await vi.waitFor(() => expect(releaseEmptiedReport).toBeDefined());

      // Nothing has arrived since THAT report went out, whatever this window held before it
      await expect(shard.hasContentArrivedSinceEmptyReport()).resolves.toBe(false);
      releaseEmptiedReport?.({ action: 'closing' });
    });
  });
});

describe('loadLayout when the saved-layout request fails', () => {
  beforeEach(() => {
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? 'power' : false,
    );
    // A legacy layout is present throughout: a request FAILURE must never read it — only a
    // main-process 'legacy' answer may (otherwise the shared legacy layout would be cloned into
    // whichever window hit the failure)
    localStorage.setItem('dock-saved-layout', serialize(layoutWithTab('legacy-tab')));
  });

  /** Register a dock layout under fake timers and drive the retry delays until the load lands */
  async function registerWindowThroughRetries(simpleLayout: LayoutInfo) {
    vi.useFakeTimers();
    const { registerDockLayout } = await import('@renderer/services/web-view.service-shard');
    const { dockLayout, loadedLayouts } = makeDockLayout(simpleLayout);
    registerDockLayout(dockLayout);
    await vi.advanceTimersByTimeAsync(60_000);
    vi.useRealTimers();
    expect(loadedLayouts.length).toBeGreaterThan(0);
    return { dockLayout, loadedLayouts };
  }

  test('retries a failed request and uses the answer a later attempt brings', async () => {
    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem');
    let getLayoutCalls = 0;
    mocks.networkRequest.mockImplementation(async (requestType: string) => {
      if (requestType !== 'windowLayout:get') return undefined;
      getLayoutCalls += 1;
      if (getLayoutCalls < 3) throw new Error('transport not up yet');
      return { kind: 'entry', layout: layoutWithTab('saved-tab') };
    });

    const { dockLayout, loadedLayouts } = await registerWindowThroughRetries(layoutWithAnchor());

    expect(tabIdsIn(loadedLayouts[loadedLayouts.length - 1])).toEqual(['saved-tab']);
    expect(getItemSpy).not.toHaveBeenCalledWith('dock-saved-layout');
    // Pushes work normally — the load succeeded, just not on the first attempt
    await dockLayout.onLayoutChangeRef.current?.(layoutWithTab('changed'), undefined, undefined);
    expect(layoutPushes()).toHaveLength(1);
  });

  test('when every attempt fails, the window starts empty and layout pushes are held', async () => {
    const getItemSpy = vi.spyOn(Storage.prototype, 'getItem');
    mocks.networkRequest.mockImplementation(async (requestType: string) => {
      if (requestType === 'windowLayout:get') throw new Error('transport is down');
      return undefined;
    });

    const { dockLayout, loadedLayouts } = await registerWindowThroughRetries(layoutWithAnchor());

    // Empty — not the legacy layout and not the harness's testLayout (which holds the anchor tab)
    expect(tabIdsIn(loadedLayouts[loadedLayouts.length - 1])).toEqual([]);
    expect(getItemSpy).not.toHaveBeenCalledWith('dock-saved-layout');

    // A layout change must NOT be pushed: what the dock holds is a fallback, and pushing it would
    // overwrite the user's real saved entry in the main process's structure
    await dockLayout.onLayoutChangeRef.current?.(
      layoutWithTab('fallback-era'),
      undefined,
      undefined,
    );
    expect(layoutPushes()).toEqual([]);
  });

  test('a later successful load lifts the push hold', async () => {
    let interfaceModeCallback: ((newMode: unknown) => Promise<void>) | undefined;
    settingsSubscribeMock.mockImplementation(
      async (_key: string, callback: (newMode: unknown) => Promise<void>) => {
        interfaceModeCallback = callback;
        return async () => true;
      },
    );
    mocks.networkRequest.mockImplementation(async (requestType: string) => {
      if (requestType === 'windowLayout:get') throw new Error('transport is down');
      return undefined;
    });

    const { dockLayout } = await registerWindowThroughRetries(layoutWithAnchor());
    await dockLayout.onLayoutChangeRef.current?.(layoutWithTab('held'), undefined, undefined);
    expect(layoutPushes()).toEqual([]);

    // The transport recovers, and an interface-mode round trip reloads the layout
    respondToGetLayout({ kind: 'entry', layout: layoutWithTab('saved-tab') });
    if (!interfaceModeCallback) throw new Error('interface mode subscription never registered');
    await interfaceModeCallback('simple');
    await interfaceModeCallback('power');

    await dockLayout.onLayoutChangeRef.current?.(
      layoutWithTab('after-recovery'),
      undefined,
      undefined,
    );
    expect(layoutPushes()).toHaveLength(1);
  });

  test('warns again when a second fallback episode starts holding pushes', async () => {
    // The warning is the only sign a window is silently dropping the user's layout changes, and it
    // is latched so one episode does not log per push. The latch was never reset, so a window that
    // fell back, recovered, and fell back again held every push with nothing said at all.
    const { logger } = await import('@shared/services/logger.service');
    let interfaceModeCallback: ((newMode: unknown) => Promise<void>) | undefined;
    settingsSubscribeMock.mockImplementation(
      async (_key: string, callback: (newMode: unknown) => Promise<void>) => {
        interfaceModeCallback = callback;
        return async () => true;
      },
    );
    mocks.networkRequest.mockImplementation(async (requestType: string) => {
      if (requestType === 'windowLayout:get') throw new Error('transport is down');
      return undefined;
    });
    const heldPushWarnings = () =>
      vi
        .mocked(logger.warn)
        .mock.calls.filter(([message]) =>
          String(message).includes('Not pushing dock layout changes'),
        ).length;

    // Episode one: the load fails, the dock falls back, and the first held push says so
    const { dockLayout } = await registerWindowThroughRetries(layoutWithAnchor());
    await dockLayout.onLayoutChangeRef.current?.(layoutWithTab('held-one'), undefined, undefined);
    expect(heldPushWarnings()).toBe(1);

    // The transport recovers and a mode round trip reloads the layout, lifting the hold
    respondToGetLayout({ kind: 'entry', layout: layoutWithTab('saved-tab') });
    if (!interfaceModeCallback) throw new Error('interface mode subscription never registered');
    await interfaceModeCallback('simple');
    await interfaceModeCallback('power');

    // Episode two: the transport goes again, and the next held push has to say so too
    mocks.networkRequest.mockImplementation(async (requestType: string) => {
      if (requestType === 'windowLayout:get') throw new Error('transport is down again');
      return undefined;
    });
    // Bracketed the way `registerWindowThroughRetries` brackets the first episode: this reload runs
    // the same 3-attempt retry loop, and on real timers its two 2-second waits leave the test with
    // no margin against the 5-second default on a loaded runner. Both notifications need the
    // bracket — awaiting the switch to simple under fake timers without advancing them hangs.
    vi.useFakeTimers();
    const backToSimple = interfaceModeCallback('simple');
    await vi.advanceTimersByTimeAsync(60_000);
    await backToSimple;
    const secondFallbackLoad = interfaceModeCallback('power');
    await vi.advanceTimersByTimeAsync(60_000);
    await secondFallbackLoad;
    vi.useRealTimers();
    await dockLayout.onLayoutChangeRef.current?.(layoutWithTab('held-two'), undefined, undefined);

    expect(heldPushWarnings()).toBe(2);
  });

  test('a window on a fallback layout does not report itself born empty', async () => {
    mocks.networkRequest.mockImplementation(async (requestType: string) => {
      if (requestType === 'windowLayout:get') throw new Error('transport is down');
      return undefined;
    });

    await registerWindowThroughRetries(layoutWithAnchor());

    // The fallback dock is empty, but it is not the user's layout: this window keeps the behavior
    // it had before windows started reporting emptiness at all
    expect(mocks.networkRequest).not.toHaveBeenCalledWith(
      'windowLayout:emptied',
      expect.anything(),
      expect.anything(),
    );
  });
});

describe('a window the main process has told is closing', () => {
  /**
   * Stand the shard up in a window whose emptiness report was answered `closing`.
   *
   * Deliberately without a web view provider or a theme stubbed in: an open or an adopt that got as
   * far as the provider would fail with a `TypeError` off the empty service mock instead of the
   * refusal these tests are about, so the refusal has to happen before any of that to pass.
   */
  async function windowToldItIsClosing() {
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? 'power' : false,
    );
    // `closing` rather than the default `open-home`: these tests are about the latch that answer
    // sets, so this is the one place that has to ask for it.
    mocks.networkRequest.mockImplementation(async (requestType: string) => {
      if (requestType === 'windowLayout:get') return { kind: 'empty' };
      if (requestType === 'windowLayout:emptied') return { action: 'closing' };
      return undefined;
    });
    const module = await import('@renderer/services/web-view.service-shard');
    await module.startWebViewServiceShard();
    const { dockLayout, loadedLayouts } = makeDockLayout(layoutWithAnchor());
    module.registerDockLayout(dockLayout);
    await vi.waitFor(() => expect(loadedLayouts.length).toBeGreaterThan(0));
    await vi.waitFor(() =>
      expect(mocks.networkRequest).toHaveBeenCalledWith('windowLayout:emptied', '2', 'born-empty'),
    );
    // Let the answer to that report land before anything asks this window to do work
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 0);
    });
    return registeredShard();
  }

  test('refuses a web view moved into it rather than losing it with the window', async () => {
    const shard = await windowToldItIsClosing();

    await expect(
      shard.adoptWebView({ id: 'moved-view', webViewType: 'test.type' }),
    ).rejects.toThrow(/closing/);
  });

  test('refuses to open a web view in itself', async () => {
    const shard = await windowToldItIsClosing();

    await expect(shard.openWebView('test.type')).rejects.toThrow(/closing/);
  });

  test('refuses to open a settings tab in itself', async () => {
    // A settings tab is routed work like any other: the main process picks the window it lands in,
    // and one whose close is decided takes the tab with it moments later
    const shard = await windowToldItIsClosing();

    await expect(shard.openSettingsTab()).rejects.toThrow(/closing/);
  });

  test('throws rather than answering nothing, which would read as a provider declining', async () => {
    const shard = await windowToldItIsClosing();
    // A provider that declines every open, so that a shard which did NOT refuse would resolve
    // `undefined` here rather than throw. `undefined` is the established "the provider chose not to
    // create it" answer, and the router acts on it by cleaning up as though the open had been
    // considered and turned down — which is not what happened.
    getWebViewProviderMock.mockImplementation(async () => ({ getWebView: async () => undefined }));

    await expect(shard.openWebView('test.type')).rejects.toThrow();
  });
});

describe('a dock emptied by removal while running on a fallback layout', () => {
  test('reports nothing — a fallback dock made empty is treated like one born empty', async () => {
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? 'power' : false,
    );
    mocks.networkRequest.mockImplementation(async (requestType: string) => {
      if (requestType === 'windowLayout:get') throw new Error('transport is down');
      return undefined;
    });
    const module = await import('@renderer/services/web-view.service-shard');
    // Docking Home waits on the shard having started, and this window docks Home now
    await module.startWebViewServiceShard();
    vi.useFakeTimers();
    const { dockLayout, loadedLayouts } = makeDockLayout(layoutWithAnchor());
    module.registerDockLayout(dockLayout);
    await vi.advanceTimersByTimeAsync(60_000);
    vi.useRealTimers();
    expect(loadedLayouts.length).toBeGreaterThan(0);

    await module.handleDockedAreaEmptied(layoutWithNoTabsAnywhere());

    // Same guard as born-empty: reporting would have main close this window and rewrite the
    // persisted structure without it — deleting the saved entry the held pushes exist to protect
    expect(mocks.networkRequest).not.toHaveBeenCalledWith(
      'windowLayout:emptied',
      expect.anything(),
      expect.anything(),
    );
  });

  test('docks Home rather than leaving the user a blank window', async () => {
    // Not reporting is not the same as doing nothing: this window's dock is empty and its user has
    // nothing left to open anything from. Home fills it here, where it costs nothing — the pushes
    // this window makes are held from persistence anyway.
    mocks.networkRequest.mockImplementation(async (requestType: string) => {
      if (requestType === 'windowLayout:get') throw new Error('transport is down');
      return undefined;
    });
    vi.useFakeTimers();
    const module = await primeWebViewOpenPath();
    const { dockLayout, loadedLayouts, addWebViewToDockCalls } =
      makeDockLayoutThatTracksAdds(layoutWithAnchor());
    module.registerDockLayout(dockLayout);
    await vi.advanceTimersByTimeAsync(60_000);
    vi.useRealTimers();
    expect(loadedLayouts.length).toBeGreaterThan(0);

    await module.handleDockedAreaEmptied(layoutWithNoTabsAnywhere());

    expect(addWebViewToDockCalls).toEqual([
      expect.objectContaining({ webViewType: 'platformGetResources.home' }),
    ]);
  });

  test('a Home open that fails is logged rather than left as an unhandled rejection', async () => {
    // The dock layout's change handler does not await this, so a throw escaping it would surface as
    // an unhandled rejection with nothing to attribute it to
    mocks.networkRequest.mockImplementation(async (requestType: string) => {
      if (requestType === 'windowLayout:get') throw new Error('transport is down');
      return undefined;
    });
    const module = await import('@renderer/services/web-view.service-shard');
    // Started, but with no web view provider stubbed in, so opening Home cannot get past the
    // provider lookup
    await module.startWebViewServiceShard();
    vi.useFakeTimers();
    const { dockLayout, loadedLayouts } = makeDockLayout(layoutWithAnchor());
    module.registerDockLayout(dockLayout);
    await vi.advanceTimersByTimeAsync(60_000);
    vi.useRealTimers();
    expect(loadedLayouts.length).toBeGreaterThan(0);

    await expect(
      module.handleDockedAreaEmptied(layoutWithNoTabsAnywhere()),
    ).resolves.toBeUndefined();
  });
});

describe('loadLayout discards a load a newer one has superseded', () => {
  beforeEach(() => {
    // This suite drives the switch to Simple too, so it needs the same ordinary route: a real
    // one-window answer for `platform.getWindows` naming this window as the primary. Without it the
    // switch would reach its body only because the question failed. Derived from whatever window id
    // the test is running as, so it cannot fight a test that chooses its own.
    sendCommandMock.mockReset();
    sendCommandMock.mockImplementation(async (command: string) =>
      command === 'platform.getWindows'
        ? [{ windowId: globalThis.windowId, label: '', isMain: true }]
        : undefined,
    );
  });

  /**
   * Let every already-scheduled continuation run. A superseded load produces no observable call, so
   * there is nothing to wait FOR — drain the queue instead and then assert nothing arrived. Several
   * turns because the tail of a load awaits the saved-layout request and then the supplement
   * flags.
   */
  async function settle() {
    for (let turn = 0; turn < 5; turn += 1)
      // Draining is inherently sequential
      // eslint-disable-next-line no-await-in-loop
      await new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
      });
  }

  test('a slow initial load must not replace the layout of the mode the user switched to', async () => {
    let interfaceMode = 'power';
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? interfaceMode : false,
    );
    let interfaceModeCallback: ((newMode: unknown) => Promise<void>) | undefined;
    settingsSubscribeMock.mockImplementation(
      async (_key: string, callback: (newMode: unknown) => Promise<void>) => {
        interfaceModeCallback = callback;
        return async () => true;
      },
    );
    // Hold the initial load's saved-layout request open, the way a slow (or retrying) main process
    // would: it takes seconds, and the user can act during them
    let answerFirstGet: ((response: unknown) => void) | undefined;
    let getLayoutCalls = 0;
    mocks.networkRequest.mockImplementation(async (requestType: string) => {
      if (requestType !== 'windowLayout:get') return undefined;
      getLayoutCalls += 1;
      if (getLayoutCalls > 1) return { kind: 'empty' };
      return new Promise((resolve) => {
        answerFirstGet = resolve;
      });
    });

    const { registerDockLayout } = await import('@renderer/services/web-view.service-shard');
    const { dockLayout, loadedLayouts } = makeDockLayout(layoutWithAnchor());
    registerDockLayout(dockLayout);
    await vi.waitFor(() => expect(getLayoutCalls).toBe(1));

    // The user switches to simple mode while the initial load is still waiting on main. That load
    // completes and swaps in the static simple layout.
    interfaceMode = 'simple';
    if (!interfaceModeCallback) throw new Error('interface mode subscription never registered');
    await interfaceModeCallback('simple');
    // No project is cached and none resolves, so the switch falls back to the bare `loadLayout()`
    // no-arg branch, which mints the baked anchor tab a fresh id rather than keeping its literal.
    const idsAfterModeSwitch = tabIdsIn(loadedLayouts[loadedLayouts.length - 1]);
    expect(idsAfterModeSwitch).not.toContain('anchor-tab');
    expect(idsAfterModeSwitch.length).toBeGreaterThan(0);
    const loadsBeforeTheLateAnswer = loadedLayouts.length;

    // Main finally answers the first request — with the power layout the user has already left
    if (!answerFirstGet) throw new Error('the saved-layout request was never made');
    answerFirstGet({ kind: 'entry', layout: layoutWithTab('stale-power-tab') });
    await settle();

    // The stale answer must not reach the dock: loading it would replace the whole layout, wiping
    // whatever the user has done since the switch
    expect(loadedLayouts).toHaveLength(loadsBeforeTheLateAnswer);
    expect(tabIdsIn(loadedLayouts[loadedLayouts.length - 1])).not.toContain('stale-power-tab');

    // Keep the dangling dock-layout registration from leaking into the next test
    dockLayout.onLayoutChangeRef.current = undefined;
  });

  test('a superseded load leaves the interface-mode cache on the newer load’s reading', async () => {
    // The cache decides whether `saveLayout` pushes at all, so a stale writer turns a power-mode
    // session's layout changes into silent no-ops
    let interfaceMode = 'simple';
    let releaseFirstModeRead: (() => void) | undefined;
    let modeReads = 0;
    settingsGetMock.mockImplementation(async (key: string) => {
      if (key !== 'platform.interfaceMode') return false;
      modeReads += 1;
      if (modeReads > 1) return interfaceMode;
      // Park the initial load on its very first read, before it can seed the cache
      await new Promise<void>((resolve) => {
        releaseFirstModeRead = resolve;
      });
      return 'simple';
    });
    let interfaceModeCallback: ((newMode: unknown) => Promise<void>) | undefined;
    settingsSubscribeMock.mockImplementation(
      async (_key: string, callback: (newMode: unknown) => Promise<void>) => {
        interfaceModeCallback = callback;
        return async () => true;
      },
    );
    respondToGetLayout({ kind: 'empty' });

    const { registerDockLayout } = await import('@renderer/services/web-view.service-shard');
    const { dockLayout } = makeDockLayout(layoutWithAnchor());
    registerDockLayout(dockLayout);
    await vi.waitFor(() => expect(releaseFirstModeRead).toBeDefined());

    // The user switches to power mode; that load runs to completion and leaves the cache on 'power'
    interfaceMode = 'power';
    if (!interfaceModeCallback) throw new Error('interface mode subscription never registered');
    await interfaceModeCallback('power');

    // Only now does the initial load's mode read come back — with 'simple', the stale reading
    if (!releaseFirstModeRead) throw new Error('the initial mode read never happened');
    releaseFirstModeRead();
    await settle();

    // Power-mode layout changes must still be pushed
    await dockLayout.onLayoutChangeRef.current?.(layoutWithTab('after'), undefined, undefined);
    expect(layoutPushes()).toHaveLength(1);
  });

  test('a superseded load must not declare the window fallback-bound after a newer load succeeded', async () => {
    // The initial load's saved-layout request retries for seconds, which is exactly long enough for
    // a mode round-trip to start and finish inside it. If the initial load's eventual failure still
    // latched the fallback flag, it would hold every layout push for the rest of the session — on
    // behalf of a load whose answer was already thrown away.
    let interfaceMode = 'power';
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? interfaceMode : false,
    );
    let interfaceModeCallback: ((newMode: unknown) => Promise<void>) | undefined;
    settingsSubscribeMock.mockImplementation(
      async (_key: string, callback: (newMode: unknown) => Promise<void>) => {
        interfaceModeCallback = callback;
        return async () => true;
      },
    );
    let failLastAttempt: ((reason: Error) => void) | undefined;
    let getLayoutCalls = 0;
    mocks.networkRequest.mockImplementation(async (requestType: string) => {
      if (requestType !== 'windowLayout:get') return undefined;
      getLayoutCalls += 1;
      // The initial load's first two attempts fail outright; its third hangs until this test fails
      // it, so the load that supersedes it (call 4) can finish first
      if (getLayoutCalls <= 2) throw new Error('transport is down');
      if (getLayoutCalls === 3)
        return new Promise((_resolve, reject) => {
          failLastAttempt = reject;
        });
      return { kind: 'entry', layout: layoutWithTab('saved-tab') };
    });

    vi.useFakeTimers();
    const { registerDockLayout } = await import('@renderer/services/web-view.service-shard');
    const { dockLayout } = makeDockLayout(layoutWithAnchor());
    registerDockLayout(dockLayout);
    // Drive the two retry delays so the initial load reaches its final, hanging attempt
    await vi.advanceTimersByTimeAsync(60_000);
    vi.useRealTimers();
    expect(getLayoutCalls).toBe(3);

    // The user round-trips through simple mode and back while that attempt hangs. The load that
    // brings them back to power gets a real answer, so this window is NOT on a fallback layout.
    if (!interfaceModeCallback) throw new Error('interface mode subscription never registered');
    interfaceMode = 'simple';
    await interfaceModeCallback('simple');
    interfaceMode = 'power';
    await interfaceModeCallback('power');
    expect(getLayoutCalls).toBe(4);

    // Only now does the superseded load give up
    if (!failLastAttempt) throw new Error('the final attempt was never made');
    failLastAttempt(new Error('transport is down'));
    await settle();

    await dockLayout.onLayoutChangeRef.current?.(layoutWithTab('after'), undefined, undefined);
    expect(layoutPushes()).toHaveLength(1);
  });
});

describe('openOrReloadWebView docks into the layout the window was showing when it started', () => {
  test('does not add a fresh open to the dock a mode switch replaced while its provider was still running', async () => {
    let interfaceMode = 'simple';
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? interfaceMode : false,
    );
    let interfaceModeCallback: ((newMode: unknown) => Promise<void>) | undefined;
    settingsSubscribeMock.mockImplementation(
      async (_key: string, callback: (newMode: unknown) => Promise<void>) => {
        interfaceModeCallback = callback;
        return async () => true;
      },
    );
    respondToGetLayout({ kind: 'entry', layout: layoutWithTab('power-tab') });

    const host = await importHost();
    const fakeDockLayout = createFakeDockLayout(layoutWithAnchor());
    host.registerDockLayout(fakeDockLayout);
    await vi.waitFor(() => expect(fakeDockLayout.loadLayout).toHaveBeenCalledTimes(1));

    // The provider is held open, the way a slow extension would leave it — nothing about this
    // window's dock has changed yet, so this open's own pre-provider checks sail through.
    let releaseGetWebView: (() => void) | undefined;
    getWebViewProviderMock.mockImplementation(async () => ({
      getWebView: async (saved: { id: string; webViewType: string }) =>
        new Promise((resolve) => {
          releaseGetWebView = () =>
            resolve({
              id: saved.id,
              webViewType: saved.webViewType,
              contentType: 'html',
              content: '<p>held</p>',
              state: {},
            });
        }),
    }));
    const opening = host.openOrReloadWebView({ id: 'fresh-tab', webViewType: 'test.type' });
    await vi.waitFor(() => expect(releaseGetWebView).toBeDefined());

    // While the provider is still thinking, the user switches to Power mode. That switch's whole
    // load — start to finish — runs inside the gap the open is waiting through.
    interfaceMode = 'power';
    if (!interfaceModeCallback) throw new Error('interface mode subscription never registered');
    await interfaceModeCallback('power');
    expect(fakeDockLayout.loadLayout).toHaveBeenCalledTimes(2);
    expect(tabIdsIn(vi.mocked(fakeDockLayout.loadLayout).mock.calls[1][0])).toContain('power-tab');

    // Now the provider answers. The mode switch is already over, so a wait for a load in flight
    // finds nothing left to wait for — only noticing the generation moved on catches this.
    if (!releaseGetWebView) throw new Error('the provider was never asked');
    releaseGetWebView();

    await expect(opening).resolves.toBeUndefined();
    expect(fakeDockLayout.addWebViewToDock).not.toHaveBeenCalled();
  });
});

describe('saveLayout pushes this window’s layout to the main process', () => {
  beforeEach(() => {
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? 'power' : false,
    );
  });

  test('a power-mode layout change pushes the reconciled layout with this window’s id', async () => {
    const { dockLayout } = await registerWindow(layoutWithAnchor());

    // A duplicated tab proves the layout is reconciled on the way out
    const changedLayout = {
      dockbox: {
        mode: 'horizontal',
        children: [
          { tabs: [{ id: 'kept', tabType: TAB_TYPE_WEBVIEW }] },
          { tabs: [{ id: 'kept', tabType: TAB_TYPE_WEBVIEW }] },
        ],
      },
    } as unknown as LayoutInfo;
    await dockLayout.onLayoutChangeRef.current?.(changedLayout, undefined, undefined);

    expect(layoutPushes()).toEqual([
      [
        '2',
        {
          dockbox: {
            mode: 'horizontal',
            children: [{ tabs: [{ id: 'kept', tabType: TAB_TYPE_WEBVIEW }] }],
          },
        },
      ],
    ]);
  });

  test('a simple-mode layout change pushes nothing', async () => {
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? 'simple' : false,
    );
    const { dockLayout } = await registerWindow(layoutWithAnchor());

    await dockLayout.onLayoutChangeRef.current?.(layoutWithTab('ephemeral'), undefined, undefined);

    expect(layoutPushes()).toEqual([]);
  });

  test('a layout change before the initial load lands pushes nothing', async () => {
    // Until the initial load lands, the dock holds rc-dock's empty default rather than anything of
    // this window's. Pushing that would replace the saved entry with an empty layout — and an entry
    // that HAS a layout is no longer eligible for the legacy fallback, so the window would start
    // empty from then on.
    const heldGet = holdGetLayout();

    const { registerDockLayout } = await import('@renderer/services/web-view.service-shard');
    const { dockLayout, loadedLayouts } = makeDockLayout(layoutWithAnchor());
    registerDockLayout(dockLayout);
    await vi.waitFor(() => expect(heldGet.hasRequest()).toBe(true));

    await dockLayout.onLayoutChangeRef.current?.(
      layoutWithTab('rc-dock-default'),
      undefined,
      undefined,
    );
    expect(layoutPushes()).toEqual([]);

    // Once the saved layout lands, pushes resume from there
    heldGet.answerWith({ kind: 'entry', layout: layoutWithTab('saved-tab') });
    await vi.waitFor(() => expect(loadedLayouts.length).toBeGreaterThan(0));

    await dockLayout.onLayoutChangeRef.current?.(layoutWithTab('after'), undefined, undefined);
    expect(layoutPushes()).toHaveLength(1);
  });

  test('a layout change while the switch to power is still loading pushes nothing', async () => {
    // The switch to power flips the mode cache before the saved power layout can reach the dock, so
    // for the length of that load the dock still holds the SIMPLE layout while pushes are armed. A
    // web view writing state or focus moving in that window (both run through the dock's
    // onLayoutChange) would push the simple layout as this window's power layout, destroying the
    // saved one for good.
    let interfaceMode = 'simple';
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? interfaceMode : false,
    );
    let interfaceModeCallback: ((newMode: unknown) => Promise<void>) | undefined;
    settingsSubscribeMock.mockImplementation(
      async (_key: string, callback: (newMode: unknown) => Promise<void>) => {
        interfaceModeCallback = callback;
        return async () => true;
      },
    );
    // Hold the power-mode load's saved-layout request open the way a slow main process would
    const heldGet = holdGetLayout();

    const { dockLayout, loadedLayouts } = await registerWindow(layoutWithAnchor());
    if (!interfaceModeCallback) throw new Error('interface mode subscription never registered');

    interfaceMode = 'power';
    const switchToPower = interfaceModeCallback('power');
    await vi.waitFor(() => expect(heldGet.hasRequest()).toBe(true));

    // The dock still holds the simple layout at this point
    await dockLayout.onLayoutChangeRef.current?.(
      layoutWithTab('still-the-simple-layout'),
      undefined,
      undefined,
    );
    expect(layoutPushes()).toEqual([]);

    // Once the saved power layout lands, it is what the dock gets — and pushes resume from there
    heldGet.answerWith({ kind: 'entry', layout: layoutWithTab('saved-power-tab') });
    await switchToPower;
    expect(tabIdsIn(loadedLayouts[loadedLayouts.length - 1])).toEqual(['saved-power-tab']);

    await dockLayout.onLayoutChangeRef.current?.(layoutWithTab('after'), undefined, undefined);
    expect(layoutPushes()).toHaveLength(1);
  });

  test('a layout change after a load throws pushes nothing', async () => {
    // A load that throws leaves the dock exactly where the hold exists to protect it: holding the
    // old mode's layout, with pushes armed under the new mode. Releasing on the way out — the
    // obvious way to keep a failure from wedging persistence for the session — would resume pushes
    // into precisely that state, so the marker stays behind instead and the next load that reaches
    // the dock is what lifts the hold.
    // Switching TO power, so the push that follows is one simple mode would not have blocked anyway
    let failModeRead = false;
    settingsGetMock.mockImplementation(async (key: string) => {
      if (key !== 'platform.interfaceMode') return false;
      if (failModeRead) throw new Error('settings service is down');
      return 'simple';
    });
    let interfaceModeCallback: ((newMode: unknown) => Promise<void>) | undefined;
    settingsSubscribeMock.mockImplementation(
      async (_key: string, callback: (newMode: unknown) => Promise<void>) => {
        interfaceModeCallback = callback;
        return async () => true;
      },
    );
    respondToGetLayout({ kind: 'entry', layout: layoutWithTab('saved-tab') });

    const { dockLayout } = await registerWindow(layoutWithAnchor());
    if (!interfaceModeCallback) throw new Error('interface mode subscription never registered');

    // The switch's own load cannot even read the mode, so it never reaches the dock — but the mode
    // cache is already on 'power', so `saveLayout` is armed
    failModeRead = true;
    await interfaceModeCallback('power');

    await dockLayout.onLayoutChangeRef.current?.(
      layoutWithTab('after-throw'),
      undefined,
      undefined,
    );
    expect(layoutPushes()).toEqual([]);
  });

  test('an abandoned load must not hold pushes once a newer load has reached the dock', async () => {
    // The hold tracks which load's layout is IN the dock, not how many loads are running. A load
    // that is superseded can sit in its saved-layout request for a long time (it retries, and the
    // request itself may never settle), and it ends without ever writing the dock — so once a newer
    // load HAS written the dock, the abandoned one must not keep layout changes from being saved.
    // Counting loads in flight instead would silently stop persisting for the rest of the session.
    let interfaceMode = 'power';
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? interfaceMode : false,
    );
    let interfaceModeCallback: ((newMode: unknown) => Promise<void>) | undefined;
    settingsSubscribeMock.mockImplementation(
      async (_key: string, callback: (newMode: unknown) => Promise<void>) => {
        interfaceModeCallback = callback;
        return async () => true;
      },
    );
    // The initial power load parks on a saved-layout request that never comes back
    const abandonedGet = holdGetLayout();
    const { registerDockLayout } = await import('@renderer/services/web-view.service-shard');
    const { dockLayout } = makeDockLayout(layoutWithAnchor());
    registerDockLayout(dockLayout);
    await vi.waitFor(() => expect(abandonedGet.hasRequest()).toBe(true));

    // The user round-trips through simple and back; this time the power load gets an answer and
    // reaches the dock, superseding the parked one
    if (!interfaceModeCallback) throw new Error('interface mode subscription never registered');
    interfaceMode = 'simple';
    await interfaceModeCallback('simple');
    interfaceMode = 'power';
    respondToGetLayout({ kind: 'entry', layout: layoutWithTab('saved-power-tab') });
    await interfaceModeCallback('power');

    // The abandoned load is still parked, but the dock holds this window's layout — pushes must work
    await dockLayout.onLayoutChangeRef.current?.(layoutWithTab('after'), undefined, undefined);
    expect(layoutPushes()).toHaveLength(1);

    // Keep the dangling dock-layout registration from leaking into the next test
    dockLayout.onLayoutChangeRef.current = undefined;
  });
});

describe('isWebViewNonceCorrect', () => {
  beforeEach(() => {
    vi.resetModules();
    newNonceMock.mockClear();
  });

  it('returns false for a web view that was never minted a nonce, without minting one as a side effect', async () => {
    const host = await importHost();

    expect(host.isWebViewNonceCorrect('never-opened', 'guessed-nonce')).toBe(false);

    // The regression this guards: `isWebViewNonceCorrect` must be a pure read of the nonce map, not
    // a call through the mint-if-absent `getWebViewNonce` — minting here would leave an
    // unbounded-lifetime map entry for an id nothing will ever legitimately open or close.
    expect(newNonceMock).not.toHaveBeenCalled();
  });

  it('returns true for the nonce legitimately minted when the web view was opened, and false for any other value', async () => {
    const host = await importHost();
    host.registerDockLayout(createFakeDockLayout());
    const webViewId = 'nonce-test-tab';
    let mintedNonce: string | undefined;
    getWebViewProviderMock.mockResolvedValue({
      getWebView: vi.fn(async (_savedDefinition: unknown, _options: unknown, nonce: string) => {
        mintedNonce = nonce;
        return { id: webViewId, webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE, content: '' };
      }),
    });

    await host.openOrReloadWebView(
      { id: webViewId, webViewType: SCRIPTURE_EDITOR_WEBVIEW_TYPE },
      { type: 'tab' },
      {},
    );

    if (!mintedNonce) throw new Error('getWebView was never called with a nonce');
    expect(host.isWebViewNonceCorrect(webViewId, mintedNonce)).toBe(true);
    expect(host.isWebViewNonceCorrect(webViewId, 'some-other-guess')).toBe(false);
  });
});

describe('registerDockLayout unregister', () => {
  beforeEach(() => {
    vi.resetModules();
    settingsGetMock.mockReset();
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? 'power' : false,
    );
    settingsSubscribeMock.mockReset();
  });

  it('logs a warning rather than throwing when the platform.interfaceMode unsubscriber rejects', async () => {
    const rejectingUnsub = vi.fn(async () => {
      throw new Error('unsub failed');
    });
    settingsSubscribeMock.mockImplementation(async () => rejectingUnsub);
    const host = await importHost();
    const { logger } = await import('@shared/services/logger.service');

    const unregister = host.registerDockLayout(createFakeDockLayout());
    // Let `subscribeToInterfaceMode`'s single `await settingsService.subscribe(...)` resolve and
    // assign `unsubscribeInterfaceMode` before tearing down, so `unregister()` below exercises the
    // already-subscribed teardown path (`runUnsubscribe`) rather than the early
    // `unsubscribeRequested` race that tears down inside the subscribe call itself.
    await vi.waitFor(() => expect(settingsSubscribeMock).toHaveBeenCalled());
    await Promise.resolve();
    await Promise.resolve();

    unregister();

    await vi.waitFor(() => expect(rejectingUnsub).toHaveBeenCalled());
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining(
        'Dock layout failed to unsubscribe from platform.interfaceMode: unsub failed',
      ),
    );
  });
});

describe('setDetachedScrRef', () => {
  /**
   * Register the shard over a dock layout that accepts every update, and hand back both the
   * published shard object and the updates the dock layout was asked to make.
   */
  async function shardOverLiveDockLayout() {
    const updates: { webViewId: string; updateInfo: unknown }[] = [];
    const module = await import('@renderer/services/web-view.service-shard');
    const { networkObjectService } = await import('@shared/services/network-object.service');
    const dockLayout = {
      onLayoutChangeRef: { current: undefined },
      loadLayout: () => {},
      getAllWebViewDefinitions: () => [],
      updateWebViewDefinition: (webViewId: string, updateInfo: unknown) => {
        updates.push({ webViewId, updateInfo });
        return true;
      },
      getWebViewDefinition: () => undefined,
      simpleLayout: layoutWithAnchor(),
      testLayout: layoutWithAnchor(),
    } as unknown as PapiDockLayout;
    module.registerDockLayout(dockLayout);
    await module.startWebViewServiceShard();
    const [, shard] = vi.mocked(networkObjectService.set).mock.calls[0];
    return {
      shard: shard as unknown as {
        setDetachedScrRef: (webViewId: string, scrRef: unknown) => Promise<boolean>;
      },
      updates,
    };
  }

  const validScrRef = { book: 'MAT', chapterNum: 1, verseNum: 1 };

  test('moves a detached web view to the reference it is given', async () => {
    const { shard, updates } = await shardOverLiveDockLayout();

    expect(await shard.setDetachedScrRef('some-web-view', validScrRef)).toBe(true);
    expect(updates).toEqual([
      { webViewId: 'some-web-view', updateInfo: { scrollGroupScrRef: validScrRef } },
    ]);
  });

  test('refuses a scroll group id where an independent reference belongs', async () => {
    // `scrollGroupScrRef` is a union, and a number in it means "follow this scroll group". This
    // method moves a web view that carries its OWN reference, and its arguments arrive off the wire
    // untyped — so without a check, a numeric one attaches a detached web view to a group instead,
    // which is a change to the definition beyond anything this method is able to be asked for
    const { shard, updates } = await shardOverLiveDockLayout();

    expect(await shard.setDetachedScrRef('some-web-view', 0)).toBe(false);
    expect(await shard.setDetachedScrRef('some-web-view', 3)).toBe(false);
    expect(updates).toEqual([]);
  });

  test('refuses anything else that is not shaped like a Scripture reference', async () => {
    const { shard, updates } = await shardOverLiveDockLayout();

    expect(await shard.setDetachedScrRef('some-web-view', undefined)).toBe(false);
    expect(await shard.setDetachedScrRef('some-web-view', { book: 'MAT' })).toBe(false);
    expect(await shard.setDetachedScrRef('some-web-view', 'MAT 1:1')).toBe(false);
    expect(updates).toEqual([]);
  });
});

describe('a failed dock add rolls back what the open already did', () => {
  test('emits the close event and evicts state when addWebViewToDock throws', async () => {
    const module = await import('@renderer/services/web-view.service-shard');
    const { localThemeService } = await import('@renderer/services/theme.service');
    // Provider succeeds — the failure comes later, at the dock
    getWebViewProviderMock.mockImplementation(async () => ({
      getWebView: async (saved: { id: string }) => ({
        id: saved.id,
        webViewType: 'test.type',
        contentType: 'html',
        content: '<p>content</p>',
        state: { some: 'state' },
      }),
    }));
    // `openOrReloadWebView` builds the injected theme stylesheet from `theme.cssVariables` before
    // it ever reaches the dock add, so the stub needs that field even though nothing in this test
    // reads it back.
    // `localThemeService` is mocked as `{}` (see the file-level mock above); same untyped-attach
    // reasoning as the provider stub above requires the assertion here too.
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    (localThemeService as { getCurrentThemeSync?: unknown }).getCurrentThemeSync = vi.fn(() => ({
      cssVariables: {},
    }));
    // This test is about a dock add that throws, not about emptiness. The window loads an empty
    // layout (the shared default), so it reports born-empty — and the shared answer to that report
    // is `closing`, which makes the shard refuse this open before it ever reaches the dock. Answer
    // `stay` so the open gets as far as the failure this test exists to cover.
    mocks.networkRequest.mockImplementation(async (requestType: string) => {
      if (requestType === 'windowLayout:get') return { kind: 'empty' };
      if (requestType === 'windowLayout:emptied') return { action: 'stay' };
      return undefined;
    });
    await module.startWebViewServiceShard();
    const { dockLayout } = await registerWindow(layoutWithTab('unrelated-tab'));
    // `dockLayout` comes back from `makeDockLayout` typed as the full `PapiDockLayout`; overriding
    // one method to throw needs the same untyped-attach assertion as the stubs above.
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    (dockLayout as { addWebViewToDock?: unknown }).addWebViewToDock = vi.fn(() => {
      throw new Error('Replacing tab failed: target not found');
    });

    await expect(
      module.openWebView('test.type', { type: 'replace-tab', targetTabId: 'gone-tab' }),
    ).rejects.toThrow('Replacing tab failed');

    const { deleteFullWebViewStateById } = await import(
      '@renderer/services/web-view-state.service'
    );
    expect(deleteFullWebViewStateById).toHaveBeenCalledTimes(1);
    const closeEmitter = [...mocks.bufferedEmitters.entries()].find(([name]) =>
      /close/i.test(name),
    )?.[1];
    if (!closeEmitter) throw new Error('close emitter was never created');
    expect(closeEmitter.emit).toHaveBeenCalledWith(
      expect.objectContaining({
        webView: expect.objectContaining({ webViewType: 'test.type' }),
      }),
    );
  });
});

describe('captureAndCloseWebView', () => {
  test('a load in flight is read only after it settles, so a web view it drops is never captured', async () => {
    const TARGET_WEB_VIEW_ID = 'target-web-view';
    let interfaceMode = 'simple';
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? interfaceMode : false,
    );
    let interfaceModeCallback: ((newMode: unknown) => Promise<void>) | undefined;
    settingsSubscribeMock.mockImplementation(
      async (_key: string, callback: (newMode: unknown) => Promise<void>) => {
        interfaceModeCallback = callback;
        return async () => true;
      },
    );
    // Hold the power-mode load's saved-layout request open the way a slow main process would. The
    // initial (simple-mode) load below never touches this — simple mode loads the static
    // `simpleLayout` directly — so it lands with the target web view already in the dock before this
    // hold ever matters.
    const heldGet = holdGetLayout();

    const module = await primeWebViewOpenPath();
    const { dockLayout, loadedLayouts, removeTabFromDockCalls, getCurrentWebViewId } =
      makeDockLayoutTrackingOneWebView(layoutWithTab(TARGET_WEB_VIEW_ID));
    module.registerDockLayout(dockLayout);
    // Simple mode's initial load is a baked default, so the target tab lands under a freshly
    // minted id rather than the `TARGET_WEB_VIEW_ID` literal - wait for that mint to land, then
    // read back the live id the rest of this test operates on.
    await vi.waitFor(() => expect(loadedLayouts.length).toBeGreaterThan(0));
    const mintedTargetWebViewId = getCurrentWebViewId();
    if (!mintedTargetWebViewId) throw new Error('expected the target tab to receive a minted id');
    await vi.waitFor(() =>
      expect(dockLayout.getWebViewDefinition(mintedTargetWebViewId)).toBeDefined(),
    );
    if (!interfaceModeCallback) throw new Error('interface mode subscription never registered');

    // The premise the rest of this test depends on: the dock genuinely holds the web view right
    // before the second load starts, which is what makes that load register as one `loadLayout`
    // tracks as in flight (see its `webViewsBeforeLoad.length > 0` check) rather than the wait this
    // test exists to pin being a no-op.
    expect(dockLayout.getAllWebViewDefinitions().length).toBeGreaterThan(0);

    interfaceMode = 'power';
    const switchToPower = interfaceModeCallback('power');
    // The load is genuinely parked mid-flight, not merely started
    await vi.waitFor(() => expect(heldGet.hasRequest()).toBe(true));

    const shard = await registeredShard();
    const capturePromise = shard.captureAndCloseWebView(mintedTargetWebViewId);

    // The load lands with a layout that no longer holds the target web view
    heldGet.answerWith({ kind: 'entry', layout: layoutWithTab('other-tab') });
    await switchToPower;

    await expect(capturePromise).resolves.toBeUndefined();
    expect(removeTabFromDockCalls).toEqual([]);
  });
});

describe('content zoom wiring', () => {
  /**
   * Answer every `windowLayout:*` request so an empty-dock born-empty report never docks Home
   * (action `stay`) — these tests open one web view directly and assert on exactly that one add.
   */
  function respondToLayoutRequestsWithoutOpeningHome() {
    mocks.networkRequest.mockImplementation(async (requestType: string) => {
      if (requestType === 'windowLayout:get') return { kind: 'empty' };
      if (requestType === 'windowLayout:emptied') return { action: 'stay' };
      return undefined;
    });
  }

  test('bakes the default, the known levels and the bootstrap script into a React web view head', async () => {
    respondToLayoutRequestsWithoutOpeningHome();
    const module = await primeWebViewOpenPath();
    const { dockLayout, addWebViewToDockCalls } = makeDockLayoutThatTracksAdds(layoutWithAnchor());
    module.registerDockLayout(dockLayout);

    await module.openWebView('test.type', { type: 'tab' });

    expect(addWebViewToDockCalls).toHaveLength(1);
    const content = String(addWebViewToDockCalls[0].content);
    expect(content).toContain('id="platform-content-zoom-styles"');
    expect(content).toContain('--platform-content-zoom-default:1.3');
    expect(content).toContain('--platform-content-zoom-main:1.2');
    expect(content).toContain('--platform-content-zoom-footnotes:0.9');
    expect(content).toContain('[data-platform-content-zoom-root="footnotes"]');
    expect(content).toContain('platform.webViewContentZoomIn');
    expect(content).toContain('__platformContentZoom');
    expect(content).toContain('reportContentZoomAreasById');
    expect(content).toContain('var adjustContentZoomById = window.parent.adjustContentZoomById;');
    expect(content).toContain('var resetContentZoomById = window.parent.resetContentZoomById;');
    expect(content).toContain(
      'var reportContentZoomAreasById = window.parent.reportContentZoomAreasById;',
    );
    expect(content).toContain(
      'var reportContentZoomActiveAreaById = window.parent.reportContentZoomActiveAreaById;',
    );
  });

  test('tells the bootstrap the declared default area of a declared type, and none for an undeclared one', async () => {
    respondToLayoutRequestsWithoutOpeningHome();
    const module = await primeWebViewOpenPath();
    const { dockLayout, addWebViewToDockCalls } = makeDockLayoutThatTracksAdds(layoutWithAnchor());
    module.registerDockLayout(dockLayout);

    await module.openWebView('test.type', { type: 'tab' });
    await module.openWebView('platformScriptureEditor.modelText', { type: 'tab' });

    expect(addWebViewToDockCalls).toHaveLength(2);
    expect(String(addWebViewToDockCalls[0].content)).toContain('const DECLARED_AREA = undefined;');
    expect(String(addWebViewToDockCalls[1].content)).toContain(
      'const DECLARED_AREA = "model-text";',
    );
  });

  test('gives a URL web view no injected content-zoom script or style', async () => {
    respondToLayoutRequestsWithoutOpeningHome();
    const module = await primeWebViewOpenPath();
    getWebViewProviderMock.mockImplementation(async () => ({
      getWebView: async (saved: { id: string; webViewType: string }) => ({
        id: saved.id,
        webViewType: saved.webViewType,
        contentType: 'url',
        content: 'https://example.com',
        state: {},
      }),
    }));
    const { dockLayout, addWebViewToDockCalls } = makeDockLayoutThatTracksAdds(layoutWithAnchor());
    module.registerDockLayout(dockLayout);

    await module.openWebView('test.type', { type: 'tab' });

    expect(addWebViewToDockCalls).toHaveLength(1);
    const content = String(addWebViewToDockCalls[0].content);
    expect(content).not.toContain('platform-content-zoom-styles');
    expect(content).not.toContain('__platformContentZoom');
    expect(content).not.toContain('reportContentZoomAreasById');
  });

  test('gives an HTML web view opened with scripts disabled no content-zoom style', async () => {
    respondToLayoutRequestsWithoutOpeningHome();
    const module = await primeWebViewOpenPath();
    getWebViewProviderMock.mockImplementation(async () => ({
      getWebView: async (saved: { id: string; webViewType: string }) => ({
        id: saved.id,
        webViewType: saved.webViewType,
        contentType: 'html',
        content:
          '<html><head></head><body><div data-platform-content-zoom-root></div></body></html>',
        allowScripts: false,
        state: {},
      }),
    }));
    const { dockLayout, addWebViewToDockCalls } = makeDockLayoutThatTracksAdds(layoutWithAnchor());
    module.registerDockLayout(dockLayout);

    await module.openWebView('test.type', { type: 'tab' });

    expect(addWebViewToDockCalls).toHaveLength(1);
    const content = String(addWebViewToDockCalls[0].content);
    // Such a view cannot run the bootstrap, so it never reports the area it marks and is not
    // zoomable; an area rule would still scale the marked element, to a level nothing in the pane
    // can change. The two strings below belong to the baked `<style>` element alone — the bootstrap's own source is
    // still spliced in (inert, since nothing runs it) and names the same id in single quotes.
    expect(content).not.toContain('id="platform-content-zoom-styles"');
    expect(content).not.toContain(':root{--platform-content-zoom-default:');
    // Control: the rest of the head splice is still there, so the misses above are the condition
    // rather than a view that was never spliced at all.
    expect(content).toContain('Content-Security-Policy');
  });

  test('exposes adjustContentZoom and resetContentZoom on the shard object, passing the area through', async () => {
    await primeWebViewOpenPath();
    const shard = await registeredShard();

    await shard.adjustContentZoom('wv-1', 1, 'footnotes');
    await shard.resetContentZoom(undefined, undefined);

    expect(adjustContentZoomMock).toHaveBeenCalledWith('wv-1', 1, 'footnotes');
    expect(resetContentZoomMock).toHaveBeenCalledWith(undefined, undefined);
  });

  test('binds the four parent-window helpers the bootstrap reads', async () => {
    await import('@renderer/services/web-view.service-shard');

    window.reportContentZoomAreasById('wv-1', ['main', 'footnotes']);
    window.reportContentZoomActiveAreaById('wv-1', 'footnotes');
    window.adjustContentZoomById('wv-1', -1, 'main');
    window.resetContentZoomById('wv-1', 'footnotes');

    expect(setContentZoomAreasMock).toHaveBeenCalledWith('wv-1', ['main', 'footnotes']);
    expect(setContentZoomActiveAreaMock).toHaveBeenCalledWith('wv-1', 'footnotes');
    await vi.waitFor(() => expect(adjustContentZoomMock).toHaveBeenCalledWith('wv-1', -1, 'main'));
    await vi.waitFor(() => expect(resetContentZoomMock).toHaveBeenCalledWith('wv-1', 'footnotes'));
  });

  test('drops non-string entries reported for a web view’s zoom areas and active area', async () => {
    await import('@renderer/services/web-view.service-shard');

    // The bootstrap sends these over an untyped channel, so a malformed payload (a number where
    // an area id belongs) is a real possibility, not just a type-checker artifact.
    // @ts-expect-error ts(2345) - passing a number in the area-id array to exercise the runtime guard
    window.reportContentZoomAreasById('wv-1', ['main', 42, 'footnotes']);
    // @ts-expect-error ts(2345) - passing a number as the area id to exercise the runtime guard
    window.reportContentZoomActiveAreaById('wv-1', 42);

    expect(setContentZoomAreasMock).toHaveBeenCalledWith('wv-1', ['main', 'footnotes']);
    expect(setContentZoomActiveAreaMock).not.toHaveBeenCalled();
  });

  test('warns instead of throwing back into the web view when a report cannot be applied', async () => {
    await import('@renderer/services/web-view.service-shard');
    const { logger } = await import('@shared/services/logger.service');
    setContentZoomAreasMock.mockImplementationOnce(() => {
      throw new Error('dock layout is not registered');
    });
    setContentZoomActiveAreaMock.mockImplementationOnce(() => {
      throw new Error('dock layout is not registered');
    });

    expect(() => window.reportContentZoomAreasById('wv-1', ['main'])).not.toThrow();
    expect(() => window.reportContentZoomActiveAreaById('wv-1', 'main')).not.toThrow();

    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('Content zoom areas report failed for wv-1'),
    );
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('Content zoom active area report failed for wv-1'),
    );
  });
});

describe('a layout load that drops a web view', () => {
  test('still emits its close event', async () => {
    const TARGET_WEB_VIEW_ID = 'target-web-view';
    let interfaceMode = 'simple';
    settingsGetMock.mockImplementation(async (key: string) =>
      key === 'platform.interfaceMode' ? interfaceMode : false,
    );
    let interfaceModeCallback: ((newMode: unknown) => Promise<void>) | undefined;
    settingsSubscribeMock.mockImplementation(
      async (_key: string, callback: (newMode: unknown) => Promise<void>) => {
        interfaceModeCallback = callback;
        return async () => true;
      },
    );

    const module = await primeWebViewOpenPath();
    const { dockLayout, loadedLayouts, getCurrentWebViewId } = makeDockLayoutTrackingOneWebView(
      layoutWithTab(TARGET_WEB_VIEW_ID),
    );
    module.registerDockLayout(dockLayout);
    // Simple mode's initial load is a baked default, so the target tab lands under a freshly
    // minted id rather than the `TARGET_WEB_VIEW_ID` literal - wait for that mint to land, then
    // read back the live id the rest of this test operates on.
    await vi.waitFor(() => expect(loadedLayouts.length).toBeGreaterThan(0));
    const mintedTargetWebViewId = getCurrentWebViewId();
    if (!mintedTargetWebViewId) throw new Error('expected the target tab to receive a minted id');
    if (!interfaceModeCallback) throw new Error('interface mode subscription never registered');

    // The mode switch loads a persisted layout that never mentions the target's minted id, so the
    // load drops it — the same shape a real Simple/Power switch takes.
    interfaceMode = 'power';
    respondToGetLayout({ kind: 'entry', layout: layoutWithTab('other-tab') });
    await interfaceModeCallback('power');

    const closeEmitter = mocks.bufferedEmitters.get(EVENT_NAME_ON_DID_CLOSE_WEB_VIEW);
    if (!closeEmitter) throw new Error('close emitter was never created');
    expect(closeEmitter.emit).toHaveBeenCalledWith(
      expect.objectContaining({
        webView: expect.objectContaining({ id: mintedTargetWebViewId }),
      }),
    );
  });
});

describe('React web view bootstrap teardown', () => {
  /**
   * Runs the generated React bootstrap script of `content` in a fresh context standing in for the
   * iframe's window, with a fake `createRoot`, and returns the root it created plus a way to fire
   * events on that window.
   */
  function runReactBootstrap(
    content: string,
    registerWebViewRootById: unknown = vi.fn(),
    { canRender = true }: { canRender?: boolean } = {},
  ) {
    const bootstrapScript = [...content.matchAll(/<script nonce="[^"]*">([\s\S]*?)<\/script>/g)]
      .map((match) => match[1])
      .find((script) => script.includes('function initializeReact'));
    if (!bootstrapScript) throw new Error('no React bootstrap script in the web view content');

    const root = { render: vi.fn(), unmount: vi.fn() };
    const unsubscribeUpdateWebView = vi.fn(() => true);
    let updateWebViewListener: ((event: { webView: SavedWebViewDefinition }) => void) | undefined;
    const onDidUpdateWebView = vi.fn(
      (listener: (event: { webView: SavedWebViewDefinition }) => void) => {
        updateWebViewListener = listener;
        return unsubscribeUpdateWebView;
      },
    );
    const windowEvents = new EventTarget();
    const container = {};
    const iframeDocument = { readyState: 'complete', getElementById: () => container };
    const iframeWindow: Record<string, unknown> = {
      addEventListener: windowEvents.addEventListener.bind(windowEvents),
      removeEventListener: windowEvents.removeEventListener.bind(windowEvents),
      document: iframeDocument,
      // The `imports` block of the web view captures these from the parent before it deletes the
      // parent
      registerWebViewRootById,
      isWebViewDocumentSupersededById: window.isWebViewDocumentSupersededById,
      createRoot: vi.fn(() => root),
      React: { createElement: vi.fn(() => ({})) },
      WebViewErrorBoundary: () => undefined,
      ShortcutKeysLocalizationRoot: () => undefined,
      papi: { webViews: { onDidUpdateWebView } },
      getSavedWebViewDefinition: () =>
        canRender ? { id: 'wv-react', webViewType: 'test.type' } : undefined,
      console,
      queueMicrotask,
    };
    // The bootstrap reads `window` and `globalThis` interchangeably, as it can inside an iframe
    iframeWindow.window = iframeWindow;
    try {
      vm.runInNewContext(bootstrapScript, vm.createContext(iframeWindow));
    } catch (error) {
      // A web view that cannot render throws out of the bootstrap; the document stays in place
      if (canRender) throw error;
    }

    return {
      root,
      iframeWindow,
      iframeDocument,
      unsubscribeUpdateWebView,
      dispatch: (eventName: string) => windowEvents.dispatchEvent(new Event(eventName)),
      /** Delivers `webView` to the bootstrap's `onDidUpdateWebView` listener, as the renderer does */
      deliverUpdate: (webView: SavedWebViewDefinition) => {
        if (!updateWebViewListener) throw new Error('the bootstrap never subscribed to updates');
        updateWebViewListener({ webView });
      },
    };
  }

  async function openReactWebViewContent(): Promise<string> {
    mocks.networkRequest.mockImplementation(async (requestType: string) => {
      if (requestType === 'windowLayout:get') return { kind: 'empty' };
      if (requestType === 'windowLayout:emptied') return { action: 'stay' };
      return undefined;
    });
    const module = await primeWebViewOpenPath();
    getWebViewProviderMock.mockImplementation(async () => ({
      getWebView: async (saved: { id: string; webViewType: string }) => ({
        id: saved.id,
        webViewType: saved.webViewType,
        contentType: 'react',
        content: 'globalThis.webViewComponent = function StubWebView() { return null; };',
        state: {},
      }),
    }));
    const { dockLayout, addWebViewToDockCalls } = makeDockLayoutThatTracksAdds(layoutWithAnchor());
    module.registerDockLayout(dockLayout);

    await module.openWebView('test.type', { type: 'tab' });

    expect(addWebViewToDockCalls).toHaveLength(1);
    return String(addWebViewToDockCalls[0].content);
  }

  test('unmounts the React root when its document unloads, after its pagehide listeners', async () => {
    const { root, unsubscribeUpdateWebView, dispatch } = runReactBootstrap(
      await openReactWebViewContent(),
    );
    // Control: the bootstrap really mounted, so the assertions below are about its teardown
    expect(root.render).toHaveBeenCalledTimes(1);
    expect(root.unmount).not.toHaveBeenCalled();

    dispatch('pagehide');
    await Promise.resolve();
    // The web view's own pagehide listeners come after the bootstrap's, and unmounting runs every
    // effect cleanup, which may remove them; so the root must still be mounted after pagehide
    expect(root.unmount).not.toHaveBeenCalled();
    expect(unsubscribeUpdateWebView).toHaveBeenCalledTimes(1);

    dispatch('unload');
    await Promise.resolve();

    // A replaced document's root would otherwise keep rendering inside the parent's React, with
    // `window` now resolving to the replacement document's half-initialized globals
    expect(root.unmount).toHaveBeenCalledTimes(1);
  });

  test("gives the frame the main window's shared platform-bible-react contexts", async () => {
    const content = await openReactWebViewContent();
    // The bridge as generated, with the key names the service interpolated
    const bridgeStart = content.indexOf("// The web view's own copy of platform-bible-react");
    const bridgeEnd = content.indexOf(
      'window.SillsdevScripture = window.parent.SillsdevScripture;',
    );
    expect(bridgeStart).toBeGreaterThanOrEqual(0);
    expect(bridgeEnd).toBeGreaterThan(bridgeStart);
    const bridge = content.slice(bridgeStart, bridgeEnd);

    const inTooltipKey = Symbol.for('platform-bible-react.context.inTooltip');
    const localizationKey = Symbol.for('platform-bible-react.context.shortcutKeysLocalization');
    const inTooltipSentinel = { name: 'main window inTooltip context' };
    const localizationSentinel = { name: 'main window shortcutKeysLocalization context' };
    const frame: Record<string | symbol, unknown> = {
      parent: {
        [inTooltipKey]: inTooltipSentinel,
        [localizationKey]: localizationSentinel,
        // A slot under a non-registry symbol of the same description is not what copies look up
        [Symbol('platform-bible-react.context.inTooltip')]: 'wrong slot',
      },
    };

    // `window` is passed in rather than made the context's global: a contextified global does not
    // pass symbol-keyed writes through to the object behind it. `Symbol.for` keys are shared across
    // realms, so the slots the frame ends up with are the ones every copy inside it reads
    vm.runInNewContext(bridge, vm.createContext({ window: frame }));

    expect(frame[inTooltipKey]).toBe(inTooltipSentinel);
    expect(frame[localizationKey]).toBe(localizationSentinel);
  });

  test('captures the root registration function before it deletes the parent window', async () => {
    const content = await openReactWebViewContent();

    const captureIndex = content.indexOf(
      'var registerWebViewRootById = window.parent.registerWebViewRootById;',
    );
    expect(captureIndex).toBeGreaterThanOrEqual(0);
    expect(captureIndex).toBeLessThan(content.indexOf('delete window.parent;'));
  });

  test('registers its root with the renderer, marking the document as unloaded before the unmount is queued', async () => {
    const registerWebViewRootById = vi.fn();
    const content = await openReactWebViewContent();
    const webViewId = /window\.webViewId = '([^']+)'/.exec(content)?.[1];
    expect(webViewId).toBeTruthy();
    const { root, iframeDocument, dispatch } = runReactBootstrap(content, registerWebViewRootById);

    expect(registerWebViewRootById).toHaveBeenCalledTimes(1);
    const [registeredId, record] = registerWebViewRootById.mock.calls[0];
    expect(registeredId).toBe(webViewId);
    expect(record.document).toBe(iframeDocument);
    expect(record.hasUnloaded).toBe(false);

    dispatch('pagehide');
    expect(record.hasUnloaded).toBe(false);

    // The flag is set synchronously inside the `unload` listener, ahead of the queued unmount
    dispatch('unload');
    expect(record.hasUnloaded).toBe(true);
    expect(root.unmount).not.toHaveBeenCalled();
    await Promise.resolve();
    expect(root.unmount).toHaveBeenCalledTimes(1);

    // The registered unmount is the root's own
    record.unmountRoot();
    expect(root.unmount).toHaveBeenCalledTimes(2);
  });

  test.each([
    ['is missing', undefined],
    [
      'throws',
      () => {
        throw new Error('registry is gone');
      },
    ],
  ])(
    'still mounts and tears down when the root registration function %s',
    async (_label, registrar) => {
      const { root, iframeWindow, dispatch } = runReactBootstrap(
        await openReactWebViewContent(),
        registrar,
      );

      expect(root.render).toHaveBeenCalledTimes(1);
      expect(iframeWindow.webViewCleanup).toBeDefined();

      dispatch('pagehide');
      dispatch('unload');
      await Promise.resolve();
      expect(root.unmount).toHaveBeenCalledTimes(1);
    },
  );

  test('marks its document as unloaded even when the first render throws before pagehide is handled', async () => {
    const registerWebViewRootById = vi.fn();
    const { root, dispatch } = runReactBootstrap(
      await openReactWebViewContent(),
      registerWebViewRootById,
      { canRender: false },
    );
    // Control: the bootstrap got as far as registering its root, and the render did throw
    expect(registerWebViewRootById).toHaveBeenCalledTimes(1);
    expect(root.render).not.toHaveBeenCalled();
    const [, record] = registerWebViewRootById.mock.calls[0];

    dispatch('unload');

    expect(record.hasUnloaded).toBe(true);
  });

  test('logs a root that fails to unmount instead of throwing out of the unload', async () => {
    const { root, dispatch } = runReactBootstrap(await openReactWebViewContent());
    const unmountError = new Error('root failed to unmount');
    root.unmount.mockImplementation(() => {
      throw unmountError;
    });
    const consoleLog = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      dispatch('pagehide');
      dispatch('unload');
      // An error escaping the queued unmount would surface as an unhandled error and fail the run
      await Promise.resolve();

      expect(root.unmount).toHaveBeenCalledTimes(1);
      expect(consoleLog).toHaveBeenCalledWith('Error unmounting WebView React root', unmountError);
    } finally {
      consoleLog.mockRestore();
    }
  });

  test('tears down only once if the document is hidden and unloaded again', async () => {
    const { root, unsubscribeUpdateWebView, dispatch } = runReactBootstrap(
      await openReactWebViewContent(),
    );

    dispatch('pagehide');
    dispatch('unload');
    await Promise.resolve();
    dispatch('pagehide');
    dispatch('unload');
    await Promise.resolve();

    expect(root.unmount).toHaveBeenCalledTimes(1);
    expect(unsubscribeUpdateWebView).toHaveBeenCalledTimes(1);
  });

  describe('after a reload', () => {
    const WEB_VIEW_TYPE = 'test.type';
    // `openWebView` and `reloadWebView` hand their options straight to the provider, so a wider
    // object carries `projectId` to it, the way an extension's open and reload options do. Declared
    // as constants because an inline literal would trip TypeScript's excess-property check
    // (`ReloadWebViewOptions` has only `bringToFront`)
    const openOnProjectA = { bringToFront: true, projectId: 'project-a' };
    const reloadOnProjectB = { bringToFront: false, projectId: 'project-b' };

    /**
     * A dock that keeps what was added to it, so a reload finds its web view: a second add under an
     * id it already holds is an update (no layout comes back), as in the real dock. `refuseNextAdd`
     * makes the next add throw with the web view's existing tab left in place.
     */
    function makeReloadableDockLayout() {
      const { dockLayout, addWebViewToDockCalls } =
        makeDockLayoutThatTracksAdds(layoutWithAnchor());
      let shouldRefuseNextAdd = false;
      const findLatest = (id: string) =>
        [...addWebViewToDockCalls].reverse().find((webView) => webView.id === id);
      Object.assign(dockLayout, {
        getWebViewDefinition: findLatest,
        addWebViewToDock: (webView: WebViewTabProps, layout: Layout) => {
          if (shouldRefuseNextAdd) {
            shouldRefuseNextAdd = false;
            throw new Error('dock refused the web view');
          }
          const isUpdate = findLatest(webView.id) !== undefined;
          addWebViewToDockCalls.push(webView);
          return isUpdate ? undefined : layout;
        },
      });
      return {
        dockLayout,
        addWebViewToDockCalls,
        refuseNextAdd: () => {
          shouldRefuseNextAdd = true;
        },
      };
    }

    /** Opens a React web view on `project-a` and returns what a reload test needs */
    async function openReloadableReactWebView() {
      mocks.networkRequest.mockImplementation(async (requestType: string) => {
        if (requestType === 'windowLayout:get') return { kind: 'empty' };
        if (requestType === 'windowLayout:emptied') return { action: 'stay' };
        return undefined;
      });
      const module = await primeWebViewOpenPath();
      getWebViewProviderMock.mockImplementation(async () => ({
        getWebView: async (
          saved: { id: string; webViewType: string; projectId?: string },
          options: { projectId?: string },
        ) => ({
          id: saved.id,
          webViewType: saved.webViewType,
          contentType: 'react',
          content: 'globalThis.webViewComponent = function StubWebView() { return null; };',
          projectId: options.projectId ?? saved.projectId,
          state: {},
        }),
      }));
      const dock = makeReloadableDockLayout();
      module.registerDockLayout(dock.dockLayout);

      const webViewId = await module.openWebView(WEB_VIEW_TYPE, { type: 'tab' }, openOnProjectA);
      if (!webViewId) throw new Error('the web view did not open');
      return {
        module,
        dock,
        webViewId,
        firstContent: String(dock.addWebViewToDockCalls[0].content),
      };
    }

    const updateEmitter = () => {
      const emitter = mocks.bufferedEmitters.get(EVENT_NAME_ON_DID_UPDATE_WEB_VIEW);
      if (!emitter) throw new Error('update emitter was never created');
      return emitter;
    };

    test('does not render the outgoing document with a definition delivered after the reload docked its replacement', async () => {
      const { module, webViewId, firstContent } = await openReloadableReactWebView();
      const outgoing = runReactBootstrap(firstContent);
      expect(outgoing.root.render).toHaveBeenCalledTimes(1);

      // Control: before any reload, an update reaches the document showing
      outgoing.deliverUpdate({ id: webViewId, webViewType: WEB_VIEW_TYPE, projectId: 'project-a' });
      expect(outgoing.root.render).toHaveBeenCalledTimes(2);

      // The renderer hands a reload's update to local subscribers synchronously, while the iframe
      // still shows the outgoing document
      updateEmitter().emit.mockImplementation(({ webView }: { webView: SavedWebViewDefinition }) =>
        outgoing.deliverUpdate(webView),
      );
      await module.reloadWebView(WEB_VIEW_TYPE, webViewId, reloadOnProjectB);

      expect(updateEmitter().emit).toHaveBeenCalledWith({
        webView: expect.objectContaining({ id: webViewId, projectId: 'project-b' }),
      });
      expect(outgoing.root.render).toHaveBeenCalledTimes(2);
    });

    test('renders the replacement document with updates', async () => {
      const { module, dock, webViewId } = await openReloadableReactWebView();
      await module.reloadWebView(WEB_VIEW_TYPE, webViewId, reloadOnProjectB);
      const replacement = runReactBootstrap(String(dock.addWebViewToDockCalls[1].content));
      expect(replacement.root.render).toHaveBeenCalledTimes(1);

      replacement.deliverUpdate({
        id: webViewId,
        webViewType: WEB_VIEW_TYPE,
        projectId: 'project-b',
      });

      expect(replacement.root.render).toHaveBeenCalledTimes(2);
    });

    test('keeps the outgoing document live when the dock refuses the reload', async () => {
      const { module, dock, webViewId, firstContent } = await openReloadableReactWebView();
      const outgoing = runReactBootstrap(firstContent);
      dock.refuseNextAdd();

      await expect(
        module.reloadWebView(WEB_VIEW_TYPE, webViewId, reloadOnProjectB),
      ).rejects.toThrow('dock refused the web view');

      outgoing.deliverUpdate({ id: webViewId, webViewType: WEB_VIEW_TYPE, projectId: 'project-a' });
      expect(outgoing.root.render).toHaveBeenCalledTimes(2);
    });

    test('forgets which documents were superseded once the web view closes', async () => {
      const { module, webViewId, firstContent } = await openReloadableReactWebView();
      const firstNonce = firstContent.match(
        /isWebViewDocumentSupersededById\?\.\('[^']*', '([^']*)'\)/,
      )?.[1];
      if (!firstNonce) throw new Error('the bootstrap does not ask whether it was superseded');
      await module.reloadWebView(WEB_VIEW_TYPE, webViewId, reloadOnProjectB);
      expect(window.isWebViewDocumentSupersededById(webViewId, firstNonce)).toBe(true);

      emitNetworkEvent(EVENT_NAME_ON_DID_CLOSE_WEB_VIEW, {
        webView: { id: webViewId, webViewType: WEB_VIEW_TYPE },
      });

      expect(window.isWebViewDocumentSupersededById(webViewId, firstNonce)).toBe(false);
    });
  });
});

describe('createElement guard wiring', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  test('installs the guard once on this window for every forbidden and restricted tag, and rejects by throwing', async () => {
    const { installCreateElementGuard } = await import(
      '@renderer/services/renderer-create-element-guard.util'
    );
    const installMock = vi.mocked(installCreateElementGuard);
    installMock.mockClear();
    await primeWebViewOpenPath();

    expect(installMock).toHaveBeenCalledTimes(1);
    const options = installMock.mock.calls[0][0];
    expect(options.realm).toBe(window);
    expect([...options.restrictedTagNames].sort()).toEqual(
      [
        'a',
        'area',
        'base',
        'body',
        'dialog',
        'embed',
        'form',
        'frame',
        'frameset',
        'head',
        'iframe',
        'link',
        'meta',
        'object',
        'portal',
        'script',
        'title',
      ].sort(),
    );
    expect(() => options.onRejected('script', 'Error\n    at somewhere')).toThrow(
      'Rejected creating new script tag on renderer document! Not allowed.',
    );
  });

  // `LogError` logs through `logger.error` as it is constructed; a plain `Error` does not
  test.each([
    { isPackaged: false, caller: 'somewhere', logsError: true },
    { isPackaged: false, caller: 'evil.web-view.html', logsError: false },
    { isPackaged: true, caller: 'evil.web-view.html', logsError: true },
  ])(
    'a rejection with isPackaged $isPackaged from $caller logs an error: $logsError',
    async ({ isPackaged, caller, logsError }) => {
      const { installCreateElementGuard } = await import(
        '@renderer/services/renderer-create-element-guard.util'
      );
      const { logger } = await import('@shared/services/logger.service');
      const installMock = vi.mocked(installCreateElementGuard);
      installMock.mockClear();
      const previousIsPackaged = globalThis.isPackaged;
      globalThis.isPackaged = isPackaged;
      try {
        await primeWebViewOpenPath();
      } finally {
        globalThis.isPackaged = previousIsPackaged;
      }
      const { onRejected } = installMock.mock.calls[0][0];
      vi.mocked(logger.error).mockClear();

      expect(() => onRejected('script', `Error\n    at ${caller}:1:1`)).toThrow(
        'Rejected creating new script tag on renderer document! Not allowed.',
      );
      expect(logger.error).toHaveBeenCalledTimes(logsError ? 1 : 0);
    },
  );

  test('logs an allowed tag with its calling trail at debug level', async () => {
    const { installCreateElementGuard } = await import(
      '@renderer/services/renderer-create-element-guard.util'
    );
    const { logger } = await import('@shared/services/logger.service');
    const installMock = vi.mocked(installCreateElementGuard);
    installMock.mockClear();
    await primeWebViewOpenPath();
    vi.mocked(logger.debug).mockClear();

    installMock.mock.calls[0][0].onAllowed('iframe', 'Error\n    at trusted:1:1');

    expect(logger.debug).toHaveBeenCalledWith(
      expect.stringMatching(
        /^Allowed iframe on renderer document\..*\nStack: Error\n {4}at trusted:1:1$/s,
      ),
    );
  });
});

describe('web view tab icon names', () => {
  const BASE_DEFINITION = {
    id: 'icon-web-view',
    webViewType: 'test.iconView',
    contentType: 'react',
    content: '',
  } as const;

  test('updating a definition with iconName merges it in', async () => {
    const { mergeUpdatablePropertiesIntoWebViewDefinitionIfChangesArePresent } = await importHost();

    const merged = mergeUpdatablePropertiesIntoWebViewDefinitionIfChangesArePresent(
      { ...BASE_DEFINITION, iconUrl: 'icon.svg' },
      { iconName: 'refresh-cw' },
    );

    expect(merged).toEqual({ ...BASE_DEFINITION, iconUrl: 'icon.svg', iconName: 'refresh-cw' });
  });

  test('saveTabInfoBase strips tabIconName like tabIconUrl', async () => {
    const { saveTabInfoBase } = await importHost();

    const saved = saveTabInfoBase({
      id: 'icon-web-view',
      tabType: TAB_TYPE_WEBVIEW,
      tabTitle: 'Title',
      tabIconUrl: 'icon.svg',
      tabIconName: 'refresh-cw',
      content: undefined,
    });

    expect(saved).not.toHaveProperty('tabIconUrl');
    expect(saved).not.toHaveProperty('tabIconName');
  });
});
