import { describe, expect, test } from 'vitest';
import { getTearOffWindowBounds } from '@main/window-bounds.util';
import { NewWindowPlacement } from '@shared/models/tab-drag.model';

const WORK_AREA = { x: 0, y: 0, width: 1920, height: 1040 };
const MIN = { width: 900, height: 400 };

const PLACEMENT: NewWindowPlacement = {
  dropPoint: { x: 700, y: 300 },
  tabGroupSize: { width: 1000, height: 600 },
  grabOffset: { x: 40, y: 12 },
  dockOffset: { x: 8, y: 47 },
  dockChrome: { width: 16, height: 55 },
};

describe('getTearOffWindowBounds', () => {
  test('puts the point the pointer held the tab at under the drop point, sized like the tab group', () => {
    expect(getTearOffWindowBounds(PLACEMENT, WORK_AREA, MIN)).toEqual({
      // 700 − 40 grab − 8 dock inset
      x: 652,
      // 300 − 12 grab − 47 toolbar
      y: 241,
      width: 1016,
      height: 655,
    });
  });

  test('is never smaller than the minimum window size', () => {
    const bounds = getTearOffWindowBounds(
      { ...PLACEMENT, dropPoint: { x: 300, y: 200 }, tabGroupSize: { width: 200, height: 100 } },
      WORK_AREA,
      MIN,
    );

    expect(bounds.width).toBe(900);
    expect(bounds.height).toBe(400);
  });

  test('moves back onto the work area when the drop is near its right or bottom edge', () => {
    const bounds = getTearOffWindowBounds(
      { ...PLACEMENT, dropPoint: { x: 1900, y: 1030 } },
      WORK_AREA,
      MIN,
    );

    expect(bounds.x + bounds.width).toBe(1920);
    expect(bounds.y + bounds.height).toBe(1040);
  });

  test('moves back onto the work area when the drop is near its left or top edge', () => {
    const bounds = getTearOffWindowBounds(
      { ...PLACEMENT, dropPoint: { x: 10, y: 5 } },
      WORK_AREA,
      MIN,
    );

    expect(bounds.x).toBe(0);
    expect(bounds.y).toBe(0);
  });

  test('shrinks to fit a work area smaller than the tab group', () => {
    const smallScreen = { x: -1536, y: 253, width: 1536, height: 913 };
    const bounds = getTearOffWindowBounds(
      { ...PLACEMENT, dropPoint: { x: -700, y: 600 }, tabGroupSize: { width: 2400, height: 1300 } },
      smallScreen,
      MIN,
    );

    expect(bounds).toEqual({ x: -1536, y: 253, width: 1536, height: 913 });
  });

  test('keeps the minimum width on a work area narrower than it, starting at its left edge', () => {
    // Electron's `minWidth` would widen a narrower window anyway, pushing it past the right edge
    const narrowScreen = { x: 100, y: 0, width: 800, height: 1040 };
    const bounds = getTearOffWindowBounds(
      { ...PLACEMENT, dropPoint: { x: 600, y: 300 } },
      narrowScreen,
      MIN,
    );

    expect(bounds.width).toBe(900);
    expect(bounds.x).toBe(100);
  });

  test('keeps the window on a display left of and below the primary display', () => {
    const leftScreen = { x: -1536, y: 253, width: 1536, height: 913 };
    const bounds = getTearOffWindowBounds(
      { ...PLACEMENT, dropPoint: { x: -1200, y: 600 }, tabGroupSize: { width: 600, height: 400 } },
      leftScreen,
      MIN,
    );

    expect(bounds.x).toBe(-1200 - 40 - 8);
    expect(bounds.y).toBe(600 - 12 - 47);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(0);
  });
});
