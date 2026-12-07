/**
 * A crowded Power-mode tab bar, end to end in a real Electron window: headers shrinking before tabs
 * overflow, the overflow list, and the close button.
 *
 * Power-mode tab headers shrink to equal widths and shorten their titles with an ellipsis, down to
 * a floor of the icon and about eight characters (`dock-layout-wrapper.component.scss`, TAB HEADER
 * region); a header whose whole title fits in its share keeps its own width; rc-tabs moves a tab
 * into the overflow list only once the headers cannot shrink further. The overflow list shows every
 * row's close button all the time, at the row's far end. rc-dock's patch keeps a press on a close
 * button from starting a drag or moving focus. All of this depends on real layout and real pointer
 * input, which jsdom has neither of.
 *
 * Each test opens a floating tab group, gives its tabs long titles and resizes it by dragging its
 * right edge, so the group's width is under the test's control.
 *
 * Two tests, each launching its own Electron instance:
 *
 * 1. Headers shrink to equal widths before any tab overflows; a short title keeps its own width while
 *    a long one shrinks; a shortened header's tooltip shows the full title; a hidden tab comes back
 *    when the group is widened.
 * 2. Closing and switching tabs. In the overflow list: every row's close button shows without
 *    hovering, at the row's far end; a click on a row's name switches tabs; a click on a row's "x"
 *    or a middle click on a row closes that row's tab; a press on a row's "x" released elsewhere
 *    changes nothing. In the tab bar: a click on "x" that moves a little still closes the tab, a
 *    press dragged away starts no drag and closes nothing, and the "x" of a header cut off at the
 *    bar's edge closes its tab.
 *
 * Everything is asserted on web view ids read from the tab titles, never on tab counts alone.
 *
 * ## How to run
 *
 * `npm run test:e2e:isolated docking`
 */
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../../../fixtures/isolated.fixture';
import { waitForAppReady } from '../../../fixtures/helpers';
import {
  DRAGGING_LAYER,
  NEW_TAB_WEB_VIEW_TYPE,
  type Point,
  panelLocator,
  panelSelector,
  readBars,
  tabButton,
  tabIdsOf,
  waitForFirstLayoutLoad,
} from '../../../fixtures/dock-tab-helpers';

/**
 * The overflow list that is open. rc-tabs keeps each group's list in the DOM once it has opened,
 * marking a closed one `dock-dropdown-hidden`, so a window with two crowded groups holds two.
 */
const OPEN_OVERFLOW_LIST = '.dock-dropdown:not(.dock-dropdown-hidden) .dock-dropdown-menu';

/** Titles long enough that a header has to shorten them well before the floor */
const LONG_TITLES = [
  'Translator notes for the Gospel of Mark',
  'Back translation of the Book of Ruth',
  'Consultant checking for First Samuel',
  'Interlinear glosses for the Letter to Philemon',
  'Spelling decisions for the whole New Testament',
];

/** A title shorter than the floor, which its header shows whole */
const SHORT_TITLE = 'Find';

/** The renderer globals these specs call; untyped in the Playwright context */
type PapiWindow = {
  papi: {
    webViews: {
      openWebView: (type: string, layout?: unknown) => Promise<string | undefined>;
    };
  };
  updateWebViewDefinitionById: (id: string, update: { title?: string }) => boolean;
};

/** How far each resize step of the narrowing sweep moves the group's right edge, in px */
const RESIZE_STEP_PX = 20;

/** `.dock-nav-wrap`'s inline padding (`vars.$space--sm`), in px */
const NAV_WRAP_PADDING_PX = 8;

/** Slack for sub-pixel layout rounding when comparing widths, in px */
const ROUNDING_SLACK_PX = 2;

/** How close to its row's right edge a row's close button must sit: the row's own padding, in px */
const ROW_END_PADDING_PX = 16;

/** The least clear space between a row's title and its close button, in px */
const MIN_TITLE_TO_CLOSE_GAP_PX = 12;

/** What one header shows: its web view id, width, and whether its title is cut short */
type HeaderState = {
  id: string;
  width: number;
  isShortened: boolean;
  isInBar: boolean;
  /** How far the header reaches past either edge of the bar, in px (0 when wholly inside) */
  overhang: number;
  isActive: boolean;
  /** Whether the header's close button lies wholly inside the header's own box */
  isCloseInside: boolean;
};

/** What one tab bar shows; `overflowButtonWidth` includes the space before the button */
type BarState = { headers: HeaderState[]; hasOverflowButton: boolean; overflowButtonWidth: number };

// #region probes

/** Each header of the panel's bar, and whether rc-tabs shows its overflow button. */
async function readBar(page: Page, panelId: string): Promise<BarState> {
  return page.evaluate((selector) => {
    const panel = document.querySelector(selector);
    if (!panel) throw new Error(`no panel ${selector}`);
    const wrap = panel.querySelector('.dock-nav-wrap')?.getBoundingClientRect();
    if (!wrap) throw new Error(`no .dock-nav-wrap in ${selector}`);
    const headers = Array.from(panel.querySelectorAll<HTMLElement>('.dock-nav-list .dock-tab')).map(
      (tab) => {
        const rect = tab.getBoundingClientRect();
        const text = tab.querySelector<HTMLElement>('.platform-tab-title-text');
        return {
          id: tab.querySelector('[data-web-view-id]')?.getAttribute('data-web-view-id') ?? '',
          width: rect.width,
          isShortened: !!text && text.scrollWidth > text.clientWidth,
          isInBar: rect.left >= wrap.left - 1 && rect.right <= wrap.right + 1,
          overhang: Math.max(0, wrap.left - rect.left, rect.right - wrap.right),
          isActive: tab.classList.contains('dock-tab-active'),
          isCloseInside: (() => {
            const close = tab.querySelector('.dock-tab-close-btn')?.getBoundingClientRect();
            return !!close && close.left >= rect.left - 1 && close.right <= rect.right + 1;
          })(),
        };
      },
    );
    const overflowButton = panel.querySelector(
      '.dock-nav-operations:not(.dock-nav-operations-hidden)',
    );
    const overflowButtonRect = overflowButton?.getBoundingClientRect();
    const extraContentRect = panel.querySelector('.dock-extra-content')?.getBoundingClientRect();
    return {
      headers,
      hasOverflowButton: !!overflowButton,
      // The room the button takes from the bar: from the end of the content before it (the "+"
      // button's box) to its own end, so any space between the two counts too. This relies on
      // `.dock-nav-operations` following `.dock-extra-content` (their `order` rules in
      // dock-layout-wrapper.component.scss); a negative distance falls back to the button's width.
      overflowButtonWidth:
        overflowButtonRect && extraContentRect && overflowButtonRect.right > extraContentRect.right
          ? overflowButtonRect.right - extraContentRect.right
          : (overflowButtonRect?.width ?? 0),
    };
  }, panelSelector(panelId));
}

/** The panel's width in CSS px. */
async function panelWidth(page: Page, panelId: string): Promise<number> {
  const box = await panelLocator(page, panelId).boundingBox();
  if (!box) throw new Error(`panel ${panelId} has no box`);
  return box.width;
}

/** The overflow list's rows: each row's tab id and the rects of its row, title and close button. */
async function readOverflowRows(page: Page) {
  return page.locator(`${OPEN_OVERFLOW_LIST} .dock-dropdown-menu-item`).evaluateAll((rows) =>
    rows.map((row) => {
      const rect = (element: Element | null) => {
        const box = element?.getBoundingClientRect();
        return box ? { left: box.left, right: box.right } : undefined;
      };
      const close = row.querySelector('.dock-tab-close-btn');
      return {
        id: row.querySelector('[data-web-view-id]')?.getAttribute('data-web-view-id') ?? '',
        row: rect(row),
        title: rect(row.querySelector('.platform-tab-title-text')),
        close: rect(close),
        isCloseVisible: !!close && getComputedStyle(close).visibility === 'visible',
      };
    }),
  );
}

// #endregion

// #region actions

/**
 * Open a floating tab group of `count` New Tabs with long titles, `width` px wide, and answer its
 * panel id and its tabs' ids in order.
 */
async function openLongTitledFloat(
  page: Page,
  count: number,
  width: number,
): Promise<{ panelId: string; tabIds: string[] }> {
  const firstId = await page.evaluate(
    async ({ type, floatWidth }) => {
      // The renderer sets `globalThis.papi`; it is untyped in the Playwright context.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const { papi } = window as unknown as PapiWindow;
      return papi.webViews.openWebView(type, {
        type: 'float',
        floatSize: { width: floatWidth, height: 360 },
        position: 'center',
      });
    },
    { type: NEW_TAB_WEB_VIEW_TYPE, floatWidth: width },
  );
  if (!firstId) throw new Error('openWebView returned no id for the floating tab');

  let panelId = '';
  await expect(async () => {
    panelId = (await readBars(page)).find((bar) => bar.tabIds.includes(firstId))?.panelId ?? '';
    expect(panelId).not.toBe('');
  }).toPass({ timeout: 30_000 });

  const tabIds = [firstId];
  for (let i = 1; i < count; i++) {
    // Sequential on purpose: each tab must land in the group before the next one is opened
    // eslint-disable-next-line no-await-in-loop
    const id = await page.evaluate(
      async ({ type, parent }) => {
        // The renderer sets these globals; they are untyped in the Playwright context
        // eslint-disable-next-line no-type-assertion/no-type-assertion
        const { papi } = window as unknown as PapiWindow;
        return papi.webViews.openWebView(type, { type: 'tab', parentTabGroupId: parent });
      },
      { type: NEW_TAB_WEB_VIEW_TYPE, parent: panelId },
    );
    if (!id) throw new Error(`openWebView returned no id for tab ${i}`);
    tabIds.push(id);
  }

  await page.evaluate(
    ({ ids, titles }) => {
      // The renderer sets these globals; they are untyped in the Playwright context
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const { updateWebViewDefinitionById } = window as unknown as PapiWindow;
      ids.forEach((id, index) => updateWebViewDefinitionById(id, { title: titles[index] }));
    },
    { ids: tabIds, titles: LONG_TITLES },
  );
  await expect(async () => {
    expect(await tabIdsOf(page, panelId)).toEqual(tabIds);
    const titles = await panelLocator(page, panelId)
      .locator('.dock-nav-list .platform-tab-title-text')
      .allTextContents();
    expect(titles).toEqual(LONG_TITLES.slice(0, count));
  }).toPass({ timeout: 30_000 });
  return { panelId, tabIds };
}

/**
 * Resize the floating panel to `width` by dragging its right edge, and wait until its bar has
 * settled. Answers the width it settled at.
 */
async function resizeFloat(page: Page, panelId: string, width: number): Promise<number> {
  const handle = panelLocator(page, panelId).locator('.dock-panel-drag-size-r');
  const handleBox = await handle.boundingBox();
  const panelBox = await panelLocator(page, panelId).boundingBox();
  if (!handleBox || !panelBox) throw new Error(`panel ${panelId} has no right edge to drag`);
  const start = { x: handleBox.x + handleBox.width / 2, y: handleBox.y + handleBox.height / 2 };
  const dx = panelBox.x + width - (panelBox.x + panelBox.width);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + dx, start.y, { steps: 6 });
  await page.mouse.up();
  await waitForBarToSettle(page, panelId);
  return panelWidth(page, panelId);
}

/**
 * Resize the floating panel to `width` coming from wider, as a narrowing sweep does: coming back
 * from an overflow, a hidden tab returns only once the bar is also wider by the overflow button's
 * width (see the widening step), so the same width can show a different bar from either side.
 */
async function resizeFloatFromWider(page: Page, panelId: string, width: number): Promise<number> {
  await resizeFloat(page, panelId, 600);
  return resizeFloat(page, panelId, width);
}

/** Poll the bar until two readings 300ms apart agree. */
async function waitForBarToSettle(page: Page, panelId: string): Promise<void> {
  await expect(async () => {
    const first = await readBar(page, panelId);
    await page.waitForTimeout(300);
    expect(await readBar(page, panelId)).toEqual(first);
  }).toPass({ timeout: 10_000 });
}

/** Open the panel's overflow list and wait for its rows. */
async function openOverflowList(page: Page, panelId: string): Promise<Locator> {
  await expect
    .poll(async () => (await readBar(page, panelId)).hasOverflowButton, {
      message: `group ${panelId} no longer overflows, so it has no overflow list to open`,
    })
    .toBe(true);
  const list = page.locator(OPEN_OVERFLOW_LIST);
  await expect(async () => {
    await panelLocator(page, panelId).locator('.dock-nav-more').hover();
    await expect(list).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 15_000 });
  return list;
}

/** The overflow list's row for the tab showing `webViewId`. */
function overflowRow(page: Page, webViewId: string): Locator {
  return page.locator(`${OPEN_OVERFLOW_LIST} .dock-dropdown-menu-item`, {
    has: page.locator(`[data-web-view-id="${webViewId}"]`),
  });
}

async function centerOfLocator(locator: Locator): Promise<Point> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('element has no box');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** The ids of the tabs the open overflow list shows, other than the panel's active tab. */
async function listedInactiveTabs(page: Page, panelId: string): Promise<string[]> {
  const active = await activeTabId(page, panelId);
  const listed = (await readOverflowRows(page)).map((row) => row.id).filter((id) => id !== active);
  if (listed.length === 0) throw new Error('the overflow list shows no inactive tab');
  return listed;
}

/** Retitle the tab showing `webViewId` and wait until its header shows the new title. */
async function setTabTitle(page: Page, webViewId: string, title: string): Promise<void> {
  await page.evaluate(
    ({ id, newTitle }) => {
      // The renderer sets this global; it is untyped in the Playwright context
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const { updateWebViewDefinitionById } = window as unknown as PapiWindow;
      updateWebViewDefinitionById(id, { title: newTitle });
    },
    { id: webViewId, newTitle: title },
  );
  await expect(tabButton(page, webViewId).locator('.platform-tab-title-text')).toHaveText(title);
}

/** The id of the panel's active tab. */
async function activeTabId(page: Page, panelId: string): Promise<string | undefined> {
  return (
    (await panelLocator(page, panelId)
      .locator('.dock-nav-list .dock-tab-active [data-web-view-id]')
      .first()
      .getAttribute('data-web-view-id')) ?? undefined
  );
}

// #endregion

test.use({
  // Headers shrink, and the overflow list keeps its close buttons, only in Power mode.
  // firstRunComplete because the wizard is a modal that aria-hides the app. DEV_NOISY=false gives
  // the window the single-Home-tab layout.
  interfaceMode: 'power',
  seedSettings: { 'platform.firstRunComplete': true },
  electronLaunchOptions: { isolatedProjectRoot: true },
});

test.describe('crowded Power-mode tab bar', () => {
  test.setTimeout(300_000);

  async function setUp(page: Page): Promise<void> {
    await waitForAppReady(page, { timeout: 180_000 });
    await waitForFirstLayoutLoad(page);
  }

  test('headers shrink before any tab overflows, and a hidden tab returns when widened', async ({
    mainPage: page,
  }) => {
    await setUp(page);
    const { panelId, tabIds } = await openLongTitledFloat(page, 2, 900);

    await test.step('a wide group shows both full titles', async () => {
      await resizeFloat(page, panelId, 900);
      const bar = await readBar(page, panelId);
      expect(bar.hasOverflowButton, 'overflow button at 900px').toBe(false);
      expect(bar.headers.map((header) => header.isShortened)).toEqual([false, false]);
    });

    await test.step('activating a tab with room for every title shifts no header', async () => {
      const before = (await readBar(page, panelId)).headers.map((header) => header.width);
      const inactive = tabIds.find((id) => id !== tabIds[tabIds.length - 1]) ?? tabIds[0];
      await tabButton(page, inactive).locator('.platform-tab-title-text').click();
      await expect.poll(() => activeTabId(page, panelId)).toBe(inactive);
      await waitForBarToSettle(page, panelId);
      const after = (await readBar(page, panelId)).headers.map((header) => header.width);
      after.forEach((width, index) =>
        expect(
          Math.abs(width - before[index]),
          `header ${index} changed width when another tab became active`,
        ).toBeLessThan(ROUNDING_SLACK_PX),
      );
      // Back to the last tab active, as the sweep below expects
      await tabButton(page, tabIds[tabIds.length - 1])
        .locator('.platform-tab-title-text')
        .click();
      await expect.poll(() => activeTabId(page, panelId)).toBe(tabIds[tabIds.length - 1]);
    });

    // Narrow in steps until a tab overflows, recording what the bar shows at each width
    const steps: { width: number; bar: BarState }[] = [];
    await test.step('narrow the group step by step until a tab moves into the overflow list', async () => {
      for (let width = 600; width >= 180; width -= RESIZE_STEP_PX) {
        // Sequential on purpose: each width is read before the next resize
        // eslint-disable-next-line no-await-in-loop
        const settled = await resizeFloat(page, panelId, width);
        // Sequential on purpose: each resize must settle before the next one is read
        // eslint-disable-next-line no-await-in-loop
        const bar = await readBar(page, panelId);
        steps.push({ width: settled, bar });
        if (bar.hasOverflowButton) break;
      }
    });

    expect(
      steps[0].bar.hasOverflowButton,
      `the overflow list already shows at ${steps[0].width}px; the sweep must start wider`,
    ).toBe(false);
    const overflowIndex = steps.findIndex((step) => step.bar.hasOverflowButton);
    expect(
      overflowIndex,
      `no tab moved into the overflow list down to ${steps[steps.length - 1].width}px ` +
        `(or the floating group stopped shrinking above that)`,
    ).toBeGreaterThan(0);

    await test.step('both headers stay in the bar, shortened, before the list appears', async () => {
      const beforeOverflow = steps.slice(0, overflowIndex);
      // Known, unchanged here: rc-tabs counts `.dock-nav-wrap`'s inline padding as room for tabs, so
      // a header can reach up to that padding past the bar's edge before the list appears
      beforeOverflow.forEach(({ width, bar }) => {
        bar.headers.forEach((header) =>
          expect(
            header.overhang,
            `header ${header.id} reaches past the bar's edge by more than its padding at ${width}px`,
          ).toBeLessThanOrEqual(NAV_WRAP_PADDING_PX + ROUNDING_SLACK_PX),
        );
      });
      const shortenedAndAllShown = beforeOverflow.some(({ bar }) =>
        bar.headers.every((header) => header.isShortened),
      );
      expect(shortenedAndAllShown, 'no width showed both headers shortened without a list').toBe(
        true,
      );
      // Equal shares hold while neither header is at its narrowest, the widths both had once the
      // list appeared (an inactive header's narrowest is less, by the close button's room)
      const narrowest = steps[overflowIndex].bar.headers.map((header) => header.width);
      beforeOverflow
        .filter(({ bar }) =>
          bar.headers.every(
            (header, index) =>
              header.isShortened && header.width > narrowest[index] + RESIZE_STEP_PX,
          ),
        )
        .forEach(({ width, bar }) => {
          const [first, second] = bar.headers;
          expect(
            Math.abs(first.width - second.width),
            `two shortened headers of unequal width at ${width}px`,
          ).toBeLessThan(ROUNDING_SLACK_PX + 1);
        });
    });

    await test.step('the list appears only once the headers are at their floor', async () => {
      const { bar } = steps[overflowIndex];
      expect(
        bar.headers.every((header) => header.isShortened),
        'a header still shows its whole title when the list appears',
      ).toBe(true);
      // The active header keeps its close button, inside its own box, at the floor
      const active = bar.headers.find((header) => header.isActive);
      expect(active?.isCloseInside, "the active header's close button spills out of it").toBe(true);
      // The active header keeps its close button's room; an inactive one gives it to the title
      const [inactiveAtFloor, activeAtFloor] = bar.headers;
      expect(
        inactiveAtFloor.width,
        'the inactive header is not narrower than the active one at the floor',
      ).toBeLessThan(activeAtFloor.width);
      // Just before the list appeared, the headers were already near their floors: within the room
      // the last resize step took away, with slack for the strip scrolling once the list appears
      const lastWithoutList = steps[overflowIndex - 1];
      const total = (headers: HeaderState[]) =>
        headers.reduce((sum, header) => sum + header.width, 0);
      const stepTaken = lastWithoutList.width - steps[overflowIndex].width;
      expect(
        total(lastWithoutList.bar.headers) - total(bar.headers),
        `the headers were not near their floors just before the list appeared (step ${stepTaken}px)`,
      ).toBeLessThan(2 * stepTaken);
    });

    await test.step('hovering an inactive header changes no header width', async () => {
      await resizeFloatFromWider(page, panelId, steps[overflowIndex - 1].width);
      await page.mouse.move(5, 5);
      await waitForBarToSettle(page, panelId);
      const before = (await readBar(page, panelId)).headers.map((header) => header.width);
      await tabButton(page, tabIds[0]).hover();
      await expect(tabButton(page, tabIds[0]).locator('.dock-tab-close-btn')).toBeVisible();
      const after = (await readBar(page, panelId)).headers.map((header) => header.width);
      after.forEach((width, index) =>
        expect(
          Math.abs(width - before[index]),
          `header ${index} changed width while an inactive header is hovered`,
        ).toBeLessThan(ROUNDING_SLACK_PX),
      );
    });

    await test.step('a shortened header shows its full title in a tooltip', async () => {
      await resizeFloatFromWider(page, panelId, steps[overflowIndex - 1].width);
      await tabButton(page, tabIds[0]).locator('.platform-tab-title-text').hover();
      await expect(page.locator('.platform-tab-tooltip').first()).toContainText(LONG_TITLES[0], {
        timeout: 5_000,
      });
    });

    await test.step('a short title keeps its own width while a long one shrinks', async () => {
      await resizeFloatFromWider(page, panelId, steps[overflowIndex - 1].width);
      await setTabTitle(page, tabIds[0], SHORT_TITLE);
      await waitForBarToSettle(page, panelId);
      const [short, long] = (await readBar(page, panelId)).headers;
      expect(short.isShortened, 'the short title is cut short').toBe(false);
      expect(long.isShortened, 'the long title is not cut short').toBe(true);
      expect(short.width, 'the short header is not narrower than the long one').toBeLessThan(
        long.width,
      );
      await setTabTitle(page, tabIds[0], LONG_TITLES[0]);
    });

    await test.step('widening brings the hidden tab back into the bar', async () => {
      // Narrow from wider, 10px at a time, until a tab moves into the list again
      await resizeFloat(page, panelId, 600);
      let hiddenAt: number | undefined;
      for (let width = steps[overflowIndex].width + 40; width >= 180; width -= 10) {
        // Sequential on purpose: each resize must settle before the next one is read
        // eslint-disable-next-line no-await-in-loop
        const settled = await resizeFloat(page, panelId, width);
        // Sequential on purpose: each resize must settle before the next one is read
        // eslint-disable-next-line no-await-in-loop
        if ((await readBar(page, panelId)).hasOverflowButton) {
          hiddenAt = settled;
          break;
        }
      }
      if (hiddenAt === undefined) throw new Error('no width moved a tab into the list again');
      const hiddenBar = await readBar(page, panelId);
      // Accepted behavior: the overflow button takes its own width out of the bar while it shows,
      // so a hidden tab returns only once the group is wider, by about that width, than where it
      // was hidden. This step pins that it does return within that width.
      const latestReturnAt =
        hiddenAt + hiddenBar.overflowButtonWidth + RESIZE_STEP_PX + ROUNDING_SLACK_PX;
      // Every 10px, and the bound itself last, so the message's bound is the width last tried
      const widths: number[] = [];
      for (let width = hiddenAt + 10; width < latestReturnAt; width += 10) widths.push(width);
      widths.push(latestReturnAt);
      let returnedAt: number | undefined;
      for (let index = 0; index < widths.length; index++) {
        const width = widths[index];
        // Sequential on purpose: each resize must settle before the next one is read
        // eslint-disable-next-line no-await-in-loop
        const settled = await resizeFloat(page, panelId, width);
        // Sequential on purpose: each resize must settle before the next one is read
        // eslint-disable-next-line no-await-in-loop
        const bar = await readBar(page, panelId);
        if (
          !bar.hasOverflowButton &&
          bar.headers.every((header) => header.overhang <= NAV_WRAP_PADDING_PX + ROUNDING_SLACK_PX)
        ) {
          returnedAt = settled;
          break;
        }
      }
      expect(
        returnedAt,
        `the hidden tab did not come back by ${latestReturnAt}px: where it was hidden ` +
          `(${hiddenAt}px) plus the overflow button (${hiddenBar.overflowButtonWidth}px) and a step`,
      ).toBeDefined();
    });
  });

  test('the overflow list and the tab bar’s close button switch and close tabs as expected', async ({
    mainPage: page,
  }) => {
    await setUp(page);
    const { panelId, tabIds } = await openLongTitledFloat(page, 5, 900);
    await resizeFloat(page, panelId, 300);
    await expect.poll(async () => (await readBar(page, panelId)).hasOverflowButton).toBe(true);

    await test.step('every row shows its close button without hovering, at the row end', async () => {
      await openOverflowList(page, panelId);
      const rows = await readOverflowRows(page);
      // The list holds the tabs rc-tabs does not count as visible in the bar
      expect(rows.length, 'rows in the overflow list').toBeGreaterThan(1);
      rows.forEach((row) =>
        expect(tabIds, `row ${row.id} is one of the group's tabs`).toContain(row.id),
      );
      const closeRights = rows.map((row) => row.close?.right ?? Number.NaN);
      rows.forEach((row) => {
        if (!row.row || !row.title || !row.close) throw new Error(`row ${row.id} is incomplete`);
        expect(row.isCloseVisible, `close button of ${row.id} visible`).toBe(true);
        expect(
          row.row.right - row.close.right,
          `close button of ${row.id} at row end`,
        ).toBeLessThan(ROW_END_PADDING_PX);
        expect(row.close.left - row.title.right, `space after title of ${row.id}`).toBeGreaterThan(
          MIN_TITLE_TO_CLOSE_GAP_PX,
        );
      });
      expect(
        Math.max(...closeRights) - Math.min(...closeRights),
        'close buttons line up',
      ).toBeLessThan(1);
    });

    await test.step('a click on a row’s name switches to that tab and closes nothing', async () => {
      const list = await openOverflowList(page, panelId);
      const target = (await listedInactiveTabs(page, panelId))[0];
      await overflowRow(page, target).locator('.platform-tab-title-text').click();
      await expect(list).toBeHidden();
      await expect.poll(() => activeTabId(page, panelId)).toBe(target);
      expect(await tabIdsOf(page, panelId)).toEqual(tabIds);
    });

    await test.step('a press on a row’s close button released elsewhere changes nothing', async () => {
      await openOverflowList(page, panelId);
      const [target] = await listedInactiveTabs(page, panelId);
      const start = await centerOfLocator(overflowRow(page, target).locator('.dock-tab-close-btn'));
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(start.x + 40, start.y + 200, { steps: 8 });
      await expect(page.locator(DRAGGING_LAYER)).toHaveCount(0);
      await page.mouse.up();
      await page.waitForTimeout(500);
      expect(await tabIdsOf(page, panelId)).toEqual(tabIds);
    });

    await test.step('a click on a row’s close button closes that row’s tab', async () => {
      const before = await tabIdsOf(page, panelId);
      await openOverflowList(page, panelId);
      const [target] = await listedInactiveTabs(page, panelId);
      await overflowRow(page, target).locator('.dock-tab-close-btn').click();
      await expect
        .poll(() => tabIdsOf(page, panelId))
        .toEqual(before.filter((id) => id !== target));
    });

    await test.step('a middle click on a row closes that row’s tab', async () => {
      const before = await tabIdsOf(page, panelId);
      await openOverflowList(page, panelId);
      const [target] = await listedInactiveTabs(page, panelId);
      await overflowRow(page, target)
        .locator('.platform-tab-title-text')
        .click({ button: 'middle' });
      await expect
        .poll(() => tabIdsOf(page, panelId))
        .toEqual(before.filter((id) => id !== target));
    });

    // A fresh group for the tab bar's close button, so the list's closes above don't shift it
    const { panelId: barPanelId, tabIds: barTabIds } = await openLongTitledFloat(page, 4, 900);

    await test.step('a press on "x" dragged away starts no drag and closes nothing', async () => {
      const close = tabButton(page, barTabIds[0]).locator('.dock-tab-close-btn');
      await tabButton(page, barTabIds[0]).hover();
      const start = await centerOfLocator(close);
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(start.x + 60, start.y + 120, { steps: 8 });
      await page.waitForTimeout(500);
      await expect(page.locator(DRAGGING_LAYER)).toHaveCount(0);
      await page.mouse.up();
      await page.waitForTimeout(500);
      expect(await tabIdsOf(page, barPanelId)).toEqual(barTabIds);
    });

    await test.step('a click on "x" that moves a little still closes the tab', async () => {
      const close = tabButton(page, barTabIds[0]).locator('.dock-tab-close-btn');
      await tabButton(page, barTabIds[0]).hover();
      const start = await centerOfLocator(close);
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(start.x + 3, start.y + 2, { steps: 3 });
      await page.mouse.up();
      await expect.poll(() => tabIdsOf(page, barPanelId)).toEqual(barTabIds.slice(1));
    });

    await test.step('the "x" of a header cut off at the bar’s edge closes its tab', async () => {
      const remaining = barTabIds.slice(1);
      await resizeFloat(page, barPanelId, 320);
      // An active last tab keeps the bar scrolled to its end, so the first visible header is cut off
      // at its start. Activate it by its header when that is in the bar, else from the list.
      const lastTab = remaining[remaining.length - 1];
      if ((await activeTabId(page, barPanelId)) !== lastTab) {
        const lastHeader = (await readBar(page, barPanelId)).headers.find(
          (header) => header.id === lastTab,
        );
        if (lastHeader?.isInBar) {
          await tabButton(page, lastTab).locator('.platform-tab-title-text').click();
        } else {
          await openOverflowList(page, barPanelId);
          await overflowRow(page, lastTab).locator('.platform-tab-title-text').click();
        }
        await expect.poll(() => activeTabId(page, barPanelId)).toBe(lastTab);
      }
      await waitForBarToSettle(page, barPanelId);
      const cutOff = await page.evaluate((selector) => {
        const panel = document.querySelector(selector);
        const wrap = panel?.querySelector('.dock-nav-wrap')?.getBoundingClientRect();
        if (!panel || !wrap) return undefined;
        const tab = Array.from(panel.querySelectorAll('.dock-nav-list .dock-tab')).find(
          (candidate) => {
            const rect = candidate.getBoundingClientRect();
            const close = candidate.querySelector('.dock-tab-close-btn')?.getBoundingClientRect();
            return (
              rect.left < wrap.left - 1 &&
              !!close &&
              close.left > wrap.left &&
              close.right <= wrap.right + 1
            );
          },
        );
        return (
          tab?.querySelector('[data-web-view-id]')?.getAttribute('data-web-view-id') ?? undefined
        );
      }, panelSelector(barPanelId));
      expect(cutOff, 'a header cut off at the bar’s start with its "x" showing').toBeDefined();
      if (!cutOff) return;
      // A press that focuses the tab makes rc-tabs scroll it into view, moving the "x" out from under
      // the pointer before the release. So press and release at the button's on-screen position,
      // holding as a person's click does, long enough for such a scroll to land.
      const header = tabButton(page, cutOff);
      const headerBox = await header.boundingBox();
      if (!headerBox) throw new Error(`tab ${cutOff} has no box`);
      await page.mouse.move(headerBox.x + headerBox.width - 4, headerBox.y + headerBox.height / 2);
      const close = await centerOfLocator(header.locator('.dock-tab-close-btn'));
      await page.mouse.move(close.x, close.y, { steps: 3 });
      await page.mouse.down();
      await page.waitForTimeout(150);
      await page.mouse.up();
      await expect
        .poll(() => tabIdsOf(page, barPanelId))
        .toEqual(remaining.filter((id) => id !== cutOff));
    });
  });
});
