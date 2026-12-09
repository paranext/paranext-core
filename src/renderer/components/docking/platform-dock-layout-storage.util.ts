// #region utility functions that deal with loading, saving, and adding webviews. This code should
// really be in `web-view.service.ts`, but that file cannot currently import renderer code as it is
// a shared file.
// TODO: please move these utility functions with #203

import DockLayout, { BoxData, FloatPosition, LayoutBase, PanelData, TabData } from 'rc-dock';

import { LogError } from '@shared/log-error.model';
import {
  DIRECTION_NEAR_TAB_OR_NEXT_GROUP,
  DIRECTION_NEXT_TAB,
  DIRECTION_NEXT_TAB_GROUP,
  DIRECTION_NEXT_TAB_OR_GROUP,
  DIRECTION_PREVIOUS_TAB,
  DIRECTION_PREVIOUS_TAB_OR_GROUP,
  DirectionFromTab,
  DirectionFromTabAdjacent,
  FloatLayout,
  Layout,
  LayoutInfo,
  PanelDirection,
  SavedTabInfo,
  TAB_TYPE_WEBVIEW,
  TabInfo,
  TabLoader,
  TabSaver,
  WebViewTabProps,
} from '@shared/models/docking-framework.model';
import { WebViewDefinition, WebViewDefinitionUpdateInfo } from '@shared/models/web-view.model';
import { getErrorMessage } from 'platform-bible-utils';
import { readDirection } from 'platform-bible-react/experimental';

import { DIALOGS } from '@renderer/components/dialogs';
import {
  TAB_TYPE_SETTINGS_TAB,
  loadSettingsTab,
} from '@renderer/components/settings-tabs/settings-tab.component';
import {
  loadWebViewTab,
  saveWebViewTab,
  updateWebViewTab,
} from '@renderer/components/web-view.component';
import {
  mergeUpdatablePropertiesIntoWebViewDefinitionIfChangesArePresent,
  saveTabInfoBase,
} from '@renderer/services/web-view.service-shard';

import { TAB_TYPE_BUTTONS, loadButtonsTab } from '@renderer/testing/test-buttons-panel.component';
import { TAB_TYPE_TEST, loadTestTab } from '@renderer/testing/test-panel.component';
import {
  isWindowAwaitingFirstActivation,
  noteTabAwaitingDocumentFocus,
} from '@renderer/services/window-activation.util';
import {
  TAB_TYPE_QUICK_VERSE_HERESY,
  loadQuickVerseHeresyTab,
} from '@renderer/testing/test-quick-verse-heresy-panel.component';
import { logger } from '@shared/services/logger.service';
import { Filter } from 'rc-dock/lib/Algorithm';

import { RCDockTabInfo, TabType, isPanel, isTab } from './docking-framework-internal.model';
import { ErrorTabData, TAB_TYPE_ERROR, createErrorTab, saveErrorTab } from './error-tab.component';
import {
  getFloatPosition,
  layoutDefaults,
  stepOffTakenFloatSpots,
} from './platform-dock-layout-positioning.util';
import { createRCDockTabFromTabInfo } from './platform-dock-tab.component';
import {
  DOCK_SPAN_TOLERANCE,
  DockAxis,
  DockSpan,
  getExtentInDock,
  getNewGroupExtent,
  getSpanInDock,
  getSpanOverlap,
} from './dock-layout-geometry.util';

/** Regex on the tab id for tab header elements made by rc-dock */
const TAB_HEADER_ID_REGEX = /rc-tabs-\d+-tab-(.+)/;

/** Tab loader functions for each Platform tab type */
let tabLoaderMap: Map<TabType, TabLoader>;
if (globalThis.isNoisyDevModeEnabled) {
  tabLoaderMap = new Map<TabType, TabLoader>([
    [TAB_TYPE_BUTTONS, loadButtonsTab],
    [TAB_TYPE_QUICK_VERSE_HERESY, loadQuickVerseHeresyTab],
    [TAB_TYPE_TEST, loadTestTab],
    [TAB_TYPE_WEBVIEW, loadWebViewTab],
    [TAB_TYPE_SETTINGS_TAB, loadSettingsTab],
    ...Object.entries(DIALOGS).map(
      ([dialogTabType, dialogDefinition]) =>
        // The default implementation of `loadDialog` uses `this`, so bind it to the definition
        [dialogTabType, dialogDefinition.loadDialog.bind(dialogDefinition)] as const,
    ),
  ]);
} else {
  tabLoaderMap = new Map<TabType, TabLoader>([
    [TAB_TYPE_BUTTONS, loadButtonsTab],
    [TAB_TYPE_WEBVIEW, loadWebViewTab],
    [TAB_TYPE_SETTINGS_TAB, loadSettingsTab],
    ...Object.entries(DIALOGS).map(
      ([dialogTabType, dialogDefinition]) =>
        // The default implementation of `loadDialog` uses `this`, so bind it to the definition
        [dialogTabType, dialogDefinition.loadDialog.bind(dialogDefinition)] as const,
    ),
  ]);
}

/** Tab saver functions for each Platform tab type that wants to override the default */
const tabSaverMap = new Map<TabType, TabSaver>([
  [TAB_TYPE_WEBVIEW, saveWebViewTab],
  [TAB_TYPE_ERROR, saveErrorTab],
  ...Object.entries(DIALOGS).map(
    ([dialogTabType, dialogDefinition]) =>
      // The default implementation of `saveDialog` uses `this`, so bind it to the definition
      [dialogTabType, dialogDefinition.saveDialog.bind(dialogDefinition)] as const,
  ),
]);

// #region tab storage
/**
 * Loads tab data from the specified saved tab information by running the tab loader provided by the
 * component file that registered this tab type
 *
 * @param savedTabInfo Data that is to be used to create the new tab (comes from rc-dock)
 * @returns Tab that holds all info needed to make an actual tab in the dock layout
 */
function loadSavedTabInfo(savedTabInfo: SavedTabInfo): TabInfo {
  const tabLoader = tabLoaderMap.get(savedTabInfo.tabType);
  if (!tabLoader) return createErrorTab(`No tab loader for tabType '${savedTabInfo.tabType}'`);

  // Call the creation method to let the extension method create the tab
  try {
    return tabLoader(savedTabInfo);
  } catch (e) {
    // If the tab couldn't be created, replace it with an error tab
    return createErrorTab(getErrorMessage(e));
  }
}

/**
 * Loads tab data from the specified saved tab information into an actual dock layout tab
 *
 * @param savedTabInfo Data that is to be used to create the new tab (comes from rc-dock)
 * @param shouldFlash If true, the tab info will be adjusted to start flashing when next rendered.
 *   Defaults to `false`.
 * @returns Live dock layout tab ready to use.
 */
export function loadTab(savedTabInfo: SavedTabInfo, shouldFlash = false): RCDockTabInfo {
  if (!savedTabInfo.id) throw new LogError('loadTab: "id" is missing.');

  // Load the tab from the saved tab info
  const tabInfo = loadSavedTabInfo(savedTabInfo);

  return createRCDockTabFromTabInfo(tabInfo, { shouldFlash });
}

/**
 * Converts the tab data into saved tab information by running the tab saver provided by the
 * component file that registered this tab type
 *
 * @param dockTabInfo The tab data to save
 * @returns Saved tab info ready to be saved into the layout
 */
export function saveTab(dockTabInfo: RCDockTabInfo): SavedTabInfo | undefined {
  // Remove the rc-dock properties that are not also in SavedTabInfo
  // We don't need to use the other properties, but we need to remove them
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { parent, group, closable, title, ...strippedTabInfo } = dockTabInfo;
  const tabInfo: TabInfo = strippedTabInfo;

  const tabSaver = tabSaverMap.get(tabInfo.tabType);

  return tabSaver ? tabSaver(tabInfo) : saveTabInfoBase(tabInfo);
}

// #endregion

// #region tab info retrieval

/**
 * Gets info for the tab with the specified ID
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param tabId The ID of the tab whose info to get
 * @param methodName Name of the method that is calling this - prints in thrown exceptions
 * @returns Info for the tab in question or `undefined` if tab is not found
 * @throws If the item found in the dock layout with the specified ID is not a tab
 */
export function getTabInfoById(
  dockLayout: DockLayout,
  tabId: string,
  methodName: string,
): RCDockTabInfo | undefined {
  const targetTab = dockLayout.find(tabId);

  // If we didn't find the webview, return undefined
  if (!targetTab) return undefined;

  if (!isTab(targetTab))
    throw new Error(
      `platform-dock-layout.component ${methodName} error: target tab with id '${
        targetTab.id
      }' is not a tab`,
    );

  // We know the tab in the dock layout is RCDockTabInfo because we set it to be that
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  return targetTab as RCDockTabInfo;
}

/**
 * Gets info for the tab that contains the specified DOM element
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param tabElement The DOM element in the tab whose info to get
 * @returns Info for the tab in question or `undefined` if tab is not found
 * @throws If found a tab id in the DOM but there was no corresponding tab info in the dock layout
 *   or the item with the id found was not a tab
 */
export function getTabInfoByElement(
  dockLayout: DockLayout,
  tabElement: Element,
): RCDockTabInfo | undefined {
  // Need to use `null` because it is returned from `element.parentElement`
  let currentElement: Element | null = tabElement;
  // Look for Tab ID in parents of the element
  // Unfortunately, this is heavily dependent on internal details of rc-dock
  // `dock-layout` class is on the highest div in the rc-dock dock layout component
  while (currentElement && !currentElement.classList.contains('dock-layout')) {
    let tabId: string | undefined;

    // If we clicked on the PlatformPanel (directly inside the tab contents)
    if (currentElement instanceof HTMLElement && currentElement.dataset.tabId)
      tabId = currentElement.dataset.tabId;

    // If clicked on tab header
    // rc-tabs-#-tab-${id} is the id for tab headers in rc-dock
    if (!tabId && TAB_HEADER_ID_REGEX.test(currentElement.id))
      [, tabId] = TAB_HEADER_ID_REGEX.exec(currentElement.id) ?? [];

    // If the element is in various misc places in the tab group area that don't get into a specific tab
    // (like if the user clicks empty space that doesn't capture focus, which goes up to the rc-dock dock-bar),
    // see which tab is focused in the tab group this element is in
    // `dock-panel` class and data-dockid attribute are on the tab group (rc-dock calls it panel)
    if (
      !tabId &&
      currentElement instanceof HTMLElement &&
      currentElement.classList.contains('dock-panel') &&
      currentElement.dataset.dockid
    ) {
      const panelData = dockLayout.find(currentElement.dataset.dockid);
      if (isPanel(panelData)) tabId = panelData.activeId;
    }

    if (tabId) {
      const tabInfo = getTabInfoById(dockLayout, tabId, 'getTabInfoByElement');
      if (tabInfo) return tabInfo;
      throw new Error(
        `getTabInfoByElement: Found tab ID ${tabId} in DOM, but there was no tab info`,
      );
    }

    // It's not this one. Go up
    currentElement = currentElement.parentElement;
  }

  // Didn't find a tab
  return undefined;
}

// #region getTabInfoByDirectionFromTab and its sub-functions

/**
 * Gets info for the tab in the specified tab group that is adjacent to the source tab in the
 * specified direction.
 *
 * @param sourceTabGroup Tab group in which to get to the adjacent tab
 * @param sourceTabId ID of the tab in the source tab group to go from to get to the adjacent tab
 * @param direction Direction to go from the source tab to get to the adjacent tab
 * @returns Info for adjacent tab in the correct direction or `undefined` if there is not an
 *   adjacent tab in this tab group that meets the specified criteria
 */
function getAdjacentTabInfoInDirectionWithinTabGroup(
  sourceTabGroup: PanelData,
  sourceTabId: string,
  direction: DirectionFromTabAdjacent,
): RCDockTabInfo | undefined {
  // Get the index of the current tab
  const sourceTabIndex = sourceTabGroup.tabs.findIndex((tab) => tab.id === sourceTabId);

  // Sanity check: the tab is not in the tab group we just got for the tab somehow. Please
  // investigate if actually ends up happening
  if (sourceTabIndex === -1)
    throw new Error(
      `getAdjacentTabInfoInDirectionWithinTabGroup: Tab with ID '${
        sourceTabId
      }' is not in the identified parent tab group with id ${
        sourceTabGroup.id
      }. This should not happen.`,
    );

  // Figure out the index of the tab we want to go to
  let destinationIndex = -1;
  if (direction === DIRECTION_NEAR_TAB_OR_NEXT_GROUP) {
    // One tab over forward or backward in the current tab group or forward a tab group depending on what is available
    if (sourceTabIndex < sourceTabGroup.tabs.length - 1)
      // There is a next tab in the current tab group, so go to it
      destinationIndex = sourceTabIndex + 1;
    else if (sourceTabIndex > 0)
      // There is a previous tab in the current tab group, so go to it
      destinationIndex = sourceTabIndex - 1;
  } else {
    // One tab over forward or backward in the current tab group
    const isForward = direction === DIRECTION_NEXT_TAB || direction === DIRECTION_NEXT_TAB_OR_GROUP;

    // Simply move forward or backward in the current group if there is a tab there
    if (
      (!isForward && sourceTabIndex > 0) ||
      (isForward && sourceTabIndex < sourceTabGroup.tabs.length - 1)
    ) {
      // Get the next or previous tab based on the direction
      destinationIndex = isForward ? sourceTabIndex + 1 : sourceTabIndex - 1;
    }
  }

  if (destinationIndex < 0) return undefined;

  // We know the tab in the dock layout is RCDockTabInfo because we set it to be that
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  return sourceTabGroup.tabs[destinationIndex] as RCDockTabInfo | undefined;
}

/**
 * Gets the starting (leftmost in LTR or rightmost in RTL) tab info in the next tab group from the
 * source tab.
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param sourceTabId ID of tab to go from to get to destination tab
 * @returns Starting (leftmost in LTR or rightmost in RTL) tab info in the next tab group or
 *   `undefined` if not found
 */
function getStartTabInfoInNextTabGroup(
  dockLayout: DockLayout,
  sourceTabId: string,
): RCDockTabInfo | undefined {
  // Iterate through all the tabs to find the next tab
  // Next tab might be the very first tab if source tab is last
  let firstTab: TabData | undefined;
  let hasPassedSourceTab = false;
  // We're filtering for only tabs, but the rc-dock types aren't sophisticated enough to understand
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  const nextTab = dockLayout.find(
    (tab) => {
      // Still have to check isTab because of a bug https://github.com/ticlo/rc-dock/pull/253
      if (!isTab(tab)) return false;

      // Record first tab in the layout
      if (!firstTab) firstTab = tab;

      // Return the next tab after the source tab
      if (hasPassedSourceTab) return true;

      if (tab.id === sourceTabId) hasPassedSourceTab = true;
      // Keep looking through the tabs
      return false;
    },
    // Iterate over every tab anywhere in the dock layout
    Filter.AnyTab,
  ) as TabData | undefined;

  // Return the tab we found or, if there was no next tab, the source tab is the last tab,
  // so return the first one
  // We know the tab in the dock layout is RCDockTabInfo because we set it to be that
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  return (nextTab ?? firstTab) as RCDockTabInfo;
}

/**
 * Gets the ending (rightmost in LTR or leftmost in RTL) tab info in the previous tab group from the
 * source tab.
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param sourceTabId ID of tab to go from to get to destination tab
 * @returns Ending (rightmost in LTR or leftmost in RTL) tab info in the previous tab group or
 *   `undefined` if not found
 */
function getEndTabInfoInPreviousTabGroup(
  dockLayout: DockLayout,
  sourceTabId: string,
): RCDockTabInfo | undefined {
  // Iterate through enough tabs to find the previous one
  // Keep track of last tab before the one we're iterating through. This will end up being the
  // final tab if the source tab is the first tab
  let previousTab: TabData | undefined;
  // Previous tab is the very last tab if source is first
  let isSourceTabFirst: boolean | undefined;
  dockLayout.find((tab) => {
    // Still have to check isTab because of a bug https://github.com/ticlo/rc-dock/pull/253
    if (!isTab(tab)) return false;

    if (isSourceTabFirst === undefined) isSourceTabFirst = tab.id === sourceTabId;

    // If we aren't trying to get the last tab and we hit our tab, previousTab should be set
    // properly, so return
    if (!isSourceTabFirst && tab.id === sourceTabId) return true;

    // Set this tab as the 'previous' one and keep going
    previousTab = tab;
    return false;
  }, Filter.AnyTab);

  // We know the tab in the dock layout is RCDockTabInfo because we set it to be that
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  return previousTab as RCDockTabInfo;
}

/**
 * Gets info for the active tab in the tab group to the left (in LTR) of the source tab group
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param sourceTabGroup Tab group to go from to get to the destination tab group
 * @returns Tab info for active tab in the previous tab group or `undefined` if not found
 */
function getActiveTabInfoInPreviousTabGroup(
  dockLayout: DockLayout,
  sourceTabGroup: PanelData,
): RCDockTabInfo | undefined {
  // Iterate through enough tab groups to find the previous one
  // Keep track of last tab group before the one we're iterating through. This will end up being the
  // final tab group if the source tab is in the first tab group
  let previousTabGroup: PanelData | undefined;
  // Previous tab group is the very last tab group if source is in the first tab group
  let isSourceTabGroupFirst: boolean | undefined;
  dockLayout.find((tabGroup) => {
    // Still have to check isPanel because of a bug https://github.com/ticlo/rc-dock/pull/253
    if (!isPanel(tabGroup)) return false;

    if (isSourceTabGroupFirst === undefined)
      isSourceTabGroupFirst = tabGroup.id === sourceTabGroup.id;

    // If we aren't trying to get the last tab group and we hit our tab group, previousTabGroup
    // should be set properly, so return
    if (!isSourceTabGroupFirst && tabGroup.id === sourceTabGroup.id) return true;

    // Set this tab as the 'previous' one and keep going
    previousTabGroup = tabGroup;
    return false;
  }, Filter.AnyPanel);

  // We know the tab in the dock layout is RCDockTabInfo because we set it to be that
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  return previousTabGroup?.tabs.find(
    (tab) => tab.id === previousTabGroup?.activeId,
  ) as RCDockTabInfo;
}

/**
 * Gets info for the active tab in the tab group to the right (in LTR) of the source tab group
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param sourceTabGroup Tab group to go from to get to the destination tab group
 * @returns Tab info for active tab in the next tab group or `undefined` if not found
 */
function getActiveTabInfoInNextTabGroup(
  dockLayout: DockLayout,
  sourceTabGroup: PanelData,
): RCDockTabInfo | undefined {
  // Iterate through all the tab groups to find the next tab group
  // Next tab group might be the very first tab group if source tab is in last tab group
  let firstTabGroup: PanelData | undefined;
  let hasPassedSourceTabGroup = false;
  // We're filtering for only tab groups (panels), but the rc-dock types aren't sophisticated enough to understand
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  const nextTabGroup = dockLayout.find(
    (tabGroup) => {
      // Still have to check isPanel because of a bug https://github.com/ticlo/rc-dock/pull/253
      if (!isPanel(tabGroup)) return false;

      // Record first tab group in the layout
      if (!firstTabGroup) firstTabGroup = tabGroup;

      // Return the next tab group after the source tab group
      if (hasPassedSourceTabGroup) return true;

      if (tabGroup.id === sourceTabGroup.id) hasPassedSourceTabGroup = true;
      // Keep looking through the tab groups
      return false;
    },
    // Iterate over every tab group anywhere in the dock layout
    Filter.AnyPanel,
  ) as PanelData | undefined;

  // Return the active tab in the tab group we found or, if there was no next tab group, the
  // source tab is in the last tab group, so return the active tab of the first tab group
  const destinationTabGroup = nextTabGroup ?? firstTabGroup;
  // We know the tab in the dock layout is RCDockTabInfo because we set it to be that
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  return destinationTabGroup?.tabs.find(
    (tab) => tab.id === destinationTabGroup.activeId,
  ) as RCDockTabInfo;
}

/**
 * Gets info for a tab in a direction from the source tab.
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param sourceTabId ID of tab to go from to get to destination tab
 * @param direction Direction to go from the source tab to get to the destination tab
 * @returns Info for the destination tab or `undefined` if source tab or destination tab is not
 *   found
 * @throws If the item found in the dock layout with the source tab ID is not a tab
 * @throws If the item found in the dock layout with the destination tab ID is not a tab
 */
export function getTabInfoByDirectionFromTab(
  dockLayout: DockLayout,
  sourceTabId: string,
  direction: DirectionFromTab,
): RCDockTabInfo | undefined {
  const sourceTabGroup = getTabGroupForTab(dockLayout, sourceTabId);

  if (!sourceTabGroup) return undefined;

  // Go forward or backward a tab
  if (
    direction === DIRECTION_NEXT_TAB ||
    direction === DIRECTION_PREVIOUS_TAB ||
    direction === DIRECTION_NEXT_TAB_OR_GROUP ||
    direction === DIRECTION_PREVIOUS_TAB_OR_GROUP ||
    direction === DIRECTION_NEAR_TAB_OR_NEXT_GROUP
  ) {
    // If there is another tab in this tab group in the right direction, go to it
    if (sourceTabGroup.tabs.length > 1) {
      const adjacentTab = getAdjacentTabInfoInDirectionWithinTabGroup(
        sourceTabGroup,
        sourceTabId,
        direction,
      );
      if (adjacentTab) return adjacentTab;
    }

    // Need to jump tab groups
    // Jump to left-most tab in next tab group
    if (direction === DIRECTION_NEXT_TAB) {
      return getStartTabInfoInNextTabGroup(dockLayout, sourceTabId);
    }
    // Jump to right-most tab in last tab group
    if (direction === DIRECTION_PREVIOUS_TAB) {
      return getEndTabInfoInPreviousTabGroup(dockLayout, sourceTabId);
    }
    // Jump to active tab in next tab group
    if (
      direction === DIRECTION_NEXT_TAB_OR_GROUP ||
      direction === DIRECTION_NEAR_TAB_OR_NEXT_GROUP
    ) {
      return getActiveTabInfoInNextTabGroup(dockLayout, sourceTabGroup);
    }
    // Jump to active tab in previous tab group
    // Don't need to check if (direction === DIRECTION_PREVIOUS_TAB_OR_GROUP) because that's the only option left
    return getActiveTabInfoInPreviousTabGroup(dockLayout, sourceTabGroup);
  }

  // One tab group over in either direction
  // Jump to active tab in next tab group
  if (direction === DIRECTION_NEXT_TAB_GROUP) {
    return getActiveTabInfoInNextTabGroup(dockLayout, sourceTabGroup);
  }
  // Jump to active tab in previous tab group
  // Don't need to check if (direction === DIRECTION_PREVIOUS_TAB_GROUP) because that's the only option left
  return getActiveTabInfoInPreviousTabGroup(dockLayout, sourceTabGroup);
}

// #endregion

// #endregion

// #region finding WebViews and getting their definitions
/**
 * Gets the WebView definition from a tab, asserting its type
 *
 * @param tabInfo The tab info to get the WebView definition from
 * @param methodName Name of the method that is calling this - prints in thrown exceptions
 * @returns The WebView definition from the tab
 * @throws If the tab is not a WebView tab
 */
function getWebViewDefinitionFromTab(
  tabInfo: RCDockTabInfo,
  methodName: string,
): WebViewDefinition {
  if (tabInfo.tabType !== TAB_TYPE_WEBVIEW)
    throw new Error(
      `platform-dock-layout.component ${methodName} error: target tab with id '${
        tabInfo.id
      }' is not a WebView tab`,
    );

  // Type assert the webview data in the web view tab
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  return tabInfo.data as WebViewDefinition;
}

/**
 * Gets the web view definition (data on the TabInfo) for the web view with the specified id
 *
 * @param webViewId The id of the WebView whose web view definition to get
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param methodName Name of the method that is calling this - prints in thrown exceptions
 * @returns `[targetTabInfo, targetTabWebViewData]`
 *
 *   - `targetTabInfo` - tab info for the tab containing the web view specified or `undefined` if not
 *       found
 *   - `targetTabWebViewData` - web view definition for the specified web view or `undefined` if not
 *       found
 *
 * @throws If the tab found with the specified webViewId is not a tab or is not a webview
 */
function getWebViewTabInfoById(
  webViewId: string,
  dockLayout: DockLayout,
  methodName: string,
): [RCDockTabInfo | undefined, WebViewDefinition | undefined] {
  const targetTabInfo = getTabInfoById(dockLayout, webViewId, methodName);

  // If we didn't find the webview, return nothing
  if (!targetTabInfo) return [undefined, undefined];

  const targetTabWebViewData = getWebViewDefinitionFromTab(targetTabInfo, methodName);

  return [targetTabInfo, targetTabWebViewData];
}

/**
 * Gets all WebView definitions for all currently open web view tabs in the dock layout
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @returns Array of WebView definitions for all open web view tabs
 */
export function getAllWebViewDefinitions(dockLayout: DockLayout): WebViewDefinition[] {
  const webViewDefinitions: WebViewDefinition[] = [];

  // Always return false from the callback so rc-dock visits every tab instead of stopping at the
  // first match. Filter.AnyTab is Tab|Docked|Floated|Windowed|Max, so the walk enters every box the
  // layout has — not only the docked and floating ones.
  dockLayout.find((item) => {
    // Still have to check isTab because of a bug https://github.com/ticlo/rc-dock/pull/253
    if (!isTab(item)) return false;
    // We know the tab in the dock layout is RCDockTabInfo because we set it to be that
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    const tabInfo = item as RCDockTabInfo;
    if (tabInfo.tabType !== TAB_TYPE_WEBVIEW) return false;
    webViewDefinitions.push(getWebViewDefinitionFromTab(tabInfo, 'getAllWebViewDefinitions'));
    return false;
  }, Filter.AnyTab);

  return webViewDefinitions;
}

/**
 * Counts every open tab in the dock layout, of any type — not only web views. A window can still
 * hold a dialog, an error tab, or any other non-web-view tab after its last web view is gone, so
 * whether a window is about to go empty is a question about every tab in it, not about its web
 * views specifically.
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @returns The number of tabs open anywhere in the layout, whatever its docking state
 */
export function getOpenTabCount(dockLayout: DockLayout): number {
  let tabCount = 0;

  // Always return false from the callback so rc-dock visits every tab instead of stopping at the
  // first match. Filter.AnyTab is Tab|Docked|Floated|Windowed|Max, so the walk enters every box
  // the layout has, not only the docked and floating ones.
  dockLayout.find((item) => {
    // Still have to check isTab because of a bug https://github.com/ticlo/rc-dock/pull/253
    if (isTab(item)) tabCount += 1;
    return false;
  }, Filter.AnyTab);

  return tabCount;
}

/**
 * Gets the WebView definition for the web view with the specified id
 *
 * @param webViewId The id of the WebView whose web view definition to get
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @returns WebView definition with the specified id or undefined if not found
 */
export function getWebViewDefinition(
  webViewId: string,
  dockLayout: DockLayout,
): WebViewDefinition | undefined {
  const [, targetTabWebViewData] = getWebViewTabInfoById(
    webViewId,
    dockLayout,
    'getWebViewDefinition',
  );

  return targetTabWebViewData;
}

/**
 * Find the WebViewDefinition of the first open web view whose `webViewType` matches the supplied
 * type.
 *
 * @param dockLayout The rc-dock dock layout React component ref
 * @param webViewType The web view type to search for
 * @param projectId Optionally limits the search to web views showing a given project
 * @returns The WebViewDefinition of a matching web view, or `undefined` if no web view of that type
 *   is open
 * @experimental The optional `projectId` filter is new; the rest of this function is
 *   long-established.
 */
export function findFirstWebViewDefinitionByType(
  dockLayout: DockLayout,
  webViewType: string,
  projectId?: string,
): WebViewDefinition | undefined {
  const found = dockLayout.find((item) => {
    // Still have to check isTab because of a bug https://github.com/ticlo/rc-dock/pull/253
    if (!isTab(item)) return false;

    // Only tabs carry web view data
    if (!('data' in item)) return false;
    // We know the tab in the dock layout is RCDockTabInfo because we set it to be that
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    const tabInfo = item as RCDockTabInfo;
    if (tabInfo.tabType !== TAB_TYPE_WEBVIEW) return false;

    const definitionCandidate = getWebViewDefinitionFromTab(
      tabInfo,
      'findFirstWebViewDefinitionByType',
    );
    if (definitionCandidate.webViewType !== webViewType) return false;
    if (projectId !== undefined && definitionCandidate.projectId !== projectId) return false;

    return true;
  }, Filter.AnyTab);

  if (!found || !isTab(found)) return undefined;

  // We know the tab in the dock layout is RCDockTabInfo because we set it to be that
  // Type assert the webview data in the web view tab
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  return getWebViewDefinitionFromTab(found as RCDockTabInfo, 'findFirstWebViewDefinitionByType2');
}

// #endregion

// #region updating tabs and web views

/**
 * Updates the tab with the specified id with the specified properties. No need to have all the tab
 * info; just specify the properties you want to update.
 *
 * WARNING: This does not work well with `tab.data` `WebViewDefinition` information. Use
 * `updateWebViewDefinition` for that instead
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param tabId ID of the tab to update
 * @param partialTabInfo Partial tab info to update. Any unspecified properties will stay the same
 * @param shouldBringToFront If true, the tab will flash, will be brought to the front, and will be
 *   unobscured by other tabs. Defaults to `false`
 * @returns Updated tab info or `undefined` if the tab was not found
 * @throws If the item found in the dock layout with the specified ID is not a tab
 */
export function updateTabPartial(
  dockLayout: DockLayout,
  tabId: string,
  partialTabInfo: Partial<TabInfo>,
  shouldBringToFront = false,
) {
  const targetTabInfo = getTabInfoById(dockLayout, tabId, 'updateTabPartial');

  // If we didn't find the webview, return nothing
  if (!targetTabInfo) return undefined;

  const updatedTabInfo = loadTab({ ...targetTabInfo, ...partialTabInfo }, shouldBringToFront);

  updateTab(dockLayout, updatedTabInfo, shouldBringToFront, updatedTabInfo.id);

  return updatedTabInfo;
}

/**
 * Updates the WebView with the specified ID with the specified properties
 *
 * @param webViewId The ID of the WebView to update
 * @param updateInfo Properties to update on the WebView. Any unspecified properties will stay the
 *   same. Note: `state` will be treated like any other property, meaning it will be overwritten
 *   completely if specified here and the object is referentially different from the current state
 *   object. It is not compared deeply (because we are working across contexts, where `deepEqual`
 *   doesn't always work well) or merged (so we can remove properties from `state`).
 * @param shouldBringToFront If true, the tab will be brought to the front and unobscured by other
 *   tabs
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @returns True if successfully found the WebView to update and actually updated any properties;
 *   false otherwise
 */
export function updateWebViewDefinition(
  webViewId: string,
  updateInfo: WebViewDefinitionUpdateInfo,
  shouldBringToFront: boolean,
  dockLayout: DockLayout,
  activateWithoutDocumentFocus?: boolean,
): boolean {
  const [targetTabInfo, targetTabWebViewData] = getWebViewTabInfoById(
    webViewId,
    dockLayout,
    'updateWebViewDefinition',
  );

  if (!targetTabInfo || !targetTabWebViewData) return false;

  // If there are no properties to update, don't update

  // Try to add the updatable properties according to `WebViewDefinitionUpdateInfo` to the tab's data
  const updatedWebViewData = mergeUpdatablePropertiesIntoWebViewDefinitionIfChangesArePresent(
    targetTabWebViewData,
    updateInfo,
  );

  // If there were no property updates, return false
  if (!updatedWebViewData && !shouldBringToFront) return false;

  const updatedTabData = createRCDockTabFromTabInfo(
    updateWebViewTab(targetTabInfo, updatedWebViewData ?? targetTabWebViewData),
    { shouldFlash: shouldBringToFront },
  );

  // Update existing tab
  updateTab(
    dockLayout,
    updatedTabData,
    shouldBringToFront,
    undefined,
    activateWithoutDocumentFocus,
  );

  // Only consider the WebView to have updated if its properties actually changed, not just if it was brought to front
  return !!updatedWebViewData;
}
// #endregion

// #region update layout

/**
 * Load a saved layout into the dock. Until we improve the separation between rc-dock and services
 * as mentioned in {@link LayoutInfo}, should actually pass in an rc-dock layout {@link LayoutBase}.
 *
 * @param dockLayout The rc-dock dock layout React component ref
 * @param layout Saved layout to apply, as previously persisted via `LayoutInfo`
 */
export function loadLayout(dockLayout: DockLayout, layout: LayoutInfo): void {
  // `LayoutInfo` is intentionally opaque in the shared model. rc-dock's `loadLayout` expects a
  // `LayoutBase`, and any layout that round-trips through `serialize`/`deserialize` from rc-dock
  // satisfies that shape.
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  dockLayout.loadLayout(layout as unknown as LayoutBase);
}

let previousTabId: string | undefined;
let previousFloatPosition: FloatPosition = { left: 0, top: 0, width: 0, height: 0 };

/** Find the previous tab if one was previously added or find the first tab otherwise */
export function findPreviousTab(dockLayout: DockLayout) {
  // If we have a previous tab, try to find it
  if (previousTabId !== undefined) {
    const previousTab = dockLayout.find(previousTabId);
    // If we found the previous tab, go with that
    if (previousTab) return previousTab;
  }
  // We don't have a previous tab or we didn't find the one we thought we had. Just find the first
  // available tab. Assert the more specific type.
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  return dockLayout.find((tabData) => isTab(tabData)) as TabData;
}

/**
 * Whether this dock holds the tab or tab group with the specified ID.
 *
 * `find` matches tabs and tab groups alike — docked, floating, windowed or maximized — so one
 * question answers for either kind of ID and for every kind of tab, not just WebView tabs.
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param tabOrTabGroupId ID of the tab or tab group to look for
 * @returns `true` if this dock holds it, `false` otherwise
 */
export function containsTab(dockLayout: DockLayout, tabOrTabGroupId: string): boolean {
  return !!dockLayout.find(tabOrTabGroupId);
}

/**
 * Sets an existing tab as the active tab in its tab group, makes sure it is unobscured by other
 * tabs, and sets the document focus in that tab
 *
 * If the tab is already the active tab in its tab group, it is more efficient to use
 * {@link revealTabGroupAndSetDocumentFocusToTab} instead
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param tabId ID of the tab to set active and focused
 * @param activateWithoutDocumentFocus If `true`, the tab is made active without taking document
 *   focus. Every mounted panel and every loaded web view asks to be focused, so this is reached
 *   without anyone deliberately asking for focus — see
 *   {@link revealTabGroupAndSetDocumentFocusToTab} for why that matters to a background window
 * @returns `true` if successfully found tab to update, `false` otherwise
 */
export function focusTab(
  dockLayout: DockLayout,
  tabId: string,
  activateWithoutDocumentFocus?: boolean,
): boolean {
  // Bring the tab to front of its tab group
  // `rc-dock` requires null here to mean "don't change the tab data"
  // eslint-disable-next-line no-null/no-null
  const didFindTab = dockLayout.updateTab(tabId, null, true);

  revealTabGroupAndSetDocumentFocusToTab(dockLayout, tabId, activateWithoutDocumentFocus);

  return didFindTab;
}

/**
 * Updates an existing tab, making sure it gets to the front and is unobscured by other tabs if
 * indicated
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param tabInfo Info for tab to update
 * @param shouldBringToFront If true, the tab will be brought to the front and unobscured by other
 *   tabs. Note: you must update the `tabInfo.flashTriggerTime` property before calling this in
 *   order to make the tab flash.
 * @param tabIdToReplace If specified, the tab with this ID will be replaced with the new tab
 * @param activateWithoutDocumentFocus If `true`, the tab is made active without taking document
 *   focus. See {@link revealTabGroupAndSetDocumentFocusToTab}
 * @returns `true` if successfully found tab to update, `false` otherwise
 */
function updateTab(
  dockLayout: DockLayout,
  tabInfo: RCDockTabInfo,
  shouldBringToFront: boolean,
  tabIdToReplace?: string,
  activateWithoutDocumentFocus?: boolean,
): boolean {
  const tabId = tabIdToReplace ?? tabInfo.id;

  const didFindTab = dockLayout.updateTab(tabId, tabInfo, shouldBringToFront);

  // Make sure the tab is unobscured and focus the tab
  if (shouldBringToFront)
    revealTabGroupAndSetDocumentFocusToTab(dockLayout, tabId, activateWithoutDocumentFocus);

  return didFindTab;
}

/**
 * Recursively finds a panel with the specified ID in the given panel hierarchy
 *
 * @param tabGroups Array of panels to search through
 * @param targetId The ID of the tab group to search for
 * @returns The panel with the matching ID, or undefined if not found
 */
function findTabGroupById(
  tabGroups: (PanelData | BoxData)[],
  targetId: string,
): PanelData | undefined {
  return tabGroups.reduce<PanelData | undefined>((foundTabGroup, tabGroup) => {
    if (foundTabGroup) return foundTabGroup;

    if (tabGroup.id === targetId && 'tabs' in tabGroup) {
      return tabGroup;
    }

    // If this tab group has children, search recursively
    if ('children' in tabGroup) {
      return findTabGroupById(tabGroup.children, targetId);
    }

    return undefined;
  }, undefined);
}

/**
 * The root box a tab group sits in: rc-dock's dock box, or its floating, window or maximized layer
 *
 * @param tabGroup The tab group to look from
 * @returns The root box, or `undefined` if the tab group is not in a layout
 */
function getRootBox(tabGroup: PanelData): BoxData | undefined {
  let rootBox = tabGroup.parent;
  while (rootBox?.parent) rootBox = rootBox.parent;
  return rootBox;
}

/**
 * Whether a tab group is in the docked area: whether its root box is the layout's dock box rather
 * than rc-dock's floating, window or maximized layer. Decided by identity, not by the root's
 * `mode`, since rc-dock never sets the dock box's mode and a saved layout may lack it.
 *
 * @param tabGroup The tab group to check
 * @param dockbox The dock box of the layout holding the tab group
 * @returns `true` if the tab group is in the docked area, `false` otherwise
 */
function isInDockedArea(tabGroup: PanelData, dockbox: BoxData): boolean {
  return getRootBox(tabGroup) === dockbox;
}

/** A panel direction that places a tab group against one side of another */
type PanelSideDirection = 'left' | 'right' | 'top' | 'bottom';

/**
 * Whether a panel direction places the new tab group against one side of the target's tab group, as
 * opposed to the tab-position and state directions rc-dock also accepts
 */
function isPanelSideDirection(direction: PanelDirection): direction is PanelSideDirection {
  return (
    direction === 'left' || direction === 'right' || direction === 'top' || direction === 'bottom'
  );
}

/** The rc-dock box mode that lays tab groups out along `direction`'s axis */
function getModeAlong(direction: PanelSideDirection): DockAxis {
  return direction === 'left' || direction === 'right' ? 'horizontal' : 'vertical';
}

/** The axis across `direction`, along which two tab groups facing each other share an edge */
function getAxisAcross(direction: PanelSideDirection): DockAxis {
  return direction === 'left' || direction === 'right' ? 'vertical' : 'horizontal';
}

/**
 * The tab group in `branch` that touches the edge `branch` shares with whatever lies before it in
 * `direction`, beside the source tab group: the group a new tab group arriving from that side would
 * sit against.
 *
 * In a box laid out along `direction`'s axis only the nearest child touches that edge. In a box
 * laid out across it every child does, and the one whose span across `direction` overlaps
 * `sourceSpan` most is used (the first one on a tie). A child that meets the source only at a
 * corner overlaps it by nothing, so it is never picked.
 *
 * @param branch The tab group or box lying in `direction` from the source tab group
 * @param direction The direction travelled from the source tab group to reach `branch`
 * @param sourceSpan The source tab group's span on the axis across `direction` (see
 *   {@link getSpanInDock})
 * @returns The tab group touching that edge beside the source, or `undefined` if `branch` holds
 *   none
 */
function getTabGroupFacing(
  branch: PanelData | BoxData,
  direction: PanelSideDirection,
  sourceSpan: DockSpan,
): PanelData | undefined {
  if (isPanel(branch)) return branch;
  if (branch.children.length === 0) return undefined;
  if (branch.mode === getModeAlong(direction)) {
    const isNearestChildLast = direction === 'left' || direction === 'top';
    return getTabGroupFacing(
      branch.children[isNearestChildLast ? branch.children.length - 1 : 0],
      direction,
      sourceSpan,
    );
  }
  const axisAcross = getAxisAcross(direction);
  const { child: mostOverlappingChild } = branch.children.reduce<{
    child: PanelData | BoxData | undefined;
    overlap: number;
  }>(
    (best, child) => {
      const overlap = getSpanOverlap(getSpanInDock(child, axisAcross), sourceSpan);
      return overlap > best.overlap + DOCK_SPAN_TOLERANCE ? { child, overlap } : best;
    },
    { child: undefined, overlap: 0 },
  );
  return mostOverlappingChild
    ? getTabGroupFacing(mostOverlappingChild, direction, sourceSpan)
    : undefined;
}

/**
 * Finds the docked tab group directly on the `direction` side of a docked tab group: the group a
 * new tab group created on that side would sit against.
 *
 * Walks up from `tabGroup` to the nearest box laid out along `direction`'s axis in which the branch
 * holding `tabGroup` has a sibling on that side. Boxes laid out across the axis, and boxes in which
 * that branch is already the last one on that side, are passed through. Within the sibling,
 * {@link getTabGroupFacing} picks the group touching the shared edge beside `tabGroup`.
 *
 * @param tabGroup The docked tab group to look from
 * @param direction The side to look on
 * @returns The adjacent tab group, or `undefined` if `tabGroup` is at that edge of the docked area
 */
function findAdjacentTabGroup(
  tabGroup: PanelData,
  direction: PanelSideDirection,
): PanelData | undefined {
  const mode = getModeAlong(direction);
  const step = direction === 'right' || direction === 'bottom' ? 1 : -1;
  const sourceSpan = getSpanInDock(tabGroup, getAxisAcross(direction));
  let branch: PanelData | BoxData = tabGroup;
  let box = tabGroup.parent;
  while (box) {
    const branchIndex = box.children.indexOf(branch);
    if (box.mode === mode && branchIndex >= 0) {
      const sibling = box.children[branchIndex + step];
      if (sibling) return getTabGroupFacing(sibling, direction, sourceSpan);
    }
    branch = box;
    box = box.parent;
  }
  return undefined;
}

/**
 * Whether `tabGroup` may take a new tab at all. Both of these must hold:
 *
 * - Its rc-dock `group` matches the new tab's. rc-dock's drag and drop never mixes groups, but
 *   `dockMove` does not check, so this must.
 * - It is not locked in place (`panelLock`). Simple mode's fixed columns are, and a tab added to one
 *   would become its active tab and hide the tab the column is there to show; in the model-text and
 *   editor columns, whose tab bar is hidden, that tab could not even be reached again.
 *
 * @param tabGroup The tab group the new tab would be added to
 * @param tab The new tab
 */
function canTabGroupTakeTab(tabGroup: PanelData, tab: RCDockTabInfo): boolean {
  return tabGroup.group === tab.group && !tabGroup.panelLock;
}

/**
 * Whether a new tab should be added to `adjacentTabGroup`, the tab group on the `direction` side of
 * `targetTabGroup`, rather than get a tab group of its own beside the target. All of these must
 * hold:
 *
 * - The group has tabs. A tab group with none is the stand-in rc-dock keeps where a maximized group
 *   will be restored, which would drop a tab added to it.
 * - It can take the tab at all (see {@link canTabGroupTakeTab}).
 * - It is at least as wide (as tall for `top` and `bottom`) as the tab group rc-dock would create
 *   beside the target, so joining never leaves the new tab less room than a group of its own.
 *
 * @param adjacentTabGroup The tab group found on the `direction` side of the target's tab group
 * @param targetTabGroup The docked tab group the new tab is opened beside
 * @param tab The new tab
 * @param direction The side of the target's tab group, as rc-dock lays it out
 * @returns `true` to add the tab to `adjacentTabGroup`, `false` to give it a group of its own
 */
function canJoinAdjacentTabGroup(
  adjacentTabGroup: PanelData,
  targetTabGroup: PanelData,
  tab: RCDockTabInfo,
  direction: PanelSideDirection,
): boolean {
  if (adjacentTabGroup.tabs.length === 0 || !canTabGroupTakeTab(adjacentTabGroup, tab))
    return false;
  const axis = getModeAlong(direction);
  return (
    getExtentInDock(adjacentTabGroup, axis) >=
    getNewGroupExtent(targetTabGroup, axis) - DOCK_SPAN_TOLERANCE
  );
}

/**
 * Mirrors `left` and `right` in a right-to-left UI. rc-dock lays the dock out left to right
 * whatever the UI direction, so a caller asking for a panel on the `right` (the reading-end side)
 * means rc-dock's left in a right-to-left UI. That holds only while nothing sets `dir` or
 * `direction: rtl` on the dock's ancestors: rc-dock's `.dock-hbox` is a plain flex row and would
 * mirror under them, which would make this swap flip twice. If the dock is ever mirrored by CSS,
 * remove the swap. `top`, `bottom` and the non-side directions pass through.
 *
 * @param direction The side a caller asked for, in reading order
 * @returns The side to hand rc-dock
 */
function resolvePanelDirection(direction: PanelDirection): PanelDirection {
  if (readDirection() !== 'rtl') return direction;
  if (direction === 'right') return 'left';
  if (direction === 'left') return 'right';
  return direction;
}

/**
 * The share of the dock box's own `size` that rc-dock gives a tab group it docks at the left or
 * right edge of a horizontal dock box (`dockPanelToBox`), shrinking that `size` to the rest
 */
const RC_DOCK_EDGE_GROUP_SHARE = 0.3;

/**
 * Moves a floating tab group sideways until it no longer covers the tab group holding `tabId`, just
 * docked at the `edge` side of the docked area. rc-dock draws its floating layer over the docked
 * area, so otherwise the new tab could open, and take focus, hidden under the floating group.
 *
 * The floating group keeps its id, tabs, active tab, top and height; it is narrowed only when the
 * docked area beside the new group is narrower than it. Nothing moves when the floating group does
 * not cover the new one, when the dock has no size yet (it has not been laid out), when the
 * floating group has no position yet, or when the new group fills the whole docked area and leaves
 * nowhere to move to. The moved group is a copy of the original object, because rc-dock's
 * `DockPanel` re-renders only for a new panel object (see the comment at the move).
 *
 * @param dockLayout The rc-dock dock layout React component ref
 * @param floatingTabGroupId Id of the floating tab group to move
 * @param tabId Id of the new tab, in the tab group just docked at the edge
 * @param edge The side of the docked area the new tab group was docked at, as rc-dock lays it out
 */
function moveFloatingTabGroupClear(
  dockLayout: DockLayout,
  floatingTabGroupId: string,
  tabId: string,
  edge: PanelDirection,
): void {
  const { width: layoutWidth, height: layoutHeight } = dockLayout.getLayoutSize();
  if (layoutWidth <= 0 || layoutHeight <= 0) return;
  const floatingTabGroup = dockLayout.find(floatingTabGroupId);
  const newTab = dockLayout.find(tabId);
  if (!isPanel(floatingTabGroup) || !isTab(newTab) || !newTab.parent) return;
  const { x, y, w, h } = floatingTabGroup;
  if (x === undefined || y === undefined || w === undefined || h === undefined) return;

  // The new tab group is a column of the dock box itself, so it spans the dock's full height.
  // Floating positions are pixels in the same space as `getLayoutSize`.
  const [start, end] = getSpanInDock(newTab.parent, 'horizontal');
  const newGroupLeft = start * layoutWidth;
  const newGroupRight = end * layoutWidth;
  const isCovering = x < newGroupRight && x + w > newGroupLeft && y < layoutHeight && y + h > 0;
  if (!isCovering) return;

  const isNewGroupAtLeftEdge = edge === 'left';
  const room = isNewGroupAtLeftEdge ? layoutWidth - newGroupRight : newGroupLeft;
  if (room <= 0) return;
  const width = Math.min(w, room);
  const left = isNewGroupAtLeftEdge ? newGroupRight : newGroupLeft - width;

  // rc-dock moves a floating tab group by writing the new position into the same object, and it
  // redraws a tab group only when it gets a different object, so the group would stay drawn where
  // it was. Moving a copy that takes its place gives rc-dock a new object to draw; the copy keeps
  // the id, so the group is updated in place rather than re-created.
  const floatbox = floatingTabGroup.parent;
  if (!floatbox) return;
  const movedTabGroup: PanelData = { ...floatingTabGroup };
  floatbox.children[floatbox.children.indexOf(floatingTabGroup)] = movedTabGroup;
  // Null required by the external API
  // eslint-disable-next-line no-null/no-null
  dockLayout.dockMove(movedTabGroup, null, 'float', { left, top: y, width, height: h });
}

/**
 * Docks a new tab as a tab group of its own at the reading-end edge of the docked area (right, or
 * left in a right-to-left UI), for a target tab group that is not docked.
 *
 * - The new tab group is as wide as the average tab group at the top level of a horizontal dock box.
 *   rc-dock sizes it as a share of the dock box's own `size` (see {@link RC_DOCK_EDGE_GROUP_SHARE}),
 *   which nothing on screen follows: it has no effect on what is drawn and divider drags never
 *   update it, so the group could arrive as a sliver, and each further open would add a narrower
 *   one. Setting it just before the move is the same kind of write rc-dock makes to it during the
 *   move. A dock box laid out top to bottom needs nothing: rc-dock puts it beside the new group at
 *   70% and 30%.
 * - A floating target that covers the new group is moved aside (see
 *   {@link moveFloatingTabGroupClear}). A maximized target needs nothing: bringing the new tab to
 *   the front un-maximizes it.
 *
 * @param dockLayout The rc-dock dock layout React component ref
 * @param tab The new tab
 * @param dockbox The layout's dock box
 * @param targetTabGroup The tab group the tab was asked to open beside, which is not docked
 */
function dockAtReadingEndEdge(
  dockLayout: DockLayout,
  tab: RCDockTabInfo,
  dockbox: BoxData,
  targetTabGroup: PanelData,
): void {
  const edge = resolvePanelDirection('right');
  const floatingTabGroupId =
    getRootBox(targetTabGroup) === dockLayout.getLayout().floatbox ? targetTabGroup.id : undefined;

  if (dockbox.mode === 'horizontal' && dockbox.children.length > 0) {
    const totalSize = dockbox.children.reduce((total, child) => total + (child.size ?? 0), 0);
    if (totalSize > 0)
      dockbox.size = totalSize / dockbox.children.length / RC_DOCK_EDGE_GROUP_SHARE;
  }
  dockLayout.dockMove(tab, dockbox, edge);

  if (floatingTabGroupId !== undefined)
    moveFloatingTabGroupClear(dockLayout, floatingTabGroupId, tab.id, edge);
}

/** A panel direction that places the new tab in the target's own tab group, beside the target tab */
type TabPositionDirection = 'before-tab' | 'after-tab';

function isTabPositionDirection(direction: PanelDirection): direction is TabPositionDirection {
  return direction === 'before-tab' || direction === 'after-tab';
}

/**
 * The side of the target's tab group, in reading order, that a tab position falls back to when the
 * new tab cannot join the target's group. Other directions pass through.
 */
function toSideDirection(direction: PanelDirection): PanelDirection {
  if (direction === 'before-tab') return 'left';
  if (direction === 'after-tab') return 'right';
  return direction;
}

/**
 * Adds a new tab beside `targetTab` or beside the tab group holding it.
 *
 * - `before-tab` and `after-tab` put the new tab in the target's own tab group, just before or after
 *   the target tab, wherever that group is. A group that cannot take the tab (see
 *   {@link canTabGroupTakeTab}) gets it beside the group instead, as `left` would for `before-tab`,
 *   or `right` for `after-tab`.
 * - For a side, a target tab group that is not in the docked area (it is in rc-dock's floating,
 *   maximized or window layer) gets the new tab as a tab group of its own at the reading-end edge
 *   of the docked area, whichever side was asked for (see {@link dockAtReadingEndEdge}). rc-dock
 *   would otherwise wrap both groups in a new box inside that layer. Those layers draw only the tab
 *   groups directly inside them, so both groups would disappear while their tabs stayed open.
 * - For a side, a docked target whose `direction` side holds a tab group that can take the tab (see
 *   {@link findAdjacentTabGroup} and {@link canJoinAdjacentTabGroup}) gets the new tab added to that
 *   group as its active tab, rather than a new group squeezed in between. Otherwise the new tab
 *   gets a tab group of its own beside the target's.
 * - `left` and `right` are mirrored in a right-to-left UI (see {@link resolvePanelDirection}).
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param tab The new tab to add
 * @param targetTab The tab to place the new tab beside. If it is not a tab in a tab group, the new
 *   tab is placed against the docked area as a whole
 * @param direction Where to place the new tab, in reading order: a side of the target's tab group,
 *   or a position beside the target tab
 */
function addTabAsPanel(
  dockLayout: DockLayout,
  tab: RCDockTabInfo,
  targetTab: PanelData | TabData | BoxData | undefined,
  direction: PanelDirection,
): void {
  const { dockbox } = dockLayout.getLayout();
  const targetTabGroup =
    isTab(targetTab) && isPanel(targetTab.parent) ? targetTab.parent : undefined;

  if (
    isTabPositionDirection(direction) &&
    isTab(targetTab) &&
    targetTabGroup &&
    canTabGroupTakeTab(targetTabGroup, tab)
  ) {
    dockLayout.dockMove(tab, targetTab, direction);
    return;
  }

  const resolvedDirection = resolvePanelDirection(toSideDirection(direction));

  if (!targetTabGroup) {
    dockLayout.dockMove(tab, dockbox, resolvedDirection);
    return;
  }

  if (!isInDockedArea(targetTabGroup, dockbox)) {
    dockAtReadingEndEdge(dockLayout, tab, dockbox, targetTabGroup);
    return;
  }

  if (isPanelSideDirection(resolvedDirection)) {
    const adjacentTabGroup = findAdjacentTabGroup(targetTabGroup, resolvedDirection);
    if (
      adjacentTabGroup &&
      canJoinAdjacentTabGroup(adjacentTabGroup, targetTabGroup, tab, resolvedDirection)
    ) {
      dockLayout.dockMove(tab, adjacentTabGroup, 'middle');
      return;
    }
  }

  dockLayout.dockMove(tab, targetTabGroup, resolvedDirection);
}

/**
 * Add or update a tab in the layout
 *
 * @param savedTabInfo Info for tab to add or update
 * @param layout Information about where to put a new tab
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param shouldBringToFront If true, the tab will be brought to the front and unobscured by other
 *   tabs
 * @returns If tab added, final layout used to display the new tab. If existing tab updated,
 *   `undefined`
 */
export function addTabToDock(
  savedTabInfo: SavedTabInfo,
  layout: Layout,
  shouldBringToFront: boolean,
  dockLayout: DockLayout,
  activateWithoutDocumentFocus?: boolean,
): Layout | undefined {
  const tab = loadTab(savedTabInfo, shouldBringToFront);
  let targetTab = dockLayout.find(tab.id);

  // Update existing tab
  if (targetTab) {
    if (!isTab(targetTab))
      throw new LogError(
        `addTabToDock: target tab with id '${targetTab.id}' is not a tab. This should not happen.`,
      );

    updateTab(dockLayout, tab, shouldBringToFront, undefined, activateWithoutDocumentFocus);
    previousTabId = tab.id;

    // We did not add a tab, so return undefined to indicate that
    return undefined;
  }

  // Figure out layout defaults for this tab
  const updatedLayout = layoutDefaults(layout, savedTabInfo);
  // Keep track of whether we already focused the tab
  let didFocusTab = false;

  // Add new tab
  switch (updatedLayout.type) {
    case 'tab': {
      const dockLayoutDockBoxChildren = dockLayout.getLayout().dockbox.children;
      const dockLayoutFloatBoxChildren = dockLayout.getLayout().floatbox?.children;

      if (updatedLayout.parentTabGroupId) {
        const targetTabGroup = findTabGroupById(
          dockLayoutDockBoxChildren.concat(dockLayoutFloatBoxChildren ?? []),
          updatedLayout.parentTabGroupId,
        );
        if (targetTabGroup) {
          dockLayout.dockMove(tab, targetTabGroup, 'middle');

          previousTabId = tab.id;
          break;
        }
        // Placing the tab as if no group had been named keeps the user's command producing a tab,
        // which refusing the whole add does not — the same trade-off the `panel` case below makes.
        // Saying so is what keeps a tab that landed somewhere else from looking like a placement
        // the caller asked for.
        logger.warn(
          `When adding a tab, parent tab group '${updatedLayout.parentTabGroupId}' is not in this window. Adding the tab without it.`,
        );
      }

      const isDockBoxEmpty =
        dockLayoutDockBoxChildren.length === 1 &&
        'tabs' in dockLayoutDockBoxChildren[0] &&
        dockLayoutDockBoxChildren[0].tabs.length === 0;

      targetTab = isDockBoxEmpty ? undefined : findPreviousTab(dockLayout);

      if (targetTab) {
        if (previousTabId === undefined && targetTab.parent)
          // The target tab is the first found tab, so just add this as a new panel on top.
          dockLayout.dockMove(tab, targetTab.parent, 'top');
        // The target tab is a previously added tab, so add this as a tab next to it
        else dockLayout.dockMove(tab, targetTab, 'after-tab');
      }
      // Didn't find any tabs. Add as a new tab
      else {
        const target = dockLayout.find(() => true);
        if (!target) throw new LogError('No target found to add the tab to');

        dockLayout.dockMove(tab, target, 'middle');
      }
      previousTabId = tab.id;
      break;
    }
    case 'float': {
      const floatPosition = getFloatPosition(
        updatedLayout,
        previousFloatPosition,
        dockLayout.getLayoutSize(),
      );

      if (!updatedLayout.position || updatedLayout.position === 'cascade')
        // Update the previous float position so the next cascading float layout will appear after it
        previousFloatPosition = floatPosition;

      // Null required by the external API
      // eslint-disable-next-line no-null/no-null
      dockLayout.dockMove(tab, null, 'float', floatPosition);
      break;
    }
    case 'panel':
      if (updatedLayout.targetTabId !== undefined) {
        // Look for a specific tab
        targetTab = dockLayout.find(updatedLayout.targetTabId);
        // Every caller that names a target tab today goes through the WebView service router, which
        // sends the open to whichever window holds that tab — so a target missing here is a target
        // no window claimed: it closed, or the caller is holding an id it read a while ago.
        // Alternatively, a caller may explicitly specify targetWindowId to route the panel to a
        // particular window where the target tab is not present.
        // Placing the panel as if no target had been asked for keeps the user's command producing a
        // tab, which refusing the whole add does not; the same fall-through already covers a `tab`
        // layout whose `parentTabGroupId` is not here. A caller that reached this function without
        // going through the router gets the same placement rather than an error, so a wrong id
        // shows up as a tab in an odd spot and a log line rather than as nothing at all.
        if (!isTab(targetTab)) {
          logger.warn(
            `When adding a panel, target tab '${updatedLayout.targetTabId}' is not in this window. Adding the panel without it.`,
          );
          targetTab = findPreviousTab(dockLayout);
        }
      }
      // Didn't ask for a specific tab, so just get the previous tab and go from there
      else targetTab = findPreviousTab(dockLayout);

      addTabAsPanel(
        dockLayout,
        tab,
        targetTab,
        // Defaults are added in `layoutDefaults`.
        // eslint-disable-next-line no-type-assertion/no-type-assertion
        updatedLayout.direction!,
      );
      break;

    case 'replace-tab':
      if (!updatedLayout.targetTabId) {
        throw new LogError(`When replacing a tab, targetTabId must be specified`);
      }
      if (
        updateTab(
          dockLayout,
          tab,
          shouldBringToFront,
          updatedLayout.targetTabId,
          activateWithoutDocumentFocus,
        )
      )
        didFocusTab = true;
      else
        throw new LogError(
          `Replacing tab failed: target tab with id ${
            updatedLayout.targetTabId
          } not found when attempting to replace it with tab ${tab.id}`,
        );

      break;

    case 'window':
      // The main-process router intercepts window layouts and rewrites them as tab opens routed
      // to the window it created, so one arriving here means the routing contract broke
      throw new LogError(
        `addTabToDock received a 'window' layout; these are handled by the main process`,
      );

    default: {
      // Compile-time exhaustiveness: adding a Layout member without a case above makes this
      // assignment a type error instead of a runtime throw
      const unhandledLayout: never = updatedLayout;
      throw new LogError(`Unknown layout: ${JSON.stringify(unhandledLayout)}`);
    }
  }

  if (shouldBringToFront && !didFocusTab)
    revealTabGroupAndSetDocumentFocusToTab(dockLayout, tab.id, activateWithoutDocumentFocus);

  // If there was an error loading the tab, we create an error tab. But we also want to throw here
  // so people know there was a problem.
  // TODO: Do we really want to create an error tab in the first place? Or maybe that should only
  // happen on startup
  if (tab.tabType === TAB_TYPE_ERROR)
    throw new LogError(
      // Assert the more specific type.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      `Dock Layout created an error tab: ${(tab.data as ErrorTabData)?.errorMessage}`,
    );

  return updatedLayout;
}

/**
 * Add or update a webview in the layout
 *
 * @param webView Web view to add or update
 * @param layout Information about where to put a new webview
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param shouldBringToFront If true, the tab will be brought to the front and unobscured by other
 *   tabs
 * @returns If WebView added, final layout used to display the new webView. If existing webView
 *   updated, `undefined`
 */
export function addWebViewToDock(
  webView: WebViewTabProps,
  layout: Layout,
  shouldBringToFront: boolean,
  dockLayout: DockLayout,
  activateWithoutDocumentFocus?: boolean,
): Layout | undefined {
  const tabId = webView.id;
  if (!tabId)
    throw new Error(
      `platform-dock-layout error: WebView of type ${webView.webViewType} has no id!`,
    );
  return addTabToDock(
    { id: tabId, tabType: TAB_TYPE_WEBVIEW, data: webView },
    layout,
    shouldBringToFront,
    dockLayout,
    activateWithoutDocumentFocus,
  );
}

/**
 * Brings a tab group to front, makes sure it is unobscured by other tabs, and sets the document
 * focus to the specified tab in that tab group.
 *
 * WARNING: Does NOT set the tab as active in its tab group. The tab should already be the active
 * tab in its tab group before running this. Call {@link focusTab} instead if you want to set the tab
 * as the active tab in its tab group and do all this as well.
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param tabId ID of tab in the tab group to reveal
 * @param activateWithoutDocumentFocus If `true`, the tab group is revealed and the tab is made
 *   active, but document focus is left where it is. Focusing a tab focuses its web view's iframe,
 *   and a `focus()` inside a window that does not hold OS focus sets that document's active element
 *   without activating the window — latently, until the window is next activated. Left alone,
 *   whichever tab's content calls `focus()` last would claim that latent focus and decide who owns
 *   the caret once a window opened deliberately in the background is finally raised. Left
 *   unspecified, this defaults to whether this window is still awaiting its first activation, so a
 *   door into the dock that does not know this parameter exists still gets the right answer instead
 *   of unconditionally taking focus.
 */
function revealTabGroupAndSetDocumentFocusToTab(
  dockLayout: DockLayout,
  tabId: string,
  activateWithoutDocumentFocus?: boolean,
): void {
  unmaximizeAnyMaximizedTabGroup(dockLayout, tabId);
  bringFloatingTabGroupToFront(dockLayout, tabId);
  if (activateWithoutDocumentFocus ?? isWindowAwaitingFirstActivation())
    noteTabAwaitingDocumentFocus(tabId);
  else setDocumentFocusToTab(dockLayout, tabId);
}

/**
 * Unmaximizes any maximized tab group in the layout unless it contains the given tab. If no tab
 * groups are maximized, this does nothing.
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param tabId The ID of the tab to search for as a child of the maximized panel.
 */
function unmaximizeAnyMaximizedTabGroup(dockLayout: DockLayout, tabId?: string): void {
  // According to the docs, if there is a child of maxbox, then the type is always PanelData
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  const maximizedTabGroup = dockLayout.getLayout().maxbox?.children?.[0] as PanelData | undefined;
  if (!maximizedTabGroup) return;

  // Look for the given tab in the maximized tab group
  if (tabId) {
    let tabData = dockLayout.find(tabId);
    while (tabData && tabData.parent !== maximizedTabGroup) {
      tabData = tabData.parent;
    }
    if (tabData?.parent === maximizedTabGroup) return;
  }

  // Setting "maximize" as the "direction" of a maximized tab group causes it to unmaximize
  // Null is required by the API
  // eslint-disable-next-line no-null/no-null
  dockLayout.dockMove(maximizedTabGroup, null, 'maximize');
}

/**
 * Get the tab group (panel) that contains the tab with the specified ID.
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param tabId ID of the tab whose parent tab group to get
 * @returns Tab group for tab with the specified ID or `undefined` if not found
 * @throws If the item found in the dock layout with the specified ID is not a tab
 */
function getTabGroupForTab(dockLayout: DockLayout, tabId: string): PanelData | undefined {
  let tabData = getTabInfoById(dockLayout, tabId, 'getTabGroupForTab');
  let tabGroupData: PanelData | undefined;
  while (!tabGroupData && tabData) {
    // If the tab's parent is a panel, we found the tab group
    if (tabData.parent && isPanel(tabData.parent)) tabGroupData = tabData.parent;
    // Otherwise, keep looking up the parent chain
    else tabData = tabData.parent;
  }
  return tabGroupData;
}

/**
 * Brings the floating tab group containing the tab with the specified tab ID to the front of the
 * layout. If there is no floating tab group with the specified ID, this does nothing.
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param tabId The ID of the WebView whose floating tab group to bring to the front
 */
function bringFloatingTabGroupToFront(dockLayout: DockLayout, tabId: string): void {
  const tabGroupData = getTabGroupForTab(dockLayout, tabId);

  // Bring the floating tab group to the front
  // Null is required by the API
  // eslint-disable-next-line no-null/no-null
  if (!!tabGroupData && tabGroupData.z) dockLayout.dockMove(tabGroupData, null, 'front');
}

/**
 * Sets the focus of this window's `document` to the contents of the specified tab
 *
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @param tabId ID of the tab to focus
 */
function setDocumentFocusToTab(dockLayout: DockLayout, tabId: string) {
  // ENHANCEMENT: Track the last selected element in various tabs and restore focus to it. Currently
  // only WebViews support this
  const tabInfo = getTabInfoById(dockLayout, tabId, 'setDocumentFocusToTab');
  if (!tabInfo) return;

  let didFocusWebView = false;

  // Select the WebView iframe if one exists. Must do this then select the last focused element
  // inside it if available
  const webViewIframe = document.querySelector(`[data-web-view-id='${tabId}']`);
  if (webViewIframe instanceof HTMLIFrameElement) {
    if (!webViewIframe.contentWindow) {
      webViewIframe.focus();
      // Not sure in what contexts it wouldn't have a contentWindow, so just warn for now
      logger.warn(
        `setDocumentFocusToTab: WebView with id '${
          tabId
        }' does not have a contentWindow for some reason. Focusing the iframe instead. Please investigate`,
      );
    } else webViewIframe.contentWindow.focus();
    didFocusWebView = true;
  }

  // Try to select the last focused element in the tab
  if (tabInfo.lastFocusedElement) {
    // If the last focused element is a valid HTMLElement, focus it
    // Checking with 'focus' in because this may be across realms in the iframe
    if ('focus' in tabInfo.lastFocusedElement) {
      const elementToFocus = tabInfo.lastFocusedElement;
      // If we're refocusing an element in a WebView, we must wait until the WebView is visible before
      // focusing the element. Otherwise, the focus will just be on the body
      // TODO: Make this work for normal tabs if it doesn't already work
      if (webViewIframe && !webViewIframe.checkVisibility()) {
        const webViewVisibilityObserver = new IntersectionObserver(
          () => {
            elementToFocus.focus();
            webViewVisibilityObserver.disconnect();
          },
          {
            root: document.documentElement,
          },
        );
        webViewVisibilityObserver.observe(webViewIframe);

        return;
      }

      // If the tab is already visible, focus the element
      elementToFocus.focus();

      return;
    }
    // If it is not an HTMLElement, just log it
    logger.warn(
      `setDocumentFocusToTab: lastFocusedElement for tab '${
        tabId
      }' exists but does not have 'focus' for some reason. Cannot focus it. Please investigate`,
    );
  }

  // Already dealt with the WebView. Don't want to focus the tab
  if (didFocusWebView) return;

  // It isn't a WebView and doesn't have a lastFocusedElement, so select the first child of the
  // platform panel instead
  const tabPlatformPanel = document.querySelector(`[data-tab-id='${tabId}']`);
  if (!tabPlatformPanel) return;

  const tabPlatformPanelFirstChild = tabPlatformPanel.children.item(0);

  let elementToFocus: HTMLElement;

  // Get the first child or just the platform panel if we can't find an eligible child
  if (tabPlatformPanelFirstChild instanceof HTMLElement) {
    elementToFocus = tabPlatformPanelFirstChild;
  } else if (tabPlatformPanel instanceof HTMLElement) {
    elementToFocus = tabPlatformPanel;
  } else return;

  // If the element is not focusable, set it to be focusable temporarily so the focusin event will fire
  const elementToFocusTabIndexOriginal = elementToFocus.tabIndex;
  if (elementToFocusTabIndexOriginal === -1) elementToFocus.tabIndex = 0;
  elementToFocus.focus();
  if (elementToFocusTabIndexOriginal === -1)
    elementToFocus.tabIndex = elementToFocusTabIndexOriginal;
}

/** Where "Float tab" puts a tab: centered, as large as the docked area allows up to 800 x 600 */
const FLOAT_TAB_LAYOUT: FloatLayout = {
  type: 'float',
  position: 'center',
  floatSize: { width: 800, height: 600 },
};

/**
 * Where the floating tab groups in the dock sit now, leaving out the one floating `tabId` would
 * remove: a group whose only tab it is
 */
function floatSpotsOtherThan(
  dockLayout: DockLayout,
  tabId: string,
): { left: number; top: number }[] {
  return (dockLayout.getLayout().floatbox?.children ?? [])
    .filter(isPanel)
    .filter((panel) => !(panel.tabs.length === 1 && panel.tabs[0].id === tabId))
    .flatMap(({ x, y }) => (x === undefined || y === undefined ? [] : [{ left: x, top: y }]));
}

/**
 * Floats the tab with the specified ID.
 *
 * The float opens centered and as large as the docked area allows, up to 800 x 600. When a floating
 * tab group already sits exactly there, as after "Float tab" on another tab, it opens a cascade
 * step down and to the right instead (further while that spot is taken too), so it does not cover
 * that group's tab header. Where the floats sit is read from the layout as it is now, so a group
 * the user has moved away no longer counts. It does not change where the next cascaded float
 * opens.
 *
 * @param tabId The ID of the tab to float
 * @param dockLayout The rc-dock dock layout React component ref. Used to perform operations on the
 *   layout
 * @throws If the tab is not found or is not a tab
 */
export function floatTabById(tabId: string, dockLayout: DockLayout): void {
  const targetTab = getTabInfoById(dockLayout, tabId, 'floatTabById');

  if (!targetTab) {
    throw new Error(`floatTabById: Tab with id '${tabId}' not found`);
  }

  // Centered, positioned and limited in size the way any other float opens, so a docked area
  // shorter or narrower than the requested size still gets a float whose tab header is in reach.
  // A centered float ignores the previous float's position, and opening it does not move where
  // the next cascaded float goes.
  const layoutSize = dockLayout.getLayoutSize();
  const floatPosition = stepOffTakenFloatSpots(
    getFloatPosition(FLOAT_TAB_LAYOUT, previousFloatPosition, layoutSize),
    floatSpotsOtherThan(dockLayout, tabId),
    layoutSize,
  );

  // Float the tab using rc-dock's dockMove function
  // Null required by the external API
  // eslint-disable-next-line no-null/no-null
  dockLayout.dockMove(targetTab, null, 'float', floatPosition);
}

// #endregion
