import { logger } from '@papi/frontend';
import { useData, useDataProvider } from '@papi/frontend/react';
import { getErrorMessage, isPlatformError } from 'platform-bible-utils';
import type { InventoryItemStatus, InventoryItemStatusSelector } from 'platform-scripture';
import { useCallback, useMemo, useRef } from 'react';
import { isSyncEditBlockedError, notifySyncEditBlocked } from '../sync-edit-blocked.util';

const NO_STATUSES: InventoryItemStatus[] = [];

type StatusLists = { approvedItems: string[]; unapprovedItems: string[] };

/** `true` for an approved item, `false` for an unapproved one, `undefined` for one with no status */
function getStatus(lists: StatusLists, key: string): boolean | undefined {
  if (lists.approvedItems.includes(key)) return true;
  if (lists.unapprovedItems.includes(key)) return false;
  return undefined;
}

/**
 * === NEW IN PT10 === The statuses of an inventory's items, read and saved through the inventory
 * data provider, which keeps them in the project's checking settings under Paratext 9's names.
 * Those are the lists the inventory's check reads.
 *
 * The change callbacks take the whole new list, as the Inventory component reports them. One status
 * change reports both lists in turn, so the changes are gathered and each item whose status changed
 * is saved once, on its own, with the status the two lists give it together.
 *
 * @param projectId Project whose statuses to read, or `undefined` to read none
 * @param inventoryId Inventory whose statuses to read, or `undefined` to read none
 */
export function useInventoryItemStatuses(
  projectId: string | undefined,
  inventoryId: string | undefined,
) {
  const isEnabled = !!projectId && !!inventoryId;
  const selector = useMemo<InventoryItemStatusSelector>(
    () => ({ projectId: projectId ?? '', inventoryId: inventoryId ?? '' }),
    [projectId, inventoryId],
  );
  const dataProviderName = isEnabled ? 'platformScripture.inventoryDataProvider' : undefined;
  const [statusesPossiblyError] = useData(dataProviderName).InventoryItemStatus(
    selector,
    NO_STATUSES,
  );
  const inventoryDataProvider = useDataProvider(dataProviderName);

  const statuses = useMemo(() => {
    if (isPlatformError(statusesPossiblyError)) {
      logger.warn(
        `Error getting inventory item statuses: ${getErrorMessage(statusesPossiblyError)}`,
      );
      return NO_STATUSES;
    }
    return statusesPossiblyError;
  }, [statusesPossiblyError]);

  const approvedItems = useMemo(
    () => statuses.filter((status) => status.isValid).map((status) => status.key),
    [statuses],
  );
  const unapprovedItems = useMemo(
    () => statuses.filter((status) => !status.isValid).map((status) => status.key),
    [statuses],
  );

  const saveStatus = useCallback(
    async (key: string, status: boolean | undefined) => {
      if (!inventoryDataProvider) return;
      try {
        await inventoryDataProvider.setInventoryItemStatus({ ...selector, key }, status);
      } catch (error) {
        // The write-gate refuses the change while an automatic Send/Receive syncs the project
        if (isSyncEditBlockedError(error)) {
          notifySyncEditBlocked();
          return;
        }
        logger.error(`Error saving the status of "${key}": ${getErrorMessage(error)}`);
      }
    },
    [inventoryDataProvider, selector],
  );

  // The lists one status change reports, until both have been reported
  const pendingLists = useRef<StatusLists | undefined>(undefined);

  const gatherChange = useCallback(
    (change: Partial<StatusLists>) => {
      if (!pendingLists.current) {
        const before: StatusLists = { approvedItems, unapprovedItems };
        pendingLists.current = { ...before };
        queueMicrotask(() => {
          const after = pendingLists.current;
          pendingLists.current = undefined;
          if (!after) return;
          const keys = new Set([
            ...before.approvedItems,
            ...before.unapprovedItems,
            ...after.approvedItems,
            ...after.unapprovedItems,
          ]);
          keys.forEach((key) => {
            const status = getStatus(after, key);
            if (status !== getStatus(before, key)) saveStatus(key, status);
          });
        });
      }
      Object.assign(pendingLists.current, change);
    },
    [approvedItems, unapprovedItems, saveStatus],
  );

  const onApprovedItemsChange = useCallback(
    (items: string[]) => gatherChange({ approvedItems: items }),
    [gatherChange],
  );
  const onUnapprovedItemsChange = useCallback(
    (items: string[]) => gatherChange({ unapprovedItems: items }),
    [gatherChange],
  );

  return { approvedItems, unapprovedItems, onApprovedItemsChange, onUnapprovedItemsChange };
}
