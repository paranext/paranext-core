/**
 * The two requests a window sends the main process about one of its tabs being dragged: that a drag
 * began, and how it ended. `installTabDragTracker` decides when to send them.
 *
 * See `adr-cross-window-tab-drag-coordinated-by-main` in `Architecture-Decisions.md`.
 */

import {
  TAB_DRAG_BEGIN_REQUEST_TYPE,
  TAB_DRAG_END_REQUEST_TYPE,
  TabDragBeginInfo,
  TabDragOutcome,
} from '@shared/models/tab-drag.model';
import { request } from '@shared/services/network.service';

/**
 * Tell the main process a tab in this window started being dragged.
 *
 * @returns The drag's session id, or `undefined` when the main process does not track this drag
 */
export async function sendTabDragBegin(
  info: TabDragBeginInfo,
): Promise<{ sessionId: string } | undefined> {
  return request<[TabDragBeginInfo], { sessionId: string } | undefined>(
    TAB_DRAG_BEGIN_REQUEST_TYPE,
    info,
  );
}

/**
 * Tell the main process how a drag it is tracking ended
 *
 * @param releasedInSourceWindow Whether the release that ended the drag was inside this page's
 *   viewport, if this window saw it. Leave it out for a cancelled drag; it is then not sent at all
 */
export async function sendTabDragEnd(
  sessionId: string,
  outcome: TabDragOutcome,
  releasedInSourceWindow?: boolean,
): Promise<void> {
  if (releasedInSourceWindow === undefined)
    return request<[string, TabDragOutcome], void>(TAB_DRAG_END_REQUEST_TYPE, sessionId, outcome);
  return request<[string, TabDragOutcome, boolean], void>(
    TAB_DRAG_END_REQUEST_TYPE,
    sessionId,
    outcome,
    releasedInSourceWindow,
  );
}
