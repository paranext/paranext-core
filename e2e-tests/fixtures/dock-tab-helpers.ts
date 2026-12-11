/** Helpers shared by the e2e specs that read rc-dock's tab bars and drag its tabs in a real window. */
import { type Locator, type Page, expect } from '@playwright/test';
import { sendCommandFromPageWithoutWaiting, waitForDockLayoutLoaded } from './helpers';

/** The global overlay rc-dock positions over whatever drop target the pointer is on. */
export const DROP_INDICATOR = '.dock-layout > .dock-drop-indicator';

/** Appended to `<body>` by rc-dock's drag manager for the duration of a tab drag. */
export const DRAGGING_LAYER = 'body > .dragging-layer';

/** One dock panel's id and the web view ids of its tabs, in DOM order. */
export type TabBar = { panelId: string; tabIds: string[] };

/** A viewport point, as the mouse sees it. */
export type Point = { x: number; y: number };

/** Each dock panel's id and the web view ids of its tabs, in DOM order. */
export async function readBars(page: Page): Promise<TabBar[]> {
  return page.locator('.dock-panel[data-dockid]').evaluateAll((panels) =>
    panels.map((panel) => ({
      panelId: panel.getAttribute('data-dockid') ?? '',
      tabIds: Array.from(
        panel.querySelectorAll('.dock-nav-list .platform-tab-title[data-web-view-id]'),
      ).map((title) => title.getAttribute('data-web-view-id') ?? ''),
    })),
  );
}

/** The web view ids of one panel's tabs, in DOM order; empty if there is no such panel. */
export async function tabIdsOf(page: Page, panelId: string): Promise<string[]> {
  return (await readBars(page)).find((bar) => bar.panelId === panelId)?.tabIds ?? [];
}

/** CSS selector for the dock panel with rc-dock id `panelId`, for use inside `page.evaluate`. */
export function panelSelector(panelId: string): string {
  return `.dock-panel[data-dockid="${panelId}"]`;
}

/** The dock panel with rc-dock id `panelId`. */
export function panelLocator(page: Page, panelId: string): Locator {
  return page.locator(panelSelector(panelId));
}

/**
 * Waits until the window's first layout load has finished and its tab titles have been localized:
 * the dock is marked loaded (see {@link waitForDockLayoutLoaded}), and some tab shows a title with
 * no `%key%` left in it — or the load left the dock with no tab at all.
 *
 * The first half is what `waitForAppReady` already waits for: that load replaces the whole dock
 * when it lands, closing what the test opened in the meantime (a floating panel, a drag in
 * progress). The product side of this is PT-4755 (tabs opened while a window starts up can be
 * silently lost). The second half matters to a test that reads tab geometry: a `%key%` placeholder
 * is wider than the title that replaces it, so a tab bar measured before then shifts under the
 * pointer. A toolbar popover needs more than this: later re-renders can still close it, so reopen
 * it until it reads right, as `openInternetSettings` in `tests/isolated/internet-settings.page.ts`
 * does.
 *
 * A floating panel's tabs count too, so call it before the test opens one.
 *
 * An empty dock returns with no tab present, so a caller that needs a tab must wait for that tab
 * itself.
 */
export async function waitForFirstLayoutLoad(page: Page, timeout = 60_000): Promise<void> {
  const start = Date.now();
  await waitForDockLayoutLoaded(page, timeout);
  await expect
    .poll(
      () =>
        page
          .locator('.dock-tab')
          .evaluateAll(
            (tabs) =>
              tabs.length === 0 ||
              tabs.some((tab) => !!tab.textContent?.trim() && !tab.textContent.includes('%')),
          ),
      {
        message: 'a docked tab with a localized title, or no tab at all',
        timeout: Math.max(1000, timeout - (Date.now() - start)),
      },
    )
    .toBe(true);
}

/** The tab header button of the tab showing `webViewId`. */
export function tabButton(page: Page, webViewId: string): Locator {
  return page.locator('.dock-tab-btn', {
    has: page.locator(`.platform-tab-title[data-web-view-id="${webViewId}"]`),
  });
}

/**
 * Every element drawn to offer a drop over a tab group's content: rc-dock's drop squares (the float
 * square among them), Power mode's edge layer, and the app's center join target
 * (`tab-group-join-drop-zone.component.tsx`), which Power mode mounts in every tab group for the
 * length of a drag.
 */
export const DROP_OFFERS = '.dock-drop-square, .dock-drop-edge, .platform-tab-group-join-drop-zone';

/**
 * Press at `point` and move just far enough for rc-dock to start a drag, then wait until it has:
 * rc-dock marks `<body>` with `dock-dragging` for every drag it runs. Waiting on that keeps a later
 * "nothing was offered" check from passing just because no drag began.
 */
export async function startDragAt(page: Page, point: Point): Promise<void> {
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.move(point.x + 6, point.y, { steps: 3 });
  await expect(page.locator('body')).toContainClass('dock-dragging', { timeout: 5_000 });
}

/**
 * Press on a tab and move just far enough for rc-dock to start a drag. rc-dock listens to pointer
 * events and starts a drag only after a few pixels of movement. Target geometry must be read only
 * after this: the "+" button moves once a drag starts.
 */
export async function startDrag(page: Page, webViewId: string): Promise<void> {
  const box = await tabButton(page, webViewId).boundingBox();
  if (!box) throw new Error(`tab ${webViewId} has no box`);
  await startDragAt(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
  await expect(page.locator(DRAGGING_LAYER)).toBeAttached({ timeout: 5_000 });
}

/**
 * A point in `panelId`'s tab bar past its last tab, where a press drags the whole tab group. Skips
 * buttons such as Power mode's "+". Throws if the tabs fill the bar.
 */
export async function emptyBarPoint(page: Page, panelId: string): Promise<Point> {
  const point = await page.evaluate((selector) => {
    const bar = document.querySelector(`${selector} .dock-bar`);
    if (!bar) return undefined;
    const barRect = bar.getBoundingClientRect();
    const tabsRight = Math.max(
      barRect.left,
      ...Array.from(bar.querySelectorAll('.dock-tab')).map(
        (tab) => tab.getBoundingClientRect().right,
      ),
    );
    const y = (barRect.top + barRect.bottom) / 2;
    for (let x = Math.ceil(tabsRight) + 4; x < barRect.right - 2; x += 4) {
      const hit = document.elementFromPoint(x, y);
      if (hit && bar.contains(hit) && !hit.closest('.dock-tab, button')) return { x, y };
    }
    return undefined;
  }, panelSelector(panelId));
  if (!point) throw new Error(`panel ${panelId} has no empty space in its tab bar`);
  return point;
}

/**
 * A point on the padding of one of `panelId`'s tabs, where a press starts a drag of that tab.
 * Simple mode marks the tab's title `drag-ignore`, and rc-dock checks only the exact element
 * pressed, so the padding is the one place a Simple-mode tab drag can still start.
 */
export async function tabPaddingPoint(page: Page, panelId: string, tabIndex = 0): Promise<Point> {
  const point = await page.evaluate(
    ([selector, index]) => {
      const tab = document.querySelectorAll(`${selector} .dock-bar .dock-tab`)[index];
      if (!tab) return undefined;
      const rect = tab.getBoundingClientRect();
      const y = (rect.top + rect.bottom) / 2;
      for (let x = Math.ceil(rect.left) + 1; x < rect.right - 1; x += 1) {
        const hit = document.elementFromPoint(x, y);
        // The tab's own drag element, not the tab bar around it, which is a drag element too
        const dragElement = hit?.closest('.drag-initiator');
        if (
          hit &&
          dragElement &&
          tab.contains(dragElement) &&
          !hit.classList.contains('drag-ignore') &&
          !hit.closest('.dock-tab-close-btn')
        )
          return { x, y };
      }
      return undefined;
    },
    [panelSelector(panelId), tabIndex] as const,
  );
  if (!point) throw new Error(`tab ${tabIndex} of panel ${panelId} has no padding to press on`);
  return point;
}

/**
 * The center of the visible part of the panel `panelId`. A panel can extend past the window edge:
 * when the window is narrower than the dock's minimum width, the dock overflows.
 */
export async function visibleCenterOf(page: Page, panelId: string): Promise<Point> {
  const point = await page.evaluate((selector) => {
    const panel = document.querySelector(selector);
    if (!panel) return undefined;
    const rect = panel.getBoundingClientRect();
    const left = Math.max(rect.left, 0);
    const right = Math.min(rect.right, window.innerWidth);
    const top = Math.max(rect.top, 0);
    const bottom = Math.min(rect.bottom, window.innerHeight);
    if (right <= left || bottom <= top) return undefined;
    return { x: (left + right) / 2, y: (top + bottom) / 2 };
  }, panelSelector(panelId));
  if (!point) throw new Error(`panel ${panelId} is not on screen`);
  return point;
}

/** How many tabs the panel `panelId` holds. */
export async function tabCountOf(page: Page, panelId: string): Promise<number> {
  return panelLocator(page, panelId).locator('.dock-bar .dock-tab').count();
}

/** The rc-dock ids of the floating panels, in DOM order. */
export async function floatPanelIds(page: Page): Promise<string[]> {
  return page
    .locator('.dock-fbox .dock-panel[data-dockid]')
    .evaluateAll((panels) => panels.map((panel) => panel.getAttribute('data-dockid') ?? ''));
}

/**
 * Run `action`, which opens a floating panel, and answer that panel's id. Throws `failureMessage`
 * if no new floating panel appears.
 */
async function newFloatPanelIdAfter(
  page: Page,
  action: () => Promise<void>,
  failureMessage: string,
): Promise<string> {
  const before = await floatPanelIds(page);
  await action();
  let added: string | undefined;
  await expect(async () => {
    added = (await floatPanelIds(page)).find((id) => !before.includes(id));
    expect(added).toBeDefined();
  }).toPass({ timeout: 30_000 });
  if (!added) throw new Error(failureMessage);
  return added;
}

/**
 * Run the renderer command `command`, which opens a floating panel, and answer that panel's id. The
 * command is not awaited, because a dialog's command answers only once the dialog closes; a
 * rejection is logged so a failure doesn't surface only as the wait for the panel timing out.
 */
export async function openFloat(page: Page, command: string): Promise<string> {
  return newFloatPanelIdAfter(
    page,
    () => sendCommandFromPageWithoutWaiting(page, command),
    `${command} opened no floating panel`,
  );
}

/**
 * Float the tab showing `webViewId` with "Float tab" from its tab menu, and answer the id of the
 * floating panel that holds it.
 */
export async function floatTabFromMenu(page: Page, webViewId: string): Promise<string> {
  return newFloatPanelIdAfter(
    page,
    async () => {
      await tabButton(page, webViewId).click({ button: 'right' });
      await page.getByRole('menuitem', { name: 'Float tab' }).click();
    },
    `"Float tab" floated no panel for ${webViewId}`,
  );
}

/** Click a panel's "+" and return the id of the tab it added. */
export async function addNewTab(page: Page, panelId: string): Promise<string> {
  const before = await tabIdsOf(page, panelId);
  await panelLocator(page, panelId).locator('.new-tab-button').click();
  let added: string | undefined;
  await expect(async () => {
    added = (await tabIdsOf(page, panelId)).find((id) => !before.includes(id));
    expect(added).toBeDefined();
  }).toPass({ timeout: 30_000 });
  if (!added) throw new Error(`no tab was added to panel ${panelId}`);
  return added;
}
