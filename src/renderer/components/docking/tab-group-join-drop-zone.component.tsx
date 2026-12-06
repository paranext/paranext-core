import { CSSProperties, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  addDragStateListener,
  DockContext,
  DragDropDiv,
  DragState,
  PanelData,
  TabData,
  removeDragStateListener,
} from 'rc-dock';
import {
  clearDropRect,
  isTabOrTabGroupDragRunning,
  resolveTabBarDropZoneSource,
} from './tab-bar-drop-zone.util';
import { SPLIT_BAND_FRACTION, SPLIT_BAND_MAX_DEPTH } from './tab-group-drop-region.util';
import './tab-group-join-drop-zone.component.scss';

export interface TabGroupJoinDropZoneProps {
  panelData: PanelData;
  context: DockContext;
}

/** Class of the zone's frame, which covers the same rect as rc-dock's `.dock-drop-edge` layer. */
export const TAB_GROUP_JOIN_DROP_ZONE_FRAME_CLASS = 'platform-tab-group-join-drop-zone-frame';
/** Class of the zone itself: the center of the frame, inset by one split band on every side. */
export const TAB_GROUP_JOIN_DROP_ZONE_CLASS = 'platform-tab-group-join-drop-zone';

/**
 * The band sizing `getTabGroupDropRegion` uses, handed to the stylesheet so the zone's CSS inset is
 * fed from the same constants.
 */
const BAND_STYLE: CSSProperties &
  Record<'--split-band-fraction' | '--split-band-max-depth', string> = {
  '--split-band-fraction': `${SPLIT_BAND_FRACTION}`,
  '--split-band-max-depth': `${SPLIT_BAND_MAX_DEPTH}px`,
};

/** The `.dock-panel` element rc-dock renders for the tab group `panelId`, inside this dock layout. */
function findPanelElement(
  context: DockContext,
  panelId: string | undefined,
): HTMLElement | undefined {
  const root = context.getRootElement();
  if (!root) return undefined;
  return (
    root.querySelector<HTMLElement>(`.dock-panel[data-dockid="${CSS.escape(panelId ?? '')}"]`) ??
    undefined
  );
}

/** Whether the running drag moves a floating tab group (rc-dock drags a float as a whole group). */
function isMovingFloat(context: DockContext): boolean {
  const panel: PanelData | null = DragState.getData('panel', context.getDockId());
  return panel?.parent?.mode === 'float';
}

/**
 * The tab or tab group a drop on `panelData`'s center would join, or `undefined` to refuse it: what
 * `resolveTabBarDropZoneSource` accepts, minus two cases.
 *
 * - A tab of `panelData` itself: over its own tab group's center a tab offers no drop at all, even
 *   where the tab bar would move it to the end; reordering within a tab group is the tab bar's
 *   job.
 * - A floating tab group being moved (rc-dock drags a float as a whole tab group, a single-tab float
 *   included): moving a float around passes over the center of many tab groups, and joining at any
 *   of them would make keeping it afloat hard. A float docks only through a tab bar.
 */
function resolveJoinSource(
  context: DockContext,
  panelData: PanelData,
): TabData | PanelData | undefined {
  const source = resolveTabBarDropZoneSource(context, panelData);
  if (!source) return undefined;
  if ('tabs' in source) return source.parent?.mode === 'float' ? undefined : source;
  return source.parent?.id === panelData.id ? undefined : source;
}

/**
 * Drop target over the center of a tab group's content: a dragged tab or tab group released there
 * joins `panelData`, appended as its last tab and activated (`dockMove(source, panel, 'middle')`).
 * The bands along each edge stay rc-dock's own edge-split layer (`.dock-drop-edge`), so dropping
 * there still splits the tab group. A floating tab group has no split bands: there the zone covers
 * its whole frame (`inset: 0`), so a tab dropped anywhere on a float joins it.
 *
 * Rc-dock offers no center target in edge mode: `DockDropEdge.getDirection` returns `'float'` past
 * its split threshold, and with `floatable: false` (every group in this app) the center falls
 * through to the nearest edge. Rather than patch that, this zone is rendered over it: while a tab
 * or tab group is being dragged, it is portalled into the tab group's `.dock-panel` and stacked
 * above the edge layer, and rc-dock's hit test (`DragManager._onMove`, which takes the topmost
 * registered element under the pointer) finds it first. Its frame covers the edge layer's rect and
 * the zone is inset from it by one split band per side, sized by CSS from the same constants
 * `getTabGroupDropRegion` uses.
 *
 * Accepts what the tab bar's empty remainder (`TabBarDropZone`) accepts, except a tab of this same
 * tab group and a floating tab group being moved (see `resolveJoinSource`). Refusing a drop does
 * nothing on release. Every refusal but the moved float also shows rc-dock's not-allowed badge on
 * the drag icon (`state.reject()`), as `TabBarDropZone` does for a drop that would change nothing.
 * A moved float passes through with no indicator and no badge, like `DockDropEdge` ignoring a
 * float, so the float keeps moving and releasing it still moves it.
 *
 * Rendered through `TabGroup.panelExtra` (Power mode only), which gives it the tab group's
 * `panelData` and `context`; it renders nothing in the tab bar itself.
 */
export function TabGroupJoinDropZone({ panelData, context }: TabGroupJoinDropZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [panelElement, setPanelElement] = useState<HTMLElement | undefined>(undefined);
  // Stable identity for `DockContext.setDropRect`'s `source` param, which tells this zone's
  // indicator claim apart from another drop target's when clearing it.
  const dropRectSource = useRef({}).current;

  // rc-dock calls drag-state listeners at drag start (after `setData`, so the drag data is
  // readable) and with `null` at drag end, including on drop and Escape. It does not replay a
  // running drag to a new listener, so the effect also seeds the state once after subscribing, for
  // a zone that mounts mid-drag. A divider drag carries neither tab nor panel data, so it mounts
  // nothing.
  useEffect(() => {
    const syncDragging = () => setIsDragging(isTabOrTabGroupDragRunning(context));
    addDragStateListener(syncDragging);
    syncDragging();
    return () => removeDragStateListener(syncDragging);
  }, [context]);

  // Finds the tab group's element when a drag starts. rc-dock only replaces a `.dock-panel` element
  // by remounting its `DockPanel`, which remounts this zone too, so the element found at drag start
  // stays the right one for the rest of the drag.
  const panelId = panelData.id;
  useEffect(() => {
    setPanelElement(isDragging ? findPanelElement(context, panelId) : undefined);
  }, [isDragging, context, panelId]);

  // Clear a claimed indicator if the zone unmounts mid-drag (the drag ends, or the tab group is
  // removed), matching `DockDropSquare.componentWillUnmount`.
  useEffect(() => {
    if (!panelElement) return undefined;
    return () => clearDropRect(context, dropRectSource);
  }, [panelElement, context, dropRectSource]);

  if (!panelElement) return undefined;

  // Accepting here stops rc-dock's hit-test walk before `DockPanel.onDragOver` runs for this tab
  // group, and that handler is what mounts the group's `.dock-drop-edge`. So when the pointer enters
  // a group straight into its center, the first move into a band only mounts the edge layer, and
  // the split indicator shows from the next move on.
  const onDragOver = (state: DragState) => {
    // A moved float passes through silently (see the component's TSDoc); `resolveJoinSource` still
    // refuses it on release.
    if (isMovingFloat(context)) return;
    const source = resolveJoinSource(context, panelData);
    if (!source) {
      state.reject();
      return;
    }
    // The whole tab group, tab bar included: the tab joins the group, not a region of its content.
    context.setDropRect(panelElement, 'middle', dropRectSource);
    state.accept('');
  };

  const onDragLeave = () => {
    clearDropRect(context, dropRectSource);
  };

  const onDrop = () => {
    const source = resolveJoinSource(context, panelData);
    if (!source) return;
    context.dockMove(source, panelData, 'middle');
  };

  return createPortal(
    <div className={TAB_GROUP_JOIN_DROP_ZONE_FRAME_CLASS} style={BAND_STYLE} aria-hidden="true">
      <DragDropDiv
        className={TAB_GROUP_JOIN_DROP_ZONE_CLASS}
        onDragOverT={onDragOver}
        onDragLeaveT={onDragLeave}
        onDropT={onDrop}
      />
    </div>,
    panelElement,
  );
}

export default TabGroupJoinDropZone;
