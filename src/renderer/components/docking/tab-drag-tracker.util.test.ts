import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type DockLayout from 'rc-dock';
import { TAB_TYPE_WEBVIEW } from '@shared/models/docking-framework.model';
import { installTabDragTracker } from '@renderer/components/docking/tab-drag-tracker.util';

/**
 * Rc-dock's drag data, set the way its drag sources set it: a tab header (`DockTabs`) sets `{ tab,
 * panelSize, tabGroup }`, a tab bar dragging its whole tab group (`DockPanel`) sets `{ panel,
 * panelSize, tabGroup }`, and a floating group's tab bar sets `{ panel, tabGroup }`.
 */
const rcDock = vi.hoisted(() => {
  const state: {
    listeners: Set<(scope: unknown) => void>;
    dragData: Record<string, unknown> | undefined;
  } = { listeners: new Set(), dragData: undefined };
  return state;
});

/** The dock id `makeDock` gives its dock, which rc-dock scopes a drag's data to */
const DOCK_ID = 'dock';

vi.mock('rc-dock', () => ({
  addDragStateListener: (listener: (scope: unknown) => void) => rcDock.listeners.add(listener),
  removeDragStateListener: (listener: (scope: unknown) => void) =>
    rcDock.listeners.delete(listener),
  DragState: {
    getData: (field: string, scope: string) =>
      // `null` because that is what rc-dock's `DragState.getData` answers for another dock's drag
      // or none; otherwise one field of the data, as it reads it
      // eslint-disable-next-line no-null/no-null
      scope === DOCK_ID && rcDock.dragData ? rcDock.dragData[field] : null,
  },
}));

/** The data rc-dock's tab header sets for a drag of one tab */
function tabDragData(tab: Record<string, unknown>) {
  return { tab, panelSize: [600, 400], tabGroup: undefined };
}

function startDrag() {
  rcDock.listeners.forEach((listener) => listener({}));
}

function endDrag() {
  // rc-dock calls its listeners with null at the end of a drag: drop, release, or Escape
  // eslint-disable-next-line no-null/no-null
  rcDock.listeners.forEach((listener) => listener(null));
}

const rect = (left: number, top: number, width: number, height: number): DOMRect => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
  x: left,
  y: top,
  toJSON: () => ({}),
});

function makeDock(otherTabIds: string[]) {
  const tabs = ['tab-1', ...otherTabIds].map((id) => ({ id, title: id }));
  // A stand-in for the three members the tracker reads; rc-dock's own class needs a mounted React
  // tree and its overloaded `find` cannot be satisfied by a plain function
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  return {
    getDockId: () => DOCK_ID,
    getRootElement: () => ({ getBoundingClientRect: () => rect(8, 47, 984, 700) }),
    find: (filter: (item: unknown) => boolean) => tabs.find(filter),
  } as unknown as DockLayout;
}

describe('installTabDragTracker', () => {
  let stop: () => void;
  const sendBegin = vi.fn<() => Promise<{ sessionId: string } | undefined>>(async () => ({
    sessionId: 'session-1',
  }));
  const sendEnd = vi.fn(async () => {});
  const onError = vi.fn();

  function install(dock = makeDock(['tab-2'])) {
    stop = installTabDragTracker({
      document,
      getDock: () => dock,
      getWindowId: () => 'window-1',
      sendBegin,
      sendEnd,
      onError,
    });
  }

  beforeEach(() => {
    vi.useFakeTimers();
    sendBegin.mockClear();
    sendEnd.mockClear();
    onError.mockClear();
    rcDock.dragData = tabDragData({
      id: 'tab-1',
      title: 'Genesis',
      tabTitle: 'Genesis',
      tabType: TAB_TYPE_WEBVIEW,
      parent: { id: 'group-1' },
    });
    document.body.innerHTML =
      '<div class="dock-panel" data-dockid="group-1"></div>' +
      '<div class="dragging-layer"><span class="platform-tab-title-text"> Genesis 1 </span></div>';
    const panel = document.querySelector('.dock-panel');
    if (panel) panel.getBoundingClientRect = () => rect(100, 80, 600, 400);
    Object.defineProperty(window, 'innerWidth', { value: 1000, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 760, configurable: true });
  });

  afterEach(() => {
    stop?.();
    vi.useRealTimers();
  });

  it('tells the main process a web-view tab started being dragged, with its tab group geometry', () => {
    install();
    document.dispatchEvent(new MouseEvent('pointerdown', { button: 0, clientX: 130, clientY: 95 }));

    startDrag();

    expect(sendBegin).toHaveBeenCalledWith({
      sourceWindowId: 'window-1',
      webViewId: 'tab-1',
      tabTitle: 'Genesis 1',
      isOnlyTabInWindow: false,
      tabGroupSize: { width: 600, height: 400 },
      grabOffset: { x: 30, y: 15 },
      dockOffset: { x: 8, y: 47 },
      dockChrome: { width: 16, height: 60 },
    });
  });

  it("says when the dragged tab is its window's only tab", () => {
    install(makeDock([]));

    startDrag();

    expect(sendBegin).toHaveBeenCalledWith(expect.objectContaining({ isOnlyTabInWindow: true }));
  });

  it('reports a release once the drag ends', async () => {
    install();
    startDrag();

    endDrag();
    await vi.runAllTimersAsync();

    expect(sendEnd).toHaveBeenCalledWith('session-1', 'released');
  });

  it('tracks and releases a drag made with Ctrl held exactly like one without (the tab is moved, never copied)', async () => {
    install();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control', ctrlKey: true }));
    document.dispatchEvent(
      new MouseEvent('pointerdown', { button: 0, clientX: 130, clientY: 95, ctrlKey: true }),
    );

    startDrag();
    document.dispatchEvent(new MouseEvent('pointermove', { clientX: 400, ctrlKey: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Control', ctrlKey: true }));
    endDrag();
    document.dispatchEvent(new MouseEvent('pointerup', { button: 0, ctrlKey: true }));
    await vi.runAllTimersAsync();

    expect(sendBegin).toHaveBeenCalledWith({
      sourceWindowId: 'window-1',
      webViewId: 'tab-1',
      tabTitle: 'Genesis 1',
      isOnlyTabInWindow: false,
      tabGroupSize: { width: 600, height: 400 },
      grabOffset: { x: 30, y: 15 },
      dockOffset: { x: 8, y: 47 },
      dockChrome: { width: 16, height: 60 },
    });
    expect(sendEnd).toHaveBeenCalledWith('session-1', 'released');
  });

  it('reports a cancel when Escape ended the drag, even if rc-dock saw the key first', async () => {
    install();
    startDrag();

    // rc-dock ends the drag from its own keydown handler, before this tracker's listener runs
    endDrag();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await vi.runAllTimersAsync();

    expect(sendEnd).toHaveBeenCalledWith('session-1', 'cancelled');
  });

  it('reports a cancel when Escape comes while the drag is still going', async () => {
    install();
    startDrag();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    endDrag();
    await vi.runAllTimersAsync();

    expect(sendEnd).toHaveBeenCalledWith('session-1', 'cancelled');
  });

  it("takes only the drag image's visible title, not a hidden copy of it in the same header", () => {
    // A Power-mode header also holds its title in a hidden floor-measuring element
    document
      .querySelector('.dragging-layer')
      ?.insertAdjacentHTML(
        'beforeend',
        '<span class="platform-tab-title-floor" aria-hidden="true">Genesis 1</span>',
      );
    install();

    startDrag();

    expect(sendBegin).toHaveBeenCalledWith(expect.objectContaining({ tabTitle: 'Genesis 1' }));
  });

  it("falls back to the tab's own title when the drag image shows no title element", () => {
    const layer = document.querySelector('.dragging-layer');
    if (layer) layer.textContent = 'Something else';
    install();

    startDrag();

    expect(sendBegin).toHaveBeenCalledWith(expect.objectContaining({ tabTitle: 'Genesis' }));
  });

  it("falls back to the tab's own title when rc-dock's drag image has no text", () => {
    document.querySelector('.dragging-layer')?.remove();
    install();

    startDrag();

    expect(sendBegin).toHaveBeenCalledWith(expect.objectContaining({ tabTitle: 'Genesis' }));
  });

  it.each([
    ['a whole tab group', { panelSize: [600, 400] }],
    ['a floating tab group', {}],
  ])('does not track %s (rc-dock drags it with no tab in its data)', async (_name, extra) => {
    // A tab group holding a web-view tab the tracker would track if it were dragged alone
    const tabs: unknown[] = [];
    const panel = { id: 'group-1', tabs };
    tabs.push({ id: 'tab-1', title: 'Genesis', tabType: TAB_TYPE_WEBVIEW, parent: panel });
    rcDock.dragData = { panel, tabGroup: undefined, ...extra };
    install();

    startDrag();
    endDrag();
    await vi.runAllTimersAsync();

    expect(sendBegin).not.toHaveBeenCalled();
    expect(sendEnd).not.toHaveBeenCalled();
  });

  it('does not track a tab that is not a web view', () => {
    rcDock.dragData = tabDragData({
      id: 'settings',
      title: 'Settings',
      tabType: 'settings-tab',
      parent: { id: 'group-1' },
    });
    install();

    startDrag();

    expect(sendBegin).not.toHaveBeenCalled();
  });

  it('sends no end for a drag the main process chose not to track', async () => {
    sendBegin.mockResolvedValueOnce(undefined);
    install();
    startDrag();

    endDrag();
    await vi.runAllTimersAsync();

    expect(sendEnd).not.toHaveBeenCalled();
  });

  it('reports a failed request instead of throwing', async () => {
    sendBegin.mockRejectedValueOnce(new Error('offline'));
    install();
    startDrag();

    endDrag();
    await vi.runAllTimersAsync();

    expect(onError).toHaveBeenCalledWith(expect.stringContaining('offline'));
    expect(sendEnd).not.toHaveBeenCalled();
  });

  it('reports the text of a failed begin request that rejects with a JSON-RPC error object', async () => {
    sendBegin.mockRejectedValueOnce({ code: 0, message: 'The web socket has closed' });
    install();
    startDrag();

    endDrag();
    await vi.runAllTimersAsync();

    expect(onError).toHaveBeenCalledWith(expect.stringContaining('The web socket has closed'));
  });

  it('reports the text of a failed end request that rejects with a JSON-RPC error object', async () => {
    // What a request racing its own window's close rejects with: a plain object, not an Error
    sendEnd.mockRejectedValueOnce({ code: 0, message: 'The web socket has closed' });
    install();
    startDrag();

    endDrag();
    await vi.runAllTimersAsync();

    expect(onError).toHaveBeenCalledWith(expect.stringContaining('The web socket has closed'));
  });

  it('stops listening once stopped', () => {
    install();
    stop();

    startDrag();

    expect(sendBegin).not.toHaveBeenCalled();
  });

  describe('where the release landed', () => {
    /** Rc-dock ends a mouse drag on the document's `mouseup`, which this window gets wherever it is */
    function mouseUpAt(clientX: number, clientY: number) {
      document.dispatchEvent(new MouseEvent('mouseup', { button: 0, clientX, clientY }));
    }

    it.each([
      ['inside the window', 500, 300, true],
      ['at its top-left corner', 0, 0, true],
      ['on its last pixel', 999.5, 759.5, true],
      ['left of the window', -1, 300, false],
      ['above the window', 500, -0.5, false],
      ['right of the window', 1000, 300, false],
      ['below the window', 500, 760, false],
    ])(
      'says whether the mouse-up that ended the drag was in this window: %s',
      async (_case, clientX, clientY, isInside) => {
        install();
        startDrag();

        mouseUpAt(clientX, clientY);
        endDrag();
        await vi.runAllTimersAsync();

        expect(sendEnd).toHaveBeenCalledWith('session-1', 'released', isInside);
      },
    );

    it('reads a mouse-up rc-dock handled before this tracker saw it', async () => {
      install();
      startDrag();

      endDrag();
      mouseUpAt(1200, 300);
      await vi.runAllTimersAsync();

      expect(sendEnd).toHaveBeenCalledWith('session-1', 'released', false);
    });

    it('reads where the finger left the screen for a touch drag', async () => {
      install();
      startDrag();

      document.dispatchEvent(
        Object.assign(new Event('touchend'), { changedTouches: [{ clientX: 20, clientY: 300 }] }),
      );
      endDrag();
      await vi.runAllTimersAsync();

      expect(sendEnd).toHaveBeenCalledWith('session-1', 'released', true);
    });

    it('keeps the first release of a drag, not a later mouse-up', async () => {
      install();
      startDrag();

      mouseUpAt(500, 300);
      endDrag();
      mouseUpAt(1200, 300);
      await vi.runAllTimersAsync();

      expect(sendEnd).toHaveBeenCalledWith('session-1', 'released', true);
    });

    it('does not count a mouse-up from before the drag began', async () => {
      install();
      mouseUpAt(1200, 300);
      startDrag();

      endDrag();
      await vi.runAllTimersAsync();

      expect(sendEnd).toHaveBeenCalledWith('session-1', 'released');
    });

    it('does not count the mouse-up of an earlier drag', async () => {
      install();
      startDrag();
      mouseUpAt(1200, 300);
      endDrag();
      await vi.runAllTimersAsync();
      sendEnd.mockClear();

      startDrag();
      endDrag();
      await vi.runAllTimersAsync();

      expect(sendEnd).toHaveBeenCalledWith('session-1', 'released');
    });

    it('sends no release position for a drag Escape cancelled', async () => {
      install();
      startDrag();

      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      endDrag();
      mouseUpAt(1200, 300);
      await vi.runAllTimersAsync();

      expect(sendEnd).toHaveBeenCalledWith('session-1', 'cancelled');
    });
  });
});
