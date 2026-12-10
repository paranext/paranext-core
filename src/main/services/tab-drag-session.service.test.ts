import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import chroma from 'chroma-js';
import {
  TAB_DRAG_BEGIN_REQUEST_TYPE,
  TAB_DRAG_END_REQUEST_TYPE,
  TabDragBeginInfo,
} from '@shared/models/tab-drag.model';

type LabelWindowRecord = {
  options: {
    backgroundColor?: string;
    focusable?: boolean;
    webPreferences?: { devTools?: boolean };
  };
  destroyed: boolean;
  shown: boolean;
  loads: string[];
  /** Finishes the last page load, while `holdLoads` is set */
  finishLoad: () => void;
  /** Fails the last page load, while `holdLoads` is set */
  failLoad: (error: Error) => void;
  bounds: { x: number; y: number; width: number; height: number }[];
};

const mocks = vi.hoisted(() => {
  const labelWindows: LabelWindowRecord[] = [];
  const handlers = new Map<string, (...args: unknown[]) => Promise<unknown>>();
  type Listener = (...args: unknown[]) => void;
  const windowListeners = new Map<string, Listener>();
  const webContentsListeners = new Map<string, Listener>();
  /** `on` and `off` for an emitter whose listeners `listeners` records, one per event */
  const recordListeners = (listeners: Map<string, Listener>) => ({
    on: (event: string, listener: Listener) => listeners.set(event, listener),
    // Removes only the listener `on` added, as an emitter does
    off: (event: string, listener: Listener) => {
      if (listeners.get(event) === listener) listeners.delete(event);
    },
  });
  const sourceWindow = {
    isDestroyed: () => false,
    isVisible: () => true,
    isMinimized: () => false,
    getContentBounds: () => ({ x: 0, y: 0, width: 1000, height: 800 }),
    ...recordListeners(windowListeners),
    webContents: { getZoomFactor: () => 1.5, ...recordListeners(webContentsListeners) },
  };
  const themeCssVariables: { value: Record<string, string | undefined> } = { value: {} };
  const targetState = { isTracked: false, isVisible: true, isMinimized: false };
  const targetWindow = {
    isDestroyed: () => false,
    isVisible: () => targetState.isVisible,
    isMinimized: () => targetState.isMinimized,
    // Its content starts at (2000, 100) on the screen, and its interface scaling is 150 %
    getContentBounds: () => ({ x: 2000, y: 100, width: 800, height: 600 }),
    on: () => {},
    off: () => {},
    webContents: { getZoomFactor: () => 1.5, on: () => {}, off: () => {} },
  };
  const focusRecency: { value: string[] } = { value: [] };
  const overlapState = { isTracked: false };
  const overlapWindow = {
    ...targetWindow,
    isVisible: () => true,
    isMinimized: () => false,
    // Covers `window-2`'s content wholly, as a window stacked over it would
    getContentBounds: () => ({ x: 1900, y: 0, width: 1000, height: 800 }),
  };
  return {
    handlers,
    /** The listeners the service has on the source window, by event */
    windowListeners,
    /** The listeners the service has on the source window's `webContents`, by event */
    webContentsListeners,
    sourceWindow,
    interfaceMode: { value: 'power' },
    focusedWindowId: { value: 'window-1' },
    closingWindowIds: new Set<string>(),
    pointer: { x: 5000, y: 5000 },
    moveWebView: vi.fn(async () => 'moved'),
    /** The floating label's windows, in creation order, with the pages each loaded */
    labelWindows,
    /** Whether a label page's load waits for its `finishLoad` instead of finishing at once */
    holdLoads: { value: false },
    logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    /** Whether the source window counts as an app window the pointer can be over */
    isSourceTracked: { value: false },
    /** The app theme's CSS variables, as the theme service in main holds them */
    themeCssVariables,
    /** A second window of the app, `window-2`, that a drag can go over and drop into */
    targetState,
    targetWindow,
    /** `window-2`'s shard: the target half of the drag */
    targetShard: {
      tabDragOver: vi.fn(async () => {}),
      tabDragLeave: vi.fn(async () => {}),
      resolveTabDrop: vi.fn(async () => ({ pointerArrived: true })),
    },
    /** A third window of the app, `window-3`, whose content covers all of `window-2`'s */
    overlapState,
    overlapWindow,
    /** `window-3`'s shard */
    overlapShard: {
      tabDragOver: vi.fn(async () => {}),
      tabDragLeave: vi.fn(async () => {}),
      resolveTabDrop: vi.fn(async () => ({ pointerArrived: true })),
    },
    /** The app's window ids, most recently focused first */
    focusRecency,
    /** The window holding the primary role, which docks Home when emptied instead of closing */
    primaryWindowId: { value: 'window-1' },
  };
});

/** A dark app theme whose overlay colors are not what the OS's dark setting would pick */
const THEME_CSS_VARIABLES = {
  popover: 'oklch(0.228 0.013 107.4)',
  'popover-foreground': 'oklch(0.988 0.003 106.5)',
  border: 'oklch(1 0 0 / 10%)',
};

vi.mock('electron', () => ({
  app: { isPackaged: true, on: vi.fn() },
  // The floating label's window
  BrowserWindow: vi.fn(function makeLabelWindow(options: LabelWindowRecord['options']) {
    const record: LabelWindowRecord = {
      options,
      destroyed: false,
      shown: false,
      loads: [],
      finishLoad: () => {},
      failLoad: () => {},
      bounds: [],
    };
    mocks.labelWindows.push(record);
    return {
      isDestroyed: () => record.destroyed,
      setIgnoreMouseEvents: () => {},
      setAlwaysOnTop: () => {},
      loadURL: async (url: string) => {
        record.loads.push(url);
        if (!mocks.holdLoads.value) return;
        await new Promise<void>((resolve, reject) => {
          record.finishLoad = resolve;
          record.failLoad = reject;
        });
      },
      setBounds: (bounds: LabelWindowRecord['bounds'][number]) => {
        record.bounds.push(bounds);
      },
      showInactive: () => {
        record.shown = true;
      },
      moveTop: () => {},
      hide: () => {
        record.shown = false;
      },
      destroy: () => {
        record.destroyed = true;
      },
    };
  }),
  nativeTheme: { shouldUseDarkColors: true },
  screen: { getCursorScreenPoint: () => mocks.pointer },
}));
vi.mock('@shared/services/logger.service', () => ({ logger: mocks.logger }));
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
  getTrackedWindows: () => [
    ...(mocks.isSourceTracked.value ? [{ windowId: 'window-1', window: mocks.sourceWindow }] : []),
    ...(mocks.targetState.isTracked ? [{ windowId: 'window-2', window: mocks.targetWindow }] : []),
    ...(mocks.overlapState.isTracked
      ? [{ windowId: 'window-3', window: mocks.overlapWindow }]
      : []),
  ],
  getWindowById: (id: string) => {
    if (id === 'window-1') return mocks.sourceWindow;
    if (id === 'window-3' && mocks.overlapState.isTracked) return mocks.overlapWindow;
    return id === 'window-2' && mocks.targetState.isTracked ? mocks.targetWindow : undefined;
  },
  getWindowIdsByFocusRecency: () => mocks.focusRecency.value,
  isWindowClosing: (id: string) => mocks.closingWindowIds.has(id),
  isWindowReady: () => true,
}));
vi.mock('@main/services/interface-mode-windows.service', () => ({
  getCachedInterfaceMode: () => mocks.interfaceMode.value,
}));
vi.mock('@main/services/window-layout-persistence.service', () => ({
  isPrimaryWindow: (windowId: string) => windowId === mocks.primaryWindowId.value,
}));
vi.mock('@main/services/web-view-shard-index', () => ({
  getWebViewShard: vi.fn(async (windowId: string) => {
    if (windowId === 'window-2') return mocks.targetShard;
    return windowId === 'window-3' ? mocks.overlapShard : undefined;
  }),
}));
vi.mock('@main/services/web-view-move.util', () => ({ moveWebView: mocks.moveWebView }));
vi.mock('@main/services/theme.service-host', () => ({
  getCurrentThemeSync: () => ({ cssVariables: mocks.themeCssVariables.value }),
}));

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

/** Send the end request; `rest` is what follows the outcome on the wire, if anything */
async function end(sessionId: string, outcome: string, ...rest: unknown[]) {
  const handler = mocks.handlers.get(TAB_DRAG_END_REQUEST_TYPE);
  if (!handler) throw new Error('end handler not registered');
  return handler(sessionId, outcome, ...rest);
}

describe('tab drag session service', () => {
  beforeEach(async () => {
    vi.useFakeTimers();
    mocks.interfaceMode.value = 'power';
    mocks.focusedWindowId.value = 'window-1';
    mocks.closingWindowIds.clear();
    mocks.moveWebView.mockClear();
    mocks.holdLoads.value = false;
    mocks.isSourceTracked.value = false;
    mocks.logger.debug.mockClear();
    mocks.pointer.x = 5000;
    mocks.pointer.y = 5000;
    mocks.themeCssVariables.value = THEME_CSS_VARIABLES;
    Object.assign(mocks.targetState, { isTracked: false, isVisible: true, isMinimized: false });
    mocks.targetShard.tabDragOver.mockClear();
    mocks.targetShard.tabDragLeave.mockClear();
    mocks.targetShard.resolveTabDrop.mockClear();
    mocks.overlapState.isTracked = false;
    mocks.overlapShard.tabDragOver.mockClear();
    mocks.overlapShard.tabDragLeave.mockClear();
    mocks.overlapShard.resolveTabDrop.mockClear();
    mocks.focusRecency.value = [];
    mocks.primaryWindowId.value = 'window-1';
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

  describe("a window's only tab", () => {
    /** Begin dragging `window-1`'s only tab; gives back the session id */
    async function beginOnlyTab() {
      const session = await begin({ ...INFO, isOnlyTabInWindow: true });
      if (!session || typeof session !== 'object' || !('sessionId' in session))
        throw new Error('drag not tracked');
      return String(session.sessionId);
    }

    it('tears off from the primary window, which shows Home once emptied rather than closing', async () => {
      mocks.primaryWindowId.value = 'window-1';
      const sessionId = await beginOnlyTab();
      await vi.advanceTimersByTimeAsync(20);

      await end(sessionId, 'released');

      // The same move "Move tab to new window" makes; the emptied primary then reports its dock
      // empty and is answered with Home (`window-emptiness.util.ts`)
      expect(mocks.moveWebView).toHaveBeenCalledWith(
        'web-view-1',
        expect.objectContaining({ kind: 'new' }),
        true,
      );
    });

    it('does not tear off from any other window, which would close once emptied', async () => {
      mocks.primaryWindowId.value = 'window-2';
      const sessionId = await beginOnlyTab();
      await vi.advanceTimersByTimeAsync(20);

      await end(sessionId, 'released');

      expect(mocks.moveWebView).not.toHaveBeenCalled();
    });

    it('still tears off one of several tabs from a window that is not the primary', async () => {
      mocks.primaryWindowId.value = 'window-2';
      const session = await begin(INFO);
      if (!session || typeof session !== 'object' || !('sessionId' in session))
        throw new Error('drag not tracked');
      await vi.advanceTimersByTimeAsync(20);

      await end(String(session.sessionId), 'released');

      expect(mocks.moveWebView).toHaveBeenCalledWith(
        'web-view-1',
        expect.objectContaining({ kind: 'new' }),
        true,
      );
    });

    it('shows no label over no window when it cannot tear off, but shows it over another window', async () => {
      mocks.primaryWindowId.value = 'window-2';
      mocks.targetState.isTracked = true;
      const firstNew = mocks.labelWindows.length;
      const sessionId = await beginOnlyTab();
      const isLabelShown = () => mocks.labelWindows.slice(firstNew).some((label) => label.shown);

      await vi.advanceTimersByTimeAsync(20);
      expect(isLabelShown()).toBe(false);

      mocks.pointer.x = 2300;
      mocks.pointer.y = 400;
      await vi.advanceTimersByTimeAsync(20);
      expect(isLabelShown()).toBe(true);

      mocks.pointer.x = 5000;
      mocks.pointer.y = 5000;
      await vi.advanceTimersByTimeAsync(20);
      expect(isLabelShown()).toBe(false);
      await end(sessionId, 'cancelled');
    });

    it('shows the label over no window when it can tear off', async () => {
      mocks.primaryWindowId.value = 'window-1';
      const firstNew = mocks.labelWindows.length;
      const sessionId = await beginOnlyTab();

      await vi.advanceTimersByTimeAsync(20);

      expect(mocks.labelWindows.slice(firstNew).some((label) => label.shown)).toBe(true);
      await end(sessionId, 'cancelled');
    });
  });

  describe('over another window of the app', () => {
    /** A screen point over `window-2`'s content: (300, 300) from its content's top-left corner */
    const OVER_TARGET = { x: 2300, y: 400 };
    /** That point in `window-2`'s document, whose interface scaling (150 %) zooms it */
    const OVER_TARGET_IN_DOCUMENT = { x: 300 / 1.5, y: 300 / 1.5 };

    /** Begin a drag and move the pointer over `window-2`; gives back the session id */
    async function dragOverTarget() {
      mocks.targetState.isTracked = true;
      const session = await begin(INFO);
      if (!session || typeof session !== 'object' || !('sessionId' in session))
        throw new Error('drag not tracked');
      mocks.pointer.x = OVER_TARGET.x;
      mocks.pointer.y = OVER_TARGET.y;
      await vi.advanceTimersByTimeAsync(20);
      return String(session.sessionId);
    }

    it("tells the window under the pointer where it is in that window's document, and drops the tab there", async () => {
      const sessionId = await dragOverTarget();

      expect(mocks.targetShard.tabDragOver).toHaveBeenCalledWith(
        sessionId,
        OVER_TARGET_IN_DOCUMENT,
      );

      await end(sessionId, 'released');

      expect(mocks.targetShard.resolveTabDrop).toHaveBeenCalledWith(
        sessionId,
        OVER_TARGET_IN_DOCUMENT,
        expect.any(Number),
        expect.any(Number),
      );
      expect(mocks.moveWebView).toHaveBeenCalledWith(
        'web-view-1',
        { kind: 'window', windowId: 'window-2' },
        true,
      );
    });

    it.each([
      [
        'minimized',
        () => {
          mocks.targetState.isMinimized = true;
        },
      ],
      [
        'hidden',
        () => {
          mocks.targetState.isVisible = false;
        },
      ],
    ])(
      'treats a %s window as not there: no hover, and the release tears off',
      async (_case, hide) => {
        hide();
        const sessionId = await dragOverTarget();

        await end(sessionId, 'released');

        expect(mocks.targetShard.tabDragOver).not.toHaveBeenCalled();
        expect(mocks.targetShard.resolveTabDrop).not.toHaveBeenCalled();
        expect(mocks.moveWebView).toHaveBeenCalledWith(
          'web-view-1',
          expect.objectContaining({ kind: 'new' }),
          true,
        );
      },
    );

    // `window-3` covers the same point as `window-2`, and comes after it in the tracked list
    it.each([
      ['window-3 was focused after window-2', ['window-3', 'window-2'], 'window-3'],
      ['window-2 was focused after window-3', ['window-2', 'window-3'], 'window-2'],
      ['only window-3 was ever focused', ['window-3'], 'window-3'],
      ['neither was ever focused', [], 'window-2'],
    ])(
      'gives a point two windows cover to the more recently focused one: %s',
      async (_case, recency, expectedWindowId) => {
        mocks.overlapState.isTracked = true;
        mocks.focusRecency.value = recency;
        const [winner, loser] =
          expectedWindowId === 'window-2'
            ? [mocks.targetShard, mocks.overlapShard]
            : [mocks.overlapShard, mocks.targetShard];
        const sessionId = await dragOverTarget();

        await end(sessionId, 'released');

        expect(winner.tabDragOver).toHaveBeenCalled();
        expect(winner.resolveTabDrop).toHaveBeenCalled();
        expect(loser.tabDragOver).not.toHaveBeenCalled();
        expect(loser.resolveTabDrop).not.toHaveBeenCalled();
        expect(mocks.moveWebView).toHaveBeenCalledWith(
          'web-view-1',
          { kind: 'window', windowId: expectedWindowId },
          true,
        );
      },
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

  describe('listeners on the source window', () => {
    /** Begin a drag with the pointer outside every window, so a release tears off; gives its id */
    async function beginDragOutside() {
      const session = await begin(INFO);
      if (!session || typeof session !== 'object' || !('sessionId' in session))
        throw new Error('drag not tracked');
      await vi.advanceTimersByTimeAsync(20);
      return String(session.sessionId);
    }

    /** Deliver `event` to the listener the service has for it, failing if it has none */
    function fire(event: string, ...args: unknown[]) {
      const listener = mocks.webContentsListeners.get(event);
      if (!listener) throw new Error(`no '${event}' listener on the source window's webContents`);
      listener(...args);
    }

    it.each([
      ['is destroyed', 'destroyed', []],
      ['loses its renderer', 'render-process-gone', [{}, { reason: 'crashed' }]],
      [
        'starts loading another page',
        'did-start-navigation',
        [{ isMainFrame: true, isSameDocument: false }],
      ],
    ])('ends a drag without moving anything when it %s', async (_case, event, args) => {
      const sessionId = await beginDragOutside();

      fire(event, ...args);
      await end(sessionId, 'released');

      expect(mocks.moveWebView).not.toHaveBeenCalled();
    });

    it.each([
      ['a navigation within the same page', { isMainFrame: true, isSameDocument: true }],
      ['a navigation in a frame inside the page', { isMainFrame: false, isSameDocument: false }],
    ])('does not end a drag on %s', async (_case, details) => {
      const sessionId = await beginDragOutside();

      fire('did-start-navigation', details);
      await end(sessionId, 'released');

      expect(mocks.moveWebView).toHaveBeenCalledWith(
        'web-view-1',
        expect.objectContaining({ kind: 'new' }),
        true,
      );
    });

    it.each([
      ['the end request', async (sessionId: string) => end(sessionId, 'cancelled')],
      ['a source window event', async () => fire('destroyed')],
      [
        'the source window closing',
        async () => {
          const { handleTabDragWindowClosed } = await import(
            '@main/services/tab-drag-session.service'
          );
          handleTabDragWindowClosed('window-1');
        },
      ],
    ])(
      'removes every listener it put on the source window once the drag ends through %s',
      async (_case, endDrag) => {
        const sessionId = await beginDragOutside();
        // Positive control: the drag listens while it goes on
        expect([...mocks.windowListeners.keys()]).toEqual(['blur']);
        expect([...mocks.webContentsListeners.keys()].sort()).toEqual([
          'destroyed',
          'did-start-navigation',
          'render-process-gone',
        ]);

        await endDrag(sessionId);

        expect([...mocks.windowListeners.keys()]).toEqual([]);
        expect([...mocks.webContentsListeners.keys()]).toEqual([]);
      },
    );
  });

  it('gives each drag a label window of its own, with the dragged title, and removes it when the drag ends', async () => {
    const firstNew = mocks.labelWindows.length;
    /** Drag a tab with this title outside the window, then end the drag */
    const dragOut = async (tabTitle: string, outcome: string) => {
      const session = await begin({ ...INFO, tabTitle });
      if (!session || typeof session !== 'object' || !('sessionId' in session))
        throw new Error('drag not tracked');
      await vi.advanceTimersByTimeAsync(20);
      // Positive control: the label is on screen while the drag goes on
      expect(mocks.labelWindows[mocks.labelWindows.length - 1].shown).toBe(true);
      await end(String(session.sessionId), outcome);
    };

    await dragOut('Exodus', 'cancelled');
    await dragOut('Leviticus', 'released');

    const created = mocks.labelWindows.slice(firstNew);
    expect(created).toHaveLength(2);
    // A hidden window left behind would keep the app running after the user closes every window
    created.forEach((label) => expect(label.destroyed).toBe(true));
    expect(created.map((label) => label.loads.length)).toEqual([1, 1]);
    expect(decodeURIComponent(created[0].loads[0])).toContain('Exodus');
    expect(decodeURIComponent(created[1].loads[0])).toContain('Leviticus');
  });

  it('creates the label window so that it can never take focus from the source window', async () => {
    const session = await begin({ ...INFO, tabTitle: 'Ruth' });
    if (!session || typeof session !== 'object' || !('sessionId' in session))
      throw new Error('drag not tracked');
    await vi.advanceTimersByTimeAsync(20);
    const label = mocks.labelWindows[mocks.labelWindows.length - 1];
    await end(String(session.sessionId), 'cancelled');

    expect(label.options.focusable).toBe(false);
    // A dev build opens DevTools for every new window (`electron-debug`), and that DevTools window
    // takes focus, which ends the drag as a blur of its source window
    expect(label.options.webPreferences?.devTools).toBe(false);
  });

  it('shows the label only once its page has loaded, on the theme’s background meanwhile', async () => {
    mocks.holdLoads.value = true;
    const session = await begin({ ...INFO, tabTitle: 'Deuteronomy' });
    if (!session || typeof session !== 'object' || !('sessionId' in session))
      throw new Error('drag not tracked');
    await vi.advanceTimersByTimeAsync(20);
    const label = mocks.labelWindows[mocks.labelWindows.length - 1];

    expect(label.loads).toHaveLength(1);
    expect(label.shown).toBe(false);
    expect(label.options.backgroundColor).toBe(chroma(THEME_CSS_VARIABLES.popover).hex());

    label.finishLoad();
    await vi.advanceTimersByTimeAsync(0);
    expect(label.shown).toBe(true);
    await end(String(session.sessionId), 'cancelled');
  });

  it('does not show a label whose page loads after its drag ended', async () => {
    mocks.holdLoads.value = true;
    const session = await begin({ ...INFO, tabTitle: 'Joshua' });
    if (!session || typeof session !== 'object' || !('sessionId' in session))
      throw new Error('drag not tracked');
    await vi.advanceTimersByTimeAsync(20);
    const label = mocks.labelWindows[mocks.labelWindows.length - 1];
    await end(String(session.sessionId), 'cancelled');

    label.finishLoad();
    await vi.advanceTimersByTimeAsync(0);

    expect(label.shown).toBe(false);
  });

  it('does not show a label whose page loads after the pointer returned to the source window', async () => {
    mocks.holdLoads.value = true;
    mocks.isSourceTracked.value = true;
    const session = await begin({ ...INFO, tabTitle: 'Judges' });
    if (!session || typeof session !== 'object' || !('sessionId' in session))
      throw new Error('drag not tracked');
    await vi.advanceTimersByTimeAsync(20);
    const label = mocks.labelWindows[mocks.labelWindows.length - 1];
    expect(label.loads).toHaveLength(1);

    mocks.pointer.x = 100;
    mocks.pointer.y = 100;
    await vi.advanceTimersByTimeAsync(20);
    label.finishLoad();
    await vi.advanceTimersByTimeAsync(0);

    expect(label.shown).toBe(false);
    await end(String(session.sessionId), 'cancelled');
  });

  it('shows the label once its page loads when the pointer left, came back and left again meanwhile', async () => {
    mocks.holdLoads.value = true;
    mocks.isSourceTracked.value = true;
    const session = await begin({ ...INFO, tabTitle: 'Samuel' });
    if (!session || typeof session !== 'object' || !('sessionId' in session))
      throw new Error('drag not tracked');
    await vi.advanceTimersByTimeAsync(20);
    const label = mocks.labelWindows[mocks.labelWindows.length - 1];

    mocks.pointer.x = 100;
    mocks.pointer.y = 100;
    await vi.advanceTimersByTimeAsync(20);
    mocks.pointer.x = 5000;
    mocks.pointer.y = 5000;
    await vi.advanceTimersByTimeAsync(20);
    label.finishLoad();
    await vi.advanceTimersByTimeAsync(0);

    expect(mocks.labelWindows[mocks.labelWindows.length - 1]).toBe(label);
    expect(label.loads).toHaveLength(1);
    expect(label.shown).toBe(true);
    await end(String(session.sessionId), 'cancelled');
  });

  it('does not log a load that the end of its drag aborted, but logs one that failed in a label in use', async () => {
    mocks.holdLoads.value = true;
    const dragOut = async (tabTitle: string) => {
      const session = await begin({ ...INFO, tabTitle });
      if (!session || typeof session !== 'object' || !('sessionId' in session))
        throw new Error('drag not tracked');
      await vi.advanceTimersByTimeAsync(20);
      return {
        sessionId: String(session.sessionId),
        label: mocks.labelWindows[mocks.labelWindows.length - 1],
      };
    };
    const loadLogs = () =>
      mocks.logger.debug.mock.calls.filter(([message]) => String(message).includes('did not load'));

    const aborted = await dragOut('Kings');
    await end(aborted.sessionId, 'cancelled');
    aborted.label.failLoad(new Error('ERR_ABORTED'));
    await vi.advanceTimersByTimeAsync(0);
    expect(loadLogs()).toHaveLength(0);

    const failed = await dragOut('Chronicles');
    failed.label.failLoad(new Error('ERR_FAILED'));
    await vi.advanceTimersByTimeAsync(0);
    expect(loadLogs()).toHaveLength(1);
    await end(failed.sessionId, 'cancelled');
  });

  it('loads the title into a new label window when the one in use was destroyed mid-drag', async () => {
    mocks.isSourceTracked.value = true;
    const session = await begin({ ...INFO, tabTitle: 'Ezra' });
    if (!session || typeof session !== 'object' || !('sessionId' in session))
      throw new Error('drag not tracked');
    await vi.advanceTimersByTimeAsync(20);
    const first = mocks.labelWindows[mocks.labelWindows.length - 1];
    first.destroyed = true;

    mocks.pointer.x = 100;
    mocks.pointer.y = 100;
    await vi.advanceTimersByTimeAsync(20);
    mocks.pointer.x = 5000;
    mocks.pointer.y = 5000;
    await vi.advanceTimersByTimeAsync(20);

    const replacement = mocks.labelWindows[mocks.labelWindows.length - 1];
    expect(replacement).not.toBe(first);
    expect(replacement.loads).toHaveLength(1);
    expect(decodeURIComponent(replacement.loads[0])).toContain('Ezra');
    expect(replacement.shown).toBe(true);
    await end(String(session.sessionId), 'cancelled');
  });

  /** Drag a tab with this title outside the window and give back the label's page, then end it */
  async function getLabelPage(tabTitle: string) {
    const session = await begin({ ...INFO, tabTitle });
    if (!session || typeof session !== 'object' || !('sessionId' in session))
      throw new Error('drag not tracked');
    await vi.advanceTimersByTimeAsync(20);
    const label = mocks.labelWindows[mocks.labelWindows.length - 1];
    await end(String(session.sessionId), 'cancelled');
    return { label, page: decodeURIComponent(label.loads[0]) };
  }

  it("paints the label in the app theme's overlay colors, not the OS's light or dark", async () => {
    const { label, page } = await getLabelPage('Esther');

    const background = chroma(THEME_CSS_VARIABLES.popover).hex();
    expect(label.options.backgroundColor).toBe(background);
    expect(page).toContain(`background:${background}`);
    expect(page).toContain(`color:${chroma(THEME_CSS_VARIABLES['popover-foreground']).hex()}`);
    expect(page).toContain(`border:1px solid ${chroma(THEME_CSS_VARIABLES.border).hex()}`);
    // The OS is dark in this test; its colors are not used
    expect(page).not.toContain('#2b2b2b');
  });

  it('gives the label window an opaque background even when the theme’s overlay color has alpha', async () => {
    // A window's `backgroundColor` reads 8-digit hex as #AARRGGBB, CSS as #RRGGBBAA
    mocks.themeCssVariables.value = {
      ...THEME_CSS_VARIABLES,
      popover: 'oklch(0.228 0.013 107.4 / 80%)',
    };

    const { label, page } = await getLabelPage('Ruth');

    const opaque = chroma(THEME_CSS_VARIABLES.popover).hex();
    expect(label.options.backgroundColor).toBe(opaque);
    expect(page).toContain(`background:${opaque}`);
  });

  it("shows a tab title's markup as text in the label's page, never as markup", async () => {
    const { page } = await getLabelPage('<b>&"x"</b>');

    expect(page).toContain('&lt;b&gt;&amp;&quot;x&quot;&lt;/b&gt;');
    expect(page).not.toContain('<b>');
  });

  it.each([
    ['a color that cannot be read', { ...THEME_CSS_VARIABLES, popover: 'url(x)"><script>' }],
    ['a missing color', { ...THEME_CSS_VARIABLES, 'popover-foreground': undefined }],
  ])("falls back to the OS's light or dark colors for a theme with %s", async (_case, theme) => {
    mocks.themeCssVariables.value = theme;

    const { label, page } = await getLabelPage('Job');

    expect(label.options.backgroundColor).toBe('#2b2b2b');
    expect(page).toContain('background:#2b2b2b');
    expect(page).toContain('color:#f0f0f0');
    expect(page).not.toContain('script');
  });

  it('moves the floating label without letting its size change', async () => {
    const session = await begin({ ...INFO, tabTitle: 'Numbers' });
    if (!session || typeof session !== 'object' || !('sessionId' in session))
      throw new Error('drag not tracked');
    mocks.pointer.x = 6000;
    await vi.advanceTimersByTimeAsync(20);
    mocks.pointer.x = 6100;
    await vi.advanceTimersByTimeAsync(20);
    await end(String(session.sessionId), 'cancelled');
    mocks.pointer.x = 5000;

    const placed = mocks.labelWindows.flatMap((label) => label.bounds);
    expect(placed.map(({ x }) => x)).toEqual(expect.arrayContaining([6016, 6116]));
    placed.forEach((bounds) => expect(bounds).toMatchObject({ width: 220, height: 32 }));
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

  describe('where the source window saw the release', () => {
    /** Begin a drag and let the poll see the pointer outside every window; gives its id */
    async function beginDragOutside() {
      const session = await begin(INFO);
      if (!session || typeof session !== 'object' || !('sessionId' in session))
        throw new Error('drag not tracked');
      await vi.advanceTimersByTimeAsync(20);
      return String(session.sessionId);
    }

    it('moves nothing when the source window saw the release inside it, wherever the pointer is now', async () => {
      const sessionId = await beginDragOutside();

      await end(sessionId, 'released', true);

      expect(mocks.moveWebView).not.toHaveBeenCalled();
    });

    it('tears off when the source window saw the release outside it, though the pointer is back over it', async () => {
      mocks.isSourceTracked.value = true;
      const sessionId = await beginDragOutside();
      mocks.pointer.x = 100;
      mocks.pointer.y = 100;

      await end(sessionId, 'released', false);

      expect(mocks.moveWebView).toHaveBeenCalledWith(
        'web-view-1',
        expect.objectContaining({ kind: 'new' }),
        true,
      );
    });

    const NOT_BOOLEANS = [
      ['a string', 'true'],
      ['a number', 0],
      // What an undefined param arrives as over JSON-RPC
      // eslint-disable-next-line no-null/no-null
      ['null', null],
    ] as const;

    it.each(NOT_BOOLEANS)(
      'decides from the pointer alone when what it sent is %s, not a boolean: outside every window',
      async (_case, sent) => {
        const sessionId = await beginDragOutside();

        await end(sessionId, 'released', sent);

        expect(mocks.moveWebView).toHaveBeenCalledWith(
          'web-view-1',
          expect.objectContaining({ kind: 'new' }),
          true,
        );
      },
    );

    it.each(NOT_BOOLEANS)(
      'decides from the pointer alone when what it sent is %s, not a boolean: over the source window',
      async (_case, sent) => {
        mocks.isSourceTracked.value = true;
        const sessionId = await beginDragOutside();
        mocks.pointer.x = 100;
        mocks.pointer.y = 100;

        await end(sessionId, 'released', sent);

        expect(mocks.moveWebView).not.toHaveBeenCalled();
      },
    );
  });
});
