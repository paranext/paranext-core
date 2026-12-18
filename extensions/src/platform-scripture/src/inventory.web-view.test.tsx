// @vitest-environment jsdom
import '@testing-library/jest-dom';
import type { WebViewProps } from '@papi/core';
import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockReload,
  mockInventoryState,
  mockUseLocalizedProjectTitle,
  mockUseProjectSetting,
  snapshotHandlers,
  NO_ITEMS,
} = vi.hoisted(() => {
  const inventoryState: { error: string | undefined } = { error: undefined };
  // Stable, as the real hook's state is: the web view resets its occurrences on every new list
  const noItems: unknown[] = [];
  return {
    mockReload: vi.fn(),
    NO_ITEMS: noItems,
    mockInventoryState: inventoryState,
    mockUseLocalizedProjectTitle:
      vi.fn<(options: { localizeKey: string; projectId?: string }) => string | undefined>(),
    mockUseProjectSetting: vi.fn<
      (projectId: string | undefined, key: string, defaultValue: unknown) => [string, () => void]
    >(() => ['', vi.fn()]),
    snapshotHandlers: new Set<(snapshot: unknown) => void>(),
  };
});

vi.mock('@papi/frontend', () => ({
  default: {},
  logger: { warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  network: {
    getNetworkEvent: vi.fn(() => (handler: (snapshot: unknown) => void) => {
      snapshotHandlers.add(handler);
      return () => snapshotHandlers.delete(handler);
    }),
  },
}));

vi.mock('@papi/frontend/react', () => ({
  // Echo each key back as its own value, as the real hook does before it resolves, except for the
  // keys whose text the test reads
  useLocalizedStrings: (keys: string[]) => [
    Object.fromEntries(
      keys.map((key) => [
        key,
        key === '%webView_inventory_waitingForSync%' ? 'Waiting for the sync.' : key,
      ]),
    ),
  ],
  useProjectData: () => ({ MarkerNames: () => [[], vi.fn()] }),
  useProjectSetting: mockUseProjectSetting,
  useLocalizedProjectTitle: mockUseLocalizedProjectTitle,
  useData: () => ({ LocalizedStrings: () => [{}, vi.fn(), false] }),
}));

vi.mock('./hooks/use-inventory', () => ({
  useInventory: () => ({
    inventoryItems: NO_ITEMS,
    isLoading: false,
    error: mockInventoryState.error,
    getItemOccurrences: vi.fn(),
    cleanup: vi.fn(async () => {}),
    reload: mockReload,
  }),
}));

// The table itself is not under test: show the text it would put in an empty table
vi.mock('./checks/inventories/character-inventory.component', () => ({
  CHARACTER_INVENTORY_STRING_KEYS: [],
  CharacterInventory: ({ localizedStrings }: { localizedStrings: Record<string, string> }) => (
    <div data-testid="empty-text">{localizedStrings['%webView_inventory_no_results%']}</div>
  ),
}));
vi.mock('./checks/inventories/marker-inventory.component', () => ({
  MARKER_INVENTORY_STRING_KEYS: [],
  MarkerInventory: () => <div data-testid="markers" />,
}));
vi.mock('./checks/inventories/repeated-words-inventory.component', () => ({
  REPEATED_WORDS_INVENTORY_STRING_KEYS: [],
  RepeatedWordsInventory: () => <div />,
}));
vi.mock('./checks/inventories/punctuation-inventory.component', () => ({
  PUNCTUATION_INVENTORY_STRING_KEYS: [],
  PunctuationInventory: () => <div />,
}));

const SYNC_REFUSAL = 'Cannot build the inventory while the project syncs (SR_EDIT_BLOCKED)';

function renderInventory(
  updateWebViewDefinition = vi.fn(),
  webViewType = 'platformScripture.characterInventory',
) {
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
          updateWebViewDefinition,
        } as unknown as WebViewProps)
      }
    />,
  );
}

function emitSnapshot(snapshot: unknown) {
  act(() => {
    snapshotHandlers.forEach((handler) => handler(snapshot));
  });
}

describe('inventory web view while an automatic sync runs', () => {
  beforeEach(async () => {
    mockReload.mockClear();
    snapshotHandlers.clear();
    mockInventoryState.error = undefined;
    await import('./inventory.web-view');
  });

  it('says the inventory waits for the sync instead of reporting no results', () => {
    mockInventoryState.error = SYNC_REFUSAL;
    renderInventory();

    expect(screen.getByTestId('empty-text')).toHaveTextContent('Waiting for the sync.');
  });

  it('keeps the no-results text for a load that failed for another reason', () => {
    mockInventoryState.error = 'The inventory data provider fell over';
    renderInventory();

    expect(screen.getByTestId('empty-text')).toHaveTextContent('%webView_inventory_no_results%');
  });

  it('reloads when a snapshot no longer blocks the project', () => {
    mockInventoryState.error = SYNC_REFUSAL;
    renderInventory();

    emitSnapshot({ isBlocking: false, projectIds: [] });

    expect(mockReload).toHaveBeenCalledTimes(1);
  });

  it('reloads when the sync that ended was on another project', () => {
    mockInventoryState.error = SYNC_REFUSAL;
    renderInventory();

    emitSnapshot({ isBlocking: true, projectIds: ['OTHER'] });

    expect(mockReload).toHaveBeenCalledTimes(1);
  });

  it('does not reload while a snapshot still blocks the project', () => {
    mockInventoryState.error = SYNC_REFUSAL;
    renderInventory();

    emitSnapshot({ isBlocking: true, projectIds: ['P1'] });

    expect(mockReload).not.toHaveBeenCalled();
  });

  it('ignores a malformed snapshot', () => {
    mockInventoryState.error = SYNC_REFUSAL;
    renderInventory();

    emitSnapshot(undefined);
    emitSnapshot({ isBlocking: 'no' });

    expect(mockReload).not.toHaveBeenCalled();
  });

  it('does not reload when the last load was not refused by the sync', () => {
    renderInventory();

    emitSnapshot({ isBlocking: false, projectIds: [] });

    expect(mockReload).not.toHaveBeenCalled();
  });
});

describe('inventory web view tab title', () => {
  beforeEach(async () => {
    mockUseLocalizedProjectTitle.mockReset();
    await import('./inventory.web-view');
  });

  it("has the tab titled from the provider's key and the web view's project", () => {
    const updateWebViewDefinition = vi.fn();

    renderInventory(updateWebViewDefinition);

    expect(mockUseLocalizedProjectTitle).toHaveBeenCalledWith({
      localizeKey: '%webView_characterInventory_title%',
      projectId: 'P1',
      updateWebViewDefinition,
    });
  });
});

describe('inventory statuses', () => {
  beforeEach(async () => {
    mockUseProjectSetting.mockClear();
    await import('./inventory.web-view');
  });

  /** The project settings the web view read for project P1, by name */
  function settingsReadForProject(): string[] {
    return mockUseProjectSetting.mock.calls
      .filter(([projectId]) => projectId === 'P1')
      .map(([, key]) => key);
  }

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
      'platformScripture.punctuationInventory',
      'platformScripture.validPunctuation',
      'platformScripture.invalidPunctuation',
    ],
  ])("%s reads the project's statuses from %s and %s", (webViewType, valid, invalid) => {
    renderInventory(vi.fn(), webViewType);

    expect(new Set(settingsReadForProject())).toEqual(new Set([valid, invalid]));
  });

  it('the markers inventory reads no statuses, since markers have none', () => {
    renderInventory(vi.fn(), 'platformScripture.markersInventory');

    expect(screen.getByTestId('markers')).toBeInTheDocument();
    expect(settingsReadForProject()).toEqual([]);
  });
});
