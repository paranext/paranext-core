import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { DockContext, DockContextType } from 'rc-dock';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { useLocalizedStrings } from '@renderer/hooks/papi-hooks';
import { PowerTabNavList, PowerTabNavListProps } from './power-tab-nav-list.component';
import {
  createDockContext,
  createTab,
  stubNoopResizeObserver,
} from './__tests__/rc-dock.test-utils';

/** Rc-dock's drag-state listeners the strip registered, so a test can report a drag's start and end */
const dragStateListeners = new Set<(scope: unknown) => void>();

vi.mock('rc-dock', async (importOriginal) => {
  const actual = await importOriginal<object>();
  return {
    ...actual,
    addDragStateListener: (listener: (scope: unknown) => void) => dragStateListeners.add(listener),
    removeDragStateListener: (listener: (scope: unknown) => void) =>
      dragStateListeners.delete(listener),
  };
});

vi.mock('@renderer/hooks/papi-hooks', () => ({ useLocalizedStrings: vi.fn() }));

/** The localized strings the hook answers with, unless a test sets others */
/** Frames the component's focus request keeps retrying after the first */
const FOCUS_RETRY_FRAMES = 10;

const LOCALIZED_STRINGS = { '%tab_overflowList_button_label%': 'More tabs: {count}' };

/** Makes the localized-strings hook answer with `strings` from its next call on */
function mockLocalizedStrings(strings: Record<string, string>) {
  vi.mocked(useLocalizedStrings).mockReturnValue([strings, false]);
}

/** Width every tab's measuring-row copy reports, before the list's gap */
const FLOOR = 100;
const CLOSE_ROOM = 20;
const MORE_BUTTON = 30;
const PLUS_BUTTON = 30;

/** The width the bar reports, set per test */
let navWidth = 0;

/** Stubbed widths: jsdom lays nothing out, so the strip's measurements read these */
function widthFor(element: Element): number {
  if (element.classList.contains('power-tab-floor-probe-tab')) return FLOOR;
  if (element.classList.contains('power-tab-floor-probe-close')) return CLOSE_ROOM;
  if (element.classList.contains('power-tab-floor-probe-more')) return MORE_BUTTON;
  if (element.classList.contains('plus-button')) return PLUS_BUTTON;
  return 0;
}

/** Bar width that fits `count` tabs, one of them active, beside the "+" and overflow buttons */
function navWidthFor(count: number): number {
  return PLUS_BUTTON + MORE_BUTTON + (count - 1) * FLOOR + FLOOR + CLOSE_ROOM + 5;
}

const KEYS = ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'];

/** A pane as rc-dock gives rc-tabs: keyed by tab id, with rc-dock's tab header as `tab` */
function panes(keys: string[], onHeaderMouseDown?: () => void): ReactNode[] {
  return keys.map((key) =>
    createElement('div', {
      key,
      tab: createElement(
        'div',
        { role: 'tab', 'data-header': key, onMouseDown: onHeaderMouseDown },
        createElement('span', { 'data-tab-header-id': key }, key),
      ),
    }),
  );
}

function renderStrip(
  props: Partial<PowerTabNavListProps> & { keys?: string[]; onAncestorClick?: () => void } = {},
  context: Partial<DockContext> = {},
) {
  const { keys = KEYS, onAncestorClick, ...rest } = props;
  const onTabClick = vi.fn();
  /** Keys that reached the bar's own key handler, which rc-dock's `DockTabBar` puts there */
  const keysReachingBar: string[] = [];
  // Every tab can be closed, as rc-dock's tab data says unless a test says otherwise
  const dockContext = createDockContext({
    find: vi.fn((key: string) => createTab({ id: key, closable: true })),
    ...context,
  });
  const element = (overrides: Partial<PowerTabNavListProps> = {}) =>
    createElement(
      DockContextType.Provider,
      { value: dockContext },
      createElement(
        'div',
        // Stands in for rc-dock's `DockTabBar`, which handles every arrow key that reaches it, and
        // for its panel, whose React click handler sits above the bar
        {
          className: 'dock-bar',
          role: 'tablist',
          onClick: onAncestorClick,
          onKeyDown: (event: { key: string }) => keysReachingBar.push(event.key),
        },
        createElement(PowerTabNavList, {
          id: 'tabs',
          activeKey: keys[0],
          onTabClick,
          panes: panes(keys),
          extra: createElement('div', { className: 'plus-button' }),
          moreIcon: 'more',
          ...rest,
          ...overrides,
        }),
      ),
    );
  const result = render(element());
  return {
    ...result,
    onTabClick,
    dockContext,
    keysReachingBar,
    rerenderWith: (overrides: Partial<PowerTabNavListProps>) => result.rerender(element(overrides)),
  };
}

/** Keys of the tabs drawn in the bar, in order */
function barKeys(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('.dock-nav-list > .dock-tab')).map(
    (tab) => tab.getAttribute('data-tab-key') ?? '',
  );
}

describe('PowerTabNavList', () => {
  beforeEach(() => {
    mockLocalizedStrings(LOCALIZED_STRINGS);
    stubNoopResizeObserver();
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function stub(
      this: Element,
    ) {
      return DOMRect.fromRect({ width: widthFor(this) });
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function stub(
      this: HTMLElement,
    ) {
      return this.classList.contains('dock-nav') ? navWidth : 0;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('draws every tab and no overflow button when all fit', () => {
    navWidth = 2000;
    const { container } = renderStrip();

    expect(barKeys(container)).toEqual(KEYS);
    expect(container.querySelector('.dock-nav-operations')).toBeNull();
    expect(container.querySelector('.dock-nav')).not.toHaveAttribute('data-overflowing');
  });

  it('re-measures when the bar, the measuring row or the "+" area changes size', () => {
    navWidth = 2000;
    const observed: Element[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      vi.fn(() => ({
        observe: (element: Element) => observed.push(element),
        unobserve: vi.fn(),
        disconnect: vi.fn(),
      })),
    );
    const { container } = renderStrip();

    expect(observed).toEqual(
      expect.arrayContaining([
        container.querySelector('.dock-nav'),
        container.querySelector('.power-tab-floor-probes'),
        container.querySelector('.dock-extra-content'),
      ]),
    );
  });

  it('keeps the DOM shape rc-dock and our styles query', () => {
    navWidth = 2000;
    const { container } = renderStrip();

    const tab = container.querySelector(
      '.dock-bar > .dock-nav > .dock-nav-wrap > .dock-nav-list > .dock-tab.dock-tab-active > .dock-tab-btn',
    );
    expect(tab).toHaveAttribute('role', 'tab');
    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(tab?.querySelector('[data-header="t1"]')).not.toBeNull();
    expect(
      container.querySelector('.dock-nav > .dock-extra-content > .plus-button'),
    ).not.toBeNull();
    // The bar's rows are never list items: that is how rc-dock tells them from the overflow list's
    expect(container.querySelector('.dock-nav-list li')).toBeNull();
  });

  it('draws as many whole tabs as fit, the rest only in the overflow list', async () => {
    navWidth = navWidthFor(4);
    const { container } = renderStrip();

    expect(barKeys(container)).toEqual(['t1', 't2', 't3', 't4']);
    expect(container.querySelector('.dock-nav')).toHaveAttribute('data-overflowing');

    await openOverflowList();
    const rows = Array.from(document.querySelectorAll('.dock-dropdown li.dock-dropdown-menu-item'));
    expect(rows.map((row) => row.getAttribute('data-tab-key'))).toEqual(['t5', 't6', 't7', 't8']);
    // Each header is drawn exactly once, in the bar or in the list
    KEYS.forEach((key) =>
      expect(document.querySelectorAll(`[data-header="${key}"]`)).toHaveLength(1),
    );
  });

  it('slides the run only as far as needed when another tab becomes active', () => {
    navWidth = navWidthFor(4);
    const { container, rerenderWith } = renderStrip();

    rerenderWith({ activeKey: 't6' });
    expect(barKeys(container)).toEqual(['t3', 't4', 't5', 't6']);
    rerenderWith({ activeKey: 't4' });
    expect(barKeys(container)).toEqual(['t3', 't4', 't5', 't6']);
    rerenderWith({ activeKey: 't1' });
    expect(barKeys(container)).toEqual(['t1', 't2', 't3', 't4']);
  });

  it('keeps its run when a tab in the overflow list is closed', () => {
    navWidth = navWidthFor(4);
    const { container, rerenderWith } = renderStrip();
    rerenderWith({ activeKey: 't6' });
    rerenderWith({ activeKey: 't4' });
    expect(barKeys(container)).toEqual(['t3', 't4', 't5', 't6']);

    const remaining = KEYS.filter((key) => key !== 't8');
    rerenderWith({ activeKey: 't4', panes: panes(remaining) });

    expect(barKeys(container)).toEqual(['t3', 't4', 't5', 't6']);
  });

  it('lets a drag start from a row of the overflow list', async () => {
    navWidth = navWidthFor(4);
    const onHeaderMouseDown = vi.fn();
    renderStrip({ panes: panes(KEYS, onHeaderMouseDown) });

    await openOverflowList();
    const listHeader = document.querySelector('.dock-dropdown [data-header="t7"]');
    if (!listHeader) throw new Error('no header for t7');
    // rc-dock arms a drag from its header's own mouse-down handler
    fireEvent.mouseDown(listHeader);

    expect(onHeaderMouseDown).toHaveBeenCalledTimes(1);
  });

  it('keeps the overflow list open while a drag runs and closes it when the drag ends', async () => {
    navWidth = navWidthFor(4);
    renderStrip();
    await openOverflowList();
    expect(document.querySelector('.dock-dropdown')).not.toBeNull();

    // A press released with no drag, as on the overflow button itself, reports only an end
    // eslint-disable-next-line no-null/no-null -- rc-dock's own payload for the end of a drag
    act(() => dragStateListeners.forEach((listener) => listener(null)));
    expect(document.querySelector('.dock-dropdown')).not.toBeNull();

    act(() => dragStateListeners.forEach((listener) => listener('test-dock')));
    expect(document.querySelector('.dock-dropdown')).not.toBeNull();

    // rc-dock reports the end of every drag, a drop or a cancel, with a scope of `null`
    // eslint-disable-next-line no-null/no-null -- rc-dock's own payload for the end of a drag
    act(() => dragStateListeners.forEach((listener) => listener(null)));
    expect(document.querySelector('.dock-dropdown')).toBeNull();
  });

  it("keeps the overflow button's click from reaching the panel, which would take focus back", async () => {
    navWidth = navWidthFor(4);
    const onPanelClick = vi.fn();
    renderStrip({ onAncestorClick: onPanelClick });

    await openOverflowList();

    expect(document.querySelector('.dock-dropdown')).not.toBeNull();
    expect(onPanelClick).not.toHaveBeenCalled();
  });

  it('does not reopen the overflow list by itself after the bar stopped overflowing', async () => {
    navWidth = navWidthFor(4);
    const { rerenderWith } = renderStrip();
    await openOverflowList();
    expect(document.querySelector('.dock-dropdown')).not.toBeNull();

    // Close tabs until all fit, with the list open: the button goes away
    rerenderWith({ panes: panes(KEYS.slice(0, 3)) });
    expect(screen.queryByRole('button', { name: /^More tabs/ })).toBeNull();
    // Tabs come back and overflow again: the list stays closed until the button is used
    rerenderWith({ panes: panes(KEYS) });

    expect(screen.getByRole('button', { name: /^More tabs/ })).toBeInTheDocument();
    expect(document.querySelector('.dock-dropdown')).toBeNull();
  });

  it('keeps the overflow list open when a listed tab is closed and tabs still overflow', async () => {
    navWidth = navWidthFor(4);
    const { rerenderWith } = renderStrip();
    await openOverflowList();
    expect(document.querySelector('.dock-dropdown')).not.toBeNull();

    // Close a listed tab: the tab count changes, but the bar still overflows
    rerenderWith({ panes: panes(KEYS.slice(0, KEYS.length - 1)) });

    expect(screen.getByRole('button', { name: /^More tabs/ })).toBeInTheDocument();
    expect(document.querySelector('.dock-dropdown')).not.toBeNull();
  });

  it('keeps the focused overflow-list row when a different listed tab is closed', async () => {
    navWidth = navWidthFor(4);
    const { rerenderWith } = renderStrip();
    await openOverflowList();
    const row = document.querySelector<HTMLElement>('.dock-dropdown li[data-tab-key="t6"]');
    if (!row) throw new Error('no row for t6');
    act(() => row.focus());
    expect(document.activeElement).toBe(row);

    rerenderWith({ panes: panes(KEYS.filter((key) => key !== 't8')) });

    expect(document.querySelector('.dock-dropdown li[data-tab-key="t6"]')).toBe(row);
    expect(document.activeElement).toBe(row);
  });

  it('keeps a focused tab in the bar when the bar’s first shown tab is closed', () => {
    navWidth = navWidthFor(4);
    // The bar shows t5–t8
    const { container, rerenderWith } = renderStrip({ activeKey: 't8' });
    const button = container.querySelector<HTMLElement>('[data-tab-key="t7"] > .dock-tab-btn');
    if (!button) throw new Error('t7 is not shown in the bar');
    act(() => button.focus());

    rerenderWith({ panes: panes(KEYS.filter((key) => key !== 't5')), activeKey: 't8' });

    expect(container.querySelector('[data-tab-key="t7"] > .dock-tab-btn')).toBe(button);
    expect(document.activeElement).toBe(button);
  });

  it('closes the overflow list when so many tabs close at once that the rest fit', async () => {
    navWidth = navWidthFor(4);
    const { rerenderWith } = renderStrip({ activeKey: 't8' });
    await openOverflowList();
    expect(document.querySelector('.dock-dropdown li[data-tab-key="t1"]')).not.toBeNull();

    // The bar showed t5–t8: its first shown tab is now past the end of the remaining tabs
    rerenderWith({ panes: panes(['t1', 't2', 't3']), activeKey: 't3' });

    const drawnHeaders = Array.from(
      document.querySelectorAll('.dock-nav-list [data-header]'),
      (header) => header.getAttribute('data-header'),
    );
    expect(drawnHeaders).toEqual(['t1', 't2', 't3']);
    expect(screen.queryByRole('button', { name: /^More tabs/ })).toBeNull();
    expect(document.querySelector('.dock-dropdown')).toBeNull();
  });

  describe('focus when the last listed tab is closed from the open list', () => {
    /** Lets `count` animation frames pass, so a focus request that retries per frame has finished */
    async function waitFrames(count: number): Promise<void> {
      if (count <= 0) return;
      await act(async () => {
        await new Promise((resolve) => {
          requestAnimationFrame(resolve);
        });
      });
      await waitFrames(count - 1);
    }

    /** Five tabs where the bar draws t1–t3 and lists t4 and t5; the list is open on t5's row */
    async function openListFocusedOnLastRow() {
      navWidth = navWidthFor(4);
      const strip = renderStrip({ keys: KEYS.slice(0, 5) });
      await openOverflowList();
      const row = document.querySelector<HTMLElement>('.dock-dropdown li[data-tab-key="t5"]');
      if (!row) throw new Error('no row for t5');
      act(() => row.focus());
      expect(document.activeElement).toBe(row);
      return strip;
    }

    it('moves focus to the tab stop in the bar instead of dropping it to the page', async () => {
      const { rerenderWith } = await openListFocusedOnLastRow();

      rerenderWith({ panes: panes(KEYS.slice(0, 4)) });
      expect(document.querySelector('.dock-dropdown')).toBeNull();

      await waitFor(() => expect(document.activeElement?.matches('.dock-tab-btn')).toBe(true));
    });

    it('does not take focus while another frame holds focus', async () => {
      const { rerenderWith } = await openListFocusedOnLastRow();
      const frame = document.body.appendChild(document.createElement('iframe'));
      onTestFinished(() => frame.remove());
      const activeElementSpy = vi.spyOn(document, 'activeElement', 'get').mockReturnValue(frame);
      const focus = vi.spyOn(HTMLElement.prototype, 'focus');
      onTestFinished(() => {
        activeElementSpy.mockRestore();
        focus.mockRestore();
      });

      rerenderWith({ panes: panes(KEYS.slice(0, 4)) });
      await waitFrames(FOCUS_RETRY_FRAMES + 2);

      expect(
        focus.mock.contexts.filter(
          (element) => element instanceof Element && element.matches('.dock-tab-btn'),
        ),
      ).toEqual([]);
    });

    it('leaves focus alone when it was not in the list as the bar stopped overflowing', async () => {
      navWidth = navWidthFor(4);
      const { rerenderWith } = renderStrip({ keys: KEYS.slice(0, 5) });
      await openOverflowList();
      const outside = document.body.appendChild(document.createElement('button'));
      onTestFinished(() => outside.remove());
      act(() => outside.focus());

      rerenderWith({ panes: panes(KEYS.slice(0, 4)) });
      await waitFrames(FOCUS_RETRY_FRAMES + 2);

      expect(document.activeElement).toBe(outside);
    });

    it("leaves focus in another group's open list when this group stops overflowing", async () => {
      navWidth = navWidthFor(4);
      const groupA = renderStrip({ keys: KEYS.slice(0, 5) });
      const groupB = renderStrip({ keys: KEYS.slice(0, 5) });
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      await user.click(within(groupB.container).getByRole('button', { name: /^More tabs/ }));
      const row = document.querySelector<HTMLElement>('.dock-dropdown li[data-tab-key="t5"]');
      if (!row) throw new Error('no row for t5 in the open list');
      act(() => row.focus());
      expect(document.activeElement).toBe(row);

      groupA.rerenderWith({ panes: panes(KEYS.slice(0, 4)) });
      await waitFrames(FOCUS_RETRY_FRAMES + 2);

      expect(document.activeElement).toBe(row);
    });
  });

  it('keeps the same overflow button when the tab count changes and tabs still overflow', () => {
    navWidth = navWidthFor(4);
    const { rerenderWith } = renderStrip();
    // The button's appear highlight plays when the element is added, so a new element replays it
    const button = screen.getByRole('button', { name: /^More tabs/ });

    rerenderWith({ panes: panes(KEYS.slice(0, KEYS.length - 1)) });
    expect(screen.getByRole('button', { name: /^More tabs/ })).toBe(button);
    rerenderWith({ panes: panes(KEYS) });

    expect(screen.getByRole('button', { name: /^More tabs/ })).toBe(button);
  });

  it('activates a tab picked from the overflow list', async () => {
    navWidth = navWidthFor(4);
    const { onTabClick } = renderStrip();

    await openOverflowList();
    const row = document.querySelector('.dock-dropdown li[data-tab-key="t7"]');
    if (!row) throw new Error('no row for t7');
    await userEvent.setup({ pointerEventsCheck: 0 }).click(row);

    expect(onTabClick).toHaveBeenCalledWith('t7', expect.anything());
  });

  it('marks the overflow list for the middle-click handler and the group styles', async () => {
    navWidth = navWidthFor(4);
    renderStrip({ popupClassName: 'dock-style-platform-bible' });
    expect(screen.getByRole('button', { name: /^More tabs/ })).toHaveAttribute('aria-haspopup');

    await openOverflowList();
    const list = document.querySelector('.dock-dropdown');
    expect(list).toHaveClass('dock-dropdown-menu', 'dock-style-platform-bible');
  });

  it('activates a clicked tab in the bar', () => {
    navWidth = 2000;
    const { container, onTabClick } = renderStrip();

    const button = container.querySelector('[data-tab-key="t3"] > .dock-tab-btn');
    if (!button) throw new Error('no t3');
    fireEvent.click(button);

    expect(onTabClick).toHaveBeenCalledWith('t3', expect.anything());
  });

  it('activates a tab clicked on its own padding, outside its button, once', () => {
    navWidth = 2000;
    const { container, onTabClick } = renderStrip();

    const tab = container.querySelector('[data-tab-key="t3"]');
    if (!tab) throw new Error('no t3');
    fireEvent.click(tab);
    const button = tab.querySelector('.dock-tab-btn');
    if (!button) throw new Error('no t3 button');
    fireEvent.click(button);

    expect(onTabClick.mock.calls).toEqual([
      ['t3', expect.anything()],
      ['t3', expect.anything()],
    ]);
  });

  it('reserves no close-button room when no tab is active', () => {
    // Four inactive floors fit beside both buttons; an active tab's close-button room would not
    navWidth = PLUS_BUTTON + MORE_BUTTON + 4 * FLOOR + 5;
    const { container } = renderStrip({ activeKey: 'gone' });

    expect(barKeys(container)).toEqual(['t1', 't2', 't3', 't4']);
  });

  it('reserves no close-button room for an active tab that cannot be closed', () => {
    // Four floors fit beside both buttons, but not with the active tab's close-button room
    navWidth = PLUS_BUTTON + MORE_BUTTON + 4 * FLOOR + 10;

    const closable = renderStrip();
    expect(barKeys(closable.container)).toEqual(['t1', 't2', 't3']);
    closable.unmount();

    const { container } = renderStrip(
      {},
      { find: vi.fn((key: string) => createTab({ id: key, closable: false })) },
    );
    expect(barKeys(container)).toEqual(['t1', 't2', 't3', 't4']);
  });

  it('reserves no close-button room for an active tab whose closable is unset', () => {
    navWidth = PLUS_BUTTON + MORE_BUTTON + 4 * FLOOR + 10;
    const { container } = renderStrip(
      {},
      { find: vi.fn((key: string) => createTab({ id: key, closable: undefined })) },
    );

    expect(barKeys(container)).toEqual(['t1', 't2', 't3', 't4']);
  });

  it("holds each tab's title once: the measuring row draws its copy from an attribute", () => {
    navWidth = 2000;
    // Our tab data carries `tabTitle` beside rc-dock's own fields
    const tabData = Object.assign(createTab({ id: 't1' }), { tabTitle: 'Key terms' });
    renderStrip({ keys: ['t1'] }, { find: vi.fn(() => tabData) });

    const probeTitle = document.querySelector('.power-tab-floor-probe-title');
    expect(probeTitle).toHaveAttribute('data-title', 'Key terms');
    expect(screen.queryAllByText('Key terms')).toHaveLength(0);
  });

  it('measures a title that is a localize key from its localized text, again once that arrives', () => {
    const titleKey = (key: string) => `%test_tabTitle_${key}%`;
    // Each tab's measuring-row copy is as wide as a floor once it has text, and narrower before
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function stub(
      this: Element,
    ) {
      if (this.classList.contains('power-tab-floor-probe-tab')) {
        const title = this.querySelector('.power-tab-floor-probe-title')?.getAttribute(
          'data-title',
        );
        return DOMRect.fromRect({ width: title ? FLOOR : FLOOR / 4 });
      }
      return DOMRect.fromRect({ width: widthFor(this) });
    });
    navWidth = navWidthFor(4);
    mockLocalizedStrings(LOCALIZED_STRINGS);
    const { container, rerenderWith } = renderStrip(
      {},
      {
        find: vi.fn((key: string) =>
          Object.assign(createTab({ id: key }), { tabTitle: titleKey(key) }),
        ),
      },
    );

    // Not yet localized: no title text is measured, and every tab fits
    expect(useLocalizedStrings).toHaveBeenLastCalledWith(
      expect.arrayContaining(KEYS.map(titleKey)),
    );
    expect(container.querySelector('.power-tab-floor-probe-title')).toHaveAttribute(
      'data-title',
      '',
    );
    expect(barKeys(container)).toEqual(KEYS);

    mockLocalizedStrings({
      ...LOCALIZED_STRINGS,
      ...Object.fromEntries(KEYS.map((key) => [titleKey(key), `Notes ${key}`])),
    });
    rerenderWith({});

    expect(container.querySelector('.power-tab-floor-probe-title')).toHaveAttribute(
      'data-title',
      'Notes t1',
    );
    expect(barKeys(container)).toEqual(['t1', 't2', 't3', 't4']);
  });

  it('shows how many tabs are in the overflow list, in its accessible name too', () => {
    navWidth = navWidthFor(4);
    const { container } = renderStrip();

    expect(screen.getByRole('button', { name: 'More tabs: 4' })).toBeInTheDocument();
    expect(
      container.querySelector('.power-tab-overflow-button .power-tab-overflow-count'),
    ).toHaveTextContent('4');
  });

  it('names the overflow button by its count until the localized label arrives', () => {
    navWidth = navWidthFor(4);
    mockLocalizedStrings({});
    const { rerenderWith } = renderStrip();

    expect(screen.getByRole('button', { name: '4' })).toBeInTheDocument();

    mockLocalizedStrings(LOCALIZED_STRINGS);
    rerenderWith({});
    expect(screen.getByRole('button', { name: 'More tabs: 4' })).toBeInTheDocument();
  });

  describe('overflow button tooltip', () => {
    it('shows the button’s label on hover', async () => {
      navWidth = navWidthFor(4);
      renderStrip();

      await userEvent
        .setup({ pointerEventsCheck: 0 })
        .hover(screen.getByRole('button', { name: /^More tabs/ }));

      expect(await screen.findByRole('tooltip')).toHaveTextContent('More tabs: 4');
    });

    it('shows the button’s label when the button gets keyboard focus', async () => {
      navWidth = navWidthFor(4);
      renderStrip();

      act(() => screen.getByRole('button', { name: /^More tabs/ }).focus());

      expect(await screen.findByRole('tooltip')).toHaveTextContent('More tabs: 4');
    });

    it('stays hidden while the overflow list is open, so it cannot cover the list', async () => {
      navWidth = navWidthFor(4);
      renderStrip();
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      const button = screen.getByRole('button', { name: /^More tabs/ });

      await user.click(button);
      expect(document.querySelector('.dock-dropdown')).not.toBeNull();
      await user.unhover(button);
      await user.hover(button);

      expect(screen.queryByRole('tooltip')).toBeNull();
    });

    it('does not show by itself when the button returns after every tab fitted', async () => {
      navWidth = navWidthFor(4);
      const { rerenderWith } = renderStrip();
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      const button = screen.getByRole('button', { name: /^More tabs/ });
      await user.click(button);
      // Hovering the button while the list is open asks for the tooltip, which the open list hides
      await user.unhover(button);
      await user.hover(button);
      expect(screen.queryByRole('tooltip')).toBeNull();

      // Every tab fits: the list and its button go away; then tabs overflow again
      rerenderWith({ panes: panes(KEYS.slice(0, 3)) });
      expect(screen.queryByRole('button', { name: /^More tabs/ })).toBeNull();
      rerenderWith({ panes: panes(KEYS) });

      expect(screen.getByRole('button', { name: /^More tabs/ })).toBeInTheDocument();
      expect(screen.queryByRole('tooltip')).toBeNull();
    });

    it('does not show by itself when the button returns after it went away while hovered', async () => {
      navWidth = navWidthFor(4);
      const { rerenderWith } = renderStrip();
      await userEvent
        .setup({ pointerEventsCheck: 0 })
        .hover(screen.getByRole('button', { name: /^More tabs/ }));
      expect(await screen.findByRole('tooltip')).toBeInTheDocument();

      // Every tab fits while the pointer is still over the button; then tabs overflow again
      rerenderWith({ panes: panes(KEYS.slice(0, 3)) });
      expect(screen.queryByRole('button', { name: /^More tabs/ })).toBeNull();
      rerenderWith({ panes: panes(KEYS) });

      expect(screen.getByRole('button', { name: /^More tabs/ })).toBeInTheDocument();
      expect(screen.queryByRole('tooltip')).toBeNull();
    });

    it('does not show when the closing list hands focus back to the button', async () => {
      navWidth = navWidthFor(4);
      renderStrip();
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      await user.click(screen.getByRole('button', { name: /^More tabs/ }));

      // Closed with no pick: the pointer is wherever the list was used, never on the button, so a
      // tooltip opened by the returning focus would get no pointer leave to close it
      await user.keyboard('{Escape}');

      expect(document.querySelector('.dock-dropdown')).toBeNull();
      expect(document.activeElement).toBe(screen.getByRole('button', { name: /^More tabs/ }));
      expect(screen.queryByRole('tooltip')).toBeNull();
    });

    it('shows on keyboard focus after the list closed without handing focus back', async () => {
      navWidth = navWidthFor(4);
      const outside = document.body.appendChild(document.createElement('button'));
      renderStrip();
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      const button = screen.getByRole('button', { name: /^More tabs/ });
      await user.click(button);
      expect(document.querySelector('.dock-dropdown')).not.toBeNull();

      // A press outside closes the list and Radix leaves focus where the press put it
      await user.click(outside);
      expect(document.querySelector('.dock-dropdown')).toBeNull();
      expect(document.activeElement).not.toBe(button);
      act(() => button.focus());

      expect(await screen.findByRole('tooltip')).toHaveTextContent('More tabs: 4');
      outside.remove();
    });
  });

  it('keeps room in the count for as many digits as the group can list', () => {
    navWidth = navWidthFor(4);
    const twelve = Array.from({ length: 12 }, (_, index) => `t${index + 1}`);
    const { container } = renderStrip({ keys: twelve });

    const count = container.querySelector<HTMLElement>(
      '.power-tab-overflow-button .power-tab-overflow-count',
    );
    // 8 listed now, but up to 11 can be: two digits, whatever is listed
    expect(count).toHaveTextContent('8');
    expect(count?.style.minWidth).toBe('2ch');
    expect(
      container.querySelector<HTMLElement>('.power-tab-floor-probe-more .power-tab-overflow-count')
        ?.style.minWidth,
    ).toBe('2ch');
  });

  describe('overflow list divider', () => {
    /** The open list's rows and divider, in order: tab keys, and `|` for the divider */
    function listOrder(): string[] {
      return Array.from(
        document.querySelectorAll(
          '.dock-dropdown li.dock-dropdown-menu-item, .dock-dropdown li.power-tab-overflow-divider',
        ),
      ).map((row) => row.getAttribute('data-tab-key') ?? '|');
    }

    it('sits where the tabs shown in the bar are, between the tabs before and after them', async () => {
      navWidth = navWidthFor(4);
      const { rerenderWith } = renderStrip();
      rerenderWith({ activeKey: 't6' });

      await openOverflowList();

      expect(listOrder()).toEqual(['t1', 't2', '|', 't7', 't8']);
    });

    it('marks the top of the list when the bar shows the first tabs', async () => {
      navWidth = navWidthFor(4);
      renderStrip();

      await openOverflowList();

      expect(listOrder()).toEqual(['|', 't5', 't6', 't7', 't8']);
    });

    it('marks the bottom of the list when the bar shows the last tabs', async () => {
      navWidth = navWidthFor(4);
      renderStrip({ activeKey: 't8' });

      await openOverflowList();

      expect(listOrder()).toEqual(['t1', 't2', 't3', 't4', '|']);
    });

    it('is not a menu item and is hidden from assistive technology', async () => {
      navWidth = navWidthFor(4);
      renderStrip();

      await openOverflowList();

      const divider = document.querySelector('.power-tab-overflow-divider');
      expect(divider).toHaveAttribute('aria-hidden', 'true');
      expect(divider).not.toHaveAttribute('role', 'menuitem');
      expect(screen.getAllByRole('menuitem')).toHaveLength(4);
    });
  });

  describe('accessibility', () => {
    it('gives each shown tab its position among all tabs of the group', () => {
      navWidth = navWidthFor(4);
      const { container, rerenderWith } = renderStrip();
      // The run slides to t3 to t6 as t6 becomes active
      rerenderWith({ activeKey: 't6' });

      expect(barKeys(container)).toEqual(['t3', 't4', 't5', 't6']);
      const button = container.querySelector('[data-tab-key="t4"] > .dock-tab-btn');
      expect(button).toHaveAttribute('aria-posinset', '4');
      expect(button).toHaveAttribute('aria-setsize', '8');
    });

    it("is owned by rc-dock's tab bar, adding no tab list of its own", () => {
      navWidth = navWidthFor(4);
      const { container } = renderStrip();

      expect(container.querySelector('.dock-nav')).not.toHaveAttribute('role');
      const bar = container.querySelector('.dock-bar');
      container.querySelectorAll('.dock-tab-btn').forEach((button) => {
        expect(button.closest('[role="tablist"]')).toBe(bar);
      });
      expect(screen.getAllByRole('tablist')).toHaveLength(1);
    });

    it('makes only the active tab a Tab stop', () => {
      navWidth = 2000;
      const { container } = renderStrip({ activeKey: 't3' });

      const tabIndexes = Array.from(container.querySelectorAll('.dock-tab-btn')).map((button) =>
        button.getAttribute('tabindex'),
      );
      expect(tabIndexes).toEqual(['-1', '-1', '0', '-1', '-1', '-1', '-1', '-1']);
    });

    it('makes the first shown tab the Tab stop when no shown tab is active', () => {
      navWidth = navWidthFor(4);
      // The active tab is not in the group, so the run starts at the first tab
      const { container } = renderStrip({ activeKey: 'gone' });

      const tabIndexes = Array.from(container.querySelectorAll('.dock-tab-btn')).map((button) =>
        button.getAttribute('tabindex'),
      );
      expect(tabIndexes).toEqual(['0', '-1', '-1', '-1']);
    });
  });

  describe('focus after the overflow list closes', () => {
    const tabButton = (key: string) =>
      document.querySelector(`.dock-nav-list [data-tab-key="${key}"] > .dock-tab-btn`);

    it('moves focus to the tab picked from the list with the keyboard', async () => {
      navWidth = navWidthFor(4);
      // The bar draws t1 to t4; t6 is listed and becomes drawn once the parent activates it
      const { rerenderWith } = renderStrip();
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      await user.click(screen.getByRole('button', { name: /^More tabs/ }));
      const row = document.querySelector<HTMLElement>('.dock-dropdown li[data-tab-key="t6"]');
      if (!row) throw new Error('no row for t6');
      act(() => row.focus());

      await user.keyboard('{Enter}');
      rerenderWith({ activeKey: 't6' });

      await waitFor(() => expect(document.activeElement).toBe(tabButton('t6')));
    });

    it('moves focus to the tab picked from the list with the pointer', async () => {
      navWidth = navWidthFor(4);
      const { rerenderWith } = renderStrip();
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      await user.click(screen.getByRole('button', { name: /^More tabs/ }));
      const row = document.querySelector('.dock-dropdown li[data-tab-key="t6"]');
      if (!row) throw new Error('no row for t6');

      await user.click(row);
      rerenderWith({ activeKey: 't6' });

      await waitFor(() => expect(document.activeElement).toBe(tabButton('t6')));
    });

    it('returns focus to the overflow button on Escape after an earlier pick', async () => {
      navWidth = navWidthFor(4);
      const { rerenderWith } = renderStrip();
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      await user.click(screen.getByRole('button', { name: /^More tabs/ }));
      const row = document.querySelector('.dock-dropdown li[data-tab-key="t6"]');
      if (!row) throw new Error('no row for t6');
      await user.click(row);
      rerenderWith({ activeKey: 't6' });
      await waitFor(() => expect(document.activeElement).toBe(tabButton('t6')));

      await user.click(screen.getByRole('button', { name: /^More tabs/ }));
      await user.keyboard('{Escape}');

      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('button', { name: /^More tabs/ })),
      );
    });

    it('does not take focus for a pick while another frame holds focus', async () => {
      navWidth = navWidthFor(4);
      const { rerenderWith } = renderStrip();
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      await user.click(screen.getByRole('button', { name: /^More tabs/ }));
      const row = document.querySelector('.dock-dropdown li[data-tab-key="t6"]');
      if (!row) throw new Error('no row for t6');
      const frame = document.body.appendChild(document.createElement('iframe'));
      onTestFinished(() => frame.remove());
      vi.spyOn(document, 'activeElement', 'get').mockReturnValue(frame);
      const focus = vi.spyOn(HTMLElement.prototype, 'focus');

      await user.click(row);
      rerenderWith({ activeKey: 't6' });
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 100);
        });
      });

      expect(
        focus.mock.contexts.filter(
          (element) => element instanceof Element && element.matches('.dock-tab-btn'),
        ),
      ).toEqual([]);
    });
  });

  describe('keyboard', () => {
    function pressOnActive(container: HTMLElement, key: string) {
      const button = container.querySelector('.dock-tab-active > .dock-tab-btn');
      if (!button) throw new Error('no active tab');
      fireEvent.keyDown(button, { key });
    }

    it('moves to the next tab even when it is only in the overflow list', () => {
      navWidth = navWidthFor(4);
      const { container, onTabClick } = renderStrip({ activeKey: 't4' });

      pressOnActive(container, 'ArrowRight');

      expect(onTabClick).toHaveBeenCalledWith('t5', expect.anything());
    });

    it('moves to the previous tab with ArrowLeft', () => {
      navWidth = 2000;
      const { container, onTabClick } = renderStrip({ activeKey: 't4' });

      pressOnActive(container, 'ArrowLeft');

      expect(onTabClick).toHaveBeenCalledWith('t3', expect.anything());
    });

    it('jumps to the first and last tab with Home and End', () => {
      navWidth = navWidthFor(4);
      const { container, onTabClick } = renderStrip({ activeKey: 't3' });

      pressOnActive(container, 'End');
      expect(onTabClick).toHaveBeenLastCalledWith('t8', expect.anything());
      pressOnActive(container, 'Home');
      expect(onTabClick).toHaveBeenLastCalledWith('t1', expect.anything());
    });

    it.each(['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const)(
      'makes a key pressed with %s held inert: no tab changes, not default-prevented, and rc-dock’s bar never sees it',
      (modifier) => {
        navWidth = 2000;
        const { container, onTabClick, dockContext, keysReachingBar } = renderStrip({
          activeKey: 't4',
        });
        const button = container.querySelector('.dock-tab-active > .dock-tab-btn');
        if (!button) throw new Error('no active tab');

        // fireEvent returns false when the event was default-prevented
        const notPrevented = ['ArrowLeft', 'ArrowRight', 'Home', 'End'].map((key) =>
          fireEvent.keyDown(button, { key, [modifier]: true }),
        );
        expect(notPrevented).toEqual([true, true, true, true]);

        expect(onTabClick).not.toHaveBeenCalled();
        expect(dockContext.navigateToPanel).not.toHaveBeenCalled();
        // rc-dock's own handler on the bar would step among the drawn tabs, so the keys stop here
        expect(keysReachingBar).toEqual([]);
      },
    );

    it('leaves the group at its last tab, as rc-dock does', () => {
      navWidth = 2000;
      const { container, onTabClick, dockContext } = renderStrip({ activeKey: 't8' });

      pressOnActive(container, 'ArrowRight');

      expect(onTabClick).not.toHaveBeenCalled();
      expect(dockContext.navigateToPanel).toHaveBeenCalledWith(
        container.querySelector('.dock-bar'),
        'ArrowRight',
      );
    });

    it('keeps only the latest key press’s focus request, so an earlier one cannot steal focus later', () => {
      navWidth = navWidthFor(4);
      const frames: FrameRequestCallback[] = [];
      vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
        frames.push(callback),
      );
      vi.stubGlobal('cancelAnimationFrame', (id: number) => {
        frames[id - 1] = () => {};
      });
      const runFrames = () => frames.splice(0).forEach((callback) => callback(0));
      const { container, rerenderWith } = renderStrip({ activeKey: 't4' });

      // ArrowRight asks for t5, which is only listed so far; ArrowLeft then asks for t3, drawn
      pressOnActive(container, 'ArrowRight');
      pressOnActive(container, 'ArrowLeft');
      runFrames();
      const t3Button = container.querySelector('[data-tab-key="t3"] > .dock-tab-btn');
      expect(document.activeElement).toBe(t3Button);

      // t5 gets drawn later (here: it becomes active); the abandoned request must not focus it
      rerenderWith({ activeKey: 't5' });
      runFrames();
      expect(document.activeElement).toBe(t3Button);
    });

    /** Presses `key` on the button of the tab `tabKey`, which need not be the active tab */
    function pressOn(container: HTMLElement, tabKey: string, key: string) {
      const button = container.querySelector(`[data-tab-key="${tabKey}"] > .dock-tab-btn`);
      if (!button) throw new Error(`no button for ${tabKey}`);
      fireEvent.keyDown(button, { key });
    }

    it('steps from the focused tab, not the active one', () => {
      navWidth = 2000;
      const { container, onTabClick } = renderStrip({ activeKey: 't2' });

      pressOn(container, 't5', 'ArrowRight');
      expect(onTabClick).toHaveBeenLastCalledWith('t6', expect.anything());
      pressOn(container, 't5', 'ArrowLeft');
      expect(onTabClick).toHaveBeenLastCalledWith('t4', expect.anything());
    });

    it('activates the tab before a focused inactive tab even when that is the active tab', () => {
      navWidth = 2000;
      const { container, onTabClick, dockContext } = renderStrip({ activeKey: 't2' });

      pressOn(container, 't3', 'ArrowLeft');

      expect(onTabClick).toHaveBeenLastCalledWith('t2', expect.anything());
      expect(dockContext.navigateToPanel).not.toHaveBeenCalled();
    });

    it('leaves the group from a focused last tab that is not the active one', () => {
      navWidth = 2000;
      const { container, onTabClick, dockContext } = renderStrip({ activeKey: 't2' });

      pressOn(container, 't8', 'ArrowRight');

      expect(onTabClick).not.toHaveBeenCalled();
      expect(dockContext.navigateToPanel).toHaveBeenCalledWith(
        container.querySelector('.dock-bar'),
        'ArrowRight',
      );
    });

    it('activates a focused inactive first or last tab with Home or End', () => {
      navWidth = 2000;
      const { container, onTabClick } = renderStrip({ activeKey: 't4' });

      pressOn(container, 't1', 'Home');
      expect(onTabClick).toHaveBeenLastCalledWith('t1', expect.anything());
      pressOn(container, 't8', 'End');
      expect(onTabClick).toHaveBeenLastCalledWith('t8', expect.anything());
    });

    it('ignores keys pressed inside a menu the tab header opens in a portal', () => {
      navWidth = 2000;
      const portalTarget = document.body.appendChild(document.createElement('div'));
      const headerWithMenu = (key: string) =>
        createElement(
          'div',
          { role: 'tab', 'data-header': key },
          key,
          key === 't3'
            ? createPortal(
                createElement('button', { type: 'button', 'data-menu-item': key }, 'Float tab'),
                portalTarget,
              )
            : undefined,
        );
      const keyedPanes = KEYS.map((key) => createElement('div', { key, tab: headerWithMenu(key) }));
      const { onTabClick, dockContext, keysReachingBar } = renderStrip({
        activeKey: 't3',
        panes: keyedPanes,
      });
      const menuItem = document.querySelector('[data-menu-item="t3"]');
      if (!menuItem) throw new Error('no menu item');

      ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter'].forEach((key) =>
        fireEvent.keyDown(menuItem, { key }),
      );

      expect(onTabClick).not.toHaveBeenCalled();
      expect(dockContext.navigateToPanel).not.toHaveBeenCalled();
      // Nor do they reach rc-dock's own arrow handling on the bar, which would switch tabs or
      // move to another tab group while the menu's submenus open and close
      expect(keysReachingBar.filter((key) => key.startsWith('Arrow'))).toEqual([]);
      portalTarget.remove();
    });

    it('keeps arrow keys pressed in the overflow list from reaching the bar', async () => {
      navWidth = navWidthFor(4);
      const { onTabClick, keysReachingBar } = renderStrip();
      await openOverflowList();
      const row = document.querySelector('.dock-dropdown li[data-tab-key="t6"]');
      if (!row) throw new Error('no row for t6');

      ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].forEach((key) =>
        fireEvent.keyDown(row, { key }),
      );

      expect(keysReachingBar.filter((key) => key.startsWith('Arrow'))).toEqual([]);
      expect(onTabClick).not.toHaveBeenCalled();
    });

    it('leaves the up and down arrows on a tab to rc-dock, which moves to the group above or below', () => {
      navWidth = 2000;
      const { container, keysReachingBar } = renderStrip({ activeKey: 't2' });

      pressOn(container, 't2', 'ArrowDown');
      pressOn(container, 't2', 'ArrowUp');

      expect(keysReachingBar).toEqual(['ArrowDown', 'ArrowUp']);
    });

    it('steps from the focused tab in a right-to-left layout too', () => {
      navWidth = 2000;
      const { container, onTabClick } = renderStrip({ activeKey: 't2', rtl: true });

      pressOn(container, 't5', 'ArrowLeft');

      expect(onTabClick).toHaveBeenLastCalledWith('t6', expect.anything());
    });

    it('mirrors the arrows in a right-to-left layout', () => {
      navWidth = 2000;
      const { container, onTabClick } = renderStrip({ activeKey: 't4', rtl: true });

      pressOnActive(container, 'ArrowLeft');
      expect(onTabClick).toHaveBeenLastCalledWith('t5', expect.anything());
      pressOnActive(container, 'ArrowRight');
      expect(onTabClick).toHaveBeenLastCalledWith('t3', expect.anything());
    });
  });

  it('does not move the bar on the mouse wheel', () => {
    navWidth = navWidthFor(4);
    const { container } = renderStrip();

    fireEvent.wheel(container.querySelector('.dock-nav-list') ?? container, { deltaX: 200 });

    expect(barKeys(container)).toEqual(['t1', 't2', 't3', 't4']);
    expect(container.querySelector<HTMLElement>('.dock-nav-list')?.style.transform ?? '').toBe('');
  });
});

/** Opens the overflow list through its button, as a pointer does */
async function openOverflowList() {
  await userEvent
    .setup({ pointerEventsCheck: 0 })
    .click(screen.getByRole('button', { name: /^More tabs/ }));
}
