/**
 * This window as the target of a tab drag that started in another window: what the main process's
 * drag session asks of it through the `WebViewServiceShard`'s `tabDragOver`, `tabDragLeave` and
 * `resolveTabDrop`.
 *
 * See `adr-cross-window-tab-drag-coordinated-by-main` in `Architecture-Decisions.md`.
 */

import { getErrorMessage } from 'platform-bible-utils';
import { ClientPoint, TabDropPlacement, TabDropResolution } from '@shared/models/tab-drag.model';
import { logger } from '@shared/services/logger.service';
import { getCrossWindowDock } from '@renderer/components/docking/cross-window-dock.util';
import { resolveCrossWindowDrop } from '@renderer/components/docking/cross-window-drop-target.util';

/**
 * OS pointer events that show the pointer is over this window. Any of them counts: which one the OS
 * sends first when the source window lets go of the pointer differs between platforms (Windows and
 * X11 both send `pointerover` first, a few ms after the release).
 */
const POINTER_ARRIVAL_EVENTS = ['pointerover', 'pointermove', 'mouseover', 'mousemove'] as const;

/** When this window last received one of {@link POINTER_ARRIVAL_EVENTS}, in epoch ms */
let lastPointerEventAt = Number.NEGATIVE_INFINITY;

/** Waiters for the next pointer event, from {@link waitForPointerSince} */
const pointerArrivalWaiters = new Set<() => void>();

function recordPointerEvent(): void {
  lastPointerEventAt = Date.now();
  const waiters = [...pointerArrivalWaiters];
  pointerArrivalWaiters.clear();
  waiters.forEach((wake) => wake());
}

/**
 * Start recording when the pointer last reached this window. Always on, rather than switched on
 * when a drag reaches this window: the OS can deliver the event that proves the pointer arrived
 * before the main process's request for it does, and a listener added on that request would miss
 * it. The cost is one clock read per pointer event.
 *
 * @returns Stops recording
 */
export function startRecordingPointerArrival(
  target: Pick<Document, 'addEventListener' | 'removeEventListener'> = document,
): () => void {
  POINTER_ARRIVAL_EVENTS.forEach((type) =>
    target.addEventListener(type, recordPointerEvent, { capture: true, passive: true }),
  );
  return () =>
    POINTER_ARRIVAL_EVENTS.forEach((type) =>
      target.removeEventListener(type, recordPointerEvent, { capture: true }),
    );
}

/**
 * Whether a pointer event reached this window at or after `since`, waiting up to `waitMs` for one
 * that has not come yet.
 *
 * @param since Epoch ms
 * @param waitMs How long to wait for an event that has not arrived yet
 */
export async function waitForPointerSince(since: number, waitMs: number): Promise<boolean> {
  if (lastPointerEventAt >= since) return true;
  if (waitMs <= 0) return false;
  return new Promise<boolean>((resolve) => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const wake = () => {
      clearTimeout(timeout);
      resolve(lastPointerEventAt >= since);
    };
    timeout = setTimeout(() => {
      pointerArrivalWaiters.delete(wake);
      resolve(lastPointerEventAt >= since);
    }, waitMs);
    pointerArrivalWaiters.add(wake);
  });
}

/**
 * Identity this module claims rc-dock's drop indicator under (`setDropRect`'s `source`): clearing
 * it never removes an indicator a drag inside this window drew, and that drag's clearing never
 * removes this one
 */
const dropIndicatorSource = {};

/**
 * The session whose indicator this window has drawn, if any. Tracked so that a pointer moving over
 * a spot that accepts no tab does not ask rc-dock to clear nothing on every move (rc-dock
 * re-renders the whole dock on each `setDropRect` call that is not a repeat of the last), and so
 * that a leave for another session never removes this one's indicator.
 */
let shownSessionId: string | undefined;

/**
 * The last session dropped on this window. A `tabDragOver` for it that arrives late is ignored, so
 * it cannot draw an indicator nothing would remove. Leaving does not end a session here: the
 * pointer can come back into this window during the same drag, and then the indicator shows again.
 */
let droppedSessionId: string | undefined;

/**
 * Remove the indicator this module drew. Never throws: the indicator is only an overlay, and a
 * failure to remove it must not fail the drop or the leave that asked for it.
 */
function clearDropIndicator(): void {
  if (shownSessionId === undefined) return;
  try {
    // rc-dock types `element` as non-nullable, but its own drop targets pass `null` with `'remove'`
    // (`DockDropEdge`, `TabCache`), and `'remove'` never reads it
    // @ts-expect-error ts(2345) - see the comment above
    // eslint-disable-next-line no-null/no-null -- required by rc-dock's own `setDropRect` contract
    getCrossWindowDock()?.setDropRect(null, 'remove', dropIndicatorSource);
    // Only once removed: a removal that failed is tried again by the next clear
    shownSessionId = undefined;
  } catch (e) {
    logger.warn(`Could not remove the drop indicator for a tab dragged in: ${getErrorMessage(e)}`);
  }
}

/**
 * A dragged tab from another window is over this one: show where it would land, with the drop
 * indicator a drag inside this window shows for that spot, drawn by this window's own dock. Changes
 * only what rc-dock renders; it never takes focus or raises the window
 * (`adr-focus-in-a-background-window-is-latent`).
 */
export async function tabDragOver(sessionId: string, point: ClientPoint): Promise<void> {
  if (sessionId === droppedSessionId) return;
  const dock = getCrossWindowDock();
  if (!dock) return;
  try {
    const drop = resolveCrossWindowDrop(dock, point);
    if (!drop) {
      clearDropIndicator();
      return;
    }
    dock.setDropRect(drop.indicatorElement, drop.indicatorDirection, dropIndicatorSource);
    shownSessionId = sessionId;
  } catch (e) {
    // An indicator for a spot the pointer has left is worse than none. Logged at debug: hovers
    // arrive at the main process's pointer-poll rate, so a lasting fault would flood a warning log.
    logger.debug(`Could not show where tab drag ${sessionId} would land: ${getErrorMessage(e)}`);
    // The failure may have come part-way through drawing, so remove whatever is there
    shownSessionId ??= sessionId;
    clearDropIndicator();
  }
}

/**
 * The dragged tab left this window, or the drag ended elsewhere: remove the drop indicator this
 * session drew. The session may still come back here (see {@link tabDragOver})
 */
export async function tabDragLeave(sessionId: string): Promise<void> {
  if (sessionId === shownSessionId) clearDropIndicator();
}

/**
 * The dragged tab was released over this window: whether the pointer reached this window, and where
 * the tab lands. The placement is read from the dock as it is at the release, before waiting for
 * the pointer, never taken from the last `tabDragOver`.
 */
export async function resolveTabDrop(
  sessionId: string,
  point: ClientPoint,
  pointerEventsSince: number,
  waitForPointerMs: number,
): Promise<TabDropResolution> {
  const dock = getCrossWindowDock();
  let placement: TabDropPlacement | undefined;
  try {
    placement = dock ? resolveCrossWindowDrop(dock, point)?.placement : undefined;
  } catch (e) {
    // A placement is never worth failing the drop: without one, the tab still lands in this window
    logger.warn(`Could not read where tab drag ${sessionId} lands: ${getErrorMessage(e)}`);
  }
  droppedSessionId = sessionId;
  clearDropIndicator();
  logger.debug(
    `Tab drag ${sessionId} released over this window at ${point.x},${point.y}: ${
      placement ? JSON.stringify(placement) : 'no placement'
    }`,
  );
  const pointerArrived = await waitForPointerSince(pointerEventsSince, waitForPointerMs);
  // Without a placement (a point over no tab group: title bar, toolbar) the tab lands where a move
  // from the tab menu puts it
  return placement ? { pointerArrived, placement } : { pointerArrived };
}

/** For tests: forget the last recorded pointer event and any waiters */
export function resetPointerArrivalForTesting(): void {
  lastPointerEventAt = Number.NEGATIVE_INFINITY;
  pointerArrivalWaiters.clear();
}

/** For tests: forget which drag sessions this window has seen */
export function resetDropIndicatorForTesting(): void {
  shownSessionId = undefined;
  droppedSessionId = undefined;
}
