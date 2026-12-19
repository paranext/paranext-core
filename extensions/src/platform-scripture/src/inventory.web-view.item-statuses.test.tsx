// @vitest-environment jsdom
import '@testing-library/jest-dom';
import type { WebViewProps } from '@papi/core';
import { act, render, screen } from '@testing-library/react';
import { newPlatformError } from 'platform-bible-utils';
import type { InventoryItemStatus } from 'platform-scripture';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const INVENTORY_DATA_PROVIDER_NAME = 'platformScripture.inventoryDataProvider';

const {
  ITEMS,
  mockUseProjectSetting,
  mockSetProjectSetting,
  mockInventoryItemStatus,
  mockSetInventoryItemStatus,
  inventoryDataProviderSources,
  inventoryState,
} = vi.hoisted(() => {
  const dataProviderSources: (string | undefined)[] = [];
  const state: { error: string | undefined } = { error: undefined };
  return {
    inventoryState: state,
    // Stable, as the real hook's state is: the web view resets its occurrences on every new list
    ITEMS: [
      { key: '.', count: 3 },
      { key: '#', count: 2 },
      { key: '!', count: 1 },
    ],
    mockUseProjectSetting: vi.fn(),
    mockSetProjectSetting: vi.fn(),
    mockInventoryItemStatus: vi.fn(),
    mockSetInventoryItemStatus: vi.fn(async () => true),
    inventoryDataProviderSources: dataProviderSources,
  };
});

vi.mock('@papi/frontend', () => ({
  default: {},
  logger: { warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  network: { getNetworkEvent: vi.fn(() => () => () => true) },
}));

vi.mock('@papi/frontend/react', () => ({
  useLocalizedStrings: (keys: string[]) => [Object.fromEntries(keys.map((key) => [key, key]))],
  useProjectData: () => ({ MarkerNames: () => [[], vi.fn()] }),
  // The setter records which setting it writes
  useProjectSetting: (projectId: string | undefined, key: string, defaultValue: string) => {
    mockUseProjectSetting(projectId, key);
    return [defaultValue, (value: string) => mockSetProjectSetting(key, value)];
  },
  useLocalizedProjectTitle: vi.fn(),
  useData: (dataProviderName: string | undefined) => {
    if (dataProviderName === INVENTORY_DATA_PROVIDER_NAME || dataProviderName === undefined)
      inventoryDataProviderSources.push(dataProviderName);
    return {
      LocalizedStrings: () => [{}, vi.fn(), false],
      InventoryItemStatus: dataProviderName
        ? mockInventoryItemStatus
        : (_selector: unknown, defaultValue: InventoryItemStatus[]) => [
            defaultValue,
            vi.fn(),
            false,
          ],
    };
  },
  useDataProvider: (dataProviderName: string | undefined) =>
    dataProviderName ? { setInventoryItemStatus: mockSetInventoryItemStatus } : undefined,
}));

vi.mock('./hooks/use-inventory', () => ({
  useInventory: () => ({
    inventoryItems: ITEMS,
    isLoading: false,
    error: inventoryState.error,
    getItemOccurrences: vi.fn(),
    cleanup: vi.fn(async () => {}),
    reload: vi.fn(),
  }),
}));

/** The table is not under test: list each item's status, and approve "!" the way the table does */
function FakeInventory({
  inventoryItems,
  areInventoryItemsLoading,
  approvedItems,
  unapprovedItems,
  onApprovedItemsChange,
  onUnapprovedItemsChange,
}: {
  inventoryItems: { key: string; status: string }[];
  areInventoryItemsLoading: boolean;
  approvedItems: string[];
  unapprovedItems: string[];
  onApprovedItemsChange: (items: string[]) => void;
  onUnapprovedItemsChange: (items: string[]) => void;
}) {
  return (
    <div>
      {areInventoryItemsLoading && <div>Loading the table</div>}
      {inventoryItems.map((item) => (
        <div key={item.key} data-testid={`status ${item.key}`}>
          {item.status}
        </div>
      ))}
      <button
        type="button"
        onClick={() => {
          onApprovedItemsChange([...approvedItems, '!']);
          onUnapprovedItemsChange(unapprovedItems.filter((item) => item !== '!'));
        }}
      >
        Approve !
      </button>
    </div>
  );
}

vi.mock('./checks/inventories/punctuation-inventory.component', () => ({
  PUNCTUATION_INVENTORY_STRING_KEYS: [],
  PunctuationInventory: FakeInventory,
}));
vi.mock('./checks/inventories/character-inventory.component', () => ({
  CHARACTER_INVENTORY_STRING_KEYS: [],
  CharacterInventory: FakeInventory,
}));
vi.mock('./checks/inventories/repeated-words-inventory.component', () => ({
  REPEATED_WORDS_INVENTORY_STRING_KEYS: [],
  RepeatedWordsInventory: FakeInventory,
}));
vi.mock('./checks/inventories/marker-inventory.component', () => ({
  MARKER_INVENTORY_STRING_KEYS: [],
  MarkerInventory: FakeInventory,
}));

function renderInventory(webViewType: string) {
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
            key === 'webViewType' ? webViewType : defaultValue,
            vi.fn(),
          ],
          useWebViewScrollGroupScrRef: () => [{ book: 'GEN', chapterNum: 1, verseNum: 1 }, vi.fn()],
          updateWebViewDefinition: vi.fn(),
        } as unknown as WebViewProps)
      }
    />,
  );
}

beforeEach(async () => {
  mockUseProjectSetting.mockClear();
  mockSetProjectSetting.mockClear();
  mockSetInventoryItemStatus.mockClear();
  mockInventoryItemStatus.mockReset();
  mockInventoryItemStatus.mockImplementation(() => [
    [
      { key: '.', isValid: true },
      { key: '#', isValid: false },
    ],
    vi.fn(),
    false,
  ]);
  inventoryDataProviderSources.length = 0;
  inventoryState.error = undefined;
  await import('./inventory.web-view');
});

describe('the Punctuation inventory web view', () => {
  it('shows the statuses the inventory data provider holds for the project', () => {
    renderInventory('platformScripture.punctuationInventory');

    expect(mockInventoryItemStatus).toHaveBeenCalledWith(
      { projectId: 'P1', inventoryId: 'Punctuation' },
      expect.anything(),
    );
    expect(screen.getByTestId('status .')).toHaveTextContent('approved');
    expect(screen.getByTestId('status #')).toHaveTextContent('unapproved');
    expect(screen.getByTestId('status !')).toHaveTextContent('unknown');
  });

  it('shows the table as loading while its statuses load', () => {
    mockInventoryItemStatus.mockImplementation(() => [[], vi.fn(), true]);

    renderInventory('platformScripture.punctuationInventory');

    expect(screen.getByText('Loading the table')).toBeInTheDocument();
  });

  it('does not show the table as loading once its statuses are read', () => {
    renderInventory('platformScripture.punctuationInventory');

    expect(screen.queryByText('Loading the table')).not.toBeInTheDocument();
  });

  it("says when its statuses couldn't be read", () => {
    mockInventoryItemStatus.mockImplementation(() => [
      newPlatformError('The provider fell over'),
      vi.fn(),
      false,
    ]);

    renderInventory('platformScripture.punctuationInventory');

    expect(screen.getByRole('alert')).toHaveTextContent('%webView_inventory_statusesNotRead%');
  });

  it('says its statuses will load when the sync that refused them ends', () => {
    mockInventoryItemStatus.mockImplementation(() => [
      newPlatformError('Cannot read the project while it syncs (SR_EDIT_BLOCKED)'),
      vi.fn(),
      false,
    ]);

    renderInventory('platformScripture.punctuationInventory');

    expect(screen.getByRole('alert')).toHaveTextContent(
      '%webView_inventory_statusesWaitingForSync%',
    );
  });

  it('leaves it to the table to say the sync holds back the items and their statuses', () => {
    const syncRefusal = 'Cannot read the project while it syncs (SR_EDIT_BLOCKED)';
    inventoryState.error = syncRefusal;
    mockInventoryItemStatus.mockImplementation(() => [
      newPlatformError(syncRefusal),
      vi.fn(),
      false,
    ]);

    renderInventory('platformScripture.punctuationInventory');

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says nothing about its statuses when they were read', () => {
    renderInventory('platformScripture.punctuationInventory');

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('reads no project setting for its statuses', () => {
    renderInventory('platformScripture.punctuationInventory');

    mockUseProjectSetting.mock.calls.forEach(([projectId]) => expect(projectId).toBeUndefined());
  });

  it('saves a status change through the inventory data provider, for that item only', async () => {
    renderInventory('platformScripture.punctuationInventory');

    await act(async () => screen.getByRole('button', { name: 'Approve !' }).click());

    expect(mockSetInventoryItemStatus).toHaveBeenCalledTimes(1);
    expect(mockSetInventoryItemStatus).toHaveBeenCalledWith(
      { projectId: 'P1', inventoryId: 'Punctuation', key: '!' },
      true,
    );
    expect(mockSetProjectSetting).not.toHaveBeenCalled();
  });
});

describe('the inventory web views that keep their statuses in project settings', () => {
  it.each([
    [
      'platformScripture.characterInventory',
      'platformScripture.validCharacters',
      'platformScripture.invalidCharacters',
    ],
    [
      'platformScripture.repeatedWordsInventory',
      'platformScripture.repeatableWords',
      'platformScripture.nonRepeatableWords',
    ],
    [
      'platformScripture.markersInventory',
      'platformScripture.validMarkers',
      'platformScripture.invalidMarkers',
    ],
  ])(
    '%s reads %s and %s, and saves an approval to the first',
    async (webViewType, valid, invalid) => {
      renderInventory(webViewType);

      expect(mockUseProjectSetting).toHaveBeenCalledWith('P1', valid);
      expect(mockUseProjectSetting).toHaveBeenCalledWith('P1', invalid);
      expect(inventoryDataProviderSources).not.toContain(INVENTORY_DATA_PROVIDER_NAME);

      await act(async () => screen.getByRole('button', { name: 'Approve !' }).click());

      const itemsWritten = mockSetProjectSetting.mock.calls.map(
        ([key, value]: [string, string]) => [key, value.split(' ').filter((item) => item)],
      );
      expect(itemsWritten).toEqual([
        [valid, ['!']],
        [invalid, []],
      ]);
      expect(mockSetInventoryItemStatus).not.toHaveBeenCalled();
    },
  );
});
