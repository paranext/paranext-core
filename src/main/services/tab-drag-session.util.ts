/**
 * A tab drag whose pointer may leave its window, coordinated by the main process: the only process
 * that can see the pointer over every window and outside all of them.
 *
 * The source window's rc-dock runs the drag as long as the pointer stays inside it. This tracks
 * where the pointer goes from the moment the drag begins: over another window of this app (that
 * window is told, so it can show where the tab would land), or over no window of it. On release, it
 * docks the tab in the window under the pointer, opens it in a new window there (tear-off), or does
 * nothing: the release was inside the source window and rc-dock already handled it, or the tab is
 * the only one in a window that would close without it, which a tear-off would only replace.
 *
 * Electron-free: everything it touches comes in through {@link TabDragSessionDeps}, so the whole
 * state machine is unit-tested with a fake screen and fake windows. `tab-drag-session.service.ts`
 * wires it to Electron and the network.
 *
 * See `adr-cross-window-tab-drag-coordinated-by-main` in `Architecture-Decisions.md`.
 */

import {
  ClientPoint,
  NewWindowPlacement,
  ScreenPoint,
  Size,
  TabDragOutcome,
  TabDropResolution,
} from '@shared/models/tab-drag.model';
import { WebViewId } from '@shared/models/web-view.model';
import { getErrorMessage } from 'platform-bible-utils';

/**
 * How often the pointer is read while a drag is tracked. Asked for at 8 ms because Windows rounds a
 * timer to its own tick: measured on Windows 11, 16 ms delivered only about 30 reads a second, 8 ms
 * about 64.
 */
export const TAB_DRAG_POINTER_POLL_MS = 8;

/**
 * How long a target window may take to report the OS pointer event that proves it is on top at the
 * release point. Measured at 1–6 ms on Windows and X11; a window covered by another application
 * gets none at all.
 */
export const TAB_DROP_POINTER_WAIT_MS = 100;

/**
 * Longest a drag can stay tracked. A drag that never reports its end (its window hung, or the end
 * request was lost) would otherwise keep the pointer poll and the floating label running for good.
 * No real drag holds the mouse button for two minutes.
 */
export const TAB_DRAG_MAX_DURATION_MS = 2 * 60 * 1000;

/** Why a tracked drag ended without a drop */
export type TabDragCancelReason =
  | 'escape'
  | 'source-window-blurred'
  | 'source-window-closed'
  | 'source-window-reloaded'
  | 'source-window-crashed'
  | 'target-window-closed'
  | 'timed-out'
  | 'superseded'
  /** Reading the pointer, or following it, threw: the drag ends rather than retry every poll */
  | 'tracking-failed';

/** What a drag's release did, for the log and for tests */
export type TabDragResult =
  | { kind: 'released-in-source' }
  | { kind: 'dropped-in-window'; windowId: string }
  | { kind: 'torn-off'; placement: NewWindowPlacement }
  | { kind: 'tear-off-refused-window-would-close' }
  | { kind: 'cancelled'; reason: TabDragCancelReason }
  | { kind: 'failed'; error: string };

/** What a tracked drag starts from, already checked and converted to DIP by the caller */
export type TabDragStart = {
  sourceWindowId: string;
  webViewId: WebViewId;
  /**
   * Whether moving the tab out of its window would close that window: it is the window's only tab,
   * and the window is not the primary one, which shows Home when emptied instead of closing. Such a
   * tab is not torn off, as the tab menu does not offer "Move tab to new window" for it: the new
   * window would only replace the one that closes.
   */
  wouldCloseSourceWindow: boolean;
  /** Size of the dragged tab's tab group, in DIP */
  tabGroupSize: Size;
  /** Where the pointer held the tab, relative to its tab group's top-left corner, in DIP */
  grabOffset: ClientPoint;
  /** Where the dock area starts in the source window's content, in DIP */
  dockOffset: ClientPoint;
  /** How much larger the source window's content is than its dock area, in DIP */
  dockChrome: Size;
};

/**
 * The floating label that follows the pointer once it is outside the source window: over another
 * window of the app, and over no window unless the tab cannot be torn off
 * ({@link TabDragStart.wouldCloseSourceWindow})
 */
export type TabDragGhost = {
  show(point: ScreenPoint): void;
  move(point: ScreenPoint): void;
  /**
   * Hide the label while the drag goes on, for when the pointer returns to the source window or,
   * for a tab that cannot be torn off, leaves every window of the app
   */
  hide(): void;
  /**
   * Remove the label at the end of a drag. Its window must not outlive the drag: a hidden window
   * still counts as open, so Electron would never emit `window-all-closed` and the app would keep
   * running after the user closed every window
   */
  dispose(): void;
};

/** The target-window half of the contract, addressed by window id */
export type TabDragTargets = {
  dragOver(windowId: string, sessionId: string, point: ClientPoint): Promise<void>;
  dragLeave(windowId: string, sessionId: string): Promise<void>;
  resolveDrop(
    windowId: string,
    sessionId: string,
    point: ClientPoint,
    pointerEventsSince: number,
    waitForPointerMs: number,
  ): Promise<TabDropResolution>;
};

export type TabDragSessionDeps = {
  /** The pointer, in screen coordinates (DIP) */
  getPointer: () => ScreenPoint;
  /**
   * The window of this app under `point`, or `undefined` over none. Where several are, the most
   * recently focused one.
   */
  findWindowAt: (point: ScreenPoint) => string | undefined;
  /** `point` in the given window's document coordinates, or `undefined` if the window is gone */
  toClientPoint: (windowId: string, point: ScreenPoint) => ClientPoint | undefined;
  targets: TabDragTargets;
  /** Move the web view into an existing window (the same move the tab menu makes) */
  moveToWindow: (webViewId: WebViewId, windowId: string) => Promise<unknown>;
  /** Move the web view into a new window placed at the drop */
  moveToNewWindow: (webViewId: WebViewId, placement: NewWindowPlacement) => Promise<unknown>;
  ghost: TabDragGhost;
  /** Epoch ms, the clock the target windows stamp pointer events with */
  now: () => number;
  newSessionId: () => string;
  log: {
    debug: (message: string) => void;
    info: (message: string) => void;
    warn: (message: string) => void;
  };
};

type Where = { kind: 'source' } | { kind: 'target'; windowId: string } | { kind: 'outside' };

type ActiveSession = {
  id: string;
  start: TabDragStart;
  startedAt: number;
  where: Where;
  /** Whether the floating label is on screen for this drag */
  isLabelShown: boolean;
  poll: ReturnType<typeof setInterval>;
  watchdog: ReturnType<typeof setTimeout>;
  /** A `dragOver` call is on its way to this window; newer points wait in `pendingOver` */
  overInFlight?: string;
  pendingOver?: { windowId: string; point: ClientPoint };
  /** Set once the release is being handled, so a second end or a cancel cannot race it */
  isReleasing: boolean;
};

/**
 * The one tracked drag of this app, and what to do as its pointer moves and when it ends.
 *
 * One drag at a time, since the pointer can only be doing one thing: a begin while a drag is
 * tracked replaces it (see {@link TabDragSessionController.begin}), except while that drag's release
 * is being handled, when the new one is not tracked.
 */
export class TabDragSessionController {
  private active: ActiveSession | undefined;

  constructor(private readonly deps: TabDragSessionDeps) {}

  /** The tracked drag's id and source window, if any */
  get current(): { sessionId: string; sourceWindowId: string } | undefined {
    return this.active
      ? { sessionId: this.active.id, sourceWindowId: this.active.start.sourceWindowId }
      : undefined;
  }

  /**
   * Start tracking a drag.
   *
   * A drag still tracked when a new one begins has lost its end (its window cannot hold two drags
   * at once, and only the focused window can begin one), so it is cancelled and replaced rather
   * than left to block every drag until it times out. A drag whose release is being handled is the
   * exception: that one finishes, and the new drag is not tracked.
   *
   * @returns The session id, or `undefined` while another drag's release is being handled
   */
  begin(start: TabDragStart): string | undefined {
    if (this.active?.isReleasing) {
      this.deps.log.warn(
        `Not tracking the drag of ${start.webViewId}: drag ${this.active.id} is still being released`,
      );
      return undefined;
    }
    if (this.active) this.cancel('superseded');
    const id = this.deps.newSessionId();
    this.active = {
      id,
      start,
      startedAt: this.deps.now(),
      where: { kind: 'source' },
      isLabelShown: false,
      poll: setInterval(() => this.track(), TAB_DRAG_POINTER_POLL_MS),
      watchdog: setTimeout(() => {
        this.cancel('timed-out');
      }, TAB_DRAG_MAX_DURATION_MS),
      isReleasing: false,
    };
    this.deps.log.debug(`Tracking drag ${id} of ${start.webViewId} from ${start.sourceWindowId}`);
    return id;
  }

  /**
   * The source window says the drag ended.
   *
   * @param releasedInSourceWindow Whether the release was inside the source window's page viewport,
   *   as that window saw it; `undefined` for a cancelled drag and for a release it did not see.
   *   Decides a release inside it without reading the pointer, which can have crossed the window's
   *   edge since
   * @returns What the release did, or `undefined` when `sessionId` is not the tracked drag
   */
  async end(
    sessionId: string,
    outcome: TabDragOutcome,
    releasedInSourceWindow?: boolean,
  ): Promise<TabDragResult | undefined> {
    const session = this.active;
    if (!session || session.id !== sessionId || session.isReleasing) return undefined;
    if (outcome === 'cancelled') return this.cancel('escape');
    return this.release(session, releasedInSourceWindow);
  }

  /**
   * End the tracked drag without a drop: nothing moves, and any window showing where the tab would
   * land stops showing it. Safe to call with no drag tracked, and during a release (which then
   * finishes as it was going to).
   */
  cancel(reason: TabDragCancelReason): TabDragResult | undefined {
    const session = this.active;
    if (!session || session.isReleasing) return undefined;
    this.deps.log.info(`Drag ${session.id} of ${session.start.webViewId} cancelled: ${reason}`);
    const { where } = session;
    this.stop(session);
    if (where.kind === 'target') this.leave(where.windowId, session.id);
    return { kind: 'cancelled', reason };
  }

  /** A window closed: a drag from it, or over it, is over */
  handleWindowClosed(windowId: string): void {
    const session = this.active;
    if (!session) return;
    if (session.start.sourceWindowId === windowId) this.cancel('source-window-closed');
    else if (session.where.kind === 'target' && session.where.windowId === windowId)
      this.cancel('target-window-closed');
  }

  /**
   * Read the pointer and follow it: called by the poll. A failure ends the drag, as the poll would
   * otherwise hit it again every few milliseconds, uncaught
   */
  private track(): void {
    const session = this.active;
    if (!session || session.isReleasing) return;
    try {
      this.followPointer(session);
    } catch (e) {
      this.deps.log.warn(
        `Drag ${session.id} of ${session.start.webViewId} could not follow the pointer: ${getErrorMessage(e)}`,
      );
      this.cancel('tracking-failed');
    }
  }

  /** Move the label to the pointer, and tell the windows it enters and leaves */
  private followPointer(session: ActiveSession): void {
    const point = this.deps.getPointer();
    const windowId = this.deps.findWindowAt(point);
    const previous = session.where;

    // rc-dock's own drag image takes over inside the source window. Over no window, a tab that
    // cannot be torn off gets no label: it would promise a tear-off the release does not make
    const wantsLabel =
      windowId !== session.start.sourceWindowId &&
      (windowId !== undefined || !session.start.wouldCloseSourceWindow);
    this.placeLabel(session, wantsLabel ? point : undefined);

    if (windowId === session.start.sourceWindowId) {
      if (previous.kind === 'target') this.leave(previous.windowId, session.id);
      session.where = { kind: 'source' };
      return;
    }

    if (windowId === undefined) {
      if (previous.kind === 'target') this.leave(previous.windowId, session.id);
      session.where = { kind: 'outside' };
      return;
    }

    if (previous.kind === 'target' && previous.windowId !== windowId)
      this.leave(previous.windowId, session.id);
    session.where = { kind: 'target', windowId };
    const clientPoint = this.deps.toClientPoint(windowId, point);
    if (clientPoint) this.over(session, windowId, clientPoint);
  }

  /** Show the floating label at `point` and keep it there, or hide it for `undefined` */
  private placeLabel(session: ActiveSession, point: ScreenPoint | undefined): void {
    if (point && session.isLabelShown) this.deps.ghost.move(point);
    else if (point) this.deps.ghost.show(point);
    else if (session.isLabelShown) this.deps.ghost.hide();
    session.isLabelShown = point !== undefined;
  }

  /**
   * Tell a target window where the pointer is, keeping at most one call in flight per drag: a
   * window that answers slowly gets the newest point next, never a backlog of stale ones.
   */
  private over(session: ActiveSession, windowId: string, point: ClientPoint): void {
    if (session.overInFlight !== undefined) {
      session.pendingOver = { windowId, point };
      return;
    }
    session.overInFlight = windowId;
    const send = async () => {
      try {
        await this.deps.targets.dragOver(windowId, session.id, point);
      } catch (e) {
        this.deps.log.debug(
          `Window ${windowId} did not take drag ${session.id}'s position: ${getErrorMessage(e)}`,
        );
      }
      session.overInFlight = undefined;
      this.sendPendingOver(session);
    };
    // Never rejects: `dragOver`'s failure is caught above, and `sendPendingOver` only starts another
    // such call
    send();
  }

  /** Send the newest point queued while a `dragOver` was in flight, if it still applies */
  private sendPendingOver(session: ActiveSession): void {
    const next = session.pendingOver;
    session.pendingOver = undefined;
    // Only while the pointer is still over that window: a point queued before it left must not
    // draw an indicator again after its `dragLeave`
    if (
      next &&
      this.active === session &&
      !session.isReleasing &&
      session.where.kind === 'target' &&
      session.where.windowId === next.windowId
    )
      this.over(session, next.windowId, next.point);
  }

  private leave(windowId: string, sessionId: string): void {
    if (this.active?.pendingOver?.windowId === windowId) this.active.pendingOver = undefined;
    this.deps.targets.dragLeave(windowId, sessionId).catch((e) => {
      this.deps.log.debug(
        `Window ${windowId} did not take the end of drag ${sessionId}: ${getErrorMessage(e)}`,
      );
    });
  }

  private stop(session: ActiveSession): void {
    clearInterval(session.poll);
    clearTimeout(session.watchdog);
    // The drag is over even if its label cannot be removed: a drag left tracked would refuse the next
    if (this.active === session) this.active = undefined;
    this.disposeLabel(session);
  }

  /** Remove the floating label. A label that cannot be removed is logged; it never decides a drag */
  private disposeLabel(session: ActiveSession): void {
    try {
      this.deps.ghost.dispose();
    } catch (e) {
      this.deps.log.warn(`Could not remove the label of drag ${session.id}: ${getErrorMessage(e)}`);
    }
  }

  /**
   * Where a released drag was released: the pointer and the window of this app under it, or
   * `undefined` for a release inside the source window, which rc-dock has already handled
   */
  private locateRelease(
    session: ActiveSession,
    releasedInSourceWindow: boolean | undefined,
  ): { point: ScreenPoint; windowId: string | undefined } | undefined {
    const { sourceWindowId } = session.start;
    // The source window saw the release itself; the pointer read now cannot know better
    if (releasedInSourceWindow === true) return undefined;
    const point = this.deps.getPointer();
    const windowId = this.deps.findWindowAt(point);
    if (windowId !== sourceWindowId) return { point, windowId };
    // Without word from the source window, the pointer is all there is to go by
    if (releasedInSourceWindow === undefined) return undefined;
    // Released outside the source window, so rc-dock did not take the tab, but the pointer has come
    // back over it since. It has usually moved only a little, so the tab tears off at the pointer:
    // close to where it was released, and the only place this side knows for sure
    this.deps.log.debug(
      `Drag ${session.id} was released outside its window, but the pointer is back over it; tearing off at the pointer`,
    );
    return { point, windowId: undefined };
  }

  private async release(
    session: ActiveSession,
    releasedInSourceWindow: boolean | undefined,
  ): Promise<TabDragResult> {
    session.isReleasing = true;
    clearInterval(session.poll);
    clearTimeout(session.watchdog);
    const { start } = session;
    const lastTarget = session.where.kind === 'target' ? session.where.windowId : undefined;
    // The window under the release, or the source window for a release inside it. Until the
    // release is located, the window the pointer was last seen over, so a release that fails
    // before then still clears what that window showed
    let windowId = lastTarget;

    // Everything that can throw stays inside the `try`: the drag must stop being tracked however
    // its release ends, or every later drag is refused as "still being released"
    this.disposeLabel(session);
    let result: TabDragResult;
    try {
      const released = this.locateRelease(session, releasedInSourceWindow);
      windowId = released ? released.windowId : start.sourceWindowId;
      if (lastTarget !== undefined && lastTarget !== windowId) this.leave(lastTarget, session.id);

      // rc-dock has already handled a release inside the window the drag started in
      result = released
        ? await this.decideRelease(session, released.point, released.windowId)
        : { kind: 'released-in-source' };
      this.deps.log.info(`Drag ${session.id} of ${start.webViewId} ended: ${result.kind}`);
    } catch (e) {
      this.deps.log.warn(
        `Drag ${session.id} of ${start.webViewId} could not finish: ${getErrorMessage(e)}`,
      );
      result = { kind: 'failed', error: getErrorMessage(e) };
    }
    // Whatever the window under the release showed for this drag goes, unless the tab landed there
    // (the window that adopts it clears it itself): a covered window the tab tore off from, a window
    // that could not place the point, or a drop that failed
    if (this.active === session) this.active = undefined;
    if (
      windowId !== undefined &&
      windowId !== start.sourceWindowId &&
      result.kind !== 'dropped-in-window'
    )
      this.leave(windowId, session.id);
    return result;
  }

  /** What a release outside the source window does, at `point` over `windowId` (or over none) */
  private async decideRelease(
    session: ActiveSession,
    point: ScreenPoint,
    windowId: string | undefined,
  ): Promise<TabDragResult> {
    const { start } = session;

    if (windowId !== undefined) {
      const clientPoint = this.deps.toClientPoint(windowId, point);
      if (!clientPoint)
        this.deps.log.debug(
          `Drag ${session.id} released over window ${windowId}, which can no longer place the point; tearing off instead`,
        );
      else {
        const resolution = await this.deps.targets.resolveDrop(
          windowId,
          session.id,
          clientPoint,
          session.startedAt,
          TAB_DROP_POINTER_WAIT_MS,
        );
        if (resolution.pointerArrived) {
          // TODO(PT-5132): dock the tab at `resolution.placement`, where the target window said it
          // lands. Until then a placement it returns is not acted on, and the tab lands where "Move
          // tab to window" puts it
          await this.deps.moveToWindow(start.webViewId, windowId);
          return { kind: 'dropped-in-window', windowId };
        }
        // Another application's window covers this one at the release point
        this.deps.log.debug(
          `Drag ${session.id} released over window ${windowId}, but another application covers it there; tearing off instead`,
        );
      }
    }

    if (start.wouldCloseSourceWindow) return { kind: 'tear-off-refused-window-would-close' };
    const placement: NewWindowPlacement = {
      dropPoint: point,
      tabGroupSize: start.tabGroupSize,
      grabOffset: start.grabOffset,
      dockOffset: start.dockOffset,
      dockChrome: start.dockChrome,
    };
    await this.deps.moveToNewWindow(start.webViewId, placement);
    return { kind: 'torn-off', placement };
  }
}
