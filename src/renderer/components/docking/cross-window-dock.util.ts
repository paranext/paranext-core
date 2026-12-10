import DockLayout, { BoxData, PanelData } from 'rc-dock';
import { Unsubscriber } from 'platform-bible-utils';
import { TabDropPlacement } from '@shared/models/tab-drag.model';
import { logger } from '@shared/services/logger.service';
import { isPanel, isTab } from '@renderer/components/docking/docking-framework-internal.model';

/**
 * This window's rc-dock instance, for the cross-window tab drag. Docking a tab dropped from another
 * window (`placeTabInDock` below) needs rc-dock's own `dockMove`, and the drop target in
 * `tab-drop-target.service.ts`, which shows where a tab would land, needs its `setDropRect`. The
 * public `PapiDockLayout` deliberately offers neither, and widening it would put drag plumbing in
 * `papi.d.ts`, so the dock component registers the instance here instead.
 */
let crossWindowDock: DockLayout | undefined;

/**
 * Register the dock layout this window shows. Called by `PlatformDockLayout` once its rc-dock
 * instance exists.
 *
 * @returns Unregisters it, if it is still the registered one
 */
export function registerCrossWindowDock(dockLayout: DockLayout): Unsubscriber {
  crossWindowDock = dockLayout;
  return () => {
    if (crossWindowDock !== dockLayout) return false;
    crossWindowDock = undefined;
    return true;
  };
}

/** The dock layout this window shows, or `undefined` before the dock has mounted */
export function getCrossWindowDock(): DockLayout | undefined {
  return crossWindowDock;
}

/** Whether `box` holds floating, maximized or window tab groups rather than docked ones */
function isUndockedBox(box: BoxData | undefined): boolean {
  return box?.mode === 'float' || box?.mode === 'maximize' || box?.mode === 'window';
}

/**
 * Move a tab already docked in this window to where a cross-window drop put it, with the same
 * `dockMove` call rc-dock makes for the same drop inside one window.
 *
 * @param dockLayout The window's rc-dock instance
 * @param tabId The tab to move, already in this dock
 * @param placement Where it lands
 * @returns Whether the tab was moved. `false` when the tab, its target tab group or its neighbor
 *   tab is not in this dock (each logged), leaving the tab where it is
 */
export function placeTabInDock(
  dockLayout: DockLayout,
  tabId: string,
  placement: TabDropPlacement,
): boolean {
  const tab = dockLayout.find(tabId);
  if (!isTab(tab)) {
    logger.warn(`Cannot place dropped tab ${tabId}: it is not in this window's dock`);
    return false;
  }
  if (placement.kind === 'join' && placement.nextTo) {
    const neighbor = dockLayout.find(placement.nextTo.tabId);
    if (!isTab(neighbor)) {
      logger.warn(
        `Cannot place dropped tab ${tabId} next to tab ${placement.nextTo.tabId}: that tab is not in this window's dock`,
      );
      return false;
    }
    dockLayout.dockMove(tab, neighbor, placement.nextTo.position);
    return true;
  }
  const tabGroup = dockLayout.find(placement.tabGroupId);
  if (!isPanel(tabGroup)) {
    logger.warn(
      `Cannot place dropped tab ${tabId} in tab group ${placement.tabGroupId}: that tab group is not in this window's dock`,
    );
    return false;
  }
  if (placement.kind === 'join') {
    dockLayout.dockMove(tab, tabGroup, 'middle');
    return true;
  }
  // A split with `depth` splits the box that many levels above the tab group, as rc-dock's edge drop
  // does near an edge. A depth past the outermost docked box stops there: the drop still splits the
  // whole layout on that side rather than doing nothing. The walk never steps onto a floating,
  // maximized or window box, which rc-dock's edge drop does not split either.
  if (isUndockedBox(tabGroup.parent)) {
    // Info, not a warning: a user who floats or maximizes the group right after the drop causes it
    logger.info(
      `Not splitting around tab group ${placement.tabGroupId} for dropped tab ${tabId}: it is no longer docked, so the tab stays in it`,
    );
    return false;
  }
  const depth = placement.depth ?? 0;
  let target: PanelData | BoxData = tabGroup;
  let level = 0;
  while (level < depth && target.parent && !isUndockedBox(target.parent)) {
    target = target.parent;
    level += 1;
  }
  dockLayout.dockMove(tab, target, placement.side);
  return true;
}
