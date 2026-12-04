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
import { clearDropRect, resolveTabBarDropZoneSource } from './tab-bar-drop-zone.util';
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
 * The band sizing `getTabGroupDropRegion` uses, handed to the stylesheet so the zone's CSS inset
 * and the pure function cannot drift apart.
 */
const BAND_STYLE: CSSProperties &
  Record<'--split-band-fraction' | '--split-band-max-depth', string> = {
  '--split-band-fraction': `${SPLIT_BAND_FRACTION}`,
  '--split-band-max-depth': `${SPLIT_BAND_MAX_DEPTH}px`,
};

/** The `.dock-panel` element rc-dock renders for `panelData`, inside this dock layout. */
function findPanelElement(context: DockContext, panelData: PanelData): HTMLElement | undefined {
  const root = context.getRootElement();
  if (!root) return undefined;
  return (
    root.querySelector<HTMLElement>(
      `.dock-panel[data-dockid="${CSS.escape(panelData.id ?? '')}"]`,
    ) ?? undefined
  );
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
 * there still splits the tab group.
 *
 * Rc-dock offers no center target in edge mode: `DockDropEdge.getDirection` returns `'float'` past
 * its split threshold, and with `floatable: false` (every group in this app) the center falls
 * through to the nearest edge. Rather than patch that, this zone is rendered over it: while a tab
 * or tab group is being dragged, it is portalled into the tab group's `.dock-panel` and stacked
 * above the edge layer, and rc-dock's hit test (`DragManager._onMove`, which takes the topmost
 * registered element under the pointer) finds it first. Its frame covers the edge layer's rect and
 * the zone is inset from it by one split band per side, sized by CSS from the same constants
 * `getTabGroupDropRegion` uses, so the center this zone covers is exactly what that function calls
 * `'join'`.
 *
 * Accepts what the tab bar's empty remainder (`TabBarDropZone`) accepts, except a tab of this same
 * tab group and a floating tab group being moved (see `resolveJoinSource`). A rejected drop shows
 * no indicator and does nothing, the same as releasing over no drop target.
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

  // rc-dock calls drag-state listeners with the drag's scope at drag start (after `setData`, so the
  // drag data is readable) and with `null` at drag end, including on drop and Escape. A divider drag
  // carries neither tab nor panel data, so it mounts nothing.
  useEffect(() => {
    const dockId = context.getDockId();
    const onDragStateChange = (scope: unknown) => {
      setIsDragging(
        !!scope && !!(DragState.getData('tab', dockId) || DragState.getData('panel', dockId)),
      );
    };
    addDragStateListener(onDragStateChange);
    return () => removeDragStateListener(onDragStateChange);
  }, [context]);

  // Find the tab group's element at drag start, and again whenever `panelExtra` re-renders with a
  // fresh `panelData` mid-drag: a layout change can make rc-dock replace the `.dock-panel` element,
  // and a portal left in the detached one would never be hit again for the rest of the drag.
  useEffect(() => {
    setPanelElement(isDragging ? findPanelElement(context, panelData) : undefined);
  }, [isDragging, context, panelData]);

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
