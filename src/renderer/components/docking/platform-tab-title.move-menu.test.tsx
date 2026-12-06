import '@testing-library/jest-dom';
import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useInterfaceMode } from '@renderer/hooks/use-interface-mode.hook';
import { floatTab, getOpenTabCountSync } from '@renderer/services/web-view.service-shard';
import { sendCommand } from '@shared/services/command.service';
import { menuDataService } from '@shared/services/menu-data.service';
import { logger } from '@shared/services/logger.service';
import { notificationService } from '@shared/services/notification.service';
import { describeWebViewMoveFailure } from '@shared/models/web-view-move.model';
import { __resetTabMenuCacheForTesting, PlatformTabTitle } from './platform-tab-title.component';

// #region mocks

const { localizedStrings } = vi.hoisted(() => {
  const strings: Record<string, string> = {
    '%tab_aria_tab%': 'tab',
    '%tab_contextMenu_floatPanel%': 'Float Tab',
    '%tab_contextMenu_moveTabToNewWindow%': 'Move tab to new window',
    '%tab_contextMenu_moveTabToWindow%': 'Move tab to window',
    '%window_label_empty%': 'Empty window',
    '%someExtension_lookUpWord%': 'Look Up Word',
  };
  return { localizedStrings: strings };
});

vi.mock('@renderer/hooks/papi-hooks', () => ({
  // Answers for the keys it is asked for and nothing else, the way the real hook does. A component
  // that renders a key it never requested therefore renders the raw key, which is what lets a test
  // tell "localized" apart from "happened to be handed the string anyway"
  useLocalizedStrings: vi.fn((keys: string[]) => [
    Object.fromEntries(keys.map((key) => [key, localizedStrings[key] ?? key])),
  ]),
  useData: vi.fn(() => ({
    Focus: () => [undefined, vi.fn()],
  })),
  useDataProvider: vi.fn(() => undefined),
}));

vi.mock('@renderer/hooks/use-last-selected-scripture-navigable-web-view-id.hook', () => ({
  useLastSelectedScriptureNavigableWebViewId: vi.fn(() => undefined),
}));

vi.mock('@renderer/hooks/use-last-focused-tab-id.hook', () => ({
  useLastFocusedTabId: vi.fn(() => undefined),
}));

vi.mock('@renderer/hooks/use-is-focused-window.hook', () => ({
  useIsFocusedWindow: vi.fn(() => true),
}));

// Mock heavy transitive deps that run side-effects at module init in jsdom.
vi.mock('@renderer/services/theme.service', () => ({
  __esModule: true,
  localThemeService: {},
}));

// Default to a settled mode so this file's Simple-mode tests see their menu decision resolve
// immediately rather than being held back by the not-yet-known gate.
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

vi.mock('@shared/services/notification.service', () => ({
  notificationService: { send: vi.fn(async () => 'notification-1') },
}));

vi.mock('@shared/services/command.service', () => ({
  sendCommand: vi.fn(),
}));

vi.mock('@shared/services/menu-data.service', () => ({
  menuDataService: {
    dataProviderName: 'platform.menuDataServiceDataProvider',
    getWebViewMenu: vi.fn(),
  },
}));

// Stub the context-menu primitives so the menu items render as plain, clickable elements without
// depending on Radix's portal/asChild behavior — mirrors the pre-existing component test's stub,
// but keeps `onClick` wired through (that file's stub drops it) since these tests click the item.
vi.mock('platform-bible-react', async (importOriginal) => {
  const actual = await importOriginal<object>();
  return {
    ...actual,
    // Opening is explicit rather than automatic, so a test that does not care about the window list
    // never triggers the read the menu does on open
    ContextMenu: ({
      children,
      onOpenChange,
    }: {
      children: React.ReactNode;
      onOpenChange?: (isOpen: boolean) => void;
    }) => (
      <div data-testid="context-menu">
        <button type="button" data-testid="open-menu" onClick={() => onOpenChange?.(true)}>
          open
        </button>
        {children}
      </div>
    ),
    ContextMenuTrigger: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
    ContextMenuContent: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
    ContextMenuSeparator: () => <hr />,
    ContextMenuSub: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
    ContextMenuSubTrigger: ({ children }: { children: React.ReactNode }) => (
      <span data-testid="submenu-trigger">{children}</span>
    ),
    ContextMenuSubContent: ({ children }: { children: React.ReactNode }) => (
      <span data-testid="submenu-content">{children}</span>
    ),
    ContextMenuItem: ({
      children,
      onClick,
    }: {
      children: React.ReactNode;
      onClick?: () => void;
    }) => (
      <button type="button" onClick={onClick}>
        {children}
      </button>
    ),
    Tooltip: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
    TooltipProvider: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
    TooltipTrigger: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
    TooltipContent: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
  };
});

// #endregion

/** The platform's own tab menu, as the data provider hands it over */
const CONTRIBUTED_TAB_MENU: Awaited<ReturnType<typeof menuDataService.getWebViewMenu>> = {
  includeDefaults: true,
  topMenu: undefined,
  contextMenu: undefined,
  tabMenu: {
    groups: { 'platform.tabWindow': { order: 100, isExtensible: true } },
    items: [
      {
        label: 'Float Tab',
        localizeNotes: 'Tab context menu > Float tab',
        group: 'platform.tabWindow',
        order: 100,
        command: 'platform.floatTab',
      },
      {
        label: 'Move tab to new window',
        localizeNotes: 'Tab context menu > Move tab to new window',
        group: 'platform.tabWindow',
        order: 200,
        command: 'platform.moveWebViewToNewWindow',
      },
      {
        id: 'platform.moveTabToWindow',
        label: 'Move tab to window',
        localizeNotes: 'Tab context menu > Move tab to window',
        group: 'platform.tabWindow',
        order: 300,
      },
      {
        label: 'Look Up Word',
        localizeNotes: 'An extension contributing its own tab menu item',
        group: 'platform.tabWindow',
        order: 400,
        command: 'someExtension.lookUpWord',
      },
    ],
  },
};

beforeEach(() => {
  vi.mocked(menuDataService.getWebViewMenu).mockResolvedValue(CONTRIBUTED_TAB_MENU);
});

// The cache is process-lifetime in the real app; reset between tests so one test's read isn't
// silently reused (and never re-requested) by the next.
afterEach(() => {
  __resetTabMenuCacheForTesting();
});

/**
 * Let the mount-time read of the contributed menu resolve.
 *
 * Each tab reads its menu once when it mounts, so nothing renders a menu until that has settled.
 */
const flushMenuRead = async () => {
  await act(async () => {});
};

// The tab title watches its title text with a ResizeObserver to tell when Power mode has cut it
// short, and jsdom has none.
beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    vi.fn(() => ({ observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PlatformTabTitle reading its contributed menu', () => {
  afterEach(() => {
    cleanup();
    vi.mocked(useInterfaceMode).mockReturnValue(['power', undefined, true]);
    vi.mocked(menuDataService.getWebViewMenu).mockReset();
    vi.mocked(logger.warn).mockClear();
    vi.mocked(sendCommand).mockReset();
  });

  it('localizes contributed labels that arrive as raw localize keys', async () => {
    // What the data provider really hands over before the extension host's first contribution
    // resync: the combiner's `rawOutput`, whose own docs say it is served "without replacing any
    // LocalizeKey values". A tab that mounts in that window is the reachable case — the menu data
    // provider registers before extensions load, and a restored layout needs nothing from them.
    vi.mocked(menuDataService.getWebViewMenu).mockResolvedValue({
      ...CONTRIBUTED_TAB_MENU,
      tabMenu: {
        groups: { 'platform.tabWindow': { order: 100, isExtensible: true } },
        items: [
          {
            label: '%tab_contextMenu_floatPanel%',
            localizeNotes: 'Tab context menu > Float tab',
            group: 'platform.tabWindow',
            order: 100,
            command: 'platform.floatTab',
          },
          {
            id: 'platform.moveTabToWindow',
            label: '%tab_contextMenu_moveTabToWindow%',
            localizeNotes: 'Tab context menu > Move tab to window',
            group: 'platform.tabWindow',
            order: 300,
          },
        ],
      },
    });

    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" webViewType="foo.bar" text="Tab" />);
    await flushMenuRead();

    expect(screen.getByText('Float Tab')).toBeInTheDocument();
    expect(screen.queryByText('%tab_contextMenu_floatPanel%')).not.toBeInTheDocument();
  });

  it('localizes a submenu label, which resolves on a different branch from a plain item', async () => {
    // A submenu's label is resolved on the submenu branch rather than the plain-item one, so a
    // localizer handling only plain items passes the test above and still ships a raw key
    vi.mocked(menuDataService.getWebViewMenu).mockResolvedValue({
      ...CONTRIBUTED_TAB_MENU,
      tabMenu: {
        groups: { 'platform.tabWindow': { order: 100, isExtensible: true } },
        items: [
          // The menu needs one always-available item, or it renders nothing at all and there is
          // no menu to open
          {
            label: '%tab_contextMenu_floatPanel%',
            localizeNotes: 'Tab context menu > Float tab',
            group: 'platform.tabWindow',
            order: 100,
            command: 'platform.floatTab',
          },
          {
            id: 'platform.moveTabToWindow',
            label: '%tab_contextMenu_moveTabToWindow%',
            localizeNotes: 'Tab context menu > Move tab to window',
            group: 'platform.tabWindow',
            order: 300,
          },
        ],
      },
    });
    vi.mocked(sendCommand).mockResolvedValue([
      { windowId: 1, label: 'MRK — wgPIDGIN', isMain: true },
      { windowId: 2, label: 'Biblical Terms', isMain: false },
    ]);

    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" webViewType="foo.bar" text="Tab" />);
    await flushMenuRead();
    fireEvent.click(screen.getByTestId('open-menu'));
    await waitFor(() => expect(sendCommand).toHaveBeenCalledWith('platform.getWindows'));

    expect(screen.getByText('Move tab to window')).toBeInTheDocument();
    expect(screen.queryByText('%tab_contextMenu_moveTabToWindow%')).not.toBeInTheDocument();
  });

  it('renders two items that share an id without colliding their React keys', async () => {
    // An item's id is its `command`, and nothing makes that unique within a menu.
    // `checkMenuItemsForDuplicateOrdering` rejects only a repeated group+order pair, and
    // `checkNewMenuItems` prefix-checks a contributed item's `id` but not its `command` — and
    // `platform.tabWindow` is `isExtensible: true`, so an extension can drop a second item
    // carrying `platform.floatTab` straight into the platform's own group.
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(menuDataService.getWebViewMenu).mockResolvedValue({
      ...CONTRIBUTED_TAB_MENU,
      tabMenu: {
        groups: { 'platform.tabWindow': { order: 100, isExtensible: true } },
        items: [
          {
            label: 'Float Tab',
            localizeNotes: 'Tab context menu > Float tab',
            group: 'platform.tabWindow',
            order: 100,
            command: 'platform.floatTab',
          },
          {
            label: 'Float Tab Again',
            localizeNotes: 'A second item an extension contributed with the same command',
            group: 'platform.tabWindow',
            order: 200,
            command: 'platform.floatTab',
          },
          {
            // The impersonation case: this id is the SECOND item's id with the repeat counter
            // already spelled into it. If repeats are numbered only from the second occurrence,
            // this one's unsuffixed key is the same string that item produced.
            label: 'Float Tab Impostor',
            localizeNotes: 'An item whose command already ends in the repeat suffix',
            group: 'platform.tabWindow',
            order: 300,
            command: 'platform.floatTab-1',
          },
        ],
      },
    });

    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" webViewType="foo.bar" text="Tab" />);
    await flushMenuRead();

    // Both are on screen, and React did not warn about a duplicate key
    expect(screen.getByText('Float Tab')).toBeInTheDocument();
    expect(screen.getByText('Float Tab Again')).toBeInTheDocument();
    expect(screen.getByText('Float Tab Impostor')).toBeInTheDocument();
    const duplicateKeyWarnings = consoleError.mock.calls.filter((args) =>
      args.some((arg) => typeof arg === 'string' && arg.includes('same key')),
    );
    expect(duplicateKeyWarnings).toEqual([]);
    consoleError.mockRestore();
  });

  it('localizes a raw key on a submenu\u2019s own child, not only on the submenu itself', async () => {
    // The recursive half of the localizer: `collectContextMenuKeys` must descend into a submenu's
    // items to ask for their keys, and `localizeContextMenuItems` must map them on the way back.
    // Only the move-to-window submenu has its children replaced by generated targets, so any other
    // contributed submenu keeps children that still need resolving — this is that case.
    vi.mocked(menuDataService.getWebViewMenu).mockResolvedValue({
      ...CONTRIBUTED_TAB_MENU,
      tabMenu: {
        groups: {
          'platform.tabWindow': { order: 100, isExtensible: true },
          // A group anchored to a menu item becomes a submenu whose children come from this group
          'someExtension.lookUpGroup': {
            order: 200,
            menuItem: 'someExtension.lookUpSubmenu',
          },
        },
        items: [
          {
            label: 'Float Tab',
            localizeNotes: 'Tab context menu > Float tab',
            group: 'platform.tabWindow',
            order: 100,
            command: 'platform.floatTab',
          },
          {
            id: 'someExtension.lookUpSubmenu',
            label: 'Look Up',
            localizeNotes: 'An extension contributing a submenu of its own',
            group: 'platform.tabWindow',
            order: 400,
          },
          {
            label: '%someExtension_lookUpWord%',
            localizeNotes: 'A child of that submenu, contributed carrying a raw key',
            group: 'someExtension.lookUpGroup',
            order: 1,
            command: 'someExtension.lookUpWord',
          },
        ],
      },
    });

    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" webViewType="foo.bar" text="Tab" />);
    await flushMenuRead();

    expect(screen.getByText('Look Up Word')).toBeInTheDocument();
    expect(screen.queryByText('%someExtension_lookUpWord%')).not.toBeInTheDocument();
  });

  it('reads the contributed menu once when the tab mounts', async () => {
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" webViewType="foo.bar" text="Tab" />);

    await waitFor(() => expect(menuDataService.getWebViewMenu).toHaveBeenCalledWith('foo.bar'));
    expect(menuDataService.getWebViewMenu).toHaveBeenCalledTimes(1);
  });

  it('shares one read across two tabs of the same web view type', async () => {
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" webViewType="foo.bar" text="Tab" />);
    render(<PlatformTabTitle id="tab-2" webViewId="web-view-2" webViewType="foo.bar" text="Tab" />);

    await waitFor(() => {
      expect(screen.getAllByText('Float Tab')).toHaveLength(2);
    });
    expect(menuDataService.getWebViewMenu).toHaveBeenCalledTimes(1);
  });

  it("reads a web view type's menu again when the interface mode changes", async () => {
    // The menu data provider filters tab items by the current mode, so the two modes are genuinely
    // different menus and one cached read cannot stand for both.
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    const { rerender } = render(
      <PlatformTabTitle id="tab-1" webViewId="web-view-1" webViewType="foo.bar" text="Tab" />,
    );
    await waitFor(() => expect(menuDataService.getWebViewMenu).toHaveBeenCalledTimes(1));

    vi.mocked(useInterfaceMode).mockReturnValue(['power', undefined, true]);
    rerender(
      <PlatformTabTitle id="tab-1" webViewId="web-view-1" webViewType="foo.bar" text="Tab" />,
    );

    await waitFor(() => expect(menuDataService.getWebViewMenu).toHaveBeenCalledTimes(2));
  });

  it('does not read the menu before the interface mode is known', async () => {
    // The menu is withheld until the mode is settled anyway, so a read under the loading fallback
    // would only cache the wrong mode's menu.
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, false]);
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" webViewType="foo.bar" text="Tab" />);
    await flushMenuRead();

    expect(menuDataService.getWebViewMenu).not.toHaveBeenCalled();
  });

  it('reads again for a different web view type — the positive control for the case above', async () => {
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" webViewType="foo.bar" text="Tab" />);
    render(<PlatformTabTitle id="tab-2" webViewId="web-view-2" webViewType="foo.baz" text="Tab" />);

    await waitFor(() => {
      expect(menuDataService.getWebViewMenu).toHaveBeenCalledWith('foo.bar');
      expect(menuDataService.getWebViewMenu).toHaveBeenCalledWith('foo.baz');
    });
    expect(menuDataService.getWebViewMenu).toHaveBeenCalledTimes(2);
  });

  it('does not cache a failed read, so the next tab of that type gets a fresh attempt', async () => {
    vi.mocked(menuDataService.getWebViewMenu).mockRejectedValueOnce(new Error('provider is down'));
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" webViewType="foo.bar" text="Tab" />);
    await waitFor(() => expect(logger.warn).toHaveBeenCalled());

    // The second tab's mount asks again rather than inheriting the first tab's rejected read
    render(<PlatformTabTitle id="tab-2" webViewId="web-view-2" webViewType="foo.bar" text="Tab" />);

    await waitFor(() => expect(screen.getByText('Float Tab')).toBeInTheDocument());
    expect(menuDataService.getWebViewMenu).toHaveBeenCalledTimes(2);
  });

  it('reads the contributed menu in Simple mode too, where only the zoom group is offered', async () => {
    // Simple mode reads the same mount-time contributed menu Power mode does, then offers only the
    // zoom group narrowed from it. This file's fixture holds no zoom group, so the menu it ends up
    // with is empty — the read still happens, it just finds nothing to show.
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" webViewType="foo.bar" text="Tab" />);

    await waitFor(() => expect(menuDataService.getWebViewMenu).toHaveBeenCalledWith('foo.bar'));
    expect(menuDataService.getWebViewMenu).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Float Tab')).not.toBeInTheDocument();
  });

  it('logs and offers no menu when the contributed menu cannot be read', async () => {
    vi.mocked(menuDataService.getWebViewMenu).mockRejectedValue(new Error('provider is down'));
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" webViewType="foo.bar" text="Tab" />);

    await waitFor(() => expect(logger.warn).toHaveBeenCalled());
    expect(vi.mocked(logger.warn).mock.calls[0][0]).toContain('provider is down');
    expect(screen.queryByTestId('context-menu')).not.toBeInTheDocument();
  });

  it('offers no menu at all when the contributed menu holds nothing', async () => {
    // Rendering the menu with no children puts an empty styled popup on screen, since the content
    // opens whatever it contains
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    vi.mocked(menuDataService.getWebViewMenu).mockResolvedValue({
      includeDefaults: true,
      tabMenu: { groups: {}, items: [] },
    } as never);
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" webViewType="foo.bar" text="Tab" />);

    await waitFor(() => expect(menuDataService.getWebViewMenu).toHaveBeenCalled());
    expect(screen.queryByTestId('context-menu')).not.toBeInTheDocument();
  });

  it('offers the menu once the read lands, which is the control for the two cases above', async () => {
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" webViewType="foo.bar" text="Tab" />);

    expect(await screen.findByTestId('context-menu')).toBeInTheDocument();
    expect(screen.getByText('Float Tab')).toBeInTheDocument();
  });

  it('does not read the open windows for a tab hosting no web view', async () => {
    // Both readers of that list are removed from a tab with no web view, so the round trip and the
    // re-render it causes would be discarded in full
    render(<PlatformTabTitle id="tab-1" text="Tab" />);
    fireEvent.click(await screen.findByTestId('open-menu'));

    await waitFor(() => expect(screen.getByText('Float Tab')).toBeInTheDocument());
    expect(sendCommand).not.toHaveBeenCalledWith('platform.getWindows');
  });

  it('does read the open windows for a web view tab, which is the control above', async () => {
    vi.mocked(sendCommand).mockResolvedValue([]);
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    fireEvent.click(await screen.findByTestId('open-menu'));

    await waitFor(() => expect(sendCommand).toHaveBeenCalledWith('platform.getWindows'));
  });
});

describe('PlatformTabTitle "Move tab to new window" context-menu item', () => {
  afterEach(() => {
    cleanup();
    vi.mocked(useInterfaceMode).mockReturnValue(['power', undefined, true]);
    vi.mocked(sendCommand).mockReset();
    vi.mocked(logger.error).mockClear();
    // Every notification assertion below asks whether the message was sent at all, so calls left
    // over from an earlier test would let one of them pass on another test's notification
    vi.mocked(notificationService.send).mockClear();
  });

  it('a web view tab in power mode offers "Move tab to new window"', async () => {
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();

    expect(screen.getByText('Move tab to new window')).toBeInTheDocument();
  });

  it('clicking it sends platform.moveWebViewToNewWindow with the web view id', async () => {
    vi.mocked(sendCommand).mockResolvedValue('web-view-1');
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();

    fireEvent.click(screen.getByText('Move tab to new window'));

    await waitFor(() =>
      expect(sendCommand).toHaveBeenCalledWith(
        'platform.moveWebViewToNewWindow',
        'web-view-1',
        // A person picked this from the menu, so the window it creates comes to the front
        true,
      ),
    );
  });

  it('outside power mode the item is absent', async () => {
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();

    expect(screen.queryByText('Move tab to new window')).not.toBeInTheDocument();
  });

  it('a tab that is not a web view does not offer it', async () => {
    render(<PlatformTabTitle id="tab-1" text="Tab" />);
    await flushMenuRead();

    expect(screen.getByText('Float Tab')).toBeInTheDocument();
    expect(screen.queryByText('Move tab to new window')).not.toBeInTheDocument();
  });

  it('a rejected move is logged, not thrown into React', async () => {
    vi.mocked(sendCommand).mockRejectedValue(new Error('window creation failed'));
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();

    fireEvent.click(screen.getByText('Move tab to new window'));

    await waitFor(() =>
      expect(logger.error).toHaveBeenCalledWith(
        expect.stringContaining('Failed to move web view web-view-1 to a new window'),
      ),
    );
  });

  it('a rejected move is surfaced to the user as an error notification', async () => {
    // The move rejects with the tab somewhere the user did not ask for; a log line alone leaves
    // them staring at a menu item that silently did nothing
    vi.mocked(sendCommand).mockRejectedValue(new Error('window creation failed'));
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();

    fireEvent.click(screen.getByText('Move tab to new window'));

    await waitFor(() =>
      expect(notificationService.send).toHaveBeenCalledWith(
        expect.objectContaining({
          message: '%tab_contextMenu_moveTab_failed%',
          severity: 'error',
        }),
      ),
    );
  });

  it('a move whose tab went back where it came from says nothing moved', async () => {
    vi.mocked(sendCommand).mockRejectedValue(
      new Error(
        describeWebViewMoveFailure(
          'reopened-in-source-window',
          'Could not move webview web-view-1 to a new window; it was reopened in window 2, where it came from.',
        ),
      ),
    );
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();

    fireEvent.click(screen.getByText('Move tab to new window'));

    await waitFor(() =>
      expect(notificationService.send).toHaveBeenCalledWith(
        expect.objectContaining({
          message: '%tab_contextMenu_moveTab_failed%',
          severity: 'error',
        }),
      ),
    );
  });

  it('a move whose tab landed in another window says so rather than that nothing happened', async () => {
    // The tab DID move, just not to the window the user asked for. Telling them the move failed
    // sends them looking for it where it no longer is.
    vi.mocked(sendCommand).mockRejectedValue(
      new Error(
        describeWebViewMoveFailure(
          'reopened-in-focused-window',
          'Could not move webview web-view-1 to a new window; it was reopened in the focused window.',
        ),
      ),
    );
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();

    fireEvent.click(screen.getByText('Move tab to new window'));

    await waitFor(() =>
      expect(notificationService.send).toHaveBeenCalledWith(
        expect.objectContaining({
          message: '%tab_contextMenu_moveTab_failedReopenedElsewhere%',
          severity: 'error',
        }),
      ),
    );
  });

  it('a move that could reopen the tab nowhere says the tab is gone', async () => {
    // The worst of the three and the one the generic message serves worst: the tab is open in no
    // window at all, and the user is the only one who can decide to open it again
    vi.mocked(sendCommand).mockRejectedValue(
      new Error(
        describeWebViewMoveFailure(
          'not-reopened',
          'Could not move webview web-view-1 to a new window, and could not reopen it anywhere afterwards. Its captured definition is in the log.',
        ),
      ),
    );
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();

    fireEvent.click(screen.getByText('Move tab to new window'));

    await waitFor(() =>
      expect(notificationService.send).toHaveBeenCalledWith(
        expect.objectContaining({
          message: '%tab_contextMenu_moveTab_failedNotReopened%',
          severity: 'error',
        }),
      ),
    );
  });

  it('a move that may have taken the tab with it says so rather than that nothing happened', async () => {
    // The move failed at the step that takes the tab out of its window, so nobody knows whether the
    // tab is still there. "Could not move it" reads as "nothing changed", which sends a user whose
    // tab did vanish looking at the window it was in instead of at the log
    vi.mocked(sendCommand).mockRejectedValue(
      new Error(
        describeWebViewMoveFailure(
          'possibly-closed',
          'Could not move webview web-view-1 to a new window: capturing it failed (round trip lost). Window 2 may or may not still have it. Its definition from before the move is in the log.',
        ),
      ),
    );
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();

    fireEvent.click(screen.getByText('Move tab to new window'));

    await waitFor(() =>
      expect(notificationService.send).toHaveBeenCalledWith(
        expect.objectContaining({
          message: '%tab_contextMenu_moveTab_failedMayHaveClosed%',
          severity: 'error',
        }),
      ),
    );
  });

  it('a move refused before it started says so rather than that something went wrong mid-move', async () => {
    // A second click while the first move is still running never touched the tab; the tab is
    // wherever the still-running move leaves it, which is not what any of the other messages say
    vi.mocked(sendCommand).mockRejectedValue(
      new Error(
        describeWebViewMoveFailure(
          'already-moving',
          'Cannot move webview web-view-1: it is already being moved.',
        ),
      ),
    );
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);

    // Waits for the menu item rather than assuming it is already there: the tab's contributed menu
    // can take a render pass of its own to arrive, and clicking before it does misses the item
    // entirely instead of exercising this disposition.
    fireEvent.click(await screen.findByText('Move tab to new window'));

    await waitFor(() =>
      expect(notificationService.send).toHaveBeenCalledWith(
        expect.objectContaining({
          message: '%tab_contextMenu_moveTab_failedAlreadyMoving%',
          severity: 'error',
        }),
      ),
    );
  });

  it('a disposition that survived the network round trip is still read', async () => {
    // What the renderer actually receives: the request plumbing wraps a handler's rejection in its
    // own message, so a disposition only reaches here if it is read out of the whole text rather
    // than off the front of it
    vi.mocked(sendCommand).mockRejectedValue(
      new Error(
        `JSON-RPC Request error (-32603): ${describeWebViewMoveFailure(
          'not-reopened',
          'Could not move webview web-view-1 to a new window, and could not reopen it anywhere afterwards. Its captured definition is in the log.',
        )}`,
      ),
    );
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();

    fireEvent.click(screen.getByText('Move tab to new window'));

    await waitFor(() =>
      expect(notificationService.send).toHaveBeenCalledWith(
        expect.objectContaining({
          message: '%tab_contextMenu_moveTab_failedNotReopened%',
          severity: 'error',
        }),
      ),
    );
  });

  it('a successful move shows no notification', async () => {
    vi.mocked(notificationService.send).mockClear();
    vi.mocked(sendCommand).mockResolvedValue('web-view-1');
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();

    fireEvent.click(screen.getByText('Move tab to new window'));

    await waitFor(() =>
      expect(sendCommand).toHaveBeenCalledWith(
        'platform.moveWebViewToNewWindow',
        'web-view-1',
        // A person picked this from the menu, so the window it creates comes to the front
        true,
      ),
    );
    expect(notificationService.send).not.toHaveBeenCalled();
  });
});

describe('PlatformTabTitle other tab-menu item selection', () => {
  afterEach(() => {
    cleanup();
    vi.mocked(floatTab).mockClear();
    vi.mocked(sendCommand).mockReset();
  });

  it('clicking Float Tab floats this tab', async () => {
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();

    fireEvent.click(screen.getByText('Float Tab'));

    await waitFor(() => expect(floatTab).toHaveBeenCalledWith('tab-1'));
  });

  it('clicking an extension-contributed item runs it as a menu command', async () => {
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();

    fireEvent.click(screen.getByText('Look Up Word'));

    // `handleMenuCommand` falls through to running the item's own command via `sendCommand`, the
    // way every other contributed menu runs an item it does not recognize as one of its own
    await waitFor(() =>
      expect(sendCommand).toHaveBeenCalledWith('someExtension.lookUpWord', 'tab-1'),
    );
  });
});

describe('PlatformTabTitle keyboard access to the tab menu', () => {
  /**
   * The tab title inside the two nested elements the real tab bar wraps it in, because which of
   * them the forwarding attaches to is the whole question here.
   *
   * Rc-tabs renders the focusable tab as `div.dock-tab-btn` carrying `role="tab"` and `tabIndex`
   * (`rc-tabs/es/TabNavList/TabNode.js`), and rc-dock supplies the label it contains as a
   * `DragDropDiv` that carries `role="tab"` a second time (`rc-dock/es/DockTabs.js`). Shift+F10 and
   * the Menu key fire `contextmenu` at the focusable outer element, so anything listening on the
   * inner one never sees it — collapsing these two into a single stand-in hides exactly that.
   */
  const renderInTab = () =>
    render(
      <div className="dock-tab">
        <div role="tab" tabIndex={0} className="dock-tab-btn" data-testid="tab">
          <div role="tab">
            <PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />
          </div>
        </div>
      </div>,
    );

  /**
   * The rendered tab title. Throws rather than returning null so a test that expects no forwarding
   * cannot pass because nothing rendered.
   */
  const tabTitleIn = (container: HTMLElement): Element => {
    const title = container.querySelector('.platform-tab-title');
    if (!title) throw new Error('The tab title did not render');
    return title;
  };

  afterEach(() => {
    cleanup();
    vi.mocked(useInterfaceMode).mockReturnValue(['power', undefined, true]);
    vi.mocked(sendCommand).mockReset();
  });

  it('forwards a contextmenu raised on the tab into the trigger', async () => {
    const { container } = renderInTab();
    await flushMenuRead();
    const title = tabTitleIn(container);
    const received: Node[] = [];
    title.addEventListener('contextmenu', (event) => {
      if (event.target instanceof Node) received.push(event.target);
    });

    fireEvent.contextMenu(screen.getByTestId('tab'));

    // Exactly one forwarded event, and it arrived inside the trigger where Radix can see it
    expect(received).toHaveLength(1);
    expect(title.contains(received[0])).toBe(true);
  });

  it('leaves a contextmenu raised inside the trigger alone', async () => {
    // The positive control for the guard: an ordinary right-click on the title already reaches the
    // trigger by bubbling, so forwarding it would double it
    const { container } = renderInTab();
    await flushMenuRead();
    const title = tabTitleIn(container);
    let count = 0;
    title.addEventListener('contextmenu', () => {
      count += 1;
    });

    fireEvent.contextMenu(title);

    expect(count).toBe(1);
  });

  it('does not forward when the tab offers no menu', async () => {
    // The forward is gated on the tab having menu items, not on the interface mode — this file's
    // fixture holds no zoom group, so Simple mode still ends up with an empty menu and nothing to
    // forward into, exercising the same "no items" path a Power-mode tab with no menu would take
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', undefined, true]);
    const { container } = renderInTab();
    const title = tabTitleIn(container);
    let count = 0;
    title.addEventListener('contextmenu', () => {
      count += 1;
    });

    fireEvent.contextMenu(screen.getByTestId('tab'));

    expect(count).toBe(0);
  });
});

describe('PlatformTabTitle "Move tab to window" submenu', () => {
  const MAIN_WINDOW = {
    windowId: '11111111-1111-4111-8111-111111111111',
    label: 'MRK — wgPIDGIN',
    isMain: true,
  };
  const OTHER_WINDOW = {
    windowId: '22222222-2222-4222-8222-222222222222',
    label: 'Biblical Terms',
    isMain: false,
  };

  /** Mount a web view tab and open its menu, which is when the window list is read */
  const openMenuOn = async (windows: unknown[]) => {
    vi.mocked(sendCommand).mockImplementation(async (command: string) =>
      command === 'platform.getWindows' ? windows : undefined,
    );
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();
    fireEvent.click(screen.getByTestId('open-menu'));
    await waitFor(() => expect(sendCommand).toHaveBeenCalledWith('platform.getWindows'));
  };

  afterEach(() => {
    cleanup();
    vi.mocked(sendCommand).mockReset();
    vi.mocked(logger.warn).mockClear();
    vi.mocked(notificationService.send).mockClear();
    vi.mocked(getOpenTabCountSync).mockReturnValue(2);
    globalThis.windowId = undefined;
  });

  it('offers every window except the one the tab is in', async () => {
    globalThis.windowId = '22222222-2222-4222-8222-222222222222';
    await openMenuOn([MAIN_WINDOW, OTHER_WINDOW]);

    const submenu = await screen.findByTestId('submenu-content');
    expect(submenu.textContent).toContain('MRK — wgPIDGIN');
    expect(submenu.textContent).not.toContain('Biblical Terms');
  });

  it('moves the tab into the window that was chosen', async () => {
    globalThis.windowId = '22222222-2222-4222-8222-222222222222';
    await openMenuOn([MAIN_WINDOW, OTHER_WINDOW]);

    fireEvent.click(await screen.findByText('MRK — wgPIDGIN'));

    await waitFor(() =>
      expect(sendCommand).toHaveBeenCalledWith(
        'platform.moveWebViewToWindow',
        'web-view-1',
        MAIN_WINDOW.windowId,
        true,
      ),
    );
  });

  it('says where a failed move left the tab', async () => {
    globalThis.windowId = '22222222-2222-4222-8222-222222222222';
    vi.mocked(sendCommand).mockImplementation(async (command: string) => {
      if (command === 'platform.getWindows') return [MAIN_WINDOW, OTHER_WINDOW];
      throw new Error('[webViewMoveFailure:reopened-in-focused-window] nope');
    });
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();
    fireEvent.click(screen.getByTestId('open-menu'));

    fireEvent.click(await screen.findByText('MRK — wgPIDGIN'));

    await waitFor(() =>
      expect(notificationService.send).toHaveBeenCalledWith(
        expect.objectContaining({
          message: '%tab_contextMenu_moveTab_failedReopenedElsewhere%',
          severity: 'error',
        }),
      ),
    );
  });

  it('reports the already-moving refusal without naming a destination it cannot know', async () => {
    // `moveWebView` raises this refusal before it looks at `target`, and both move actions reach
    // the same message map — so the copy has to describe the tab, not where this call was headed.
    // The destination that matters belongs to the move already in flight, which neither handler
    // knows. Driven through the existing-window submenu because that is the path a new-window
    // -specific string would be wrong for.
    globalThis.windowId = '22222222-2222-4222-8222-222222222222';
    vi.mocked(sendCommand).mockImplementation(async (command: string) => {
      if (command === 'platform.getWindows') return [MAIN_WINDOW, OTHER_WINDOW];
      throw new Error('[webViewMoveFailure:already-moving] nope');
    });
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();
    fireEvent.click(screen.getByTestId('open-menu'));

    fireEvent.click(await screen.findByText('MRK — wgPIDGIN'));

    await waitFor(() =>
      expect(notificationService.send).toHaveBeenCalledWith(
        expect.objectContaining({
          message: '%tab_contextMenu_moveTab_failedAlreadyMoving%',
          severity: 'error',
        }),
      ),
    );
  });

  it('hides the submenu when this is the only window', async () => {
    globalThis.windowId = '11111111-1111-4111-8111-111111111111';
    await openMenuOn([MAIN_WINDOW]);

    expect(screen.queryByTestId('submenu-content')).toBeNull();
    // Positive control: the rest of the menu is there, so this is not an empty render
    expect(screen.getByText('Move tab to new window')).toBeInTheDocument();
  });

  it('offers move-to-new-window and no submenu until the window read lands', async () => {
    // The frame between opening the menu and the window read resolving. `buildTabMenuItems` runs
    // during render against the seeded targets, so this is what is actually on screen first: the
    // move-to-new-window item present, the submenu absent. Every other test here awaits the read
    // before asserting, so this is the only one that pins the pre-resolution frame.
    let resolveWindows: (windows: unknown) => void = () => {};
    vi.mocked(sendCommand).mockReturnValue(
      new Promise((resolve) => {
        resolveWindows = resolve;
      }),
    );

    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" webViewType="foo.bar" text="Tab" />);
    await flushMenuRead();
    fireEvent.click(screen.getByTestId('open-menu'));

    expect(screen.getByText('Move tab to new window')).toBeInTheDocument();
    expect(screen.queryByTestId('submenu-content')).not.toBeInTheDocument();

    // And once it lands, the two swap over
    await act(async () => {
      resolveWindows([
        { windowId: 1, label: 'MRK — wgPIDGIN', isMain: true },
        { windowId: 2, label: 'Biblical Terms', isMain: false },
      ]);
    });

    expect(await screen.findByTestId('submenu-content')).toBeInTheDocument();
  });

  it('drops move-to-new-window when this tab is alone in a window that is not the primary one', async () => {
    // The wiring for that guard, not just the predicate: this window is absent from the list's
    // primary entry AND holds only this one tab. `buildTabMenuItems` is unit-tested for the flag,
    // but nothing else exercises the three reads that compute it here
    globalThis.windowId = '22222222-2222-4222-8222-222222222222';
    vi.mocked(getOpenTabCountSync).mockReturnValue(1);
    await openMenuOn([MAIN_WINDOW, OTHER_WINDOW]);

    expect(screen.queryByText('Move tab to new window')).not.toBeInTheDocument();
    // Positive control: the rest of the menu is present, so the guard removed one item rather than
    // the menu failing to render
    expect(screen.getByText('Float Tab')).toBeInTheDocument();
    expect(await screen.findByTestId('submenu-content')).toBeInTheDocument();
  });

  it('keeps move-to-new-window when the window also holds a non-web-view tab', async () => {
    // The case a web-view-only count would miss: this tab is the window's only web view, but a
    // dialog (or any other non-web-view tab) is also open there, so moving this tab out would not
    // in fact leave the window empty. Counting every tab, not just web views, is what this pins.
    globalThis.windowId = '22222222-2222-4222-8222-222222222222';
    vi.mocked(getOpenTabCountSync).mockReturnValue(2);
    await openMenuOn([MAIN_WINDOW, OTHER_WINDOW]);

    expect(screen.getByText('Move tab to new window')).toBeInTheDocument();
  });

  it('keeps move-to-new-window for a lone tab in the primary window while another window stands', async () => {
    // An emptied primary docks Home rather than closing, so moving its last tab out is not the
    // no-op this item is hidden for — the window stays, with Home in it. The lone-tab count alone
    // therefore does not decide the question; which window answers for the application does, and
    // the list says this one. The sibling above is the same shape in a window that is not the
    // primary, where the item is still dropped.
    globalThis.windowId = '11111111-1111-4111-8111-111111111111';
    vi.mocked(getOpenTabCountSync).mockReturnValue(1);
    await openMenuOn([MAIN_WINDOW, OTHER_WINDOW]);

    expect(screen.getByText('Move tab to new window')).toBeInTheDocument();
  });

  it('keeps move-to-new-window for a lone tab when no other window would remain', async () => {
    // Nothing marks a window primary again after startup, so once the window holding the role goes
    // down no window reports it. This one is the last standing: emptying it docks Home rather than
    // closing it, so the move is not a no-op and the item has to stay.
    globalThis.windowId = '22222222-2222-4222-8222-222222222222';
    vi.mocked(getOpenTabCountSync).mockReturnValue(1);
    await openMenuOn([{ ...OTHER_WINDOW }]);

    expect(screen.getByText('Move tab to new window')).toBeInTheDocument();
  });

  it('names a window that is showing nothing titled', async () => {
    globalThis.windowId = '22222222-2222-4222-8222-222222222222';
    await openMenuOn([{ windowId: '1', label: '', isMain: true }, OTHER_WINDOW]);

    const submenu = await screen.findByTestId('submenu-content');
    expect(submenu.textContent).toContain('Empty window');
  });

  it('keeps the target list when counting this window`s tabs fails', async () => {
    // The count throws before the dock layout registers, which says nothing about the windows. A
    // shared catch would have thrown away a window list that arrived perfectly well and reported
    // the failure as one the open windows could not be read
    globalThis.windowId = '22222222-2222-4222-8222-222222222222';
    vi.mocked(getOpenTabCountSync).mockImplementation(() => {
      throw new Error('dock layout is not registered yet');
    });
    await openMenuOn([MAIN_WINDOW, OTHER_WINDOW]);

    expect(await screen.findByTestId('submenu-content')).toBeInTheDocument();
    // Offering the action is the safe way to be wrong when the count is unknown
    expect(screen.getByText('Move tab to new window')).toBeInTheDocument();
    expect(vi.mocked(logger.warn).mock.calls.flat().join(' ')).toContain('tabs');
  });

  it('leaves the submenu out when the window list cannot be read', async () => {
    globalThis.windowId = '22222222-2222-4222-8222-222222222222';
    vi.mocked(sendCommand).mockRejectedValue(new Error('no windows for you'));
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();

    fireEvent.click(screen.getByTestId('open-menu'));

    await waitFor(() => expect(logger.warn).toHaveBeenCalled());
    expect(screen.queryByTestId('submenu-content')).toBeNull();
    // An empty target list would read as "there are no other windows", which is a different claim
    expect(screen.getByText('Move tab to new window')).toBeInTheDocument();
  });

  it('discards a stale window list that resolves after a newer request', async () => {
    // Two opens of the same tab's menu in quick succession, the first (now-stale) request's round
    // trip landing after the second (current) one's
    globalThis.windowId = '22222222-2222-4222-8222-222222222222';
    const STALE_WINDOW = { windowId: '3', label: 'Stale Window', isMain: true };
    const resolvers: ((windows: unknown[]) => void)[] = [];
    vi.mocked(sendCommand).mockImplementation(
      (command: string) =>
        new Promise((resolve) => {
          if (command !== 'platform.getWindows') {
            resolve(undefined);
            return;
          }
          resolvers.push(resolve);
        }),
    );
    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();

    fireEvent.click(screen.getByTestId('open-menu'));
    fireEvent.click(screen.getByTestId('open-menu'));
    await waitFor(() => expect(resolvers).toHaveLength(2));

    // The second (current) request resolves first, naming the target this test expects to win
    resolvers[1]([MAIN_WINDOW, OTHER_WINDOW]);
    // The first (stale) request resolves after it, naming a different target — this must not
    // overwrite what the newer request found
    resolvers[0]([STALE_WINDOW, OTHER_WINDOW]);

    const submenu = await screen.findByTestId('submenu-content');
    expect(submenu.textContent).toContain('MRK — wgPIDGIN');
    expect(submenu.textContent).not.toContain('Stale Window');
  });
});

describe('PlatformTabTitle tab-menu item shortcuts', () => {
  afterEach(() => {
    cleanup();
  });

  it('shows the shortcut as keycaps beside an item that has one, and nothing beside one without', async () => {
    vi.mocked(menuDataService.getWebViewMenu).mockResolvedValue({
      includeDefaults: true,
      topMenu: undefined,
      contextMenu: undefined,
      tabMenu: {
        groups: { 'ext.group1': { order: 1 } },
        items: [
          {
            label: 'Find',
            localizeNotes: '',
            group: 'ext.group1',
            order: 1,
            command: 'ext.find',
            shortcut: 'Ctrl+F',
          },
          {
            label: 'Other',
            localizeNotes: '',
            group: 'ext.group1',
            order: 2,
            command: 'ext.other',
          },
        ],
      },
    });

    render(<PlatformTabTitle id="tab-1" webViewId="web-view-1" text="Tab" />);
    await flushMenuRead();

    const find = screen.getByText('Find').closest('button');
    if (!find) throw new Error('The Find tab-menu item did not render');
    const shortcut = find.querySelector('[data-slot="context-menu-shortcut"]');
    expect(shortcut).not.toBeNull();
    // `dir="ltr"` on the keycap group keeps the keys in order in a right-to-left layout
    expect(within(find).getByText('Ctrl').closest('[data-slot="kbd-group"]')).toHaveAttribute(
      'dir',
      'ltr',
    );
    expect(within(find).getByText('Ctrl').tagName).toBe('KBD');
    expect(within(find).getByText('F').tagName).toBe('KBD');

    const other = screen.getByText('Other').closest('button');
    if (!other) throw new Error('The Other tab-menu item did not render');
    expect(other.querySelector('[data-slot="context-menu-shortcut"]')).toBeNull();
  });
});
