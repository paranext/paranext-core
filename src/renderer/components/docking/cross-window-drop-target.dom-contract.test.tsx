// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { createRef } from 'react';
import DockLayout, { TabBase, TabData } from 'rc-dock';
import { hitTestCrossWindowDock } from './cross-window-drop-target.util';

vi.mock('../../../shared/services/logger.service');

const originalElementFromPoint = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');
afterEach(() => {
  cleanup();
  if (originalElementFromPoint)
    Object.defineProperty(document, 'elementFromPoint', originalElementFromPoint);
  else Reflect.deleteProperty(document, 'elementFromPoint');
});

// Module-scope so it is a stable reference across renders (react/jsx-no-bind); rc-dock calls it to
// materialize each saved tab. The title is the tab's id, so the rendered header names its tab.
function loadTab(tab: TabBase): TabData {
  return { id: tab.id, title: tab.id ?? 'tab', content: <div /> };
}

/**
 * Pins the cross-library DOM contracts a drop from another window relies on:
 *
 * - Rc-tabs renders a tab group's `.dock-tab` elements in `.dock-nav-list` in the order of
 *   `PanelData.tabs`, so the hovered header's position finds its tab. An rc-dock or rc-tabs upgrade
 *   that changed that order would land a dropped tab beside the wrong neighbour while the indicator
 *   shows the hovered one.
 * - Rc-dock renders each box as the direct parent element of its children, so the element N
 *   `parentElement` steps above a tab group is the box N levels above it in the layout data.
 */
describe('cross-window drop target rc-dock DOM contract', () => {
  it('maps every rendered tab header to its own tab, with the active tab not first', () => {
    const dockLayoutRef = createRef<DockLayout>();
    render(
      <DockLayout
        ref={dockLayoutRef}
        defaultLayout={{ dockbox: { mode: 'horizontal', children: [] } }}
        loadTab={loadTab}
        style={{ width: 1200, height: 800 }}
      />,
    );
    const dockLayout = dockLayoutRef.current;
    if (!dockLayout) throw new Error('DockLayout did not mount');
    act(() => {
      dockLayout.loadLayout({
        dockbox: {
          mode: 'horizontal',
          children: [
            {
              id: 'group',
              activeId: 'tab-c',
              tabs: [{ id: 'tab-a' }, { id: 'tab-b' }, { id: 'tab-c' }, { id: 'tab-d' }],
            },
          ],
        },
      });
    });

    const headers = [
      ...document.querySelectorAll<HTMLElement>(
        '.dock-panel[data-dockid="group"] .dock-nav-list .dock-tab',
      ),
    ];
    expect(headers).toHaveLength(4);
    const found = headers.map((header) => {
      const button = header.querySelector('.dock-tab-btn') ?? header;
      document.elementFromPoint = vi.fn().mockReturnValue(button);
      const hit = hitTestCrossWindowDock(dockLayout, { x: 1, y: 1 })?.hit;
      return [button.textContent, hit?.kind === 'tab' ? hit.tabId : undefined];
    });

    expect(found).toEqual([
      ['tab-a', 'tab-a'],
      ['tab-b', 'tab-b'],
      ['tab-c', 'tab-c'],
      ['tab-d', 'tab-d'],
    ]);
  });

  // A split with a depth draws its indicator over the element that many `parentElement` steps above
  // the tab group, as rc-dock's own `DockDropEdge` does. That holds only while rc-dock renders each
  // box as exactly one element wrapping its children; an extra wrapper would draw the indicator over
  // the wrong box.
  it('renders each box of the layout as the direct parent element of its children', () => {
    const dockLayoutRef = createRef<DockLayout>();
    render(
      <DockLayout
        ref={dockLayoutRef}
        defaultLayout={{ dockbox: { mode: 'horizontal', children: [] } }}
        loadTab={loadTab}
        style={{ width: 1200, height: 800 }}
      />,
    );
    const dockLayout = dockLayoutRef.current;
    if (!dockLayout) throw new Error('DockLayout did not mount');
    act(() => {
      dockLayout.loadLayout({
        dockbox: {
          mode: 'horizontal',
          children: [
            {
              id: 'outer',
              mode: 'vertical',
              children: [
                {
                  id: 'inner',
                  mode: 'horizontal',
                  children: [
                    { id: 'deep', tabs: [{ id: 'tab-deep' }] },
                    { id: 'beside', tabs: [{ id: 'tab-beside' }] },
                  ],
                },
                { id: 'below', tabs: [{ id: 'tab-below' }] },
              ],
            },
            { id: 'right', tabs: [{ id: 'tab-right' }] },
          ],
        },
      });
    });

    const tabGroup = dockLayout.find('deep');
    if (!tabGroup || !('tabs' in tabGroup))
      throw new Error('Tab group "deep" is not in the layout');
    const panelElement = document.querySelector<HTMLElement>('.dock-panel[data-dockid="deep"]');
    if (!panelElement) throw new Error('Tab group "deep" did not render');

    const boxIdsUp: (string | undefined)[] = [];
    for (let box = tabGroup.parent; box; box = box.parent) boxIdsUp.push(box.id);
    // inner, outer, and the dock box itself, which rc-dock gives an id of its own
    expect(boxIdsUp).toEqual(['inner', 'outer', expect.any(String)]);

    const elementsUp: { isBox: boolean; id: string | undefined }[] = [];
    let element: HTMLElement | undefined = panelElement;
    for (let level = 0; level < boxIdsUp.length; level += 1) {
      element = element?.parentElement ?? undefined;
      elementsUp.push({
        isBox: !!element?.classList.contains('dock-box'),
        id: element?.getAttribute('data-dockid') ?? undefined,
      });
    }
    expect(elementsUp).toEqual(boxIdsUp.map((id) => ({ isBox: true, id })));
  });
});
