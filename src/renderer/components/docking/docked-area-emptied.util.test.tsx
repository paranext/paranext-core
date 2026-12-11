// Imports rc-dock's `es/` build, the one webpack ships and patch-package patches (see
// `rc-dock-dock-move-patch.test.tsx`), so the moves below behave as they do in the app.
import { DockLayout } from 'rc-dock/es/DockLayout';
import type { DropDirection, LayoutBase, LayoutData, PanelData, TabBase, TabData } from 'rc-dock';
import { Filter } from 'rc-dock/lib/Algorithm';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { LayoutInfo } from '@shared/models/docking-framework.model';
import { shouldHandleEmptyDockedArea } from './docked-area-emptied.util';

const GROUP = 'group-a';
/** What `dockMove` takes as the target of a move that has none (remove, float) */
// rc-dock's `dockMove` types its target as `... | null`, so `undefined` does not type-check
// eslint-disable-next-line no-null/no-null
const NO_TARGET = null;
const FLOAT_POSITION = { left: 0, top: 0, width: 100, height: 100 };

/**
 * Tabs whose id starts with this are left out of the saved layout, as the app's `saveTab` leaves
 * out error tabs and dialogs
 */
const UNSAVED = 'unsaved-';

/** Saves a tab as rc-dock's default saver does, except a tab whose id starts with {@link UNSAVED} */
function saveTestTab(tabData: TabData): TabBase | undefined {
  return tabData.id?.startsWith(UNSAVED) ? undefined : { id: tabData.id };
}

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

/** The layout rc-dock reports, as the opaque `LayoutInfo` the service takes outside rc-dock */
function layoutAsInfo(layout: LayoutBase): LayoutInfo {
  // `LayoutInfo` stands for rc-dock's saved layout outside rc-dock
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  return layout as unknown as LayoutInfo;
}

/**
 * Render a real dock that asks `shouldHandleEmptyDockedArea` about each layout change from
 * `onLayoutChange`, as the app asks it, and collects the answers.
 *
 * Each change the tests make goes through `change` (or `move`), which settles every answer before
 * it returns: in the app each user action is its own task, so one change's answer is in before the
 * next change starts.
 */
function renderDock(dockedTabIdsOrLayout: string[] | LayoutData) {
  const ref = createRef<DockLayout>();
  const pendingAnswers: Promise<boolean>[] = [];
  const onLayoutChange = (
    nextLayout: LayoutBase,
    _currentTabId?: string,
    direction?: DropDirection,
  ) => {
    if (!ref.current) throw new Error('DockLayout not mounted');
    pendingAnswers.push(
      shouldHandleEmptyDockedArea(ref.current, layoutAsInfo(nextLayout), direction),
    );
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
      // rc-dock types `saveTab` as always returning a tab, but leaves out a tab it returns
      // `undefined` for, which is what the app's `saveTab` relies on (see `DockLayoutWrapper`)
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      saveTab={saveTestTab as (tabData: TabData) => TabBase}
      onLayoutChange={onLayoutChange}
    />,
  );
  const dock = ref.current;
  if (!dock) throw new Error('DockLayout did not mount');

  const find = (id: string): TabData | PanelData => {
    const found = dock.find(id);
    if (!found || 'children' in found) throw new Error(`No tab or tab group '${id}'`);
    return found;
  };
  const change = async (makeChange: () => void) => {
    act(makeChange);
    await Promise.all(pendingAnswers);
  };
  const move = async (...args: Parameters<DockLayout['dockMove']>) =>
    change(() => dock.dockMove(...args));
  const answers = async () => Promise.all(pendingAnswers);

  return { dock, find, change, move, answers };
}

describe('shouldHandleEmptyDockedArea', () => {
  afterEach(cleanup);

  it.each([
    ['dropped after a floating tab', 'after-tab'],
    ['dropped before a floating tab', 'before-tab'],
  ] as const)('answers true when the last docked tab is %s', async (_label, direction) => {
    const { find, move, answers } = renderDock(['T']);
    await move(find('T'), find('F'), direction);
    expect(await answers()).toEqual([true]);
  });

  it("answers true when the last docked tab is dropped on a floating tab group's content", async () => {
    const { find, move, answers } = renderDock(['T']);
    await move(find('T'), find('float'), 'middle');
    expect(await answers()).toEqual([true]);
  });

  it('answers true when the last docked tab group is dropped onto a floating tab group', async () => {
    const { find, move, answers } = renderDock(['T', 'U']);
    await move(find('docked'), find('float'), 'middle');
    expect(await answers()).toEqual([true]);
  });

  it('answers true when the last docked tab is floated', async () => {
    const { find, move, answers } = renderDock(['T']);
    await move(find('T'), NO_TARGET, 'float', FLOAT_POSITION);
    expect(await answers()).toEqual([true]);
  });

  it('answers true when the last docked tab is closed or moved to another window', async () => {
    const { find, move, answers } = renderDock(['T']);
    await move(find('T'), NO_TARGET, 'remove');
    expect(await answers()).toEqual([true]);
  });

  it('answers true when the tab of a maximized tab group is dropped onto a floating tab group', async () => {
    const { find, move, answers } = renderDock(['T']);
    await move(find('docked'), NO_TARGET, 'maximize');
    await move(find('T'), find('F'), 'after-tab');
    // Maximizing leaves the docked area holding the maximized group, so it empties nothing
    expect(await answers()).toEqual([false, true]);
  });

  it('answers true when the last docked tab leaves a docked area of several tab groups', async () => {
    const { find, move, answers } = renderDock({
      dockbox: {
        mode: 'horizontal',
        // A locked tab group stays in the docked area when its last tab leaves
        children: [{ ...panel('locked', []), panelLock: {} }, panel('docked', ['T'])],
      },
      floatbox: createLayout([]).floatbox,
    });
    await move(find('T'), find('F'), 'after-tab');
    expect(await answers()).toEqual([true]);
  });

  it('answers true when a floating tab is closed over a docked area with no tab groups', async () => {
    const { find, move, answers } = renderDock({
      dockbox: { mode: 'horizontal', children: [] },
      floatbox: createLayout([]).floatbox,
    });
    await move(find('F'), NO_TARGET, 'remove');
    expect(await answers()).toEqual([true]);
  });

  it('answers false when docked tabs are left behind', async () => {
    const { find, move, answers } = renderDock(['T', 'U']);
    await move(find('T'), find('F'), 'after-tab');
    await move(find('U'), find('docked'), 'middle');
    expect(await answers()).toEqual([false, false]);
  });

  it.each([
    ['closed', 'remove'],
    ['floated', 'float'],
  ] as const)(
    'answers false when a docked tab is %s and other docked tabs remain',
    async (_label, direction) => {
      const { find, move, answers } = renderDock(['T', 'U']);
      await move(
        find('T'),
        NO_TARGET,
        direction,
        direction === 'float' ? FLOAT_POSITION : undefined,
      );
      expect(await answers()).toEqual([false]);
    },
  );

  it('answers true once, not again for other changes while the docked area stays empty', async () => {
    const { dock, find, change, move, answers } = renderDock(['T']);
    await move(find('T'), find('F'), 'after-tab');
    // The tab just moved updates itself, as a web view settling into its new place does
    await change(() => dock.updateTab('T', { ...tab('T'), title: 'T (updated)' }, false));
    await move(find('F'), find('T'), 'after-tab');
    expect(await answers()).toEqual([true, false, false]);
  });

  it('answers true when a floating tab is closed while the docked area is already empty', async () => {
    const { find, move, answers } = renderDock([]);
    await move(find('F'), NO_TARGET, 'remove');
    expect(await answers()).toEqual([true]);
  });

  it('answers true when a floating tab is floated again while the docked area is already empty', async () => {
    const { find, move, answers } = renderDock([]);
    await move(find('F'), NO_TARGET, 'float', FLOAT_POSITION);
    expect(await answers()).toEqual([true]);
  });

  it('answers true when a new tab opens floating while the docked area is already empty', async () => {
    const { move, answers } = renderDock([]);
    await move(tab('G'), NO_TARGET, 'float', FLOAT_POSITION);
    expect(await answers()).toEqual([true]);
  });

  it('answers false when a new tab opens floating while a tab stays docked', async () => {
    const { move, answers } = renderDock(['T']);
    await move(tab('G'), NO_TARGET, 'float', FLOAT_POSITION);
    expect(await answers()).toEqual([false]);
  });

  it('answers false when a tab joins or moves within a float while the docked area is already empty', async () => {
    const { find, move, answers } = renderDock([]);
    // A new tab joins the float, then moves ahead of the float's other tab
    await move(tab('G'), find('float'), 'middle');
    await move(find('G'), find('F'), 'before-tab');
    expect(await answers()).toEqual([false, false]);
  });

  it('answers false when a tab lands in the emptied docked area, so a refill does not loop', async () => {
    const { dock, find, move, answers } = renderDock(['T']);
    await move(find('T'), find('F'), 'after-tab');
    const emptiedGroup = dock.getLayout().dockbox.children[0];
    await move(tab('Home'), emptiedGroup, 'middle');
    expect(await answers()).toEqual([true, false]);
    // rc-dock's search flags: Home landed in the docked area
    // eslint-disable-next-line no-bitwise
    expect(dock.find('Home', Filter.Docked | Filter.Tab)).toBeTruthy();
  });

  // A tab the layout does not save (an error tab, a dialog) is missing from the layout rc-dock
  // reports, but it is still on screen in the docked area
  describe('with a docked tab that is not saved', () => {
    const DIALOG = `${UNSAVED}dialog`;
    const ERROR = `${UNSAVED}error`;

    it('answers false when the user switches between docked tabs that are not saved', async () => {
      const { change, answers } = renderDock([DIALOG, ERROR]);
      const errorTab = screen
        .getAllByRole('tab', { name: ERROR })
        .find((element) => element.closest('.dock-tab'));
      if (!errorTab) throw new Error(`No tab button for '${ERROR}'`);
      await change(() => fireEvent.click(errorTab));
      expect(await answers()).toEqual([false]);
    });

    it('answers false when the only docked tab, not saved, updates itself', async () => {
      const { dock, change, answers } = renderDock([DIALOG]);
      await change(() => dock.updateTab(DIALOG, { ...tab(DIALOG), title: 'updated' }, false));
      expect(await answers()).toEqual([false]);
    });

    it('answers false when a docked tab is replaced in place by one that is not saved', async () => {
      // As a docked tab whose loader throws is replaced by an error tab
      const { dock, change, answers } = renderDock(['T']);
      await change(() => dock.updateTab('T', tab(ERROR), false));
      expect(await answers()).toEqual([false]);
    });

    it('answers false when a floating tab group comes to the front over a docked tab not saved', async () => {
      const { find, move, answers } = renderDock([DIALOG]);
      await move(find('float'), NO_TARGET, 'front');
      expect(await answers()).toEqual([false]);
    });

    it.each([
      ['closed', NO_TARGET, 'remove'],
      ['floated', NO_TARGET, 'float'],
      ['dropped onto a floating tab', 'F', 'after-tab'],
    ] as const)(
      'answers false when a saved tab is %s while a tab not saved stays docked',
      async (_label, targetId, direction) => {
        const { find, move, answers } = renderDock(['T', DIALOG]);
        await move(
          find('T'),
          targetId ? find(targetId) : NO_TARGET,
          direction,
          direction === 'float' ? FLOAT_POSITION : undefined,
        );
        expect(await answers()).toEqual([false]);
      },
    );

    it('answers false when the only docked tab, not saved, moves to another docked tab group', async () => {
      const { find, move, answers } = renderDock({
        dockbox: {
          mode: 'horizontal',
          children: [{ ...panel('locked', []), panelLock: {} }, panel('docked', [DIALOG])],
        },
        floatbox: createLayout([]).floatbox,
      });
      await move(find(DIALOG), find('locked'), 'middle');
      expect(await answers()).toEqual([false]);
    });

    it.each([
      ['floated', NO_TARGET, 'float'],
      ['dropped onto a floating tab', 'F', 'after-tab'],
    ] as const)(
      'answers true when the last docked tab, not saved, is %s',
      async (_label, targetId, direction) => {
        const { find, move, answers } = renderDock([DIALOG]);
        await move(
          find(DIALOG),
          targetId ? find(targetId) : NO_TARGET,
          direction,
          direction === 'float' ? FLOAT_POSITION : undefined,
        );
        expect(await answers()).toEqual([true]);
      },
    );
  });
});
