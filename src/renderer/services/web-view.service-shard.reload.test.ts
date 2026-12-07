import { beforeEach, describe, expect, test, vi } from 'vitest';
import { ProcessType } from '@shared/global-this.model';
import type { LayoutInfo, PapiDockLayout } from '@shared/models/docking-framework.model';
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
  loggerError: vi.fn(),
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
// Factory rather than the repo's automock (whose methods are plain functions): these tests assert
// on the error line a failed reload leaves behind, which needs a spy
vi.mock('@shared/services/logger.service', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: mocks.loggerError },
}));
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

/** Layout with no tab anywhere */
const EMPTY_LAYOUT = { dockbox: { mode: 'horizontal', children: [] } } as unknown as LayoutInfo;

/** The open web view the reload under test names, docked before the test begins */
const LIVE_DEFINITION: WebViewDefinition = {
  id: 'open-view',
  webViewType: 'test.type',
  contentType: 'html',
  content: '<p>live</p>',
};

/** Narrow view of the published shard covering only the reload method under test */
type ReloadShard = {
  reloadWebView(
    webViewType: string,
    webViewId: WebViewId,
    options?: Record<string, unknown>,
  ): Promise<WebViewId | undefined>;
};

/**
 * Register the shard over a dock layout stand-in whose add succeeds, recording how it was asked to
 * dock — the reload path's own arguments, which the throwing stand-in below never reaches.
 */
async function shardOverDockRecordingAdds() {
  const module = await import('@renderer/services/web-view.service-shard');
  const { networkObjectService } = await import('@shared/services/network-object.service');
  const addWebViewToDock = vi.fn<(...args: unknown[]) => { type: string }>(() => ({
    type: 'tab',
  }));
  const dockLayout = {
    onLayoutChangeRef: { current: undefined },
    loadLayout: () => {},
    getAllWebViewDefinitions: () => [],
    getOpenTabCount: () => 0,
    getWebViewDefinition: () => LIVE_DEFINITION,
    // The real dock resolves an unspecified `activateWithoutDocumentFocus` through this same
    // latch; this stand-in leaves it unresolved, so `addWebViewToDock`'s recorded call args are
    // the request this door actually forwards rather than what a real dock's own fallback would
    // resolve it to. That fallback is the dock's own logic — see
    // `platform-dock-layout-storage.document-focus.test.ts`.
    addWebViewToDock: (
      webView: Parameters<PapiDockLayout['addWebViewToDock']>[0],
      layout: Parameters<PapiDockLayout['addWebViewToDock']>[1],
      shouldBringToFront: boolean | undefined,
      activateWithoutDocumentFocus: boolean | undefined,
    ) => addWebViewToDock(webView, layout, shouldBringToFront, activateWithoutDocumentFocus),
    simpleLayout: EMPTY_LAYOUT,
    testLayout: EMPTY_LAYOUT,
  } as unknown as PapiDockLayout;
  module.registerDockLayout(dockLayout);
  await module.startWebViewServiceShard();
  const [, shard] = vi.mocked(networkObjectService.set).mock.calls[0];
  return { shard: shard as unknown as ReloadShard, addWebViewToDock };
}

/**
 * Register the shard over a dock layout stand-in holding one live web view whose dock add always
 * throws — what a reload sees when the definition the provider handed back makes the tab loader
 * throw: the loader's failure surfaces as an error tab under a fresh id, the add throws, and the
 * named web view's own tab never leaves the dock. Like the harness's other dock stand-ins, lookups
 * don't validate the id they are asked for.
 */
async function shardOverDockHoldingLiveView() {
  const module = await import('@renderer/services/web-view.service-shard');
  const { networkObjectService } = await import('@shared/services/network-object.service');
  const dockLayout = {
    onLayoutChangeRef: { current: undefined },
    loadLayout: () => {},
    getAllWebViewDefinitions: () => [],
    getOpenTabCount: () => 0,
    getWebViewDefinition: () => LIVE_DEFINITION,
    addWebViewToDock: () => {
      throw new Error('Dock Layout created an error tab: loader refused the definition');
    },
    simpleLayout: EMPTY_LAYOUT,
    testLayout: EMPTY_LAYOUT,
  } as unknown as PapiDockLayout;
  module.registerDockLayout(dockLayout);
  await module.startWebViewServiceShard();
  const [, shard] = vi.mocked(networkObjectService.set).mock.calls[0];
  return { shard: shard as unknown as ReloadShard };
}

/**
 * Stub the web view provider (and the theme it needs) so the reload's open path can run
 *
 * @returns The stub provider's `getWebView`, to inspect what the reload asked it for
 */
async function primeProvider() {
  const { webViewProviderService } = await import('@shared/services/web-view-provider.service');
  const { localThemeService } = await import('@renderer/services/theme.service');
  // `webViewProviderService` and `localThemeService` are mocked as `{}` (file-level mocks above);
  // attaching stub methods needs a type assertion because the plain-object mock type doesn't model
  // them — same reasoning as the equivalent stubs in `web-view.service-shard.test.ts`.
  const getWebView = vi.fn<
    (saved: SavedWebViewDefinition, ...rest: unknown[]) => Promise<WebViewDefinition>
  >(async (saved) => ({
    id: saved.id,
    webViewType: saved.webViewType,
    contentType: 'html',
    content: '<p>reloaded</p>',
  }));
  (webViewProviderService as { getWebViewProvider?: unknown }).getWebViewProvider = vi.fn(
    async () => ({ getWebView }),
  );
  (localThemeService as { getCurrentThemeSync?: unknown }).getCurrentThemeSync = vi.fn(() => ({
    cssVariables: {},
  }));
  return getWebView;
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
  globalThis.wasWindowCreatedWithoutActivation = false;
});

describe('content arriving through a door that names no caller', () => {
  test('a reload states no withholding opinion of its own, in either latch state', async () => {
    // A reload names no window and carries no say over focus: an extension asks for it, and it
    // re-docks wherever the view already lives. If that is a window main opened in the background,
    // taking document focus there focuses the iframe, and that focus stays latent until the window
    // itself is activated — an uncontrolled focus here risks the same caret-ownership defect as a
    // fresh open, through a door no caller passes a flag to. What this door owes is to leave the
    // decision unspecified so the dock resolves it in the one place that fallback lives (covered
    // against the real dock in `platform-dock-layout-storage.document-focus.test.ts`).
    //
    // One test, not a case and a control: the latch state cannot change what this door forwards,
    // because the door has no opinion to state either way. A second test setting the latch the
    // other way would assert the identical value under a name promising the opposite outcome, and
    // neither could fail on it.
    globalThis.wasWindowCreatedWithoutActivation = true;
    const { shard, addWebViewToDock } = await shardOverDockRecordingAdds();
    await primeProvider();

    await shard.reloadWebView('test.type', 'open-view');

    expect(addWebViewToDock).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.anything(),
      undefined,
    );
  });
});

describe('waitForWebViewProviderToRegister', () => {
  test('asks the provider lookup to wait patiently, not the shorter one-shot wait', async () => {
    // This is what retrieveWebViewContent calls BEFORE reloadWebView for a tab restore — reloadWebView
    // itself always takes the shorter, one-shot path; using a longer wait time to get the provider
    // is exclusive to `waitForWebViewProviderToRegister`.
    const { waitForWebViewProviderToRegister } = await import(
      '@renderer/services/web-view.service-shard'
    );
    await primeProvider();
    const { webViewProviderService } = await import('@shared/services/web-view-provider.service');

    await waitForWebViewProviderToRegister('test.type');

    expect(webViewProviderService.getWebViewProvider).toHaveBeenCalledWith('test.type', true);
  });
});

describe('reloadWebView always uses the shorter, one-shot provider wait', () => {
  test('never asks the provider lookup to wait patiently, even for a plain reload', async () => {
    // Only `waitForWebViewProviderToRegister` should call `getWebViewProvider` with a request for
    // a more patient wait.
    const { shard } = await shardOverDockRecordingAdds();
    await primeProvider();
    const { webViewProviderService } = await import('@shared/services/web-view-provider.service');

    await shard.reloadWebView('test.type', 'open-view');

    expect(webViewProviderService.getWebViewProvider).toHaveBeenCalledWith('test.type', false);
  });
});

describe('a failed reload of an open web view', () => {
  test('leaves the live view alone: no close event, state kept, error logged', async () => {
    const { shard } = await shardOverDockHoldingLiveView();
    await primeProvider();

    await expect(shard.reloadWebView('test.type', 'open-view')).rejects.toThrow('error tab');

    // The named web view's tab is still in the dock, so tearing down what backs it — its state,
    // and via the close event its controller and nonce — would gut a view the user still sees
    const { deleteFullWebViewStateById } = await import(
      '@renderer/services/web-view-state.service'
    );
    expect(deleteFullWebViewStateById).not.toHaveBeenCalled();
    const closeEmitter = [...mocks.bufferedEmitters.entries()].find(([name]) =>
      /close/i.test(name),
    )?.[1];
    if (!closeEmitter) throw new Error('close emitter was never created');
    expect(closeEmitter.emit).not.toHaveBeenCalled();
    expect(mocks.loggerError).toHaveBeenCalledWith(expect.stringContaining('open-view'));
  });
});

describe('options a reload is given', () => {
  test("reach the provider, including keys the reload options don't declare", async () => {
    // Providers take data for the one build they are asked for through these options — the
    // reference panels a resource to select, Home a filter to start on — so a reload that dropped
    // the keys it does not know would leave them showing the wrong thing, with nothing failing.
    const { shard } = await shardOverDockRecordingAdds();
    const getWebView = await primeProvider();

    await shard.reloadWebView('test.type', 'open-view', {
      bringToFront: true,
      selectedResourceId: 'dbl:uid-byz',
    });

    expect(getWebView.mock.calls[0][1]).toEqual(
      expect.objectContaining({ selectedResourceId: 'dbl:uid-byz' }),
    );
  });
});
