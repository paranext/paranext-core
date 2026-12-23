/**
 * Glossary markers in Simple mode's two marker menus: the inline menu on `\` and the character
 * marker bar beside the text. Each inserts `\w` around the selected word, and the bar can add `\nd`
 * over a glossary word without losing its attributes.
 *
 * Also types the reference formats `Jonah 1.3` and `Jonah 1 2` into the toolbar's reference
 * control.
 *
 * Jonah 1 verse 2 holds "that great city" (`c-sharp/assets/WEB/32JONengWEBUS.SFM`).
 *
 * One test(): the isolated fixture starts a new app for every test(). Run: `npm run
 * test:e2e:isolated scripture-editor`.
 */
import { Frame, Page } from '@playwright/test';
import { test, expect } from '../../../fixtures/isolated.fixture';
import { waitForAppReady } from '../../../fixtures/helpers';
import { selectInEditor } from '../../../fixtures/no-unasked-edits.body';
import {
  getEditorFrame,
  getSampleProjectChapterUsfm,
  makeSampleProjectEditable,
  navigateToolbarBcv,
  openEditableScriptureEditorForProject,
  rewriteSampleProjectChapterUsfm,
  SAMPLE_WEB_PROJECT_ID,
} from '../../../fixtures/scripture-editor-helpers';

const JONAH_1 = { book: 'JON', chapterNum: 1, verseNum: 1 };

test.use({
  interfaceMode: 'simple',
  // Past first run, so Simple mode starts in the app rather than the setup wizard.
  seedSettings: { 'platform.firstRunComplete': true },
  electronLaunchOptions: { isolatedProjectRoot: true },
});

/** Picks `marker` from the character marker bar for the current selection. */
async function pickFromBar(mainPage: Page, editorFrame: Frame, marker: string): Promise<void> {
  await editorFrame.getByTestId('character-marker-bar-container').getByRole('button').click();
  const menu = editorFrame.locator('[data-slot="popover-content"]');
  await expect(menu).toBeVisible();
  await mainPage.keyboard.type(marker);
  const row = menu.locator('[cmdk-item]').filter({ hasText: new RegExp(`^${marker}[A-Z]`) });
  await expect(row).not.toHaveAttribute('data-disabled', 'true');
  await row.click();
  await expect(menu).toBeHidden();
}

/** Waits for the saved text of Jonah 1 to match `pattern`. */
async function expectSaved(pattern: RegExp): Promise<void> {
  await expect
    .poll(() => getSampleProjectChapterUsfm(JONAH_1), { timeout: 30_000 })
    .toMatch(pattern);
}

test('glossary markers and Paratext 9 reference formats work in Simple mode', async ({
  mainPage,
}) => {
  test.slow();

  await waitForAppReady(mainPage);
  await makeSampleProjectEditable();
  // Before the editor opens, so it loads the glossary word with its attribute
  await rewriteSampleProjectChapterUsfm(JONAH_1, (usfm) =>
    usfm.replace('go to Nineveh', 'go to \\w Nineveh|lemma="big"\\w*'),
  );
  await expectSaved(/\\w Nineveh\|lemma="big"\\w\*/);
  const editorId = await openEditableScriptureEditorForProject(mainPage, SAMPLE_WEB_PROJECT_ID);
  const editorFrame = await getEditorFrame(mainPage, editorId);
  await navigateToolbarBcv(mainPage, 'Jonah 1:1');
  const input = editorFrame.locator('.editor-input').first();
  await expect(input).toContainText('word came to Jonah', { timeout: 60_000 });

  await test.step('a period or a space between chapter and verse goes to that verse', async () => {
    const trigger = mainPage.locator('button[aria-label="book-chapter-trigger"]').first();
    await navigateToolbarBcv(mainPage, 'Jonah 1.3', 'Jonah 1:3');
    await expect(trigger).toContainText('1:3');
    await navigateToolbarBcv(mainPage, 'Jonah 1 2', 'Jonah 1:2');
    await expect(trigger).toContainText('1:2');
  });

  await test.step('the inline menu marks the selected word', async () => {
    await selectInEditor(input, 'that |great city', 'that great| city');
    await mainPage.keyboard.press('\\');
    const search = editorFrame.locator('.marker-menu-search');
    await expect(search).toBeVisible({ timeout: 15_000 });
    await mainPage.keyboard.type('w');
    await mainPage.keyboard.press('Enter');
    await expect(search).toBeHidden();
    await expectSaved(/that \\w great\\w\* city/);
  });

  await test.step('the character marker bar marks the selected word', async () => {
    await selectInEditor(input, ' |city', ' city|');
    await pickFromBar(mainPage, editorFrame, 'w');
    await expectSaved(/\\w city\\w\*/);
  });

  await test.step('another marker can be added over a glossary word, keeping its attributes', async () => {
    await selectInEditor(input, '|Nineveh', 'Nineveh|');
    await pickFromBar(mainPage, editorFrame, 'nd');
    // `lemma` is the default attribute of `\w`, so it is saved without its name
    await expectSaved(/\\w \\\+nd Nineveh\\\+nd\*\|big\\w\*/);
  });

  await test.step('removing a marker from a glossary word keeps the glossary link', async () => {
    await selectInEditor(input, '|Nineveh', 'Nineveh|');
    await editorFrame.getByTestId('character-marker-bar-container').getByRole('button').click();
    // The remove row comes first
    await editorFrame.locator('[data-slot="popover-content"] [cmdk-item]').first().click();
    await expectSaved(/go to \\w Nineveh\|big\\w\*/);
  });

  await test.step('a glossary word can be marked inside another marker', async () => {
    await selectInEditor(input, '|wickedness', 'wickedness|');
    await pickFromBar(mainPage, editorFrame, 'nd');
    await expectSaved(/\\nd wickedness\\nd\*/);
    await selectInEditor(input, '|wickedness', 'wickedness|');
    await pickFromBar(mainPage, editorFrame, 'w');
    await expectSaved(/\\nd \\\+w wickedness\\\+w\*\\nd\*/);
  });
});
