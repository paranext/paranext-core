/**
 * Dropping a dragged tab on the centre of a tab group's content, end to end with rc-dock's real
 * drag manager.
 *
 * Every Power-mode tab group mounts a centre drop target (`tab-group-join-drop-zone.component.tsx`)
 * while a tab is being dragged: releasing there joins that tab group, as its last and active tab.
 * The bands along each edge stay rc-dock's own edge-split layer. Whether the centre target really
 * sits above that layer, and whether its CSS inset matches the band rule, only shows in a real
 * window — unit tests have no layout.
 *
 * Three tests, each launching its own Electron instance:
 *
 * 1. A tab released on another tab group's centre joins it, last and active, with the drop indicator
 *    over the whole tab group; the centre target's rect is the edge layer's rect minus one band
 *    (30%, capped at 150 px) per side.
 * 2. A tab released in a band still splits: it lands in a new tab group, not in the one it was over.
 * 3. A tab group's only tab over its own centre shows no drop indicator, and releasing it there
 *    changes nothing.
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
  panelSelector,
  readBars,
  startDrag,
  tabIdsOf,
} from '../../../fixtures/dock-tab-helpers';

const NEW_TAB_WEB_VIEW_TYPE = 'platformGetResources.newTab';

/** The centre target's class, from `tab-group-join-drop-zone.component.tsx`. */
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

test.describe('tab group centre drop', () => {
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

  test('a tab released on the centre joins that tab group, last and active', async ({
    mainPage: page,
  }) => {
    const { panelId: panelIdA, homeId } = await setUp(page);
    const keepA = await addNewTab(page, panelIdA);
    const { panelId: panelIdB, tabId: residentB } = await openPanelToTheRight(page);

    await startDrag(page, homeId);
    try {
      const content = await contentRectOf(page, panelIdB);
      const centre = {
        x: (content.left + content.right) / 2,
        y: (content.top + content.bottom) / 2,
      };
      await page.mouse.move(centre.x, centre.y, { steps: 10 });

      await test.step('the centre target is the content minus one band per side', async () => {
        const zone = await rectOf(page, `${panelSelector(panelIdB)} ${JOIN_ZONE}`);
        expect(zone, 'centre target mounted during the drag').toBeDefined();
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
      expect(await tabIdsOf(page, panelIdA)).toEqual([keepA]);
      expect(await activeTabOf(page, panelIdB)).toBe(homeId);
    }).toPass({ timeout: 10_000 });
    await expect(page.locator(JOIN_ZONE), 'centre target unmounted after the drag').toHaveCount(0);
  });

  test('a tab released in a band still splits the tab group', async ({ mainPage: page }) => {
    const { panelId: panelIdA, homeId } = await setUp(page);
    await addNewTab(page, panelIdA);
    const { panelId: panelIdB, tabId: residentB } = await openPanelToTheRight(page);
    const panelCountBefore = (await readBars(page)).length;

    await startDrag(page, homeId);
    try {
      const content = await contentRectOf(page, panelIdB);
      const centreY = (content.top + content.bottom) / 2;
      // Enter through the centre first, so the band is reached from inside the centre target, then
      // move into the right band, a few px inside the edge.
      await page.mouse.move((content.left + content.right) / 2, centreY, { steps: 10 });
      await page.mouse.move(content.right - 10, centreY, { steps: 10 });
      await expect(page.locator(DROP_INDICATOR)).toBeVisible({ timeout: 3_000 });
    } finally {
      await release(page);
    }

    await expect(async () => {
      const bars = await readBars(page);
      expect(bars.length).toBe(panelCountBefore + 1);
      expect(await tabIdsOf(page, panelIdB)).toEqual([residentB]);
      const homePanel = bars.find((bar) => bar.tabIds.includes(homeId));
      expect(homePanel?.panelId).not.toBe(panelIdA);
      expect(homePanel?.tabIds).toEqual([homeId]);
    }).toPass({ timeout: 10_000 });
  });

  test("a tab group's only tab over its own centre offers no drop", async ({ mainPage: page }) => {
    const { panelId: panelIdA, homeId } = await setUp(page);
    const { panelId: panelIdB, tabId: residentB } = await openPanelToTheRight(page);

    await startDrag(page, residentB);
    try {
      const content = await contentRectOf(page, panelIdB);
      await page.mouse.move(
        (content.left + content.right) / 2,
        (content.top + content.bottom) / 2,
        { steps: 10 },
      );
      // Positive control: the centre target is there, so the absent indicator below is its own
      // refusal, not a target that never mounted.
      await expect(page.locator(`${panelSelector(panelIdB)} ${JOIN_ZONE}`)).toHaveCount(1);
      await page.waitForTimeout(500);
      expect(
        await readDropIndicator(page),
        'no drop indicator over its own centre',
      ).toBeUndefined();
    } finally {
      await release(page);
    }

    const bars = await readBars(page);
    expect(bars.map((bar) => bar.tabIds)).toEqual([[homeId], [residentB]]);
    expect(bars.map((bar) => bar.panelId)).toEqual([panelIdA, panelIdB]);
  });
});
