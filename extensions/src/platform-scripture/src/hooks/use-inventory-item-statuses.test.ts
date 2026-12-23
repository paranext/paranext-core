// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { newPlatformError } from 'platform-bible-utils';
import type { InventoryItemStatus, InventoryItemStatusSelector } from 'platform-scripture';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useInventoryItemStatuses } from './use-inventory-item-statuses';

const INVENTORY_DATA_PROVIDER_NAME = 'platformScripture.inventoryDataProvider';

const {
  mockUseData,
  mockInventoryItemStatus,
  mockSetInventoryItemStatus,
  mockSendNotification,
  mockLogError,
  mockLogWarn,
  dataProviderState,
  snapshotHandlers,
} = vi.hoisted(() => ({
  mockUseData: vi.fn(),
  mockInventoryItemStatus: vi.fn(),
  mockSetInventoryItemStatus: vi.fn<(...args: unknown[]) => Promise<boolean>>(async () => true),
  mockSendNotification: vi.fn(async () => {}),
  mockLogError: vi.fn(),
  mockLogWarn: vi.fn(),
  dataProviderState: { isAvailable: true },
  snapshotHandlers: new Set<(snapshot: unknown) => void>(),
}));

vi.mock('@papi/frontend', () => ({
  default: { notifications: { send: mockSendNotification } },
  logger: { warn: mockLogWarn, error: mockLogError },
  network: {
    getNetworkEvent: () => (handler: (snapshot: unknown) => void) => {
      snapshotHandlers.add(handler);
      return () => snapshotHandlers.delete(handler);
    },
  },
}));

vi.mock('@papi/frontend/react', () => ({
  useData: (dataProviderName: string | undefined) => {
    mockUseData(dataProviderName);
    return { InventoryItemStatus: mockInventoryItemStatus };
  },
  useDataProvider: () =>
    dataProviderState.isAvailable
      ? { setInventoryItemStatus: mockSetInventoryItemStatus }
      : undefined,
  useLocalizedStrings: (keys: string[]) => [
    Object.fromEntries(
      keys.map((key) => [
        key,
        key === '%webView_inventory_statusNotSaved%' ? 'Not saved: "{item}". {reason}' : key,
      ]),
    ),
  ],
}));

const SYNC_REFUSAL = 'Cannot change the project while it syncs (SR_EDIT_BLOCKED)';

/** A save the test settles itself */
function deferSave() {
  let settle: (isSaved: boolean) => void = () => {};
  mockSetInventoryItemStatus.mockImplementationOnce(
    () =>
      new Promise<boolean>((resolve) => {
        settle = resolve;
      }),
  );
  return { settle: (isSaved = true) => settle(isSaved) };
}

/** The selector of each read so far */
function selectorsRead(): InventoryItemStatusSelector[] {
  return mockInventoryItemStatus.mock.calls.map(([selector]) => selector);
}

function emitSnapshot(snapshot: unknown) {
  act(() => snapshotHandlers.forEach((handler) => handler(snapshot)));
}

/** Has the inventory data provider hold these statuses */
function holdStatuses(statuses: InventoryItemStatus[]) {
  mockInventoryItemStatus.mockImplementation(() => [statuses, vi.fn(), false]);
}

type ItemStatus = 'approved' | 'unapproved' | 'unknown';

/**
 * Gives an item a status the way the Inventory component does: it works out both new lists from the
 * ones it was given, then reports the approved list and the unapproved list in turn
 */
async function giveStatus(
  lists: { approvedItems: string[]; unapprovedItems: string[] },
  callbacks: {
    onApprovedItemsChange: (items: string[]) => void;
    onUnapprovedItemsChange: (items: string[]) => void;
  },
  key: string,
  status: ItemStatus,
) {
  const others = (items: string[]) => items.filter((item) => item !== key);
  await act(async () => {
    callbacks.onApprovedItemsChange(
      status === 'approved' ? [...others(lists.approvedItems), key] : others(lists.approvedItems),
    );
    callbacks.onUnapprovedItemsChange(
      status === 'unapproved'
        ? [...others(lists.unapprovedItems), key]
        : others(lists.unapprovedItems),
    );
  });
}

function statusesWith(key: string, status: ItemStatus): InventoryItemStatus[] {
  const statuses: InventoryItemStatus[] = [{ key: '.', isValid: true }];
  if (status !== 'unknown') statuses.push({ key, isValid: status === 'approved' });
  return statuses;
}

beforeEach(() => {
  mockUseData.mockClear();
  mockSetInventoryItemStatus.mockReset();
  mockSetInventoryItemStatus.mockImplementation(async () => true);
  mockSendNotification.mockClear();
  mockLogError.mockClear();
  mockLogWarn.mockClear();
  mockInventoryItemStatus.mockReset();
  dataProviderState.isAvailable = true;
  snapshotHandlers.clear();
  holdStatuses([]);
});

describe('useInventoryItemStatuses', () => {
  it("reads the inventory's statuses for the project from the inventory data provider", () => {
    holdStatuses([
      { key: '.', isValid: true },
      { key: '#', isValid: false },
      { key: ',', isValid: true },
    ]);

    const { result } = renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));

    expect(mockUseData).toHaveBeenCalledWith(INVENTORY_DATA_PROVIDER_NAME);
    const selector: InventoryItemStatusSelector = mockInventoryItemStatus.mock.calls[0][0];
    expect(selector).toEqual({ projectId: 'P1', inventoryId: 'Punctuation' });
    expect(result.current.approvedItems).toEqual(['.', ',']);
    expect(result.current.unapprovedItems).toEqual(['#']);
  });

  it.each<[ItemStatus, ItemStatus, boolean | undefined]>([
    ['unknown', 'approved', true],
    ['unapproved', 'approved', true],
    ['unknown', 'unapproved', false],
    ['approved', 'unapproved', false],
    ['approved', 'unknown', undefined],
    ['unapproved', 'unknown', undefined],
  ])('saves an item changed from %s to %s as %s, and only that item', async (from, to, saved) => {
    holdStatuses(statusesWith('#', from));
    const { result } = renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));

    await giveStatus(result.current, result.current, '#', to);

    expect(mockSetInventoryItemStatus).toHaveBeenCalledTimes(1);
    expect(mockSetInventoryItemStatus).toHaveBeenCalledWith(
      { projectId: 'P1', inventoryId: 'Punctuation', key: '#' },
      saved,
    );
  });

  it('shows the editing-paused warning when a sync refuses the change', async () => {
    mockSetInventoryItemStatus.mockRejectedValue(
      new Error('Cannot change the project while it syncs (SR_EDIT_BLOCKED)'),
    );
    const { result } = renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));

    await giveStatus(result.current, result.current, '#', 'approved');

    expect(mockSendNotification).toHaveBeenCalledWith({
      message: '%webView_platformScripture_error_syncEditBlocked_2%',
      severity: 'warning',
    });
    expect(mockLogError).not.toHaveBeenCalled();
  });

  it('tells the user why a change was refused for another reason', async () => {
    const refusal =
      "Observers and users with no role on this project can't change an inventory item's status";
    mockSetInventoryItemStatus.mockRejectedValue(new Error(refusal));
    const { result } = renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));

    await giveStatus(result.current, result.current, '#', 'approved');

    expect(mockSendNotification).toHaveBeenCalledTimes(1);
    expect(mockSendNotification).toHaveBeenCalledWith({
      message: `Not saved: "#". ${refusal}`,
      severity: 'error',
    });
    expect(mockLogError).toHaveBeenCalledWith(expect.stringContaining(refusal));
  });

  it('tells the user a change failed when the refusal is a platform error', async () => {
    mockSetInventoryItemStatus.mockRejectedValue(newPlatformError('The provider fell over'));
    const { result } = renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));

    await giveStatus(result.current, result.current, '#', 'approved');

    expect(mockSendNotification).toHaveBeenCalledWith({
      message: 'Not saved: "#". The provider fell over',
      severity: 'error',
    });
  });

  it('reads nothing when it has no project', () => {
    renderHook(() => useInventoryItemStatuses(undefined, 'Punctuation'));

    mockUseData.mock.calls.forEach(([dataProviderName]) =>
      expect(dataProviderName).toBeUndefined(),
    );
  });

  it('says the statuses are loading while the read is under way', () => {
    mockInventoryItemStatus.mockImplementation(() => [[], vi.fn(), true]);

    const { result } = renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));

    expect(result.current.areStatusesLoading).toBe(true);
  });

  it('says nothing is loading once the statuses are read', () => {
    const { result } = renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));

    expect(result.current.areStatusesLoading).toBe(false);
    expect(result.current.statusesReadError).toBeUndefined();
  });

  it('says nothing is loading when it reads nothing, whatever the data hook says', () => {
    mockInventoryItemStatus.mockImplementation(() => [[], vi.fn(), true]);

    const { result } = renderHook(() => useInventoryItemStatuses(undefined, 'Punctuation'));

    expect(result.current.areStatusesLoading).toBe(false);
  });

  it('gives the error of a read that failed', () => {
    const error = newPlatformError('The provider fell over');
    mockInventoryItemStatus.mockImplementation(() => [error, vi.fn(), false]);

    const { result } = renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));

    expect(result.current.statusesReadError).toBe(error);
  });

  it('shows no statuses when the read fails', () => {
    mockInventoryItemStatus.mockImplementation(() => [
      newPlatformError('The provider fell over'),
      vi.fn(),
      false,
    ]);

    const { result } = renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));

    expect(result.current.approvedItems).toEqual([]);
    expect(result.current.unapprovedItems).toEqual([]);
  });

  it('reads again when the sync that refused its read stops blocking the project', () => {
    mockInventoryItemStatus.mockImplementation(() => [
      newPlatformError(SYNC_REFUSAL),
      vi.fn(),
      false,
    ]);
    renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));
    const firstSelector = selectorsRead()[0];

    emitSnapshot({ isBlocking: false, projectIds: [] });

    const lastSelector = selectorsRead().at(-1);
    expect(lastSelector).toEqual(firstSelector);
    // A new selector makes the data hook subscribe, and so read, again
    expect(lastSelector).not.toBe(firstSelector);
  });

  it('does not read again when its read was not refused by a sync', () => {
    renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));
    const firstSelector = selectorsRead()[0];

    emitSnapshot({ isBlocking: false, projectIds: [] });

    expect(selectorsRead().at(-1)).toBe(firstSelector);
  });

  it('shows a change at once, before the provider reports it', async () => {
    const save = deferSave();
    const { result } = renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));

    await giveStatus(result.current, result.current, '#', 'approved');

    expect(result.current.approvedItems).toContain('#');
    await act(async () => save.settle());
  });

  it('saves a quick correction that undoes the first change', async () => {
    const firstSave = deferSave();
    const { result } = renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));

    await giveStatus(result.current, result.current, '#', 'approved');
    await giveStatus(result.current, result.current, '#', 'unknown');
    // The second save waits for the first, so they reach the project in order
    expect(mockSetInventoryItemStatus).toHaveBeenCalledTimes(1);
    await act(async () => firstSave.settle());

    expect(mockSetInventoryItemStatus.mock.calls.map(([, status]) => status)).toEqual([
      true,
      undefined,
    ]);
    expect(result.current.approvedItems).not.toContain('#');
  });

  it("shows the provider's statuses once they change after a save", async () => {
    const { result, rerender } = renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));
    await giveStatus(result.current, result.current, '#', 'approved');

    // Such as a teammate's change arriving after the save
    holdStatuses([{ key: '#', isValid: false }]);
    rerender();

    expect(result.current.approvedItems).toEqual([]);
    expect(result.current.unapprovedItems).toEqual(['#']);
  });

  it('keeps showing a later change when an earlier save of the item finishes', async () => {
    const firstSave = deferSave();
    deferSave();
    const { result } = renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));
    await giveStatus(result.current, result.current, '#', 'approved');
    await giveStatus(result.current, result.current, '#', 'unknown');

    await act(async () => firstSave.settle());

    expect(result.current.approvedItems).not.toContain('#');
  });

  it('shows the provider status again when a save fails', async () => {
    mockSetInventoryItemStatus.mockRejectedValue(new Error('The provider fell over'));
    const { result } = renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));

    await giveStatus(result.current, result.current, '#', 'approved');

    expect(result.current.approvedItems).not.toContain('#');
  });

  it('logs a change it cannot save because the inventory data provider is not available', async () => {
    dataProviderState.isAvailable = false;
    const { result } = renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));

    await giveStatus(result.current, result.current, '#', 'approved');

    expect(mockLogError).toHaveBeenCalledWith(expect.stringContaining('"#"'));
    expect(result.current.approvedItems).not.toContain('#');
  });
});
