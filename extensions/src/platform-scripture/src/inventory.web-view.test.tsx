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
  settingWrites,
  snapshotHandlers,
  NO_ITEMS,
} = vi.hoisted(() => {
  // Each write to a project setting, as [setting, value]
  const writes: [string, unknown][] = [];
  const inventoryState: { error: string | undefined } = { error: undefined };
  // Stable, as the real hook's state is: the web view resets its occurrences on every new list
  const noItems: unknown[] = [];
  return {
    mockReload: vi.fn(),
    NO_ITEMS: noItems,
    mockInventoryState: inventoryState,
    mockUseLocalizedProjectTitle:
      vi.fn<(options: { localizeKey: string; projectId?: string }) => string | undefined>(),
    // Each setting holds one item named after the setting, so a test can tell which list it reaches,
    // and its setter records which setting it writes
    mockUseProjectSetting: vi.fn<
      (
        projectId: string | undefined,
        key: string,
        defaultValue: unknown,
      ) => [string, (value: unknown) => Promise<void>]
    >((_projectId, key) => [
      `item-in-${key}`,
      async (value) => {
        writes.push([key, value]);
      },
    ]),
    settingWrites: writes,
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
  useData: () => ({
    LocalizedStrings: () => [{}, vi.fn(), false],
    InventoryItemStatus: (_selector: unknown, defaultValue: unknown) => [
      defaultValue,
      vi.fn(),
      false,
    ],
  }),
  useDataProvider: () => undefined,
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

type StatusListsProps = {
  approvedItems?: string[];
  unapprovedItems?: string[];
  onApprovedItemsChange?: (items: string[]) => void;
  onUnapprovedItemsChange?: (items: string[]) => void;
};

/** The approved and unapproved items an inventory was given, and buttons that change each list */
function StatusLists({
  approvedItems,
  unapprovedItems,
  onApprovedItemsChange,
  onUnapprovedItemsChange,
}: StatusListsProps) {
  return (
    <>
      <div data-testid="approved">{approvedItems?.join(' ')}</div>
      <div data-testid="unapproved">{unapprovedItems?.join(' ')}</div>
      <button type="button" onClick={() => onApprovedItemsChange?.(['new'])}>
        approve new
      </button>
      <button type="button" onClick={() => onUnapprovedItemsChange?.(['new'])}>
        deny new
      </button>
    </>
  );
}

// The tables themselves are not under test: show the text one would put in an empty table, and the
// approved and unapproved items it was given
vi.mock('./checks/inventories/character-inventory.component', () => ({
  CHARACTER_INVENTORY_STRING_KEYS: [],
  CharacterInventory: ({
    localizedStrings,
    ...statusLists
  }: StatusListsProps & { localizedStrings: Record<string, string> }) => (
    <>
      <div data-testid="empty-text">{localizedStrings['%webView_inventory_no_results%']}</div>
      <StatusLists {...statusLists} />
    </>
  ),
}));
vi.mock('./checks/inventories/marker-inventory.component', () => ({
  MARKER_INVENTORY_STRING_KEYS: [],
  MarkerInventory: () => <div data-testid="markers" />,
}));
vi.mock('./checks/inventories/repeated-words-inventory.component', () => ({
  REPEATED_WORDS_INVENTORY_STRING_KEYS: [],
  RepeatedWordsInventory: (props: StatusListsProps) => <StatusLists {...props} />,
}));
vi.mock('./checks/inventories/punctuation-inventory.component', () => ({
  PUNCTUATION_INVENTORY_STRING_KEYS: [],
  PunctuationInventory: (props: StatusListsProps) => <StatusLists {...props} />,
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

/**
 * Each inventory whose statuses are kept in project settings, and the settings that hold its valid
 * and invalid items. Punctuation keeps its statuses in the inventory data provider instead (see
 * `inventory.web-view.item-statuses.test.tsx`).
 */
const STATUS_SETTINGS = [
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
];

describe('inventory statuses', () => {
  beforeEach(async () => {
    mockUseProjectSetting.mockClear();
    settingWrites.length = 0;
    await import('./inventory.web-view');
  });

  /** The project settings the web view read for project P1, by name */
  function settingsReadForProject(): string[] {
    return mockUseProjectSetting.mock.calls
      .filter(([projectId]) => projectId === 'P1')
      .map(([, key]) => key);
  }

  it.each(STATUS_SETTINGS)(
    '%s shows %s as approved and %s as unapproved',
    (webViewType, valid, invalid) => {
      renderInventory(vi.fn(), webViewType);

      expect(new Set(settingsReadForProject())).toEqual(new Set([valid, invalid]));
      expect(screen.getByTestId('approved').textContent).toBe(`item-in-${valid}`);
      expect(screen.getByTestId('unapproved').textContent).toBe(`item-in-${invalid}`);
    },
  );

  it.each(STATUS_SETTINGS)(
    '%s saves approved items to %s and unapproved items to %s',
    async (webViewType, valid, invalid) => {
      renderInventory(vi.fn(), webViewType);

      await act(async () => screen.getByRole('button', { name: 'approve new' }).click());
      await act(async () => screen.getByRole('button', { name: 'deny new' }).click());

      expect(settingWrites).toEqual([
        [valid, 'new'],
        [invalid, 'new'],
      ]);
    },
  );

  it('the markers inventory reads no statuses, since markers have none', () => {
    renderInventory(vi.fn(), 'platformScripture.markersInventory');

    expect(screen.getByTestId('markers')).toBeInTheDocument();
    expect(settingsReadForProject()).toEqual([]);
  });
});
