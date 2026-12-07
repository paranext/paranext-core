// Imports both of rc-dock's builds on purpose: webpack bundles `es/` (`module`) and vitest resolves
// `rc-dock` to `lib/` (`main`), and patches/rc-dock+3.3.2.patch has to carry the `tabNavList` hunk
// in each.
import { ComponentType, isValidElement } from 'react';
import { DockTabs as EsDockTabs } from 'rc-dock/es/DockTabs';
import { DockTabs as LibDockTabs } from 'rc-dock/lib/DockTabs';
import { DockContext, TabGroup } from 'rc-dock';
import { describe, expect, it } from 'vitest';
import { createDockContext, createPanel } from './__tests__/rc-dock.test-utils';

type DockTabsClass = typeof EsDockTabs;

function RcTabsNavList() {
  return undefined;
}

function GroupNavList() {
  return undefined;
}

/**
 * Calls `renderTabBar` the way rc-tabs does — with its own tab-list component — on a `DockTabs` of
 * the given build whose group is `group`, and returns the tab-list component it hands
 * `DockTabBar`.
 */
function getRenderedTabNavList(DockTabs: DockTabsClass, group: TabGroup): unknown {
  const panelData = createPanel();
  panelData.parent = { id: 'box', mode: 'horizontal', children: [panelData], size: 200 };
  const dockTabs = new DockTabs({
    panelData,
    onPanelDragStart: () => {},
    onPanelDragMove: () => {},
    onPanelDragEnd: () => {},
  });
  const context: DockContext = createDockContext({ getGroup: () => group });
  Object.assign(dockTabs, { context });
  const element = dockTabs.renderTabBar({}, RcTabsNavList);
  if (!isValidElement<{ TabNavList: ComponentType }>(element))
    throw new Error('renderTabBar did not return an element');
  return element.props.TabNavList;
}

describe.each([
  ['es', EsDockTabs],
  ['lib', LibDockTabs],
])('patched rc-dock %s build: a tab group can supply its tab list', (_build, DockTabs) => {
  it("uses the group's tabNavList in place of rc-tabs' own", () => {
    expect(getRenderedTabNavList(DockTabs, { tabNavList: GroupNavList })).toBe(GroupNavList);
  });

  it("keeps rc-tabs' tab list for a group that sets none", () => {
    expect(getRenderedTabNavList(DockTabs, {})).toBe(RcTabsNavList);
  });
});
