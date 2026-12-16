import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  TAB_DRAG_MAX_DURATION_MS,
  TAB_DRAG_POINTER_POLL_MS,
  TAB_DROP_POINTER_WAIT_MS,
  TabDragSessionController,
  TabDragSessionDeps,
  TabDragStart,
} from '@main/services/tab-drag-session.util';
import { ClientPoint, ScreenPoint, TabDropResolution } from '@shared/models/tab-drag.model';

/** Three windows side by side on a fake screen, each 100 px wide; x ≥ 300 is outside them all */
const WINDOW_X_RANGES: Record<string, [number, number]> = {
  source: [0, 100],
  target: [100, 200],
  other: [200, 300],
};

function makeHarness() {
  let pointer: ScreenPoint = { x: 50, y: 50 };
  const coveredWindows = new Set<string>();
  const closedWindows = new Set<string>();
  let resolveDropPlacement: TabDropResolution['placement'];
  let dragOverGate: Promise<void> | undefined;

  const deps = {
    getPointer: vi.fn(() => pointer),
    findWindowAt: vi.fn((point: ScreenPoint) =>
      Object.keys(WINDOW_X_RANGES).find((id) => {
        const [from, to] = WINDOW_X_RANGES[id];
        return !closedWindows.has(id) && point.x >= from && point.x < to;
      }),
    ),
    toClientPoint: vi.fn((windowId: string, point: ScreenPoint): ClientPoint | undefined =>
      closedWindows.has(windowId)
        ? undefined
        : { x: point.x - WINDOW_X_RANGES[windowId][0], y: point.y },
    ),
    targets: {
      dragOver: vi.fn(async () => dragOverGate),
      dragLeave: vi.fn(async () => {}),
      resolveDrop: vi.fn(
        async (windowId: string): Promise<TabDropResolution> => ({
          pointerArrived: !coveredWindows.has(windowId),
          placement: resolveDropPlacement,
        }),
      ),
    },
    moveToWindow: vi.fn(async () => 'moved'),
    moveToNewWindow: vi.fn(async () => 'moved'),
    ghost: { show: vi.fn(), move: vi.fn(), hide: vi.fn(), dispose: vi.fn() },
    now: vi.fn(() => Date.now()),
    newSessionId: vi.fn(() => 'session-1'),
    log: { debug: vi.fn(), info: vi.fn(), warn: vi.fn() },
  } satisfies TabDragSessionDeps;

  return {
    deps,
    controller: new TabDragSessionController(deps),
    /** Put the pointer somewhere and let the poll read it */
    async moveTo(x: number, y = 50) {
      pointer = { x, y };
      await vi.advanceTimersByTimeAsync(TAB_DRAG_POINTER_POLL_MS);
    },
    cover(windowId: string) {
      coveredWindows.add(windowId);
    },
    close(windowId: string) {
      closedWindows.add(windowId);
    },
    setPlacement(placement: TabDropResolution['placement']) {
      resolveDropPlacement = placement;
    },
    holdDragOver() {
      let release: () => void = () => {};
      dragOverGate = new Promise((resolve) => {
        release = resolve;
      });
      return () => {
        dragOverGate = undefined;
        release();
      };
    },
  };
}

const START: TabDragStart = {
  sourceWindowId: 'source',
  webViewId: 'web-view-1',
  wouldCloseSourceWindow: false,
  tabGroupSize: { width: 640, height: 480 },
  grabOffset: { x: 30, y: 10 },
  dockOffset: { x: 8, y: 47 },
  dockChrome: { width: 16, height: 55 },
};

describe('TabDragSessionController', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('beginning a drag', () => {
    it('replaces a drag that lost its end, clearing what it showed, rather than blocking the new one', async () => {
      const { controller, deps, moveTo } = makeHarness();
      deps.newSessionId.mockReturnValueOnce('session-1').mockReturnValueOnce('session-2');
      controller.begin(START);
      await moveTo(150);

      expect(controller.begin({ ...START, webViewId: 'web-view-2' })).toBe('session-2');

      expect(controller.current).toEqual({ sessionId: 'session-2', sourceWindowId: 'source' });
      expect(deps.targets.dragLeave).toHaveBeenCalledWith('target', 'session-1');
      expect(deps.log.info).toHaveBeenCalledWith(expect.stringContaining('superseded'));
      // The replaced drag's end no longer does anything
      await expect(controller.end('session-1', 'released')).resolves.toBeUndefined();
    });

    it('does not begin a drag while the last one is being released', async () => {
      const { controller, deps, moveTo } = makeHarness();
      deps.moveToNewWindow.mockImplementationOnce(() => new Promise(() => {}));
      controller.begin(START);
      await moveTo(350);
      controller.end('session-1', 'released');
      await vi.advanceTimersByTimeAsync(0);

      expect(controller.begin({ ...START, webViewId: 'web-view-2' })).toBeUndefined();
    });
  });

  describe('following the pointer', () => {
    it('does nothing while the pointer stays in the source window', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);

      await moveTo(60);
      await moveTo(90);

      expect(deps.ghost.show).not.toHaveBeenCalled();
      expect(deps.targets.dragOver).not.toHaveBeenCalled();
    });

    it('shows the floating label once the pointer leaves every window, and moves it along', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);

      await moveTo(350, 40);
      await moveTo(360, 45);

      expect(deps.ghost.show).toHaveBeenCalledWith({ x: 350, y: 40 });
      expect(deps.ghost.move).toHaveBeenCalledWith({ x: 360, y: 45 });
      expect(deps.targets.dragOver).not.toHaveBeenCalled();
    });

    it("tells the window under the pointer where it is, in that window's own coordinates", async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);

      await moveTo(150, 70);

      expect(deps.targets.dragOver).toHaveBeenCalledWith('target', 'session-1', { x: 50, y: 70 });
      expect(deps.ghost.show).toHaveBeenCalled();
    });

    it('tells a window the tab left it when the pointer moves on to another window', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);

      await moveTo(150);
      await moveTo(250);

      expect(deps.targets.dragLeave).toHaveBeenCalledWith('target', 'session-1');
      expect(deps.targets.dragOver).toHaveBeenLastCalledWith('other', 'session-1', {
        x: 50,
        y: 50,
      });
    });

    it('tells a window the tab left it, and hides the label, when the pointer returns to the source', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);

      await moveTo(150);
      await moveTo(50);

      expect(deps.targets.dragLeave).toHaveBeenCalledWith('target', 'session-1');
      expect(deps.ghost.hide).toHaveBeenCalled();
      expect(deps.ghost.dispose).not.toHaveBeenCalled();
    });

    it('keeps one position update in flight, then sends only the newest point', async () => {
      const { controller, deps, moveTo, holdDragOver } = makeHarness();
      controller.begin(START);
      const releaseFirst = holdDragOver();

      await moveTo(110);
      await moveTo(120);
      await moveTo(130);
      expect(deps.targets.dragOver).toHaveBeenCalledTimes(1);

      releaseFirst();
      await vi.advanceTimersByTimeAsync(0);

      expect(deps.targets.dragOver).toHaveBeenCalledTimes(2);
      expect(deps.targets.dragOver).toHaveBeenLastCalledWith('target', 'session-1', {
        x: 30,
        y: 50,
      });
    });

    describe('for a tab whose window would close without it', () => {
      const WOULD_CLOSE: TabDragStart = { ...START, wouldCloseSourceWindow: true };

      it('shows no label over no window, where a release does nothing', async () => {
        const { controller, deps, moveTo } = makeHarness();
        controller.begin(WOULD_CLOSE);

        await moveTo(350);
        await moveTo(360);

        expect(deps.ghost.show).not.toHaveBeenCalled();
        expect(deps.ghost.move).not.toHaveBeenCalled();
      });

      it('shows the label over another window, where the tab can drop, and hides it again past that window', async () => {
        const { controller, deps, moveTo } = makeHarness();
        controller.begin(WOULD_CLOSE);

        await moveTo(350);
        await moveTo(150, 60);
        expect(deps.ghost.show).toHaveBeenCalledTimes(1);
        expect(deps.ghost.show).toHaveBeenCalledWith({ x: 150, y: 60 });

        await moveTo(250, 70);
        expect(deps.ghost.move).toHaveBeenCalledWith({ x: 250, y: 70 });
        expect(deps.ghost.hide).not.toHaveBeenCalled();

        await moveTo(350);
        expect(deps.ghost.hide).toHaveBeenCalledTimes(1);
        expect(deps.ghost.move).toHaveBeenCalledTimes(1);
      });

      it('shows the label again when the pointer comes back over another window', async () => {
        const { controller, deps, moveTo } = makeHarness();
        controller.begin(WOULD_CLOSE);

        await moveTo(150);
        await moveTo(350);
        await moveTo(250, 40);

        expect(deps.ghost.show).toHaveBeenCalledTimes(2);
        expect(deps.ghost.show).toHaveBeenLastCalledWith({ x: 250, y: 40 });
      });
    });

    it('hides the label only once while the pointer stays where it is not wanted', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);

      await moveTo(350);
      await moveTo(50);
      await moveTo(60);

      expect(deps.ghost.hide).toHaveBeenCalledTimes(1);
    });

    it('cancels the drag when reading the pointer fails, and is ready for the next drag', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(150);
      deps.getPointer.mockImplementationOnce(() => {
        throw new Error('no screen');
      });

      await vi.advanceTimersByTimeAsync(TAB_DRAG_POINTER_POLL_MS);

      expect(controller.current).toBeUndefined();
      expect(deps.log.warn).toHaveBeenCalledWith(expect.stringContaining('no screen'));
      expect(deps.log.info).toHaveBeenCalledWith(expect.stringContaining('tracking-failed'));
      expect(deps.targets.dragLeave).toHaveBeenCalledWith('target', 'session-1');
      expect(deps.ghost.dispose).toHaveBeenCalled();
      const reads = deps.getPointer.mock.calls.length;
      await vi.advanceTimersByTimeAsync(TAB_DRAG_POINTER_POLL_MS * 10);
      expect(deps.getPointer.mock.calls.length).toBe(reads);
      expect(controller.begin(START)).toBe('session-1');
    });

    it('is ready for the next drag even when removing the label fails while ending a drag', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(150);
      deps.ghost.dispose.mockImplementationOnce(() => {
        throw new Error('label gone');
      });

      controller.cancel('escape');

      expect(controller.current).toBeUndefined();
      expect(deps.log.warn).toHaveBeenCalledWith(expect.stringContaining('label gone'));
      expect(controller.begin(START)).toBe('session-1');
    });

    it('does not send a queued position to a window the pointer has already left', async () => {
      const { controller, deps, moveTo, holdDragOver } = makeHarness();
      controller.begin(START);
      const releaseFirst = holdDragOver();

      await moveTo(110);
      await moveTo(120);
      await moveTo(350);
      releaseFirst();
      await vi.advanceTimersByTimeAsync(0);

      expect(deps.targets.dragOver).toHaveBeenCalledTimes(1);
    });
  });

  describe('releasing', () => {
    it('leaves a release inside the source window to rc-dock', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(150);
      await moveTo(40);

      const result = await controller.end('session-1', 'released');

      expect(result).toEqual({ kind: 'released-in-source' });
      expect(deps.moveToWindow).not.toHaveBeenCalled();
      expect(deps.moveToNewWindow).not.toHaveBeenCalled();
      expect(controller.current).toBeUndefined();
    });

    it('docks the tab in the window it was released over, where that window says', async () => {
      const { controller, deps, moveTo, setPlacement } = makeHarness();
      const placement = { kind: 'join' as const, tabGroupId: 'group-1' };
      setPlacement(placement);
      controller.begin(START);
      await moveTo(150, 60);

      const result = await controller.end('session-1', 'released');

      expect(deps.targets.resolveDrop).toHaveBeenCalledWith(
        'target',
        'session-1',
        { x: 50, y: 60 },
        1_000_000,
        TAB_DROP_POINTER_WAIT_MS,
      );
      expect(deps.moveToWindow).toHaveBeenCalledWith('web-view-1', 'target', placement);
      expect(result).toEqual({ kind: 'dropped-in-window', windowId: 'target', placement });
    });

    it('asks the window at the release point even if the poll had not reached it yet', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(350);

      // Released over a window the last poll did not see
      deps.getPointer.mockReturnValue({ x: 250, y: 50 });
      await controller.end('session-1', 'released');

      expect(deps.targets.resolveDrop).toHaveBeenCalledWith(
        'other',
        'session-1',
        { x: 50, y: 50 },
        1_000_000,
        TAB_DROP_POINTER_WAIT_MS,
      );
      expect(deps.moveToWindow).toHaveBeenCalledWith('web-view-1', 'other', undefined);
    });

    it('tears off when another application covers the window at the release point', async () => {
      const { controller, deps, moveTo, cover } = makeHarness();
      cover('target');
      controller.begin(START);
      await moveTo(150, 60);

      const result = await controller.end('session-1', 'released');

      expect(deps.moveToWindow).not.toHaveBeenCalled();
      expect(deps.moveToNewWindow).toHaveBeenCalledWith('web-view-1', {
        dropPoint: { x: 150, y: 60 },
        tabGroupSize: START.tabGroupSize,
        grabOffset: START.grabOffset,
        dockOffset: START.dockOffset,
        dockChrome: START.dockChrome,
      });
      expect(result?.kind).toBe('torn-off');
    });

    it('tears off at the release point when released over no window', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(350, 80);

      const result = await controller.end('session-1', 'released');

      expect(deps.moveToNewWindow).toHaveBeenCalledWith('web-view-1', {
        dropPoint: { x: 350, y: 80 },
        tabGroupSize: START.tabGroupSize,
        grabOffset: START.grabOffset,
        dockOffset: START.dockOffset,
        dockChrome: START.dockChrome,
      });
      expect(result?.kind).toBe('torn-off');
      expect(deps.ghost.dispose).toHaveBeenCalled();
    });

    it('clears what the window under the release showed when the tab tears off from it', async () => {
      const { controller, deps, moveTo, cover } = makeHarness();
      cover('target');
      controller.begin(START);
      await moveTo(150);

      await controller.end('session-1', 'released');

      expect(deps.targets.dragLeave).toHaveBeenCalledWith('target', 'session-1');
    });

    it('clears what the window under the release showed when that window can no longer place the point', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(150);
      deps.toClientPoint.mockReturnValue(undefined);

      const result = await controller.end('session-1', 'released');

      expect(deps.targets.resolveDrop).not.toHaveBeenCalled();
      expect(deps.targets.dragLeave).toHaveBeenCalledTimes(1);
      expect(deps.targets.dragLeave).toHaveBeenCalledWith('target', 'session-1');
      expect(result?.kind).toBe('torn-off');
    });

    it('still tears a tab off when its label cannot be removed', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(350);
      deps.ghost.dispose.mockImplementationOnce(() => {
        throw new Error('label gone');
      });

      const result = await controller.end('session-1', 'released');

      expect(result?.kind).toBe('torn-off');
      expect(deps.moveToNewWindow).toHaveBeenCalled();
      expect(deps.log.warn).toHaveBeenCalledWith(expect.stringContaining('label gone'));
      expect(controller.begin(START)).toBe('session-1');
    });

    it.each([
      ['asking where the tab lands fails', 'resolveDrop'],
      ['the move fails', 'moveToWindow'],
    ] as const)(
      'clears what the window under the release showed when %s',
      async (_case, failing) => {
        const { controller, deps, moveTo } = makeHarness();
        if (failing === 'resolveDrop')
          deps.targets.resolveDrop.mockRejectedValueOnce(new Error('gone'));
        else deps.moveToWindow.mockRejectedValueOnce(new Error('gone'));
        controller.begin(START);
        await moveTo(150);

        const result = await controller.end('session-1', 'released');

        expect(result).toEqual({ kind: 'failed', error: 'gone' });
        expect(deps.targets.dragLeave).toHaveBeenCalledWith('target', 'session-1');
      },
    );

    it('leaves clearing to the window the tab dropped into', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(150);

      await controller.end('session-1', 'released');

      expect(deps.targets.dragLeave).not.toHaveBeenCalled();
    });

    it('does not tear off a tab whose window would close without it', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin({ ...START, wouldCloseSourceWindow: true });
      await moveTo(350);

      const result = await controller.end('session-1', 'released');

      expect(result).toEqual({ kind: 'tear-off-refused-window-would-close' });
      expect(deps.moveToNewWindow).not.toHaveBeenCalled();
    });

    it('drops a tab whose window would close without it into another window (the emptied window follows its close rules)', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin({ ...START, wouldCloseSourceWindow: true });
      await moveTo(150);

      const result = await controller.end('session-1', 'released');

      expect(result?.kind).toBe('dropped-in-window');
      expect(deps.moveToWindow).toHaveBeenCalled();
    });

    it('reports a move that failed and is ready for the next drag', async () => {
      const { controller, deps, moveTo } = makeHarness();
      deps.moveToNewWindow.mockRejectedValueOnce(new Error('no window'));
      controller.begin(START);
      await moveTo(350);

      const result = await controller.end('session-1', 'released');

      expect(result).toEqual({ kind: 'failed', error: 'no window' });
      expect(controller.current).toBeUndefined();
      expect(controller.begin(START)).toBe('session-1');
    });

    it.each([['getPointer'], ['findWindowAt']] as const)(
      'reports a release that failed while %s was locating it, and is ready for the next drag',
      async (failing) => {
        const { controller, deps, moveTo } = makeHarness();
        controller.begin(START);
        await moveTo(150);
        deps[failing].mockImplementationOnce(() => {
          throw new Error('no screen');
        });

        const result = await controller.end('session-1', 'released');

        expect(result).toEqual({ kind: 'failed', error: 'no screen' });
        expect(controller.current).toBeUndefined();
        // The window the pointer was last seen over stops showing where the tab would land
        expect(deps.targets.dragLeave).toHaveBeenCalledWith('target', 'session-1');
        expect(controller.begin(START)).toBe('session-1');
      },
    );

    it('ignores an end for a drag it is not tracking', async () => {
      const { controller, deps } = makeHarness();
      controller.begin(START);

      await expect(controller.end('another-session', 'released')).resolves.toBeUndefined();
      expect(controller.current?.sessionId).toBe('session-1');
      expect(deps.moveToNewWindow).not.toHaveBeenCalled();
    });

    it('stops reading the pointer once released', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(350);
      await controller.end('session-1', 'released');
      const reads = deps.getPointer.mock.calls.length;

      await vi.advanceTimersByTimeAsync(TAB_DRAG_POINTER_POLL_MS * 10);

      expect(deps.getPointer.mock.calls.length).toBe(reads);
    });
  });

  describe('ending without a drop', () => {
    it('moves nothing on Escape, and clears the indicator in the window under the pointer', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(150);

      const result = await controller.end('session-1', 'cancelled');

      expect(result).toEqual({ kind: 'cancelled', reason: 'escape' });
      expect(deps.targets.dragLeave).toHaveBeenCalledWith('target', 'session-1');
      expect(deps.ghost.dispose).toHaveBeenCalled();
      expect(deps.moveToWindow).not.toHaveBeenCalled();
      expect(deps.moveToNewWindow).not.toHaveBeenCalled();
    });

    it.each([
      ['source-window-blurred'],
      ['source-window-reloaded'],
      ['source-window-crashed'],
    ] as const)('cancels on %s and stops reading the pointer', async (reason) => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(350);

      expect(controller.cancel(reason)).toEqual({ kind: 'cancelled', reason });
      const reads = deps.getPointer.mock.calls.length;
      await vi.advanceTimersByTimeAsync(TAB_DRAG_POINTER_POLL_MS * 10);

      expect(deps.getPointer.mock.calls.length).toBe(reads);
      expect(deps.ghost.dispose).toHaveBeenCalled();
      expect(controller.current).toBeUndefined();
      // A late end from the source changes nothing
      await expect(controller.end('session-1', 'released')).resolves.toBeUndefined();
      expect(deps.moveToNewWindow).not.toHaveBeenCalled();
    });

    it('cancels when the source window closes', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(350);

      controller.handleWindowClosed('source');

      expect(controller.current).toBeUndefined();
      expect(deps.log.info).toHaveBeenCalledWith(expect.stringContaining('source-window-closed'));
      // Else a label left behind would keep the app running once this was its last window
      expect(deps.ghost.dispose).toHaveBeenCalled();
    });

    it('cancels when the window under the pointer closes, but not for an unrelated window', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(150);

      controller.handleWindowClosed('other');
      expect(controller.current).toBeDefined();

      controller.handleWindowClosed('target');
      expect(controller.current).toBeUndefined();
      expect(deps.log.info).toHaveBeenCalledWith(expect.stringContaining('target-window-closed'));
    });

    it('gives up on a drag that never reports its end', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(350);

      await vi.advanceTimersByTimeAsync(TAB_DRAG_MAX_DURATION_MS);

      expect(controller.current).toBeUndefined();
      expect(deps.ghost.dispose).toHaveBeenCalled();
      expect(deps.log.info).toHaveBeenCalledWith(expect.stringContaining('timed-out'));
      expect(deps.moveToNewWindow).not.toHaveBeenCalled();
    });

    it('does not give up on a drag before the limit', async () => {
      const { controller } = makeHarness();
      controller.begin(START);

      await vi.advanceTimersByTimeAsync(TAB_DRAG_MAX_DURATION_MS - TAB_DRAG_POINTER_POLL_MS);

      expect(controller.current).toBeDefined();
    });

    it('lets a release that is already being handled finish when a cancel arrives', async () => {
      const { controller, deps, moveTo } = makeHarness();
      let finishMove: () => void = () => {};
      deps.moveToNewWindow.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finishMove = () => resolve('moved');
          }),
      );
      controller.begin(START);
      await moveTo(350);

      const release = controller.end('session-1', 'released');
      await vi.advanceTimersByTimeAsync(0);
      expect(controller.cancel('source-window-blurred')).toBeUndefined();
      finishMove();

      await expect(release).resolves.toMatchObject({ kind: 'torn-off' });
    });
  });

  // The end request reaches the main process a timer and a network hop after the release, so the
  // pointer it reads by then may have crossed the source window's edge since
  describe('deciding from where the source window saw the release', () => {
    it('leaves a release the source window saw inside it to rc-dock, though the pointer has left it since', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(40);
      // Released at x 40; by the time the end request arrives the pointer is outside every window
      deps.getPointer.mockReturnValue({ x: 350, y: 50 });
      const reads = deps.getPointer.mock.calls.length;

      const result = await controller.end('session-1', 'released', true);

      expect(result).toEqual({ kind: 'released-in-source' });
      expect(deps.getPointer.mock.calls.length).toBe(reads);
      expect(deps.moveToWindow).not.toHaveBeenCalled();
      expect(deps.moveToNewWindow).not.toHaveBeenCalled();
      expect(deps.targets.resolveDrop).not.toHaveBeenCalled();
    });

    it('clears what a window showed for the drag when the source window saw the release inside it', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(150);

      await controller.end('session-1', 'released', true);

      expect(deps.targets.dragLeave).toHaveBeenCalledWith('target', 'session-1');
      expect(deps.targets.resolveDrop).not.toHaveBeenCalled();
    });

    it('tears off at the pointer a release the source window saw outside it, though the pointer is back over it', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(350);
      // Released outside; the pointer has drifted back over the source window since
      deps.getPointer.mockReturnValue({ x: 95, y: 50 });

      const result = await controller.end('session-1', 'released', false);

      expect(result?.kind).toBe('torn-off');
      expect(deps.moveToNewWindow).toHaveBeenCalledTimes(1);
      expect(deps.moveToNewWindow).toHaveBeenCalledWith(
        'web-view-1',
        expect.objectContaining({ dropPoint: { x: 95, y: 50 } }),
      );
      expect(deps.moveToWindow).not.toHaveBeenCalled();
    });

    it('decides a release the source window saw outside it from the pointer, over another window as anywhere', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(150);

      const result = await controller.end('session-1', 'released', false);

      expect(result).toEqual({ kind: 'dropped-in-window', windowId: 'target' });
      expect(deps.moveToWindow).toHaveBeenCalledTimes(1);
      // The tab and the window it moves to; anything after them is not what this test is about
      expect(deps.moveToWindow.mock.calls[0].slice(0, 2)).toEqual(['web-view-1', 'target']);
      expect(deps.moveToNewWindow).not.toHaveBeenCalled();
    });

    it('decides from the pointer alone when the source window did not say where the release was', async () => {
      const { controller, deps, moveTo } = makeHarness();
      controller.begin(START);
      await moveTo(350);
      deps.getPointer.mockReturnValue({ x: 95, y: 50 });

      const result = await controller.end('session-1', 'released');

      expect(result).toEqual({ kind: 'released-in-source' });
      expect(deps.moveToNewWindow).not.toHaveBeenCalled();
    });
  });
});
