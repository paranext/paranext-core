import DockLayout, { BoxData, DropDirection, PanelData } from 'rc-dock';
import { ClientPoint, TabDropPlacement, TabGroupSplitSide } from '@shared/models/tab-drag.model';
import { isPanel, isTab } from '@renderer/components/docking/docking-framework-internal.model';
import {
  getTabGroupDropRegion,
  TabGroupDropRegionRect,
} from '@renderer/components/docking/tab-group-drop-region.util';

/**
 * What lies under a point in this window's dock, as far as a tab dropped from another window cares:
 *
 * - `tab` — a tab header of `tabGroupId`. `tabRect` is the tab's hit area (rc-dock's
 *   `.dock-tab-hit-area`), whose midpoint rc-dock's own `TabCache.getDropDirection` uses.
 * - `tabBar` — the rest of that tab group's tab bar: its empty remainder, the "+" button, the
 *   overflow button.
 * - `content` — the tab group's content, below its tab bar. `hasSplitBands` is `false` for a floating
 *   tab group, which rc-dock never splits.
 */
export type CrossWindowDockHit =
  | { kind: 'tab'; tabGroupId: string; tabId: string; tabRect: TabGroupDropRegionRect }
  | { kind: 'tabBar'; tabGroupId: string }
  | {
      kind: 'content';
      tabGroupId: string;
      contentRect: TabGroupDropRegionRect;
      hasSplitBands: boolean;
    };

/** Where a tab dropped at a point lands, and which way rc-dock's indicator is drawn for it */
export type CrossWindowDrop = {
  placement: TabDropPlacement;
  /** The `direction` to pass to rc-dock's `setDropRect` with the hit's indicator element */
  indicatorDirection: DropDirection;
};

/**
 * Decides where a tab dragged in from another window lands at `point`, with the rules a drag inside
 * this window follows, so the two look and behave the same:
 *
 * - On a tab header, before or after that tab, by which half of its hit area the point is in
 *   (rc-dock's `TabCache.getDropDirection`: past the midpoint is `after-tab`).
 * - On the rest of a tab bar, appended as the last tab, as `TabBarDropZone` does.
 * - On a tab group's content, `getTabGroupDropRegion` decides: the center joins (appended last, as
 *   the center join target does) and each edge band splits toward its side. A floating tab group
 *   has no split bands, so its whole content joins.
 *
 * A tab over its own tab group's center offers no drop inside one window. Across windows that case
 * cannot arise — the dragged tab is never in this window's dock — so nothing here tests for it.
 *
 * A split here is beside the tab group under the point. How far out a split very close to an edge
 * reaches (rc-dock's "depth") depends on the layout around the tab group, not on geometry alone, so
 * `resolveCrossWindowDrop` adds it.
 *
 * Pure: geometry only, no DOM and no rc-dock drag state.
 *
 * @returns The drop, or `undefined` when nothing there accepts a tab (no hit, or a point outside
 *   the hit's geometry, which includes geometry with no area)
 */
export function getCrossWindowDrop(
  hit: CrossWindowDockHit | undefined,
  point: ClientPoint,
): CrossWindowDrop | undefined {
  if (!hit) return undefined;
  switch (hit.kind) {
    case 'tab': {
      const { tabRect } = hit;
      if (!(tabRect.right > tabRect.left) || !(tabRect.bottom > tabRect.top)) return undefined;
      const position = point.x > (tabRect.left + tabRect.right) / 2 ? 'after-tab' : 'before-tab';
      return {
        placement: {
          kind: 'join',
          tabGroupId: hit.tabGroupId,
          nextTo: { tabId: hit.tabId, position },
        },
        indicatorDirection: position,
      };
    }
    case 'tabBar':
      return {
        placement: { kind: 'join', tabGroupId: hit.tabGroupId },
        indicatorDirection: 'middle',
      };
    case 'content': {
      const region = getTabGroupDropRegion(hit.contentRect, point);
      if (!region) return undefined;
      if (region === 'join' || !hit.hasSplitBands)
        return {
          placement: { kind: 'join', tabGroupId: hit.tabGroupId },
          indicatorDirection: 'middle',
        };
      return {
        placement: { kind: 'split', tabGroupId: hit.tabGroupId, side: region },
        indicatorDirection: region,
      };
    }
    default:
      return undefined;
  }
}

/** A {@link CrossWindowDockHit} and the element rc-dock's drop indicator is drawn over for it */
export type CrossWindowDockHitWithElement = {
  hit: CrossWindowDockHit;
  /**
   * What a drag inside this window passes to `setDropRect` for the same spot: the tab's hit area,
   * the tab bar's drop zone (the tab bar itself if it has none), or the whole tab group
   */
  indicatorElement: HTMLElement;
  /** The tab group the point is over, as rc-dock's layout data */
  tabGroup: PanelData;
};

/**
 * Finds what lies under `point` in `dockLayout`, reading the live DOM.
 *
 * Uses `elementFromPoint`, as rc-dock's own drag does (`DragManager`'s `_onMove`), so whatever the
 * user sees on top wins: a floating tab group over a docked one, a dialog over the dock (which is
 * not the dock, so no hit). No pointer event and no focus is involved, so it works in a window in
 * the background.
 *
 * No layout means no hit. A hidden document (a minimized window) answers `undefined` outright. A
 * tab pane rc-dock has hidden with `display: none` is never returned by `elementFromPoint`, and a
 * tab group or tab whose box has no area yields a rect `getCrossWindowDrop` refuses. So a point
 * whose geometry cannot be measured resolves to "no placement" — the tab then opens where a move
 * from the tab menu puts it — rather than to a placement computed from zeros.
 *
 * A maximized tab group is no hit either, so it shows no indicator and a release over it gets the
 * default placement: the adopt opens a dropped tab into its tab group by id, which finds docked and
 * floating tab groups only, so the tab would land somewhere other than the indicator showed.
 */
export function hitTestCrossWindowDock(
  dockLayout: DockLayout,
  point: ClientPoint,
  doc: Document = document,
): CrossWindowDockHitWithElement | undefined {
  if (doc.visibilityState === 'hidden') return undefined;
  const root = dockLayout.getRootElement();
  if (!root) return undefined;
  const element = doc.elementFromPoint(point.x, point.y);
  if (!element || !root.contains(element)) return undefined;

  const panelElement = element.closest<HTMLElement>('.dock-panel[data-dockid]');
  if (!panelElement || !root.contains(panelElement)) return undefined;
  if (panelElement.closest('.dock-mbox')) return undefined;
  const tabGroupId = panelElement.getAttribute('data-dockid') ?? '';
  const panelData = dockLayout.find(tabGroupId);
  if (!isPanel(panelData)) return undefined;
  // A group that takes no dock drops in this window (Simple mode's) takes none from another either
  if (panelData.group && dockLayout.getGroup(panelData.group)?.disableDock) return undefined;

  const barElement = element.closest<HTMLElement>('.dock-bar');
  if (barElement && panelElement.contains(barElement)) {
    const tabElement = element.closest<HTMLElement>('.dock-tab');
    const tabList = tabElement?.closest('.dock-nav-list');
    if (tabElement && tabList && barElement.contains(tabList)) {
      // rc-tabs renders a tab group's tabs in `.dock-nav-list` in the order of `PanelData.tabs`
      const index = Array.from(tabList.querySelectorAll('.dock-tab')).indexOf(tabElement);
      const tab = panelData.tabs[index];
      if (!isTab(tab) || !tab.id) return undefined;
      const hitArea = tabElement.querySelector<HTMLElement>('.dock-tab-hit-area') ?? tabElement;
      return {
        hit: { kind: 'tab', tabGroupId, tabId: tab.id, tabRect: hitArea.getBoundingClientRect() },
        indicatorElement: hitArea,
        tabGroup: panelData,
      };
    }
    // The drop zone is the bar's empty remainder; on a crowded bar it has no width, and an
    // indicator with no width shows nothing, so the whole bar stands in for it
    const zone = barElement.querySelector<HTMLElement>('.platform-tab-bar-drop-zone');
    return {
      hit: { kind: 'tabBar', tabGroupId },
      indicatorElement: zone && zone.getBoundingClientRect().width >= 1 ? zone : barElement,
      tabGroup: panelData,
    };
  }

  // The content is the tab group below its tab bar: the same rect rc-dock's edge drop layer
  // (`.dock-drop-edge`) covers during a drag inside this window, which this app moves down to the
  // tab bar's bottom (`dock-layout-wrapper.component.scss`).
  const panelRect = panelElement.getBoundingClientRect();
  const barBottom =
    panelElement.querySelector<HTMLElement>('.dock-bar')?.getBoundingClientRect().bottom ??
    panelRect.top;
  return {
    hit: {
      kind: 'content',
      tabGroupId,
      contentRect: {
        left: panelRect.left,
        top: Math.max(panelRect.top, barBottom),
        right: panelRect.right,
        bottom: panelRect.bottom,
      },
      hasSplitBands: !panelElement.closest('.dock-fbox'),
    },
    indicatorElement: panelElement,
    tabGroup: panelData,
  };
}

/**
 * The most a content's width or height counts for, in px, when {@link getRequestedSplitDepth}
 * measures how close a point is to its edge. Copied from rc-dock's `DockDropEdge.getDirection`
 * (`node_modules/rc-dock/src/DockDropEdge.tsx`), which caps the drop layer's width and height at
 * this value; keep the two equal so a drop from another window splits where a drop inside the
 * window would.
 */
const SPLIT_EDGE_MAX_MEASURED_LENGTH = 500;
/**
 * A point within this fraction of the measured length from an edge asks for
 * {@link NEAR_EDGE_SPLIT_DEPTH}. Copied from rc-dock's `DockDropEdge.getDirection`.
 */
const NEAR_EDGE_FRACTION = 0.075;
/**
 * The depth a point within {@link NEAR_EDGE_FRACTION} of an edge asks for. Copied from rc-dock's
 * `DockDropEdge.getDirection`.
 */
const NEAR_EDGE_SPLIT_DEPTH = 3;
/**
 * A point within this fraction of the measured length from an edge, but not within
 * {@link NEAR_EDGE_FRACTION}, asks for {@link CLOSE_TO_EDGE_SPLIT_DEPTH}. Copied from rc-dock's
 * `DockDropEdge.getDirection`.
 */
const CLOSE_TO_EDGE_FRACTION = 0.15;
/**
 * The depth a point within {@link CLOSE_TO_EDGE_FRACTION} of an edge asks for. Copied from rc-dock's
 * `DockDropEdge.getDirection`.
 */
const CLOSE_TO_EDGE_SPLIT_DEPTH = 1;

/**
 * How far out a split at `point` reaches, by how close the point is to the content's edge, with
 * rc-dock's own thresholds (`DockDropEdge.getDirection`): within {@link NEAR_EDGE_FRACTION} of the
 * length (counted as at most {@link SPLIT_EDGE_MAX_MEASURED_LENGTH} px, as rc-dock does) asks for
 * {@link NEAR_EDGE_SPLIT_DEPTH}, within {@link CLOSE_TO_EDGE_FRACTION} for
 * {@link CLOSE_TO_EDGE_SPLIT_DEPTH}, otherwise 0. These are requests: {@link getActualSplitDepth}
 * turns them into how many boxes the layout really allows.
 *
 * @returns The requested depth; 0 for a point outside `contentRect` or a rect with no area
 */
export function getRequestedSplitDepth(
  contentRect: TabGroupDropRegionRect,
  point: ClientPoint,
): number {
  const width = contentRect.right - contentRect.left;
  const height = contentRect.bottom - contentRect.top;
  if (!(width > 0) || !(height > 0)) return 0;
  const widthRate = Math.min(width, SPLIT_EDGE_MAX_MEASURED_LENGTH);
  const heightRate = Math.min(height, SPLIT_EDGE_MAX_MEASURED_LENGTH);
  const nearest = Math.min(
    (point.x - contentRect.left) / widthRate,
    (contentRect.right - point.x) / widthRate,
    (point.y - contentRect.top) / heightRate,
    (contentRect.bottom - point.y) / heightRate,
  );
  if (!(nearest >= 0)) return 0;
  if (nearest < NEAR_EDGE_FRACTION) return NEAR_EDGE_SPLIT_DEPTH;
  if (nearest < CLOSE_TO_EDGE_FRACTION) return CLOSE_TO_EDGE_SPLIT_DEPTH;
  return 0;
}

/**
 * How many boxes above `tabGroup` a split toward `side` really goes, given the depth the point
 * asked for: rc-dock's own `DockDropEdge.getActualDepth`, so a drop from another window splits the
 * same box a drop inside this window would. A box only counts when the tab group (or the box below
 * it) sits on that side of it, and a box laid out along the split's direction counts one extra
 * level.
 *
 * Pure: reads the layout data's `parent` and `children` links only.
 */
export function getActualSplitDepth(
  tabGroup: PanelData,
  requestedDepth: number,
  side: TabGroupSplitSide,
): number {
  if (!requestedDepth) return 0;
  const mode = side === 'left' || side === 'right' ? 'horizontal' : 'vertical';
  const isAfter = side === 'right' || side === 'bottom';
  let depth = requestedDepth;
  if (tabGroup.parent?.mode === mode) depth += 1;
  let previous: PanelData | BoxData = tabGroup;
  let box: BoxData | undefined = tabGroup.parent;
  let reached = 0;
  while (box && reached < depth) {
    if (box.mode === mode) {
      const edgeChild = isAfter ? box.children[box.children.length - 1] : box.children[0];
      if (edgeChild !== previous) break;
    }
    previous = box;
    box = box.parent;
    reached += 1;
  }
  while (depth > reached) depth -= 2;
  return Math.max(0, depth);
}

/** A {@link CrossWindowDrop} and the element rc-dock's drop indicator is drawn over for it */
export type ResolvedCrossWindowDrop = CrossWindowDrop & {
  /** The element to pass to rc-dock's `setDropRect` with `indicatorDirection` */
  indicatorElement: HTMLElement;
};

/**
 * Where a tab dropped at `point` lands in `dockLayout`, with the element and direction its drop
 * indicator is drawn with; `undefined` for a point that accepts no tab.
 *
 * A split very close to an edge reaches out to an enclosing box, as rc-dock's edge drop does inside
 * one window (a full-width row along the bottom, for example): the placement then carries that
 * `depth`, and the indicator covers that box, which rc-dock renders as the element that many levels
 * above the tab group.
 */
export function resolveCrossWindowDrop(
  dockLayout: DockLayout,
  point: ClientPoint,
  doc: Document = document,
): ResolvedCrossWindowDrop | undefined {
  const found = hitTestCrossWindowDock(dockLayout, point, doc);
  if (!found) return undefined;
  const drop = getCrossWindowDrop(found.hit, point);
  if (!drop) return undefined;
  if (drop.placement.kind !== 'split' || found.hit.kind !== 'content')
    return { ...drop, indicatorElement: found.indicatorElement };
  const depth = getActualSplitDepth(
    found.tabGroup,
    getRequestedSplitDepth(found.hit.contentRect, point),
    drop.placement.side,
  );
  let { indicatorElement } = found;
  let level = 0;
  while (level < depth && indicatorElement.parentElement) {
    indicatorElement = indicatorElement.parentElement;
    level += 1;
  }
  return {
    placement: depth > 0 ? { ...drop.placement, depth } : drop.placement,
    indicatorDirection: drop.indicatorDirection,
    indicatorElement,
  };
}
