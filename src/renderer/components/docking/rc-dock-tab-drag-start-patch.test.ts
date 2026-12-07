// Imports both of rc-dock's builds on purpose: webpack bundles `es/` (`module`) and vitest resolves
// `rc-dock` to `lib/` (`main`), and patches/rc-dock+3.3.2.patch has to carry the drag-start hunk in
// each. Each build has its own drag-data store, so each test uses that build's `DragState`.
import { TabCache as EsTabCache } from 'rc-dock/es/DockTabs';
import * as EsDragManager from 'rc-dock/es/dragdrop/DragManager';
import { TabCache as LibTabCache } from 'rc-dock/lib/DockTabs';
import * as LibDragManager from 'rc-dock/lib/dragdrop/DragManager';
import { createElement } from 'react';
import { BoxData, PanelData, TabData } from 'rc-dock';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDockContext, DOCK_ID } from './__tests__/rc-dock.test-utils';

type Build = {
  TabCache: typeof EsTabCache;
  DragManager: typeof EsDragManager;
};

/** Two tabs in one docked panel, as rc-dock links them */
function createTwoTabPanel(): { panel: PanelData; source: TabData; target: TabData } {
  const box: BoxData = { id: 'box', mode: 'horizontal', children: [], size: 200 };
  const panel: PanelData = { id: 'panel-1', tabs: [], group: 'group-a', parent: box };
  box.children = [panel];
  const source: TabData = {
    id: 'listed',
    title: 'Listed',
    content: createElement('div'),
    group: 'group-a',
    parent: panel,
  };
  const target: TabData = {
    id: 'shown',
    title: 'Shown',
    content: createElement('div'),
    group: 'group-a',
    parent: panel,
  };
  panel.tabs = [source, target];
  return { panel, source, target };
}

/**
 * A tab header in the overflow list, as `PowerTabNavList` renders it: portalled outside the dock
 * layout, inside an `<li>` row.
 */
function createListRowHeader(): HTMLDivElement {
  const row = document.createElement('li');
  const header = document.createElement('div');
  row.append(header);
  document.body.append(row);
  return header;
}

/** The drag state rc-dock's `DragDropDiv` passes `onDragStartT` for a press on `element` */
function createDragStartState(DragManager: Build['DragManager'], element: HTMLElement) {
  return new DragManager.DragState(
    new MouseEvent('mousedown', { clientX: 0, clientY: 0 }),
    {
      element,
      ownerDocument: document,
      dragType: 'left',
      baseX: 0,
      baseY: 0,
      scaleX: 1,
      scaleY: 1,
    },
    true,
  );
}

describe.each<[string, Build]>([
  ['es', { TabCache: EsTabCache, DragManager: EsDragManager }],
  ['lib', { TabCache: LibTabCache, DragManager: LibDragManager }],
])('patched rc-dock %s build: a tab drag can start from the overflow list', (_build, build) => {
  afterEach(() => {
    document.body.replaceChildren();
    document.body.classList.remove('dock-dragging');
  });

  it('starts the drag from the pressed row when the tab has no header in the bar', () => {
    const { source } = createTwoTabPanel();
    const cache = new build.TabCache(createDockContext());
    cache.data = source;
    const header = createListRowHeader();
    const state = createDragStartState(build.DragManager, header);
    const startDrag = vi.spyOn(state, 'startDrag').mockImplementation(() => {});

    cache.onDragStart(state);

    expect(startDrag).toHaveBeenCalledWith(header.parentElement, header.parentElement);
    expect(build.DragManager.DragState.getData('tab', DOCK_ID)).toBe(source);
  });

  it("starts the drag from the tab's header in the bar while it has one", () => {
    const { source } = createTwoTabPanel();
    const cache = new build.TabCache(createDockContext());
    cache.data = source;
    const barTab = document.createElement('div');
    const barHeader = document.createElement('div');
    barTab.append(barHeader);
    document.body.append(barTab);
    cache.getRef(barHeader);
    const state = createDragStartState(build.DragManager, createListRowHeader());
    const startDrag = vi.spyOn(state, 'startDrag').mockImplementation(() => {});

    cache.onDragStart(state);

    expect(startDrag).toHaveBeenCalledWith(barTab, barTab);
  });

  it('moves a tab dragged from the overflow list onto another tab', () => {
    const { source, target } = createTwoTabPanel();
    const dockMove = vi.fn();
    const context = createDockContext({ dockMove });
    const sourceCache = new build.TabCache(context);
    sourceCache.data = source;
    const targetCache = new build.TabCache(context);
    targetCache.data = target;
    targetCache.getHitAreaRef(document.body.appendChild(document.createElement('div')));

    const header = createListRowHeader();
    sourceCache.onDragStart(createDragStartState(build.DragManager, header));
    targetCache.onDrop(
      new build.DragManager.DragState(new MouseEvent('mouseup'), {
        element: header,
        ownerDocument: document,
        dragType: 'left',
        baseX: 0,
        baseY: 0,
        scaleX: 1,
        scaleY: 1,
      }),
    );
    build.DragManager.destroyDraggingElement(createDragStartState(build.DragManager, header));

    expect(dockMove).toHaveBeenCalledWith(source, target, expect.any(String));
  });
});
