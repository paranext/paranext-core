import { FloatPosition } from 'rc-dock';
import { vi } from 'vitest';
import { render } from '@testing-library/react';
import '@testing-library/jest-dom';
import { FloatLayout, TabInfo, TAB_TYPE_WEBVIEW } from '@shared/models/docking-framework.model';
import { SCRIPTURE_EDITOR_WEBVIEW_TYPE, WebViewDefinition } from '@shared/models/web-view.model';
import { BELOW_TOOLBAR_STRIP_HEIGHT_CSS_VARIABLE } from '@renderer/components/toolbar-height.util';
import {
  DOCK_FLOAT_OFFSET,
  getFloatPosition,
  getGroups,
  getTabGroup,
  getDockLayoutOuterInset,
  HEADLESS_GROUP,
  stepOffTakenFloatSpots,
  TAB_GROUP,
  TAB_GROUP_RESOURCES,
} from './platform-dock-layout-positioning.util';
import { createDockContext, createPanel } from './__tests__/rc-dock.test-utils';
import { PowerTabNavList } from './power-tab-nav-list.component';

/** Minimal WebView {@link TabInfo} fixture for `getTabGroup` tests. */
function makeWebViewTabInfo(webViewType: string, isClosable?: boolean): TabInfo {
  const data: Partial<WebViewDefinition> = { id: 'test-id', webViewType };
  return {
    id: 'test-id',
    tabType: TAB_TYPE_WEBVIEW,
    tabTitle: 'Test',
    content: undefined,
    isClosable,
    data,
  };
}

vi.mock('../../../shared/services/logger.service');
vi.mock('@renderer/services/theme.service', () => ({
  __esModule: true,
  localThemeService: {},
}));

describe('Dock Layout Component', () => {
  describe('getGroups()', () => {
    // `floatable`/`tabLocked`/`disableDock` below pin what this app's groups actually set; see
    // `resolveTabBarDropZoneSource`'s TSDoc (tab-bar-drop-zone.util.ts) for why its own gates don't
    // replicate rc-dock's `disableDock` branch — only Simple mode's groups set it, and the zone
    // renders only in Power mode.
    it('power mode: returns TAB_GROUP with panelExtra and without tabLocked', () => {
      const groups = getGroups(true);
      expect(typeof groups[TAB_GROUP].panelExtra).toBe('function');
      expect(groups[TAB_GROUP].tabLocked).toBeUndefined();
      expect(groups[TAB_GROUP].maximizable).toBe(false);
      expect(groups[TAB_GROUP].floatable).toBe(false);
      expect(groups[TAB_GROUP].animated).toBe(false);
      expect(groups[TAB_GROUP].disableDock).toBeUndefined();
    });

    it('simple mode: returns TAB_GROUP with tabLocked and disableDock and without panelExtra', () => {
      const groups = getGroups(false);
      expect(groups[TAB_GROUP].tabLocked).toBe(true);
      expect(groups[TAB_GROUP].panelExtra).toBeUndefined();
      expect(groups[TAB_GROUP].maximizable).toBe(false);
      expect(groups[TAB_GROUP].floatable).toBe(false);
      expect(groups[TAB_GROUP].animated).toBe(false);
      expect(groups[TAB_GROUP].disableDock).toBe(true);
    });

    it('simple mode: registers HEADLESS_GROUP and TAB_GROUP_RESOURCES with locked config', () => {
      const groups = getGroups(false);
      [HEADLESS_GROUP, TAB_GROUP_RESOURCES].forEach((groupKey) => {
        expect(groups[groupKey].tabLocked).toBe(true);
        expect(groups[groupKey].panelExtra).toBeUndefined();
        expect(groups[groupKey].maximizable).toBe(false);
        expect(groups[groupKey].floatable).toBe(false);
        expect(groups[groupKey].disableDock).toBe(true);
      });
    });

    it('power mode: the tab group draws its tabs with the never-scrolling tab list', () => {
      expect(getGroups(true)[TAB_GROUP].tabNavList).toBe(PowerTabNavList);
    });

    it("simple mode: no group replaces rc-dock's tab list", () => {
      const groups = Object.values(getGroups(false));
      expect(groups.length).toBeGreaterThan(0);
      groups.forEach((group) => expect(group.tabNavList).toBeUndefined());
    });

    it('power mode: panelExtra renders the new-tab button, then the tab-bar drop zone, and no visible center join zone outside a drag', () => {
      const { panelExtra } = getGroups(true)[TAB_GROUP];
      if (!panelExtra) throw new Error('Expected power mode TAB_GROUP to define panelExtra');

      const { container } = render(panelExtra(createPanel(), createDockContext()));
      const newTabButton = container.querySelector('.new-tab-button');
      const dropZone = container.querySelector('.platform-tab-bar-drop-zone');
      if (!newTabButton || !dropZone)
        throw new Error('Expected both the "+" button and the drop zone to render');
      // `TabGroupJoinDropZone` is part of panelExtra too, but mounts (into the tab group, not the
      // tab bar) only during a drag; see tab-group-join-drop-zone.component.test.tsx.
      expect(container.children).toHaveLength(2);

      // Outside a drag both keep their default flex order, so this DOM order is what actually
      // positions "+" before the drop zone at rest (only the drag-time CSS rule in
      // dock-layout-wrapper.component.scss moves "+" to the bar's end).
      const position = newTabButton.compareDocumentPosition(dropZone);
      // Node.compareDocumentPosition's contract is a bitmask.
      // eslint-disable-next-line no-bitwise
      expect(position & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  describe('getTabGroup()', () => {
    it('gives the fixed Column 3 resources webviews TAB_GROUP_RESOURCES when pinned (isClosable: false)', () => {
      [
        'platformScriptureEditor.bibleTexts',
        'platformScriptureEditor.commentaries',
        'platformLexicalTools.dictionary',
        'legacyCommentManager.commentListPanel',
        'platformScriptureEditor.scriptureTextGrid',
        'platformScripture.find',
        'platformScripture.checksSidePanel',
      ].forEach((webViewType) => {
        expect(getTabGroup(makeWebViewTabInfo(webViewType, false))).toBe(TAB_GROUP_RESOURCES);
      });
    });

    it('gives the fixed Column 1/2 headless webviews HEADLESS_GROUP when pinned (isClosable: false)', () => {
      ['platformScriptureEditor.modelText', SCRIPTURE_EDITOR_WEBVIEW_TYPE].forEach(
        (webViewType) => {
          expect(getTabGroup(makeWebViewTabInfo(webViewType, false))).toBe(HEADLESS_GROUP);
        },
      );
    });

    it('falls back to TAB_GROUP for a fixed-column webViewType when isClosable is not false (e.g. Power mode)', () => {
      expect(getTabGroup(makeWebViewTabInfo('platformScriptureEditor.bibleTexts', true))).toBe(
        TAB_GROUP,
      );
      expect(getTabGroup(makeWebViewTabInfo('platformScriptureEditor.bibleTexts', undefined))).toBe(
        TAB_GROUP,
      );
    });

    it('falls back to TAB_GROUP for a floating/unrelated webViewType even when isClosable is false', () => {
      expect(getTabGroup(makeWebViewTabInfo('someExtension.someFloatingDialog', false))).toBe(
        TAB_GROUP,
      );
    });

    it('falls back to TAB_GROUP for non-webview tabs regardless of isClosable', () => {
      const tabInfo: TabInfo = {
        id: 'test-id',
        tabType: 'settingsTab',
        tabTitle: 'Test',
        content: undefined,
        isClosable: false,
      };
      expect(getTabGroup(tabInfo)).toBe(TAB_GROUP);
    });

    it('falls back to TAB_GROUP (does not throw) for a webview tab with isClosable: false but no data', () => {
      const tabInfo: TabInfo = {
        id: 'test-id',
        tabType: TAB_TYPE_WEBVIEW,
        tabTitle: 'Test',
        content: undefined,
        isClosable: false,
      };
      expect(() => getTabGroup(tabInfo)).not.toThrow();
      expect(getTabGroup(tabInfo)).toBe(TAB_GROUP);
    });
  });

  describe('getDockLayoutOuterInset()', () => {
    it('power mode: keeps the original 8px inset on every side (except top)', () => {
      expect(getDockLayoutOuterInset(true)).toEqual({
        position: 'absolute',
        top: 'calc(48px + var(--below-toolbar-strip-height, 0px))',
        bottom: 8,
        left: 8,
        right: 8,
      });
    });

    it('simple mode: removes the inset except for the top toolbar clearance', () => {
      expect(getDockLayoutOuterInset(false)).toEqual({
        position: 'absolute',
        top: 'calc(56px + var(--below-toolbar-strip-height, 0px))',
        bottom: 0,
        left: 0,
        right: 0,
      });
    });

    it('returns a 56px top inset in simple mode (matches the taller tw:h-14 toolbar)', () => {
      expect(getDockLayoutOuterInset(false).top).toMatch(/^calc\(56px \+ /);
    });

    it('keeps a 48px top inset in power mode (matches tw:h-12)', () => {
      expect(getDockLayoutOuterInset(true).top).toMatch(/^calc\(48px \+ /);
    });

    // The extension-host-stopped strip sits in flow below the toolbar and publishes its height in
    // this variable, so the dock moves down instead of being covered by it.
    it('adds the height of the strip below the toolbar to the top inset, in both modes', () => {
      [true, false].forEach((isPowerMode) =>
        expect(getDockLayoutOuterInset(isPowerMode).top).toContain(
          `var(${BELOW_TOOLBAR_STRIP_HEIGHT_CSS_VARIABLE}, 0px)`,
        ),
      );
    });
  });

  describe('stepOffTakenFloatSpots()', () => {
    const layoutSize = { width: 1000, height: 1000 };
    const position: FloatPosition = { left: 100, top: 100, width: 200, height: 100 };
    const step = DOCK_FLOAT_OFFSET;

    it('leaves the position alone when no spot is taken', () => {
      expect(stepOffTakenFloatSpots(position, [], layoutSize)).toEqual(position);
    });

    it('steps once when a spot is exactly there', () => {
      expect(stepOffTakenFloatSpots(position, [{ left: 100, top: 100 }], layoutSize)).toEqual({
        ...position,
        left: 100 + step,
        top: 100 + step,
      });
    });

    it('steps once when a spot is a few pixels up and to the left', () => {
      expect(stepOffTakenFloatSpots(position, [{ left: 95, top: 95 }], layoutSize)).toEqual({
        ...position,
        left: 100 + step,
        top: 100 + step,
      });
    });

    it('leaves the position alone when the spot is exactly one cascade step away', () => {
      expect(
        stepOffTakenFloatSpots(position, [{ left: 100 + step, top: 100 + step }], layoutSize),
      ).toEqual(position);
    });

    it('leaves the position alone when a spot is near on one axis only', () => {
      expect(stepOffTakenFloatSpots(position, [{ left: 105, top: 400 }], layoutSize)).toEqual(
        position,
      );
      expect(stepOffTakenFloatSpots(position, [{ left: 400, top: 105 }], layoutSize)).toEqual(
        position,
      );
    });

    it('steps twice when one spot blocks two consecutive steps', () => {
      expect(stepOffTakenFloatSpots(position, [{ left: 120, top: 120 }], layoutSize)).toEqual({
        ...position,
        left: 100 + 2 * step,
        top: 100 + 2 * step,
      });
    });

    it('starts over at the first offset where a step would leave the docked area', () => {
      // 780 + 200 + step >= 1000 on the left axis, so the next step starts over at the offset
      const edge: FloatPosition = { left: 780, top: 100, width: 200, height: 100 };
      expect(stepOffTakenFloatSpots(edge, [{ left: 780, top: 100 }], layoutSize)).toEqual({
        ...edge,
        left: step,
        top: 100 + step,
      });
    });

    it('gives up on a taken spot when the cascade starts over onto spots already visited', () => {
      // In a 300 x 300 docked area a 200 x 200 float cascades through 28, 56 and 84, then starts
      // over at 28; with all three taken there is no free spot to find
      const smallArea = { width: 300, height: 300 };
      const start: FloatPosition = { left: 28, top: 28, width: 200, height: 200 };
      const takenSpots = [28, 56, 84].map((offset) => ({ left: offset, top: offset }));

      const result = stepOffTakenFloatSpots(start, takenSpots, smallArea);

      expect(takenSpots).toContainEqual({ left: result.left, top: result.top });
    });
  });

  describe('getFloatPosition()', () => {
    it('should cascade from top-left of layout', () => {
      const layout: FloatLayout = { type: 'float', floatSize: { width: 20, height: 10 } };
      const floatPosition: FloatPosition = { left: 0, top: 0, width: 0, height: 0 };

      let nextPosition = getFloatPosition(layout, floatPosition, { width: 100, height: 100 });

      expect(nextPosition).toEqual({
        left: DOCK_FLOAT_OFFSET,
        top: DOCK_FLOAT_OFFSET,
        width: 20,
        height: 10,
      });

      nextPosition = getFloatPosition(layout, nextPosition, { width: 100, height: 100 });

      expect(nextPosition).toEqual({
        left: 2 * DOCK_FLOAT_OFFSET,
        top: 2 * DOCK_FLOAT_OFFSET,
        width: 20,
        height: 10,
      });
    });

    it('should overflow right of layout', () => {
      const layout: FloatLayout = { type: 'float', floatSize: { width: 20, height: 10 } };
      const floatPosition: FloatPosition = {
        left: 2 * DOCK_FLOAT_OFFSET,
        top: 2 * DOCK_FLOAT_OFFSET,
        width: 0,
        height: 0,
      };
      // right = 2 * offset + 20 + offset = 104
      // bottom = 2 * offset + 10 + offset = 94

      expect(getFloatPosition(layout, floatPosition, { width: 100, height: 100 })).toEqual({
        left: DOCK_FLOAT_OFFSET,
        top: 3 * DOCK_FLOAT_OFFSET,
        width: 20,
        height: 10,
      });
    });

    it('should overflow bottom of layout', () => {
      const layout: FloatLayout = { type: 'float', floatSize: { width: 20, height: 10 } };
      const floatPosition: FloatPosition = {
        left: 2 * DOCK_FLOAT_OFFSET,
        top: 2 * DOCK_FLOAT_OFFSET,
        width: 0,
        height: 0,
      };
      // right = 2 * offset + 20 + offset = 104
      // bottom = 2 * offset + 10 + offset = 94

      expect(getFloatPosition(layout, floatPosition, { width: 120, height: 90 })).toEqual({
        left: 3 * DOCK_FLOAT_OFFSET,
        top: DOCK_FLOAT_OFFSET,
        width: 20,
        height: 10,
      });
    });

    it('should clamp an oversized float to a fraction of the layout size', () => {
      // Requested 1100x720 in an 800x600 layout -> clamp to 80% width / 85% height
      const layout: FloatLayout = { type: 'float', floatSize: { width: 1100, height: 720 } };
      const floatPosition: FloatPosition = { left: 0, top: 0, width: 0, height: 0 };

      const next = getFloatPosition(layout, floatPosition, { width: 800, height: 600 });

      expect(next.width).toBe(640); // 800 * 0.8
      expect(next.height).toBe(510); // 600 * 0.85
    });

    it('should center a clamped float using the clamped size', () => {
      const layout: FloatLayout = {
        type: 'float',
        position: 'center',
        floatSize: { width: 1100, height: 720 },
      };
      const floatPosition: FloatPosition = { left: 0, top: 0, width: 0, height: 0 };

      const next = getFloatPosition(layout, floatPosition, { width: 800, height: 600 });

      // Centered on the clamped 640x510 box, not the requested 1100x720
      expect(next).toEqual({ left: 80, top: 45, width: 640, height: 510 });
    });

    it('should let a float ask for more of the layout than the default fractions', () => {
      const layout: FloatLayout = {
        type: 'float',
        position: 'center',
        floatSize: { width: 8000, height: 8000 },
        maxLayoutFraction: { width: 0.95, height: 1 },
      };
      const floatPosition: FloatPosition = { left: 0, top: 0, width: 0, height: 0 };

      const next = getFloatPosition(layout, floatPosition, { width: 800, height: 600 });

      expect(next).toEqual({ left: 20, top: 0, width: 760, height: 600 });
    });

    it('should keep the default fraction on the axis that asks for none', () => {
      const layout: FloatLayout = {
        type: 'float',
        position: 'center',
        floatSize: { width: 8000, height: 8000 },
        maxLayoutFraction: { height: 1 },
      };
      const floatPosition: FloatPosition = { left: 0, top: 0, width: 0, height: 0 };

      const next = getFloatPosition(layout, floatPosition, { width: 800, height: 600 });

      expect(next).toEqual({ left: 80, top: 0, width: 640, height: 600 });
    });

    it.each([0.95, 1])(
      'should keep a cascaded float that asks for %s inside the layout',
      (share) => {
        const layout: FloatLayout = {
          type: 'float',
          floatSize: { width: 8000, height: 8000 },
          maxLayoutFraction: { width: share, height: share },
        };
        const floatPosition: FloatPosition = { left: 0, top: 0, width: 0, height: 0 };

        const { left, top, width, height } = getFloatPosition(layout, floatPosition, {
          width: 600,
          height: 300,
        });

        expect({ left, top }).toEqual({ left: DOCK_FLOAT_OFFSET, top: DOCK_FLOAT_OFFSET });
        expect(width).toBe(Math.min(Math.floor(600 * share), 600 - DOCK_FLOAT_OFFSET));
        expect(height).toBe(Math.min(Math.floor(300 * share), 300 - DOCK_FLOAT_OFFSET));
      },
    );

    it.each([Number.NaN, '0.95', true, 0, 1.5])(
      'should keep the usual height limit when only the width is a share (height: %s)',
      (height) => {
        const layout: FloatLayout = {
          type: 'float',
          floatSize: { width: 8000, height: 8000 },
          position: 'center',
          // An extension may send anything
          // eslint-disable-next-line no-type-assertion/no-type-assertion
          maxLayoutFraction: { width: 0.95, height } as FloatLayout['maxLayoutFraction'],
        };

        const next = getFloatPosition(
          layout,
          { left: 0, top: 0, width: 0, height: 0 },
          {
            width: 1000,
            height: 1000,
          },
        );

        expect({ width: next.width, height: next.height }).toEqual({ width: 950, height: 850 });
      },
    );

    it('should not make a cascaded float smaller for asking, in a layout hardly larger than the offset', () => {
      const layout: FloatLayout = {
        type: 'float',
        floatSize: { width: 8000, height: 8000 },
        maxLayoutFraction: { width: 1, height: 1 },
      };

      const next = getFloatPosition(
        layout,
        { left: 0, top: 0, width: 0, height: 0 },
        {
          width: 20,
          height: 100,
        },
      );

      expect({ width: next.width, height: next.height }).toEqual({ width: 16, height: 85 });
    });

    it('should keep the requested size when it fits within the fraction asked for', () => {
      const layout: FloatLayout = {
        type: 'float',
        floatSize: { width: 700, height: 560 },
        maxLayoutFraction: { width: 0.95, height: 0.95 },
      };
      const floatPosition: FloatPosition = { left: 0, top: 0, width: 0, height: 0 };

      const next = getFloatPosition(layout, floatPosition, { width: 800, height: 600 });

      expect(next).toMatchObject({ width: 700, height: 560 });
    });

    it.each([1.5, 0, -1, NaN, Infinity])(
      'should use the default fractions when the fraction asked for is %s',
      (share) => {
        const layout: FloatLayout = {
          type: 'float',
          floatSize: { width: 8000, height: 8000 },
          maxLayoutFraction: { width: share, height: share },
        };
        const floatPosition: FloatPosition = { left: 0, top: 0, width: 0, height: 0 };

        const next = getFloatPosition(layout, floatPosition, { width: 800, height: 600 });

        expect(next).toMatchObject({ width: 640, height: 510 });
      },
    );

    it('should not alter floats that already fit within the clamp fraction', () => {
      const layout: FloatLayout = {
        type: 'float',
        position: 'center',
        floatSize: { width: 400, height: 300 },
      };
      const floatPosition: FloatPosition = { left: 0, top: 0, width: 0, height: 0 };

      const next = getFloatPosition(layout, floatPosition, { width: 800, height: 600 });

      expect(next).toEqual({ left: 200, top: 150, width: 400, height: 300 });
    });
  });
});
