import { vi } from 'vitest';
import { createElement } from 'react';
import DockLayout, { FloatPosition, LayoutBase, LayoutData, PanelData, TabData } from 'rc-dock';
import { Filter } from 'rc-dock/lib/Algorithm';
import { anything, capture, deepEqual, instance, mock, verify, when } from 'ts-mockito';
import {
  FloatLayout,
  Layout,
  LayoutInfo,
  SavedTabInfo,
  WebViewTabProps,
} from '@shared/models/docking-framework.model';
import { WebViewDefinition } from '@shared/models/web-view.model';
import { logger } from '@shared/services/logger.service';
import { TAB_TYPE_BUTTONS } from '@renderer/testing/test-buttons-panel.component';
import {
  addTabToDock,
  addWebViewToDock,
  findFirstWebViewDefinitionByType,
  floatTabById,
  getAllWebViewDefinitions,
  getOpenTabCount,
  loadLayout,
  loadTab,
} from './platform-dock-layout-storage.util';
import { DOCK_FLOAT_OFFSET, getFloatPosition } from './platform-dock-layout-positioning.util';

vi.mock('../../../shared/services/logger.service');
vi.mock('@renderer/services/theme.service', () => ({
  __esModule: true,
  localThemeService: {},
}));

describe('Dock Layout Component', () => {
  const mockDockLayout = mock(DockLayout);

  describe('loadTab()', () => {
    it('should throw when no id', () => {
      // Intentionally constructing an invalid object to test the guard against missing `id`.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const savedTabInfoNoId = {} as SavedTabInfo;

      expect(() => loadTab(savedTabInfoNoId)).toThrow();
    });
  });

  describe('addTabToDock()', () => {
    it('should throw when tab is not an object', () => {
      const dockLayout = instance(mockDockLayout);
      const layout: Layout = { type: 'tab' };

      expect(() =>
        // Passing a non-object value to force the type guard to throw; `unknown` cast is required to simulate invalid input.
        // eslint-disable-next-line no-type-assertion/no-type-assertion
        addTabToDock('this is wrong' as unknown as SavedTabInfo, layout, false, dockLayout),
      ).toThrow();
    });

    it('should throw when receiving a window layout', () => {
      const localMockDockLayout = mock(DockLayout);
      const dockLayout = instance(localMockDockLayout);
      const tab: SavedTabInfo = { id: 'myId', tabType: 'webView' };
      const layout: Layout = { type: 'window' };

      expect(() => addTabToDock(tab, layout, false, dockLayout)).toThrow(/window.*layout/i);
    });

    // TODO: verify it adds an error tab if no/bad tab type provided
  });

  describe('getAllWebViewDefinitions()', () => {
    let localMockDockLayout: DockLayout;

    beforeEach(() => {
      localMockDockLayout = mock(DockLayout);
    });

    it('returns empty array when no tabs have WebView data', () => {
      when(localMockDockLayout.find(anything(), anything())).thenCall(
        (callback: (item: unknown) => boolean) => {
          callback({ id: 'panel1', title: 'Panel 1', tabType: 'settings' }); // non-WebView tab
          callback({
            id: 'settings',
            title: 'Settings',
            tabType: 'settings',
            data: { settingsType: 'general' },
          }); // non-WebView tab
          return undefined;
        },
      );
      expect(getAllWebViewDefinitions(instance(localMockDockLayout))).toEqual([]);
    });

    it('returns only WebView definitions, filtering out non-WebView tabs', () => {
      // Intentionally minimal object — only webViewType is checked by the filter
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const webViewDef = { id: 'wv1', webViewType: 'TestWebView' } as unknown as WebViewDefinition;
      when(localMockDockLayout.find(anything(), anything())).thenCall(
        (callback: (item: unknown) => boolean) => {
          callback({
            id: 'settings',
            title: 'Settings',
            tabType: 'settings',
            data: { settingsType: 'general' },
          });
          callback({ id: 'wv1', title: 'WebView 1', tabType: 'webView', data: webViewDef });
          return undefined;
        },
      );
      expect(getAllWebViewDefinitions(instance(localMockDockLayout))).toEqual([webViewDef]);
    });

    it('returns definitions for all WebView tabs including floated ones', () => {
      // Intentionally constructing partial test fixtures that only include fields relevant to this test.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const docked = { id: 'docked', webViewType: 'Type1' } as unknown as WebViewDefinition;
      // Intentionally constructing partial test fixture that only includes fields relevant to this test.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const floated = { id: 'floated', webViewType: 'Type2' } as unknown as WebViewDefinition;
      when(localMockDockLayout.find(anything(), anything())).thenCall(
        (callback: (item: unknown) => boolean) => {
          callback({ id: 'docked', title: 'Docked', tabType: 'webView', data: docked });
          callback({ id: 'floated', title: 'Floated', tabType: 'webView', data: floated });
          return undefined;
        },
      );
      expect(getAllWebViewDefinitions(instance(localMockDockLayout))).toEqual([docked, floated]);
    });
  });

  describe('getOpenTabCount()', () => {
    let localMockDockLayout: DockLayout;

    beforeEach(() => {
      localMockDockLayout = mock(DockLayout);
    });

    /**
     * Stands in for rc-dock's own `find`, faithfully enough that the two things making
     * `getOpenTabCount` correct are actually exercised.
     *
     * `Algorithm.find` gates entry to each box on the Docked/Floated/Windowed/Max bits, so a
     * narrower filter than `Filter.AnyTab` visits nothing; and it stops walking the moment the
     * callback returns truthy, so a callback that returns `true` counts one item and halts. A stub
     * that ignores the filter and discards the callback's answer reports the same number either
     * way.
     *
     * The top-level box is offered first, the way `findInBox` does because of rc-dock #253 — that
     * is the whole reason the implementation's `isTab` guard exists.
     */
    function whenFindWalks(topLevelBox: unknown, tabs: unknown[]) {
      when(localMockDockLayout.find(anything(), anything())).thenCall(
        (callback: (item: unknown) => boolean, filter: number) => {
          if (filter !== Filter.AnyTab) return undefined;
          return [topLevelBox, ...tabs].find((item) => callback(item));
        },
      );
    }

    const TABS = [
      { id: 'wv1', title: 'WebView 1', tabType: 'webView', data: {} },
      { id: 'dialog1', title: 'A Dialog', tabType: 'dialog' },
      { id: 'error1', title: 'An Error Tab', tabType: 'error' },
    ];

    it('counts every tab regardless of type, not only web views', () => {
      whenFindWalks({ id: 'root', children: [] }, TABS);

      // Also what pins the walk running to the end: returning true from the callback would halt
      // rc-dock at the first item, and the stub honours that, so a callback that stops early
      // reports fewer tabs than the layout holds
      expect(getOpenTabCount(instance(localMockDockLayout))).toBe(3);
    });

    it('asks for a filter that reaches windowed and maximized tabs, not only docked ones', () => {
      whenFindWalks({ id: 'root', children: [] }, TABS);
      getOpenTabCount(instance(localMockDockLayout));

      // Filter.Tab alone enters no box at all, so the count would silently be 0 everywhere
      const [, filter] = capture(localMockDockLayout.find).last();
      expect(filter).toBe(Filter.AnyTab);
    });

    it('returns zero when the layout holds no tabs', () => {
      // A box, not a tab — isTab rejects anything without a title
      whenFindWalks({ id: 'box1', children: [] }, []);
      expect(getOpenTabCount(instance(localMockDockLayout))).toBe(0);
    });
  });

  describe('findFirstWebViewDefinitionByType()', () => {
    let localMockDockLayout: DockLayout;

    beforeEach(() => {
      localMockDockLayout = mock(DockLayout);
    });

    /**
     * Simulates rc-dock's `find(callback, Filter.AnyTab)` behavior: iterate items, return the first
     * one for which `callback` returns true, otherwise undefined.
     */
    function whenFindReturnsFirstMatch(items: unknown[]) {
      when(localMockDockLayout.find(anything(), anything())).thenCall(
        (callback: (item: unknown) => boolean) => items.find((item) => callback(item)),
      );
    }

    it('returns undefined when no tabs match the requested webViewType', () => {
      // Intentionally minimal fixtures — only fields exercised by the filter.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const wvDef = { id: 'wv1', webViewType: 'OtherType' } as unknown as WebViewDefinition;
      whenFindReturnsFirstMatch([
        { id: 'wv1', title: 'WebView 1', tabType: 'webView', data: wvDef },
        { id: 'settings', title: 'Settings', tabType: 'settings', data: { kind: 'general' } },
      ]);

      expect(
        findFirstWebViewDefinitionByType(instance(localMockDockLayout), 'TargetType'),
      ).toBeUndefined();
    });

    it('returns the WebViewDefinition of the first matching tab', () => {
      // Intentionally constructing partial test fixture that only includes fields relevant to this test.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const matching = {
        id: 'wv-match',
        webViewType: 'TargetType',
      } as unknown as WebViewDefinition;
      // Intentionally constructing partial test fixture that only includes fields relevant to this test.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const otherTypeWebView = {
        id: 'wv-other',
        webViewType: 'OtherType',
      } as unknown as WebViewDefinition;
      whenFindReturnsFirstMatch([
        { id: 'wv-other', title: 'Other', tabType: 'webView', data: otherTypeWebView },
        { id: 'wv-match', title: 'Match', tabType: 'webView', data: matching },
      ]);

      expect(findFirstWebViewDefinitionByType(instance(localMockDockLayout), 'TargetType')).toBe(
        matching,
      );
    });

    it('skips non-webview tabs while searching', () => {
      // Intentionally constructing partial test fixture that only includes fields relevant to this test.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const matching = {
        id: 'wv-match',
        webViewType: 'TargetType',
      } as unknown as WebViewDefinition;
      whenFindReturnsFirstMatch([
        // Settings tab — wrong tabType, must be skipped even though it has data
        { id: 'settings', title: 'Settings', tabType: 'settings', data: { kind: 'general' } },
        { id: 'wv-match', title: 'Match', tabType: 'webView', data: matching },
      ]);

      expect(findFirstWebViewDefinitionByType(instance(localMockDockLayout), 'TargetType')).toBe(
        matching,
      );
    });

    it('returns undefined when find returns undefined', () => {
      when(localMockDockLayout.find(anything(), anything())).thenReturn(undefined);

      expect(
        findFirstWebViewDefinitionByType(instance(localMockDockLayout), 'TargetType'),
      ).toBeUndefined();
    });
  });

  describe('loadLayout()', () => {
    it('forwards the saved layout to the underlying rc-dock loadLayout', () => {
      const localMock = mock(DockLayout);
      // LayoutInfo is opaque to consumers; from rc-dock's perspective it is a LayoutBase, which
      // is what gets persisted in the store. The exact shape is not part of this util's contract.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const layout = {
        dockbox: { mode: 'horizontal', children: [] },
      } as unknown as LayoutInfo;

      loadLayout(instance(localMock), layout);

      // The util internally casts `LayoutInfo` -> `LayoutBase` before forwarding to rc-dock.
      // Cast here as well so the matcher's parameter type matches `DockLayout.loadLayout`.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      verify(localMock.loadLayout(deepEqual(layout as unknown as LayoutBase))).once();
      const [forwarded] = capture(localMock.loadLayout).last();
      expect(forwarded).toEqual(layout);
    });

    it('passes the layout through unchanged (does not mutate the opaque layout)', () => {
      const localMock = mock(DockLayout);
      // LayoutInfo is opaque to consumers; constructing a minimal stand-in shape here is sufficient
      // because this test only verifies referential identity, not the content of the layout.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const layout = {
        floatbox: { mode: 'float', children: [] },
        maxbox: { mode: 'maximize', children: [] },
      } as unknown as LayoutInfo;

      loadLayout(instance(localMock), layout);

      const [forwarded] = capture(localMock.loadLayout).last();
      expect(forwarded).toBe(layout);
    });
  });

  describe('addWebViewToDock()', () => {
    it('should throw when no id', () => {
      const dockLayout = instance(mockDockLayout);
      // Intentionally constructing an invalid object to test the guard against missing `id`.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const webView = {} as WebViewTabProps;
      const layout: Layout = { type: 'tab' };

      expect(() => addWebViewToDock(webView, layout, false, dockLayout)).toThrow();
    });

    it('should throw on unknown layout type', () => {
      // Ensure this is an add (rather than an update).
      when(mockDockLayout.find(anything())).thenReturn(undefined);
      const dockLayout = instance(mockDockLayout);
      const webView: WebViewTabProps = { id: 'myId', webViewType: 'test', content: '' };
      // Passing an unrecognized layout type to verify the function throws on unknown layouts.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const layout = { type: 'wacked' } as unknown as FloatLayout;

      expect(() => addWebViewToDock(webView, layout, false, dockLayout)).toThrow();

      verify(mockDockLayout.find(anything())).once();
      verify(mockDockLayout.updateTab(anything(), anything())).never();
      verify(mockDockLayout.dockMove(anything(), anything(), anything())).never();
    });

    it('should still add the panel when its target tab is not in this window', () => {
      // A `targetTabId` names a tab that can be in any window, and the window holding it is the one
      // an open is routed to. Reaching here means no window claimed it — it was closed, or the
      // caller is working from a stale id — and refusing to add the tab at all leaves the user with
      // nothing to show for the command but a log line.
      // Ensure this is an add (rather than an update).
      when(mockDockLayout.find(anything())).thenReturn(undefined);
      when(mockDockLayout.getLayout()).thenReturn(
        // Only the dock box matters to the placement of a panel.
        // eslint-disable-next-line no-type-assertion/no-type-assertion
        { dockbox: { children: [] } } as unknown as LayoutData,
      );
      const dockLayout = instance(mockDockLayout);
      const webView: WebViewTabProps = { id: 'myId', webViewType: 'test', content: '' };
      const layout: Layout = { type: 'panel', direction: 'top', targetTabId: 'unknownTabId' };

      expect(() => addWebViewToDock(webView, layout, false, dockLayout)).not.toThrow();

      verify(mockDockLayout.dockMove(anything(), anything(), anything())).once();
    });

    it('should name the target tab it could not find rather than dropping it silently', () => {
      const warn = vi.spyOn(logger, 'warn');
      when(mockDockLayout.find(anything())).thenReturn(undefined);
      when(mockDockLayout.getLayout()).thenReturn(
        // Only the dock box matters to the placement of a panel.
        // eslint-disable-next-line no-type-assertion/no-type-assertion
        { dockbox: { children: [] } } as unknown as LayoutData,
      );
      const dockLayout = instance(mockDockLayout);
      const webView: WebViewTabProps = { id: 'myId', webViewType: 'test', content: '' };
      const layout: Layout = { type: 'panel', direction: 'top', targetTabId: 'unknownTabId' };

      try {
        addWebViewToDock(webView, layout, false, dockLayout);

        expect(warn).toHaveBeenCalledWith(expect.stringContaining('unknownTabId'));
      } finally {
        warn.mockRestore();
      }
    });

    it('should name the target tab group it could not find rather than dropping it silently', () => {
      // A maximized tab group is reachable here even though `findTabGroupById` only searches
      // dockbox and floatbox: `containsTab` (used to route the open to this window in the first
      // place) also searches maxbox, so a target that is maximized elsewhere lands in this branch.
      const warn = vi.spyOn(logger, 'warn');
      // A stand-in tab for every `find` lookup except the new tab's own id, which must miss so this
      // is treated as an add rather than an update. The stand-in gives the previous-tab fallback
      // (used once the tab group search below comes up empty) somewhere to place the new tab.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const standInTab = { id: 'stand-in-tab' } as unknown as TabData;
      when(mockDockLayout.find(anything())).thenCall((idOrPredicate: string | unknown) =>
        idOrPredicate === 'myId' ? undefined : standInTab,
      );
      when(mockDockLayout.getLayout()).thenReturn(
        // Empty dockbox/floatbox so the tab group search below finds nothing.
        // eslint-disable-next-line no-type-assertion/no-type-assertion
        { dockbox: { children: [] } } as unknown as LayoutData,
      );
      const dockLayout = instance(mockDockLayout);
      const webView: WebViewTabProps = { id: 'myId', webViewType: 'test', content: '' };
      const layout: Layout = { type: 'tab', parentTabGroupId: 'unknownTabGroupId' };

      try {
        addWebViewToDock(webView, layout, false, dockLayout);

        expect(warn).toHaveBeenCalledWith(expect.stringContaining('unknownTabGroupId'));
      } finally {
        warn.mockRestore();
      }
    });

    it('should still refuse to replace a tab that is not here', () => {
      // Unlike a panel, a replace-tab layout means nothing without its target: there is nothing to
      // put the new tab in place of, so adding it elsewhere would be a different operation than the
      // one the caller asked for.
      when(mockDockLayout.find(anything())).thenReturn(undefined);
      const dockLayout = instance(mockDockLayout);
      const webView: WebViewTabProps = { id: 'myId', webViewType: 'test', content: '' };
      const layout: Layout = { type: 'replace-tab', targetTabId: 'unknownTabId' };

      expect(() => addWebViewToDock(webView, layout, false, dockLayout)).toThrow();
    });
  });
});

/**
 * Height of a floating tab group's tab header row in px, as drawn (`.dock-bar`): `$tab-bar-height`
 * in `_tab-bar-metrics.scss`, the 30px panel buttons plus `--tab-header-to-content-gap` (6px, set
 * in `dock-layout-wrapper.component.scss`) above and below them. A float whose top is inside the
 * docked area and whose header row ends above the docked area's bottom can always be dragged and
 * closed.
 *
 * A hand-kept copy: update it whenever `$tab-bar-height` or `--tab-header-to-content-gap` changes.
 * `float-opens-in-reach.spec.ts` checks the drawn header against the window, not this value.
 */
const FLOAT_HEADER_ROW_HEIGHT = 42;

/**
 * Docked-area sizes from a full-size window down to one too short to hold any float at its
 * requested height. The docked area is the window less the toolbar and the dock's outer inset, so a
 * 450px window leaves a docked area about 390px high.
 */
const DOCKED_AREA_SIZES = [
  { width: 1264, height: 740 },
  { width: 1264, height: 390 },
  { width: 1264, height: 250 },
  { width: 600, height: 300 },
];

/** Each condition that keeps a float's tab header in reach, and whether `position` meets it */
function headerPlacement(position: FloatPosition, size: { width: number; height: number }) {
  return {
    topNotAboveDockedArea: position.top >= 0,
    leftNotLeftOfDockedArea: position.left >= 0,
    headerRowEndsInsideDockedArea: position.top + FLOAT_HEADER_ROW_HEIGHT <= size.height,
    notWiderThanDockedArea: position.left + position.width <= size.width,
  };
}

const HEADER_IN_REACH = {
  topNotAboveDockedArea: true,
  leftNotLeftOfDockedArea: true,
  headerRowEndsInsideDockedArea: true,
  notWiderThanDockedArea: true,
};

describe('where a float opens', () => {
  const tabToFloat: TabData = { id: 'tab-to-float', title: 'Tab', content: createElement('div') };

  /** A floating tab group at `position`, holding `tabs` (by default one tab of its own) */
  function floatAt(position: FloatPosition, id: string, tabs?: TabData[]): PanelData {
    const { left: x, top: y, width: w, height: h } = position;
    return { id, tabs: tabs ?? [{ ...tabToFloat, id: `${id}-tab` }], x, y, w, h };
  }

  /**
   * A dock of `size` holding `tabToFloat` docked, and `floats` floating, answering the position it
   * is asked to float a tab at
   */
  function dockOfSize(size: { width: number; height: number }, floats: PanelData[] = []) {
    const mockDock = mock(DockLayout);
    when(mockDock.find('tab-to-float')).thenReturn(tabToFloat);
    when(mockDock.getLayoutSize()).thenReturn(size);
    const layout: LayoutData = {
      dockbox: { mode: 'horizontal', children: [{ tabs: [tabToFloat] }] },
      floatbox: { mode: 'float', children: floats },
    };
    when(mockDock.getLayout()).thenReturn(layout);
    const floatedAt = (): FloatPosition => {
      const [, , direction, position] = capture(mockDock.dockMove).last();
      expect(direction).toBe('float');
      if (!position) throw new Error('floated without a position');
      return position;
    };
    return { dock: instance(mockDock), floatedAt };
  }

  describe('"Float tab"', () => {
    it.each(DOCKED_AREA_SIZES)('keeps the header inside a $width x $height docked area', (size) => {
      const { dock, floatedAt } = dockOfSize(size);
      floatTabById('tab-to-float', dock);
      expect(headerPlacement(floatedAt(), size)).toEqual(HEADER_IN_REACH);
    });

    it('opens 800 x 600 and centered when the docked area has room and no float is there', () => {
      const { dock, floatedAt } = dockOfSize({ width: 1264, height: 740 });
      floatTabById('tab-to-float', dock);
      expect(floatedAt()).toEqual({ left: 232, top: 70, width: 800, height: 600 });
    });

    describe('when a float already opens where it would put the tab', () => {
      const size = { width: 1264, height: 740 };
      const CENTERED = { left: 232, top: 70, width: 800, height: 600 };
      /** `CENTERED` moved `steps` cascade steps down and to the right */
      const stepsOn = (steps: number) => ({
        ...CENTERED,
        left: CENTERED.left + DOCK_FLOAT_OFFSET * steps,
        top: CENTERED.top + DOCK_FLOAT_OFFSET * steps,
      });

      it('opens one cascade step down and to the right of it', () => {
        const { dock, floatedAt } = dockOfSize(size, [floatAt(CENTERED, 'first')]);
        floatTabById('tab-to-float', dock);
        expect(floatedAt()).toEqual(stepsOn(1));
      });

      it('steps on again while the next spot is taken too', () => {
        const { dock, floatedAt } = dockOfSize(size, [
          floatAt(stepsOn(1), 'second'),
          floatAt(CENTERED, 'first'),
        ]);
        floatTabById('tab-to-float', dock);
        expect(floatedAt()).toEqual(stepsOn(2));
      });

      it('opens one cascade step on from a float a few pixels off where it would open', () => {
        const nearby = { ...CENTERED, left: CENTERED.left - 5, top: CENTERED.top - 5 };
        const { dock, floatedAt } = dockOfSize(size, [floatAt(nearby, 'first')]);
        floatTabById('tab-to-float', dock);
        expect(floatedAt()).toEqual(stepsOn(1));
      });

      it('opens centered when that float has since been moved', () => {
        const moved = { ...CENTERED, left: CENTERED.left + 3 * DOCK_FLOAT_OFFSET };
        const { dock, floatedAt } = dockOfSize(size, [floatAt(moved, 'first')]);
        floatTabById('tab-to-float', dock);
        expect(floatedAt()).toEqual(CENTERED);
      });

      it('opens centered when that float is the one the tab is leaving, as its only tab', () => {
        const { dock, floatedAt } = dockOfSize(size, [floatAt(CENTERED, 'own', [tabToFloat])]);
        floatTabById('tab-to-float', dock);
        expect(floatedAt()).toEqual(CENTERED);
      });

      it.each(DOCKED_AREA_SIZES)(
        'opens elsewhere, header inside, in a $width x $height docked area',
        (smallSize) => {
          const empty = dockOfSize(smallSize);
          floatTabById('tab-to-float', empty.dock);
          const centered = empty.floatedAt();
          const { dock, floatedAt } = dockOfSize(smallSize, [floatAt(centered, 'first')]);
          floatTabById('tab-to-float', dock);
          expect(floatedAt()).not.toEqual(centered);
          expect(headerPlacement(floatedAt(), smallSize)).toEqual(HEADER_IN_REACH);
        },
      );
    });

    it('limits its size the way a float opened for a new tab is limited', () => {
      const { dock, floatedAt } = dockOfSize({ width: 900, height: 390 });
      floatTabById('tab-to-float', dock);
      // 80% of the width would be 720, so the requested 800 is limited; 85% of the height is 331
      expect(floatedAt()).toEqual({ left: 90, top: 29.5, width: 720, height: 331 });
    });

    it('does not move where the next cascaded float opens', () => {
      const size = { width: 1264, height: 740 };
      const { dock, floatedAt } = dockOfSize(size);
      const cascade: FloatLayout = { type: 'float', floatSize: { width: 300, height: 200 } };
      addTabToDock({ id: 'cascaded-before', tabType: TAB_TYPE_BUTTONS }, cascade, true, dock);
      const cascadedBefore = floatedAt();
      floatTabById('tab-to-float', dock);
      const floatedTab = floatedAt();
      addTabToDock({ id: 'cascaded-after', tabType: TAB_TYPE_BUTTONS }, cascade, true, dock);

      // One cascade step on from the float cascaded before, as if "Float tab" had not run
      expect(floatedAt()).toEqual(getFloatPosition(cascade, cascadedBefore, size));
      expect(floatedAt()).not.toEqual(getFloatPosition(cascade, floatedTab, size));
    });
  });

  describe('a dialog-like tab that opens floating and centered', () => {
    it.each(DOCKED_AREA_SIZES)('keeps the header inside a $width x $height docked area', (size) => {
      const { dock, floatedAt } = dockOfSize(size);
      // Settings asks for this layout; the tab type is any one the tab loader knows
      const layout: FloatLayout = {
        type: 'float',
        position: 'center',
        floatSize: { width: 1000, height: 600 },
      };
      addTabToDock({ id: 'settings', tabType: TAB_TYPE_BUTTONS }, layout, true, dock);
      expect(headerPlacement(floatedAt(), size)).toEqual(HEADER_IN_REACH);
    });

    it.each(DOCKED_AREA_SIZES)(
      'opens as large as it asks for, header inside, in a $width x $height docked area',
      (size) => {
        const { dock, floatedAt } = dockOfSize(size);
        const layout: FloatLayout = {
          type: 'float',
          position: 'center',
          floatSize: { width: 8000, height: 8000 },
          maxLayoutFraction: { width: 0.95, height: 1 },
        };
        addTabToDock({ id: 'large', tabType: TAB_TYPE_BUTTONS }, layout, true, dock);
        expect(floatedAt()).toMatchObject({
          width: Math.floor(size.width * 0.95),
          height: size.height,
        });
        expect(headerPlacement(floatedAt(), size)).toEqual(HEADER_IN_REACH);
      },
    );
  });

  describe('cascaded floats', () => {
    const SEED_LAYOUT: FloatLayout = { type: 'float', floatSize: { width: 300, height: 200 } };

    /**
     * A cascade continues from wherever the previous float in this module opened, so put that float
     * at a known place: one cascade step in a docked area too small for any float always starts the
     * cascade over at its first offset, and each step after that in a full-size docked area moves
     * it further down and to the right, as floats opened before the window shrank do.
     *
     * @returns Where the float the next cascade step continues from opened
     */
    function startCascadeAfter(stepsInFullSizeArea: number): FloatPosition {
      const tooSmall = dockOfSize({ width: 10, height: 10 });
      addTabToDock({ id: 'seed', tabType: TAB_TYPE_BUTTONS }, SEED_LAYOUT, true, tooSmall.dock);
      let start = tooSmall.floatedAt();
      const fullSize = dockOfSize(DOCKED_AREA_SIZES[0]);
      for (let i = 0; i < stepsInFullSizeArea; i++) {
        addTabToDock(
          { id: `seed-${i}`, tabType: TAB_TYPE_BUTTONS },
          SEED_LAYOUT,
          true,
          fullSize.dock,
        );
        start = fullSize.floatedAt();
      }
      return start;
    }

    const STEPS_AFTER_FIRST_OFFSET = [0, 8, 16];

    it('starts from as many different places as it names', () => {
      const tops = STEPS_AFTER_FIRST_OFFSET.map((steps) => startCascadeAfter(steps).top);
      expect(new Set(tops).size).toBe(STEPS_AFTER_FIRST_OFFSET.length);
    });

    it.each(
      DOCKED_AREA_SIZES.flatMap((size) =>
        STEPS_AFTER_FIRST_OFFSET.map((steps) => ({
          ...size,
          steps,
          start: `${steps} steps after the cascade's first offset`,
        })),
      ),
    )(
      'keep the header inside a $width x $height docked area, $start',
      ({ width, height, steps }) => {
        const size = { width, height };
        startCascadeAfter(steps);
        const { dock, floatedAt } = dockOfSize(size);
        const layout: FloatLayout = { type: 'float', floatSize: { width: 700, height: 800 } };
        for (let i = 0; i < 4; i++) {
          addTabToDock({ id: `cascaded-${i}`, tabType: TAB_TYPE_BUTTONS }, layout, true, dock);
          expect(headerPlacement(floatedAt(), size)).toEqual(HEADER_IN_REACH);
        }
      },
    );
  });
});
