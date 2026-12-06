// Imports rc-dock's `es/` build, the one webpack ships and patch-package patches (see
// `rc-dock-dock-move-patch.test.tsx`), so the moves below behave as they do in the app.
import { DockLayout } from 'rc-dock/es/DockLayout';
import type { DropDirection, LayoutBase, LayoutData, PanelData, TabData } from 'rc-dock';
import { Filter } from 'rc-dock/lib/Algorithm';
import { act, cleanup, render } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { shouldHandleEmptyDockedArea } from './docked-area-emptied.util';

const GROUP = 'group-a';
/** What `dockMove` takes as the target of a move that has none (remove, float) */
// rc-dock's `dockMove` types its target as `... | null`, so `undefined` does not type-check
// eslint-disable-next-line no-null/no-null
const NO_TARGET = null;

function tab(id: string): TabData {
  return { id, title: id, content: <div>{id}</div>, group: GROUP };
}

function panel(id: string, tabIds: string[]): PanelData {
  return { id, tabs: tabIds.map(tab), group: GROUP };
}

/** A docked tab group `docked` holding `dockedTabIds`, and a floating tab group `float` holding F */
function createLayout(dockedTabIds: string[]): LayoutData {
  return {
    dockbox: { mode: 'horizontal', children: [panel('docked', dockedTabIds)] },
    floatbox: {
      mode: 'float',
      children: [{ ...panel('float', ['F']), x: 10, y: 10, w: 200, h: 200 }],
    },
  };
}

/**
 * Render a real dock and answer it with the list of what `shouldHandleEmptyDockedArea` said about
 * each layout change, asked from `onLayoutChange` as the app asks it.
 */
function renderDock(dockedTabIdsOrLayout: string[] | LayoutData): {
  dock: DockLayout;
  answers: boolean[];
} {
  const ref = createRef<DockLayout>();
  const answers: boolean[] = [];
  const onLayoutChange = (
    nextLayout: LayoutBase,
    _currentTabId?: string,
    direction?: DropDirection,
  ) => {
    if (!ref.current) throw new Error('DockLayout not mounted');
    answers.push(shouldHandleEmptyDockedArea(ref.current, nextLayout, direction));
  };
  render(
    <DockLayout
      ref={ref}
      defaultLayout={
        Array.isArray(dockedTabIdsOrLayout)
          ? createLayout(dockedTabIdsOrLayout)
          : dockedTabIdsOrLayout
      }
      groups={{ [GROUP]: {} }}
      onLayoutChange={onLayoutChange}
    />,
  );
  if (!ref.current) throw new Error('DockLayout did not mount');
  return { dock: ref.current, answers };
}

function find(dock: DockLayout, id: string): TabData | PanelData {
  const found = dock.find(id);
  if (!found || 'children' in found) throw new Error(`No tab or tab group '${id}'`);
  return found;
}

function move(dock: DockLayout, ...args: Parameters<DockLayout['dockMove']>) {
  act(() => {
    dock.dockMove(...args);
  });
}

describe('shouldHandleEmptyDockedArea', () => {
  afterEach(cleanup);

  it.each([
    ['dropped after a floating tab', 'after-tab'],
    ['dropped before a floating tab', 'before-tab'],
  ] as const)('answers true when the last docked tab is %s', (_label, direction) => {
    const { dock, answers } = renderDock(['T']);
    move(dock, find(dock, 'T'), find(dock, 'F'), direction);
    expect(answers).toEqual([true]);
  });

  it("answers true when the last docked tab is dropped on a floating tab group's content", () => {
    const { dock, answers } = renderDock(['T']);
    move(dock, find(dock, 'T'), find(dock, 'float'), 'middle');
    expect(answers).toEqual([true]);
  });

  it('answers true when the last docked tab group is dropped onto a floating tab group', () => {
    const { dock, answers } = renderDock(['T', 'U']);
    move(dock, find(dock, 'docked'), find(dock, 'float'), 'middle');
    expect(answers).toEqual([true]);
  });

  it('answers true when the last docked tab is floated', () => {
    const { dock, answers } = renderDock(['T']);
    move(dock, find(dock, 'T'), NO_TARGET, 'float', { left: 0, top: 0, width: 100, height: 100 });
    expect(answers).toEqual([true]);
  });

  it('answers true when the last docked tab is closed or moved to another window', () => {
    const { dock, answers } = renderDock(['T']);
    move(dock, find(dock, 'T'), NO_TARGET, 'remove');
    expect(answers).toEqual([true]);
  });

  it('answers true when the tab of a maximized tab group is dropped onto a floating tab group', () => {
    const { dock, answers } = renderDock(['T']);
    move(dock, find(dock, 'docked'), NO_TARGET, 'maximize');
    move(dock, find(dock, 'T'), find(dock, 'F'), 'after-tab');
    // Maximizing leaves the docked area holding the maximized group, so it empties nothing
    expect(answers).toEqual([false, true]);
  });

  it('answers true when the last docked tab leaves a docked area of several tab groups', () => {
    const { dock, answers } = renderDock({
      dockbox: {
        mode: 'horizontal',
        // A locked tab group stays in the docked area when its last tab leaves
        children: [{ ...panel('locked', []), panelLock: {} }, panel('docked', ['T'])],
      },
      floatbox: createLayout([]).floatbox,
    });
    move(dock, find(dock, 'T'), find(dock, 'F'), 'after-tab');
    expect(answers).toEqual([true]);
  });

  it('answers true when a floating tab is closed over a docked area with no tab groups', () => {
    const { dock, answers } = renderDock({
      dockbox: { mode: 'horizontal', children: [] },
      floatbox: createLayout([]).floatbox,
    });
    move(dock, find(dock, 'F'), NO_TARGET, 'remove');
    expect(answers).toEqual([true]);
  });

  it('answers false when docked tabs are left behind', () => {
    const { dock, answers } = renderDock(['T', 'U']);
    move(dock, find(dock, 'T'), find(dock, 'F'), 'after-tab');
    move(dock, find(dock, 'U'), find(dock, 'docked'), 'middle');
    expect(answers).toEqual([false, false]);
  });

  it('answers true once, not again for other changes while the docked area stays empty', () => {
    const { dock, answers } = renderDock(['T']);
    move(dock, find(dock, 'T'), find(dock, 'F'), 'after-tab');
    // The tab just moved updates itself, as a web view settling into its new place does
    act(() => {
      dock.updateTab('T', { ...tab('T'), title: 'T (updated)' }, false);
    });
    move(dock, find(dock, 'F'), find(dock, 'T'), 'after-tab');
    expect(answers).toEqual([true, false, false]);
  });

  it('answers true when a floating tab is closed while the docked area is already empty', () => {
    const { dock, answers } = renderDock([]);
    move(dock, find(dock, 'F'), NO_TARGET, 'remove');
    expect(answers).toEqual([true]);
  });

  it('answers true when a floating tab is floated again while the docked area is already empty', () => {
    const { dock, answers } = renderDock([]);
    move(dock, find(dock, 'F'), NO_TARGET, 'float', { left: 0, top: 0, width: 100, height: 100 });
    expect(answers).toEqual([true]);
  });

  it('answers false when a tab joins or moves within a float while the docked area is already empty', () => {
    const { dock, answers } = renderDock([]);
    // A new tab joins the float, then moves ahead of the float's other tab
    move(dock, tab('G'), find(dock, 'float'), 'middle');
    move(dock, find(dock, 'G'), find(dock, 'F'), 'before-tab');
    expect(answers).toEqual([false, false]);
  });

  it('answers false when a tab lands in the emptied docked area, so a refill does not loop', () => {
    const { dock, answers } = renderDock(['T']);
    move(dock, find(dock, 'T'), find(dock, 'F'), 'after-tab');
    const emptiedGroup = dock.getLayout().dockbox.children[0];
    move(dock, tab('Home'), emptiedGroup, 'middle');
    expect(answers).toEqual([true, false]);
    // rc-dock's search flags: Home landed in the docked area
    // eslint-disable-next-line no-bitwise
    expect(dock.find('Home', Filter.Docked | Filter.Tab)).toBeTruthy();
  });
});
