/**
 * The X button of the Scripture tools' dialogs: it is named by the dialog's localized close label,
 * shows that label as a tooltip on hover but not when the dialog opens, and closes the dialog.
 * Covered here through two dialogs a user reaches from the sample WEB project:
 *
 * - Manage books' delete confirmation, which every Manage books prompt shares its close label with.
 *   Closing it from the X cancels the delete, so the book is still offered afterwards.
 * - The Markers Checklist's Marker Settings dialog. The editor menu hides the Markers Checklist item
 *   in both interface modes, so the checklist is opened by command; its Settings item is then
 *   picked from the checklist's own menu.
 *
 * The other Manage books prompts and the Greek Esther template picker need a second project (a
 * source or reference text) or an import from files, and the isolated project root holds only the
 * sample project.
 *
 * Run: `npm run test:e2e:isolated dialog-close-button`.
 */
import { test, expect } from '../../../fixtures/isolated.fixture';
import { closeDockTab } from '../../../fixtures/content-zoom-helpers';
import {
  openWebViewTabMenu,
  resolveWebViewFrame,
  waitForOpenWebViewIdByType,
} from '../../../fixtures/helpers';
import {
  EDITOR_HAMBURGER_SELECTOR,
  getEditorFrame,
  makeSampleProjectEditable,
  openEditableScriptureEditorForProject,
  SAMPLE_WEB_PROJECT_ID,
  sendPapiCommandWhenRegistered,
  waitForHomeTab,
} from '../../../fixtures/scripture-editor-helpers';
import { expectCloseButtonNamedWithTooltip } from './dialog-close-button.page';

test.use({
  // Manage books is offered in the editor menu in Power mode only.
  interfaceMode: 'power',
  electronLaunchOptions: { isolatedProjectRoot: true },
});

/**
 * `MANAGE_BOOKS_WEB_VIEW_TYPE` in
 * `extensions/src/platform-scripture/src/manage-books.web-view-provider.ts`.
 */
const MANAGE_BOOKS_WEB_VIEW_TYPE = 'platformScripture.manageBooks';

/** `%manageBooks_dialog_close%` and `%markersChecklist_settings_close%` in English. */
const CLOSE_LABEL = 'Close';

test.describe('Dialog close button in the Scripture tools', () => {
  test('the Manage books delete confirmation and Marker Settings close from a named X button with a tooltip', async ({
    mainPage,
  }) => {
    // Heavy isolated test (own Electron instance, backend-readiness gates, two tools opened).
    test.slow();

    await waitForHomeTab(mainPage);
    // The sample project ships read-only, which disables every Manage books section that changes
    // books, Delete included.
    await makeSampleProjectEditable();
    const editorId = await openEditableScriptureEditorForProject(mainPage, SAMPLE_WEB_PROJECT_ID);
    const editorFrame = await getEditorFrame(mainPage, editorId);
    await editorFrame.locator('.editor-container').first().waitFor({ timeout: 60_000 });

    await test.step('Manage books: the delete confirmation closes from its X without deleting', async () => {
      const editorMenu = await openWebViewTabMenu(
        mainPage,
        editorFrame.locator(EDITOR_HAMBURGER_SELECTOR),
      );
      await editorMenu.getByRole('menuitem', { name: /^Manage books/ }).click();

      const manageBooksId = await waitForOpenWebViewIdByType(mainPage, MANAGE_BOOKS_WEB_VIEW_TYPE);
      const manageBooksFrame = await resolveWebViewFrame(
        mainPage.locator(`iframe[data-web-view-id="${manageBooksId}"]`),
        'Manage books',
      );

      // Enabled once the dialog knows the project is editable.
      const deleteSection = manageBooksFrame.getByRole('button', {
        name: 'Delete books',
        exact: true,
      });
      await expect(deleteSection).toBeEnabled({ timeout: 60_000 });
      await deleteSection.click();

      const ruth = manageBooksFrame.getByRole('button', { name: 'Select Ruth', exact: true });
      await ruth.click();
      await manageBooksFrame.getByRole('button', { name: /^Delete 1 book from / }).click();

      const deletePrompt = manageBooksFrame.getByRole('alertdialog', {
        name: /^Delete books from /,
      });
      await expect(deletePrompt).toBeVisible({ timeout: 15_000 });

      await expectCloseButtonNamedWithTooltip(manageBooksFrame, deletePrompt, CLOSE_LABEL);

      // Closing from the X cancels: Ruth is still in the project, so still offered for deletion.
      await expect(ruth).toBeVisible();

      // Manage books opens as a float that would sit over the checklist the next step opens.
      await closeDockTab(mainPage, manageBooksId);
    });

    await test.step('Markers Checklist: Marker Settings closes from its X', async () => {
      const checklistId = await sendPapiCommandWhenRegistered(
        'platformScripture.openMarkersChecklist',
        editorId,
      );
      if (typeof checklistId !== 'string')
        throw new Error('platformScripture.openMarkersChecklist returned no web view id');
      const checklistFrame = await resolveWebViewFrame(
        mainPage.locator(`iframe[data-web-view-id="${checklistId}"]`),
        'Markers Checklist',
      );

      // The checklist's menu renders in the main window's document, like the editor's.
      const checklistMenu = await openWebViewTabMenu(
        mainPage,
        checklistFrame.locator(EDITOR_HAMBURGER_SELECTOR),
      );
      // Exact, so it cannot match the default "Project settings" item.
      await checklistMenu.getByRole('menuitem', { name: 'Settings', exact: true }).click();

      const markerSettings = checklistFrame.getByRole('dialog', { name: 'Marker Settings' });
      await expect(markerSettings).toBeVisible({ timeout: 15_000 });

      await expectCloseButtonNamedWithTooltip(checklistFrame, markerSettings, CLOSE_LABEL);
    });
  });
});
