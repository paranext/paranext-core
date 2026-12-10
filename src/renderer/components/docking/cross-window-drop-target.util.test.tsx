import { afterEach, describe, expect, it, vi } from 'vitest';
import DockLayout, { BoxData, PanelData, TabGroup } from 'rc-dock';
import { DockDropEdge } from 'rc-dock/lib/DockDropEdge';
import {
  CrossWindowDockHit,
  getActualSplitDepth,
  getCrossWindowDrop,
  getRequestedSplitDepth,
  hitTestCrossWindowDock,
  resolveCrossWindowDrop,
} from './cross-window-drop-target.util';

/** A rect at (`left`, `top`) of the given size */
function rect(left: number, top: number, width: number, height: number) {
  return { left, top, right: left + width, bottom: top + height };
}

describe('getCrossWindowDrop', () => {
  // A 100 px wide tab hit area at x 200..300
  const tab: CrossWindowDockHit = {
    kind: 'tab',
    tabGroupId: 'group',
    tabId: 'tab-b',
    tabRect: rect(200, 10, 100, 30),
  };
  // 400 × 300 content at (100, 50): bands are 120 px (left/right) and 90 px (top/bottom) deep
  const docked: CrossWindowDockHit = {
    kind: 'content',
    tabGroupId: 'group',
    contentRect: rect(100, 50, 400, 300),
    hasSplitBands: true,
  };
  const floating: CrossWindowDockHit = { ...docked, hasSplitBands: false };

  it.each([
    ['a tab header, leading half', tab, { x: 230, y: 20 }, 'before-tab'],
    ['a tab header, exactly at its midpoint', tab, { x: 250, y: 20 }, 'before-tab'],
    ['a tab header, trailing half', tab, { x: 251, y: 20 }, 'after-tab'],
  ] as const)('joins next to the tab on %s', (_, hit, point, position) => {
    expect(getCrossWindowDrop(hit, point)).toEqual({
      placement: { kind: 'join', tabGroupId: 'group', nextTo: { tabId: 'tab-b', position } },
      indicatorDirection: position,
    });
  });

  it('appends on the rest of a tab bar', () => {
    expect(getCrossWindowDrop({ kind: 'tabBar', tabGroupId: 'group' }, { x: 0, y: 0 })).toEqual({
      placement: { kind: 'join', tabGroupId: 'group' },
      indicatorDirection: 'middle',
    });
  });

  it('appends on the center of a tab group', () => {
    expect(getCrossWindowDrop(docked, { x: 300, y: 200 })).toEqual({
      placement: { kind: 'join', tabGroupId: 'group' },
      indicatorDirection: 'middle',
    });
  });

  it.each([
    ['left', { x: 110, y: 200 }],
    ['right', { x: 490, y: 200 }],
    ['top', { x: 300, y: 60 }],
    ['bottom', { x: 300, y: 340 }],
  ] as const)('splits toward the %s band', (side, point) => {
    expect(getCrossWindowDrop(docked, point)).toEqual({
      placement: { kind: 'split', tabGroupId: 'group', side },
      indicatorDirection: side,
    });
  });

  it.each([
    ['center', { x: 300, y: 200 }],
    ['left band', { x: 110, y: 200 }],
    ['bottom band', { x: 300, y: 340 }],
  ])('joins a floating tab group from its %s: it has no split bands', (_, point) => {
    expect(getCrossWindowDrop(floating, point)).toEqual({
      placement: { kind: 'join', tabGroupId: 'group' },
      indicatorDirection: 'middle',
    });
  });

  it.each([
    ['no hit', undefined, { x: 300, y: 200 }],
    ['a point outside the content', docked, { x: 99, y: 200 }],
    [
      'content with no area (a collapsed or hidden tab group)',
      { ...docked, contentRect: rect(100, 50, 0, 0) },
      { x: 100, y: 50 },
    ],
    ['a tab hit area with no width', { ...tab, tabRect: rect(200, 10, 0, 30) }, { x: 200, y: 20 }],
  ] as const)('offers nothing for %s', (_, hit, point) => {
    expect(getCrossWindowDrop(hit, point)).toBeUndefined();
  });
});

/** Gives `element` the rect `r` */
function place(element: Element, r: ReturnType<typeof rect>): void {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(
    DOMRect.fromRect({ x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top }),
  );
}

/**
 * A dock with one docked tab group `docked` (tabs `a` and `b`) and one floating tab group
 * `floating` (tab `c`), shaped like the DOM rc-dock and rc-tabs render.
 */
function buildDock(options: { disableDock?: boolean } = {}) {
  document.body.innerHTML = `
    <div class="dock-layout">
      <div class="dock-box">
        <div class="dock-panel" data-dockid="docked">
          <div class="dock-bar">
            <div class="dock-nav"><div class="dock-nav-wrap"><div class="dock-nav-list">
              <div class="dock-tab" id="tab-a"><div class="dock-tab-btn">A</div><div class="dock-tab-hit-area"></div></div>
              <div class="dock-tab" id="tab-b"><div class="dock-tab-btn">B</div><div class="dock-tab-hit-area"></div></div>
            </div></div>
            <div class="dock-extra-content"><button id="plus">+</button><div class="platform-tab-bar-drop-zone"></div></div></div>
          </div>
          <div class="dock-content" id="docked-content"><iframe id="docked-frame"></iframe></div>
        </div>
      </div>
      <div class="dock-fbox">
        <div class="dock-panel" data-dockid="floating">
          <div class="dock-bar"><div class="dock-nav"><div class="dock-nav-list">
            <div class="dock-tab"><div class="dock-tab-hit-area"></div></div>
          </div></div></div>
          <div class="dock-content" id="floating-content"></div>
        </div>
      </div>
    </div>
    <div id="dialog"></div>`;
  const root = document.querySelector<HTMLDivElement>('.dock-layout');
  const q = (selector: string) => {
    const found = document.querySelector<HTMLElement>(selector);
    if (!found) throw new Error(`test DOM has no ${selector}`);
    return found;
  };
  place(q('[data-dockid="docked"]'), rect(0, 0, 600, 430));
  place(q('[data-dockid="docked"] .dock-bar'), rect(0, 0, 600, 30));
  place(q('#tab-a .dock-tab-hit-area'), rect(10, 0, 100, 30));
  place(q('#tab-b .dock-tab-hit-area'), rect(110, 0, 100, 30));
  place(q('.platform-tab-bar-drop-zone'), rect(240, 0, 360, 30));
  place(q('[data-dockid="floating"]'), rect(700, 100, 200, 200));
  place(q('[data-dockid="floating"] .dock-bar'), rect(700, 100, 200, 30));

  const panels: Record<string, PanelData> = {
    docked: {
      id: 'docked',
      group: 'platform-bible',
      tabs: [
        { id: 'a', title: 'A', content: <div /> },
        { id: 'b', title: 'B', content: <div /> },
      ],
    },
    floating: {
      id: 'floating',
      group: 'platform-bible',
      tabs: [{ id: 'c', title: 'C', content: <div /> }],
    },
  };
  const group: TabGroup = { disableDock: options.disableDock };
  const stub = {
    getRootElement: () => root,
    find: (id: string) => panels[id],
    getGroup: () => group,
  };
  // A stub with only the members the code under test reads: a real DockLayout needs a mounted dock
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  const dockLayout = stub as unknown as DockLayout;
  return { dockLayout, q, panels };
}

// jsdom leaves `elementFromPoint` unimplemented; `pointAt` installs one per test, and the original (if
// any) is put back after every test so no test reuses another's
const originalElementFromPoint = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');
afterEach(() => {
  if (originalElementFromPoint)
    Object.defineProperty(document, 'elementFromPoint', originalElementFromPoint);
  else Reflect.deleteProperty(document, 'elementFromPoint');
});

/** Makes `document.elementFromPoint` return `element` */
function pointAt(element: Element | undefined): void {
  // `elementFromPoint` answers `null` for nothing there
  // eslint-disable-next-line no-null/no-null
  document.elementFromPoint = vi.fn().mockReturnValue(element ?? null);
}

describe('hitTestCrossWindowDock and resolveCrossWindowDrop', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('finds the tab under the point by its position in the tab bar, and draws on its hit area', () => {
    const { dockLayout, q } = buildDock();
    pointAt(q('#tab-b .dock-tab-btn'));

    const found = hitTestCrossWindowDock(dockLayout, { x: 190, y: 15 });

    expect(found?.hit).toEqual({
      kind: 'tab',
      tabGroupId: 'docked',
      tabId: 'b',
      tabRect: expect.objectContaining({ left: 110, right: 210 }),
    });
    expect(found?.indicatorElement).toBe(q('#tab-b .dock-tab-hit-area'));
    expect(resolveCrossWindowDrop(dockLayout, { x: 190, y: 15 })?.placement).toEqual({
      kind: 'join',
      tabGroupId: 'docked',
      nextTo: { tabId: 'b', position: 'after-tab' },
    });
  });

  it('treats the "+" button as the rest of the tab bar, drawn on the drop zone', () => {
    const { dockLayout, q } = buildDock();
    pointAt(q('#plus'));

    const found = hitTestCrossWindowDock(dockLayout, { x: 220, y: 15 });

    expect(found?.hit).toEqual({ kind: 'tabBar', tabGroupId: 'docked' });
    expect(found?.indicatorElement).toBe(q('.platform-tab-bar-drop-zone'));
  });

  it('draws on the whole tab bar when its drop zone has no width (a crowded bar)', () => {
    const { dockLayout, q } = buildDock();
    place(q('.platform-tab-bar-drop-zone'), rect(600, 0, 0, 30));
    pointAt(q('#plus'));

    expect(hitTestCrossWindowDock(dockLayout, { x: 220, y: 15 })?.indicatorElement).toBe(
      q('[data-dockid="docked"] .dock-bar'),
    );
  });

  it('measures a docked tab group’s content below its tab bar, through a web view’s iframe', () => {
    const { dockLayout, q } = buildDock();
    pointAt(q('#docked-frame'));

    const found = hitTestCrossWindowDock(dockLayout, { x: 300, y: 230 });

    expect(found?.hit).toEqual({
      kind: 'content',
      tabGroupId: 'docked',
      contentRect: { left: 0, top: 30, right: 600, bottom: 430 },
      hasSplitBands: true,
    });
    expect(found?.indicatorElement).toBe(q('[data-dockid="docked"]'));
    // 600 × 400 content: left band is 150 px (capped) deep
    expect(resolveCrossWindowDrop(dockLayout, { x: 20, y: 230 })?.placement).toEqual({
      kind: 'split',
      tabGroupId: 'docked',
      side: 'left',
    });
  });

  // Adding a tab to a tab group by id finds docked and floating groups only, so a drop on a
  // maximized one would land somewhere else; offering none keeps the indicator honest
  it.each([
    ['a tab header', '#tab-b .dock-tab-btn', { x: 190, y: 15 }],
    ['the rest of the tab bar', '#plus', { x: 220, y: 15 }],
    ['the center of its content', '#docked-frame', { x: 300, y: 230 }],
    ['an edge band of its content', '#docked-frame', { x: 20, y: 230 }],
  ])('offers nothing on %s of a maximized tab group', (_, selector, point) => {
    const { dockLayout, q } = buildDock();
    q('.dock-box').className = 'dock-box dock-mbox dock-mbox-show';
    pointAt(q(selector));

    expect(hitTestCrossWindowDock(dockLayout, point)).toBeUndefined();
    expect(resolveCrossWindowDrop(dockLayout, point)).toBeUndefined();
  });

  it('gives a floating tab group no split bands', () => {
    const { dockLayout, q } = buildDock();
    pointAt(q('#floating-content'));

    expect(resolveCrossWindowDrop(dockLayout, { x: 705, y: 290 })).toEqual({
      placement: { kind: 'join', tabGroupId: 'floating' },
      indicatorDirection: 'middle',
      indicatorElement: q('[data-dockid="floating"]'),
    });
  });

  it.each([
    ['nothing under the point', () => undefined],
    ['something above the dock, such as a dialog', (q: (s: string) => HTMLElement) => q('#dialog')],
    ['the dock outside every tab group', (q: (s: string) => HTMLElement) => q('.dock-box')],
  ])('offers nothing for %s', (_, target) => {
    const { dockLayout, q } = buildDock();
    pointAt(target(q));

    expect(hitTestCrossWindowDock(dockLayout, { x: 1, y: 1 })).toBeUndefined();
  });

  it('offers nothing to a group that takes no dock drops (Simple mode)', () => {
    const { dockLayout, q } = buildDock({ disableDock: true });
    pointAt(q('#docked-frame'));

    expect(hitTestCrossWindowDock(dockLayout, { x: 300, y: 230 })).toBeUndefined();
  });

  it('offers nothing while the window is hidden (minimized): it has no layout to measure', () => {
    const { dockLayout, q } = buildDock();
    pointAt(q('#docked-frame'));
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');

    expect(hitTestCrossWindowDock(dockLayout, { x: 300, y: 230 })).toBeUndefined();
  });
});

describe('getRequestedSplitDepth', () => {
  // 400 × 400 at (0, 0): rc-dock normalizes by the length itself (under 500 px)
  const square = rect(0, 0, 400, 400);

  it.each([
    ['inside 7.5% of an edge', { x: 20, y: 200 }, 3],
    ['inside 15% of an edge', { x: 50, y: 200 }, 1],
    ['further in', { x: 100, y: 200 }, 0],
    ['outside the content', { x: -5, y: 200 }, 0],
  ])("asks for rc-dock's depth %s", (_, point, depth) => {
    expect(getRequestedSplitDepth(square, point)).toBe(depth);
  });

  it('normalizes a long side by at most 500 px, as rc-dock does', () => {
    // 2000 px wide: 30 px is 30 / 500 = 6% of the normalized length
    expect(getRequestedSplitDepth(rect(0, 0, 2000, 400), { x: 30, y: 200 })).toBe(3);
  });

  it('asks for nothing from content with no area', () => {
    expect(getRequestedSplitDepth(rect(0, 0, 0, 0), { x: 0, y: 0 })).toBe(0);
  });
});

describe('getActualSplitDepth', () => {
  /**
   * Two rows: the top row (`row`, horizontal) holds tab groups `a` and `b`; below it the outermost
   * box (`root`, vertical) holds tab group `c`.
   */
  function layout() {
    const root: BoxData = { mode: 'vertical', children: [] };
    const row: BoxData = { mode: 'horizontal', children: [], parent: root };
    const a: PanelData = { id: 'a', tabs: [], parent: row };
    const b: PanelData = { id: 'b', tabs: [], parent: row };
    const c: PanelData = { id: 'c', tabs: [], parent: root };
    row.children = [a, b];
    root.children = [row, c];
    return { a, b, c };
  }

  it.each([
    ['nothing asked for', 'a', 0, 'left', 0],
    // The row runs along the split's direction, so it counts one extra level: past it, to `root`
    ['the left edge of the leftmost tab group', 'a', 1, 'left', 2],
    // `b` is not the row's leftmost child, so no box above it has `b` on its left edge
    ['the left edge of a tab group with a neighbor to its left', 'b', 1, 'left', 0],
    // The row lies across a bottom split, so it counts once: the whole top row splits
    ['the bottom edge of a tab group in the top row', 'a', 1, 'bottom', 1],
    // `c` is a direct child of the outermost box; splitting that box is splitting beside `c`
    ['the bottom edge of the bottom tab group', 'c', 3, 'bottom', 0],
  ] as const)('matches rc-dock for %s', (_, id, requested, side, expected) => {
    expect(getActualSplitDepth(layout()[id], requested, side)).toBe(expected);
  });

  // The contract this function exists to keep: whatever rc-dock's in-window edge drop would split,
  // a drop from another window splits too
  it("agrees with rc-dock's DockDropEdge.getActualDepth everywhere in the layout", () => {
    const groups = layout();
    const sides = ['left', 'right', 'top', 'bottom'] as const;
    const cases = (['a', 'b', 'c'] as const).flatMap((id) =>
      [0, 1, 3].flatMap((requested) => sides.map((side) => ({ id, requested, side }))),
    );

    const ours = cases.map(({ id, requested, side }) => ({
      id,
      requested,
      side,
      depth: getActualSplitDepth(groups[id], requested, side),
    }));
    const rcDocks = cases.map(({ id, requested, side }) => {
      const edge = new DockDropEdge({
        panelData: groups[id],
        panelElement: document.createElement('div'),
        dropFromPanel: groups[id],
      });
      const mode = side === 'left' || side === 'right' ? 'horizontal' : 'vertical';
      // rc-dock can answer a negative depth, which its drop treats as 0 (it walks up no levels)
      return {
        id,
        requested,
        side,
        depth: Math.max(0, edge.getActualDepth(requested, mode, side)),
      };
    });

    expect(ours).toEqual(rcDocks);
  });
});

describe('resolveCrossWindowDrop near an outer edge', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('splits the enclosing box and draws the indicator over it', () => {
    const { dockLayout, q, panels } = buildDock();
    // The docked tab group sits alone in a horizontal box, which rc-dock renders as its `.dock-box`
    panels.docked.parent = { mode: 'horizontal', children: [panels.docked] };
    pointAt(q('#docked-frame'));

    // 400 px of content height: y 420 is 10 px (2.5%) above the bottom edge
    expect(resolveCrossWindowDrop(dockLayout, { x: 300, y: 420 })).toEqual({
      placement: { kind: 'split', tabGroupId: 'docked', side: 'bottom', depth: 1 },
      indicatorDirection: 'bottom',
      indicatorElement: q('.dock-box'),
    });
  });

  it('splits beside the tab group when the point is in the band but not that close to the edge', () => {
    const { dockLayout, q, panels } = buildDock();
    panels.docked.parent = { mode: 'horizontal', children: [panels.docked] };
    pointAt(q('#docked-frame'));

    // 80 px above the bottom: inside the 120 px band, past rc-dock's 15% (60 px)
    expect(resolveCrossWindowDrop(dockLayout, { x: 300, y: 350 })).toEqual({
      placement: { kind: 'split', tabGroupId: 'docked', side: 'bottom' },
      indicatorDirection: 'bottom',
      indicatorElement: q('[data-dockid="docked"]'),
    });
  });
});
