/**
 * Where a tab dropped over a tab group's content lands: `'join'` adds it to that tab group; a side
 * splits the tab group, placing the tab in a new tab group on that side.
 */
export type TabGroupDropRegion = 'join' | 'left' | 'right' | 'top' | 'bottom';

/** A rectangle in client coordinates. A `DOMRect` satisfies it. */
export interface TabGroupDropRegionRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A point in the same client coordinates as the rectangle it is tested against. */
export interface TabGroupDropRegionPoint {
  x: number;
  y: number;
}

/**
 * Depth of each split band, as a fraction of the tab group content's width (left and right bands)
 * or height (top and bottom bands). Matches rc-dock's own edge-split rule
 * (`DockDropEdge.getDirection` in `node_modules/rc-dock/src/DockDropEdge.tsx`: a normalized
 * distance under 0.3 splits).
 */
export const SPLIT_BAND_FRACTION = 0.3;

/**
 * Largest depth, in px, of a split band. rc-dock caps the length it normalizes by at 500 px, so on
 * a dimension longer than that the band stays `0.3 × 500` px deep and the center grows instead.
 */
export const SPLIT_BAND_MAX_DEPTH = SPLIT_BAND_FRACTION * 500;

// Its production caller is the cross-window drop target (`cross-window-drop-target.util.ts`);
// in-window drops in a docked tab group apply the same bands through the CSS inset in
// tab-group-join-drop-zone.component.scss. Floating and maximized tab groups have no split bands
// (rc-dock mounts no edge layer there); this function does not know which kind of tab group it is
// measuring, so that caller decides before asking.
/**
 * Decides whether a drop at `point` over a tab group's content joins that tab group or splits it,
 * and toward which side. Pure: depends on geometry only, never on rc-dock's drag state, so it
 * serves a drag that started in another window as well as one rc-dock is running.
 *
 * Each side has a band `min(SPLIT_BAND_FRACTION × length, SPLIT_BAND_MAX_DEPTH)` deep, measured
 * along the width for the left and right bands and along the height for the top and bottom ones. A
 * point in a band splits toward that band's side; where bands overlap (the corners), the side the
 * point is proportionally closest to wins, ties resolving left, right, top, bottom — the same
 * choice rc-dock's `DockDropEdge.getDirection` makes, so a split chosen here matches the one
 * rc-dock draws. Everything else is the center, which joins.
 *
 * @param contentRect The tab group's content area, excluding its tab bar — in the app, the rect of
 *   rc-dock's `.dock-drop-edge` layer, which starts below the tab bar.
 * @param point The pointer, in the same coordinates as `contentRect`.
 * @returns The region, or `undefined` when `point` lies outside `contentRect` (edges included as
 *   inside) or `contentRect` has no area.
 */
export function getTabGroupDropRegion(
  contentRect: TabGroupDropRegionRect,
  point: TabGroupDropRegionPoint,
): TabGroupDropRegion | undefined {
  const width = contentRect.right - contentRect.left;
  const height = contentRect.bottom - contentRect.top;
  if (!(width > 0) || !(height > 0)) return undefined;

  const horizontalBand = Math.min(width * SPLIT_BAND_FRACTION, SPLIT_BAND_MAX_DEPTH);
  const verticalBand = Math.min(height * SPLIT_BAND_FRACTION, SPLIT_BAND_MAX_DEPTH);
  // Distances normalized so that 1 is the band's depth: under 1 means inside that side's band.
  const left = (point.x - contentRect.left) / horizontalBand;
  const right = (contentRect.right - point.x) / horizontalBand;
  const top = (point.y - contentRect.top) / verticalBand;
  const bottom = (contentRect.bottom - point.y) / verticalBand;
  const nearest = Math.min(left, right, top, bottom);

  if (!(nearest >= 0)) return undefined;
  if (nearest >= 1) return 'join';
  if (nearest === left) return 'left';
  if (nearest === right) return 'right';
  if (nearest === top) return 'top';
  return 'bottom';
}
