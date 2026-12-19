/**
 * The X button of the Enhanced Resources "Getting started" guide: it is named by the guide's
 * localized close label, shows that label as a tooltip on hover but not when the guide opens, and
 * closes the guide.
 *
 * The guide shows by itself the first time an Enhanced Resource opens in a session, before any
 * resource data loads, so it needs no Marble resource. Every other Enhanced Resources dialog (the
 * article, media and semantic-domain viewers, the copyright notice) opens from resource content,
 * and no Marble resource is available to the isolated suite. The menu item that opens an Enhanced
 * Resource is hidden in both interface modes, so the web view is opened by command.
 *
 * The web view waits up to 30 seconds for Marble data before it shows its empty state (see
 * `useEnhancedResourcesProxy`), so the guide appears only after that wait.
 *
 * Run: `npm run test:e2e:isolated dialog-close-button`.
 */
import { test, expect } from '../../../fixtures/isolated.fixture';
import { resolveWebViewFrame } from '../../../fixtures/helpers';
import {
  sendPapiCommandWhenRegistered,
  waitForHomeTab,
} from '../../../fixtures/scripture-editor-helpers';
import { expectCloseButtonNamedWithTooltip } from './dialog-close-button.page';

test.use({
  interfaceMode: 'power',
  electronLaunchOptions: { isolatedProjectRoot: true },
  // The guide shows by itself only while this is on, and a developer may have turned it off.
  seedSettings: { 'platformEnhancedResources.showMarbleGuide': true },
});

/** `%enhancedResources_marbleGuide_title%` in English. */
const GUIDE_TITLE = 'Getting started in enhanced resources';

/** `%enhancedResources_marbleGuide_close%` in English. */
const CLOSE_LABEL = 'Close';

test.describe('Dialog close button in Enhanced Resources', () => {
  test('the Getting started guide closes from a named X button with a tooltip', async ({
    mainPage,
  }) => {
    // Heavy isolated test (own Electron instance, plus the web view's wait for Marble data).
    test.slow();

    await waitForHomeTab(mainPage);
    const enhancedResourceId = await sendPapiCommandWhenRegistered(
      'platformEnhancedResources.openEnhancedResource',
    );
    if (typeof enhancedResourceId !== 'string')
      throw new Error('platformEnhancedResources.openEnhancedResource returned no web view id');
    const enhancedResourceFrame = await resolveWebViewFrame(
      mainPage.locator(`iframe[data-web-view-id="${enhancedResourceId}"]`),
      'Enhanced Resource',
    );

    const guide = enhancedResourceFrame.getByRole('dialog', { name: GUIDE_TITLE });
    await expect(guide).toBeVisible({ timeout: 90_000 });

    await expectCloseButtonNamedWithTooltip(enhancedResourceFrame, guide, CLOSE_LABEL);
  });
});
