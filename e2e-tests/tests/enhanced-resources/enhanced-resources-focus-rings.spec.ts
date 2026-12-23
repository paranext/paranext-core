/**
 * Focus rings in the Enhanced Resource web view: its stylesheet draws no ring of its own on
 * `:focus-visible`, so each raw `<button>` that can take keyboard focus carries its own ring
 * classes, and the ring stays off where the user did not reach the control with the keyboard.
 *
 * Covered:
 *
 * - A Semantic Domain Viewer breadcrumb segment shows a 2px ring when reached with the keyboard.
 * - The same segment, after its menu is opened and closed with the mouse (by choosing a domain in the
 *   menu, and by clicking the segment again), holds focus with `data-quiet-focus` set and is drawn
 *   exactly as it is unfocused.
 * - The list that the viewer focuses when a mouse click opens it shows no ring.
 * - An encyclopedia article's inline image button shows a 2px ring when reached with the keyboard.
 *   This one needs an article with an inline image among the first few encyclopedia entries of the
 *   reference the resource opens at; without one it skips itself and says so.
 *
 * Styles are read once transitions and animations have settled: two animation frames, then every
 * running animation on the element finished.
 *
 * Runnability: a CDP-attach suite (`tests/enhanced-resources/`) that needs a dev app already
 * running in Power mode with a real Marble resource installed (`ESV16UK+`, the resource
 * `openEnhancedResource` opens), so it does not run in CI.
 *
 * `npx playwright test --config e2e-tests/playwright-cdp.config.ts
 * tests/enhanced-resources/enhanced-resources-focus-rings.spec.ts`
 */
import type { Locator } from '@playwright/test';
import { test, expect } from '../../fixtures/enhanced-resources.fixture';
import { waitForAppReady } from '../../fixtures/helpers';
import { closeAllNonHomeDockTabs, ER_FRAME_SELECTOR, openEnhancedResource } from './test-helpers';

/** The Semantic Domain Viewer's dialog surface (`semantic-domain-viewer.component.tsx`). */
const SDV_TESTID = 'semantic-domain-viewer';

/** How many encyclopedia entries to look through for an article with an inline image. */
const MAX_ENCYCLOPEDIA_ENTRIES_TO_TRY = 5;

/**
 * The element's computed `box-shadow` once its styles have settled: two animation frames (the first
 * lets a just-applied class take effect, the second lets it paint), then every running animation or
 * transition on it finished.
 */
async function readSettledBoxShadow(target: Locator): Promise<string> {
  return target.evaluate(async (element) => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });
    await Promise.all(
      // A canceled animation rejects `finished`; it no longer styles the element either.
      element.getAnimations().map((animation) => animation.finished.catch(() => undefined)),
    );
    return getComputedStyle(element).boxShadow;
  });
}

/** Whether the element matches `:focus-visible`, the state the ring classes are gated on. */
async function isFocusVisible(target: Locator): Promise<boolean> {
  return target.evaluate((element) => element.matches(':focus-visible'));
}

/**
 * The spread, in px, of each ring in a computed `box-shadow`: a layer with no offset and no blur
 * whose color is not fully transparent. Tailwind's `ring-*` utilities emit exactly that shape (its
 * unused ring and shadow slots compute to transparent layers, which are left out), so `ring-2`
 * yields `[2]` and an element with no ring yields `[]`.
 */
function ringSpreadsPx(boxShadow: string): number[] {
  if (boxShadow === 'none') return [];
  // Split on the commas between layers, not the ones inside a color function
  const layers = boxShadow.split(/,(?![^(]*\))/);
  return layers.flatMap((layer) => {
    const match = layer
      .trim()
      .match(/^(.*?)\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px(?:\s+inset)?$/);
    if (!match) return [];
    const [, color, offsetX, offsetY, blur, spread] = match;
    const isTransparent = color === 'transparent' || /^rgba\(.*,\s*0\)$/.test(color);
    if (isTransparent || Number(offsetX) !== 0 || Number(offsetY) !== 0 || Number(blur) !== 0)
      return [];
    return Number(spread) > 0 ? [Number(spread)] : [];
  });
}

test.describe('Enhanced Resources focus rings', () => {
  test.beforeEach(async ({ mainPage }) => {
    await closeAllNonHomeDockTabs(mainPage);
  });

  test.afterEach(async ({ mainPage }) => {
    await closeAllNonHomeDockTabs(mainPage);
  });

  test('a breadcrumb segment shows its ring from the keyboard and withholds it after a mouse close of its menu', async ({
    mainPage,
  }) => {
    test.skip(!!process.env.CI, 'Opens a real Marble resource — local runs only');
    await waitForAppReady(mainPage);
    await openEnhancedResource(mainPage);

    const frame = mainPage.frameLocator(ER_FRAME_SELECTOR);
    await expect(frame.getByTestId('er-scripture-pane')).toBeVisible({ timeout: 15_000 });
    const sdv = frame.getByTestId(SDV_TESTID);
    // Radix puts `aria-haspopup="menu"` on a dropdown menu trigger; the breadcrumb segments are the
    // only menu triggers in the viewer, and the measurement row beside them renders no buttons.
    const segments = sdv.locator('button[aria-haspopup="menu"]');
    const lastSegment = segments.last();
    const menu = frame.getByRole('menu');
    let unfocusedBoxShadow = '';

    await test.step('a mouse click on a sense domain opens the viewer with no ring on what it focuses', async () => {
      // The Dictionary tab is the default `activeTab`. Excludes `dictionary-entry-detail-*`, which
      // shares the `dictionary-entry-` prefix.
      const entryRow = frame
        .locator(
          '[data-testid^="dictionary-entry-"]:not([data-testid^="dictionary-entry-detail-"])',
        )
        .first();
      await expect(entryRow).toBeVisible({ timeout: 15_000 });
      await entryRow.click();
      // A sense's domain is a link only when it carries a domain path, which the viewer needs
      const domainLink = frame.locator('[data-testid^="dictionary-sense-domain-"]').first();
      await expect(
        domainLink,
        'expected the first entry to have a sense with a domain',
      ).toBeVisible({ timeout: 15_000 });
      await domainLink.click();
      await expect(sdv).toBeVisible({ timeout: 10_000 });

      // The viewer focuses its list on mount. That focus follows a mouse click, so the list's
      // `focus-visible` ring must stay off.
      const list = sdv.getByRole('listbox');
      await expect(list).toBeFocused();
      expect(ringSpreadsPx(await readSettledBoxShadow(list))).toEqual([]);
    });

    await test.step('the breadcrumb shows a path at least two domains deep', async () => {
      // A domain link opens the viewer at that domain's full path. The last segment must be below
      // the top level: a top-level domain in the menu only expands, so choosing it cannot close
      // the menu in the next steps.
      expect(await segments.count()).toBeGreaterThanOrEqual(2);
      await expect(lastSegment).not.toBeFocused();
      unfocusedBoxShadow = await readSettledBoxShadow(lastSegment);
      expect(ringSpreadsPx(unfocusedBoxShadow)).toEqual([]);
    });

    await test.step('keyboard focus on a segment shows a 2px ring', async () => {
      // `focus-visible` follows keyboard-originated focus, which a programmatic `.focus()` after a
      // mouse click is not. Land on the segment, then leave and re-enter it with the keyboard.
      await lastSegment.focus();
      await mainPage.keyboard.press('Shift+Tab');
      await mainPage.keyboard.press('Tab');
      await expect(lastSegment).toBeFocused();
      expect(await isFocusVisible(lastSegment)).toBe(true);
      expect(ringSpreadsPx(await readSettledBoxShadow(lastSegment))).toContain(2);
    });

    await test.step('choosing a domain in its menu with the mouse returns focus with no ring', async () => {
      await lastSegment.click();
      await expect(menu).toBeVisible({ timeout: 5_000 });
      // The segment's own domain is the selected tree item. Choosing it keeps the path, so the
      // segment stays mounted to take focus back. Below the top level, a tree item's label is the
      // last button in its row (the expand chevron, when present, comes first).
      const selectedItem = menu.locator('[role="treeitem"][aria-selected="true"]').first();
      await expect(selectedItem).not.toHaveAttribute('aria-level', '1');
      await selectedItem.locator(':scope > div > button').last().click();
      await expect(menu).toBeHidden({ timeout: 5_000 });

      await expect(lastSegment).toBeFocused();
      await expect(lastSegment).toHaveAttribute('data-quiet-focus', '');
      expect(await readSettledBoxShadow(lastSegment)).toBe(unfocusedBoxShadow);
    });

    await test.step('clicking the segment again to close its menu returns focus with no ring', async () => {
      await lastSegment.click();
      await expect(menu).toBeVisible({ timeout: 5_000 });
      // A raw press where the segment sits. The open menu is modal, so the press lands outside it
      // and dismisses it, the way a user clicks the segment again to close its menu. The menu opens
      // beside the segment, never over it.
      const box = await lastSegment.boundingBox();
      if (!box) throw new Error('Breadcrumb segment has no bounding box');
      await mainPage.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await expect(menu).toBeHidden({ timeout: 5_000 });
      await expect(sdv).toBeVisible();

      await expect(lastSegment).toBeFocused();
      await expect(lastSegment).toHaveAttribute('data-quiet-focus', '');
      expect(await readSettledBoxShadow(lastSegment)).toBe(unfocusedBoxShadow);
    });
  });

  test('an article inline image button shows its ring from the keyboard', async ({ mainPage }) => {
    test.skip(!!process.env.CI, 'Opens a real Marble resource — local runs only');
    await waitForAppReady(mainPage);
    await openEnhancedResource(mainPage);

    const frame = mainPage.frameLocator(ER_FRAME_SELECTOR);
    await expect(frame.getByTestId('er-scripture-pane')).toBeVisible({ timeout: 15_000 });
    await frame.getByRole('tab', { name: /^Encyclopedia$/i }).click();

    const entryRows = frame.locator(
      '[data-testid^="encyclopedia-entry-"]:not([data-testid^="encyclopedia-entry-detail-"])',
    );
    await expect(entryRows.first()).toBeVisible({ timeout: 15_000 });
    const articleViewer = frame.getByTestId('article-viewer');
    const imageButtons = articleViewer.locator('[data-testid^="article-image-"]');

    // Which articles carry inline images depends on the installed resource, so look through the
    // first few entries for one.
    const entriesToTry = Math.min(await entryRows.count(), MAX_ENCYCLOPEDIA_ENTRIES_TO_TRY);
    let foundImage = false;
    // Sequential on purpose: each entry is tried only after the previous one's dialog has closed
    /* eslint-disable no-await-in-loop */
    for (let index = 0; index < entriesToTry && !foundImage; index += 1) {
      await entryRows.nth(index).click();
      const articleLink = frame.locator('[data-testid^="encyclopedia-article-link-"]').first();
      await expect(articleLink).toBeVisible({ timeout: 10_000 });
      await articleLink.click();
      await expect(articleViewer.locator('[data-testid^="article-renderer-"]')).toBeVisible({
        timeout: 15_000,
      });
      foundImage = (await imageButtons.count()) > 0;
      if (!foundImage) {
        await mainPage.keyboard.press('Escape');
        await expect(articleViewer).toBeHidden({ timeout: 5_000 });
      }
    }
    /* eslint-enable no-await-in-loop */
    test.skip(
      !foundImage,
      `None of the first ${entriesToTry} encyclopedia articles has an inline image`,
    );

    const imageButton = imageButtons.first();
    // Focus-visible ring classes only: unfocused, or focused by the dialog after a mouse click, the
    // button draws no ring
    expect(ringSpreadsPx(await readSettledBoxShadow(imageButton))).toEqual([]);

    // `focus-visible` follows keyboard-originated focus; leave and re-enter with the keyboard
    await imageButton.focus();
    await mainPage.keyboard.press('Shift+Tab');
    await mainPage.keyboard.press('Tab');
    await expect(imageButton).toBeFocused();
    expect(await isFocusVisible(imageButton)).toBe(true);
    expect(ringSpreadsPx(await readSettledBoxShadow(imageButton))).toContain(2);
  });
});
