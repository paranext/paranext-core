/**
 * The Scripture editor's hamburger menu gates its Insert items declaratively on context keys: the
 * footnote, endnote and cross-reference items are disabled (not hidden) while the project is
 * read-only, and stay disabled in a tab opened read-only even once the project becomes editable
 * (the tab's read-only state is fixed when it opens). Insert comment stays enabled throughout,
 * since it depends on the comment permission rather than editability. "Show footnotes" is a
 * checkbox item whose checkmark follows the footnotes pane's visibility. A tab opened while the
 * project is editable follows the project's live editable state: once the project becomes
 * read-only, its Insert items are disabled the next time its menu opens.
 *
 * An open tab menu keeps the state it opened with — the overlay draws the menu once, and a change
 * shows the next time it opens (`adr-tab-menus-open-in-the-overlay`) — so every check here reopens
 * the menu. Whether an open menu should update in place is an open UX question (PT-5037).
 *
 * The sample WEB project ships `<Editable>F</Editable>`, so the editor starts read-only. No e2e
 * fixture is a published resource, so the Comments item's resource gating is covered by the C# unit
 * tests rather than here.
 *
 * ONE test() per spec file (isolated-fixture constraint — see
 * scripture-editor/standard-default-power-mode.spec.ts). Run: `npm run test:e2e:isolated
 * tests/isolated/dynamic-menus/`.
 */
import type { Locator } from '@playwright/test';
import { test, expect } from '../../../fixtures/isolated.fixture';
import { tabButton } from '../../../fixtures/dock-tab-helpers';
import { getWebViewTabMenu, openWebViewTabMenu } from '../../../fixtures/helpers';
import {
  EDITOR_HAMBURGER_SELECTOR,
  getEditorFrame,
  makeSampleProjectEditable,
  makeSampleProjectReadOnly,
  openEditableScriptureEditorForProject,
  SAMPLE_WEB_PROJECT_ID,
  waitForHomeTab,
} from '../../../fixtures/scripture-editor-helpers';

test.use({
  interfaceMode: 'power',
  electronLaunchOptions: { isolatedProjectRoot: true },
});

/** Gated on the project being editable. */
const INSERT_NOTE_ITEM_NAMES = ['Insert footnote', 'Insert endnote', 'Insert cross-reference'];

/** Gated on the user's comment permission, not on the project being editable. */
const INSERT_COMMENT_ITEM_NAME = 'Insert comment';

test.describe('Dynamic menu items', () => {
  test('Insert items stay disabled in a tab opened read-only, follow the project in a tab opened editable, and Show footnotes shows its checkmark', async ({
    mainPage,
  }) => {
    // Heavy isolated test (own Electron instance, backend-readiness gates, several menu opens).
    test.slow();

    await waitForHomeTab(mainPage);
    // The fixture id is lower case while context keys use the canonical upper-case id, so opening
    // with it as-is also covers the menu's project id normalization.
    const editorId = await openEditableScriptureEditorForProject(mainPage, SAMPLE_WEB_PROJECT_ID);
    const editorFrame = await getEditorFrame(mainPage, editorId);
    await editorFrame.locator('.editor-container').first().waitFor({ timeout: 60_000 });

    const hamburger = editorFrame.locator(EDITOR_HAMBURGER_SELECTOR);
    // The tab menu renders in the main window's document, not in the editor's iframe.
    const tabMenu = getWebViewTabMenu(mainPage);
    const openMenuFrom = async (trigger: Locator) => {
      await expect(trigger).toBeVisible({ timeout: 15_000 });
      await openWebViewTabMenu(mainPage, trigger);
    };
    const openMenu = () => openMenuFrom(hamburger);
    const closeMenu = async () => {
      await mainPage.keyboard.press('Escape');
      await expect(tabMenu).toHaveCount(0, { timeout: 5_000 });
    };
    // The accessible name is the label followed by its keyboard shortcut hint, so match the start.
    const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const insertItem = (name: string) =>
      tabMenu.getByRole('menuitem', { name: new RegExp(`^${escapeRegExp(name)}(\\s|$)`) });

    await test.step('Insert items are disabled, not hidden, in a read-only project', async () => {
      await openMenu();
      // Comments stay available in a read-only project. This check retries until the C# process
      // has published `canCreateComments`, so it runs first: the disabled assertions below prove
      // nothing until the project's keys have arrived.
      await expect(insertItem(INSERT_COMMENT_ITEM_NAME)).toBeVisible({ timeout: 10_000 });
      await expect(insertItem(INSERT_COMMENT_ITEM_NAME)).not.toHaveAttribute(
        'aria-disabled',
        'true',
      );
      await Promise.all(
        INSERT_NOTE_ITEM_NAMES.map(async (name) => {
          await expect(insertItem(name)).toBeVisible({ timeout: 10_000 });
          await expect(insertItem(name)).toHaveAttribute('aria-disabled', 'true');
        }),
      );
      await closeMenu();
    });

    const { editableTabId, editableTabHamburger } =
      await test.step('Insert items stay disabled in the read-only tab once the project becomes editable', async () => {
        await makeSampleProjectEditable();
        // Positive control: a tab opened after the change is an editable editor, and its Insert items
        // enable once the project's editable key has arrived (an absent key evaluates as not
        // editable, so "enabled" cannot show early). Only then does the first tab's disabled state
        // show that its own read-only state is what holds it. The evidence is indirect: the two tabs
        // receive the key through separate subscriptions.
        const secondEditorId = await openEditableScriptureEditorForProject(
          mainPage,
          SAMPLE_WEB_PROJECT_ID,
        );
        expect(secondEditorId).not.toBe(editorId);
        const secondFrame = await getEditorFrame(mainPage, secondEditorId);
        await secondFrame.locator('.editor-container').first().waitFor({ timeout: 60_000 });
        const secondHamburger = secondFrame.locator(EDITOR_HAMBURGER_SELECTOR);
        const secondFootnoteItem = tabMenu.getByRole('menuitem', {
          name: /^Insert footnote(\s|$)/,
        });
        await expect
          .poll(
            async () => {
              try {
                await openMenuFrom(secondHamburger);
                return await secondFootnoteItem.getAttribute('aria-disabled');
              } finally {
                await mainPage.keyboard.press('Escape');
                await expect(tabMenu).toHaveCount(0, { timeout: 5_000 });
              }
            },
            { timeout: 30_000 },
          )
          .not.toBe('true');

        await tabButton(mainPage, editorId).click();
        await openMenu();
        await Promise.all(
          INSERT_NOTE_ITEM_NAMES.map((name) =>
            expect(insertItem(name)).toHaveAttribute('aria-disabled', 'true'),
          ),
        );
        await closeMenu();
        return { editableTabId: secondEditorId, editableTabHamburger: secondHamburger };
      });

    await test.step('Show footnotes flips its checkmark when toggled', async () => {
      const showFootnotes = () =>
        tabMenu.getByRole('menuitemcheckbox', { name: /Show footnotes/i });
      await openMenu();
      await expect(showFootnotes()).toBeVisible({ timeout: 10_000 });
      const before = await showFootnotes().getAttribute('aria-checked');
      expect(['true', 'false']).toContain(before);
      await showFootnotes().click();

      await expect
        .poll(
          async () => {
            try {
              await openMenu();
              return await showFootnotes().getAttribute('aria-checked');
            } finally {
              await closeMenu();
            }
          },
          { timeout: 20_000 },
        )
        .toBe(before === 'true' ? 'false' : 'true');
    });

    // Last: it switches to the second tab and leaves the project read-only.
    await test.step("An editable tab's Insert items disable on the next open once the project becomes read-only", async () => {
      await tabButton(mainPage, editableTabId).click();
      await makeSampleProjectReadOnly();
      // Reopened until the project's editable key has arrived: the menu shows the state it opened
      // with, so a single reopen could still catch the old, enabled state.
      await expect
        .poll(
          async () => {
            try {
              await openMenuFrom(editableTabHamburger);
              return await insertItem('Insert footnote').getAttribute('aria-disabled');
            } finally {
              await closeMenu();
            }
          },
          { timeout: 30_000 },
        )
        .toBe('true');
    });
  });
});
