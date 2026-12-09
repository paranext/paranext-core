/**
 * A floating tab group opens with its tab header inside the window, even in a window too short for
 * the size the float asks for, so it can always be dragged and closed. Its bottom may hang off.
 *
 * Covers "Float tab" from a tab's menu, twice (the second float must not cover the first one's
 * header), and Settings, a dialog-like tab that opens floating. The window is 450px high: shorter
 * than the 600px "Float tab" asks for and the 600px Settings asks for.
 *
 * ## How to run
 *
 * `npm run test:e2e:isolated docking`
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../../../fixtures/isolated.fixture';
import { waitForAppReady } from '../../../fixtures/helpers';
import {
  floatPanelIds,
  floatTabFromMenu,
  openFloat,
  panelLocator,
  panelSelector,
  readBars,
  waitForFirstLayoutLoad,
} from '../../../fixtures/dock-tab-helpers';

/**
 * Wait until the float `panelId`'s tab header row is wholly inside the window and is what the
 * pointer would hit at its middle, not something drawn over it.
 */
async function expectHeaderInReach(page: Page, panelId: string, label: string): Promise<void> {
  await expect(async () => {
    const header = await page.evaluate((selector) => {
      const bar = document.querySelector(`${selector} .dock-bar`);
      if (!bar) return undefined;
      const rect = bar.getBoundingClientRect();
      const x = (rect.left + rect.right) / 2;
      const y = (rect.top + rect.bottom) / 2;
      return {
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rect.right,
        windowWidth: window.innerWidth,
        windowHeight: window.innerHeight,
        isOnTop: !!document.elementFromPoint(x, y)?.closest(selector),
      };
    }, panelSelector(panelId));
    expect(header, `${label}: the float has a tab header`).toBeDefined();
    if (!header) return;
    expect(header.top, `${label}: header top inside the window`).toBeGreaterThanOrEqual(0);
    expect(header.bottom, `${label}: header bottom inside the window`).toBeLessThanOrEqual(
      header.windowHeight,
    );
    expect(header.left, `${label}: header left inside the window`).toBeGreaterThanOrEqual(0);
    expect(header.right, `${label}: header right inside the window`).toBeLessThanOrEqual(
      header.windowWidth,
    );
    expect(header.isOnTop, `${label}: nothing covers the header`).toBe(true);
  }).toPass({ timeout: 10_000 });
}

/** Close the float's only tab with its close button, and wait for the float to go. */
async function closeWithButton(page: Page, panelId: string): Promise<void> {
  const tab = panelLocator(page, panelId).locator('.dock-bar .dock-tab').first();
  await tab.hover();
  await tab.locator('.dock-tab-close-btn').click();
  await expect.poll(() => floatPanelIds(page), { timeout: 15_000 }).not.toContain(panelId);
}

test.use({
  // Power mode for "Float tab" on Home; firstRunComplete because the wizard is a modal that
  // aria-hides the app. DEV_NOISY=false gives the window the single-Home-tab layout.
  interfaceMode: 'power',
  seedSettings: { 'platform.firstRunComplete': true },
  electronLaunchOptions: { isolatedProjectRoot: true },
  windowSize: { width: 1280, height: 450 },
});

test.describe('a float opened in a short window', () => {
  test.setTimeout(300_000);

  test('opens with its tab header in reach', async ({ mainPage: page }) => {
    await waitForAppReady(page, { timeout: 180_000 });
    await waitForFirstLayoutLoad(page);

    let homeId = '';
    await expect(async () => {
      const bars = await readBars(page);
      expect(bars).toHaveLength(1);
      expect(bars[0].tabIds).toHaveLength(1);
      [homeId] = bars[0].tabIds;
    }).toPass({ timeout: 60_000 });

    /**
     * Wait for the Home that refills the docked area once its only tab floats, and answer its id.
     * Closing a float before it lands would leave a window with nothing in it.
     */
    async function refilledHomeId(floatedTabIds: string[]): Promise<string> {
      let refillId = '';
      await expect(async () => {
        const docked = (await readBars(page))
          .flatMap((bar) => bar.tabIds)
          .filter((id) => !floatedTabIds.includes(id));
        expect(docked, 'a Home docked in place of the floated tab').toHaveLength(1);
        [refillId] = docked;
      }).toPass({ timeout: 30_000 });
      return refillId;
    }

    await test.step('"Float tab", twice', async () => {
      const firstFloatId = await floatTabFromMenu(page, homeId);
      await expectHeaderInReach(page, firstFloatId, 'Float tab');
      const secondHomeId = await refilledHomeId([homeId]);

      // The second float would open exactly where the first one is, so it opens a step down and
      // to the right instead, leaving the first one's tab header uncovered
      const secondFloatId = await floatTabFromMenu(page, secondHomeId);
      await expectHeaderInReach(page, secondFloatId, 'second Float tab');
      await expectHeaderInReach(page, firstFloatId, 'first Float tab, after the second');
      await refilledHomeId([homeId, secondHomeId]);

      await closeWithButton(page, secondFloatId);
      await closeWithButton(page, firstFloatId);
    });

    await test.step('Settings', async () => {
      const settingsId = await openFloat(page, 'platform.openSettings');
      await expectHeaderInReach(page, settingsId, 'Settings');
      await closeWithButton(page, settingsId);
    });
  });
});
