/**
 * E2E tests for Find's Replace mode, which exists only in Power interface mode.
 *
 * Run via: `npm run test:e2e:isolated find`, or by path: `npm run test:e2e:isolated
 * tests/isolated/find/replace.spec.ts`
 *
 * ## Why this is a separate suite from find.spec.ts
 *
 * Simple mode passes `hideModeToggle` to the Find component, so the Find/Replace toggle, the
 * replace input, Preserve Case, the per-result Replace buttons and Replace All are not rendered at
 * all — not hidden, absent. Nothing here can be driven from a Simple-mode suite, which is why these
 * tests live in their own file with `interfaceMode: 'power'` rather than alongside the Find tests.
 *
 * The two modes also differ in how the panel is reached. In Simple mode Find is seeded into the
 * static layout as a permanent, non-closable Column 3 tab. In Power mode it is not seeded at all:
 * `find.web-view-provider.ts` yields `isClosable: true`, so the panel is opened from the editor's
 * hamburger menu and closed again, which is the model these tests use.
 *
 * ## These tests write to scripture
 *
 * A replace operation edits the project. `find.fixture` points the app at a throwaway project root
 * via `PLATFORM_BIBLE_PROJECT_ROOT_FOLDER` and seeds a fresh, editable copy of the WEB asset for
 * each worker run, so this never reads or writes the developer's real projects, and one run's
 * replacements cannot affect the next. Do not run these against a fixture that lacks that
 * isolation.
 */
import { Frame, Locator, Page } from '@playwright/test';
import {
  test,
  expect,
  getFindHistory,
  openScriptureEditor,
  waitForProjects,
  WEB_COPY_PROJECT_ID,
} from '../../../fixtures/find.fixture';
import {
  openWebViewTabMenu,
  resolveWebViewFrame,
  waitForAppReady,
  PROCESS_READY_TIMEOUT,
} from '../../../fixtures/helpers';
import {
  EDITOR_HAMBURGER_SELECTOR,
  findScriptureEditorFrame,
} from '../../../fixtures/scripture-editor-helpers';

test.use({
  // Replace has no UI at all in Simple mode. The fixture pins this before launch and then asserts
  // it took, so a pin that silently failed reports itself here rather than as a missing toggle.
  interfaceMode: 'power',
  // The layout these assertions were written against; the fixture asserts the real window matches.
  windowSize: { width: 1280, height: 800 },
});

/**
 * A word common enough to return results in the seeded WEB copy, and distinct from the terms
 * find.spec.ts uses so the two suites cannot influence one another through shared project state.
 */
const REPLACE_SEARCH_TERM = 'said';

/** A word with mixed-case occurrences, for exercising Preserve Case. */
const PRESERVE_CASE_TERM = 'the';

/** How long a search may take: the findInScripture PDP initializes lazily on first use. */
const SEARCH_TIMEOUT_MS = 150_000;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Get the first search result card. Each result renders `div[role="button"][aria-pressed]`. */
function firstResultCard(frame: Frame): Locator {
  return frame.locator('[role="button"][aria-pressed]').first();
}

/**
 * The status-bar paragraph under the results list — carries the result count (as "N results" or
 * "Showing N of M results"), the "No results found" message, and the regex error message.
 *
 * `role="status"` is excluded deliberately: the idle/no-open-projects/invalid-query placeholders
 * render through `EmptyState`, which adds `role="status"` and the same `tw:text-center
 * tw:font-light` classes, so without this exclusion the idle placeholder would satisfy this locator
 * too. Mirrors `resultsMessage` in `find.spec.ts`.
 */
function resultsMessage(frame: Frame): Locator {
  return frame.locator('p:not([role="status"]).tw\\:font-light.tw\\:text-center');
}

/**
 * Waits for the panel's search to finish and stay finished, and answers its results message.
 *
 * Seeing the message once is not enough. It shows for a stopped search as well as a completed one,
 * so it can be on screen for a search that another is about to replace — in this suite a first read
 * has come back "No results found" for a term the project held three times. So this waits until the
 * message reads the same a second apart. A search starting in between hides the message, so two
 * equal reads mean the panel settled on that answer.
 */
async function waitForSearchToSettle(frame: Frame): Promise<string> {
  let settled = '';
  await expect(async () => {
    const first = await resultsMessage(frame).textContent({ timeout: 1_000 });
    await frame.waitForTimeout(1_000);
    const second = await resultsMessage(frame).textContent({ timeout: 1_000 });
    expect(first).toBeTruthy();
    expect(second).toBe(first);
    settled = second ?? '';
  }).toPass({ timeout: SEARCH_TIMEOUT_MS });
  return settled;
}

/** The Find dock tab, which in Power mode is a normal closable tab rather than a fixed one. */
function findTab(mainPage: Page): Locator {
  return mainPage.locator('.dock-tab', { hasText: /^Find/i });
}

/**
 * Open the Find panel the way a user does, from the scripture editor's hamburger ("Project") menu.
 *
 * The hamburger renders inside the editor's iframe, its menu in the main window's document (see
 * `getWebViewTabMenu`), and Find opens as a tab at main-page level.
 *
 * Returns the panel's iframe resolved once to a `Frame` — see {@link resolveWebViewFrame} for why
 * not a `FrameLocator`. Each open is a new web view with a new iframe, so the frame is good until
 * the panel is closed; reopening returns a fresh one.
 */
async function openFindPanel(mainPage: Page): Promise<Frame> {
  const editorFrame = await findScriptureEditorFrame(mainPage);

  const hamburger = editorFrame.locator(EDITOR_HAMBURGER_SELECTOR);
  await expect(hamburger).toBeVisible({ timeout: 15_000 });
  const menu = await openWebViewTabMenu(mainPage, hamburger);

  // Power's Find item sits inside the Edit ▸ submenu, so open the submenu first.
  await menu.getByRole('menuitem', { name: /^edit/i }).click();

  // The item's accessible name is its label "Find" (%webView_platformScriptureEditor_openFind%)
  // followed by a keyboard shortcut hint, so the match cannot be anchored to the end of the name.
  // The trailing `(\s|$)` rules out only a longer single word, e.g. "Finder"; a sibling item whose
  // label begins "Find " — "Find and replace…" — matches too, and the click then fails with a
  // strict-mode violation rather than opening the wrong panel. That failure is the signal to narrow
  // this locator to the label element instead of the whole accessible name.
  const findMenuItem = menu.getByRole('menuitem', { name: /^find(\s|$)/i });
  await expect(findMenuItem).toBeVisible({ timeout: 5_000 });
  await findMenuItem.click();

  await expect(findTab(mainPage)).toBeVisible({ timeout: 15_000 });
  const frame = await resolveWebViewFrame(
    mainPage.locator('iframe[title="Find"]'),
    "The Find web view's iframe",
  );
  await expect(frame.locator('#search-term')).toBeVisible({ timeout: 30_000 });
  return frame;
}

/**
 * Close the Find panel, so the next test opens a fresh one rather than inheriting this test's
 * search term, replace term, mode and filters.
 *
 * The app is worker-scoped, so without this every later test in the file would start from whatever
 * state the previous one left — the failure mode that made the old combined suite
 * non-deterministic.
 */
async function closeFindPanel(mainPage: Page): Promise<void> {
  const tab = findTab(mainPage);
  await expect(tab).toBeVisible({ timeout: 5_000 });
  // dispatchEvent rather than click: on a crowded Power-mode tab strip the close button can sit
  // outside the visible area, where a real click would miss.
  await tab.locator('.dock-tab-close-btn').dispatchEvent('click');
  await expect(tab).not.toBeVisible({ timeout: 10_000 });
}

/** Switch the panel from Find to Replace. The ToggleGroup renders its items as `role="radio"`. */
async function switchToReplaceMode(frame: Frame): Promise<void> {
  await frame.getByRole('radio', { name: /^replace$/i }).click();
  await expect(frame.locator('#replace-term')).toBeVisible({ timeout: 5_000 });
}

/**
 * How long the Find panel waits after the last keystroke before writing the term to history
 * (`HISTORY_DEBOUNCE_DELAY_MS` in `find.web-view.tsx`). The close-path test below must complete its
 * setup within this, or the inactivity write beats the close and the close goes untested.
 */
const HISTORY_INACTIVITY_DEBOUNCE_MS = 5_000;

/** Open the recent searches history dropdown. */
async function openHistoryDropdown(frame: Frame): Promise<void> {
  const button = frame.getByRole('button', { name: /show recent searches/i });
  await expect(button).toBeVisible({ timeout: 5_000 });
  await button.click();
}

/** Open the filters dropdown (the "Toggle filters" button). */
async function openFiltersPanel(frame: Frame): Promise<void> {
  const filtersBtn = frame.getByRole('button', { name: /toggle filters/i });
  await expect(filtersBtn).toBeVisible({ timeout: 5_000 });
  await filtersBtn.click();
}

/** The header's Replace action button — `.first()` because result cards render one each too. */
function headerReplaceButton(frame: Frame): Locator {
  return frame.getByRole('button', { name: /^replace$/i }).first();
}

/**
 * Open Find, search, switch to Replace and fill the replacement, then wait for results.
 *
 * Enter is pressed rather than waiting on the 500 ms input debounce, so the search starts at a
 * point the test controls.
 */
async function setupReplaceMode(
  mainPage: Page,
  searchTerm = REPLACE_SEARCH_TERM,
  replaceTerm = 'replaced',
): Promise<Frame> {
  const frame = await openFindPanel(mainPage);

  await frame.locator('#search-term').fill(searchTerm);
  await frame.locator('#search-term').press('Enter');
  await switchToReplaceMode(frame);
  await frame.locator('#replace-term').fill(replaceTerm);

  await expect(firstResultCard(frame)).toBeVisible({ timeout: SEARCH_TIMEOUT_MS });
  return frame;
}

// ---------------------------------------------------------------------------
// Worker-level setup
// ---------------------------------------------------------------------------

/**
 * Open a scripture editor before any test runs.
 *
 * Required, not merely convenient: every test here reaches Find through the editor's hamburger
 * menu, and in Power mode nothing is seeded into the layout — the app starts on the Home tab with
 * no editor open at all. Without this the whole suite fails identically at "Scripture editor not
 * found: no Project button visible", which says nothing about Replace.
 */
test.beforeAll(async ({ electronApp }) => {
  // App start plus the project-lookup poll below; a retried worker restarts Electron from scratch.
  test.setTimeout(240_000);

  const page = await electronApp.firstWindow({ timeout: PROCESS_READY_TIMEOUT });
  await waitForAppReady(page);

  // `getMetadataForAllProjects` only retries internally during the process's first 30 s, and
  // `waitForAppReady` can eat that window on a slow machine — after which it returns an empty
  // array immediately rather than waiting. Poll here instead of trusting a single call.
  //
  // Poll for the seeded copy specifically, never merely for a non-empty list: projects register one
  // at a time, and a non-scripture project (SDBG) is routinely visible before testWEB is, so a poll
  // that stops at the first project returns a list the strict lookup below then rejects.
  //
  // The seeded, editable WEB copy specifically. Replace WRITES to the project, so falling back to
  // whatever project happened to be available could edit something this suite does not own.
  const projects = await waitForProjects(page, (candidate) => candidate.id === WEB_COPY_PROJECT_ID);
  const project = projects.find((candidate) => candidate.id === WEB_COPY_PROJECT_ID);

  if (!project) {
    throw new Error(
      `The seeded testWEB copy (${WEB_COPY_PROJECT_ID}) was not available after 90 s. These tests ` +
        `perform real replace operations, so they will not fall back to another project. Found: ` +
        `${projects.map((candidate) => candidate.id).join(', ') || '(none)'}`,
    );
  }

  await openScriptureEditor(project.id);
  // Confirms the editor is actually mounted and its hamburger reachable, which is what every test
  // here depends on.
  await findScriptureEditorFrame(page);
});

// Top-level (not inside any describe below) so it covers every test in the file: the Electron app
// is worker-scoped and shared across all of them, so a test that throws before its own trailing
// closeFindPanel() leaves the panel open for whichever test runs next — a failure in one test
// reading as an unrelated failure in another. Cannot just call closeFindPanel() again — it asserts
// the tab is visible first and would itself throw on the (overwhelmingly common) case where the
// test already closed it cleanly. isVisible() is a non-throwing snapshot, safe either way.
test.afterEach(async ({ mainPage }) => {
  if (await findTab(mainPage).isVisible()) await closeFindPanel(mainPage);
});

// ---------------------------------------------------------------------------
// Tests: the Replace surface exists in Power mode
// ---------------------------------------------------------------------------

test.describe('Replace mode', () => {
  // openFindPanel can take ~90 s on a cold worker before a search even starts.
  test.describe.configure({ timeout: 300_000 });

  test('shows the replace input and controls when switching to Replace mode', async ({
    mainPage,
  }) => {
    const frame = await openFindPanel(mainPage);

    // The toggle itself is the thing Simple mode removes, so assert it is present before using it.
    await expect(frame.getByRole('radio', { name: /^replace$/i })).toBeVisible({ timeout: 5_000 });
    await switchToReplaceMode(frame);

    await expect(frame.locator('#replace-term')).toBeVisible();
    await expect(headerReplaceButton(frame)).toBeVisible();
    // Replace All is switched off (IS_REPLACE_ALL_ENABLED in replace-all-enabled.const.ts) because
    // it cannot be undone.
    await expect(frame.getByRole('button', { name: /^replace all$/i })).toHaveCount(0);

    await closeFindPanel(mainPage);
  });
});

// ---------------------------------------------------------------------------
// Tests: Preserve Case
// ---------------------------------------------------------------------------

test.describe('Preserve Case', () => {
  test.describe.configure({ timeout: 300_000 });

  test('displays the Preserve Case checkbox in Replace mode', async ({ mainPage }) => {
    const frame = await openFindPanel(mainPage);
    await switchToReplaceMode(frame);

    await expect(frame.locator('#preserve-case')).toBeVisible({ timeout: 5_000 });
    await expect(frame.getByText(/preserve case/i)).toBeVisible();

    await closeFindPanel(mainPage);
  });

  test('keeps results visible while Preserve Case is toggled on and off', async ({ mainPage }) => {
    const frame = await setupReplaceMode(mainPage, PRESERVE_CASE_TERM, 'a');

    const preserveCase = frame.locator('#preserve-case');
    if (!(await preserveCase.isChecked())) await preserveCase.click();
    await expect(preserveCase).toBeChecked();
    await expect(firstResultCard(frame)).toBeVisible({ timeout: 20_000 });

    await preserveCase.click();
    await expect(preserveCase).not.toBeChecked();
    await expect(firstResultCard(frame)).toBeVisible({ timeout: 20_000 });

    await closeFindPanel(mainPage);
  });

  test('replaces with Preserve Case enabled', async ({ mainPage }) => {
    const frame = await setupReplaceMode(mainPage, PRESERVE_CASE_TERM, 'a');

    const preserveCase = frame.locator('#preserve-case');
    if (!(await preserveCase.isChecked())) await preserveCase.click();
    await expect(preserveCase).toBeChecked();

    await firstResultCard(frame).click();
    const replaceBtn = headerReplaceButton(frame);
    await expect(replaceBtn).toBeEnabled({ timeout: 5_000 });
    await replaceBtn.click();

    // The toast, not the per-card "Replaced" badge: the badge is cleared as soon as the
    // post-replace re-search starts, while the toast persists for several seconds.
    await expect(frame.getByText(/replaced 1 occurrence/i).first()).toBeVisible({
      timeout: 10_000,
    });

    await closeFindPanel(mainPage);
  });
});

// ---------------------------------------------------------------------------
// Tests: Replace operations
// ---------------------------------------------------------------------------

test.describe('Replace operations', () => {
  test.describe.configure({ timeout: 300_000 });

  test('replaces the focused result when Enter is pressed on its card', async ({ mainPage }) => {
    const frame = await setupReplaceMode(mainPage);

    await firstResultCard(frame).click();
    const selectedCard = frame.locator('[role="button"][aria-pressed="true"]').first();
    await expect(selectedCard).toBeVisible({ timeout: 5_000 });
    await selectedCard.press('Enter');

    await expect(frame.getByText(/replaced 1 occurrence/i).first()).toBeVisible({
      timeout: 10_000,
    });

    await closeFindPanel(mainPage);
  });

  test('replaces the focused result from the header Replace button', async ({ mainPage }) => {
    const frame = await setupReplaceMode(mainPage);

    await firstResultCard(frame).click();
    const replaceBtn = headerReplaceButton(frame);
    await expect(replaceBtn).toBeEnabled({ timeout: 5_000 });
    await replaceBtn.click();

    await expect(frame.getByText(/replaced 1 occurrence/i).first()).toBeVisible({
      timeout: 10_000,
    });

    await closeFindPanel(mainPage);
  });

  test('replaces from the Replace button inside a result card', async ({ mainPage }) => {
    const frame = await setupReplaceMode(mainPage);

    const card = firstResultCard(frame);
    await card.click();

    const cardReplaceBtn = card.getByRole('button', { name: /^replace$/i });
    await expect(cardReplaceBtn).toBeVisible({ timeout: 5_000 });
    await cardReplaceBtn.click();

    await expect(frame.getByText(/replaced 1 occurrence/i).first()).toBeVisible({
      timeout: 10_000,
    });

    await closeFindPanel(mainPage);
  });

  test('replaces a result found by a regex search', async ({ mainPage }) => {
    const frame = await openFindPanel(mainPage);

    // Regex has to be enabled BEFORE searching, so the search itself runs as a pattern.
    await openFiltersPanel(frame);
    const regexCheckbox = frame.locator('#allowRegex');
    await expect(regexCheckbox).toBeVisible({ timeout: 5_000 });
    if (!(await regexCheckbox.isChecked())) await regexCheckbox.click();
    await expect(regexCheckbox).toBeChecked();
    await regexCheckbox.press('Escape');
    // Wait for the panel to finish closing before typing. Closing it from the keyboard hands focus
    // back to the filters button when the exit animation ends; typing before then has that focus
    // move land after the fill, which steals focus from the search box and opens the button's
    // tooltip over the Find/Replace toggle, where it swallows the click below.
    await expect(regexCheckbox).not.toBeVisible({ timeout: 5_000 });

    await frame.locator('#search-term').fill(REPLACE_SEARCH_TERM);
    await frame.locator('#search-term').press('Enter');
    await switchToReplaceMode(frame);
    await frame.locator('#replace-term').fill('spoke');

    await expect(firstResultCard(frame)).toBeVisible({ timeout: SEARCH_TIMEOUT_MS });

    await firstResultCard(frame).click();
    const replaceBtn = headerReplaceButton(frame);
    await expect(replaceBtn).toBeEnabled({ timeout: 5_000 });
    await replaceBtn.click();

    await expect(frame.getByText(/replaced 1 occurrence/i).first()).toBeVisible({
      timeout: 10_000,
    });

    await closeFindPanel(mainPage);
  });

  // Last on purpose: Replace All consumes the remaining occurrences of REPLACE_SEARCH_TERM in the
  // seeded project, so the single-result tests above would have nothing left to act on. The seeded
  // copy is rebuilt per worker run, so this does not leak into the next run.
  //
  // The assertion below requires the PLURAL toast. A single replacement renders a different string
  // ("Replaced 1 occurrence") from a multiple one ("Replaced {count} occurrences"), so demanding
  // the plural is what makes a Replace All that acted on the focused result alone fail here.
  //
  // Skipped while Find hides Replace All (IS_REPLACE_ALL_ENABLED in replace-all-enabled.const.ts);
  // un-skip it when that switch is turned back on.
  test.skip(
    'replaces every visible result from Replace All',
    {
      annotation: {
        type: 'skip',
        description: 'Find hides Replace All while IS_REPLACE_ALL_ENABLED is false',
      },
    },
    async ({ mainPage }) => {
      const frame = await openFindPanel(mainPage);

      // Baseline occurrences of the replacement word already in the project: the three single-replace
      // tests above each wrote one, using the same default replacement term as this test, so counting
      // "replaced" after this test's own Replace All would double-count theirs (running this test
      // alone, with those three skipped, the baseline is legitimately 0). Read the total from the
      // status-bar message, not the "N of M" counter above the results list: that counter tracks only
      // the loaded batch (capped at RESULTS_BATCH_SIZE, 100 — see find.web-view.tsx) and freezes at
      // "1 of 100" once REPLACE_SEARCH_TERM's several hundred real matches push the true total past
      // it, while the status-bar total comes straight from the find job's own count.
      await frame.locator('#search-term').fill('replaced');
      await frame.locator('#search-term').press('Enter');
      const baselineText = await waitForSearchToSettle(frame);
      expect(baselineText).toMatch(/^(no results found|\d+ results)$/i);
      const baselineCount = /no results found/i.test(baselineText)
        ? 0
        : Number(baselineText.match(/(\d+) results$/)?.[1]);
      expect(Number.isNaN(baselineCount)).toBe(false);

      await frame.locator('#search-term').fill(REPLACE_SEARCH_TERM);
      await frame.locator('#search-term').press('Enter');
      await switchToReplaceMode(frame);
      await frame.locator('#replace-term').fill('replaced');
      await expect(firstResultCard(frame)).toBeVisible({ timeout: SEARCH_TIMEOUT_MS });

      const replaceAllBtn = frame.getByRole('button', { name: /^replace all$/i });
      await expect(replaceAllBtn).toBeEnabled({ timeout: 5_000 });
      await replaceAllBtn.click();

      const toast = frame.getByText(/replaced \d+ occurrences/i).first();
      await expect(toast).toBeVisible({ timeout: 10_000 });
      const toastCount = Number((await toast.textContent())?.match(/(\d+)/)?.[1]);
      expect(toastCount).toBeGreaterThan(0);

      // The toast's count is computed client-side from the FIND results loaded before the replace,
      // not from what replace() (a Promise<void>) actually wrote. Confirm it against the project
      // itself: a fresh Find for the old term must come back empty, and a fresh Find for the
      // replacement term must report exactly the baseline plus what the toast claimed — proving the
      // write landed rather than merely that the toast fired.
      await frame.locator('#search-term').fill(REPLACE_SEARCH_TERM);
      await frame.locator('#search-term').press('Enter');
      await expect(frame.getByText(/no results found/i)).toBeVisible({
        timeout: SEARCH_TIMEOUT_MS,
      });

      await frame.locator('#search-term').fill('replaced');
      await frame.locator('#search-term').press('Enter');
      await expect(resultsMessage(frame)).toHaveText(
        new RegExp(`^${baselineCount + toastCount} results$`),
        { timeout: SEARCH_TIMEOUT_MS },
      );

      await closeFindPanel(mainPage);
    },
  );
});

// ---------------------------------------------------------------------------
// Tests: Search history on close
//
// This lives here rather than in find.spec.ts because it needs the panel to be closed, and
// find.spec.ts's per-test entry point keeps it open for the next test.
// ---------------------------------------------------------------------------

test.describe('Search history on close', () => {
  test('adds the search term to history when the Find panel is closed', async ({ mainPage }) => {
    const frame = await openFindPanel(mainPage);

    const term = `histtest-unmount-${Date.now()}`;
    await frame.locator('#search-term').fill(term);
    const filledAt = Date.now();

    // Positive control. Neither of the other two routes into history can have fired: Enter was
    // never pressed and the inactivity debounce has not elapsed. So if the term were already
    // here, the assertion after the close would pass without the close doing anything. Read from
    // the store rather than the history dropdown: opening the dropdown is a click into the web
    // view, which can take most of the debounce on its own (see `resolveWebViewFrame`).
    expect(await getFindHistory(WEB_COPY_PROJECT_ID)).not.toContain(term);

    await closeFindPanel(mainPage);

    // The panel also writes to history after a period of inactivity, and that write dedups against
    // the one the close performs. So if the term reaches the debounce before the panel is actually
    // gone, the close becomes a no-op and this test would pass even with the close-path write
    // deleted — the exact regression it exists to catch. The measurement has to span the close
    // itself, not just the setup before it: the unmount is the event that must win, and
    // `closeFindPanel` returns only once the tab has gone, so by here the race is decided.
    expect(Date.now() - filledAt).toBeLessThan(HISTORY_INACTIVITY_DEBOUNCE_MS);

    const reopened = await openFindPanel(mainPage);
    await openHistoryDropdown(reopened);
    await expect(reopened.getByRole('menuitem', { name: term })).toBeVisible({ timeout: 5_000 });
  });
});
