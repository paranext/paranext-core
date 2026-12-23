// @vitest-environment jsdom
import '@testing-library/jest-dom';
import type { WebViewProps } from '@papi/core';
import { act, render, screen, within } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// The real Punctuation inventory reports both lists of one status change, which the web view must
// save as one change. The other web view tests stand in a hand-written table for it.

const { ITEMS, mockSetInventoryItemStatus, mockSendNotification, statusRead } = vi.hoisted(() => ({
  mockSendNotification: vi.fn(async () => {}),
  statusRead: { isLoading: false },
  // Stable, as the real hook's state is: the web view resets its occurrences on every new list
  ITEMS: [
    { key: '.', count: 3 },
    { key: '#', count: 2 },
  ],
  mockSetInventoryItemStatus: vi.fn<(...args: unknown[]) => Promise<boolean>>(async () => true),
}));

vi.mock('@papi/frontend', () => ({
  default: { notifications: { send: mockSendNotification } },
  logger: { warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  network: { getNetworkEvent: vi.fn(() => () => () => true) },
}));

vi.mock('@papi/frontend/react', () => ({
  useLocalizedStrings: (keys: string[]) => [
    Object.fromEntries(
      keys.map((key) => [
        key,
        key === '%webView_inventory_statusNotSaved%' ? '"{item}" not saved. {reason}' : key,
      ]),
    ),
  ],
  useProjectData: () => ({ MarkerNames: () => [[], vi.fn()] }),
  useProjectSetting: (_projectId: string | undefined, _key: string, defaultValue: string) => [
    defaultValue,
    vi.fn(),
  ],
  useLocalizedProjectTitle: vi.fn(),
  useData: () => ({
    LocalizedStrings: () => [{}, vi.fn(), false],
    InventoryItemStatus: () => [[{ key: '.', isValid: true }], vi.fn(), statusRead.isLoading],
  }),
  useDataProvider: (dataProviderName: string | undefined) =>
    dataProviderName ? { setInventoryItemStatus: mockSetInventoryItemStatus } : undefined,
}));

vi.mock('./hooks/use-inventory', () => ({
  useInventory: () => ({
    inventoryItems: ITEMS,
    isLoading: false,
    error: undefined,
    getItemOccurrences: vi.fn(),
    cleanup: vi.fn(async () => {}),
    reload: vi.fn(),
  }),
}));

// jsdom has no ResizeObserver or matchMedia; the shared Select and Tooltip reach both.
beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    vi.fn(() => ({ observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() })),
  );
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: false,
      media: query,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
});

beforeEach(async () => {
  mockSetInventoryItemStatus.mockReset();
  mockSetInventoryItemStatus.mockResolvedValue(true);
  mockSendNotification.mockClear();
  statusRead.isLoading = false;
  await import('./inventory.web-view');
});

function renderPunctuationInventory() {
  // Import after the mocks: the web view assigns itself to global.webViewComponent
  const InventoryWebView = global.webViewComponent;
  return render(
    <InventoryWebView
      {
        // The literal supplies only the props the web view reads
        // eslint-disable-next-line no-type-assertion/no-type-assertion
        ...({
          projectId: 'P1',
          useWebViewState: (key: string, defaultValue: unknown) => [
            key === 'webViewType' ? 'platformScripture.punctuationInventory' : defaultValue,
            vi.fn(),
          ],
          useWebViewScrollGroupScrRef: () => [{ book: 'GEN', chapterNum: 1, verseNum: 1 }, vi.fn()],
          updateWebViewDefinition: vi.fn(),
        } as unknown as WebViewProps)
      }
    />,
  );
}

/** The status buttons in the item table's row for the item: approve, deny, unknown */
function statusButtonsOf(item: string): HTMLElement[] {
  const [itemTable] = screen.getAllByRole('table');
  const row = within(itemTable)
    .getAllByRole('row')
    .find((candidate) => within(candidate).queryAllByRole('cell')[0]?.textContent === item);
  if (!row) throw new Error(`No row for "${item}"`);
  return within(row).getAllByRole('radio');
}

describe('the Punctuation inventory web view, with the real table', () => {
  it('saves a change from approved to unapproved once, for that item only', async () => {
    renderPunctuationInventory();
    const [, deny] = statusButtonsOf('.');

    await act(async () => deny.click());

    expect(mockSetInventoryItemStatus).toHaveBeenCalledTimes(1);
    expect(mockSetInventoryItemStatus).toHaveBeenCalledWith(
      { projectId: 'P1', inventoryId: 'Punctuation', key: '.' },
      false,
    );
  });

  it('tells an Observer why their change was refused', async () => {
    const refusal =
      "Observers and users with no role on this project can't change an inventory item's status";
    mockSetInventoryItemStatus.mockRejectedValue(new Error(refusal));
    renderPunctuationInventory();
    const [, deny] = statusButtonsOf('.');

    await act(async () => deny.click());

    expect(mockSendNotification).toHaveBeenCalledWith({
      message: `"." not saved. ${refusal}`,
      severity: 'error',
    });
  });

  it('has no status buttons to press while the statuses load', () => {
    statusRead.isLoading = true;

    renderPunctuationInventory();

    expect(screen.queryAllByRole('radio')).toEqual([]);
  });
});
