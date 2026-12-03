import { describe, expect, it, vi } from 'vitest';
import { DockDropEdge } from 'rc-dock/lib/DockDropEdge';
import {
  getTabGroupDropRegion,
  SPLIT_BAND_FRACTION,
  SPLIT_BAND_MAX_DEPTH,
  TabGroupDropRegionRect,
} from './tab-group-drop-region.util';
import { createDragState } from './__tests__/rc-dock.test-utils';

/** A rect at (`left`, `top`) of the given size. */
function rect(left: number, top: number, width: number, height: number): TabGroupDropRegionRect {
  return { left, top, right: left + width, bottom: top + height };
}

describe('getTabGroupDropRegion', () => {
  // 400 × 300 at (100, 50): bands are 120 px (left/right) and 90 px (top/bottom) deep.
  const small = rect(100, 50, 400, 300);

  it('joins at the center', () => {
    expect(getTabGroupDropRegion(small, { x: 300, y: 200 })).toBe('join');
  });

  it.each([
    ['left', { x: 101, y: 200 }],
    ['right', { x: 499, y: 200 }],
    ['top', { x: 300, y: 51 }],
    ['bottom', { x: 300, y: 349 }],
  ] as const)('splits %s in that side’s band', (side, point) => {
    expect(getTabGroupDropRegion(small, point)).toBe(side);
  });

  it('puts the band boundary in the center: exactly one band deep joins, just short of it splits', () => {
    expect(getTabGroupDropRegion(small, { x: 100 + 120, y: 200 })).toBe('join');
    expect(getTabGroupDropRegion(small, { x: 100 + 119.9, y: 200 })).toBe('left');
    expect(getTabGroupDropRegion(small, { x: 300, y: 50 + 90 })).toBe('join');
    expect(getTabGroupDropRegion(small, { x: 300, y: 50 + 89.9 })).toBe('top');
  });

  it('caps each band at SPLIT_BAND_MAX_DEPTH on a long dimension, growing the center instead', () => {
    const wide = rect(0, 0, 2000, 1200);
    expect(SPLIT_BAND_MAX_DEPTH).toBe(150);
    expect(getTabGroupDropRegion(wide, { x: 149, y: 600 })).toBe('left');
    expect(getTabGroupDropRegion(wide, { x: 150, y: 600 })).toBe('join');
    expect(getTabGroupDropRegion(wide, { x: 1000, y: 1200 - 149 })).toBe('bottom');
    expect(getTabGroupDropRegion(wide, { x: 1000, y: 1200 - 150 })).toBe('join');
  });

  it('in a corner, picks the side the point is proportionally closest to', () => {
    // 60 px from the left (0.5 band) and 30 px from the top (0.33 band): top wins.
    expect(getTabGroupDropRegion(small, { x: 160, y: 80 })).toBe('top');
    // 12 px from the left (0.1 band) and 45 px from the top (0.5 band): left wins.
    expect(getTabGroupDropRegion(small, { x: 112, y: 95 })).toBe('left');
  });

  it('breaks an exact tie left, right, top, bottom', () => {
    // Top-left corner itself: 0 from both left and top.
    expect(getTabGroupDropRegion(small, { x: 100, y: 50 })).toBe('left');
    // Bottom-right corner: 0 from right and bottom.
    expect(getTabGroupDropRegion(small, { x: 500, y: 350 })).toBe('right');
    // A square: equal distance from top and bottom at mid-height near neither side band.
    const square = rect(0, 0, 100, 100);
    expect(getTabGroupDropRegion(square, { x: 50, y: 0 })).toBe('top');
  });

  it('returns undefined outside the rect', () => {
    expect(getTabGroupDropRegion(small, { x: 99, y: 200 })).toBeUndefined();
    expect(getTabGroupDropRegion(small, { x: 300, y: 351 })).toBeUndefined();
  });

  it('returns undefined for a rect with no area, or a non-finite point', () => {
    expect(getTabGroupDropRegion(rect(0, 0, 0, 100), { x: 0, y: 50 })).toBeUndefined();
    expect(getTabGroupDropRegion(rect(0, 0, 100, 0), { x: 50, y: 0 })).toBeUndefined();
    expect(getTabGroupDropRegion(small, { x: Number.NaN, y: 200 })).toBeUndefined();
  });

  it('uses the fraction rc-dock uses', () => {
    expect(SPLIT_BAND_FRACTION).toBe(0.3);
  });

  // The contract this function exists to keep: in-window drags hit-test rc-dock's own edge layer
  // around the center target, so wherever this says "split", rc-dock must agree on the side, and
  // wherever this says "join", rc-dock must be past its split threshold (where, with this app's
  // `floatable: false`, it would otherwise have split toward the nearest edge).
  describe('agrees with rc-dock DockDropEdge.getDirection', () => {
    const rects = [small, rect(0, 0, 2000, 1200), rect(10, 20, 180, 900), rect(0, 0, 640, 90)];

    function rcDockDirection(contentRect: TabGroupDropRegionRect, x: number, y: number) {
      const edge = new DockDropEdge({
        panelData: { id: 'p', tabs: [], group: 'g' },
        panelElement: document.createElement('div'),
        dropFromPanel: { id: 'q', tabs: [], group: 'g' },
      });
      const element = document.createElement('div');
      vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(
        DOMRect.fromRect({
          x: contentRect.left,
          y: contentRect.top,
          width: contentRect.right - contentRect.left,
          height: contentRect.bottom - contentRect.top,
        }),
      );
      edge.getRef(element);
      // `getDirection` reads only the pointer from its drag state.
      const dragState = createDragState(undefined, undefined, { clientX: x, clientY: y });
      // `floatable: false` on every group in this app; with `true` the center returns 'float', which
      // marks exactly the region this app turns into a join.
      return edge.getDirection(dragState, { floatable: true }, false, 2).direction;
    }

    it.each(rects.map((r, i) => [i, r] as const))('rect #%i on a grid of points', (_, r) => {
      const steps = 40;
      for (let i = 0; i <= steps; i += 1) {
        for (let j = 0; j <= steps; j += 1) {
          const x = r.left + ((r.right - r.left) * i) / steps;
          const y = r.top + ((r.bottom - r.top) * j) / steps;
          const ours = getTabGroupDropRegion(r, { x, y });
          const theirs = rcDockDirection(r, x, y);
          expect({ x, y, region: ours === 'join' ? 'float' : ours }).toEqual({
            x,
            y,
            region: theirs,
          });
        }
      }
    });
  });
});
