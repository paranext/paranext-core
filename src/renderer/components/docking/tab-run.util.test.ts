import { describe, expect, it } from 'vitest';
import { computeTabRun, TabRunInput } from './tab-run.util';

/** Inactive floor of every tab in these tests unless a test says otherwise. */
const FLOOR = 100;
/** Active floor: the active tab also carries its close button. */
const ACTIVE_FLOOR = 120;
const BUTTON = 30;

/** Keys `t1`…`tN`, so the tests read in 1-based tab numbers. */
function keys(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `t${index + 1}`);
}

/**
 * Room for exactly `count` tabs at {@link FLOOR}, one of them active, plus the overflow button —
 * with a little slack so the edge isn't exact.
 */
function roomFor(count: number): number {
  return (count - 1) * FLOOR + ACTIVE_FLOOR + BUTTON + 5;
}

function input(overrides: Partial<TabRunInput> & Pick<TabRunInput, 'tabs'>): TabRunInput {
  return {
    activeKey: overrides.tabs[0]?.key,
    activeFloor: ACTIVE_FLOOR,
    roomPx: roomFor(4),
    overflowButtonPx: BUTTON,
    previous: undefined,
    ...overrides,
  };
}

function tabs(count: number, floor = FLOOR) {
  return keys(count).map((key) => ({ key, floor }));
}

/** The keys of the shown run, in order. */
function shown(result: ReturnType<typeof computeTabRun>, count: number): string[] {
  return keys(count).slice(result.start, result.end);
}

describe('computeTabRun', () => {
  it('shows every tab and reports no overflow when all fit', () => {
    const result = computeTabRun(input({ tabs: tabs(3), roomPx: roomFor(4) }));

    expect(result).toEqual({ start: 0, end: 3, isOverflowing: false });
  });

  it('counts the active tab at its own floor when deciding whether all fit', () => {
    // Four inactive floors fit exactly; the active tab's larger floor does not.
    const result = computeTabRun(input({ tabs: tabs(4), roomPx: 4 * FLOOR + 10 }));

    expect(result.isOverflowing).toBe(true);
  });

  it("walks the spec's 1–8 example: slide only as far as needed", () => {
    const allTabs = tabs(8);
    const first = computeTabRun(input({ tabs: allTabs, activeKey: 't1' }));
    expect(shown(first, 8)).toEqual(['t1', 't2', 't3', 't4']);
    expect(first.isOverflowing).toBe(true);

    const second = computeTabRun(
      input({ tabs: allTabs, activeKey: 't6', previous: { firstKey: 't1', startIndex: 0 } }),
    );
    expect(shown(second, 8)).toEqual(['t3', 't4', 't5', 't6']);

    const third = computeTabRun(
      input({ tabs: allTabs, activeKey: 't4', previous: { firstKey: 't3', startIndex: 2 } }),
    );
    expect(shown(third, 8)).toEqual(['t3', 't4', 't5', 't6']);

    const fourth = computeTabRun(
      input({ tabs: allTabs, activeKey: 't1', previous: { firstKey: 't3', startIndex: 2 } }),
    );
    expect(shown(fourth, 8)).toEqual(['t1', 't2', 't3', 't4']);
  });

  it('grows to the right first when the bar widens', () => {
    const result = computeTabRun(
      input({
        tabs: tabs(8),
        activeKey: 't4',
        roomPx: roomFor(5),
        previous: { firstKey: 't3', startIndex: 2 },
      }),
    );

    expect(shown(result, 8)).toEqual(['t3', 't4', 't5', 't6', 't7']);
  });

  it('grows to the left once the run already ends at the last tab', () => {
    const result = computeTabRun(
      input({
        tabs: tabs(8),
        activeKey: 't8',
        roomPx: roomFor(5),
        previous: { firstKey: 't5', startIndex: 4 },
      }),
    );

    expect(shown(result, 8)).toEqual(['t4', 't5', 't6', 't7', 't8']);
  });

  it('fills the bar again after a tab in the run at the end is closed', () => {
    // 5–8 were shown; 7 closed, leaving 1–6 and 8. The run must pull 4 in rather than leave a gap.
    const remaining = tabs(8).filter((tab) => tab.key !== 't7');
    const result = computeTabRun(
      input({ tabs: remaining, activeKey: 't8', previous: { firstKey: 't5', startIndex: 4 } }),
    );

    expect(remaining.slice(result.start, result.end).map((tab) => tab.key)).toEqual([
      't4',
      't5',
      't6',
      't8',
    ]);
  });

  it('keeps the same first tab when a tab before the run is removed', () => {
    const remaining = tabs(8).filter((tab) => tab.key !== 't1');
    const result = computeTabRun(
      input({ tabs: remaining, activeKey: 't4', previous: { firstKey: 't3', startIndex: 2 } }),
    );

    expect(remaining.slice(result.start, result.end).map((tab) => tab.key)).toEqual([
      't3',
      't4',
      't5',
      't6',
    ]);
  });

  it('keeps the same first tab when a tab is added before the run', () => {
    const withNew = [{ key: 'new', floor: FLOOR }, ...tabs(8)];
    const result = computeTabRun(
      input({ tabs: withNew, activeKey: 't4', previous: { firstKey: 't3', startIndex: 2 } }),
    );

    expect(withNew.slice(result.start, result.end).map((tab) => tab.key)).toEqual([
      't3',
      't4',
      't5',
      't6',
    ]);
  });

  it('starts at the same position when the first shown tab itself was closed', () => {
    const remaining = tabs(8).filter((tab) => tab.key !== 't3');
    const result = computeTabRun(
      input({ tabs: remaining, activeKey: 't5', previous: { firstKey: 't3', startIndex: 2 } }),
    );

    expect(remaining.slice(result.start, result.end).map((tab) => tab.key)).toEqual([
      't4',
      't5',
      't6',
      't7',
    ]);
  });

  it('shows the active tab alone when even it is wider than the room', () => {
    const result = computeTabRun(input({ tabs: tabs(5), activeKey: 't3', roomPx: 50 }));

    expect(result).toEqual({ start: 2, end: 3, isOverflowing: true });
  });

  it('reports no overflow when the only tab is wider than the room and so is the whole run', () => {
    const result = computeTabRun(input({ tabs: tabs(1), activeKey: 't1', roomPx: 50 }));

    expect(result).toEqual({ start: 0, end: 1, isOverflowing: false });
  });

  it('fits more tabs when their floors are short', () => {
    const mixed = [
      { key: 't1', floor: FLOOR },
      { key: 't2', floor: 40 },
      { key: 't3', floor: 40 },
      { key: 't4', floor: FLOOR },
      { key: 't5', floor: FLOOR },
      { key: 't6', floor: FLOOR },
    ];
    // Room for t1 (active) + t2 + t3 + t4 with the button, but not t5 as well.
    const roomPx = ACTIVE_FLOOR + 40 + 40 + FLOOR + BUTTON + 5;
    const result = computeTabRun(input({ tabs: mixed, activeKey: 't1', roomPx }));

    expect(mixed.slice(result.start, result.end).map((tab) => tab.key)).toEqual([
      't1',
      't2',
      't3',
      't4',
    ]);
  });

  it('shows fewer tabs when their floors are long', () => {
    const result = computeTabRun(input({ tabs: tabs(8, 200), activeKey: 't1' }));

    // roomFor(4) is 455 px: the active 120 + one 200 fits with the button, a second 200 does not.
    expect(shown(result, 8)).toEqual(['t1', 't2']);
  });

  it('reserves the overflow button: a run that would fit without it shows one tab fewer', () => {
    // Exactly four tabs fit without the button, so with five tabs (overflowing) only three do.
    const roomPx = 3 * FLOOR + ACTIVE_FLOOR + 5;
    const result = computeTabRun(input({ tabs: tabs(5), activeKey: 't1', roomPx }));

    expect(shown(result, 5)).toEqual(['t1', 't2', 't3']);
  });

  it('treats an unknown active key as the first tab', () => {
    const result = computeTabRun(input({ tabs: tabs(8), activeKey: 'gone' }));

    expect(shown(result, 8)).toEqual(['t1', 't2', 't3', 't4']);
  });

  it('returns an empty run for no tabs', () => {
    expect(computeTabRun(input({ tabs: [] }))).toEqual({
      start: 0,
      end: 0,
      isOverflowing: false,
    });
  });
});
