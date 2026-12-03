/**
 * This window as the target of a tab drag that started in another window: what the main process's
 * drag session asks of it through the `WebViewServiceShard`'s `tabDragOver`, `tabDragLeave` and
 * `resolveTabDrop`.
 *
 * See `adr-cross-window-tab-drag-coordinated-by-main` in `Architecture-Decisions.md`.
 */

import { ClientPoint, TabDropResolution } from '@shared/models/tab-drag.model';
import { logger } from '@shared/services/logger.service';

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
 * A dragged tab from another window is over this one.
 *
 * TODO(PT-5132): show where the tab would land (the drop indicator, drawn through this window's own
 * dock with `setDropRect`).
 */
export async function tabDragOver(): Promise<void> {
  // Nothing is shown until PT-5132 draws the drop indicator
}

/**
 * The dragged tab left this window, or the drag ended elsewhere.
 *
 * TODO(PT-5132): remove the drop indicator `tabDragOver` drew.
 */
export async function tabDragLeave(): Promise<void> {
  // Nothing was shown, so there is nothing to remove until PT-5132 draws the drop indicator
}

/**
 * The dragged tab was released over this window: whether the pointer reached this window, and where
 * the tab lands.
 *
 * TODO(PT-5132): resolve the placement from this window's dock at `point` (tab header, tab bar
 * remainder, tab group center or side), and clear the drop indicator.
 */
export async function resolveTabDrop(
  sessionId: string,
  point: ClientPoint,
  pointerEventsSince: number,
  waitForPointerMs: number,
): Promise<TabDropResolution> {
  logger.debug(`Tab drag ${sessionId} released over this window at ${point.x},${point.y}`);
  const pointerArrived = await waitForPointerSince(pointerEventsSince, waitForPointerMs);
  // No placement yet: the tab lands where a move from the tab menu puts it
  return { pointerArrived };
}

/** For tests: forget the last recorded pointer event and any waiters */
export function resetPointerArrivalForTesting(): void {
  lastPointerEventAt = Number.NEGATIVE_INFINITY;
  pointerArrivalWaiters.clear();
}
