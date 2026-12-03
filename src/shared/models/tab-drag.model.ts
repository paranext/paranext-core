/**
 * A tab drag whose pointer leaves its window: the shapes the source window, the main process and a
 * target window exchange while one is in progress.
 *
 * Internal plumbing between the platform's own processes. Nothing here is re-exported into
 * `papi.d.ts`; the request types are wire-visible and carry `'x-experimental': true` where they are
 * registered (`tab-drag-session.service.ts`), and the target-window half lives on the internal
 * `WebViewServiceShard` type (`web-view.service-shard.model.ts`).
 *
 * See `adr-cross-window-tab-drag-coordinated-by-main` in `Architecture-Decisions.md`.
 */

import { serializeRequestType } from '@shared/utils/util';
import { WebViewId } from '@shared/models/web-view.model';

/**
 * A point in screen coordinates, in device-independent pixels (DIP), as Electron's
 * `screen.getCursorScreenPoint` returns it
 */
export type ScreenPoint = { x: number; y: number };

/** A point in a window's document, in CSS px relative to its viewport's top-left corner */
export type ClientPoint = { x: number; y: number };

/** A width and height, in the units the field that carries it names */
export type Size = { width: number; height: number };

/**
 * A side of a tab group a drop can split toward. Physical sides, as rc-dock's own edge drop uses
 * them — not reading order: `left` is the left whatever the interface direction.
 */
export type TabGroupSplitSide = 'left' | 'right' | 'top' | 'bottom';

/**
 * Where a tab dropped into a window lands, docked with rc-dock's `dockMove` exactly as a drop
 * inside that window would be.
 *
 * - `join` adds the tab to `tabGroupId`. With `nextTo`, it goes just before or after that tab (a drop
 *   on a tab header); without, it is appended as the last tab and activated (a drop on the center
 *   of the tab group's content, or on the empty remainder of its tab bar).
 * - `split` opens the tab in a new tab group on `side` of `tabGroupId` — or, with `depth`, on that
 *   side of the box `depth` levels above it, as rc-dock's own edge drop does for a drop very close
 *   to an edge (a full-width row along the bottom of the window, for example).
 *
 * Its own type rather than the public `PanelLayout`, whose sides follow reading order and which
 * lands a tab elsewhere than the same drop inside the window would: see
 * `adr-cross-window-tab-drag-coordinated-by-main` in `Architecture-Decisions.md`.
 */
export type TabDropPlacement =
  | {
      kind: 'join';
      tabGroupId: string;
      nextTo?: { tabId: string; position: 'before-tab' | 'after-tab' };
    }
  | {
      kind: 'split';
      tabGroupId: string;
      side: TabGroupSplitSide;
      /**
       * How many boxes above `tabGroupId` the split is made: absent or 0 splits beside the tab
       * group, 1 splits the box that holds it, and so on. A depth past the outermost box splits the
       * outermost box.
       */
      depth?: number;
    };

const TAB_GROUP_SPLIT_SIDES: readonly string[] = ['left', 'right', 'top', 'bottom'];

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

/**
 * Whether a value that arrived over the wire is a well-formed {@link TabDropPlacement}. The methods
 * that take one are reachable from any process, and rc-dock does not reject a malformed placement:
 * it misplaces the tab instead.
 */
export function isTabDropPlacement(value: unknown): value is TabDropPlacement {
  if (typeof value !== 'object' || !value || !('kind' in value) || !('tabGroupId' in value))
    return false;
  if (!isNonEmptyString(value.tabGroupId)) return false;
  if (value.kind === 'split')
    return (
      'side' in value &&
      typeof value.side === 'string' &&
      TAB_GROUP_SPLIT_SIDES.includes(value.side) &&
      (!('depth' in value) ||
        value.depth === undefined ||
        (Number.isInteger(value.depth) && typeof value.depth === 'number' && value.depth >= 0))
    );
  if (value.kind !== 'join') return false;
  if (!('nextTo' in value) || value.nextTo === undefined) return true;
  const { nextTo } = value;
  return (
    typeof nextTo === 'object' &&
    !!nextTo &&
    'tabId' in nextTo &&
    isNonEmptyString(nextTo.tabId) &&
    'position' in nextTo &&
    (nextTo.position === 'before-tab' || nextTo.position === 'after-tab')
  );
}

/**
 * Where a new window opened by a tear-off goes. The main process turns this into window bounds: the
 * new window's tab area under `dropPoint`, offset by where the pointer held the tab, sized like the
 * tab group the tab came from, kept on the display the drop landed on.
 */
export type NewWindowPlacement = {
  /** Where the tab was released */
  dropPoint: ScreenPoint;
  /** Size of the tab group the tab was dragged out of, in DIP */
  tabGroupSize: Size;
  /** Where the pointer held the tab, relative to its tab group's top-left corner, in DIP */
  grabOffset: ClientPoint;
  /**
   * Where the dock area starts in a window, relative to the window's content, in DIP. A new
   * window's only tab group fills its dock area, so this is where that tab group will be.
   */
  dockOffset: ClientPoint;
  /** How much larger a window's content is than its dock area, in DIP (toolbar, margins) */
  dockChrome: Size;
};

/** What the source window tells the main process when one of its tabs starts being dragged */
export type TabDragBeginInfo = {
  /** The window the drag started in. Checked by the main process against the focused window */
  sourceWindowId: string;
  /** The web view the dragged tab shows */
  webViewId: WebViewId;
  /** The dragged tab's title as its tab header shows it, for the label that follows the pointer */
  tabTitle: string;
  /**
   * Whether the dragged tab is the only tab in its window, floating tabs included. The main process
   * does not tear off such a tab unless the window is the primary one: any other window closes once
   * emptied, and the new window would only replace it.
   */
  isOnlyTabInWindow: boolean;
  /** Size of the dragged tab's tab group, in CSS px of the source window */
  tabGroupSize: Size;
  /** Where the pointer held the tab, relative to its tab group's top-left corner, in CSS px */
  grabOffset: ClientPoint;
  /** Where the dock area starts in the source window, relative to its viewport, in CSS px */
  dockOffset: ClientPoint;
  /** How much larger the source window's viewport is than its dock area, in CSS px */
  dockChrome: Size;
};

/** How a drag ended, as the source window saw it */
export type TabDragOutcome = 'released' | 'cancelled';

/** What a target window answers when the main process asks where a released tab lands */
export type TabDropResolution = {
  /**
   * Whether an OS pointer event reached this window after the release (within the wait the main
   * process asked for). The main process holds a drop to this window only when it did: no event
   * means another application's window covers the release point, and the tab tears off instead.
   */
  pointerArrived: boolean;
  /**
   * Where the tab lands, or `undefined` for a point over no tab group (title bar, toolbar), which
   * gets the same placement as a move from the tab menu
   */
  placement?: TabDropPlacement;
};

const CATEGORY_TAB_DRAG = 'tabDrag';

/**
 * Sent by a window's renderer when one of its tabs starts being dragged. Takes a
 * {@link TabDragBeginInfo}; returns `{ sessionId }`, or `undefined` when the main process does not
 * track this drag (Simple mode, a source window that is not the focused one, or another drag's
 * release still being handled). A drag still tracked when a new one begins has lost its end, so it
 * is cancelled and the new one tracked in its place.
 */
export const TAB_DRAG_BEGIN_REQUEST_TYPE = serializeRequestType(CATEGORY_TAB_DRAG, 'begin');

/**
 * Sent by the source window's renderer when the drag ends. Takes the session id, a
 * {@link TabDragOutcome}, and, for a release the source window saw, whether it was inside that
 * window's page viewport (`releasedInSourceWindow`, optional boolean, left out for a cancelled
 * drag). DevTools docked in the window are outside that viewport. That flag alone decides a release
 * inside the source window: the pointer can have crossed the window's edge before this request
 * arrives. The release point itself is not sent: for a release outside the source window the main
 * process reads the pointer, in screen coordinates no renderer has to convert.
 */
export const TAB_DRAG_END_REQUEST_TYPE = serializeRequestType(CATEGORY_TAB_DRAG, 'end');
