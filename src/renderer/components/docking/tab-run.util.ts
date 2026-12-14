/** One tab as the run sees it: its key and the narrowest width it can be drawn at while inactive. */
export type TabRunTab = { key: string; floor: number };

/**
 * Where the last run started: its first tab by key and by index. The key keeps the run on the same
 * tabs when tabs before it are added or removed; the index is used when that tab is gone.
 */
export type TabRunAnchor = { firstKey: string; startIndex: number };

export type TabRunInput = {
  /** Every tab of the group, in tab order. */
  tabs: TabRunTab[];
  /** Key of the active tab. An unknown key counts as the first tab. */
  activeKey: string | undefined;
  /** The active tab's floor, which is wider than its inactive floor because it carries its "x". */
  activeFloor: number;
  /** Width available for tabs and the overflow button. */
  roomPx: number;
  /** Width the overflow button takes; reserved only while some tabs are not shown. */
  overflowButtonPx: number;
  /** Where the last run started, if there was one. */
  previous: TabRunAnchor | undefined;
};

export type TabRunResult = {
  /** Index of the first shown tab. */
  start: number;
  /** Index after the last shown tab. */
  end: number;
  /** Whether some tabs are not shown, so the overflow button is needed. */
  isOverflowing: boolean;
};

/**
 * Decides which contiguous run of tabs a tab bar that never scrolls shows.
 *
 * - When every tab fits at its floor, every tab is shown.
 * - Otherwise the run holds whole tabs only, always includes the active tab, and leaves room for the
 *   overflow button. It starts where the last run started and slides only as far as needed to
 *   include the active tab. Then it takes in tabs to its right while they fit, then tabs to its
 *   left, so the bar stays full while tabs are left out.
 * - A tab wider than the whole room is shown alone when it is active.
 *
 * The result is decided from floors rather than drawn widths, so drawing the run cannot change it.
 * It is in logical tab order, the same for left-to-right and right-to-left layouts.
 */
export function computeTabRun({
  tabs,
  activeKey,
  activeFloor,
  roomPx,
  overflowButtonPx,
  previous,
}: TabRunInput): TabRunResult {
  const count = tabs.length;
  if (count === 0) return { start: 0, end: 0, isOverflowing: false };

  const activeIndex = Math.max(
    0,
    tabs.findIndex((tab) => tab.key === activeKey),
  );
  const widthAt = (index: number) => (index === activeIndex ? activeFloor : tabs[index].floor);

  let total = 0;
  for (let index = 0; index < count; index += 1) total += widthAt(index);
  if (total <= roomPx) return { start: 0, end: count, isOverflowing: false };

  const room = roomPx - overflowButtonPx;

  let start = 0;
  if (previous) {
    const keyIndex = tabs.findIndex((tab) => tab.key === previous.firstKey);
    start = keyIndex >= 0 ? keyIndex : Math.min(previous.startIndex, count - 1);
  }
  if (activeIndex < start) start = activeIndex;

  // Take in tabs from `start` while they fit.
  let end = start;
  let used = 0;
  while (end < count && used + widthAt(end) <= room) {
    used += widthAt(end);
    end += 1;
  }

  if (activeIndex >= end) {
    // Slide right only as far as needed: the active tab becomes the last one, and the run starts at
    // the leftmost tab from which everything up to the active tab still fits.
    start = activeIndex;
    used = widthAt(activeIndex);
    while (start > 0 && used + widthAt(start - 1) <= room) {
      start -= 1;
      used += widthAt(start);
    }
    end = activeIndex + 1;
  }

  // Fill leftover room: tabs to the right first, then tabs to the left.
  while (end < count && used + widthAt(end) <= room) {
    used += widthAt(end);
    end += 1;
  }
  while (start > 0 && used + widthAt(start - 1) <= room) {
    start -= 1;
    used += widthAt(start);
  }

  // A run that still covers every tab (one tab wider than the room) leaves nothing to list.
  return { start, end, isOverflowing: end - start < count };
}
