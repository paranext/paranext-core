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
 * Pins the cross-library DOM contract a drop from another window relies on: rc-tabs renders a tab
 * group's `.dock-tab` elements in `.dock-nav-list` in the order of `PanelData.tabs`, so the hovered
 * header's position finds its tab. An rc-dock or rc-tabs upgrade that changed that order would land
 * a dropped tab beside the wrong neighbour while the indicator shows the hovered one.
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
});
