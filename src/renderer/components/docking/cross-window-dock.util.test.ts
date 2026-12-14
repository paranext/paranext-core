import { describe, expect, it, vi } from 'vitest';
import type DockLayout from 'rc-dock';
import {
  getCrossWindowDock,
  placeTabInDock,
  registerCrossWindowDock,
} from '@renderer/components/docking/cross-window-dock.util';

/**
 * A dock holding one tab group with two tabs, inside a box inside the outermost box, recording each
 * `dockMove`
 */
function makeDock() {
  const rootBox: { id: string; parent?: unknown } = { id: 'root-box' };
  const innerBox = { id: 'inner-box', parent: rootBox };
  const group: { id: string; tabs: unknown[]; parent: unknown } = {
    id: 'group-1',
    tabs: [],
    parent: innerBox,
  };
  const items: Record<string, unknown> = {
    'root-box': rootBox,
    'inner-box': innerBox,
    'group-1': group,
    'tab-1': { id: 'tab-1', title: 'one', parent: group },
    'tab-2': { id: 'tab-2', title: 'two', parent: group },
  };
  const dockMove = vi.fn();
  // A stand-in for the two members `placeTabInDock` calls; rc-dock's own class needs a mounted React
  // tree
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  const dock = { find: (id: string) => items[id], dockMove } as unknown as DockLayout;
  return { dock, dockMove, items };
}

describe('registerCrossWindowDock', () => {
  it('holds the registered dock until it is unregistered', () => {
    const { dock } = makeDock();

    const unregister = registerCrossWindowDock(dock);
    expect(getCrossWindowDock()).toBe(dock);

    expect(unregister()).toBe(true);
    expect(getCrossWindowDock()).toBeUndefined();
  });

  it('does not let an old registration unregister the dock that replaced it', () => {
    const first = makeDock().dock;
    const second = makeDock().dock;
    const unregisterFirst = registerCrossWindowDock(first);
    const unregisterSecond = registerCrossWindowDock(second);

    expect(unregisterFirst()).toBe(false);
    expect(getCrossWindowDock()).toBe(second);
    unregisterSecond();
  });
});

describe('placeTabInDock', () => {
  it('appends a joined tab to its tab group', () => {
    const { dock, dockMove, items } = makeDock();

    expect(placeTabInDock(dock, 'tab-1', { kind: 'join', tabGroupId: 'group-1' })).toBe(true);

    expect(dockMove).toHaveBeenCalledWith(items['tab-1'], items['group-1'], 'middle');
  });

  it('puts a tab joined next to another tab beside it', () => {
    const { dock, dockMove, items } = makeDock();

    placeTabInDock(dock, 'tab-1', {
      kind: 'join',
      tabGroupId: 'group-1',
      nextTo: { tabId: 'tab-2', position: 'after-tab' },
    });

    expect(dockMove).toHaveBeenCalledWith(items['tab-1'], items['tab-2'], 'after-tab');
  });

  it('splits toward the physical side it was given', () => {
    const { dock, dockMove, items } = makeDock();

    placeTabInDock(dock, 'tab-1', { kind: 'split', tabGroupId: 'group-1', side: 'left' });

    expect(dockMove).toHaveBeenCalledWith(items['tab-1'], items['group-1'], 'left');
  });

  it.each([
    [1, 'inner-box'],
    [2, 'root-box'],
    // Past the outermost box: clamps to it, so the drop still splits the whole layout
    [5, 'root-box'],
  ])('splits the box %i level(s) above the tab group: %s', (depth, boxId) => {
    const { dock, dockMove, items } = makeDock();

    placeTabInDock(dock, 'tab-1', { kind: 'split', tabGroupId: 'group-1', side: 'bottom', depth });

    expect(dockMove).toHaveBeenCalledWith(items['tab-1'], items[boxId], 'bottom');
  });

  it.each([
    ['float', 1],
    ['maximize', 1],
    ['window', 1],
    ['float', undefined],
    ['maximize', 0],
  ])(
    'moves nothing for a split when the tab group now sits in a %s box (depth %s)',
    (mode, depth) => {
      const { dock, dockMove, items } = makeDock();
      const group = items['group-1'];
      if (!group || typeof group !== 'object') throw new Error('test dock has no group-1');
      Object.assign(group, { parent: { id: `${mode}-box`, mode, children: [group] } });

      expect(
        placeTabInDock(dock, 'tab-1', {
          kind: 'split',
          tabGroupId: 'group-1',
          side: 'bottom',
          depth,
        }),
      ).toBe(false);
      expect(dockMove).not.toHaveBeenCalled();
    },
  );

  it('stops the walk at the outermost docked box, below a floating box', () => {
    const { dock, dockMove, items } = makeDock();
    const root = items['root-box'];
    if (!root || typeof root !== 'object') throw new Error('test dock has no root-box');
    Object.assign(root, { parent: { id: 'float-box', mode: 'float' } });

    placeTabInDock(dock, 'tab-1', {
      kind: 'split',
      tabGroupId: 'group-1',
      side: 'bottom',
      depth: 5,
    });

    expect(dockMove).toHaveBeenCalledWith(items['tab-1'], root, 'bottom');
  });

  it.each([
    ['the tab', 'gone', { kind: 'join' as const, tabGroupId: 'group-1' }],
    [
      'the tab group',
      'tab-1',
      { kind: 'split' as const, tabGroupId: 'gone', side: 'top' as const },
    ],
    [
      'the neighbor tab',
      'tab-1',
      {
        kind: 'join' as const,
        tabGroupId: 'group-1',
        nextTo: { tabId: 'gone', position: 'before-tab' as const },
      },
    ],
  ])('moves nothing when %s is not in the dock', (_what, tabId, placement) => {
    const { dock, dockMove } = makeDock();

    expect(placeTabInDock(dock, tabId, placement)).toBe(false);
    expect(dockMove).not.toHaveBeenCalled();
  });
});
