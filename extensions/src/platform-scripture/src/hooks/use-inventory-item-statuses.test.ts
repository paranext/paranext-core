// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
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
} = vi.hoisted(() => ({
  mockUseData: vi.fn(),
  mockInventoryItemStatus: vi.fn(),
  mockSetInventoryItemStatus: vi.fn<(...args: unknown[]) => Promise<boolean>>(async () => true),
  mockSendNotification: vi.fn(async () => {}),
  mockLogError: vi.fn(),
}));

vi.mock('@papi/frontend', () => ({
  default: { notifications: { send: mockSendNotification } },
  logger: { warn: vi.fn(), error: mockLogError },
}));

vi.mock('@papi/frontend/react', () => ({
  useData: (dataProviderName: string | undefined) => {
    mockUseData(dataProviderName);
    return { InventoryItemStatus: mockInventoryItemStatus };
  },
  useDataProvider: () => ({ setInventoryItemStatus: mockSetInventoryItemStatus }),
}));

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
  mockInventoryItemStatus.mockReset();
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

  it('logs a change that fails for another reason', async () => {
    mockSetInventoryItemStatus.mockRejectedValue(new Error('The provider fell over'));
    const { result } = renderHook(() => useInventoryItemStatuses('P1', 'Punctuation'));

    await giveStatus(result.current, result.current, '#', 'approved');

    expect(mockLogError).toHaveBeenCalledWith(expect.stringContaining('The provider fell over'));
    expect(mockSendNotification).not.toHaveBeenCalled();
  });

  it('reads nothing when it has no project', () => {
    renderHook(() => useInventoryItemStatuses(undefined, 'Punctuation'));

    mockUseData.mock.calls.forEach(([dataProviderName]) =>
      expect(dataProviderName).toBeUndefined(),
    );
  });
});
