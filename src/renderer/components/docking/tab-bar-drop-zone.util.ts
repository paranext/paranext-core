import { DockContext, DragState, isDragging, PanelData, TabData } from 'rc-dock';

/**
 * Clears a drop target's claimed drop indicator. rc-dock's own `.d.ts` types `setDropRect`'s
 * `element` param as non-nullable `HTMLElement`, but its own `DockDropSquare`
 * (`node_modules/rc-dock/src/DockDropLayer.tsx`) calls `setDropRect(null, 'remove', this)` to clear
 * its indicator — direction `'remove'` doesn't read `element` at all. This mirrors that established
 * clearing call, centralizing the resulting type-declaration mismatch in one place.
 */
export function clearDropRect(context: DockContext, source: unknown): void {
  // @ts-expect-error ts(2345) - see this function's TSDoc: rc-dock's own runtime usage passes
  // `null` here, its `.d.ts` just doesn't say so.
  // eslint-disable-next-line no-null/no-null -- required by rc-dock's own `setDropRect` contract
  context.setDropRect(null, 'remove', source);
}

/**
 * Whether a drag that carries a tab or a tab group of this dock is running. A drag that carries
 * neither (a divider, a floating tab group's corner resize) is not one.
 *
 * Rc-dock marks the drag as running and holds its data before it calls the drag-state listeners at
 * drag start, and clears both before it calls them with `null` at drag end. So this is true from
 * the moment a listener hears about the drag and false by the time it hears the drag ended, which
 * lets the same check answer inside a listener and when a component mounts while a drag is already
 * running (rc-dock does not replay a running drag to a new listener).
 */
export function isTabOrTabGroupDragRunning(context: DockContext): boolean {
  if (!isDragging()) return false;
  const dockId = context.getDockId();
  return !!(DragState.getData('tab', dockId) || DragState.getData('panel', dockId));
}

/** Whether `tab` already sits at the end of `panel`, so appending it there would change nothing. */
function isLastTabOfPanel(tab: TabData, panel: PanelData): boolean {
  if (tab.parent?.id !== panel.id) return false;
  const lastTab = panel.tabs[panel.tabs.length - 1];
  return lastTab?.id === tab.id;
}

/**
 * Identifies the tab or floating tab group a drag currently carries (per rc-dock's module-level
 * {@link DragState.getData}) and decides whether rc-dock's own drop rules allow it to be appended to
 * `targetPanel`. Returns the source to pass to `context.dockMove(source, targetPanel, 'middle')`,
 * or `undefined` when the drop should be rejected.
 *
 * Mirrors the parts of two existing rc-dock call sites that apply to this app's own group
 * configuration — every group here sets `floatable: false`, and only Simple mode's groups set
 * `disableDock` (see `getGroups` in `platform-dock-layout-positioning.util.ts`) — rather than
 * inventing new rules. Both call sites also branch on `floatable: 'singleTab'`, and the second on
 * `disableDock`; neither branch is replicated here, since no group this zone serves can trigger
 * them: the zone renders only in Power mode, whose group sets neither.
 *
 * - `TabCache.onDragOver` (`node_modules/rc-dock/src/DockTabs.tsx`) for a single-tab drag: same
 *   `group` only. On top of that, a tab that already is the last tab of `targetPanel` is rejected:
 *   appending it would change nothing, so offering a drop target there would only mislead.
 * - `DockDropLayer.render`'s gate on its own "middle" (dock-to-tabs) square
 *   (`node_modules/rc-dock/src/DockDropLayer.tsx`) for a whole-panel drag (including a re-docked
 *   float — a single-tab float panel drags as a `panel`, not a `tab`; see `TabCache.onDragStart`'s
 *   single-tab-float branch): reject `panelLock`ed panels, reject a different group, and reject the
 *   panel dropping onto itself. Unpatched rc-dock duplicates the panel on that drop
 *   (ticlo/rc-dock#226), and the patched `DockLayout.dockMove` ignores it (see `README.md` in this
 *   folder). Rejecting it here as well keeps the zone from showing a drop indicator for a drop that
 *   does nothing.
 *
 * A locked group's tab (`TabGroup.tabLocked`) is rejected here the same way `DockPanel.render`
 * gates whether any drop squares render at all for a locked source group
 * (`node_modules/rc-dock/src/DockPanel.tsx`), even though the tab remains movable through the
 * ordinary tab-to-tab drop (`TabCache.onDragOver`, which never checks `tabLocked`) — this only
 * narrows the coarse "append to the end" gesture this zone offers, not tab movement in general.
 */
export function resolveTabBarDropZoneSource(
  context: DockContext,
  targetPanel: PanelData,
): TabData | PanelData | undefined {
  const dockId = context.getDockId();

  const tab: TabData | null = DragState.getData('tab', dockId);
  if (tab) {
    if (!tab.group || tab.group !== targetPanel.group) return undefined;
    if (context.getGroup(tab.group).tabLocked) return undefined;
    if (isLastTabOfPanel(tab, targetPanel)) return undefined;
    return tab;
  }

  const panel: PanelData | null = DragState.getData('panel', dockId);
  if (panel) {
    if (panel.panelLock) return undefined;
    if (!panel.group || panel.group !== targetPanel.group) return undefined;
    if (panel.id === targetPanel.id) return undefined;
    return panel;
  }

  return undefined;
}
