import { ReactNode, useLayoutEffect, useRef } from 'react';
import { computeTabRun, TabRunAnchor, TabRunResult } from './tab-run.util';
import { TabListMetrics } from './use-tab-list-metrics.hook';

/** A tab of the group: its key and rc-dock's header for it */
export type PaneTab = { key: string; header: ReactNode };

/**
 * Decides which contiguous run of the group's tabs the bar draws, from the measured widths, and
 * keeps the run steady between renders.
 *
 * @param tabs The group's tabs, in order
 * @param activeKey Key of the active tab
 * @param metrics The measured widths, or `undefined` until measured
 * @param reserveCloseRoom Whether the active tab's floor includes room for its close button
 * @returns The run: which tabs are drawn, and whether any are left for the overflow list
 */
export function useTabRun({
  tabs,
  activeKey,
  metrics,
  reserveCloseRoom,
}: {
  tabs: PaneTab[];
  activeKey?: string;
  metrics?: TabListMetrics;
  reserveCloseRoom: boolean;
}): TabRunResult {
  // With no active tab among them (briefly, while tabs change), the run is decided from the first
  // tab
  const activeIndex = Math.max(
    0,
    tabs.findIndex((tab) => tab.key === activeKey),
  );

  const previousRunRef = useRef<TabRunAnchor | undefined>(undefined);
  // The last measured run, while it overflowed: how many tabs it showed from which first tab
  const lastOverflowingRunRef = useRef<
    { firstKey: string; startIndex: number; shownCount: number } | undefined
  >(undefined);
  // Until the measuring row has measured the current tabs (one render after tabs are added or
  // removed, re-measured before paint), the last run is kept for the next. Meanwhile a bar that
  // overflowed shows as many tabs as it did from the same first tab, so the overflow button and the
  // list's rows (and a row's focus) are not removed and added again; any other bar draws every tab.
  const isMeasured = !!metrics && metrics.floors.length === tabs.length;
  let run: TabRunResult = { start: 0, end: tabs.length, isOverflowing: false };
  if (!isMeasured && lastOverflowingRunRef.current && tabs.length > 0) {
    const { firstKey, startIndex, shownCount } = lastOverflowingRunRef.current;
    const firstIndex = tabs.findIndex((tab) => tab.key === firstKey);
    const start = Math.min(firstIndex >= 0 ? firstIndex : startIndex, tabs.length - 1);
    const end = Math.min(tabs.length, start + shownCount);
    run = { start, end, isOverflowing: end - start < tabs.length };
  }
  if (metrics && isMeasured) {
    run = computeTabRun({
      tabs: tabs.map((tab, index) => ({ key: tab.key, floor: metrics.floors[index] })),
      activeKey: tabs[activeIndex]?.key,
      // No room for a close button when no tab is active, as none shows one
      activeFloor:
        (metrics.floors[activeIndex] ?? 0) + (reserveCloseRoom ? metrics.closeButtonRoomPx : 0),
      roomPx: metrics.roomPx,
      overflowButtonPx: metrics.overflowButtonPx,
      previous: previousRunRef.current,
    });
  }
  useLayoutEffect(() => {
    if (!isMeasured) return;

    const first = tabs[run.start];
    previousRunRef.current = first ? { firstKey: first.key, startIndex: run.start } : undefined;
    lastOverflowingRunRef.current =
      first && run.isOverflowing
        ? { firstKey: first.key, startIndex: run.start, shownCount: run.end - run.start }
        : undefined;
  });

  return run;
}
