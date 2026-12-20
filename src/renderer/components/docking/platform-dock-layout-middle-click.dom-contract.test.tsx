// @vitest-environment jsdom
import '@testing-library/jest-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { createRef } from 'react';
import DockLayout, { DragDropDiv, LayoutData, TabBase, TabData } from 'rc-dock';
import { resetActivationLatchForTesting } from '@renderer/services/window-activation.util';
import { useIsPowerMode } from '@renderer/hooks/use-is-power-mode.hook';
import { useInterfaceMode } from '@renderer/hooks/use-interface-mode.hook';
import { stubNoopResizeObserver } from './__tests__/rc-dock.test-utils';
import { installTabBarPressHandlers } from './platform-dock-layout-tab-bar-press-handlers.util';
import { focusTab } from './platform-dock-layout-storage.util';
import { createRCDockTabFromTabInfo } from './platform-dock-tab.component';
import { getGroups } from './platform-dock-layout-positioning.util';

vi.mock('@renderer/hooks/papi-hooks', () => ({
  useLocalizedStrings: vi.fn(() => [{}]),
  useData: vi.fn(() => ({ Focus: () => [undefined, vi.fn()] })),
  useDataProvider: vi.fn(() => undefined),
}));

vi.mock('@shared/services/menu-data.service', () => ({
  menuDataService: {
    dataProviderName: 'platform.menuDataServiceDataProvider',
    getWebViewMenu: vi.fn(async () => undefined),
  },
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

// Power mode: Simple mode marks the title's children `drag-ignore`, which rc-dock skips before
// arming a drag, so a left press there would arm nothing and prove nothing about the middle button.
// Both hooks: the dock layout asks `useIsPowerMode`, the tab title asks `useInterfaceMode` for the
// settled mode, and an unmocked `useInterfaceMode` would reach the real `useSetting`.
vi.mock('@renderer/hooks/use-is-power-mode.hook', () => ({
  useIsPowerMode: vi.fn(() => true),
}));

vi.mock('@renderer/hooks/use-interface-mode.hook', () => ({
  useInterfaceMode: vi.fn(() => ['power', vi.fn(), true]),
}));

vi.mock('@renderer/services/web-view.service-shard', () => ({
  floatTab: vi.fn(),
  updateTabPartialSync: vi.fn(),
  getOpenTabCountSync: vi.fn(() => 3),
}));

vi.mock('@shared/services/window.service', () => ({
  windowService: { dataProviderName: 'platform.windowServiceDataProvider', setFocus: vi.fn() },
}));

vi.mock('../../../shared/services/logger.service');

vi.mock('@renderer/services/theme.service', () => ({
  __esModule: true,
  localThemeService: {},
}));

const CLOSABLE_TAB_ID = 'tab-a';

/** Materializes each saved tab the way the app does, so the real title and panel render */
function loadTab(tab: TabBase): TabData {
  const id = tab.id ?? '';
  return createRCDockTabFromTabInfo({
    id,
    tabType: 'test',
    tabTitle: id,
    content: (
      <div>
        <button type="button">content</button>
      </div>
    ),
    isClosable: id !== 'tab-c',
  });
}

const defaultLayout: LayoutData = {
  dockbox: {
    mode: 'horizontal',
    children: [
      {
        tabs: [CLOSABLE_TAB_ID, 'tab-b', 'tab-c'].map((id) => loadTab({ id })),
        activeId: CLOSABLE_TAB_ID,
      },
    ],
  },
};

beforeEach(stubNoopResizeObserver);

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * Pins the rc-dock DOM details that tab focus and middle-click close depend on — `role="tab"` on
 * the element wrapping each header, the `.dock-bar` class, drags armed from `DragDropDiv`, and the
 * close button following `closable` — against a real `DockLayout` rendering the app's own
 * `PlatformTabTitle` and `PlatformPanel`, so an rc-dock upgrade that changes them fails here
 * instead of silently disabling the feature.
 *
 * The overflow dropdown rc-tabs renders is not covered: jsdom has no layout, so no tab ever
 * overflows. The middle-click util's own tests cover it with a hand-built stand-in.
 */
describe('PlatformDockLayout tab DOM contract', () => {
  let dockLayout: DockLayout;

  beforeEach(() => {
    const dockLayoutRef = createRef<DockLayout>();
    render(
      <DockLayout
        ref={dockLayoutRef}
        defaultLayout={defaultLayout}
        loadTab={loadTab}
        style={{ width: 1200, height: 800 }}
      />,
    );
    if (!dockLayoutRef.current) throw new Error('DockLayout did not mount');
    dockLayout = dockLayoutRef.current;
  });

  afterEach(() => {
    cleanup();
  });

  describe('focus lookup by tab id', () => {
    let previousWasWindowCreatedWithoutActivation: boolean | undefined;

    beforeEach(() => {
      resetActivationLatchForTesting();
      previousWasWindowCreatedWithoutActivation = globalThis.wasWindowCreatedWithoutActivation;
      globalThis.wasWindowCreatedWithoutActivation = false;
    });

    afterEach(() => {
      globalThis.wasWindowCreatedWithoutActivation = previousWasWindowCreatedWithoutActivation;
    });

    it('marks only tab panels with data-tab-id, once per rendered tab', () => {
      const marked = Array.from(document.querySelectorAll<HTMLElement>('[data-tab-id]'));
      const ids = marked.map((element) => element.dataset.tabId);

      expect(marked.every((element) => element.matches('.platform-panel'))).toBe(true);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.filter((id) => id === CLOSABLE_TAB_ID)).toHaveLength(1);
      expect(document.querySelector('.dock-bar [data-tab-id]')).toBeNull();
    });

    it('focuses the tab’s panel content, not its header, when a tab with no remembered focus is focused', () => {
      act(() => {
        focusTab(dockLayout, CLOSABLE_TAB_ID);
      });

      const { activeElement } = document;
      expect(activeElement?.closest('.dock-bar')).toBeNull();
      expect(activeElement?.closest<HTMLElement>('.platform-panel')?.dataset.tabId).toBe(
        CLOSABLE_TAB_ID,
      );
    });
  });

  describe('middle click', () => {
    let onCloseTab: ReturnType<typeof vi.fn<(tabId: string) => void>>;
    let dragStartSpy: ReturnType<typeof vi.spyOn>;
    let removeHandlers: () => void;

    beforeEach(() => {
      onCloseTab = vi.fn<(tabId: string) => void>();
      dragStartSpy = vi.spyOn(DragDropDiv.prototype, 'onDragStart').mockImplementation(() => {});
      removeHandlers = installTabBarPressHandlers(document, {
        findTab: (tabId) => dockLayout.find(tabId),
        onCloseTab,
      });
    });

    afterEach(() => {
      removeHandlers();
      dragStartSpy.mockRestore();
    });

    /** The title `PlatformTabTitle` renders for a tab */
    function titleOf(tabId: string) {
      const title = document.querySelector(`[data-tab-header-id="${tabId}"]`);
      if (!title) throw new Error(`No tab header rendered for ${tabId}`);
      return title;
    }

    /** The `role="tab"` element rc-dock wraps around a tab's title, close button and hit area */
    function headerOf(tabId: string) {
      const header = titleOf(tabId).closest('[role="tab"]');
      if (!header) throw new Error(`No role="tab" ancestor for ${tabId}`);
      return header;
    }

    function partOf(tabId: string, selector: string) {
      const part = headerOf(tabId).querySelector(selector);
      if (!part) throw new Error(`No ${selector} rendered for ${tabId}`);
      return part;
    }

    function tabBar() {
      const bar = document.querySelector('.dock-bar');
      if (!bar) throw new Error('No .dock-bar rendered');
      return bar;
    }

    function pressOn(target: Element, button: number) {
      return target.dispatchEvent(
        new MouseEvent('mousedown', { bubbles: true, cancelable: true, button }),
      );
    }

    function middleClickOn(target: Element) {
      target.dispatchEvent(
        new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }),
      );
    }

    it('arms a drag on a left press on a tab title, so the drag spy can see one', () => {
      pressOn(titleOf(CLOSABLE_TAB_ID), 0);

      expect(dragStartSpy).toHaveBeenCalled();
    });

    it.each([
      ['tab title', () => titleOf(CLOSABLE_TAB_ID)],
      ['close button', () => partOf(CLOSABLE_TAB_ID, '.dock-tab-close-btn')],
      ['tab bar', tabBar],
    ])('arms no drag, and prevents the default, on a middle press on the %s', (_, getTarget) => {
      const notPrevented = pressOn(getTarget(), 1);

      expect(notPrevented).toBe(false);
      expect(dragStartSpy).not.toHaveBeenCalled();
    });

    it.each([
      ['tab title', () => titleOf(CLOSABLE_TAB_ID)],
      ['close button', () => partOf(CLOSABLE_TAB_ID, '.dock-tab-close-btn')],
      ['hit area', () => partOf(CLOSABLE_TAB_ID, '.dock-tab-hit-area')],
    ])('closes a closable tab on a middle click on its %s', (_, getTarget) => {
      middleClickOn(getTarget());

      expect(onCloseTab).toHaveBeenCalledExactlyOnceWith(CLOSABLE_TAB_ID);
    });

    it('does not close a tab rc-dock marks non-closable, which also gets no close button', () => {
      middleClickOn(titleOf('tab-c'));

      expect(onCloseTab).not.toHaveBeenCalled();
      expect(headerOf('tab-c').querySelector('.dock-tab-close-btn')).toBeNull();
    });

    it('closes nothing on a middle click in panel content', () => {
      const content = document.querySelector('.platform-panel button');
      if (!content) throw new Error('No panel content rendered');

      middleClickOn(content);

      expect(onCloseTab).not.toHaveBeenCalled();
    });

    // Without the press guard, a left press on the "x" arms a drag of the tab (or, through the tab
    // bar, of the whole group), so a slightly unsteady click moves the tab instead of closing it.
    it('arms no drag, of the tab or of its group, on a left press on the close button', () => {
      const closeButton = partOf(CLOSABLE_TAB_ID, '.dock-tab-close-btn');

      pressOn(closeButton, 0);
      closeButton.dispatchEvent(
        new MouseEvent('mousemove', { bubbles: true, clientX: 200, clientY: 200 }),
      );
      document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, button: 0 }));

      expect(dragStartSpy).not.toHaveBeenCalled();
      expect(dockLayout.find(CLOSABLE_TAB_ID)).toBeDefined();
    });

    // A touch on the "x" arms the same drag through React's `onTouchStart`; the press guard stops it
    // at document capture, and leaves the tap's click alone so the tab still closes.
    function touchOn(target: Element) {
      const event = new Event('touchstart', { bubbles: true, cancelable: true });
      // jsdom's `TouchEvent` takes no touch list; rc-dock reads `touches.length` to tell one finger
      // from two
      Object.defineProperty(event, 'touches', { value: [{ clientX: 0, clientY: 0 }] });
      return target.dispatchEvent(event);
    }

    it('arms a drag on a touch on a tab title, so the drag spy can see a touch drag', () => {
      touchOn(titleOf(CLOSABLE_TAB_ID));

      expect(dragStartSpy).toHaveBeenCalled();
    });

    it('arms no drag, and leaves the default alone, on a touch on the close button', () => {
      const notPrevented = touchOn(partOf(CLOSABLE_TAB_ID, '.dock-tab-close-btn'));

      expect(notPrevented).toBe(true);
      expect(dragStartSpy).not.toHaveBeenCalled();
    });

    // A press that focuses a tab makes rc-tabs scroll that tab into view. For a tab cut off at the
    // bar's edge that moves the "x" out from under the pointer before the release, so the click
    // never reaches it. The press guard cancels the press's default, which keeps focus put.
    it('prevents the default of a left press on the close button, so the press moves no focus', () => {
      const notPrevented = pressOn(partOf(CLOSABLE_TAB_ID, '.dock-tab-close-btn'), 0);

      expect(notPrevented).toBe(false);
    });

    it('leaves the default of a left press on a tab title alone, so a press there still focuses it', () => {
      const notPrevented = pressOn(titleOf(CLOSABLE_TAB_ID), 0);

      expect(notPrevented).toBe(true);
    });

    it('closes the tab on a left click on its close button', () => {
      const closeButton = partOf(CLOSABLE_TAB_ID, '.dock-tab-close-btn');

      act(() => {
        pressOn(closeButton, 0);
        closeButton.dispatchEvent(
          new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }),
        );
      });

      expect(dockLayout.find(CLOSABLE_TAB_ID)).toBeUndefined();
    });
  });
});

/**
 * The press guard is not limited to Power mode: in Simple mode it reaches the tabs that are
 * closable there, which are floating tabs and dialogs (the tabs pinned in Simple mode's columns are
 * not closable and get no "x").
 */
describe('Simple mode close button on a floating tab', () => {
  let removeHandlers: () => void;

  beforeEach(() => {
    vi.mocked(useIsPowerMode).mockReturnValue(false);
    vi.mocked(useInterfaceMode).mockReturnValue(['simple', vi.fn(), true]);
    const floatLayout: LayoutData = {
      dockbox: { mode: 'horizontal', children: [] },
      floatbox: {
        mode: 'float',
        children: [
          {
            tabs: [loadTab({ id: CLOSABLE_TAB_ID })],
            activeId: CLOSABLE_TAB_ID,
            x: 100,
            y: 100,
            w: 400,
            h: 300,
          },
        ],
      },
    };
    render(
      <DockLayout
        defaultLayout={floatLayout}
        loadTab={loadTab}
        groups={getGroups(false)}
        style={{ width: 1200, height: 800 }}
      />,
    );
    removeHandlers = installTabBarPressHandlers(document, {
      findTab: () => undefined,
      onCloseTab: vi.fn(),
    });
  });

  afterEach(() => {
    removeHandlers();
    cleanup();
    vi.mocked(useIsPowerMode).mockReturnValue(true);
    vi.mocked(useInterfaceMode).mockReturnValue(['power', vi.fn(), true]);
  });

  it('keeps a press from moving focus', () => {
    // `.dock-fbox` is rc-dock's float box: the close button of the floating tab
    const closeButton = document.querySelector('.dock-fbox .dock-tab-close-btn');
    if (!closeButton) throw new Error('a closable floating tab in Simple mode has no close button');

    const notPrevented = closeButton.dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }),
    );
    expect(notPrevented).toBe(false);
  });
});
