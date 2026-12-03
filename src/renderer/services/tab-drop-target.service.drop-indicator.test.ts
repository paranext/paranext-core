import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DockLayout, { PanelData } from 'rc-dock';
import { registerCrossWindowDock } from '@renderer/components/docking/cross-window-dock.util';
import {
  resetDropIndicatorForTesting,
  resetPointerArrivalForTesting,
  resolveTabDrop,
  tabDragLeave,
  tabDragOver,
} from '@renderer/services/tab-drop-target.service';

/** Gives `element` a rect */
function place(element: Element, left: number, top: number, width: number, height: number) {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(
    DOMRect.fromRect({ x: left, y: top, width, height }),
  );
}

// jsdom leaves `elementFromPoint` unimplemented; each test installs its own, and the original (if any)
// is put back after it so no test reuses another's
const originalElementFromPoint = Object.getOwnPropertyDescriptor(document, 'elementFromPoint');

describe('the drop indicator and placement of a tab dragged in from another window', () => {
  let panelElement: HTMLElement;
  let contentElement: HTMLElement;
  let setDropRect: ReturnType<typeof vi.fn>;
  let unregister: () => void;

  beforeEach(() => {
    resetPointerArrivalForTesting();
    resetDropIndicatorForTesting();
    // One docked tab group, 600 × 430, with a 30 px tab bar: its content's bands are 150 px deep
    document.body.innerHTML = `
      <div class="dock-layout">
        <div class="dock-panel" data-dockid="group">
          <div class="dock-bar"></div>
          <div class="dock-content"></div>
        </div>
      </div>
      <div id="toolbar"></div>`;
    const root = document.querySelector<HTMLDivElement>('.dock-layout');
    const found = document.querySelector<HTMLElement>('[data-dockid="group"]');
    const content = document.querySelector<HTMLElement>('.dock-content');
    const bar = document.querySelector<HTMLElement>('.dock-bar');
    if (!found || !content || !bar) throw new Error('test DOM is incomplete');
    panelElement = found;
    contentElement = content;
    place(panelElement, 0, 0, 600, 430);
    place(bar, 0, 0, 600, 30);
    // Over the content wherever the point is inside the tab group; over the toolbar elsewhere
    document.elementFromPoint = vi.fn((x: number, y: number) =>
      x >= 0 && x <= 600 && y >= 30 && y <= 430
        ? contentElement
        : document.querySelector('#toolbar'),
    );

    setDropRect = vi.fn();
    const panel: PanelData = { id: 'group', group: 'platform-bible', tabs: [] };
    const stub = {
      getRootElement: () => root,
      find: (id: string) => (id === 'group' ? panel : undefined),
      getGroup: () => ({}),
      setDropRect,
    };
    // A stub with only the members the code under test reads: a real DockLayout needs a mounted dock
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    unregister = registerCrossWindowDock(stub as unknown as DockLayout);
  });

  afterEach(() => {
    unregister();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
    if (originalElementFromPoint)
      Object.defineProperty(document, 'elementFromPoint', originalElementFromPoint);
    else Reflect.deleteProperty(document, 'elementFromPoint');
  });

  it('drops with no placement, and removes the indicator, when the dock cannot be read at the release', async () => {
    await tabDragOver('s1', { x: 300, y: 230 });
    document.elementFromPoint = vi.fn(() => {
      throw new Error('detached');
    });

    const resolution = await resolveTabDrop('s1', { x: 300, y: 230 }, 0, 0);

    expect(resolution).toEqual({ pointerArrived: false });
    expect(setDropRect).toHaveBeenLastCalledWith(
      // rc-dock's clearing call passes `null`
      // eslint-disable-next-line no-null/no-null
      null,
      'remove',
      expect.anything(),
    );
  });

  it('draws the in-window indicator for the spot under the pointer, and follows the pointer', async () => {
    await tabDragOver('s1', { x: 300, y: 230 });
    expect(setDropRect).toHaveBeenLastCalledWith(panelElement, 'middle', expect.anything());

    await tabDragOver('s1', { x: 590, y: 230 });
    expect(setDropRect).toHaveBeenLastCalledWith(panelElement, 'right', expect.anything());
  });

  it('removes the indicator when the pointer moves to a spot that takes no tab', async () => {
    await tabDragOver('s1', { x: 300, y: 230 });
    const source = setDropRect.mock.lastCall?.[2];

    await tabDragOver('s1', { x: 300, y: 500 });

    // rc-dock's clearing call passes `null`
    // eslint-disable-next-line no-null/no-null
    expect(setDropRect).toHaveBeenLastCalledWith(null, 'remove', source);
  });

  it('removes the indicator when the dock cannot be read during a hover', async () => {
    await tabDragOver('s1', { x: 300, y: 230 });
    document.elementFromPoint = vi.fn(() => {
      throw new Error('detached');
    });

    await tabDragOver('s1', { x: 310, y: 230 });

    expect(setDropRect).toHaveBeenLastCalledWith(
      // rc-dock's clearing call passes `null`
      // eslint-disable-next-line no-null/no-null
      null,
      'remove',
      expect.anything(),
    );
  });

  it('tries again to remove an indicator whose removal failed', async () => {
    await tabDragOver('s1', { x: 300, y: 230 });
    setDropRect.mockImplementationOnce(() => {
      throw new Error('dock in a bad state');
    });
    await tabDragOver('s1', { x: 300, y: 500 });
    setDropRect.mockClear();

    await tabDragOver('s1', { x: 310, y: 500 });

    expect(setDropRect).toHaveBeenCalledWith(
      // rc-dock's clearing call passes `null`
      // eslint-disable-next-line no-null/no-null
      null,
      'remove',
      expect.anything(),
    );
  });

  it('removes whatever a failed first draw left, even with no indicator drawn before', async () => {
    setDropRect.mockImplementationOnce(() => {
      throw new Error('dock in a bad state');
    });

    await tabDragOver('s1', { x: 300, y: 230 });

    expect(setDropRect).toHaveBeenLastCalledWith(
      // rc-dock's clearing call passes `null`
      // eslint-disable-next-line no-null/no-null
      null,
      'remove',
      expect.anything(),
    );
  });

  it('still drops with its placement when removing the indicator fails at the release', async () => {
    await tabDragOver('s1', { x: 300, y: 230 });
    setDropRect.mockImplementation((_element: unknown, direction: string) => {
      if (direction === 'remove') throw new Error('dock in a bad state');
    });

    const resolution = await resolveTabDrop('s1', { x: 300, y: 230 }, 0, 0);

    expect(resolution).toEqual({
      pointerArrived: false,
      placement: { kind: 'join', tabGroupId: 'group' },
    });
  });

  it('does not touch the dock while the pointer stays over spots that take no tab', async () => {
    await tabDragOver('s1', { x: 300, y: 500 });
    await tabDragOver('s1', { x: 310, y: 500 });

    expect(setDropRect).not.toHaveBeenCalled();
  });

  it('removes the indicator on leave, once, and accepts a leave for a session it never saw', async () => {
    await tabDragLeave('never-seen');
    expect(setDropRect).not.toHaveBeenCalled();

    await tabDragOver('s1', { x: 300, y: 230 });
    await tabDragLeave('s1');
    await tabDragLeave('s1');

    expect(setDropRect.mock.calls.filter(([, direction]) => direction === 'remove')).toHaveLength(
      1,
    );
  });

  it('keeps the indicator when a leave arrives for a different session', async () => {
    await tabDragOver('s2', { x: 300, y: 230 });
    setDropRect.mockClear();

    await tabDragLeave('s1');

    expect(setDropRect).not.toHaveBeenCalled();
  });

  it('shows the indicator again when the pointer comes back into this window during the same drag', async () => {
    await tabDragOver('s1', { x: 300, y: 230 });
    await tabDragLeave('s1');
    setDropRect.mockClear();

    await tabDragOver('s1', { x: 300, y: 230 });

    expect(setDropRect).toHaveBeenLastCalledWith(panelElement, 'middle', expect.anything());
  });

  it('ignores a hover that arrives after its session was dropped here, so no indicator is left behind', async () => {
    await tabDragOver('s1', { x: 300, y: 230 });
    await resolveTabDrop('s1', { x: 300, y: 230 }, 0, 0);
    setDropRect.mockClear();

    await tabDragOver('s1', { x: 300, y: 230 });

    expect(setDropRect).not.toHaveBeenCalled();
  });

  it('resolves the placement from the point of release, not the last hover, and removes the indicator', async () => {
    await tabDragOver('s1', { x: 300, y: 230 });

    const { placement } = await resolveTabDrop('s1', { x: 10, y: 230 }, 0, 0);

    expect(placement).toEqual({ kind: 'split', tabGroupId: 'group', side: 'left' });
    expect(setDropRect).toHaveBeenLastCalledWith(
      // rc-dock's clearing call passes `null`
      // eslint-disable-next-line no-null/no-null
      null,
      'remove',
      expect.anything(),
    );
  });

  it('reads the dock as it is at the release, after a layout change during the hover', async () => {
    await tabDragOver('s1', { x: 300, y: 230 });
    // The tab group shrinks to its left half while the tab is being dragged
    place(panelElement, 0, 0, 300, 430);

    const { placement } = await resolveTabDrop('s1', { x: 290, y: 230 }, 0, 0);

    expect(placement).toEqual({ kind: 'split', tabGroupId: 'group', side: 'right' });
  });

  it('answers no placement for a release over no tab group', async () => {
    const resolution = await resolveTabDrop('s1', { x: 300, y: 500 }, 0, 0);

    expect(resolution).toEqual({ pointerArrived: false });
  });

  it('answers no placement before the dock has mounted', async () => {
    unregister();

    await tabDragOver('s1', { x: 300, y: 230 });
    const resolution = await resolveTabDrop('s1', { x: 300, y: 230 }, 0, 0);

    expect(resolution.placement).toBeUndefined();
    expect(setDropRect).not.toHaveBeenCalled();
  });
});
