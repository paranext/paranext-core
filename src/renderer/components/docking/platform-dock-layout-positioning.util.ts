import { createElement, Fragment } from 'react';
import type { CSSProperties } from 'react';
import { DIALOGS } from '@renderer/components/dialogs';
import {
  FloatLayout,
  Layout,
  PanelDirection,
  SavedTabInfo,
  TabInfo,
  TAB_TYPE_WEBVIEW,
} from '@shared/models/docking-framework.model';
import { SCRIPTURE_EDITOR_WEBVIEW_TYPE, WebViewDefinition } from '@shared/models/web-view.model';
import cloneDeep from 'lodash/cloneDeep';
import { FloatPosition, FloatSize, LayoutSize, TabGroup } from 'rc-dock';
import { ChevronsUpDown } from 'lucide-react';
import { getDockTop } from '@renderer/components/toolbar-height.util';
import { TabType } from './docking-framework-internal.model';
import { PanelExtraContent } from './panel-extra-content.component';
import { TabBarDropZone } from './tab-bar-drop-zone.component';
import { PowerTabNavList } from './power-tab-nav-list.component';
import { TabGroupJoinDropZone } from './tab-group-join-drop-zone.component';
import { HEADLESS_GROUP, TAB_GROUP, TAB_GROUP_RESOURCES } from './dock-tab-group.util';

// Re-exported for existing consumers of these group-name constants from this module; the
// definitions themselves live in `dock-tab-group.util.ts` so `simple-layout.data.ts` can use
// them without importing this file (which pulls in the dialogs barrel, and from there a cycle back
// through `use-project-picker-data.hook.ts` to `web-view.service-host.ts`, which imports the simple
// layout builder that `simple-layout.data.ts` feeds).
export { TAB_GROUP, TAB_GROUP_RESOURCES, HEADLESS_GROUP };

/**
 * The default initial size for floating tabs in CSS `px` units. Can be overridden by tabTypes'
 * initial sizes
 */
const DEFAULT_FLOAT_SIZE: FloatSize = { width: 300, height: 150 };
/** Default direction a tab will be placed from an existing tab if created as a panel */
const DEFAULT_PANEL_DIRECTION: PanelDirection = 'right';

/** How far a cascaded float sits from the one before it, down and to the right, in CSS `px` */
export const DOCK_FLOAT_OFFSET = 28;
/**
 * Maximum fraction of the dock layout a newly created float window may occupy. Requested
 * `floatSize`s are an ideal for large screens; on smaller windows we clamp the initial size so the
 * float never opens wider/taller than the workspace (the user can still resize it afterward).
 * Height gets a slightly larger fraction since vertical space is usually the scarcer dimension and
 * dialogs tend to scroll vertically. A float can ask for another share with `maxLayoutFraction`.
 */
const MAX_FLOAT_WIDTH_FRACTION = 0.8;
const MAX_FLOAT_HEIGHT_FRACTION = 0.85;

/**
 * Build the rc-dock group config for `TAB_GROUP`. The shape depends on `platform.interfaceMode`:
 * power mode allows new tabs (`panelExtra` "+"), simple mode locks tabs in place (`tabLocked`),
 * turns off docking (`disableDock`) and drops `panelExtra`. In simple mode, also registers
 * `HEADLESS_GROUP` (for the home and editor columns, whose tab bars are hidden via CSS) and
 * `TAB_GROUP_RESOURCES` (for the resources column, which still shows its tab bar) so tabs can't be
 * dragged across columns.
 */
export function getGroups(isPowerMode: boolean): { [key: string]: TabGroup } {
  const baseConfig: TabGroup = {
    maximizable: false, // Don't allow groups of tabs to be maximized
    floatable: false, // Don't allow tabs to be floated
    animated: false, // Don't animate tab transitions
    // TODO: Currently allowing newWindow crashes since electron doesn't seem to have window.open defined?
    // newWindow: true, // Allow floating windows to show in a native window
    moreIcon: createElement(ChevronsUpDown),
  };

  if (isPowerMode) {
    return {
      [TAB_GROUP]: {
        ...baseConfig,
        // A tab bar that never scrolls: as many whole tabs as fit, the rest in the overflow list.
        // Simple mode keeps rc-tabs' own tab list.
        tabNavList: PowerTabNavList,
        panelExtra: (panelData, context) =>
          createElement(
            Fragment,
            undefined,
            createElement(PanelExtraContent, { panelData }),
            createElement(TabBarDropZone, { panelData, context }),
            createElement(TabGroupJoinDropZone, { panelData, context }),
          ),
      },
    };
  }

  // Simple mode: no drag docks or undocks anything (floats can still be moved), and the "+" new-tab
  // button is hidden. `tabLocked` covers only a dragged single tab, not a whole tab group (which is
  // how a float moves), so `disableDock` turns off rc-dock's drop squares for any drag from these
  // groups (`dockMove` calls are unaffected). Drops onto another tab bar are blocked in
  // `dock-layout-wrapper.simple-mode.scss`; `floatable: false` prevents undocking.
  // Register `HEADLESS_GROUP` (home + editor columns) and `TAB_GROUP_RESOURCES` (resources column)
  // so tabs can't be dragged across columns. `TAB_GROUP` itself is kept as the default group for
  // floating tabs and any tab not pinned to a fixed column — see `getTabGroup`.
  const simpleConfig: TabGroup = { ...baseConfig, tabLocked: true, disableDock: true };
  return {
    [TAB_GROUP]: simpleConfig,
    [HEADLESS_GROUP]: simpleConfig,
    [TAB_GROUP_RESOURCES]: simpleConfig,
  };
}

/**
 * WebViewTypes that make up Simple mode's fixed 3-column layout, mapped to the rc-dock group each
 * is confined to while pinned there. Kept in sync with three sources: every webViewType hardcoded
 * in `simple-layout.data.ts` (all of Columns 1 and 2, and all of Column 3 except the two below);
 * `scriptureTextGrid` (Text Collection), which is absent from that static layout and instead joins
 * Column 3 when the layout loads, from `default-layout-supplement.json`, once its feature flag is
 * enabled; and `checksSidePanel`, which is also absent from it and joins Column 3 only when the
 * user opens Checks (`openChecksSidePanelWebView` in `platform-scripture`).
 */
const FIXED_LAYOUT_WEBVIEW_GROUPS: Record<string, string> = {
  'platformScriptureEditor.modelText': HEADLESS_GROUP,
  [SCRIPTURE_EDITOR_WEBVIEW_TYPE]: HEADLESS_GROUP,
  'platformScriptureEditor.bibleTexts': TAB_GROUP_RESOURCES,
  'platformScriptureEditor.commentaries': TAB_GROUP_RESOURCES,
  'platformLexicalTools.dictionary': TAB_GROUP_RESOURCES,
  'legacyCommentManager.commentListPanel': TAB_GROUP_RESOURCES,
  'platformScriptureEditor.scriptureTextGrid': TAB_GROUP_RESOURCES,
  'platformScripture.find': TAB_GROUP_RESOURCES,
  'platformScripture.checksSidePanel': TAB_GROUP_RESOURCES,
};

/**
 * Determines the rc-dock `group` a tab should use.
 *
 * Tabs pinned to Simple mode's fixed 3-column layout (`isClosable === false`, and one of
 * {@link FIXED_LAYOUT_WEBVIEW_GROUPS}' webViewTypes) get their column's dedicated group, so
 * rc-dock's own "different groups can't share a panel" drag validation (`onDragOver` in
 * `rc-dock/es/DockTabs.js`, which rejects a drop when the dragged tab's `group` doesn't match the
 * target tab's `group`) keeps them from accepting drops from other columns or from floating tabs —
 * which always use the plain `TAB_GROUP` below.
 *
 * Everything else — floating tabs/dialogs, and these same webViewTypes when `isClosable` is `true`
 * (e.g. opened freely in Power mode, where they aren't confined to a fixed column) — gets the
 * default `TAB_GROUP`, matching pre-existing behavior.
 *
 * Reading `isClosable` here is what makes various providers across multiple extensions each compute
 * `isClosable: interfaceMode === 'power'` for themselves. TODO(PT-4405) centralizes it: the two
 * halves needed to decide pinning already live in this module and `readCachedInterfaceMode()`, so
 * the renderer can derive it for any webViewType in {@link FIXED_LAYOUT_WEBVIEW_GROUPS} and the per-
 * provider copies can go away.
 */
export function getTabGroup(tabInfo: TabInfo): string {
  if (tabInfo.isClosable !== false || tabInfo.tabType !== TAB_TYPE_WEBVIEW || !tabInfo.data)
    return TAB_GROUP;
  // Type assert the webview data in the web view tab (same pattern as
  // platform-dock-layout-storage.util.ts's getWebViewDefinitionFromTab).
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  const { webViewType } = tabInfo.data as WebViewDefinition;
  return FIXED_LAYOUT_WEBVIEW_GROUPS[webViewType] ?? TAB_GROUP;
}

/**
 * Outer inset around the whole dock layout, relative to its positioned parent. Power mode keeps the
 * original 8px gap on every side below the main toolbar; Simple mode removes that gap on the
 * left/right/bottom and uses the taller Simple-mode toolbar's clearance instead — see
 * `docs/superpowers/specs/2026-07-20-simple-layout-styling-adjustments-design.md`, Section 7.
 *
 * The top inset also clears the strip that sits in flow below the toolbar (`getDockTop`), through a
 * CSS variable rather than a prop, so the strip's height changes re-lay the dock without
 * re-rendering it.
 */
export function getDockLayoutOuterInset(isPowerMode: boolean): CSSProperties {
  const top = getDockTop(isPowerMode);
  if (isPowerMode) return { position: 'absolute', top, bottom: 8, left: 8, right: 8 };
  return { position: 'absolute', top, bottom: 0, left: 0, right: 0 };
}

/** Initial sizes for each tab in CSS `px` units if created as floating tabs */
const tabInitialFloatingSize: Record<TabType, FloatSize> = Object.fromEntries(
  Object.entries(DIALOGS).map(
    ([dialogTabType, dialogDefinition]) => [dialogTabType, dialogDefinition.initialSize] as const,
  ),
);

function offsetOrOverflowAxis(
  axis: number,
  size: number,
  max: number,
  offset = DOCK_FLOAT_OFFSET,
): number {
  if (axis + size + offset >= max) return offset;
  return axis + offset;
}

/**
 * Get left & top so float windows cascade their position. Float window should not overflow the
 * layout but start cascading again.
 *
 * @param layout Specified by the WebView. Must have all values - this function assumes this layout
 *   has had default values set already
 * @param previousPosition Used with the previous float window.
 * @param layoutSize Of the whole dock layout.
 * @returns Cascaded position.
 */
export function getFloatPosition(
  layout: FloatLayout,
  previousPosition: FloatPosition,
  layoutSize: LayoutSize,
): FloatPosition {
  // Defaults are added in `layoutDefaults`. Clamp the requested size to the layout so oversized
  // floats (sized for large screens) open fitting the current window instead of overflowing it.
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  const requestedSize = layout.floatSize!;
  const { maxLayoutFraction } = layout;
  const getMaxLength = (axis: 'width' | 'height', defaultFraction: number) => {
    const layoutLength = layoutSize[axis];
    const fraction = maxLayoutFraction?.[axis];
    // An extension sends this, so a value that is no share of the layout counts as none
    const defaultLength = Math.floor(layoutLength * defaultFraction);
    if (typeof fraction !== 'number' || !(fraction > 0 && fraction <= 1)) return defaultLength;
    // A cascade starts one offset in, so a float as large as the layout would hang over its edge
    const inset = layout.position === 'center' ? 0 : DOCK_FLOAT_OFFSET;
    const askedLength = Math.min(Math.floor(layoutLength * fraction), layoutLength - inset);
    // In a layout hardly larger than the offset, asking never gives less than not asking
    return Math.max(askedLength, defaultLength);
  };
  const width = Math.min(requestedSize.width, getMaxLength('width', MAX_FLOAT_WIDTH_FRACTION));
  const height = Math.min(requestedSize.height, getMaxLength('height', MAX_FLOAT_HEIGHT_FRACTION));

  let { left, top } = previousPosition;

  switch (layout.position) {
    case 'center':
      left = layoutSize.width / 2 - width / 2;
      top = layoutSize.height / 2 - height / 2;
      break;
    case 'cascade':
    default:
      left = offsetOrOverflowAxis(left, width, layoutSize.width);
      top = offsetOrOverflowAxis(top, height, layoutSize.height);
      break;
  }
  return { left, top, width, height };
}

/**
 * Where a float that would open at `position` opens instead, so it does not land on a floating tab
 * group already there and cover that group's tab header: one cascade step down and to the right,
 * again while that spot is taken too, starting over at the first offset on an axis where a step
 * would leave the docked area, as a cascade does. Stops when a step reaches a spot it has already
 * stood on, which leaves it on a taken spot only when every spot the cascade visits is taken.
 *
 * A spot is taken when it is less than one cascade step away on both axes, not only when it is the
 * same spot: a group the user nudged a few pixels still covers the header. A group exactly one step
 * away is a cascade neighbour, whose header the cascade's own down-and-right overlap leaves visible
 * on one side only, as it does for any cascaded float. One spot can take two consecutive steps.
 *
 * @param position Where the float would open
 * @param takenSpots Where the floating tab groups already in the layout sit, as they sit now (a
 *   group the user has moved is compared where it is, not where it opened)
 * @param layoutSize Of the whole dock layout
 * @returns `position`, or the first spot one or more cascade steps on from it that nothing sits at
 */
export function stepOffTakenFloatSpots(
  position: FloatPosition,
  takenSpots: readonly { left: number; top: number }[],
  layoutSize: LayoutSize,
): FloatPosition {
  let { left, top } = position;
  const isTaken = () =>
    takenSpots.some(
      (spot) =>
        Math.abs(spot.left - left) < DOCK_FLOAT_OFFSET &&
        Math.abs(spot.top - top) < DOCK_FLOAT_OFFSET,
    );
  const visited = new Set<string>();
  while (isTaken() && !visited.has(`${left},${top}`)) {
    visited.add(`${left},${top}`);
    left = offsetOrOverflowAxis(left, position.width, layoutSize.width);
    top = offsetOrOverflowAxis(top, position.height, layoutSize.height);
  }
  return { ...position, left, top };
}

/** Set up defaults for webview layout instructions */
export function layoutDefaults(layout: Layout, savedTabInfo: SavedTabInfo): Layout {
  const layoutDefaulted = cloneDeep(layout);
  switch (layoutDefaulted.type) {
    case 'float': {
      if (!layoutDefaulted.floatSize) {
        layoutDefaulted.floatSize =
          tabInitialFloatingSize[savedTabInfo.tabType] || DEFAULT_FLOAT_SIZE;
      } else {
        if (!layoutDefaulted.floatSize.width || layoutDefaulted.floatSize.width <= 0)
          layoutDefaulted.floatSize.width =
            tabInitialFloatingSize[savedTabInfo.tabType]?.width || DEFAULT_FLOAT_SIZE.width;

        if (!layoutDefaulted.floatSize.height || layoutDefaulted.floatSize.height <= 0)
          layoutDefaulted.floatSize.height =
            tabInitialFloatingSize[savedTabInfo.tabType]?.height || DEFAULT_FLOAT_SIZE.height;
      }

      break;
    }
    case 'panel':
      if (!layoutDefaulted.direction) layoutDefaulted.direction = DEFAULT_PANEL_DIRECTION;
      break;
    case 'tab':
    default:
    // do nothing
  }
  return layoutDefaulted;
}
