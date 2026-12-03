import { CSSProperties, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  addDragStateListener,
  DockContext,
  DragDropDiv,
  DragState,
  PanelData,
  removeDragStateListener,
} from 'rc-dock';
import { resolveTabBarDropZoneSource } from './tab-bar-drop-zone.util';
import { SPLIT_BAND_FRACTION, SPLIT_BAND_MAX_DEPTH } from './tab-group-drop-region.util';
import './tab-group-join-drop-zone.component.scss';

export interface TabGroupJoinDropZoneProps {
  panelData: PanelData;
  context: DockContext;
}

/** Class of the zone's frame, which covers the same rect as rc-dock's `.dock-drop-edge` layer. */
export const TAB_GROUP_JOIN_DROP_ZONE_FRAME_CLASS = 'platform-tab-group-join-drop-zone-frame';
/** Class of the zone itself: the centre of the frame, inset by one split band on every side. */
export const TAB_GROUP_JOIN_DROP_ZONE_CLASS = 'platform-tab-group-join-drop-zone';

/**
 * The band sizing `getTabGroupDropRegion` uses, handed to the stylesheet so the zone's CSS inset
 * and the pure function cannot drift apart.
 */
const BAND_STYLE = {
  '--split-band-fraction': `${SPLIT_BAND_FRACTION}`,
  '--split-band-max-depth': `${SPLIT_BAND_MAX_DEPTH}px`,
  // CSS custom properties are not in `CSSProperties`' declared keys.
  // eslint-disable-next-line no-type-assertion/no-type-assertion
} as CSSProperties;

/**
 * Clears this zone's claimed drop indicator. See `clearDropRect` in
 * `tab-bar-drop-zone.component.tsx` for why `null` is passed although rc-dock's `.d.ts` does not
 * allow it.
 */
function clearDropRect(context: DockContext, source: unknown): void {
  // @ts-expect-error ts(2345) - rc-dock's own `DockDropSquare` passes `null` with `'remove'`; its
  // `.d.ts` just doesn't say so.
  // eslint-disable-next-line no-null/no-null -- required by rc-dock's own `setDropRect` contract
  context.setDropRect(null, 'remove', source);
}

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
 * Drop target over the centre of a tab group's content: a dragged tab or tab group released there
 * joins `panelData`, appended as its last tab and activated (`dockMove(source, panel, 'middle')`).
 * The bands along each edge stay rc-dock's own edge-split layer (`.dock-drop-edge`), so dropping
 * there still splits the tab group.
 *
 * Rc-dock offers no centre target in edge mode: `DockDropEdge.getDirection` returns `'float'` past
 * its split threshold, and with `floatable: false` (every group in this app) the centre falls
 * through to the nearest edge. Rather than patch that, this zone is rendered over it: while a tab
 * or tab group is being dragged, it is portalled into the tab group's `.dock-panel` and stacked
 * above the edge layer, and rc-dock's hit test (`DragManager._onMove`, which takes the topmost
 * registered element under the pointer) finds it first. Its frame covers the edge layer's rect and
 * the zone is inset from it by one split band per side, sized by CSS from the same constants
 * `getTabGroupDropRegion` uses, so the centre this zone covers is exactly what that function calls
 * `'join'`.
 *
 * Accepts the sources `resolveTabBarDropZoneSource` accepts, so the centre and the tab bar's empty
 * remainder (`TabBarDropZone`) join under the same rules. A rejected drop (a tab that already is
 * its tab group's last tab, or a tab group over itself) shows no indicator and does nothing, the
 * same as releasing over no drop target.
 *
 * Rendered through `TabGroup.panelExtra` (Power mode only), which gives it the tab group's
 * `panelData` and `context`; it renders nothing in the tab bar itself.
 */
export function TabGroupJoinDropZone({ panelData, context }: TabGroupJoinDropZoneProps) {
  const [panelElement, setPanelElement] = useState<HTMLElement | undefined>(undefined);
  // Stable identity for `DockContext.setDropRect`'s `source` param, which tells this zone's
  // indicator claim apart from another drop target's when clearing it.
  const dropRectSource = useRef({}).current;
  // `panelExtra` re-renders with a fresh `panelData` object when the layout changes; the drag-state
  // listener reads the latest one without re-registering mid-drag.
  const panelDataRef = useRef(panelData);
  panelDataRef.current = panelData;

  // rc-dock calls drag-state listeners with the drag's scope at drag start (after `setData`, so the
  // drag data is readable) and with `null` at drag end, including on drop and Escape. A divider drag
  // carries neither tab nor panel data, so it mounts nothing.
  useEffect(() => {
    const dockId = context.getDockId();
    const onDragStateChange = (scope: unknown) => {
      if (!scope || (!DragState.getData('tab', dockId) && !DragState.getData('panel', dockId))) {
        setPanelElement(undefined);
        return;
      }
      setPanelElement(findPanelElement(context, panelDataRef.current));
    };
    addDragStateListener(onDragStateChange);
    return () => removeDragStateListener(onDragStateChange);
  }, [context]);

  // Clear a claimed indicator if the zone unmounts mid-drag (the drag ends, or the tab group is
  // removed), matching `DockDropSquare.componentWillUnmount`.
  useEffect(() => {
    if (!panelElement) return undefined;
    return () => clearDropRect(context, dropRectSource);
  }, [panelElement, context, dropRectSource]);

  if (!panelElement) return undefined;

  const onDragOver = (state: DragState) => {
    const source = resolveTabBarDropZoneSource(context, panelData);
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
    const source = resolveTabBarDropZoneSource(context, panelData);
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
