/**
 * Keeps restored window bounds on a display that still exists. Pure — the caller passes the current
 * display list in — so monitor-gone recovery is unit-testable without Electron.
 */

import type {
  WindowBoundsState,
  WindowRectangle,
} from '@shared/data/window-layout-persistence.model';
import type { NewWindowPlacement } from '@shared/models/tab-drag.model';

/** Width a window falls back to when its saved placement is unusable */
export const DEFAULT_WINDOW_WIDTH = 1024;
/** Height a window falls back to when its saved placement is unusable */
export const DEFAULT_WINDOW_HEIGHT = 728;

/** The one property of an Electron `Display` this module needs, so tests can pass plain objects */
export type DisplayLike = { bounds: WindowRectangle };

/** A display the DPI-unit correction below needs to know the scale factor of */
export type ScaledDisplayLike = DisplayLike & { scaleFactor: number };

/**
 * Corrects a captured rectangle's width/height for the DPI-unit mismatch Electron exhibits on
 * Windows for a window created (or landing) directly on a display whose scale factor differs from
 * the primary display's: `getBounds()` reports the size in the PRIMARY display's units rather than
 * the units of the display the window is actually on, so a window that is truly 1024x728 in its own
 * display's units reads back around 25% larger when that display is scaled 125% against a 100%
 * primary. The persisted state has to be in the containing display's own units — what the window
 * was actually asked for, and what restoring it asks for again next launch — or the misread size
 * becomes next launch's request and compounds by the same ratio every quit/reopen cycle.
 *
 * The correction is the ratio `primaryDisplay.scaleFactor / containingDisplay.scaleFactor`, not
 * simply the containing display's own factor: the reading is expressed in the primary's units
 * whatever those are, so a non-100% primary needs the ratio between the two, not just one side of
 * it. Only width/height are affected — `x`/`y` are returned unchanged — and `bounds` itself is
 * returned unchanged when the two displays share a scale factor.
 *
 * @param bounds Rectangle as `getBounds()` reported it
 * @param containingDisplay Display the window is actually on
 * @param primaryDisplay The primary display, whose units a mismatched reading is expressed in
 * @returns `bounds`, or a copy with width/height corrected to the containing display's own units
 */
export function correctBoundsForDisplayScale(
  bounds: WindowRectangle,
  containingDisplay: ScaledDisplayLike,
  primaryDisplay: ScaledDisplayLike,
): WindowRectangle {
  const ratio = primaryDisplay.scaleFactor / containingDisplay.scaleFactor;
  if (ratio === 1) return bounds;
  return {
    ...bounds,
    width: Math.round(bounds.width * ratio),
    height: Math.round(bounds.height * ratio),
  };
}

/** Whether `bounds` lies fully within `display` — the containment rule for "visible" */
function isContainedIn(bounds: WindowRectangle, display: DisplayLike): boolean {
  return (
    bounds.x >= display.bounds.x &&
    bounds.y >= display.bounds.y &&
    bounds.x + bounds.width <= display.bounds.x + display.bounds.width &&
    bounds.y + bounds.height <= display.bounds.y + display.bounds.height
  );
}

/**
 * Ensure a saved window placement is usable on the displays connected right now.
 *
 * Bounds fully contained in some display are returned unchanged. Anything else — bounds on a
 * display that is gone, bounds partially offscreen or straddling two displays (containment must be
 * within a single display, the same rule the previous window-state keeper used), or a
 * maximized/full-screen state with no normal bounds at all — is re-placed at default size at the
 * primary display's origin. `isMaximized`/`isFullScreen` survive re-placement, so a maximized
 * window whose display departed comes back maximized on the primary display.
 *
 * Never mutates `savedState`.
 *
 * @param savedState Persisted placement to validate
 * @param displays Displays connected right now (`screen.getAllDisplays()`)
 * @param primaryDisplay Display to fall back to (`screen.getPrimaryDisplay()`)
 * @returns A placement guaranteed to be on a connected display
 */
export function ensureBoundsVisibleOnSomeDisplay(
  savedState: WindowBoundsState,
  displays: readonly DisplayLike[],
  primaryDisplay: DisplayLike,
): WindowBoundsState {
  const { bounds } = savedState;
  if (bounds && displays.some((display) => isContainedIn(bounds, display))) return savedState;
  return {
    ...savedState,
    bounds: {
      x: primaryDisplay.bounds.x,
      y: primaryDisplay.bounds.y,
      width: DEFAULT_WINDOW_WIDTH,
      height: DEFAULT_WINDOW_HEIGHT,
    },
  };
}

/**
 * Shortest a window opened by a tear-off may be. A tab group dragged out of a short pane would
 * otherwise open a window too short to show its tab content; the width already has a minimum on
 * every window (`WINDOW_MIN_WIDTH_PX`).
 */
export const TEAR_OFF_MIN_HEIGHT_PX = 400;

/**
 * Bounds for the window a tear-off opens: its tab group lands where the pointer released the tab —
 * the point the pointer held the tab at stays under the pointer — and it is as large as the tab
 * group the tab came from, plus the window's own toolbar and margins. Kept at least `minSize` and
 * moved, then shrunk if it must be, to lie within `workArea`, the work area of the display the drop
 * landed on, so the new window is never partly off screen or under the taskbar.
 *
 * The one exception is a work area narrower than `minSize.width`: there the minimum width wins and
 * the window starts at the work area's left edge, overflowing on the right. Every window has that
 * minimum width (`minWidth`), so Electron would widen a narrower window anyway, and a window placed
 * against the right edge would then be pushed off it. `minSize.height` has no such floor in
 * Electron, so a work area shorter than it wins.
 *
 * All in DIP.
 *
 * @param placement Where and how large, from the drag
 * @param workArea Work area of the display nearest the drop point
 * @param minSize The smallest window allowed
 */
export function getTearOffWindowBounds(
  placement: NewWindowPlacement,
  workArea: WindowRectangle,
  minSize: { width: number; height: number },
): WindowRectangle {
  const width = Math.max(
    Math.min(Math.round(placement.tabGroupSize.width + placement.dockChrome.width), workArea.width),
    minSize.width,
  );
  const height = Math.min(
    Math.max(
      Math.round(placement.tabGroupSize.height + placement.dockChrome.height),
      minSize.height,
    ),
    workArea.height,
  );
  const x = Math.round(placement.dropPoint.x - placement.grabOffset.x - placement.dockOffset.x);
  const y = Math.round(placement.dropPoint.y - placement.grabOffset.y - placement.dockOffset.y);
  return {
    // The left edge wins over the right for a window wider than the work area
    x: Math.max(Math.min(x, workArea.x + workArea.width - width), workArea.x),
    y: Math.min(Math.max(y, workArea.y), workArea.y + workArea.height - height),
    width,
    height,
  };
}

/**
 * How long after a window reaches a different display its placement stays untrusted.
 *
 * Longer than the capture debounce on purpose. The debounce answers "has the user stopped moving
 * the window"; this answers "has the platform finished agreeing with itself about the window's
 * scale", which outlasts the movement. See {@link areCapturedBoundsTrustworthy}.
 */
export const DISPLAY_SETTLE_MS = 500;

/** A display the trustworthiness check can tell apart from its neighbours */
export type IdentifiedDisplayLike = DisplayLike & { id: number };

/**
 * What a window's capture remembers about which display it is on, and since when.
 *
 * Keyed on the display the bounds lie fully WITHIN — the same question
 * {@link areCapturedBoundsTrustworthy} asks — and `undefined` while they lie in none, which is the
 * straddle. Anything looser starts the settle clock while the window is still crossing.
 */
export type DisplaySettleState = {
  /** Display the bounds lie fully within, or `undefined` while they lie in none */
  displayId: number | undefined;
  /** When the window was first seen in that state */
  since: number;
};

/**
 * Advance a window's settle state for the placement just captured.
 *
 * The clock this returns is what {@link areCapturedBoundsTrustworthy} measures against, so the two
 * have to agree about what "a different display" means. They agree by construction here: both ask
 * which display the bounds lie fully WITHIN. Keyed off the nearest display instead — Electron's
 * `getDisplayMatching`, which flips once the window merely overlaps the new display more than the
 * old — the clock would start around the halfway point of a crossing rather than at its end, and a
 * drag the user rests mid-crossing for longer than {@link DISPLAY_SETTLE_MS} would land with the
 * settle period already spent. The capture taken at that moment is exactly the one the guard exists
 * to refuse.
 *
 * A straddle is a state of its own (`displayId` `undefined`), not a continuation of the display
 * being left, so landing is always a change and always restarts the clock.
 *
 * @param bounds Placement captured just now
 * @param displays Displays connected right now
 * @param previous State the last capture returned
 * @param now Time of this capture
 * @returns `previous` unchanged while the window stays where it was, or a state starting the clock
 *   at `now`
 */
export function trackDisplaySettle(
  bounds: WindowRectangle,
  displays: readonly IdentifiedDisplayLike[],
  previous: DisplaySettleState,
  now: number,
): DisplaySettleState {
  const displayId = displays.find((display) => isContainedIn(bounds, display))?.id;
  return displayId === previous.displayId ? previous : { displayId, since: now };
}

/**
 * Whether a window's current placement is safe to persist.
 *
 * Windows and Chromium can briefly disagree about a window's DPI whenever it lands on a display,
 * not only while it spans the boundary crossing onto one: Win32 keeps the scale the window is
 * arriving FROM (the display it was on, or an implicit starting context for a window created
 * straight onto a scaled display) while the window has already resolved onto the display it is
 * landing ON, so the window is physically about 25% larger than the layout it holds. The state is
 * harmless to look at and clears itself, but a placement captured during it and restored later
 * brings the window back at the wrong size — and because nothing corrects it afterward, that wrong
 * size becomes what the NEXT restore starts from, growing again the same way on every cycle.
 *
 * Two moments are refused, and the second is the one that actually corrupts anything:
 *
 * - Bounds lying in no single display: the window is straddling. Restoring these would be refused
 *   anyway by {@link ensureBoundsVisibleOnSomeDisplay}, which requires containment in one display —
 *   so this half only avoids replacing a good placement with one already known to be unusable.
 * - Bounds on a display the window has not been on for at least {@link DISPLAY_SETTLE_MS}. A display
 *   just reached (the geometry has landed while the two DPI answers have not yet met), a display
 *   the window was CREATED on (the settle clock is seeded from the creation bounds, so a freshly
 *   created window earns trust the same way a dragged one does rather than being waved through
 *   because nothing has cleared the wait yet), and a display just LEFT and returned to are all the
 *   same shape from here — {@link trackDisplaySettle} restarts its clock on any change of display,
 *   including a landing back on one the window was on moments ago — so a single elapsed-time check
 *   covers all three.
 *
 * A window moved within a display it has already been on for a while crosses no boundary, so
 * {@link trackDisplaySettle} never restarts its clock for it — the elapsed time checked here only
 * grows the longer the window stays put, and was already past {@link DISPLAY_SETTLE_MS} once that
 * display was first accepted. That, rather than a separate memory of which display was last
 * accepted, is what keeps this from quietly freezing every saved placement once a placement has
 * cleared the wait a single time: remembering "the last accepted display" and trusting a capture on
 * it outright could not tell "never left" from "just came back", and a capture taken the instant a
 * window returns to a display is exactly the kind this guard exists to refuse.
 *
 * @param bounds Placement captured just now
 * @param displays Displays connected right now
 * @param msSinceDisplayChange How long the window has been on the display it is on now
 * @returns Whether the placement can be persisted
 */
export function areCapturedBoundsTrustworthy(
  bounds: WindowRectangle,
  displays: readonly IdentifiedDisplayLike[],
  msSinceDisplayChange: number,
): boolean {
  const containingDisplay = displays.find((display) => isContainedIn(bounds, display));
  if (!containingDisplay) return false;
  return msSinceDisplayChange >= DISPLAY_SETTLE_MS;
}
