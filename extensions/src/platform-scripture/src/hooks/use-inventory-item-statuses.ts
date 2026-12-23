import papi, { logger } from '@papi/frontend';
import { useData, useDataProvider, useLocalizedStrings } from '@papi/frontend/react';
import {
  formatReplacementString,
  getErrorMessage,
  isPlatformError,
  resolveLocalizedString,
} from 'platform-bible-utils';
import type { LocalizeKey } from 'platform-bible-utils';
import type { InventoryItemStatus, InventoryItemStatusSelector } from 'platform-scripture';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isSyncEditBlockedError, notifySyncEditBlocked } from '../sync-edit-blocked.util';
import { useOnSyncWriteLockReleased } from './use-sync-write-lock-release';

/** Tells the user that an item's status couldn't be saved, and why */
const STATUS_NOT_SAVED_KEY = '%webView_inventory_statusNotSaved%' satisfies LocalizeKey;
const STATUS_NOT_SAVED_KEYS: LocalizeKey[] = [STATUS_NOT_SAVED_KEY];

const NO_STATUSES: InventoryItemStatus[] = [];

type StatusLists = { approvedItems: string[]; unapprovedItems: string[] };

/** `true` for an approved item, `false` for an unapproved one, `undefined` for one with no status */
function getStatus(lists: StatusLists, key: string): boolean | undefined {
  if (lists.approvedItems.includes(key)) return true;
  if (lists.unapprovedItems.includes(key)) return false;
  return undefined;
}

/** A status sent for an item, and whether the provider has saved it */
type SentStatus = { status: boolean | undefined; isSaved: boolean };

/**
 * === NEW IN PT10 === The statuses of an inventory's items, read and saved through the inventory
 * data provider, which keeps them in the project's checking settings under Paratext 9's names.
 * Those are the lists the inventory's check reads.
 *
 * The change callbacks take the whole new list, as the Inventory component reports them. One status
 * change reports both lists in turn, so the changes are gathered and each item whose status changed
 * is saved once, on its own, with the status the two lists give it together.
 *
 * A changed status shows at once, until the provider's statuses report it. Saves for one item go
 * one after another, so a quick correction reaches the project last.
 *
 * If a sync refuses the read, the statuses are read again once the sync stops blocking the project.
 * The hook also says whether the statuses are being read, and why a read failed, so the window can
 * show both instead of showing every item as undecided.
 *
 * @param projectId Project whose statuses to read, or `undefined` to read none
 * @param inventoryId Inventory whose statuses to read, or `undefined` to read none
 */
export function useInventoryItemStatuses(
  projectId: string | undefined,
  inventoryId: string | undefined,
) {
  const isEnabled = !!projectId && !!inventoryId;
  const [readCount, setReadCount] = useState(0);
  const selector = useMemo<InventoryItemStatusSelector>(
    () => ({ projectId: projectId ?? '', inventoryId: inventoryId ?? '' }),
    // `readCount` isn't read: each new count makes a new selector, which the data hook reads again
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [projectId, inventoryId, readCount],
  );
  const dataProviderName = isEnabled ? 'platformScripture.inventoryDataProvider' : undefined;
  const [statusesPossiblyError, , isReading] = useData(dataProviderName).InventoryItemStatus(
    selector,
    NO_STATUSES,
  );
  const inventoryDataProvider = useDataProvider(dataProviderName);

  const isReadRefusedBySync = isSyncEditBlockedError(statusesPossiblyError);
  useOnSyncWriteLockReleased(isEnabled ? projectId : undefined, () => {
    if (isReadRefusedBySync) setReadCount((count) => count + 1);
  });

  const statuses = useMemo(() => {
    if (isPlatformError(statusesPossiblyError)) {
      logger.warn(
        `Error getting inventory item statuses: ${getErrorMessage(statusesPossiblyError)}`,
      );
      return NO_STATUSES;
    }
    return statusesPossiblyError;
  }, [statusesPossiblyError]);

  const [sentStatuses, setSentStatuses] = useState<ReadonlyMap<string, SentStatus>>(new Map());

  // The provider's statuses now report every saved status. A read can still be older than the
  // latest save, and then shows the old status until the read that save's update starts arrives.
  // Keeping each saved status until a read confirms it would hide that, but a read that disagrees
  // may instead hold a newer change made elsewhere, and reads carry nothing to tell the two apart:
  // kept, such a status could show forever.
  useEffect(() => {
    setSentStatuses((sent) => {
      if (![...sent.values()].some((entry) => entry.isSaved)) return sent;
      return new Map([...sent].filter(([, entry]) => !entry.isSaved));
    });
  }, [statuses]);

  const { approvedItems, unapprovedItems } = useMemo(() => {
    const approved = new Set(statuses.filter((item) => item.isValid).map((item) => item.key));
    const unapproved = new Set(statuses.filter((item) => !item.isValid).map((item) => item.key));
    sentStatuses.forEach(({ status }, key) => {
      approved.delete(key);
      unapproved.delete(key);
      if (status === true) approved.add(key);
      if (status === false) unapproved.add(key);
    });
    return { approvedItems: [...approved], unapprovedItems: [...unapproved] };
  }, [statuses, sentStatuses]);

  const [localizedStrings] = useLocalizedStrings(STATUS_NOT_SAVED_KEYS);
  const statusNotSavedTemplate = resolveLocalizedString(
    localizedStrings[STATUS_NOT_SAVED_KEY],
    'The status of "{item}" couldn\'t be saved. {reason}',
  );

  /** Saves the status, and says whether it was saved */
  const saveStatus = useCallback(
    async (key: string, status: boolean | undefined) => {
      if (!inventoryDataProvider) {
        logger.error(`Could not save the status of "${key}": the inventory is not available`);
        return false;
      }
      try {
        await inventoryDataProvider.setInventoryItemStatus({ ...selector, key }, status);
        return true;
      } catch (error) {
        // The write-gate refuses the change while an automatic Send/Receive syncs the project
        if (isSyncEditBlockedError(error)) {
          notifySyncEditBlocked();
          return false;
        }
        // Say why, so a user the project refuses (an Observer, say) knows the click can't take
        const reason = getErrorMessage(error);
        logger.error(`Error saving the status of "${key}": ${reason}`);
        papi.notifications
          .send({
            message: formatReplacementString(statusNotSavedTemplate, { item: key, reason }),
            severity: 'error',
          })
          .catch((e) =>
            logger.warn(`Failed to send the status-not-saved notification: ${getErrorMessage(e)}`),
          );
        return false;
      }
    },
    [inventoryDataProvider, selector, statusNotSavedTemplate],
  );

  // The last save queued for each item. One that has finished stays, already settled.
  const lastSaves = useRef(new Map<string, Promise<void>>());

  const sendStatus = useCallback(
    (key: string, status: boolean | undefined) => {
      const sent: SentStatus = { status, isSaved: false };
      setSentStatuses((sentNow) => new Map(sentNow).set(key, sent));
      const save = (async () => {
        await lastSaves.current.get(key);
        const isSaved = await saveStatus(key, status);
        setSentStatuses((sentNow) => {
          // A later change of the item replaced this one
          if (sentNow.get(key) !== sent) return sentNow;
          const next = new Map(sentNow);
          // A status that wasn't saved shows the provider's status again
          if (isSaved) next.set(key, { status, isSaved: true });
          else next.delete(key);
          return next;
        });
      })();
      lastSaves.current.set(key, save);
    },
    [saveStatus],
  );

  // The lists reported so far in the current tick. The Inventory component calls both change
  // callbacks synchronously, so a microtask queued by the first runs after both and sees the final
  // lists.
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
            if (status !== getStatus(before, key)) sendStatus(key, status);
          });
        });
      }
      Object.assign(pendingLists.current, change);
    },
    [approvedItems, unapprovedItems, sendStatus],
  );

  const onApprovedItemsChange = useCallback(
    (items: string[]) => gatherChange({ approvedItems: items }),
    [gatherChange],
  );
  const onUnapprovedItemsChange = useCallback(
    (items: string[]) => gatherChange({ unapprovedItems: items }),
    [gatherChange],
  );

  return {
    approvedItems,
    unapprovedItems,
    onApprovedItemsChange,
    onUnapprovedItemsChange,
    /** Whether the statuses are being read. Never while the hook reads nothing. */
    areStatusesLoading: isEnabled && isReading,
    /** Why the last read failed, or `undefined` if it didn't */
    statusesReadError: isPlatformError(statusesPossiblyError) ? statusesPossiblyError : undefined,
  };
}
