import papi from '@papi/backend';
import {
  GetWebViewOptions,
  IWebViewProvider,
  SavedWebViewDefinition,
  WebViewDefinition,
} from '@papi/core';
import { formatReplacementString } from 'platform-bible-utils';
import { INVENTORY_TITLE_KEYS, InventoryWebViewType } from './inventory.model';
import inventoryWebView from './inventory.web-view?inline';
import inventoryWebViewStyles from './inventory.web-view.scss?inline';

export interface InventoryWebViewOptions extends GetWebViewOptions {
  projectId: string | undefined;
}

export class InventoryWebViewProvider implements IWebViewProvider {
  constructor(public webViewType: InventoryWebViewType) {}

  async getWebView(
    savedWebView: SavedWebViewDefinition,
    getWebViewOptions: InventoryWebViewOptions,
  ): Promise<WebViewDefinition | undefined> {
    if (savedWebView.webViewType !== this.webViewType)
      throw new Error(
        `${this.webViewType} provider received request to provide a ${savedWebView.webViewType} web view`,
      );

    // We know that the projectId (if present in the state) will be a string.
    const projectId = getWebViewOptions.projectId || savedWebView.projectId || undefined;

    const localizeKey = INVENTORY_TITLE_KEYS[this.webViewType];
    const title = projectId
      ? await papi.localization.getLocalizedProjectTitle({
          localizeKey,
          projectId,
          savedWebView,
        })
      : formatReplacementString(await papi.localization.getLocalizedString({ localizeKey }), {
          projectName: '',
        });

    return {
      ...savedWebView,
      title,
      projectId,
      content: inventoryWebView,
      styles: inventoryWebViewStyles,
      state: {
        ...savedWebView.state,
        webViewType: this.webViewType,
      },
      shouldShowToolbar: true,
    };
  }
}

export default InventoryWebViewProvider;
