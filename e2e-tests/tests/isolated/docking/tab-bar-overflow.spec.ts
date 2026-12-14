/**
 * A crowded Power-mode tab bar, end to end in a real Electron window: headers shortening their
 * titles before any tab overflows, and a bar that never scrolls, shows only whole tabs, and keeps
 * every other tab in its overflow list.
 *
 * As a Power-mode tab group narrows, its headers first get narrower and shorten their titles with
 * an ellipsis, down to a floor of the icon and about eight characters (the TAB HEADER region of
 * `dock-layout-wrapper.component.scss`); a shortened header shows its full title in its tooltip,
 * and a header whose whole title fits keeps its own width. An inactive header gives up the room
 * kept for its close button first, so its floor is narrower than the active header's. Only once the
 * headers cannot get narrower does a tab move into the overflow list.
 *
 * A Power-mode tab group whose tabs do not all fit its bar shows a contiguous run of whole tabs
 * that always includes the active tab (`power-tab-nav-list.component.tsx`, `tab-run.util.ts`);
 * every other tab is only in the overflow list, which opens from the overflow button. A tab is
 * never in both, and never cut off at the bar's edge, except when even the active tab alone does
 * not fit: it is then shown alone. While tabs are in the list, the shown tabs fill the bar from
 * edge to edge and the bar's end drop zone is not drawn. Activating a listed tab slides the run
 * only as far as needed to include it; room freed by widening the group is used at once, so a tab
 * comes back at the same width at which it went into the list. The mouse wheel scrolls nothing. The
 * list shows every row's close button all the time, at the row's far end. All of this depends on
 * real layout and real pointer input, which jsdom has neither of.
 *
 * Each test opens a floating tab group of New Tabs with long titles and resizes it by dragging its
 * right edge, so the group's width is under the test's control. Every long title is cut short at
 * the same floor, so every tab needs the same room and the number of tabs that fit does not depend
 * on which tab is active.
 *
 * Four tests, each launching its own Electron instance:
 *
 * 1. Narrowing the group step by step and widening it again: at every width the bar shows only whole
 *    tabs, a contiguous run that holds the active tab; the bar and the list together hold every tab
 *    once, in order; while tabs are in the list the shown tabs fill the bar with no gap at either
 *    end and the drop zone is not drawn; each width shows the same tabs coming from either side.
 *    Then, with tabs in the list, the mouse wheel over the bar changes nothing.
 * 2. With eight tabs and room for four: activating a listed tab brings it into the bar, sliding the
 *    run only as far as needed (showing 1–4, activating 6 shows 3–6, activating 4 changes nothing,
 *    activating 1 shows 1–4 again); the overflow button counts the listed tabs, in its accessible
 *    name too, and the list keeps group order with a divider where the bar's tabs sit; the arrow
 *    keys, Home and End walk every tab of the group, listed ones included; widening brings in the
 *    next tab to the right, or to the left when the run already ends at the last tab, at the same
 *    width either way. The bar is one Tab stop (the active tab), and a tab picked from the list by
 *    keyboard takes focus.
 * 3. Closing, switching and moving tabs. In the overflow list: every row's close button shows without
 *    hovering, at the row's far end; the arrow keys move a visible highlight through the rows, and
 *    Left and Right switch no tab and keep focus in the list; closing the list hands focus back to
 *    the overflow button without showing its tooltip, which focusing it again does show; a click on
 *    a row's name switches to that tab and moves nothing; a press on a row's "x" released elsewhere
 *    changes nothing; a click on a row's "x", a press on it that moves a little, or a middle click
 *    on a row closes that row's tab, without starting a drag; a row dragged by its name onto
 *    another group's tab bar moves its tab into that group. In the tab bar: a press on "x" dragged
 *    away starts no drag and closes nothing, and a click on "x" that moves a little still closes
 *    the tab.
 * 4. Headers shorten before tabs overflow, with two tabs: a wide group shows both full titles, and
 *    activating the other tab changes no header's width; narrowing step by step, every header is
 *    shortened while no tab is listed yet; at the last width with nothing listed, each header is
 *    within one step of its floor and the inactive one is narrower than the active one; hovering
 *    the inactive header there changes no width; a shortened header's tooltip shows its full title;
 *    and a short title keeps its own width while the long one beside it stays shortened.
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
  OPEN_OVERFLOW_LIST,
  type PanelTabs,
  type Point,
  activateTab,
  activeTabIdOf,
  closeOverflowList,
  openOverflowList,
  overflowRow,
  panelLocator,
  panelSelector,
  readBars,
  readPanelTabs,
  tabButton,
  waitForFirstLayoutLoad,
} from '../../../fixtures/dock-tab-helpers';
import type { PapiWindow } from '../web-view-lifecycle/web-view-lifecycle.util';

/** Titles long enough that every header cuts them short at the same floor */
const LONG_TITLES = [
  'Translator notes for the Gospel of Mark',
  'Back translation of the Book of Ruth',
  'Consultant checking for First Samuel',
  'Interlinear glosses for the Letter to Philemon',
  'Spelling decisions for the whole New Testament',
  'Biblical terms renderings for the Psalms',
  'Parallel passages between Kings and Chronicles',
  'Study notes on the Revelation to John',
];

/** A title shorter than the floor, which its header shows whole */
const SHORT_TITLE = 'Find';

/** The widest the floating group is made; every test's tabs fit at this width or overflow */
const WIDE_PX = 900;

/** Slack for sub-pixel layout rounding when comparing positions, in px */
const ROUNDING_SLACK_PX = 2;

/** How far each step of the header-shortening sweep moves the group's right edge, in px */
const SHORTENING_STEP_PX = 10;

/** How close to its row's right edge a row's close button must sit: the row's own padding, in px */
const ROW_END_PADDING_PX = 16;

/** The least clear space between a row's title and its close button, in px */
const MIN_TITLE_TO_CLOSE_GAP_PX = 12;

/**
 * The least difference, in one sRGB channel (0–255), between a highlighted row's background and a
 * plain row's for the highlight to count as visible
 */
const MIN_VISIBLE_CHANNEL_DIFFERENCE = 8;

/** One tab header drawn in the bar */
type DrawnTab = { id: string; left: number; right: number; isActive: boolean };

/** One tab header drawn in the bar: its width, the widths it can be drawn at, its title's state */
type HeaderSizes = {
  id: string;
  width: number;
  /** The narrowest the header can be drawn at: its min-content width */
  floor: number;
  /** The width of the header with its whole title: its max-content width */
  natural: number;
  /** Whether the header shows its title cut short */
  isShortened: boolean;
  isActive: boolean;
};

/** What one tab bar draws */
type StripState = {
  tabs: DrawnTab[];
  /** Whether the bar shows an overflow button */
  hasOverflowButton: boolean;
  /** The drop zone's computed `display`, or `absent` if the bar has none */
  dropZoneDisplay: string;
  /** `.dock-nav-wrap`'s content box: the room the tabs are laid out in */
  content: { left: number; right: number };
};

// #region probes

/** The tabs the panel's bar draws, with their geometry, and the bar's overflow button and zone. */
async function readStrip(page: Page, panelId: string): Promise<StripState> {
  return page.evaluate((selector) => {
    const panel = document.querySelector(selector);
    const wrap = panel?.querySelector('.dock-nav-wrap');
    if (!panel || !wrap) throw new Error(`no .dock-nav-wrap in ${selector}`);
    const wrapRect = wrap.getBoundingClientRect();
    const wrapStyle = getComputedStyle(wrap);
    const startInset =
      (parseFloat(wrapStyle.paddingLeft) || 0) + (parseFloat(wrapStyle.borderLeftWidth) || 0);
    const endInset =
      (parseFloat(wrapStyle.paddingRight) || 0) + (parseFloat(wrapStyle.borderRightWidth) || 0);
    const tabs = Array.from(wrap.querySelectorAll('.dock-nav-list > .dock-tab')).map((tab) => {
      const rect = tab.getBoundingClientRect();
      return {
        id: tab.querySelector('[data-web-view-id]')?.getAttribute('data-web-view-id') ?? '',
        left: rect.left,
        right: rect.right,
        isActive: tab.classList.contains('dock-tab-active'),
      };
    });
    const zone = panel.querySelector('.platform-tab-bar-drop-zone');
    return {
      tabs,
      hasOverflowButton: !!panel.querySelector(
        '.dock-nav-operations:not(.dock-nav-operations-hidden) .dock-nav-more',
      ),
      dropZoneDisplay: zone ? getComputedStyle(zone).display : 'absent',
      content: { left: wrapRect.left + startInset, right: wrapRect.right - endInset },
    };
  }, panelSelector(panelId));
}

/**
 * Each header the panel's bar draws, in order: its width, its floor and natural width, and whether
 * its title is cut short. The floor and the natural width are read by laying the header out at
 * `min-content` and `max-content` for a moment, within one synchronous call, so nothing is painted
 * or re-rendered in between; every drawn width is read before any header is laid out that way.
 */
async function readHeaders(page: Page, panelId: string): Promise<HeaderSizes[]> {
  return page.evaluate((selector) => {
    const panel = document.querySelector(selector);
    if (!panel) throw new Error(`no panel ${selector}`);
    const tabs = Array.from(panel.querySelectorAll<HTMLElement>('.dock-nav-list > .dock-tab'));
    const drawn = tabs.map((tab) => {
      const text = tab.querySelector<HTMLElement>('.platform-tab-title-text');
      return {
        id: tab.querySelector('[data-web-view-id]')?.getAttribute('data-web-view-id') ?? '',
        width: tab.getBoundingClientRect().width,
        isShortened: !!text && text.scrollWidth > text.clientWidth,
        isActive: tab.classList.contains('dock-tab-active'),
      };
    });
    const widthAt = (tab: HTMLElement, width: string) => {
      const savedStyle = tab.style.cssText;
      tab.style.flex = 'none';
      tab.style.maxWidth = 'none';
      tab.style.width = width;
      const measured = tab.getBoundingClientRect().width;
      tab.style.cssText = savedStyle;
      return measured;
    };
    return drawn.map((header, index) => ({
      ...header,
      floor: widthAt(tabs[index], 'min-content'),
      natural: widthAt(tabs[index], 'max-content'),
    }));
  }, panelSelector(panelId));
}

/** The panel's width in CSS px. */
async function panelWidth(page: Page, panelId: string): Promise<number> {
  const box = await panelLocator(page, panelId).boundingBox();
  if (!box) throw new Error(`panel ${panelId} has no box`);
  return box.width;
}

/** The open overflow list's rows: each row's tab id and the rects of its row, title and close. */
async function readOverflowRows(page: Page) {
  return page.locator(`${OPEN_OVERFLOW_LIST} li.dock-dropdown-menu-item`).evaluateAll((rows) =>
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

/** The web view id of the element that has keyboard focus, read from its tab header. */
async function focusedTabId(page: Page): Promise<string | undefined> {
  const id = await page.evaluate(
    () =>
      document.activeElement
        ?.closest('[role="tab"]')
        ?.querySelector('[data-web-view-id]')
        ?.getAttribute('data-web-view-id') ?? '',
  );
  return id || undefined;
}

// #endregion

// #region checks

/**
 * Assert that the bar draws only whole tabs, inside its content box. The one exception: an active
 * tab too wide for the bar on its own, shown alone while the others are listed, may be cut off at
 * its end.
 */
function expectWholeTabs(label: string, strip: StripState): boolean {
  const isActiveAloneTooWide =
    strip.hasOverflowButton &&
    strip.tabs.length === 1 &&
    strip.tabs[0].right - strip.tabs[0].left > strip.content.right - strip.content.left;
  strip.tabs.forEach((tab) => {
    expect(tab.left, `${label}: tab ${tab.id} starts inside the bar`).toBeGreaterThanOrEqual(
      strip.content.left - ROUNDING_SLACK_PX,
    );
    if (!isActiveAloneTooWide)
      expect(tab.right, `${label}: tab ${tab.id} ends inside the bar`).toBeLessThanOrEqual(
        strip.content.right + ROUNDING_SLACK_PX,
      );
  });
  return isActiveAloneTooWide;
}

/**
 * Assert the rules of a never-scrolling bar on one reading: the bar's tabs and the list's tabs are
 * the group's tabs, each once, in order, the bar's a contiguous run holding the active tab; the bar
 * draws only whole tabs (one active tab too wide for the bar may be cut off when alone); while tabs
 * are in the list the shown tabs fill the bar from edge to edge and the drop zone is not drawn, and
 * while all fit the drop zone is drawn.
 */
function expectNeverScrollingBar(
  label: string,
  strip: StripState,
  panelTabs: PanelTabs,
  allIds: string[],
): void {
  const { bar, list } = panelTabs;
  expect(
    strip.tabs.map((tab) => tab.id),
    `${label}: the bar's drawn tabs`,
  ).toEqual(bar);
  expect(bar.length, `${label}: tabs in the bar`).toBeGreaterThan(0);
  expect(
    bar.filter((id) => list.includes(id)),
    `${label}: tabs both in the bar and in the list`,
  ).toEqual([]);
  const start = allIds.indexOf(bar[0]);
  expect(start, `${label}: the bar's first tab is one of the group's`).toBeGreaterThanOrEqual(0);
  expect(bar, `${label}: the bar shows a contiguous run of the group's tabs`).toEqual(
    allIds.slice(start, start + bar.length),
  );
  expect(list, `${label}: the list holds every other tab, in order`).toEqual([
    ...allIds.slice(0, start),
    ...allIds.slice(start + bar.length),
  ]);
  expect(
    strip.tabs.filter((tab) => tab.isActive).map((tab) => tab.id),
    `${label}: one active tab, in the bar`,
  ).toHaveLength(1);
  expect(strip.hasOverflowButton, `${label}: overflow button exactly while tabs are listed`).toBe(
    list.length > 0,
  );

  const isActiveAloneTooWide = expectWholeTabs(label, strip);

  if (list.length > 0) {
    expect(
      Math.abs(strip.tabs[0].left - strip.content.left),
      `${label}: gap before the first shown tab`,
    ).toBeLessThanOrEqual(ROUNDING_SLACK_PX);
    if (!isActiveAloneTooWide)
      expect(
        Math.abs(strip.tabs[strip.tabs.length - 1].right - strip.content.right),
        `${label}: gap after the last shown tab`,
      ).toBeLessThanOrEqual(ROUNDING_SLACK_PX);
    expect(strip.dropZoneDisplay, `${label}: the drop zone while tabs are listed`).toBe('none');
  } else {
    expect(strip.dropZoneDisplay, `${label}: the drop zone while all tabs fit`).not.toBe('none');
    expect(strip.dropZoneDisplay, `${label}: the drop zone while all tabs fit`).not.toBe('absent');
  }
}

/** The widths of the headers the bar draws, in order. */
function headerWidths(strip: StripState): number[] {
  return strip.tabs.map((tab) => tab.right - tab.left);
}

/** Assert that the bar draws as many headers as before, each as wide as before. */
function expectSameHeaderWidths(label: string, before: number[], after: number[]): void {
  expect(after.length, `${label}: headers drawn`).toBe(before.length);
  after.forEach((width, index) =>
    expect(
      Math.abs(width - before[index]),
      `${label}: header ${index} was ${before[index]}px wide, is ${width}px`,
    ).toBeLessThanOrEqual(ROUNDING_SLACK_PX),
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
    const { bar, list } = await readPanelTabs(page, panelId);
    expect([...bar, ...list].sort()).toEqual([...tabIds].sort());
    const titles = await panelLocator(page, panelId)
      .locator('.dock-nav-list .platform-tab-title-text')
      .allTextContents();
    expect(titles).toEqual(bar.map((id) => LONG_TITLES[tabIds.indexOf(id)]));
  }).toPass({ timeout: 30_000 });
  return { panelId, tabIds };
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

/** Poll the bar until two readings 300ms apart agree. */
async function waitForBarToSettle(page: Page, panelId: string): Promise<void> {
  await expect(async () => {
    const first = await readStrip(page, panelId);
    await page.waitForTimeout(300);
    expect(await readStrip(page, panelId)).toEqual(first);
  }).toPass({ timeout: 10_000 });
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

async function centerOfLocator(locator: Locator): Promise<Point> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('element has no box');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * How many of the overflow list's close buttons are painted: not `visibility: hidden` and with no
 * ancestor at zero opacity. Playwright's own visibility check ignores opacity.
 */
async function countPaintedListCloseButtons(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      Array.from(document.querySelectorAll('.power-tab-overflow-list .dock-tab-close-btn')).filter(
        (button) => {
          if (getComputedStyle(button).visibility === 'hidden') return false;
          for (let element: Element | null = button; element; element = element.parentElement)
            if (getComputedStyle(element).opacity === '0') return false;
          return true;
        },
      ).length,
  );
}

/** The ids of the tabs the open overflow list shows. */
async function listedTabs(page: Page): Promise<string[]> {
  const listed = (await readOverflowRows(page)).map((row) => row.id);
  if (listed.length === 0) throw new Error('the overflow list shows no tab');
  return listed;
}

/** Narrow the group from {@link WIDE_PX} in `stepPx` steps until its bar shows `count` tabs. */
async function narrowUntilBarShows(
  page: Page,
  panelId: string,
  count: number,
  stepPx: number,
): Promise<number> {
  await resizeFloat(page, panelId, WIDE_PX);
  for (let width = WIDE_PX; width >= 150; width -= stepPx) {
    // Sequential on purpose: each resize must settle before the bar is read
    // eslint-disable-next-line no-await-in-loop
    const settled = await resizeFloat(page, panelId, width);
    // Sequential on purpose: the settled bar is read before the next resize
    // eslint-disable-next-line no-await-in-loop
    const shown = (await readStrip(page, panelId)).tabs.length;
    if (shown === count) return settled;
    if (shown < count)
      throw new Error(`at ${settled}px the bar went from more than ${count} tabs to ${shown}`);
  }
  throw new Error(`the bar never showed ${count} tabs down to 150px`);
}

// #endregion

test.use({
  // The never-scrolling bar is Power mode's. firstRunComplete because the wizard is a modal that
  // aria-hides the app. DEV_NOISY=false gives the window the single-Home-tab layout.
  interfaceMode: 'power',
  seedSettings: { 'platform.firstRunComplete': true },
  electronLaunchOptions: { isolatedProjectRoot: true },
});

test.describe('crowded Power-mode tab bar', () => {
  test.setTimeout(600_000);

  async function setUp(page: Page): Promise<void> {
    await waitForAppReady(page, { timeout: 180_000 });
    await waitForFirstLayoutLoad(page);
  }

  test('the bar shows whole tabs only, and every tab once in the bar or the list, at every width', async ({
    mainPage: page,
  }) => {
    await setUp(page);
    const { panelId, tabIds } = await openLongTitledFloat(page, 6, WIDE_PX);
    await activateTab(page, tabIds[tabIds.length - 1]);

    const widths: number[] = [];
    for (let width = WIDE_PX; width >= 150; width -= 30) widths.push(width);
    type Reading = { settled: number; panelTabs: PanelTabs };
    const narrowing: Reading[] = [];
    const widening: Reading[] = [];

    const sweep = async (direction: string, sweepWidths: number[], readings: Reading[]) => {
      for (let index = 0; index < sweepWidths.length; index++) {
        // Sequential on purpose: each width is read before the next resize
        // eslint-disable-next-line no-await-in-loop
        const settled = await resizeFloat(page, panelId, sweepWidths[index]);
        // Sequential on purpose: the settled bar is read before the next resize
        // eslint-disable-next-line no-await-in-loop
        const strip = await readStrip(page, panelId);
        // Checked before the list is read, from the bar's geometry alone
        expectWholeTabs(`${direction} at ${settled}px`, strip);
        // Sequential on purpose: the list is read at the same width as the bar
        // eslint-disable-next-line no-await-in-loop
        const panelTabs = await readPanelTabs(page, panelId);
        expectNeverScrollingBar(`${direction} at ${settled}px`, strip, panelTabs, tabIds);
        readings.push({ settled, panelTabs });
      }
    };

    await test.step('narrow the group step by step', async () =>
      sweep('narrowing', widths, narrowing));
    await test.step('widen it again step by step', async () =>
      sweep('widening', [...widths].reverse(), widening));

    await test.step('the sweep went through every kind of bar', async () => {
      // Positive controls: without these, a sweep that never overflowed would pass every check
      expect(narrowing[0].panelTabs.list, `nothing listed at ${narrowing[0].settled}px`).toEqual(
        [],
      );
      const listedBarLengths = new Set(
        narrowing
          .filter((reading) => reading.panelTabs.list.length > 0)
          .map((reading) => reading.panelTabs.bar.length),
      );
      expect(
        [...listedBarLengths].filter((length) => length >= 2).length,
        'widths with tabs listed and at least two tabs shown, of different counts',
      ).toBeGreaterThanOrEqual(2);
    });

    await test.step('each width shows the same tabs coming from either side', async () => {
      let compared = 0;
      widening.forEach((reading) => {
        const match = narrowing.find((other) => Math.abs(other.settled - reading.settled) < 0.5);
        if (!match) return;
        compared += 1;
        expect(reading.panelTabs, `at ${reading.settled}px, widening vs narrowing`).toEqual(
          match.panelTabs,
        );
      });
      expect(compared, 'widths reached in both directions').toBeGreaterThan(widths.length / 2);
    });

    await test.step('the mouse wheel over the bar scrolls nothing', async () => {
      const crowded = narrowing.find(
        (reading) => reading.panelTabs.list.length > 0 && reading.panelTabs.bar.length >= 2,
      );
      if (!crowded) throw new Error('no width showed two tabs with others listed');
      await resizeFloat(page, panelId, WIDE_PX);
      await resizeFloat(page, panelId, crowded.settled);
      const before = await readStrip(page, panelId);
      const beforeTabs = await readPanelTabs(page, panelId);
      expect(beforeTabs.list.length, 'tabs listed before the wheel').toBeGreaterThan(0);
      const wrapCenter = await centerOfLocator(
        panelLocator(page, panelId).locator('.dock-nav-wrap'),
      );
      await page.mouse.move(wrapCenter.x, wrapCenter.y);
      await page.mouse.wheel(0, 400);
      await page.mouse.wheel(400, 0);
      await page.mouse.wheel(0, -400);
      await page.mouse.wheel(-400, 0);
      await page.mouse.wheel(0, 400);
      await page.waitForTimeout(600);
      expect(await readStrip(page, panelId), 'the bar after the wheel').toEqual(before);
      expect(await readPanelTabs(page, panelId), 'the tabs after the wheel').toEqual(beforeTabs);
    });
  });

  test('activating a listed tab slides the run only as far as needed', async ({
    mainPage: page,
  }) => {
    await setUp(page);
    const { panelId, tabIds: t } = await openLongTitledFloat(page, 8, WIDE_PX);

    const expectRun = async (label: string, first: number, active: number) => {
      await waitForBarToSettle(page, panelId);
      const panelTabs = await readPanelTabs(page, panelId);
      expect(panelTabs, `${label}: tabs ${first + 1}–${first + 4} shown`).toEqual({
        bar: t.slice(first, first + 4),
        list: [...t.slice(0, first), ...t.slice(first + 4)],
      });
      expect(await activeTabIdOf(page, panelId), `${label}: active tab`).toBe(t[active]);
      expectNeverScrollingBar(label, await readStrip(page, panelId), panelTabs, t);
    };

    const fourWidth = await test.step('narrow until the bar shows four tabs', async () =>
      narrowUntilBarShows(page, panelId, 4, 10));

    await test.step('activate tab 1: tabs 1–4 shown', async () => {
      await activateTab(page, t[0]);
      await expectRun('tab 1 active', 0, 0);
    });

    await test.step('activate tab 6 from the list: the run slides to 3–6', async () => {
      await openOverflowList(page, panelId);
      expect(await listedTabs(page), 'tab 6 is listed').toContain(t[5]);
      await overflowRow(page, t[5]).locator('.platform-tab-title-text').click();
      await expectRun('tab 6 activated from the list', 2, 5);
    });

    await test.step('the overflow button counts the listed tabs; the list marks where the bar is', async () => {
      const button = panelLocator(page, panelId).locator('.dock-nav-more');
      await expect(button.locator('.power-tab-overflow-count'), 'count on the button').toHaveText(
        '4',
      );
      await expect(button, 'accessible name').toHaveAccessibleName('More tabs: 4');
      await openOverflowList(page, panelId);
      const order = await page
        .locator(
          `${OPEN_OVERFLOW_LIST} li.dock-dropdown-menu-item, ${OPEN_OVERFLOW_LIST} li.power-tab-overflow-divider`,
        )
        .evaluateAll((rows) =>
          rows.map((row) =>
            row.classList.contains('power-tab-overflow-divider')
              ? '|'
              : (row.querySelector('[data-web-view-id]')?.getAttribute('data-web-view-id') ?? ''),
          ),
        );
      // Tabs 3–6 are in the bar: tabs 1 and 2 come before them, 7 and 8 after
      expect(order, 'list order with the divider').toEqual([t[0], t[1], '|', t[6], t[7]]);
      await closeOverflowList(page);
    });

    await test.step('activate tab 4, already shown: nothing moves', async () => {
      await activateTab(page, t[3]);
      await expectRun('tab 4 active', 2, 3);
    });

    await test.step('activate tab 1 from the list: the run slides back to 1–4', async () => {
      await activateTab(page, t[0]);
      await expectRun('tab 1 active again', 0, 0);
    });

    await test.step('the bar is one Tab stop: only the active tab, and a keyboard pick lands focus on the picked tab', async () => {
      await activateTab(page, t[0]);
      await expectRun('tab 1 active', 0, 0);
      const stops = await panelLocator(page, panelId)
        .locator('.dock-nav-list .dock-tab-btn[tabindex="0"]')
        .evaluateAll((buttons) =>
          buttons.map(
            (button) =>
              button.querySelector('[data-web-view-id]')?.getAttribute('data-web-view-id') ?? '',
          ),
        );
      expect(stops, 'the only tab with tabindex 0').toEqual([t[0]]);

      // Tab from the active tab leaves the tab buttons: the next stop is not another tab of the bar
      await tabButton(page, t[0]).focus();
      await page.keyboard.press('Tab');
      expect(await focusedTabId(page), 'Tab does not step to another tab').toBeUndefined();

      // Pick the first listed tab with the keyboard: it comes into the bar and takes focus
      const list = await openOverflowList(page, panelId);
      const [picked] = await listedTabs(page);
      await list.press('ArrowDown');
      await expect(
        page.locator(`${OPEN_OVERFLOW_LIST} li[data-highlighted] [data-web-view-id="${picked}"]`),
        'the first listed tab is highlighted',
      ).toHaveCount(1);
      await page.keyboard.press('Enter');
      await expect.poll(() => focusedTabId(page), 'focus on the picked tab').toBe(picked);
      await expect(
        panelLocator(page, panelId).locator('.dock-nav-list').locator(tabButton(page, picked)),
        'the picked tab is drawn in the bar',
      ).toHaveCount(1);
      await activateTab(page, t[0]);
      await expectRun('tab 1 active again', 0, 0);
    });

    await test.step('arrow keys, Home and End walk every tab of the group', async () => {
      await activateTab(page, t[3]);
      await expectRun('tab 4 active', 0, 3);
      /**
       * Focus the active tab's header, press `key`, and check that focus followed to `t[active]`.
       * Reading the list (in `expectRun`) moves focus to the overflow button, so focus is set again
       * before every key.
       */
      const pressOnActiveTab = async (key: string, from: number, active: number) => {
        await tabButton(page, t[from]).focus();
        await page.keyboard.press(key);
        await expect.poll(() => focusedTabId(page), `focus after ${key}`).toBe(t[active]);
      };
      await pressOnActiveTab('ArrowRight', 3, 4);
      await expectRun('ArrowRight from tab 4', 1, 4);
      await pressOnActiveTab('End', 4, 7);
      await expectRun('End', 4, 7);
      await pressOnActiveTab('ArrowLeft', 7, 6);
      await expectRun('ArrowLeft from tab 8', 4, 6);
      await pressOnActiveTab('Home', 6, 0);
      await expectRun('Home', 0, 0);
    });

    let joinWidth = 0;
    await test.step('widening brings in the next tab to the right', async () => {
      await resizeFloat(page, panelId, fourWidth);
      await expectRun('back at four tabs', 0, 0);
      for (let width = fourWidth + 5; width <= fourWidth + 300; width += 5) {
        // Sequential on purpose: each resize must settle before the bar is read
        // eslint-disable-next-line no-await-in-loop
        const settled = await resizeFloat(page, panelId, width);
        // Sequential on purpose: the settled bar is read before the next resize
        // eslint-disable-next-line no-await-in-loop
        if ((await readStrip(page, panelId)).tabs.length > 4) {
          joinWidth = settled;
          break;
        }
      }
      expect(joinWidth, 'a fifth tab joined the bar').toBeGreaterThan(0);
      expect(await readPanelTabs(page, panelId)).toEqual({
        bar: t.slice(0, 5),
        list: t.slice(5),
      });
    });

    await test.step('when the run ends at the last tab, widening brings in the tab to its left', async () => {
      await resizeFloat(page, panelId, joinWidth - 5);
      await activateTab(page, t[7]);
      await expectRun('tab 8 active, just narrower than the join width', 4, 7);
      await resizeFloat(page, panelId, joinWidth);
      await waitForBarToSettle(page, panelId);
      expect(await readPanelTabs(page, panelId), `tab 4 joins at ${joinWidth}px`).toEqual({
        bar: t.slice(3),
        list: t.slice(0, 3),
      });
    });

    await test.step('the same widths show the same tabs coming from wider', async () => {
      await resizeFloat(page, panelId, WIDE_PX);
      await resizeFloat(page, panelId, joinWidth);
      expect(
        (await readPanelTabs(page, panelId)).bar,
        `five tabs at ${joinWidth}px from wider`,
      ).toEqual(t.slice(3));
      await resizeFloat(page, panelId, joinWidth - 5);
      expect(
        (await readPanelTabs(page, panelId)).bar,
        `four tabs at ${joinWidth - 5}px from wider`,
      ).toEqual(t.slice(4));
    });
  });

  test('the overflow list and the tab bar’s close button switch and close tabs as expected', async ({
    mainPage: page,
  }) => {
    await setUp(page);
    const { panelId, tabIds } = await openLongTitledFloat(page, 7, WIDE_PX);
    await narrowUntilBarShows(page, panelId, 2, 10);
    // The window's own docked group, holding the Home tab: the other group a row is dragged onto
    const dockedBar = (await readBars(page)).find((bar) => bar.panelId !== panelId);
    if (!dockedBar || dockedBar.tabIds.length === 0)
      throw new Error('no other tab group with a tab besides the floating one');
    const { panelId: dockedPanelId } = dockedBar;
    const dockedLastTab = dockedBar.tabIds[dockedBar.tabIds.length - 1];

    /** Every tab of the group, bar and list merged back into tab order */
    const allTabsInOrder = async () => {
      const { bar, list } = await readPanelTabs(page, panelId);
      return [...bar, ...list].sort((a, b) => tabIds.indexOf(a) - tabIds.indexOf(b));
    };

    await test.step('every row shows its close button without hovering, at the row end', async () => {
      const { list } = await readPanelTabs(page, panelId);
      await openOverflowList(page, panelId);
      const rows = await readOverflowRows(page);
      expect(
        rows.map((row) => row.id),
        'the rows are the listed tabs',
      ).toEqual(list);
      expect(rows.length, 'rows in the overflow list').toBeGreaterThan(1);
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
      await closeOverflowList(page);
    });

    await test.step('the arrow keys move a visible highlight through the list and switch no tab', async () => {
      const activeBefore = await activeTabIdOf(page, panelId);
      const list = await openOverflowList(page, panelId);
      // Pressed on the list itself, which Radix focuses as it opens, so the key cannot go to a web
      // view's frame instead
      await list.press('ArrowDown');
      const highlighted = page.locator(`${OPEN_OVERFLOW_LIST} li[data-highlighted]`);
      await expect(highlighted, 'one row highlighted').toHaveCount(1);
      // Each row's background as painted once its color transition has finished, in sRGB: the same
      // color can be written in different color spaces, so the computed strings alone cannot tell
      // whether two rows look different
      const backgrounds = await page
        .locator(`${OPEN_OVERFLOW_LIST} li.dock-dropdown-menu-item`)
        .evaluateAll(async (rows) => {
          await Promise.all(
            rows.flatMap((row) => row.getAnimations().map((animation) => animation.finished)),
          );
          const context = document.createElement('canvas').getContext('2d', {
            willReadFrequently: true,
          });
          if (!context) throw new Error('no 2D canvas context');
          return rows.map((row) => {
            const background = getComputedStyle(row).backgroundColor;
            context.clearRect(0, 0, 1, 1);
            context.fillStyle = background;
            context.fillRect(0, 0, 1, 1);
            return {
              isHighlighted: row.hasAttribute('data-highlighted'),
              background,
              rgb: Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3)),
            };
          });
        });
      const highlightedRgb = backgrounds.find((row) => row.isHighlighted)?.rgb;
      if (!highlightedRgb) throw new Error('no highlighted row read');
      const otherBackgrounds = backgrounds.filter((row) => !row.isHighlighted);
      expect(otherBackgrounds.length, 'rows that are not highlighted').toBeGreaterThan(0);
      otherBackgrounds.forEach((row) =>
        expect(
          Math.max(...row.rgb.map((channel, index) => Math.abs(channel - highlightedRgb[index]))),
          `a plain row (${row.background}) looks different from the highlighted one`,
        ).toBeGreaterThanOrEqual(MIN_VISIBLE_CHANNEL_DIFFERENCE),
      );

      // Left and Right mean nothing in the list; rc-dock's tab bar, which the list's key events
      // bubble to through React, must not take them as a move to the next tab
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowDown');
      await expect(page.locator(OPEN_OVERFLOW_LIST), 'the list stays open').toHaveCount(1);
      expect(
        await page.evaluate(
          (selector) => !!document.activeElement?.closest(selector),
          OPEN_OVERFLOW_LIST,
        ),
        'focus stays in the list',
      ).toBe(true);
      expect(await activeTabIdOf(page, panelId), 'the active tab').toBe(activeBefore);

      await closeOverflowList(page);
      // Focus goes back to the overflow button as the list closes; that alone shows no tooltip
      const button = panelLocator(page, panelId).locator('.dock-nav-more');
      await expect(button, 'focus back on the overflow button').toBeFocused();
      await expect(page.getByRole('tooltip'), 'no tooltip after closing the list').toHaveCount(0);
      // Positive control: focusing the button again, the same way of opening the tooltip, shows it
      await button.blur();
      await button.focus();
      await expect(page.getByRole('tooltip'), 'tooltip on focus').toContainText('More tabs');
      await button.blur();
      await expect(page.getByRole('tooltip'), 'tooltip gone with the focus').toHaveCount(0);
    });

    await test.step('a click on a row’s name only switches to that tab: it closes and moves nothing', async () => {
      const barsBefore = await readBars(page);
      await openOverflowList(page, panelId);
      const target = (await listedTabs(page))[0];
      await overflowRow(page, target).locator('.platform-tab-title-text').click();
      await expect(page.locator(OPEN_OVERFLOW_LIST)).toHaveCount(0);
      await expect(page.locator(DRAGGING_LAYER)).toHaveCount(0);
      expect(
        (await readBars(page)).map((bar) => bar.panelId),
        'the same tab groups after the click',
      ).toEqual(barsBefore.map((bar) => bar.panelId));
      await expect.poll(() => activeTabIdOf(page, panelId)).toBe(target);
      await waitForBarToSettle(page, panelId);
      const panelTabs = await readPanelTabs(page, panelId);
      expect(panelTabs.bar, 'the activated tab is in the bar').toContain(target);
      expect(panelTabs.list, 'the activated tab left the list').not.toContain(target);
      expectNeverScrollingBar('after switching', await readStrip(page, panelId), panelTabs, tabIds);
    });

    await test.step('a press on a row’s close button released elsewhere changes nothing', async () => {
      await openOverflowList(page, panelId);
      const [target] = await listedTabs(page);
      const start = await centerOfLocator(overflowRow(page, target).locator('.dock-tab-close-btn'));
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(start.x + 40, start.y + 200, { steps: 8 });
      await expect(page.locator(DRAGGING_LAYER)).toHaveCount(0);
      await page.mouse.up();
      await page.waitForTimeout(500);
      await closeOverflowList(page);
      expect(await allTabsInOrder()).toEqual(tabIds);
    });

    await test.step('a click on a row’s close button closes that row’s tab', async () => {
      const before = await allTabsInOrder();
      await openOverflowList(page, panelId);
      const [target] = await listedTabs(page);
      await overflowRow(page, target).locator('.dock-tab-close-btn').click();
      await expect.poll(allTabsInOrder).toEqual(before.filter((id) => id !== target));
    });

    await test.step('a press on a row’s "x" that moves a little closes the tab and starts no drag', async () => {
      const before = await allTabsInOrder();
      await openOverflowList(page, panelId);
      const [target] = await listedTabs(page);
      const start = await centerOfLocator(overflowRow(page, target).locator('.dock-tab-close-btn'));
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(start.x + 3, start.y + 2, { steps: 3 });
      await expect(page.locator(DRAGGING_LAYER)).toHaveCount(0);
      await page.mouse.up();
      await expect.poll(allTabsInOrder).toEqual(before.filter((id) => id !== target));
    });

    await test.step('a row dragged onto another group’s tab bar moves its tab there', async () => {
      const before = await allTabsInOrder();
      await openOverflowList(page, panelId);
      const [target] = await listedTabs(page);
      const start = await centerOfLocator(
        overflowRow(page, target).locator('.platform-tab-title-text'),
      );
      expect(
        await countPaintedListCloseButtons(page),
        'the open list shows its close buttons',
      ).toBeGreaterThan(0);
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      try {
        await page.mouse.move(start.x + 6, start.y, { steps: 3 });
        await expect(page.locator('body'), 'a drag started from the row').toContainClass(
          'dock-dragging',
          { timeout: 5_000 },
        );
        // The trailing half of the docked group's last tab
        const box = await tabButton(page, dockedLastTab).boundingBox();
        if (!box) throw new Error(`tab ${dockedLastTab} has no box`);
        await page.mouse.move(box.x + 0.75 * box.width, box.y + box.height / 2, { steps: 10 });
        expect(
          await countPaintedListCloseButtons(page),
          'while the drag runs, nothing of the list shows, its close buttons included',
        ).toBe(0);
      } finally {
        await page.mouse.up();
      }
      await expect(page.locator(DRAGGING_LAYER)).toHaveCount(0, { timeout: 5_000 });
      await expect
        .poll(async () => (await readPanelTabs(page, dockedPanelId)).bar, 'the docked group')
        .toContain(target);
      expect(
        await allTabsInOrder(),
        'the dragged tab is in neither the source bar nor the source list',
      ).toEqual(before.filter((id) => id !== target));
    });

    await test.step('a middle click on a row closes that row’s tab', async () => {
      const before = await allTabsInOrder();
      await openOverflowList(page, panelId);
      const [target] = await listedTabs(page);
      await overflowRow(page, target)
        .locator('.platform-tab-title-text')
        .click({ button: 'middle' });
      await expect.poll(allTabsInOrder).toEqual(before.filter((id) => id !== target));
    });

    // A fresh group, wide enough for all its tabs, for the tab bar's close button
    const { panelId: barPanelId, tabIds: barTabIds } = await openLongTitledFloat(page, 3, WIDE_PX);
    await resizeFloat(page, barPanelId, WIDE_PX);
    expect(
      await readPanelTabs(page, barPanelId),
      'all three tabs of the fresh group fit its bar',
    ).toEqual({ bar: barTabIds, list: [] });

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
      expect((await readPanelTabs(page, barPanelId)).bar).toEqual(barTabIds);
    });

    await test.step('a click on "x" that moves a little still closes the tab', async () => {
      const close = tabButton(page, barTabIds[0]).locator('.dock-tab-close-btn');
      await tabButton(page, barTabIds[0]).hover();
      const start = await centerOfLocator(close);
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(start.x + 3, start.y + 2, { steps: 3 });
      await page.mouse.up();
      await expect
        .poll(async () => (await readPanelTabs(page, barPanelId)).bar)
        .toEqual(barTabIds.slice(1));
    });
  });

  test('headers shorten their titles before any tab moves into the overflow list', async ({
    mainPage: page,
  }) => {
    await setUp(page);
    const { panelId, tabIds } = await openLongTitledFloat(page, 2, WIDE_PX);
    const [firstTab, lastTab] = tabIds;
    await activateTab(page, lastTab);

    await test.step('a wide group shows the full titles', async () => {
      await resizeFloat(page, panelId, WIDE_PX);
      expect(
        (await readStrip(page, panelId)).hasOverflowButton,
        `overflow button at ${WIDE_PX}px`,
      ).toBe(false);
      expect(
        (await readHeaders(page, panelId)).map((header) => header.isShortened),
        `titles cut short at ${WIDE_PX}px`,
      ).toEqual([false, false]);
    });

    await test.step('with room for every full title, activating another tab changes no header’s width', async () => {
      const before = headerWidths(await readStrip(page, panelId));
      await activateTab(page, firstTab);
      await waitForBarToSettle(page, panelId);
      expectSameHeaderWidths(
        'the first tab activated',
        before,
        headerWidths(await readStrip(page, panelId)),
      );
      await activateTab(page, lastTab);
      await waitForBarToSettle(page, panelId);
      expectSameHeaderWidths(
        'the last tab activated again',
        before,
        headerWidths(await readStrip(page, panelId)),
      );
    });

    type SweepStep = { width: number; strip: StripState; headers: HeaderSizes[] };
    const steps: SweepStep[] = [];
    await test.step('narrow the group step by step until a tab moves into the overflow list', async () => {
      for (let width = WIDE_PX; width >= 150; width -= SHORTENING_STEP_PX) {
        // Sequential on purpose: each width is read before the next resize
        // eslint-disable-next-line no-await-in-loop
        const settled = await resizeFloat(page, panelId, width);
        // Sequential on purpose: the settled bar is read before the next resize
        // eslint-disable-next-line no-await-in-loop
        const strip = await readStrip(page, panelId);
        // Sequential on purpose: the headers are read at the same width as the bar
        // eslint-disable-next-line no-await-in-loop
        steps.push({ width: settled, strip, headers: await readHeaders(page, panelId) });
        if (strip.hasOverflowButton) break;
      }
    });

    const overflowIndex = steps.findIndex((step) => step.strip.hasOverflowButton);
    expect(
      overflowIndex,
      `no tab moved into the overflow list down to ${steps[steps.length - 1].width}px, ` +
        `or it already had at ${steps[0].width}px`,
    ).toBeGreaterThan(0);
    const lastWithoutList = steps[overflowIndex - 1];

    await test.step('at some narrower width every header is shortened and no tab is listed', async () => {
      const beforeList = steps.slice(0, overflowIndex);
      beforeList.forEach(({ width, headers }) =>
        expect(
          headers.map((header) => header.id),
          `the bar's tabs at ${width}px, with no overflow button`,
        ).toEqual(tabIds),
      );
      expect(
        beforeList
          .filter(({ headers }) => headers.every((header) => header.isShortened))
          .map(({ width }) => width),
        'widths at which every header is shortened and no tab is listed',
      ).not.toEqual([]);
      expect(
        steps[overflowIndex].strip.tabs.length,
        `tabs the bar draws once one is listed, at ${steps[overflowIndex].width}px`,
      ).toBeLessThan(tabIds.length);
    });

    await test.step('just before the list appears, the headers are near their floor, the inactive one narrower', async () => {
      const { width, headers } = lastWithoutList;
      headers.forEach((header) => {
        const label = `header ${header.id} at ${width}px, ${header.width}px wide, floor ${header.floor}px`;
        expect(header.isShortened, `${label}: title cut short`).toBe(true);
        expect(header.width, `${label}: not narrower than its floor`).toBeGreaterThanOrEqual(
          header.floor - ROUNDING_SLACK_PX,
        );
        expect(
          header.width - header.floor,
          `${label}: within one ${SHORTENING_STEP_PX}px step of its floor`,
        ).toBeLessThanOrEqual(SHORTENING_STEP_PX + ROUNDING_SLACK_PX);
      });
      const active = headers.find((header) => header.isActive);
      const inactive = headers.find((header) => !header.isActive);
      if (!active || !inactive) throw new Error(`no active and inactive header at ${width}px`);
      expect(
        inactive.floor,
        "the inactive header's floor vs the active one's, which keeps room for its close button",
      ).toBeLessThan(active.floor);
      expect(inactive.width, `the inactive header vs the active one at ${width}px`).toBeLessThan(
        active.width,
      );
    });

    await test.step('hovering an inactive header changes no header’s width', async () => {
      await resizeFloat(page, panelId, lastWithoutList.width);
      await page.mouse.move(5, 5);
      await waitForBarToSettle(page, panelId);
      const strip = await readStrip(page, panelId);
      expect(strip.hasOverflowButton, `overflow button at ${lastWithoutList.width}px`).toBe(false);
      const before = headerWidths(strip);
      await tabButton(page, firstTab).hover();
      await expect(tabButton(page, firstTab).locator('.dock-tab-close-btn')).toBeVisible();
      expectSameHeaderWidths(
        'the inactive header hovered',
        before,
        headerWidths(await readStrip(page, panelId)),
      );
    });

    await test.step('a shortened header shows its full title in a tooltip', async () => {
      expect(
        (await readHeaders(page, panelId)).find((header) => header.id === firstTab)?.isShortened,
        'the inactive header’s title is cut short',
      ).toBe(true);
      await tabButton(page, firstTab).locator('.platform-tab-title-text').hover();
      await expect(page.locator('.platform-tab-tooltip').first()).toContainText(LONG_TITLES[0], {
        timeout: 5_000,
      });
    });

    await test.step('a short title keeps its own width while a long one shrinks', async () => {
      await page.mouse.move(5, 5);
      await setTabTitle(page, firstTab, SHORT_TITLE);
      await waitForBarToSettle(page, panelId);
      expect(
        (await readStrip(page, panelId)).hasOverflowButton,
        `overflow button at ${lastWithoutList.width}px with a short title`,
      ).toBe(false);
      const [short, long] = await readHeaders(page, panelId);
      expect(short.isShortened, 'the short title is cut short').toBe(false);
      expect(
        Math.abs(short.width - short.natural),
        `the short header is ${short.width}px wide, its whole title needs ${short.natural}px`,
      ).toBeLessThanOrEqual(ROUNDING_SLACK_PX);
      expect(long.isShortened, 'the long title is cut short').toBe(true);
      expect(short.width, 'the short header vs the long one').toBeLessThan(long.width);
    });
  });
});
