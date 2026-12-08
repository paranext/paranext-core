/**
 * Pop-ups of Simple mode's formatted view: the inline marker menu on `\` in the main text. Simple
 * mode's one view is an EDITABLE formatted view, so this spec needs no view switch. Power mode has
 * no such view: Standard view opens the platform's command palette on `\`, and its formatted
 * rendering is the read-only Preview, where `\` opens nothing.
 *
 * - With the right-click menu open, `\` neither opens the inline marker menu nor changes the text.
 *   The menu is the platform's own, in the app window's top document, and holds the keyboard while
 *   it is open, so the key goes to the menu. A positive control (the same key with the menu closed)
 *   shows the check is falsifiable.
 * - Neither `\` raises the view's "\ and // can't be typed" notice: the one pressed with the
 *   right-click menu open goes to the menu, and the web view's capture-phase listener takes the
 *   other before the editor can refuse it. A positive control (`//` typed into the text, which the
 *   editor does refuse) shows the toast probe sees that notice.
 * - The inline marker menu stays at interface scale and beside the text it was opened on while the
 *   text is zoomed and scrolled.
 *
 * Jonah 1 verse 2 holds "that great city" (`c-sharp/assets/WEB/32JONengWEBUS.SFM`).
 *
 * One test(): the isolated fixture starts a new app for every test(). Run: `npm run
 * test:e2e:isolated scripture-editor`.
 */
import { test, expect } from '../../../fixtures/isolated.fixture';
import { sleep, waitForAppReady } from '../../../fixtures/helpers';
import {
  boxOf,
  expectPopupBesideTriggerAndInsideFrame,
  expectSettledBeside,
  readCaretBox,
  scrollTextKeepingVisible,
  scrollTriggerNearPaneTop,
  zoomAreaTo,
} from '../../../fixtures/content-zoom-helpers';
import {
  getEditorFrame,
  makeSampleProjectEditable,
  navigateToolbarBcv,
  openEditableScriptureEditorForProject,
  platformContextMenu,
  SAMPLE_WEB_PROJECT_ID,
} from '../../../fixtures/scripture-editor-helpers';
import {
  clearRecordedToasts,
  installToastProbe,
  recordedToasts,
} from '../../../fixtures/toast-recorder';

/**
 * Budget for the double-rAF settle wait below, mirroring `WINDOW_WIDTH_RAF_SETTLE_TIMEOUT_MS` in
 * `helpers.ts`: Chromium's `backgroundThrottling` stops `requestAnimationFrame` entirely for a
 * hidden or occluded window, and `page.evaluate` (here, `Locator.evaluate`) carries no timeout of
 * its own, so this wait needs its own bound rather than relying on the test's overall timeout to
 * end it.
 */
const RAF_SETTLE_TIMEOUT_MS = 2_000;

/** The notice a hidden-marker view raises when it refuses a typed `\` or `//`. */
const TYPING_REFUSED_MESSAGE = "\\ and // can't be typed in this view.";

/**
 * How long a refused keystroke's notice may take to show. The checks that no notice appeared wait
 * this long, and the positive control at the end of the step proves a real one shows within it.
 */
const TYPING_NOTICE_SETTLE_MS = 5_000;

// DEV_NOISY=false: the noisy dev test layout replaces the normal layouts (see
// scroll-group-sync.spec.ts).
test.use({
  interfaceMode: 'simple',
  // Past first run, so Simple mode starts in the app rather than the setup wizard.
  seedSettings: { 'platform.firstRunComplete': true },
  electronLaunchOptions: { isolatedProjectRoot: true },
});

test.describe('scripture editor pop-ups in the Simple-mode view', () => {
  test('the inline marker menu stays at interface scale, and the backslash respects the right-click menu', async ({
    mainPage,
  }) => {
    // Heavy isolated test (own Electron instance, backend-readiness gates, several zoom gestures
    // each waiting on a debounced write). Give it Playwright's 3x "slow" budget for headroom.
    test.slow();

    // This is a Simple-mode spec, so the onboarding tour opens on its own; suppress it before its
    // full-screen overlay can intercept the BCV trigger click below.
    await waitForAppReady(mainPage);
    // No `waitForHomeTab` here: simple mode loads the static simpleLayout, which has NO Home tab
    // (simple-layout.data.ts). The open helper below carries its own app-readiness gates.
    await makeSampleProjectEditable();
    const editorId = await openEditableScriptureEditorForProject(mainPage, SAMPLE_WEB_PROJECT_ID);
    const editorFrame = await getEditorFrame(mainPage, editorId);
    const editorContainer = editorFrame.locator('.editor-container').first();
    await editorContainer.waitFor({ timeout: 60_000 });

    await navigateToolbarBcv(mainPage, 'Jonah 1:1');
    const mainInput = editorFrame.locator('.editor-input').first();
    await expect(mainInput).toContainText('word came to Jonah', { timeout: 60_000 });
    // The view every step below depends on: Simple mode's formatted view (`marker-hidden`), not
    // Standard view (`marker-editable`), whose `\` opens the platform's command palette instead.
    await expect(mainInput).toHaveClass(/\bmarker-hidden\b/, { timeout: 20_000 });
    await installToastProbe(mainPage);

    await test.step('the backslash neither opens the inline markers menu nor changes the text while the right-click menu is open', async () => {
      const contextMenu = platformContextMenu(mainPage);
      // A body paragraph that holds a verse and no note: a click at its centre moves the caret
      // rather than landing on a note caller, which would select that note in the footnotes pane.
      const versePara = editorContainer
        .locator('p.usfm_p:has(span.verse):not(:has(span.note))')
        .first();
      await expect(versePara).toBeVisible({ timeout: 30_000 });
      await versePara.click();
      const textBefore = await mainInput.evaluate((element) => element.textContent);
      await versePara.click({ button: 'right' });
      await expect(contextMenu).toBeVisible({ timeout: 15_000 });
      // The menu holds the keyboard once focus is inside it.
      await expect
        .poll(() => contextMenu.evaluate((element) => element.contains(document.activeElement)))
        .toBe(true);

      // The inline markers menu's search input (`.marker-menu-search`, the one class unique to this
      // popover's `CommandInput`) is the DOM signal to watch for: its `Popover` has no
      // `forceMount`, so nothing of it exists until React actually opens it. Watched inside the
      // EDITOR frame's own document — this popover renders there, not in the main page.
      await editorContainer.evaluate(() => {
        // Stashed on `window` so the disconnect-and-check call below can find the same observer and
        // flag; neither is part of the standard DOM typings.
        // eslint-disable-next-line no-type-assertion/no-type-assertion
        const w = window as unknown as {
          strayMarkerMenuObserver?: MutationObserver;
          strayMarkerMenuSeen?: boolean;
        };
        const markIfPresent = () => {
          if (document.querySelector('.marker-menu-search')) w.strayMarkerMenuSeen = true;
        };
        w.strayMarkerMenuSeen = false;
        markIfPresent();
        const observer = new MutationObserver(markIfPresent);
        observer.observe(document, { childList: true, subtree: true });
        w.strayMarkerMenuObserver = observer;
      });

      await clearRecordedToasts(mainPage);
      await mainPage.keyboard.press('\\');

      // The open is a synchronous React state update from a discrete keydown handler, so it has
      // committed (or not) by the time two animation frames inside the editor frame have run.
      // Raced against a bounded sleep, not awaited outright: a hidden/occluded window suspends
      // requestAnimationFrame indefinitely (see RAF_SETTLE_TIMEOUT_MS), so this must fail fast
      // instead of hanging — mirrors `setWindowWidth` in `helpers.ts`. `Promise.race` never cancels
      // its loser, so the `.catch(() => {})` keeps the abandoned `evaluate` call from surfacing as
      // an unhandled rejection once the window becomes visible again after the race has settled.
      await Promise.race([
        editorContainer
          .evaluate(
            () =>
              new Promise<void>((resolve) => {
                requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
              }),
          )
          .catch(() => {}),
        sleep(RAF_SETTLE_TIMEOUT_MS),
      ]);

      const strayMarkerMenuSeen = await editorContainer.evaluate(() => {
        // See the install call above for why this cast is needed.
        // eslint-disable-next-line no-type-assertion/no-type-assertion
        const w = window as unknown as {
          strayMarkerMenuObserver?: MutationObserver;
          strayMarkerMenuSeen?: boolean;
        };
        w.strayMarkerMenuObserver?.disconnect();
        w.strayMarkerMenuObserver = undefined;
        const result = w.strayMarkerMenuSeen;
        w.strayMarkerMenuSeen = undefined;
        return result;
      });
      expect(strayMarkerMenuSeen).toBe(false);
      await expect(contextMenu).toBeVisible();
      expect(await mainInput.evaluate((element) => element.textContent)).toBe(textBefore);

      // Positive control: the same backslash DOES open the inline markers menu once the context
      // menu is out of the way — proof the check above is falsifiable rather than vacuously true
      // because this view never opens that menu at all.
      await mainPage.keyboard.press('Escape');
      await expect(contextMenu).toHaveCount(0, { timeout: 15_000 });
      await versePara.click();
      await mainPage.keyboard.press('\\');
      const markerMenuSearch = editorFrame.locator('.marker-menu-search');
      await expect(markerMenuSearch).toBeVisible({ timeout: 15_000 });
      await mainPage.keyboard.press('Escape');
      await expect(markerMenuSearch).not.toBeVisible({ timeout: 15_000 });

      // Both `\` presses above were spent on a menu, swallowed or opened, so the view must not also
      // say the key can't be typed.
      await sleep(TYPING_NOTICE_SETTLE_MS);
      expect(
        await recordedToasts(mainPage),
        'a `\\` spent on a menu should not raise the "can\'t be typed" notice',
      ).not.toEqual(expect.arrayContaining([expect.stringContaining(TYPING_REFUSED_MESSAGE)]));

      // Positive control: the editor does refuse a typed `//` with that notice, and it shows within
      // the time waited above. The first `/` goes in and is taken back out.
      await mainPage.keyboard.press('/');
      await mainPage.keyboard.press('/');
      await expect
        .poll(() => recordedToasts(mainPage), {
          message: 'a typed `//` should raise the "can\'t be typed" notice',
          timeout: TYPING_NOTICE_SETTLE_MS,
        })
        .toEqual(expect.arrayContaining([expect.stringContaining(TYPING_REFUSED_MESSAGE)]));
      await mainPage.keyboard.press('Backspace');
    });

    await test.step('the inline marker menu stays at interface scale and follows the text', async () => {
      const text = mainInput.getByText('that great city', { exact: false }).first();
      const markerMenu = editorFrame.locator('[data-slot="popover-content"]').filter({
        has: editorFrame.locator('input'),
      });

      // The pop-up is anchored to the text caret, so its box is the trigger.
      const openMarkerMenu = async () => {
        await text.click();
        const caret = await scrollTriggerNearPaneTop(editorFrame, await readCaretBox(editorFrame));
        await mainPage.keyboard.press('\\');
        await expect(markerMenu).toBeVisible();
        await expect(markerMenu).not.toHaveAttribute('data-platform-content-zoom-root', /.*/);
        await expectSettledBeside(editorFrame, markerMenu, caret);
        return caret;
      };
      const closeMarkerMenu = async () => {
        await mainPage.keyboard.press('Escape');
        await expect(markerMenu).toBeHidden();
      };

      // The pop-up has a fixed width (500 px), so at interface scale its painted width is the same
      // at every text zoom.
      const widths = new Map<number, number>();
      // Sequential: each zoom level's pop-up must be opened, measured and closed before the next.
      /* eslint-disable no-await-in-loop */
      const factors = [1, 1.5, 2];
      for (let i = 0; i < factors.length; i += 1) {
        const factor = factors[i];
        await zoomAreaTo(mainPage, editorFrame, editorId, 'main', factor);
        await openMarkerMenu();
        widths.set(factor, (await boxOf(markerMenu)).width);
        await closeMarkerMenu();
      }
      /* eslint-enable no-await-in-loop */
      const atDefault = widths.get(1);
      if (!atDefault) throw new Error('No 100 % width recorded');
      [1.5, 2].forEach((factor) => {
        expect((widths.get(factor) ?? 0) / atDefault).toBeCloseTo(1, 1);
      });

      // Still at 200 %: scroll after opening, and the pop-up moves with its caret. The text
      // scrolls back up (a negative delta), which moves the trigger down: the trigger is parked
      // near the top of the pane, so scrolling the other way would take it out of the pane and
      // leave nothing to compare the pop-up's position against.
      const caretForMenu = await openMarkerMenu();
      const moved = await scrollTextKeepingVisible(editorFrame, -60, caretForMenu);
      await expect(async () =>
        expectPopupBesideTriggerAndInsideFrame(editorFrame, markerMenu, {
          ...caretForMenu,
          y: caretForMenu.y - moved,
        }),
      ).toPass({ timeout: 5_000 });
      await closeMarkerMenu();
    });
  });
});
