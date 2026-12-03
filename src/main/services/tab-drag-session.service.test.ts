import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  TAB_DRAG_BEGIN_REQUEST_TYPE,
  TAB_DRAG_END_REQUEST_TYPE,
  TabDragBeginInfo,
} from '@shared/models/tab-drag.model';

const mocks = vi.hoisted(() => {
  const handlers = new Map<string, (...args: unknown[]) => Promise<unknown>>();
  const windowListeners = new Map<string, () => void>();
  const sourceWindow = {
    isDestroyed: () => false,
    on: (event: string, listener: () => void) => windowListeners.set(event, listener),
    off: (event: string) => windowListeners.delete(event),
    webContents: { getZoomFactor: () => 1.5, on: () => {}, off: () => {} },
  };
  return {
    handlers,
    windowListeners,
    sourceWindow,
    interfaceMode: { value: 'power' },
    focusedWindowId: { value: 'window-1' },
    closingWindowIds: new Set<string>(),
    pointer: { x: 5000, y: 5000 },
    moveWebView: vi.fn(async () => 'moved'),
  };
});

vi.mock('electron', () => ({
  app: { isPackaged: true, on: vi.fn() },
  // The floating label's window
  BrowserWindow: vi.fn(function makeLabelWindow() {
    return {
      isDestroyed: () => false,
      setIgnoreMouseEvents: () => {},
      setAlwaysOnTop: () => {},
      loadURL: async () => {},
      setPosition: () => {},
      showInactive: () => {},
      moveTop: () => {},
      hide: () => {},
      destroy: () => {},
    };
  }),
  nativeTheme: { shouldUseDarkColors: false },
  screen: { getCursorScreenPoint: () => mocks.pointer },
}));
vi.mock('@shared/services/network.service', () => ({
  registerRequestHandler: vi.fn(
    async (type: string, handler: (...args: unknown[]) => Promise<unknown>) => {
      mocks.handlers.set(type, handler);
      return async () => true;
    },
  ),
}));
vi.mock('@main/services/window-state.service', () => ({
  getFocusedWindowId: () => mocks.focusedWindowId.value,
  getTrackedWindows: () => [],
  getWindowById: (id: string) => (id === 'window-1' ? mocks.sourceWindow : undefined),
  getWindowIdsByFocusRecency: () => [],
  isWindowClosing: (id: string) => mocks.closingWindowIds.has(id),
  isWindowReady: () => true,
}));
vi.mock('@main/services/interface-mode-windows.service', () => ({
  getCachedInterfaceMode: () => mocks.interfaceMode.value,
}));
vi.mock('@main/services/web-view-shard-index', () => ({ getWebViewShard: vi.fn() }));
vi.mock('@main/services/web-view-move.util', () => ({ moveWebView: mocks.moveWebView }));

const INFO: TabDragBeginInfo = {
  sourceWindowId: 'window-1',
  webViewId: 'web-view-1',
  tabTitle: 'Genesis',
  isOnlyTabInWindow: false,
  tabGroupSize: { width: 400, height: 300 },
  grabOffset: { x: 20, y: 10 },
  dockOffset: { x: 8, y: 40 },
  dockChrome: { width: 16, height: 48 },
};

async function begin(info: unknown) {
  const handler = mocks.handlers.get(TAB_DRAG_BEGIN_REQUEST_TYPE);
  if (!handler) throw new Error('begin handler not registered');
  return handler(info);
}

async function end(sessionId: string, outcome: string) {
  const handler = mocks.handlers.get(TAB_DRAG_END_REQUEST_TYPE);
  if (!handler) throw new Error('end handler not registered');
  return handler(sessionId, outcome);
}

describe('tab drag session service', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    mocks.interfaceMode.value = 'power';
    mocks.focusedWindowId.value = 'window-1';
    mocks.closingWindowIds.clear();
    mocks.moveWebView.mockClear();
    const { startTabDragSessionService } = await import('@main/services/tab-drag-session.service');
    await startTabDragSessionService();
  });

  afterEach(async () => {
    // Leave no drag tracked for the next test
    mocks.windowListeners.get('blur')?.();
    vi.useRealTimers();
  });

  it.each([
    [
      'in Simple mode',
      () => {
        mocks.interfaceMode.value = 'simple';
      },
      INFO,
    ],
    [
      'before the interface mode is known',
      () => {
        mocks.interfaceMode.value = '';
      },
      INFO,
    ],
    ['from a window that does not exist', () => {}, { ...INFO, sourceWindowId: 'window-9' }],
    [
      'from a closing window',
      () => {
        mocks.closingWindowIds.add('window-1');
      },
      INFO,
    ],
    [
      'from a window that is not focused',
      () => {
        mocks.focusedWindowId.value = 'window-2';
      },
      INFO,
    ],
    ['for a malformed request', () => {}, { ...INFO, tabGroupSize: { width: 'wide' } }],
    ['for no request at all', () => {}, undefined],
  ])('does not track a drag %s', async (_case, arrange, info) => {
    arrange();

    await expect(begin(info)).resolves.toBeUndefined();
  });

  it('tears off with the geometry converted from the source window’s CSS px to DIP', async () => {
    const session = await begin(INFO);
    if (!session || typeof session !== 'object' || !('sessionId' in session))
      throw new Error('drag not tracked');
    // The pointer is outside every window (there are none), so the release tears off
    await vi.advanceTimersByTimeAsync(20);

    await end(String(session.sessionId), 'released');

    expect(mocks.moveWebView).toHaveBeenCalledWith(
      'web-view-1',
      {
        kind: 'new',
        placement: {
          dropPoint: { x: 5000, y: 5000 },
          tabGroupSize: { width: 600, height: 450 },
          grabOffset: { x: 30, y: 15 },
          dockOffset: { x: 12, y: 60 },
          dockChrome: { width: 24, height: 72 },
        },
      },
      true,
    );
  });

  it('ends a drag without moving anything when its source window loses focus', async () => {
    const session = await begin(INFO);
    if (!session || typeof session !== 'object' || !('sessionId' in session))
      throw new Error('drag not tracked');

    mocks.windowListeners.get('blur')?.();
    await end(String(session.sessionId), 'released');

    expect(mocks.moveWebView).not.toHaveBeenCalled();
  });

  it('ignores an end with an outcome it does not know', async () => {
    const session = await begin(INFO);
    if (!session || typeof session !== 'object' || !('sessionId' in session))
      throw new Error('drag not tracked');

    await end(String(session.sessionId), 'dropped');
    await vi.advanceTimersByTimeAsync(20);
    expect(mocks.moveWebView).not.toHaveBeenCalled();

    // Still tracked: the real end that follows tears the tab off
    await end(String(session.sessionId), 'released');
    expect(mocks.moveWebView).toHaveBeenCalledTimes(1);
  });
});
