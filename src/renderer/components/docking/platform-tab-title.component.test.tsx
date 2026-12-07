import '@testing-library/jest-dom';
import React from 'react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useIsFocusedWindow } from '@renderer/hooks/use-is-focused-window.hook';
import { useInterfaceMode } from '@renderer/hooks/use-interface-mode.hook';
import { useLastFocusedTabId } from '@renderer/hooks/use-last-focused-tab-id.hook';
import { useLastSelectedScriptureNavigableWebViewId } from '@renderer/hooks/use-last-selected-scripture-navigable-web-view-id.hook';
import { __resetTabMenuCacheForTesting, PlatformTabTitle } from './platform-tab-title.component';

// #region mocks

/**
 * Mutable focus subject the mocked `useData(...).Focus(...)` hook returns. Captured by the
 * `@renderer/hooks/papi-hooks` mock factory below and reassigned per test.
 */
let mockFocusSubject: unknown;

vi.mock('@renderer/hooks/papi-hooks', () => ({
  useLocalizedStrings: vi.fn(() => [
    {
      '%tab_aria_tab%': 'tab',
      '%window_label_empty%': 'Empty window',
    },
  ]),
  useData: vi.fn(() => ({
    Focus: () => [mockFocusSubject, vi.fn()],
  })),
  useDataProvider: vi.fn(() => undefined),
}));

vi.mock('@shared/services/menu-data.service', () => ({
  menuDataService: {
    dataProviderName: 'platform.menuDataServiceDataProvider',
    // Each tab reads its contributed menu once at mount rather than subscribing to it
    getWebViewMenu: vi.fn(async () => ({
      includeDefaults: true,
      tabMenu: {
        groups: { 'platform.tabWindow': { order: 100, isExtensible: true } },
        items: [
          {
            label: 'Float Tab',
            group: 'platform.tabWindow',
            order: 100,
            command: 'platform.floatTab',
          },
        ],
      },
    })),
  },
}));

vi.mock('@renderer/hooks/use-last-selected-scripture-navigable-web-view-id.hook', () => ({
  useLastSelectedScriptureNavigableWebViewId: vi.fn(() => undefined),
}));

vi.mock('@renderer/hooks/use-last-focused-tab-id.hook', () => ({
  useLastFocusedTabId: vi.fn(() => undefined),
}));

// Default to focused so the existing window-focus tests (written before this window-focus gating
// existed) keep exercising the effect; the gating tests below override this to false.
vi.mock('@renderer/hooks/use-is-focused-window.hook', () => ({
  useIsFocusedWindow: vi.fn(() => true),
}));

// Mock heavy transitive deps that run side-effects at module init in jsdom.
vi.mock('../../../shared/services/logger.service');
vi.mock('@renderer/services/theme.service', () => ({
  __esModule: true,
  localThemeService: {},
}));

// Default to a settled power mode so the existing tint tests exercise the tint, and Simple-mode
// tests see their menu decision resolve immediately; individual tests override this to exercise
// Simple mode.
vi.mock('@renderer/hooks/use-interface-mode.hook', () => ({
  useInterfaceMode: vi.fn(() => ['power', undefined, true]),
}));

vi.mock('@renderer/services/web-view.service-shard', () => ({
  floatTab: vi.fn(),
  updateTabPartialSync: vi.fn(),
  // Two tabs open, so a tab is never the only one in its window unless a test says otherwise
  getOpenTabCountSync: vi.fn(() => 2),
}));

vi.mock('@shared/services/logger.service', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock('@shared/services/window.service', () => ({
  windowService: { dataProviderName: 'platform.windowServiceDataProvider' },
}));

// PlatformTabTitle subscribes to the window-focus data provider and renders localized strings.
// Stub the context-menu/tooltip primitives so the context-menu-gating tests below can assert on
// presence/absence of the ContextMenu wrapper without depending on Radix's portal/asChild behavior.
vi.mock('platform-bible-react', async (importOriginal) => {
  const actual = await importOriginal<object>();
  return {
    ...actual,
    ContextMenu: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="context-menu">{children}</div>
    ),
    ContextMenuTrigger: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
    ContextMenuContent: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
    ContextMenuItem: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
    Tooltip: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
    TooltipProvider: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
    TooltipTrigger: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
    TooltipContent: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
  };
});

// jsdom has no ResizeObserver; stub it capturing the callback so tests can simulate column
// resizes (same pattern as use-view-visibility.hook.test.ts).
type MinimalResizeCallback = (entries: { contentRect: { width: number } }[]) => void;

let resizeCallback: MinimalResizeCallback | undefined;
const mockResizeObserve = vi.fn();
const mockResizeDisconnect = vi.fn();

beforeEach(() => {
  resizeCallback = undefined;
  mockResizeObserve.mockClear();
  mockResizeDisconnect.mockClear();
  vi.stubGlobal(
    'ResizeObserver',
    vi.fn((callback: MinimalResizeCallback) => {
      resizeCallback = callback;
      return { observe: mockResizeObserve, disconnect: mockResizeDisconnect };
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  __resetTabMenuCacheForTesting();
});

/**
 * Triggers a recompute of the icon-only-density decision (as a real column resize would). The
 * component reads current geometry directly (`getBoundingClientRect()`) rather than from the resize
 * entry, so callers must set up the desired panel/measure-clone widths (see
 * `setPanelWidth`/`setMeasureCloneWidth` below) before calling this.
 */
function simulateColumnResize() {
  act(() => {
    resizeCallback?.([]);
  });
}

// #endregion

/**
 * CSS class applied to the active tab header while it is the navigation target and focus is outside
 * all tabs
 */
const cssClassTabHeaderLastSelected = 'platform-dock-tab-last-selected';
/**
 * CSS class applied to the active tab content pane while it is the navigation target and focus is
 * outside all tabs
 */
const cssClassTabContentLastSelected = 'platform-dock-tabpane-last-selected';

/** CSS class applied to the active tab header while it is this window's focused tab */
const cssClassTabHeaderWindowFocus = 'platform-dock-tab-window-focus';
/** CSS class applied to the active tab content pane while it is this window's focused tab */
const cssClassTabContentWindowFocus = 'platform-dock-tabpane-window-focus';

/**
 * The tab title mounted inside a stand-in for rc-dock's DOM structure: a `.dock-panel` ancestor
 * containing `.dock-nav-wrap` > `.dock-nav-list` > the active tab header (where `PlatformTabTitle`
 * mounts, matching the DOM walk the icon-only-density effect performs) as a sibling of the active
 * tab content pane (mirroring the last-selected-tint effect's walk: header → `.dock-panel` →
 * `.dock-tabpane-active`). Factored out (not just called from `renderTabTitle`) so a test can also
 * pass it to `rerender` to re-render the identical tree after changing a mock, e.g.
 * `useInterfaceMode`.
 */
function tabTitleTree(id: string, tooltip?: string) {
  return (
    <div className="dock-panel">
      <div className="dock-nav-wrap">
        <div className="dock-nav-list">
          <div className="dock-tab-active">
            <PlatformTabTitle id={id} text="Tab title" tooltip={tooltip} />
          </div>
        </div>
      </div>
      <div className="dock-tabpane-active" />
    </div>
  );
}

/** Renders {@link tabTitleTree}. */
function renderTabTitle(id: string, tooltip?: string) {
  return render(tabTitleTree(id, tooltip));
}

/** A zero-filled `DOMRect`-shaped object with just `width` overridden, for mocking layout in jsdom. */
function makeRectWithWidth(width: number): DOMRect {
  return { width, height: 0, top: 0, right: 0, bottom: 0, left: 0, x: 0, y: 0, toJSON: () => ({}) };
}

/**
 * Sets `.dock-panel`'s `getBoundingClientRect().width` (jsdom doesn't compute real layout, so this
 * never reflects actual rendered geometry) to simulate the enclosing column being `width` px wide.
 */
function setPanelWidth(container: HTMLElement, width: number) {
  const panel = container.querySelector('.dock-panel');
  if (!panel) throw new Error('setPanelWidth: .dock-panel not found');
  vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue(makeRectWithWidth(width));
}

/**
 * Sets this tab's `.platform-tab-title-measure` clone's `getBoundingClientRect().width` (jsdom
 * doesn't compute real layout) to simulate the tab bar needing `width` px at full icon+title size.
 * With a single rendered tab (as `renderTabTitle` produces), this clone's width IS the tab bar's
 * full content width the component sums across siblings.
 */
function setMeasureCloneWidth(container: HTMLElement, width: number) {
  const clone = container.querySelector('.platform-tab-title-measure');
  if (!clone) throw new Error('setMeasureCloneWidth: .platform-tab-title-measure not found');
  vi.spyOn(clone, 'getBoundingClientRect').mockReturnValue(makeRectWithWidth(width));
}

describe('PlatformTabTitle last-selected web view highlighting', () => {
  afterEach(() => {
    cleanup();
    vi.mocked(useLastSelectedScriptureNavigableWebViewId).mockReturnValue(undefined);
    vi.mocked(useLastFocusedTabId).mockReturnValue(undefined);
    vi.mocked(useInterfaceMode).mockReturnValue(['power', undefined, true]);
    mockFocusSubject = undefined;
  });

  it('does not add the last-selected class in Simple mode, even when this tab is the last-selected web view, was the last focused tab, and focus is outside all tabs (the tint is Power-only)', () => {
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    vi.mocked(useLastSelectedScriptureNavigableWebViewId).mockReturnValue('web-view-1');
    vi.mocked(useLastFocusedTabId).mockReturnValue('web-view-1');
    mockFocusSubject = undefined;

    const { container } = renderTabTitle('web-view-1');

    expect(container.querySelector('.dock-tab-active')).not.toHaveClass(
      cssClassTabHeaderLastSelected,
    );
    expect(container.querySelector('.dock-tabpane-active')).not.toHaveClass(
      cssClassTabContentLastSelected,
    );
  });

  it('adds the last-selected class to the header and content pane when this tab is the last-selected web view, was the last focused tab, and focus is outside all tabs (undefined focus subject)', async () => {
    vi.mocked(useLastSelectedScriptureNavigableWebViewId).mockReturnValue('web-view-1');
    vi.mocked(useLastFocusedTabId).mockReturnValue('web-view-1');
    mockFocusSubject = undefined;

    const { container } = renderTabTitle('web-view-1');
    // This tab mounts in Power mode, so it reads its contributed menu; let that settle first.
    await act(async () => {});

    expect(container.querySelector('.dock-tab-active')).toHaveClass(cssClassTabHeaderLastSelected);
    expect(container.querySelector('.dock-tabpane-active')).toHaveClass(
      cssClassTabContentLastSelected,
    );
  });

  it('adds the last-selected class to the header and content pane when this tab is the last-selected web view, was the last focused tab, and focus is outside all tabs (focusType "other")', async () => {
    vi.mocked(useLastSelectedScriptureNavigableWebViewId).mockReturnValue('web-view-1');
    vi.mocked(useLastFocusedTabId).mockReturnValue('web-view-1');
    mockFocusSubject = { focusType: 'other' };

    const { container } = renderTabTitle('web-view-1');
    // This tab mounts in Power mode, so it reads its contributed menu; let that settle first.
    await act(async () => {});

    expect(container.querySelector('.dock-tab-active')).toHaveClass(cssClassTabHeaderLastSelected);
    expect(container.querySelector('.dock-tabpane-active')).toHaveClass(
      cssClassTabContentLastSelected,
    );
  });

  it('does not add the last-selected class when the user focused a different (e.g. non-navigable) tab after this one, even though this tab is still the navigation target', async () => {
    // Reproduces: click scripture-navigable web view 1, click non-navigable web view 2 (tracker
    // retains web view 1), click the top toolbar (focus outside all tabs). Web view 1 still drives
    // BCV navigation but must not be tinted because it was not the tab the user was last in.
    vi.mocked(useLastSelectedScriptureNavigableWebViewId).mockReturnValue('web-view-1');
    vi.mocked(useLastFocusedTabId).mockReturnValue('web-view-2');
    mockFocusSubject = { focusType: 'other' };

    const { container } = renderTabTitle('web-view-1');
    // This tab mounts in Power mode, so it reads its contributed menu; let that settle first.
    await act(async () => {});

    expect(container.querySelector('.dock-tab-active')).not.toHaveClass(
      cssClassTabHeaderLastSelected,
    );
    expect(container.querySelector('.dock-tabpane-active')).not.toHaveClass(
      cssClassTabContentLastSelected,
    );
  });

  it('removes the last-selected class from the header and content pane when this tab becomes focused', async () => {
    vi.mocked(useLastSelectedScriptureNavigableWebViewId).mockReturnValue('web-view-1');
    mockFocusSubject = { focusType: 'webView', id: 'web-view-1' };

    const { container } = renderTabTitle('web-view-1');
    // This tab mounts in Power mode, so it reads its contributed menu; let that settle first.
    await act(async () => {});

    expect(container.querySelector('.dock-tab-active')).not.toHaveClass(
      cssClassTabHeaderLastSelected,
    );
    expect(container.querySelector('.dock-tabpane-active')).not.toHaveClass(
      cssClassTabContentLastSelected,
    );
  });

  it('removes the last-selected class from the header and content pane when a DIFFERENT tab is focused (PT9 parity: no dual highlight)', async () => {
    vi.mocked(useLastSelectedScriptureNavigableWebViewId).mockReturnValue('web-view-1');
    mockFocusSubject = { focusType: 'tab', tabType: 'webView', id: 'some-other-tab' };

    const { container } = renderTabTitle('web-view-1');
    // This tab mounts in Power mode, so it reads its contributed menu; let that settle first.
    await act(async () => {});

    expect(container.querySelector('.dock-tab-active')).not.toHaveClass(
      cssClassTabHeaderLastSelected,
    );
    expect(container.querySelector('.dock-tabpane-active')).not.toHaveClass(
      cssClassTabContentLastSelected,
    );
  });

  it('removes the last-selected class from the header and content pane when a DIFFERENT web view is focused (PT9 parity: no dual highlight)', async () => {
    vi.mocked(useLastSelectedScriptureNavigableWebViewId).mockReturnValue('web-view-1');
    mockFocusSubject = { focusType: 'webView', id: 'some-other-web-view' };

    const { container } = renderTabTitle('web-view-1');
    // This tab mounts in Power mode, so it reads its contributed menu; let that settle first.
    await act(async () => {});

    expect(container.querySelector('.dock-tab-active')).not.toHaveClass(
      cssClassTabHeaderLastSelected,
    );
    expect(container.querySelector('.dock-tabpane-active')).not.toHaveClass(
      cssClassTabContentLastSelected,
    );
  });

  it('does not add the last-selected class to the header or content pane when this tab is not the last-selected web view', async () => {
    vi.mocked(useLastSelectedScriptureNavigableWebViewId).mockReturnValue('some-other-web-view');
    mockFocusSubject = undefined;

    const { container } = renderTabTitle('web-view-1');
    // This tab mounts in Power mode, so it reads its contributed menu; let that settle first.
    await act(async () => {});

    expect(container.querySelector('.dock-tab-active')).not.toHaveClass(
      cssClassTabHeaderLastSelected,
    );
    expect(container.querySelector('.dock-tabpane-active')).not.toHaveClass(
      cssClassTabContentLastSelected,
    );
  });

  it('does not tint a sibling tab header or pane when the last-selected tab is not the front tab in its panel', async () => {
    // The last-selected web view's tab is NOT the active tab in its panel: a sibling tab (e.g.
    // Settings) is active instead, so the sibling's header and pane carry
    // .dock-tab-active/.dock-tabpane-active and this tab's header does not
    vi.mocked(useLastSelectedScriptureNavigableWebViewId).mockReturnValue('web-view-1');
    mockFocusSubject = { focusType: 'tab', id: 'settings-tab' };

    const { container } = render(
      <div className="dock-panel">
        <div className="dock-tab-active" />
        <div className="dock-tab">
          <PlatformTabTitle id="web-view-1" text="Tab title" />
        </div>
        <div className="dock-tabpane-active" />
      </div>,
    );
    // This tab mounts in Power mode, so it reads its contributed menu; let that settle first.
    await act(async () => {});

    expect(container.querySelector('.dock-tab-active')).not.toHaveClass(
      cssClassTabHeaderLastSelected,
    );
    expect(container.querySelector('.dock-tabpane-active')).not.toHaveClass(
      cssClassTabContentLastSelected,
    );
  });
});

describe('PlatformTabTitle window-focus highlighting', () => {
  afterEach(() => {
    cleanup();
    vi.mocked(useIsFocusedWindow).mockReturnValue(true);
    mockFocusSubject = undefined;
  });

  it('adds the window-focus class to the header and content pane when this tab is the focus subject and this window is the focused one', () => {
    vi.mocked(useIsFocusedWindow).mockReturnValue(true);
    mockFocusSubject = { focusType: 'tab', id: 'web-view-1' };

    const { container } = renderTabTitle('web-view-1');

    expect(container.querySelector('.dock-tab-active')).toHaveClass(cssClassTabHeaderWindowFocus);
    expect(container.querySelector('.dock-tabpane-active')).toHaveClass(
      cssClassTabContentWindowFocus,
    );
  });

  it('does not add the window-focus class when this tab is the focus subject but this window is not the focused one', () => {
    // This is the "ring in every window" bug: without this gate, every window with the same focus
    // subject state would show the ring, not just the one the user is actually in.
    vi.mocked(useIsFocusedWindow).mockReturnValue(false);
    mockFocusSubject = { focusType: 'tab', id: 'web-view-1' };

    const { container } = renderTabTitle('web-view-1');

    expect(container.querySelector('.dock-tab-active')).not.toHaveClass(
      cssClassTabHeaderWindowFocus,
    );
    expect(container.querySelector('.dock-tabpane-active')).not.toHaveClass(
      cssClassTabContentWindowFocus,
    );
  });

  it('does not add the window-focus class when this window is focused but this tab is not the focus subject', () => {
    vi.mocked(useIsFocusedWindow).mockReturnValue(true);
    mockFocusSubject = { focusType: 'tab', id: 'some-other-web-view' };

    const { container } = renderTabTitle('web-view-1');

    expect(container.querySelector('.dock-tab-active')).not.toHaveClass(
      cssClassTabHeaderWindowFocus,
    );
    expect(container.querySelector('.dock-tabpane-active')).not.toHaveClass(
      cssClassTabContentWindowFocus,
    );
  });
});

describe('PlatformTabTitle context-menu gating', () => {
  afterEach(() => {
    cleanup();
    vi.mocked(useInterfaceMode).mockReturnValue(['power', undefined, true]);
  });

  it('power mode: wraps the title in a ContextMenu', async () => {
    vi.mocked(useInterfaceMode).mockReturnValue(['power', undefined, true]);
    render(<PlatformTabTitle text="Tab" id="tab-1" />);
    // The tab reads its contributed menu when it mounts, and renders no menu until that lands
    await act(async () => {});
    expect(screen.queryByTestId('context-menu')).toBeInTheDocument();
  });

  it('simple mode: no tab menu when the contributed menu has no zoom group', async () => {
    // This fixture's contributed menu holds only `platform.tabWindow`, which Simple mode narrows
    // away entirely, so the Simple-mode expectation (no menu at all) holds even though both modes
    // perform the same mount-time read.
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    render(<PlatformTabTitle text="Tab" id="tab-1" />);
    await act(async () => {});
    expect(screen.queryByTestId('context-menu')).not.toBeInTheDocument();
  });
});

describe('PlatformTabTitle responsive icon-only density (Simple mode)', () => {
  afterEach(() => {
    cleanup();
    vi.mocked(useInterfaceMode).mockReturnValue(['power', undefined, true]);
  });

  it('hides the title text once the tab bar’s real full content no longer fits the available space', () => {
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    const { container } = renderTabTitle('web-view-1');
    setPanelWidth(container, 300);
    setMeasureCloneWidth(container, 500);

    simulateColumnResize();

    expect(container.querySelector('.platform-tab-title')).toHaveClass('icon-only');
  });

  it('keeps the title text visible when the available space exceeds the tab bar’s real full content width', () => {
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    const { container } = renderTabTitle('web-view-1');
    setPanelWidth(container, 900);
    setMeasureCloneWidth(container, 500);

    simulateColumnResize();

    expect(container.querySelector('.platform-tab-title')).not.toHaveClass('icon-only');
  });

  it('measures live rather than caching a past reading, so a column that started too narrow correctly expands once genuinely widened', () => {
    // Regression test for a real bug: an earlier version cached the full-content width only the
    // first time it saw `!wasIconOnly`, which could capture a wrong value if that first
    // measurement happened during a transient state (e.g. before a sibling tab's title finished
    // loading) — and, since the cache only ever updated while NOT collapsed, a bad value taken
    // right before collapsing could never self-correct, leaving the tab stuck icon-only forever
    // regardless of how wide the column later became (confirmed via CDP up to a 3000px window).
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    const { container } = renderTabTitle('web-view-1');

    setPanelWidth(container, 300);
    setMeasureCloneWidth(container, 500);
    simulateColumnResize();
    expect(container.querySelector('.platform-tab-title')).toHaveClass('icon-only');

    // Widen enough to fit the SAME full-content width (500) again — no caching means this always
    // re-reads the true current content width, so it must correctly re-expand.
    setPanelWidth(container, 900);
    simulateColumnResize();

    expect(container.querySelector('.platform-tab-title')).not.toHaveClass('icon-only');
  });

  it('never observes the panel for resize in Power mode', async () => {
    vi.mocked(useInterfaceMode).mockReturnValue(['power', undefined, true]);
    const { container } = renderTabTitle('web-view-1');
    // This tab mounts in Power mode, so it reads its contributed menu; let that settle first.
    await act(async () => {});

    expect(mockResizeObserve).not.toHaveBeenCalledWith(container.querySelector('.dock-panel'));
  });

  it('recomputes icon-only state when tab content mutates without a panel resize (e.g. a sibling tab’s title resolving from a loading placeholder), via the MutationObserver fallback', async () => {
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    const { container } = renderTabTitle('web-view-1');
    setPanelWidth(container, 300);
    setMeasureCloneWidth(container, 200);
    simulateColumnResize();
    expect(container.querySelector('.platform-tab-title')).not.toHaveClass('icon-only');

    // Widen the mocked measurement (as if the real title text had just resolved) and mutate the
    // clone's DOM content directly — jsdom's native MutationObserver (unlike ResizeObserver above,
    // this isn't stubbed) should pick this up with no explicit resize/`simulateColumnResize()` call.
    setMeasureCloneWidth(container, 500);
    const clone = container.querySelector('.platform-tab-title-measure');
    const titleSpan = clone?.querySelector('span:last-child');
    act(() => {
      if (titleSpan) titleSpan.textContent = 'A much longer resolved title';
    });

    await waitFor(() =>
      expect(container.querySelector('.platform-tab-title')).toHaveClass('icon-only'),
    );
  });

  it('reflects the resolved title into aria-label once collapsed to icon-only, so a screen reader can distinguish tabs whose visible title text is hidden', () => {
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    const { container } = renderTabTitle('web-view-1');
    setPanelWidth(container, 300);
    setMeasureCloneWidth(container, 500);

    simulateColumnResize();

    expect(container.querySelector('.platform-tab-title')).toHaveAttribute(
      'aria-label',
      'Tab title',
    );
  });

  it('keeps the generic aria-label while the title text is still visible (not icon-only)', () => {
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    const { container } = renderTabTitle('web-view-1');
    setPanelWidth(container, 900);
    setMeasureCloneWidth(container, 500);

    simulateColumnResize();

    expect(container.querySelector('.platform-tab-title')).toHaveAttribute('aria-label', 'tab');
  });

  it('suppresses a tooltip that only repeats the already-visible title once there is room to show the title text', () => {
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    const { container } = renderTabTitle('web-view-1', 'Tab title');
    setPanelWidth(container, 900);
    setMeasureCloneWidth(container, 500);

    simulateColumnResize();

    expect(container.querySelector('.platform-tab-title')).not.toHaveClass('icon-only');
    expect(screen.queryByText('Tab title', { selector: 'p' })).not.toBeInTheDocument();
  });

  it('still shows a tooltip that mirrors the title once collapsed to icon-only, since the title text is hidden there', () => {
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    const { container } = renderTabTitle('web-view-1', 'Tab title');
    setPanelWidth(container, 300);
    setMeasureCloneWidth(container, 500);

    simulateColumnResize();

    expect(container.querySelector('.platform-tab-title')).toHaveClass('icon-only');
    expect(screen.queryByText('Tab title', { selector: 'p' })).toBeInTheDocument();
  });

  it('shows a tooltip that conveys more than the title even while the title text is already visible', () => {
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    const { container } = renderTabTitle('web-view-1', 'Extra detail beyond the title');
    setPanelWidth(container, 900);
    setMeasureCloneWidth(container, 500);

    simulateColumnResize();

    expect(container.querySelector('.platform-tab-title')).not.toHaveClass('icon-only');
    expect(
      screen.queryByText('Extra detail beyond the title', { selector: 'p' }),
    ).toBeInTheDocument();
  });

  it('resets icon-only state on a Simple->Power mode switch at runtime, so a tab that was collapsed in Simple mode does not stay stuck icon-only-styled in Power mode', async () => {
    // Regression test for a real bug: the icon-only effect's early return for Power mode never
    // reset `isIconOnly`, and both modes render the tab title through the same code path that
    // applies the icon-only class — so a tab collapsed to icon-only in Simple mode stayed stuck
    // that way after switching to Power mode at runtime (`useInterfaceMode` is a live subscription,
    // so the effect does re-run on the switch — it just didn't clear the stale state).
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    const { container, rerender } = renderTabTitle('web-view-1');
    setPanelWidth(container, 300);
    setMeasureCloneWidth(container, 500);
    simulateColumnResize();
    expect(container.querySelector('.platform-tab-title')).toHaveClass('icon-only');

    vi.mocked(useInterfaceMode).mockReturnValue(['power', undefined, true]);
    rerender(tabTitleTree('web-view-1'));
    // The switch to Power mode makes this tab read its contributed menu; let that settle first.
    await act(async () => {});

    expect(container.querySelector('.platform-tab-title')).not.toHaveClass('icon-only');
  });
});

describe('PlatformTabTitle shortened title tooltip (Power mode)', () => {
  afterEach(() => {
    cleanup();
    vi.mocked(useInterfaceMode).mockReturnValue(['power', undefined, true]);
  });

  /**
   * Makes the title text report `textWidth` px of text in a `boxWidth` px box (jsdom has no
   * layout), then lets the title re-check, as a real resize of its header would.
   */
  async function setTitleTextWidths(container: HTMLElement, textWidth: number, boxWidth: number) {
    // A Power-mode tab reads its contributed menu, and the title's root swaps when it lands; let that
    // settle first so the stubs go on the text element that is mounted now.
    await act(async () => {});
    const text = container.querySelector('.platform-tab-title-text');
    if (!text) throw new Error('setTitleTextWidths: .platform-tab-title-text not found');
    Object.defineProperty(text, 'scrollWidth', { configurable: true, value: textWidth });
    Object.defineProperty(text, 'clientWidth', { configurable: true, value: boxWidth });
    simulateColumnResize();
  }

  /** The text of each tooltip rendered, exactly (the tooltip stub keeps only its `<p>`). */
  function tooltipTexts() {
    return Array.from(document.querySelectorAll('p'), (paragraph) => paragraph.textContent);
  }

  it('shows the full title in a tooltip once the header has shortened it', async () => {
    const { container } = renderTabTitle('web-view-1');

    await setTitleTextWidths(container, 200, 80);

    expect(screen.queryByText('Tab title', { selector: 'p' })).toBeInTheDocument();
  });

  it('shows no tooltip while the whole title fits', async () => {
    const { container } = renderTabTitle('web-view-1');

    await setTitleTextWidths(container, 80, 80);

    expect(screen.queryByText('Tab title', { selector: 'p' })).not.toBeInTheDocument();
  });

  it('drops the title from the tooltip again once the header widens enough to show it', async () => {
    const { container } = renderTabTitle('web-view-1');
    await setTitleTextWidths(container, 200, 80);

    await setTitleTextWidths(container, 200, 200);

    expect(screen.queryByText('Tab title', { selector: 'p' })).not.toBeInTheDocument();
  });

  it('puts the full title above a tooltip that says more than the title', async () => {
    const { container } = renderTabTitle('web-view-1', 'Extra detail beyond the title');

    await setTitleTextWidths(container, 200, 80);

    expect(tooltipTexts()).toEqual(['Tab title\nExtra detail beyond the title']);
  });

  it('shows a tooltip that only repeats the title once, not twice', async () => {
    const { container } = renderTabTitle('web-view-1', 'Tab title');

    await setTitleTextWidths(container, 200, 80);

    expect(tooltipTexts()).toEqual(['Tab title']);
  });

  it('renders a hidden copy of the title that sets a Power-mode header’s narrowest width', async () => {
    const { container } = renderTabTitle('web-view-1');
    await act(async () => {});

    const floor = container.querySelector('.platform-tab-title-floor');
    expect(floor).toHaveAttribute('data-title', 'Tab title');
    expect(floor).toHaveAttribute('aria-hidden', 'true');
  });

  it('renders no floor copy in Simple mode, whose headers size themselves differently', () => {
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    const { container } = renderTabTitle('web-view-1');

    expect(container.querySelector('.platform-tab-title-floor')).toBeNull();
  });

  it('leaves Simple mode’s tooltip rules alone, even for a title cut short', async () => {
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    const { container } = renderTabTitle('web-view-1');
    setPanelWidth(container, 900);
    setMeasureCloneWidth(container, 500);

    await setTitleTextWidths(container, 200, 80);

    expect(container.querySelector('.platform-tab-title')).not.toHaveClass('icon-only');
    expect(screen.queryByText('Tab title', { selector: 'p' })).not.toBeInTheDocument();
  });
});

describe('PlatformTabTitle header id attribute', () => {
  afterEach(() => {
    cleanup();
  });

  it('marks its root with data-tab-header-id, leaving data-tab-id to the tab’s panel', () => {
    const { container } = render(<PlatformTabTitle id="tab-1" text="Tab" />);

    const header = container.querySelector('.platform-tab-title');
    expect(header).toHaveAttribute('data-tab-header-id', 'tab-1');
    expect(header).not.toHaveAttribute('data-tab-id');
  });
});

describe('PlatformTabTitle icon', () => {
  afterEach(() => {
    cleanup();
  });

  function renderWithIcon(props: { iconName?: string; iconUrl?: string }) {
    const { container } = render(
      <div className="dock-panel">
        <div className="dock-nav-wrap">
          <div className="dock-nav-list">
            <div className="dock-tab-active">
              <PlatformTabTitle id="icon-tab" text="Tab title" {...props} />
            </div>
          </div>
        </div>
        <div className="dock-tabpane-active" />
      </div>,
    );
    // The measure clone is an invisible duplicate used for sizing; the visible title is the first
    return container.querySelector('.platform-tab-title');
  }

  it('renders the lucide icon when iconName is set', () => {
    const title = renderWithIcon({ iconName: 'refresh-cw', iconUrl: 'icon.svg' });

    expect(title?.querySelector('svg')).not.toBeNull();
    // The lucide icon replaces the background-image icon box, so neither the url nor the default
    // logo paints
    expect(title?.querySelector('.tab-menu-icon')).toBeNull();
  });

  it('strokes the lucide icon with currentColor so it follows the text colour', () => {
    const title = renderWithIcon({ iconName: 'refresh-cw' });

    expect(title?.querySelector('svg')?.getAttribute('stroke')).toBe('currentColor');
  });

  it('falls back to iconUrl when only iconUrl is set', () => {
    const title = renderWithIcon({ iconUrl: 'icon.svg' });

    const iconBox = title?.querySelector<HTMLElement>('.tab-menu-icon');
    expect(iconBox?.style.backgroundImage).toContain('icon.svg');
    expect(title?.querySelector('svg')).toBeNull();
  });

  it('shows the default logo when neither is set', () => {
    const title = renderWithIcon({});

    const iconBox = title?.querySelector<HTMLElement>('.tab-menu-icon');
    expect(iconBox).not.toBeNull();
    expect(iconBox?.style.backgroundImage).toBe('');
    expect(title?.querySelector('svg')).toBeNull();
  });

  it('falls back to iconUrl when iconName is unknown', () => {
    const title = renderWithIcon({ iconName: 'not-a-real-icon', iconUrl: 'icon.svg' });

    const iconBox = title?.querySelector<HTMLElement>('.tab-menu-icon');
    expect(iconBox?.style.backgroundImage).toContain('icon.svg');
    expect(title?.querySelector('svg')).toBeNull();
  });

  it('falls back to the default logo when iconName is unknown and there is no iconUrl', () => {
    const title = renderWithIcon({ iconName: 'not-a-real-icon' });

    const iconBox = title?.querySelector<HTMLElement>('.tab-menu-icon');
    expect(iconBox).not.toBeNull();
    expect(iconBox?.style.backgroundImage).toBe('');
  });
});

describe('PlatformTabTitle title text in Power mode', () => {
  afterEach(() => {
    cleanup();
  });

  it('holds its title as text once: the floor copy is drawn from an attribute', async () => {
    vi.mocked(useInterfaceMode).mockReturnValue(['power', undefined, true]);
    const { container } = render(<PlatformTabTitle text="Key terms" id="tab-1" />);
    await act(async () => {});

    const header = container.querySelector('.platform-tab-title');
    expect(header?.textContent?.split('Key terms')).toHaveLength(2);
    expect(screen.getAllByText('Key terms', { exact: true })).toHaveLength(1);
    // The floor copy still exists, so a Power header keeps its floor width
    expect(container.querySelector('.platform-tab-title-floor')).toHaveAttribute(
      'data-title',
      'Key terms',
    );
  });
});
