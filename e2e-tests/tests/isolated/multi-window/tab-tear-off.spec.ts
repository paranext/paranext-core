/**
 * Tearing a tab off: releasing a dragged tab outside every window of the app opens it in a new
 * window there (Power mode).
 *
 * The drag is rc-dock's real drag in the real source window, driven by Playwright's mouse, and the
 * main process's real drag session decides what the release does. Playwright's mouse belongs to one
 * page: it can go past the page's edges, where the page still gets its moves and its release (the
 * source window decides from that release whether it was inside the window, so every drag here but
 * the one checking a release inside the window is taken past the edge), but it cannot reach the
 * screen around the window. So the one stand-in is where the main process thinks the pointer is:
 * the spec replaces Electron's `screen.getCursorScreenPoint` in the main process, which the drag
 * session reads on every poll, and puts the original back afterwards. Everything the app does with
 * that point — tracking, the release, the move, the new window's placement — is the app's own
 * code.
 *
 * One test, one launch, steps in order:
 *
 * 1. Escape while the tab is outside the window cancels: nothing moves, no window opens. A release
 *    inside the window stays rc-dock's even while the main process reads the pointer outside it.
 * 2. Releasing outside every window opens the tab in a new window, and only that tab moves.
 * 3. The new window lies on the display, at least the minimum window size.
 * 4. The only tab of a window other than the main one does not tear off: that window would close
 *    without it. Its label shows over another window of the app, where it can drop, but not over no
 *    window, where releasing it does nothing.
 * 5. The main window's only tab tears off, and the main window then shows Home.
 * 6. No window of the floating label is left behind once a drag ends, hidden or not.
 *
 * Asserted on web view ids, never on tab counts alone (see
 * `web-view-move-between-windows.spec.ts`).
 *
 * Not covered here: a release over another window of the app. The source window holds the OS
 * pointer during a real drag, so whether the window under the release point is covered by another
 * application is learned from the OS pointer event that window gets after the release — which a
 * synthetic pointer cannot produce. That path is not covered by this spec and needs a manual check;
 * its pure logic is covered by the unit tests of `tab-drag-session.util.ts` and
 * `tab-drop-target.service.ts`.
 *
 * ## How to run
 *
 * `npm run test:e2e:isolated multi-window`
 */
import type { ElectronApplication, Page } from '@playwright/test';
import { test, expect } from '../../../fixtures/isolated.fixture';
import { waitForAppReady } from '../../../fixtures/helpers';
import { startDrag as startDragInPage, tabButton } from '../../../fixtures/dock-tab-helpers';
import {
  WINDOW_COUNT_STABLE_MS,
  createStepLogger,
  expectWindowDockHasOnlyHomeTab,
  focusWindowAndWaitForRouting,
  getAppPages,
  getFocusedWindowId,
  getHeldWebViewIds,
  getHomeTabWebViewId,
  getWindowIdOfPage,
  homeTabTitle,
  pollUntil,
  waitForAppWindowCount,
  withPlatformWindow,
} from './multi-window.util';

const NEW_TAB_WEB_VIEW_TYPE = 'platformGetResources.newTab';
/** `WINDOW_MIN_WIDTH_PX` in `src/shared/models/window-constraints.model.ts` */
const WINDOW_MIN_WIDTH_PX = 900;
/** Comfortably longer than the drag session's 8 ms pointer poll */
const POINTER_SETTLE_MS = 200;

type ScreenPoint = { x: number; y: number };

/**
 * Make the main process read `point` as the pointer (in place of the OS pointer), or `undefined` to
 * give it the OS pointer back.
 *
 * `screen` in the main process is a proxy whose writes land on Electron's real `Screen` object, so
 * assigning `getCursorScreenPoint` replaces what the drag session reads. The original is saved
 * once, the first time, and every later call assigns either a stub or that saved original: saving
 * it again would save a stub, and deleting the property would not restore it. A stubbed point is
 * read back before returning, so a stub that did not take fails here rather than as a drag that
 * never left the window.
 */
async function setTestPointer(
  electronApp: ElectronApplication,
  point: ScreenPoint | undefined,
): Promise<void> {
  await electronApp.evaluate(({ screen }, stubbedPoint) => {
    // Spelled out here: the function runs in the main process, so it cannot close over a constant
    const savedOriginalKey = '__e2eCursorOriginal';
    let original: typeof screen.getCursorScreenPoint | undefined = Reflect.get(
      globalThis,
      savedOriginalKey,
    );
    if (!original) {
      original = screen.getCursorScreenPoint;
      Reflect.set(globalThis, savedOriginalKey, original);
    }
    screen.getCursorScreenPoint = stubbedPoint ? () => ({ ...stubbedPoint }) : original;
    if (!stubbedPoint) return;
    const read = screen.getCursorScreenPoint();
    if (read.x !== stubbedPoint.x || read.y !== stubbedPoint.y)
      throw new Error(
        `screen.getCursorScreenPoint reads ${JSON.stringify(read)}, not the stubbed ${JSON.stringify(stubbedPoint)}`,
      );
  }, point);
}

/**
 * Start dragging a tab, then take Playwright's mouse past the page's left edge, as a real drag out
 * of the window goes: rc-dock then has no drop target in the page, and the release that follows is
 * outside the page, where the source window's tracker reads it. Fails here if the page did not see
 * the mouse there, rather than later as a release the app took for one inside the window.
 */
async function startDrag(page: Page, webViewId: string): Promise<void> {
  await startDragInPage(page, webViewId);
  const outsideX = -40;
  await page.evaluate(() => {
    // An earlier drag's reading must not stand in for this one's
    Reflect.deleteProperty(globalThis, '__e2eFirstMouseMoveX');
    document.addEventListener(
      'mousemove',
      (event) => Reflect.set(globalThis, '__e2eFirstMouseMoveX', event.clientX),
      { capture: true, once: true },
    );
  });
  await page.mouse.move(outsideX, 20);
  const seenX: unknown = await page.evaluate(() => Reflect.get(globalThis, '__e2eFirstMouseMoveX'));
  if (typeof seenX !== 'number' || seenX >= 0)
    throw new Error(`the page saw the mouse at x ${seenX}, not past its left edge`);
}

/**
 * Whether the floating label that follows a dragged tab outside its window is showing: the one
 * visible window of the app that cannot take focus. Shows that the main process is tracking the
 * drag.
 */
async function isDragLabelShown(electronApp: ElectronApplication): Promise<boolean> {
  return electronApp.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().some(
      (win) =>
        win.isVisible() && !win.isFocusable() && win.webContents.getURL().startsWith('data:'),
    ),
  );
}

/**
 * Whether a window of the floating label exists, shown or hidden. A hidden one left after a drag
 * would keep the app running once the user closed every other window.
 */
async function hasDragLabelWindow(electronApp: ElectronApplication): Promise<boolean> {
  // The label is the window that cannot take focus and shows an inline `data:` page, or no page
  // yet while it loads; every app window loads the renderer from a URL
  return electronApp.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().some((win) => {
      const url = win.webContents.getURL();
      return !win.isFocusable() && (url === '' || url.startsWith('data:'));
    }),
  );
}

/** A screen point outside every window of the app, on the display `windowId` is on */
async function pointOutsideWindows(
  electronApp: ElectronApplication,
  windowId: string,
): Promise<ScreenPoint> {
  return withPlatformWindow(electronApp, windowId, (win, { BrowserWindow, screen }) => {
    const { workArea } = screen.getDisplayMatching(win.getBounds());
    const windowRects = BrowserWindow.getAllWindows()
      .filter((other) => other.isVisible())
      .map((other) => other.getBounds());
    // Scan the work area for a point no window covers, starting from its far corner
    for (let y = workArea.y + workArea.height - 20; y > workArea.y; y -= 40)
      for (let x = workArea.x + workArea.width - 20; x > workArea.x; x -= 40)
        if (
          !windowRects.some((r) => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height)
        )
          return { x, y };
    throw new Error('every point of the work area is covered by a window of the app');
  });
}

/** A screen point over `windowId`'s content that no other window of the app covers */
async function pointOverOnly(
  electronApp: ElectronApplication,
  windowId: string,
): Promise<ScreenPoint> {
  return withPlatformWindow(electronApp, windowId, (win, { BrowserWindow }) => {
    const content = win.getContentBounds();
    const otherRects = BrowserWindow.getAllWindows()
      .filter((other) => other.id !== win.id && other.isVisible())
      .map((other) => other.getBounds());
    for (let y = content.y + 20; y < content.y + content.height; y += 40)
      for (let x = content.x + 20; x < content.x + content.width; x += 40)
        if (
          !otherRects.some((r) => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height)
        )
          return { x, y };
    throw new Error('other windows of the app cover all of this one');
  });
}

/** Open a New Tab web view in a tab group of its own, so the window holds two tabs */
async function openNewTab(page: Page): Promise<string> {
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
  await expect(tabButton(page, tabId)).toBeVisible({ timeout: 30_000 });
  return tabId;
}

test.use({
  interfaceMode: 'power',
  seedSettings: { 'platform.firstRunComplete': true },
  electronLaunchOptions: { isolatedProjectRoot: true },
});

test.describe('tearing a tab off', () => {
  test.setTimeout(480_000);

  test("a tab released outside every window opens in a new window; Escape and a closing window's only tab do not", async ({
    electronApp,
    mainPage,
  }) => {
    const logStep = createStepLogger('tab-tear-off');
    await waitForAppReady(mainPage, { timeout: 180_000 });
    await expect(homeTabTitle(mainPage)).toBeVisible({ timeout: 60_000 });
    await waitForAppWindowCount(electronApp, 1, 60_000, 'the app to start with one window');
    const window1Id = getWindowIdOfPage(mainPage);
    const homeId = await getHomeTabWebViewId(mainPage);
    const newTabId = await openNewTab(mainPage);
    await focusWindowAndWaitForRouting(electronApp, window1Id);
    const outside = await pointOutsideWindows(electronApp, window1Id);

    await test.step('Escape outside the window cancels the drag', async () => {
      await startDrag(mainPage, newTabId);
      await setTestPointer(electronApp, outside);
      await mainPage.waitForTimeout(POINTER_SETTLE_MS);
      // The control: the drag is tracked, so what Escape does below is the cancel, not a drag that
      // never began
      await expect.poll(() => isDragLabelShown(electronApp), { timeout: 10_000 }).toBe(true);
      await mainPage.keyboard.press('Escape');
      await mainPage.mouse.up();
      await waitForAppWindowCount(electronApp, 1, 30_000, 'Escape to open no window', {
        stableForMs: WINDOW_COUNT_STABLE_MS,
      });
      // Only now: the main process reads the pointer when the source's end request arrives, which
      // is after the mouse-up
      await setTestPointer(electronApp, undefined);
      expect((await getHeldWebViewIds(mainPage)).sort()).toEqual([homeId, newTabId].sort());
      expect(await hasDragLabelWindow(electronApp)).toBe(false);
      logStep('Escape moved nothing');
    });

    await test.step('a release inside the window does not tear off, wherever the main process reads the pointer', async () => {
      await focusWindowAndWaitForRouting(electronApp, window1Id);
      // The mouse stays in the page: the release below is inside the source window, as a fast flick
      // released just inside its edge is, while the pointer the main process reads has moved out
      await startDragInPage(mainPage, newTabId);
      await setTestPointer(electronApp, outside);
      // The control: the main process sees the pointer outside every window, so deciding from the
      // pointer alone would tear the tab off
      await expect.poll(() => isDragLabelShown(electronApp), { timeout: 10_000 }).toBe(true);
      await mainPage.mouse.up();
      await waitForAppWindowCount(
        electronApp,
        1,
        30_000,
        'a release inside the window to open none',
        {
          stableForMs: WINDOW_COUNT_STABLE_MS,
        },
      );
      // Only now: until the end request has been handled, a main process that decided from the
      // pointer would still read it outside every window
      await setTestPointer(electronApp, undefined);
      expect((await getHeldWebViewIds(mainPage)).sort()).toEqual([homeId, newTabId].sort());
      expect(await hasDragLabelWindow(electronApp)).toBe(false);
      logStep('a release inside the window moved nothing');
    });

    let createdPage: Page | undefined;
    await test.step('releasing outside every window tears the tab off into a new window', async () => {
      await focusWindowAndWaitForRouting(electronApp, window1Id);
      await startDrag(mainPage, newTabId);
      await setTestPointer(electronApp, outside);
      await expect.poll(() => isDragLabelShown(electronApp), { timeout: 10_000 }).toBe(true);
      await mainPage.mouse.up();
      await waitForAppWindowCount(electronApp, 2, 120_000, 'the torn-off tab to get a window', {
        stableForMs: WINDOW_COUNT_STABLE_MS,
      });
      expect(await hasDragLabelWindow(electronApp)).toBe(false);
      await setTestPointer(electronApp, undefined);
      createdPage = getAppPages(electronApp).find((page) => getWindowIdOfPage(page) !== window1Id);
      if (!createdPage) throw new Error('no second window');
      const created = createdPage;
      await pollUntil(
        async () => getHeldWebViewIds(created),
        (ids) => ids.length === 1 && ids[0] === newTabId,
        120_000,
        'the new window to hold the torn-off tab and nothing else',
      );
      expect(await getHeldWebViewIds(mainPage)).toEqual([homeId]);
      logStep(`tab ${newTabId} moved to window ${getWindowIdOfPage(created)}`);
    });

    await test.step('the new window lies on the display, at least the minimum size', async () => {
      if (!createdPage) throw new Error('no second window');
      const placement = await withPlatformWindow(
        electronApp,
        getWindowIdOfPage(createdPage),
        (win, { screen }) => ({
          bounds: win.getBounds(),
          workArea: screen.getDisplayMatching(win.getBounds()).workArea,
        }),
      );
      const { bounds, workArea } = placement;
      expect(bounds.width).toBeGreaterThanOrEqual(WINDOW_MIN_WIDTH_PX);
      expect(bounds.x).toBeGreaterThanOrEqual(workArea.x);
      expect(bounds.y).toBeGreaterThanOrEqual(workArea.y);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(workArea.x + workArea.width);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(workArea.y + workArea.height);
    });

    await test.step('the only tab of a window that would close without it does not tear off, and shows no label where it would not', async () => {
      if (!createdPage) throw new Error('no second window');
      const createdId = getWindowIdOfPage(createdPage);
      await focusWindowAndWaitForRouting(electronApp, createdId);
      // Focusing minimizes every other window, and a minimized window is no drop target. Where the
      // OS honors that (macOS), window 1 has to come back before the drag can show a label over it.
      // macOS animates the minimize, and a window still on its way down reads as not minimized, so
      // window 1 counts as back only once two reads a poll apart both find it shown. Restoring it
      // can take focus, so the new window takes it back without minimizing anything; as in
      // `focusWindowAndWaitForRouting`, its focus notification is emitted directly when the OS does
      // not activate it (an app that is not the frontmost one is not activated on request)
      const restoreStartTime = Date.now();
      let wasWindow1ShownLastPoll = false;
      await pollUntil(
        async () => {
          const isWindow1Shown = await withPlatformWindow(electronApp, window1Id, (win) => {
            if (win.isMinimized()) win.restore();
            return win.isVisible() && !win.isMinimized();
          });
          await withPlatformWindow(
            electronApp,
            createdId,
            (win, _electron, simulateFocusDelivery) => {
              win.focus();
              if (simulateFocusDelivery) win.emit('focus');
            },
            Date.now() - restoreStartTime >= 2_000,
          );
          const isWindow1Back = isWindow1Shown && wasWindow1ShownLastPoll;
          wasWindow1ShownLastPoll = isWindow1Shown;
          return { isWindow1Back, focusedId: await getFocusedWindowId() };
        },
        ({ isWindow1Back, focusedId }) => isWindow1Back && focusedId === createdId,
        30_000,
        `window ${window1Id} to be shown and window ${createdId} to have focus again`,
      );
      const outsideBoth = await pointOutsideWindows(electronApp, createdId);
      const overWindow1 = await pointOverOnly(electronApp, window1Id);
      await startDrag(createdPage, newTabId);
      // The control: over another window, where the tab can drop, the label shows, so the drag is
      // tracked and what follows is the only-tab rule, not a drag the main process never saw
      await setTestPointer(electronApp, overWindow1);
      await expect.poll(() => isDragLabelShown(electronApp), { timeout: 10_000 }).toBe(true);
      // Over no window a release does nothing for this tab, so no label promises a tear-off there
      await setTestPointer(electronApp, outsideBoth);
      await expect.poll(() => isDragLabelShown(electronApp), { timeout: 10_000 }).toBe(false);
      // Hidden, not gone: a drag that ended would remove the label's window, and hide it as well
      expect(await hasDragLabelWindow(electronApp)).toBe(true);
      await createdPage.mouse.up();
      await waitForAppWindowCount(electronApp, 2, 30_000, 'an only tab to stay put', {
        stableForMs: WINDOW_COUNT_STABLE_MS,
      });
      await setTestPointer(electronApp, undefined);
      expect(await getHeldWebViewIds(createdPage)).toEqual([newTabId]);
      expect(await hasDragLabelWindow(electronApp)).toBe(false);
    });

    await test.step("the main window's only tab tears off, and the main window then shows Home", async () => {
      if (!createdPage) throw new Error('no second window');
      const knownWindowIds = [window1Id, getWindowIdOfPage(createdPage)];
      // Window 1 is the main window, and Home has been its only tab since the tear-off above
      expect(await getHeldWebViewIds(mainPage)).toEqual([homeId]);
      await focusWindowAndWaitForRouting(electronApp, window1Id);
      const outsideAll = await pointOutsideWindows(electronApp, window1Id);
      await startDrag(mainPage, homeId);
      await setTestPointer(electronApp, outsideAll);
      // The control: this tab can tear off, so its label follows it over no window
      await expect.poll(() => isDragLabelShown(electronApp), { timeout: 10_000 }).toBe(true);
      await mainPage.mouse.up();
      await waitForAppWindowCount(
        electronApp,
        3,
        120_000,
        'the torn-off Home tab to get a window',
        {
          stableForMs: WINDOW_COUNT_STABLE_MS,
        },
      );
      expect(await hasDragLabelWindow(electronApp)).toBe(false);
      await setTestPointer(electronApp, undefined);
      const tornOffPage = getAppPages(electronApp).find(
        (page) => !knownWindowIds.includes(getWindowIdOfPage(page)),
      );
      if (!tornOffPage) throw new Error('no third window');
      await pollUntil(
        async () => getHeldWebViewIds(tornOffPage),
        (ids) => ids.length === 1 && ids[0] === homeId,
        120_000,
        'the new window to hold the torn-off Home tab and nothing else',
      );
      // Emptied, the main window stays open (the window count held at 3) and docks a Home of its own
      await expectWindowDockHasOnlyHomeTab(mainPage);
      expect(await getHeldWebViewIds(mainPage)).not.toContain(homeId);
      logStep(
        `the main window's only tab ${homeId} moved to window ${getWindowIdOfPage(tornOffPage)}`,
      );
    });
  });
});
