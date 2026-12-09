/**
 * Dropping a dragged tab on the center of a tab group's content, end to end with rc-dock's real
 * drag manager.
 *
 * Every Power-mode tab group mounts a center drop target (`tab-group-join-drop-zone.component.tsx`)
 * while a tab is being dragged: releasing there joins that tab group, as its last and active tab.
 * The bands along each edge stay rc-dock's own edge-split layer. Whether the center target really
 * sits above that layer, and whether its CSS inset matches the band rule, only shows in a real
 * window — unit tests have no layout.
 *
 * Two tests, each launching its own Electron instance:
 *
 * 1. A tab released on another tab group's center joins it, last and active, with the drop indicator
 *    over the whole tab group; the center target's rect is the edge layer's rect minus one band
 *    (30%, capped at 150 px) per side. Then a tab released in a band of that tab group still
 *    splits: it lands in a new tab group, not in the one it was over.
 * 2. A tab over its own tab group's center shows no drop indicator, and releasing it there changes
 *    nothing — both when it is the group's only tab and when it is one of several (the tab bar, not
 *    the center, reorders tabs within a group). A floating tab group moved over a docked group's
 *    center is not docked either: a float docks only through a tab bar. A tab dropped just inside a
 *    float's edge joins it, since a float has no split bands.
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
  type TabBar,
  addNewTab,
  emptyBarPoint,
  floatPanelIds,
  openFloat,
  panelSelector,
  readBars,
  startDrag,
  startDragAt,
  tabIdsOf,
} from '../../../fixtures/dock-tab-helpers';

const NEW_TAB_WEB_VIEW_TYPE = 'platformGetResources.newTab';

/** Rc-dock's not-allowed badge on the drag icon, shown while the pointer is over a refused drop. */
const NOT_ALLOWED_BADGE = 'body > .dragging-layer .drag-accept-reject';

/** The center target's class, from `tab-group-join-drop-zone.component.tsx`. */
const JOIN_ZONE = '.platform-tab-group-join-drop-zone';

/**
 * Split band depth: `SPLIT_BAND_FRACTION` and `SPLIT_BAND_MAX_DEPTH` in
 * `tab-group-drop-region.util.ts`.
 */
const BAND_FRACTION = 0.3;
const BAND_MAX_DEPTH_PX = 150;

type Rect = { left: number; right: number; top: number; bottom: number };

/** The first element matching `selector`'s viewport rect, or `undefined` if none is rendered. */
async function rectOf(page: Page, selector: string): Promise<Rect | undefined> {
  return page.evaluate((sel) => {
    const element = document.querySelector(sel);
    if (!element) return undefined;
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return { left, right, top, bottom };
  }, selector);
}

/** The global drop indicator's rect, or `undefined` while rc-dock hides it. */
async function readDropIndicator(page: Page): Promise<Rect | undefined> {
  const rect = await page.locator(DROP_INDICATOR).evaluate((indicator) => {
    if (getComputedStyle(indicator).display === 'none') return false;
    const { left, right, top, bottom } = indicator.getBoundingClientRect();
    return { left, right, top, bottom };
  });
  return rect || undefined;
}

/** Which panel holds `webViewId`, or `undefined` if none does. */
async function panelHolding(page: Page, webViewId: string): Promise<string | undefined> {
  return (await readBars(page)).find((bar) => bar.tabIds.includes(webViewId))?.panelId;
}

/** The web view id of `panelId`'s active tab. */
async function activeTabOf(page: Page, panelId: string): Promise<string | undefined> {
  return page.evaluate((selector) => {
    const title = document.querySelector(
      `${selector} .dock-tab.dock-tab-active .platform-tab-title[data-web-view-id]`,
    );
    return title?.getAttribute('data-web-view-id') ?? undefined;
  }, panelSelector(panelId));
}

/** Open a New Tab web view in a panel of its own, to the right, and answer that panel's id. */
async function openPanelToTheRight(page: Page): Promise<{ panelId: string; tabId: string }> {
  const tabId = await page.evaluate(async (webViewType) => {
    // The renderer sets `globalThis.papi`; it is untyped in the Playwright context.
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    const { papi } = window as unknown as {
      papi: {
        webViews: {
          openWebView: (type: string, layout?: unknown) => Promise<string | undefined>;
        };
      };
    };
    return papi.webViews.openWebView(webViewType, { type: 'panel', direction: 'right' });
  }, NEW_TAB_WEB_VIEW_TYPE);
  if (!tabId) throw new Error('openWebView answered no id');
  let panelId: string | undefined;
  await expect(async () => {
    panelId = await panelHolding(page, tabId);
    expect(panelId).toBeDefined();
  }).toPass({ timeout: 30_000 });
  if (!panelId) throw new Error(`web view ${tabId} is in no panel`);
  return { panelId, tabId };
}

/** The panel's content rect: the panel below its tab bar, as rc-dock's `.dock-drop-edge` covers it. */
async function contentRectOf(page: Page, panelId: string): Promise<Rect> {
  const rect = await page.evaluate((selector) => {
    const panel = document.querySelector(selector);
    const bar = panel?.querySelector('.dock-bar');
    if (!panel || !bar) return undefined;
    const panelRect = panel.getBoundingClientRect();
    const barRect = bar.getBoundingClientRect();
    return {
      left: panelRect.left + panel.clientLeft,
      right: panelRect.left + panel.clientLeft + panel.clientWidth,
      top: barRect.bottom,
      bottom: panelRect.top + panel.clientTop + panel.clientHeight,
    };
  }, panelSelector(panelId));
  if (!rect) throw new Error(`panel ${panelId} has no content rect`);
  return rect;
}

/** Releases the mouse and waits for rc-dock to end the drag. */
async function release(page: Page): Promise<void> {
  await page.mouse.up();
  await expect(page.locator(DRAGGING_LAYER)).toHaveCount(0, { timeout: 5_000 });
}

test.use({
  // Power mode so each web view is its own dock tab; firstRunComplete because the wizard is a
  // modal that aria-hides the app. DEV_NOISY=false gives the window the single-Home-tab layout.
  interfaceMode: 'power',
  seedSettings: { 'platform.firstRunComplete': true },
  electronLaunchOptions: { isolatedProjectRoot: true },
});

test.describe('tab group center drop', () => {
  test.setTimeout(300_000);

  /** Wait for the app and answer the single panel's id and its Home tab's id. */
  async function setUp(page: Page): Promise<{ panelId: string; homeId: string }> {
    await waitForAppReady(page, { timeout: 180_000 });
    let bars: TabBar[] = [];
    await expect(async () => {
      bars = await readBars(page);
      expect(bars.length).toBe(1);
      expect(bars[0].tabIds.length).toBe(1);
    }).toPass({ timeout: 60_000 });
    return { panelId: bars[0].panelId, homeId: bars[0].tabIds[0] };
  }

  test('a tab released on the center joins that tab group; one released in a band still splits it', async ({
    mainPage: page,
  }) => {
    const { panelId: panelIdA, homeId } = await setUp(page);
    const keepA = await addNewTab(page, panelIdA);
    const splitA = await addNewTab(page, panelIdA);
    const { panelId: panelIdB, tabId: residentB } = await openPanelToTheRight(page);

    await test.step('a tab released on the center joins, last and active', async () => {
      await startDrag(page, homeId);
      try {
        const content = await contentRectOf(page, panelIdB);
        const center = {
          x: (content.left + content.right) / 2,
          y: (content.top + content.bottom) / 2,
        };
        await page.mouse.move(center.x, center.y, { steps: 10 });

        await test.step('the center target is the content minus one band per side', async () => {
          const zone = await rectOf(page, `${panelSelector(panelIdB)} ${JOIN_ZONE}`);
          expect(zone, 'center target mounted during the drag').toBeDefined();
          if (!zone) return;
          const width = content.right - content.left;
          const height = content.bottom - content.top;
          const horizontalBand = Math.min(BAND_FRACTION * width, BAND_MAX_DEPTH_PX);
          const verticalBand = Math.min(BAND_FRACTION * height, BAND_MAX_DEPTH_PX);
          expect.soft(Math.abs(zone.left - (content.left + horizontalBand))).toBeLessThan(1.5);
          expect.soft(Math.abs(zone.right - (content.right - horizontalBand))).toBeLessThan(1.5);
          expect.soft(Math.abs(zone.top - (content.top + verticalBand))).toBeLessThan(1.5);
          expect.soft(Math.abs(zone.bottom - (content.bottom - verticalBand))).toBeLessThan(1.5);
        });

        await test.step('the drop indicator covers the whole tab group', async () => {
          const panel = await rectOf(page, panelSelector(panelIdB));
          await expect(async () => {
            const indicator = await readDropIndicator(page);
            expect(indicator).toBeDefined();
            if (!indicator || !panel) return;
            expect(Math.abs(indicator.left - panel.left)).toBeLessThan(2);
            expect(Math.abs(indicator.right - panel.right)).toBeLessThan(2);
            expect(Math.abs(indicator.top - panel.top)).toBeLessThan(2);
            expect(Math.abs(indicator.bottom - panel.bottom)).toBeLessThan(2);
          }).toPass({ timeout: 5_000 });
        });
      } finally {
        await release(page);
      }

      await expect(async () => {
        expect(await tabIdsOf(page, panelIdB)).toEqual([residentB, homeId]);
        expect(await tabIdsOf(page, panelIdA)).toEqual([keepA, splitA]);
        expect(await activeTabOf(page, panelIdB)).toBe(homeId);
      }).toPass({ timeout: 10_000 });
      await expect(page.locator(JOIN_ZONE), 'center target unmounted after the drag').toHaveCount(
        0,
      );
    });

    await test.step('a tab released in a band still splits the tab group', async () => {
      const panelCountBefore = (await readBars(page)).length;

      await startDrag(page, keepA);
      try {
        const content = await contentRectOf(page, panelIdB);
        const centerY = (content.top + content.bottom) / 2;
        // Enter through the center first, so the band is reached from inside the center target, then
        // move into the right band, a few px inside the edge.
        await page.mouse.move((content.left + content.right) / 2, centerY, { steps: 10 });
        await page.mouse.move(content.right - 10, centerY, { steps: 10 });
        await expect(page.locator(DROP_INDICATOR)).toBeVisible({ timeout: 3_000 });
      } finally {
        await release(page);
      }

      await expect(async () => {
        const bars = await readBars(page);
        expect(bars.length).toBe(panelCountBefore + 1);
        expect(await tabIdsOf(page, panelIdB)).toEqual([residentB, homeId]);
        expect(await tabIdsOf(page, panelIdA)).toEqual([splitA]);
        const keepPanel = bars.find((bar) => bar.tabIds.includes(keepA));
        expect(keepPanel?.panelId).not.toBe(panelIdA);
        expect(keepPanel?.panelId).not.toBe(panelIdB);
        expect(keepPanel?.tabIds).toEqual([keepA]);
      }).toPass({ timeout: 10_000 });
    });
  });

  test('own tab group, and a moved float, get no center drop', async ({ mainPage: page }) => {
    const { panelId: panelIdA, homeId } = await setUp(page);
    const { panelId: panelIdB, tabId: residentB } = await openPanelToTheRight(page);

    /** Drag `webViewId` to `panelId`'s center, expect no indicator there, and release. */
    async function dragOverOwnCenter(webViewId: string, panelId: string): Promise<void> {
      await startDrag(page, webViewId);
      try {
        const content = await contentRectOf(page, panelId);
        await page.mouse.move(
          (content.left + content.right) / 2,
          (content.top + content.bottom) / 2,
          { steps: 10 },
        );
        // Positive control: the center target is there, so the absent indicator below is its own
        // refusal, not a target that never mounted.
        await expect(page.locator(`${panelSelector(panelId)} ${JOIN_ZONE}`)).toHaveCount(1);
        await page.waitForTimeout(500);
        expect(
          await readDropIndicator(page),
          'no drop indicator over its own center',
        ).toBeUndefined();
        // A refusal shows rc-dock's not-allowed badge on the drag icon.
        await expect(page.locator(NOT_ALLOWED_BADGE)).toHaveCount(1);
      } finally {
        await release(page);
      }
    }

    await test.step('the only tab of its tab group', async () => {
      await dragOverOwnCenter(residentB, panelIdB);
      const bars = await readBars(page);
      expect(bars.map((bar) => bar.tabIds)).toEqual([[homeId], [residentB]]);
      expect(bars.map((bar) => bar.panelId)).toEqual([panelIdA, panelIdB]);
    });

    await test.step('one of several tabs, not the last', async () => {
      const newB = await addNewTab(page, panelIdB);
      expect(await tabIdsOf(page, panelIdB)).toEqual([residentB, newB]);
      await dragOverOwnCenter(residentB, panelIdB);
      expect(await tabIdsOf(page, panelIdB)).toEqual([residentB, newB]);
      expect(await tabIdsOf(page, panelIdA)).toEqual([homeId]);
    });

    await test.step('a floating tab group moved over a docked group center', async () => {
      const floatId = await openFloat(page, 'platform.openSettings');
      const floatTabs = await tabIdsOf(page, floatId);
      await startDragAt(page, await emptyBarPoint(page, floatId));
      try {
        const content = await contentRectOf(page, panelIdA);
        await page.mouse.move(
          (content.left + content.right) / 2,
          (content.top + content.bottom) / 2,
          { steps: 10 },
        );
        // Positive control, as above: the target is mounted in the docked group.
        await expect(page.locator(`${panelSelector(panelIdA)} ${JOIN_ZONE}`)).toHaveCount(1);
        await page.waitForTimeout(500);
        expect(
          await readDropIndicator(page),
          'no drop indicator for a moved float',
        ).toBeUndefined();
        // A moved float passes through silently: no not-allowed badge either.
        await expect(page.locator(NOT_ALLOWED_BADGE)).toHaveCount(0);
      } finally {
        await release(page);
      }
      expect(await floatPanelIds(page)).toContain(floatId);
      expect(await tabIdsOf(page, floatId)).toEqual(floatTabs);
      expect(await tabIdsOf(page, panelIdA)).toEqual([homeId]);
    });

    await test.step('a tab dropped just inside a floating tab group edge joins it', async () => {
      const [floatId] = await floatPanelIds(page);
      const floatTabs = await tabIdsOf(page, floatId);
      const [movingTab] = await tabIdsOf(page, panelIdB);
      await startDrag(page, movingTab);
      try {
        const content = await contentRectOf(page, floatId);
        // A float has no split bands, so a point a few px inside its edge is still the join target.
        await page.mouse.move(content.left + 12, (content.top + content.bottom) / 2, {
          steps: 10,
        });
        await expect(page.locator(DROP_INDICATOR)).toBeVisible({ timeout: 3_000 });
      } finally {
        await release(page);
      }
      await expect(async () => {
        expect(await tabIdsOf(page, floatId)).toEqual([...floatTabs, movingTab]);
      }).toPass({ timeout: 10_000 });
    });
  });
});
