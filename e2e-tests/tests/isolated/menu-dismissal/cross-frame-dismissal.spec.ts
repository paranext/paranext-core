import type { Frame, Locator, Page } from '@playwright/test';
import { test, expect } from '../../../fixtures/comment.fixture';
import {
  openWebViewTabMenu,
  waitForAppReady,
  waitForOpenWebViewIdByType,
  waitForOverlayGone,
} from '../../../fixtures/helpers';
import {
  EDITOR_HAMBURGER_SELECTOR,
  findScriptureEditorFrame,
  openEditableScriptureEditorForProject,
} from '../../../fixtures/scripture-editor-helpers';
import {
  clickCommentsTab,
  cleanupCommentTestProject,
  createCommentTestProject,
  openCommentListPanel,
  type CommentTestProject,
} from '../../../fixtures/comment-test-helpers';

// Launch fixture (not the cdp connect fixture): the running app scans the projects folder exactly
// once at startup, so the test project MUST exist on disk before the app launches. comment.fixture
// launches Electron lazily (after beforeAll), so the project is present for the startup scan. Same
// worker-scoped launch fixture the comment-assignment specs use; it also starts the app in Simple
// mode, whose Column 3 Comments tab supplies the web-view Select the Select variant opens (the
// "All comments" preset filter).

// The top toolbar's BookChapterControl trigger is the first one in the DOM
const BCV_TRIGGER = '[aria-label="book-chapter-trigger"]';
// The control's search box is a plain input inside the Radix popper (it renders no cmdk input)
const BCV_SEARCH_INPUT = '[data-radix-popper-content-wrapper] input';
const OPEN_MENU = '[role=menu][data-state=open]';
// The toolbar's content area (see `Toolbar`'s data-testid contract): its start padding is
// non-interactive main-document chrome. The application logo is not: clicking it opens a menu.
const TOOLBAR_CONTENT_AREA = '[data-testid="toolbar-content-area"]';
// Inside the content area's `tw:px-2` (8px) start padding, clear of its first child
const TOOLBAR_CONTENT_AREA_INSET_PX = 3;
// Long enough for a late close or focus return to land before a "stays open" assertion repeats
const SETTLE_MS = 300;
// Longer than the overlay service's creation grace (`OVERLAY_CREATION_GRACE_MS` in
// overlay.service-host.ts): a click-away signal that arrives within it does not dismiss the
// overlay just opened, and a click inside a web view reaches the overlay only as that signal
const OVERLAY_CREATION_GRACE_SETTLE_MS = 500;
// Fixed web view type of the Simple layout's Column 3 Comments tab (its id is minted per launch)
const COMMENT_LIST_PANEL_WEBVIEW_TYPE = 'legacyCommentManager.commentListPanel';
// The Comments tab's "All comments" preset filter: a Select trigger inside the Comments web view
const COMMENT_PRESET_FILTER = '[data-testid="comment-preset-filter"]';
const SELECT_CONTENT = '[data-slot="select-content"]';

test.use({ commentAppOwner: 'menu-dismissal' });

interface Point {
  x: number;
  y: number;
}

/**
 * A point inside the editor iframe, 75 % down. Low in the frame so an open top-toolbar popper
 * (which hangs over the upper part of the editor column) cannot cover it; asserted to hit the
 * iframe itself rather than a popper in the main document.
 *
 * Horizontally it is the iframe's centre, or, given `clearOf`, the middle of the wider strip of the
 * iframe beside that element: the editor's own tab menu is drawn over the editor and is tall enough
 * to cover the centre.
 */
async function getEditorClickPoint(
  mainPage: Page,
  editorFrame: Frame,
  clearOf?: Locator,
): Promise<Point> {
  const iframeElement = await editorFrame.frameElement();
  const box = await iframeElement.boundingBox();
  if (!box) throw new Error('Editor iframe has no bounding box');
  let pointX = box.x + box.width / 2;
  if (clearOf) {
    const avoid = await clearOf.boundingBox();
    if (!avoid) throw new Error('Element to keep clear of has no bounding box');
    const leftStrip = avoid.x - box.x;
    const rightStrip = box.x + box.width - (avoid.x + avoid.width);
    if (Math.max(leftStrip, rightStrip) <= 0)
      throw new Error(
        `No part of the editor iframe (${JSON.stringify(box)}) is clear of ${JSON.stringify(avoid)}`,
      );
    pointX =
      rightStrip >= leftStrip
        ? (avoid.x + avoid.width + box.x + box.width) / 2
        : (box.x + avoid.x) / 2;
  }
  const point = { x: pointX, y: box.y + box.height * 0.75 };
  const hit = await mainPage.evaluate(({ x, y }) => {
    const element = document.elementFromPoint(x, y);
    return {
      tagName: element?.tagName ?? 'none',
      inPopper: !!element?.closest('[data-radix-popper-content-wrapper]'),
    };
  }, point);
  expect(hit.tagName).toBe('IFRAME');
  expect(hit.inPopper).toBe(false);
  return point;
}

/**
 * A point in the start padding of the main toolbar's content area: non-interactive chrome inside
 * the toolbar's no-drag area, so a real click on it reaches the page (a click on the window-drag
 * region is taken by the OS). Asserted to be plain main-document chrome that is not in the drag
 * region.
 */
async function getToolbarNeutralPoint(mainPage: Page): Promise<Point> {
  const box = await mainPage.locator(TOOLBAR_CONTENT_AREA).first().boundingBox();
  if (!box) throw new Error('Toolbar content area has no bounding box');
  const isRtl = await mainPage.evaluate(() => document.documentElement.dir === 'rtl');
  const point = {
    x: isRtl
      ? box.x + box.width - TOOLBAR_CONTENT_AREA_INSET_PX
      : box.x + TOOLBAR_CONTENT_AREA_INSET_PX,
    y: box.y + box.height / 2,
  };
  const hit = await mainPage.evaluate(({ x, y }) => {
    const element = document.elementFromPoint(x, y);
    // The effective app region is the nearest ancestor's that is not `none`; a profile without a
    // drag area reports `none` everywhere.
    let appRegion = 'none';
    for (let current = element; current; current = current.parentElement) {
      const style = getComputedStyle(current);
      const value =
        style.getPropertyValue('app-region') || style.getPropertyValue('-webkit-app-region');
      if (value && value !== 'none') {
        appRegion = value;
        break;
      }
    }
    return {
      isContentArea: element?.getAttribute('data-testid') === 'toolbar-content-area',
      interactive: !!element?.closest('button, a, input, [role=menuitem], [role=combobox]'),
      appRegion,
    };
  }, point);
  expect(hit.isContentArea).toBe(true);
  expect(hit.interactive).toBe(false);
  expect(hit.appRegion).not.toBe('drag');
  return point;
}

/** Clicks the neutral toolbar point and proves the press reached the page with it as its target */
async function clickToolbarNeutralPoint(mainPage: Page, point: Point): Promise<void> {
  await mainPage.evaluate(() => {
    document.addEventListener(
      'pointerdown',
      (event) => {
        document.documentElement.dataset.e2eToolbarPress =
          event.target instanceof HTMLElement &&
          event.target.getAttribute('data-testid') === 'toolbar-content-area'
            ? 'toolbar'
            : 'other';
      },
      { capture: true, once: true },
    );
  });
  await mainPage.mouse.click(point.x, point.y);
  await expect
    .poll(async () => mainPage.evaluate(() => document.documentElement.dataset.e2eToolbarPress))
    .toBe('toolbar');
  await mainPage.evaluate(() => {
    delete document.documentElement.dataset.e2eToolbarPress;
  });
}

test.describe('menus dismiss when the click lands in another frame', () => {
  let project: CommentTestProject;

  test.beforeAll(async () => {
    // Disposable project copy, created before the fixture launches Electron (see top comment)
    project = await createCommentTestProject([]);
  });

  test.afterAll(() => {
    cleanupCommentTestProject(project);
  });

  /**
   * Opens the editable editor and returns its frame, with the pointer parked on plain toolbar
   * chrome. The tests share one app, so the pointer starts wherever the previous test left it,
   * often resting on the editor's text after a click there. Resting on a paragraph keeps its marker
   * tooltip open, and when that paragraph is at the top of the text the tooltip covers the editor's
   * toolbar and takes the click meant for the hamburger. A user's pointer leaves the text on its
   * way to the button, which closes the tooltip; parking the pointer does the same.
   */
  async function openEditor(mainPage: Page): Promise<Frame> {
    await waitForAppReady(mainPage);
    await openEditableScriptureEditorForProject(mainPage, project.projectId);
    await expect(mainPage.locator(BCV_TRIGGER).first()).toBeEnabled({ timeout: 15_000 });
    const editorFrame = await findScriptureEditorFrame(mainPage);
    // The "Updating project view" cover can still be up from the dock rebuild, over the toolbar
    await waitForOverlayGone(mainPage, 30_000);
    const toolbarPoint = await getToolbarNeutralPoint(mainPage);
    await mainPage.mouse.move(toolbarPoint.x, toolbarPoint.y);
    await expect(editorFrame.locator('[data-radix-popper-content-wrapper]')).toHaveCount(0);
    return editorFrame;
  }

  test('top toolbar BCV picker closes on a click inside the editor', async ({ mainPage }) => {
    const editorFrame = await openEditor(mainPage);

    await mainPage.locator(BCV_TRIGGER).first().click();
    await expect(mainPage.locator(BCV_SEARCH_INPUT)).toBeVisible();
    // Measured with the picker open so the guard proves its popper does not cover the point
    const editorPoint = await getEditorClickPoint(mainPage, editorFrame);

    await mainPage.mouse.click(editorPoint.x, editorPoint.y);
    await expect(mainPage.locator(BCV_SEARCH_INPUT)).toBeHidden();
  });

  test('top toolbar BCV stays open after a quick-nav arrow until its trigger is clicked', async ({
    mainPage,
  }) => {
    const editorFrame = await openEditor(mainPage);

    await mainPage.locator(BCV_TRIGGER).first().click();
    await expect(mainPage.locator(BCV_SEARCH_INPUT)).toBeVisible();
    // The arrow hides the book list; the search input stays, so it marks the picker as open
    await mainPage
      .locator('[data-radix-popper-content-wrapper]')
      .getByRole('button', { name: 'Next chapter' })
      .click();
    const editorPoint = await getEditorClickPoint(mainPage, editorFrame);

    await mainPage.mouse.click(editorPoint.x, editorPoint.y);
    await mainPage.waitForTimeout(SETTLE_MS);
    await expect(mainPage.locator(BCV_SEARCH_INPUT)).toBeVisible();

    // Focus is in the editor frame, so this Escape never reaches the picker's document
    await mainPage.keyboard.press('Escape');
    await mainPage.waitForTimeout(SETTLE_MS);
    await expect(mainPage.locator(BCV_SEARCH_INPUT)).toBeVisible();

    await mainPage.locator(BCV_TRIGGER).first().click();
    await expect(mainPage.locator(BCV_SEARCH_INPUT)).toBeHidden();
  });

  test('Platform menu closes on a click inside the editor', async ({ mainPage }) => {
    const editorFrame = await openEditor(mainPage);

    await mainPage.getByRole('menuitem', { name: 'Platform' }).first().click();
    await expect(mainPage.locator(OPEN_MENU)).toHaveCount(1);
    const editorPoint = await getEditorClickPoint(mainPage, editorFrame);

    await mainPage.mouse.click(editorPoint.x, editorPoint.y);
    await expect(mainPage.locator(OPEN_MENU)).toHaveCount(0);
  });

  test('editor hamburger closes on a click inside the editor', async ({ mainPage }) => {
    const editorFrame = await openEditor(mainPage);

    const tabMenu = await openWebViewTabMenu(
      mainPage,
      editorFrame.locator(EDITOR_HAMBURGER_SELECTOR).first(),
    );
    await expect(tabMenu).toHaveCount(1);
    // Beside the open menu, which is drawn over the editor; the guard proves the point is clear of it
    const editorPoint = await getEditorClickPoint(mainPage, editorFrame, tabMenu.first());
    await mainPage.waitForTimeout(OVERLAY_CREATION_GRACE_SETTLE_MS);
    // Still open after the wait, so the click below is what closes it
    await expect(tabMenu).toHaveCount(1);

    await mainPage.mouse.click(editorPoint.x, editorPoint.y);
    await expect(tabMenu).toHaveCount(0);
  });

  test('a paragraph marker tooltip lets a click through to what is beneath it', async ({
    mainPage,
  }) => {
    const editorFrame = await openEditor(mainPage);
    const editorPoint = await getEditorClickPoint(mainPage, editorFrame);

    // Resting on a paragraph shows its marker tooltip, which can cover the editor's toolbar
    await mainPage.mouse.move(editorPoint.x, editorPoint.y);
    const tooltipWrapper = editorFrame.locator('[data-radix-popper-content-wrapper]').filter({
      has: editorFrame.locator('[data-paragraph-marker-tooltip]'),
    });
    await expect(tooltipWrapper).toBeVisible();

    // Hit-test the middle of the tooltip in the editor's own document: what a click there lands on
    const hit = await tooltipWrapper.evaluate((wrapper) => {
      const box = wrapper.getBoundingClientRect();
      const element = wrapper.ownerDocument.elementFromPoint(
        box.x + box.width / 2,
        box.y + box.height / 2,
      );
      return { isFound: !!element, isInTooltip: !!element && wrapper.contains(element) };
    });
    // Something real is under that point (a point outside the frame finds nothing at all)
    expect(hit.isFound).toBe(true);
    expect(hit.isInTooltip).toBe(false);
  });

  test('editor hamburger closes on a click on the main toolbar', async ({ mainPage }) => {
    const editorFrame = await openEditor(mainPage);
    const toolbarPoint = await getToolbarNeutralPoint(mainPage);
    const tabMenu = await openWebViewTabMenu(
      mainPage,
      editorFrame.locator(EDITOR_HAMBURGER_SELECTOR).first(),
    );
    await expect(tabMenu).toHaveCount(1);

    await clickToolbarNeutralPoint(mainPage, toolbarPoint);
    await expect(tabMenu).toHaveCount(0);
  });

  test('inline markers menu closes on a click on the main toolbar', async ({ mainPage }) => {
    const editorFrame = await openEditor(mainPage);
    const toolbarPoint = await getToolbarNeutralPoint(mainPage);

    // Typing the backslash in the text opens the inline markers menu
    await editorFrame.locator('[contenteditable=true]').first().click();
    // The markers menu's popper is the one holding its search box, so a tooltip popper open at the
    // same time is not counted as it.
    const markersMenuPopper = editorFrame
      .locator('[data-radix-popper-content-wrapper]')
      .filter({ has: editorFrame.locator('.marker-menu-search') });
    await expect(markersMenuPopper).toHaveCount(0);
    await mainPage.keyboard.press('\\');
    await expect(markersMenuPopper).toHaveCount(1);
    const markersMenu = await markersMenuPopper.elementHandle();
    if (!markersMenu) throw new Error('Markers menu popper not found');

    await clickToolbarNeutralPoint(mainPage, toolbarPoint);
    await expect.poll(async () => markersMenu.isVisible()).toBe(false);
  });

  test('opening a toolbar menu closes an open editor hamburger', async ({ mainPage }) => {
    const editorFrame = await openEditor(mainPage);

    const tabMenu = await openWebViewTabMenu(
      mainPage,
      editorFrame.locator(EDITOR_HAMBURGER_SELECTOR).first(),
    );
    await expect(tabMenu).toHaveCount(1);

    await mainPage.getByRole('menuitem', { name: 'Platform' }).first().click();
    await expect(tabMenu).toHaveCount(0);
    await expect(mainPage.locator(OPEN_MENU)).toHaveCount(1);
    // Settle, then assert again so a late close or refocus would be caught
    await mainPage.waitForTimeout(SETTLE_MS);
    await expect(mainPage.locator(OPEN_MENU)).toHaveCount(1);
  });

  test('opening a toolbar menu closes an open web-view Select and stays open', async ({
    mainPage,
  }) => {
    await waitForAppReady(mainPage);
    const commentsPanelId = await waitForOpenWebViewIdByType(
      mainPage,
      COMMENT_LIST_PANEL_WEBVIEW_TYPE,
    );
    await openCommentListPanel(project.projectId);
    const commentsFrame = mainPage.frameLocator(`iframe[data-web-view-id="${commentsPanelId}"]`);
    const presetFilter = commentsFrame.locator(COMMENT_PRESET_FILTER);
    // A dock rebuild (the workspace-updating overlay) can still reset the active tab, so wait it
    // out and retry the tab click until the filter shows
    await expect(async () => {
      await waitForOverlayGone(mainPage, 60_000);
      await clickCommentsTab(mainPage, commentsPanelId, 5_000);
      await expect(presetFilter).toBeVisible({ timeout: 10_000 });
    }).toPass({ timeout: 180_000 });
    await waitForOverlayGone(mainPage, 30_000);

    await presetFilter.click();
    const selectContent = commentsFrame.locator(SELECT_CONTENT);
    await expect(selectContent).toBeVisible({ timeout: 10_000 });
    await expect(commentsFrame.getByRole('listbox')).toHaveCount(1);
    await expect(presetFilter).toHaveAttribute('aria-expanded', 'true');

    const platformTrigger = mainPage.getByRole('menuitem', { name: 'Platform' }).first();
    await platformTrigger.click();
    await expect(selectContent).toHaveCount(0);
    await expect(commentsFrame.getByRole('listbox')).toHaveCount(0);

    // A Select close that refocused its trigger would pull focus back into the web view and close
    // the menu just opened, which nothing reopens; check at two settle points so a late refocus is
    // caught too
    const assertPlatformMenuStillOpen = async () => {
      await expect(mainPage.locator(OPEN_MENU)).toHaveCount(1);
      await expect(platformTrigger).toHaveAttribute('aria-expanded', 'true');
      const triggerIsFocused = await presetFilter.evaluate(
        (trigger) => trigger.ownerDocument.activeElement === trigger,
      );
      expect(triggerIsFocused).toBe(false);
    };
    await mainPage.waitForTimeout(SETTLE_MS);
    await assertPlatformMenuStillOpen();
    await mainPage.waitForTimeout(500);
    await assertPlatformMenuStillOpen();
  });

  test.describe('controls', () => {
    test('a click inside the open BCV picker keeps it open', async ({ mainPage }) => {
      await openEditor(mainPage);

      await mainPage.locator(BCV_TRIGGER).first().click();
      const searchInput = mainPage.locator(BCV_SEARCH_INPUT);
      await expect(searchInput).toBeVisible();

      await searchInput.click();
      await expect(searchInput).toBeVisible();
      // Settle, then assert again so a late close or refocus would be caught
      await mainPage.waitForTimeout(SETTLE_MS);
      await expect(searchInput).toBeVisible();
    });

    test('a main-frame click still closes the Platform menu', async ({ mainPage }) => {
      await openEditor(mainPage);
      const toolbarPoint = await getToolbarNeutralPoint(mainPage);

      await mainPage.getByRole('menuitem', { name: 'Platform' }).first().click();
      await expect(mainPage.locator(OPEN_MENU)).toHaveCount(1);

      await clickToolbarNeutralPoint(mainPage, toolbarPoint);
      await expect(mainPage.locator(OPEN_MENU)).toHaveCount(0);
    });
  });
});
