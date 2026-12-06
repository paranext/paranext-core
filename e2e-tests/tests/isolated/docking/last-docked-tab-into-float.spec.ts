/**
 * Moving the last docked tab into a floating tab group refills the docked area with Home, end to
 * end with rc-dock's real drag manager.
 *
 * Whatever empties the docked area — "Float tab", closing a tab, or dragging a tab or a whole tab
 * group onto a floating tab group — must leave the window with Home docked, not a blank docked area
 * holding an empty tab group. Each step below empties the docked area a different way and checks
 * that exactly one new Home lands there while the moved tab stays in the float. "Float tab" and
 * closing the last docked tab are the controls: both refilled the docked area before drops did.
 *
 * The drops are real pointer drags because rc-dock reports each kind of drop as a different layout
 * change, and only a drop in a real window produces the change rc-dock reports for it.
 *
 * ## How to run
 *
 * `npm run test:e2e:isolated docking`
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../../../fixtures/isolated.fixture';
import { waitForAppReady } from '../../../fixtures/helpers';
import {
  DRAGGING_LAYER,
  DROP_INDICATOR,
  type Point,
  type TabBar,
  emptyBarPoint,
  floatPanelIds,
  floatTabFromMenu,
  panelSelector,
  readBars,
  startDrag,
  startDragAt,
  tabButton,
  visibleCenterOf,
  waitForFirstLayoutLoad,
} from '../../../fixtures/dock-tab-helpers';

/** What the docked area and the floating tab groups hold, read in one pass. */
type DockState = { docked: TabBar[]; floats: TabBar[] };

async function readDockState(page: Page): Promise<DockState> {
  const bars = await readBars(page);
  const floatIds = await floatPanelIds(page);
  return {
    docked: bars.filter((bar) => !floatIds.includes(bar.panelId)),
    floats: bars.filter((bar) => floatIds.includes(bar.panelId)),
  };
}

/** Every tab id in the docked area, in DOM order. */
function dockedTabIds(state: DockState): string[] {
  return state.docked.flatMap((bar) => bar.tabIds);
}

/**
 * Wait until the docked area holds exactly one tab that is a Home tab not in `knownIds`, and the
 * float `floatPanelId` holds every tab in `expectedFloatTabs`. Answers the new Home's id.
 */
async function expectHomeRefilled(
  page: Page,
  knownIds: string[],
  floatPanelId: string,
  expectedFloatTabs: string[],
  label: string,
): Promise<string> {
  let newHomeId = '';
  await expect(async () => {
    const state = await readDockState(page);
    const docked = dockedTabIds(state);
    expect(docked, `${label}: the docked area holds exactly one tab`).toHaveLength(1);
    expect(knownIds, `${label}: the docked tab is a new one`).not.toContain(docked[0]);
    const float = state.floats.find((bar) => bar.panelId === floatPanelId);
    expect(float?.tabIds ?? [], `${label}: the float keeps the moved tabs`).toEqual(
      expect.arrayContaining(expectedFloatTabs),
    );
    [newHomeId] = docked;
  }).toPass({ timeout: 30_000 });
  // Retried: a new tab shows its title's `%key%` placeholder until localization answers
  await expect(tabButton(page, newHomeId), `${label}: the new docked tab is Home`).toContainText(
    'Home',
    { timeout: 30_000 },
  );
  // Exactly one Home was added: nothing else appeared anywhere
  const all = (await readBars(page)).flatMap((bar) => bar.tabIds);
  expect(all.sort(), `${label}: no other tab appeared`).toEqual(
    [...expectedFloatTabs, newHomeId].sort(),
  );
  return newHomeId;
}

/**
 * Start a drag with `start`, move to the point `target` computes (after the drag has started, since
 * a drag moves the tab bar's "+"), wait for a drop indicator, and release.
 */
async function dragTo(
  page: Page,
  start: () => Promise<void>,
  target: () => Promise<Point>,
): Promise<void> {
  await start();
  try {
    const point = await target();
    await page.mouse.move(point.x, point.y, { steps: 10 });
    await expect(
      page.locator(DROP_INDICATOR),
      `drop indicator at ${point.x},${point.y}`,
    ).toBeVisible({ timeout: 5_000 });
  } finally {
    await page.mouse.up();
  }
  await expect(page.locator(DRAGGING_LAYER)).toHaveCount(0, { timeout: 5_000 });
}

test.use({
  // Power mode so tabs can be docked and floated freely; firstRunComplete because the wizard is a
  // modal that aria-hides the app. DEV_NOISY=false gives the window the single-Home-tab layout.
  interfaceMode: 'power',
  seedSettings: { 'platform.firstRunComplete': true },
  electronLaunchOptions: { isolatedProjectRoot: true },
});

test.describe('the last docked tab moved into a float', () => {
  test.setTimeout(300_000);

  test('every way of moving it leaves Home in the docked area', async ({ mainPage: page }) => {
    await waitForAppReady(page, { timeout: 180_000 });
    await waitForFirstLayoutLoad(page);

    let firstHomeId = '';
    await expect(async () => {
      const state = await readDockState(page);
      expect(dockedTabIds(state)).toHaveLength(1);
      expect(state.floats).toHaveLength(0);
      [firstHomeId] = dockedTabIds(state);
    }).toPass({ timeout: 60_000 });

    const floatPanelId = await test.step('"Float tab" on Home', async () =>
      floatTabFromMenu(page, firstHomeId));
    const floatTabs = [firstHomeId];
    let dockedHomeId = await expectHomeRefilled(
      page,
      floatTabs,
      floatPanelId,
      floatTabs,
      'Float tab',
    );
    // The new Home's title starts as a `%key%` placeholder wider than the title, so wait for it
    // before measuring the tab bars the drags below aim at
    await waitForFirstLayoutLoad(page);

    /**
     * Move the docked Home into the float with a drag `start` begins and that ends at the point
     * `target` computes, then expect a new Home docked in its place.
     */
    const moveDockedHomeIntoFloat = async (
      label: string,
      start: (moved: string) => Promise<void>,
      target: () => Promise<Point>,
    ) => {
      const moved = dockedHomeId;
      await dragTo(page, () => start(moved), target);
      floatTabs.push(moved);
      dockedHomeId = await expectHomeRefilled(page, floatTabs, floatPanelId, floatTabs, label);
      await waitForFirstLayoutLoad(page);
    };

    await test.step("drop the last docked tab on the float's empty tab bar", async () =>
      moveDockedHomeIntoFloat(
        'empty tab bar',
        (moved) => startDrag(page, moved),
        () => emptyBarPoint(page, floatPanelId),
      ));

    await test.step("drop the last docked tab before the float's first tab", async () =>
      moveDockedHomeIntoFloat(
        'before a tab',
        (moved) => startDrag(page, moved),
        async () => {
          const box = await tabButton(page, floatTabs[0]).boundingBox();
          if (!box) throw new Error(`tab ${floatTabs[0]} has no box`);
          return { x: box.x + 0.25 * box.width, y: box.y + box.height / 2 };
        },
      ));

    await test.step("drop the last docked tab on the float's content", async () =>
      moveDockedHomeIntoFloat(
        'float content',
        (moved) => startDrag(page, moved),
        async () => {
          // rc-dock's center drop square, which appears over a panel's middle during a drag
          const square = page.locator(`${panelSelector(floatPanelId)} .dock-drop-square-center`);
          if ((await square.count()) > 0) {
            const box = await square.first().boundingBox();
            if (box) return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
          }
          return visibleCenterOf(page, floatPanelId);
        },
      ));

    await test.step("drag the whole last docked tab group onto the float's tab bar", async () =>
      moveDockedHomeIntoFloat(
        'whole tab group',
        async () => {
          const dockedPanelId = (await readDockState(page)).docked[0]?.panelId;
          if (!dockedPanelId) throw new Error('no docked tab group to drag');
          await startDragAt(page, await emptyBarPoint(page, dockedPanelId));
        },
        () => emptyBarPoint(page, floatPanelId),
      ));

    await test.step('close the last docked tab (control)', async () => {
      const closed = dockedHomeId;
      const tab = page.locator('.dock-tab', { has: tabButton(page, closed) });
      await tab.hover();
      await tab.locator('.dock-tab-close-btn').click();
      await expectHomeRefilled(
        page,
        [...floatTabs, closed],
        floatPanelId,
        floatTabs,
        'close last docked tab',
      );
    });
  });
});
