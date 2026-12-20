import type { LocalizeKey } from 'platform-bible-utils';

/**
 * Each inventory web view type's tab title key, shared by its `InventoryWebViewProvider` (which
 * titles the tab on open) and the web view (which keeps the title current), so both give the title
 * the same shape.
 */
export const INVENTORY_TITLE_KEYS = {
  'platformScripture.characterInventory': '%webView_characterInventory_title%',
  'platformScripture.repeatedWordsInventory': '%webView_repeatedWordsInventory_title%',
  'platformScripture.markersInventory': '%webView_markersInventory_title%',
  'platformScripture.punctuationInventory': '%webView_punctuationInventory_title%',
} as const satisfies Record<string, LocalizeKey>;

/** The web view type of one of the inventories */
export type InventoryWebViewType = keyof typeof INVENTORY_TITLE_KEYS;
