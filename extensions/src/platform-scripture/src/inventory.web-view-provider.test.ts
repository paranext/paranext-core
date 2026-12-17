// @vitest-environment jsdom
import type { SavedWebViewDefinition } from '@papi/core';
import { expect, it, vi } from 'vitest';

vi.mock('@papi/backend', () => ({
  default: {
    localization: { getLocalizedProjectTitle: vi.fn().mockResolvedValue('Inventory: WEB') },
  },
}));

const { default: papi } = await import('@papi/backend');
const { InventoryWebViewProvider } = await import('./inventory.web-view-provider');

it.each([
  ['platformScripture.characterInventory', '%webView_characterInventory_title%'],
  ['platformScripture.repeatedWordsInventory', '%webView_repeatedWordsInventory_title%'],
  ['platformScripture.markersInventory', '%webView_markersInventory_title%'],
  ['platformScripture.punctuationInventory', '%webView_punctuationInventory_title%'],
] as const)(
  'titles a %s tab for its project, passing the saved web view as the fallback',
  async (webViewType, localizeKey) => {
    const savedWebView: SavedWebViewDefinition = {
      id: 'wv-1',
      webViewType,
      projectId: 'project-1',
    };

    const result = await new InventoryWebViewProvider(webViewType).getWebView(savedWebView, {
      projectId: undefined,
    });

    expect(result?.title).toBe('Inventory: WEB');
    expect(papi.localization.getLocalizedProjectTitle).toHaveBeenCalledWith({
      localizeKey,
      projectId: 'project-1',
      savedWebView,
    });
  },
);
