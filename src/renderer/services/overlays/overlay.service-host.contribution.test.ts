import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Localized, WebViewMenu } from 'platform-bible-utils';

import { menuDataService } from '@shared/services/menu-data.service';
import { logger } from '@shared/services/logger.service';
import { sendCommand } from '@shared/services/command.service';
import { contextKeysService } from '@shared/services/context-keys.service';
import { webViewService } from '@shared/services/web-view.service';
import type { SavedWebViewDefinition } from '@shared/models/web-view.model';
import type { OverlayEntry } from './overlay.service-model';
import { overlayService, resetDebounceState } from './overlay.service-host';
import {
  getOverlays,
  getOverlayById,
  clearAllOverlays,
  resolveAndRemoveOverlay,
} from './overlay-store';
import { validateContextMenuItems } from './overlay-validation';

// Mock the menu data service
vi.mock('@shared/services/menu-data.service', () => ({
  menuDataService: {
    getWebViewMenu: vi.fn(),
  },
}));

// Mock overlay-coordinates to avoid DOM dependencies
vi.mock('./overlay-coordinates', () => ({
  translateCoordinates: vi.fn((_wvId: string, pos: { x: number; y: number }) => pos),
  clampToViewport: vi.fn((pos: { x: number; y: number }) => pos),
  isWebViewVisible: vi.fn(() => true),
}));

vi.mock('@renderer/components/web-view-iframe.util', () => ({
  getWebViewIframe: vi.fn(() => undefined),
}));

// Mock command service - sendCommand is a named export, not on commandService object
vi.mock('@shared/services/command.service', () => ({
  sendCommand: vi.fn(() => Promise.resolve()),
}));

// Mock logger
vi.mock('@shared/services/logger.service', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock validation (no-op)
vi.mock('./overlay-validation', () => ({
  validateCommandPaletteRequest: vi.fn(),
  validateContextMenuItems: vi.fn(),
  validateModalDialogOptions: vi.fn(),
  validatePopoverRequest: vi.fn(),
}));

// Mock platform-bible-utils newGuid
vi.mock('platform-bible-utils', async () => {
  const actual = await vi.importActual('platform-bible-utils');
  let counter = 0;
  return {
    ...actual,
    newGuid: vi.fn(() => {
      counter += 1;
      return `test-guid-${counter}`;
    }),
  };
});

// Mock windowService
vi.mock('@shared/services/window.service', () => ({
  windowService: {
    getFocus: vi.fn(() => Promise.resolve({ focusType: 'webView', id: 'test-webview' })),
    setFocus: vi.fn(() => Promise.resolve()),
    subscribeFocus: vi.fn(() => Promise.resolve(vi.fn())),
  },
}));

// Mock localizationService so the fire-and-forget aria-live announcement in showContextMenu
// (announceLocalizedToScreenReader) resolves immediately instead of reaching the real
// data-provider/network stack, which is unavailable in this test environment and was an
// intermittent source of unhandled rejections surfacing after a test had already completed.
vi.mock('@shared/services/localization.service', () => ({
  localizationService: {
    getLocalizedStrings: vi.fn(() => Promise.resolve({})),
  },
}));

vi.mock('@shared/services/web-view.service', () => ({
  webViewService: {
    getOpenWebViewDefinition: vi.fn(() => Promise.resolve(undefined)),
  },
}));

const { keyValues, keyListeners, unsubscribeKeyListener } = vi.hoisted(() => ({
  keyValues: new Map<string, unknown>(),
  keyListeners: new Set<(event: { key: string; value: unknown }) => void>(),
  unsubscribeKeyListener: vi.fn(),
}));

vi.mock('@shared/services/context-keys.service', () => ({
  contextKeysService: {
    get: vi.fn((key: string) => keyValues.get(key)),
    onDidChange: vi.fn((listener: (event: { key: string; value: unknown }) => void) => {
      keyListeners.add(listener);
      return () => {
        unsubscribeKeyListener();
        keyListeners.delete(listener);
      };
    }),
  },
}));

/** Sets a context key and notifies the listeners, as the real service does */
function emitKey(key: string, value: unknown) {
  keyValues.set(key, value);
  keyListeners.forEach((listener) => listener({ key, value }));
}

const mockGetWebViewMenu = vi.mocked(menuDataService.getWebViewMenu);

type ContextMenuOverlay = Extract<OverlayEntry, { type: 'contextMenu' }>;

/** Narrows an overlay entry to a context menu, failing the test if it is anything else */
function asContextMenuOverlay(overlay: OverlayEntry | undefined): ContextMenuOverlay {
  if (overlay?.type !== 'contextMenu') throw new Error('Expected an open context menu overlay');
  return overlay;
}

describe('showContextMenu contribution integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    keyValues.clear();
    keyListeners.clear();
    resetDebounceState();
    clearAllOverlays();
  });

  it('should call menuDataService.getWebViewMenu with the provided webViewType', async () => {
    const webViewMenu: Localized<WebViewMenu> = {
      includeDefaults: true,
      topMenu: undefined,
      contextMenu: {
        groups: {
          'ext.group1': { order: 1 },
        },
        items: [
          {
            command: 'ext.doSomething',
            group: 'ext.group1',
            label: 'Do Something',
            order: 1,
            localizeNotes: '',
          },
        ],
      },
    };
    mockGetWebViewMenu.mockResolvedValue(webViewMenu);

    const promise = overlayService.showContextMenu(
      'platformScripture.checkingResultsListWebView',
      'test-webview',
    );

    // Flush getWebViewMenu so addOverlay is called
    await Promise.resolve();

    expect(mockGetWebViewMenu).toHaveBeenCalledWith('platformScripture.checkingResultsListWebView');

    // Clean up
    getOverlays()[0].resolve(undefined);
    return promise;
  });

  it('should return undefined when no context menu is defined', async () => {
    const webViewMenu: Localized<WebViewMenu> = {
      includeDefaults: true,
      topMenu: undefined,
      contextMenu: undefined,
    };
    mockGetWebViewMenu.mockResolvedValue(webViewMenu);

    const result = await overlayService.showContextMenu('ext.someWebView', 'test-webview');

    expect(result).toBeUndefined();
  });

  it('should pass converted menu items to addOverlay', async () => {
    const webViewMenu: Localized<WebViewMenu> = {
      includeDefaults: false,
      topMenu: undefined,
      contextMenu: {
        groups: {
          'ext.group1': { order: 1 },
          'ext.group2': { order: 2 },
        },
        items: [
          {
            command: 'ext.doSomething',
            group: 'ext.group1',
            label: 'Do Something',
            order: 1,
            localizeNotes: '',
          },
          {
            command: 'ext.doOther',
            group: 'ext.group2',
            label: 'Do Other',
            order: 1,
            localizeNotes: '',
          },
        ],
      },
    };
    mockGetWebViewMenu.mockResolvedValue(webViewMenu);

    const promise = overlayService.showContextMenu('ext.myWebView', 'convert-webview', {
      position: { x: 100, y: 200 },
    });

    // Flush getWebViewMenu so addOverlay is called
    await Promise.resolve();

    // Verify the overlay was added to the real store with correctly converted items
    const overlays = getOverlays();
    expect(overlays).toHaveLength(1);
    const overlay = overlays[0];
    expect(overlay.type).toBe('contextMenu');

    // TypeScript cannot narrow a discriminated union via expect() assertions; cast needed to access typed fields
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    const ctxOverlay = overlay as Extract<typeof overlay, { type: 'contextMenu' }>;

    // Verify items were converted from SingleColumnMenu contribution format to OverlayContextMenuItem[]
    // The converter should produce: item from group1, separator, item from group2
    expect(ctxOverlay.items).toHaveLength(3);
    expect(ctxOverlay.items[0]).toEqual({
      type: 'item',
      id: 'ext.doSomething',
      label: 'Do Something',
    });
    expect(ctxOverlay.items[1]).toEqual({ type: 'separator' });
    expect(ctxOverlay.items[2]).toEqual({
      type: 'item',
      id: 'ext.doOther',
      label: 'Do Other',
    });

    // Clean up
    ctxOverlay.resolve(undefined);
    return promise;
  });

  it('should return undefined when context menu items are empty after conversion', async () => {
    const webViewMenu: Localized<WebViewMenu> = {
      includeDefaults: false,
      topMenu: undefined,
      contextMenu: {
        groups: {},
        items: [],
      },
    };
    mockGetWebViewMenu.mockResolvedValue(webViewMenu);

    const result = await overlayService.showContextMenu('ext.emptyMenu', 'empty-webview');
    expect(result).toBeUndefined();
  });
  it("does not look up the web view's project when no item uses {projectId}", async () => {
    mockGetWebViewMenu.mockResolvedValue({
      includeDefaults: false,
      topMenu: undefined,
      contextMenu: {
        groups: { 'ext.group1': { order: 1 } },
        items: [{ command: 'ext.a', group: 'ext.group1', label: 'A', order: 1, localizeNotes: '' }],
      },
    });

    const promise = overlayService.showContextMenu('ext.myWebView', 'no-lookup-webview');

    // Flush getWebViewMenu so addOverlay is called
    await Promise.resolve();

    expect(getOverlays()).toHaveLength(1);
    expect(webViewService.getOpenWebViewDefinition).not.toHaveBeenCalled();

    getOverlays()[0].resolve(undefined);
    return promise;
  });

  it('opens the menu without project-gated items when the project lookup fails', async () => {
    mockGetWebViewMenu.mockResolvedValue({
      includeDefaults: false,
      topMenu: undefined,
      contextMenu: {
        groups: { 'ext.group1': { order: 1 } },
        items: [
          { command: 'ext.a', group: 'ext.group1', label: 'A', order: 1, localizeNotes: '' },
          {
            command: 'ext.b',
            group: 'ext.group1',
            label: 'B',
            order: 2,
            localizeNotes: '',
            when: 'ext.project.{projectId}.flag',
          },
        ],
      },
    });
    vi.mocked(webViewService.getOpenWebViewDefinition).mockRejectedValueOnce(
      new Error('window gone'),
    );

    const promise = overlayService.showContextMenu('ext.myWebView', 'lookup-fails-webview');

    await vi.waitFor(() => expect(getOverlays()).toHaveLength(1));
    const overlay = asContextMenuOverlay(getOverlays()[0]);
    expect(overlay.items).toEqual([{ type: 'item', id: 'ext.a', label: 'A' }]);
    expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('{projectId}'));

    overlay.resolve(undefined);
    return promise;
  });

  describe('live updates while open', () => {
    type ContextMenu = NonNullable<Localized<WebViewMenu>['contextMenu']>;

    const fixtureMenu: ContextMenu = {
      groups: { 'ext.group1': { order: 1 } },
      items: [
        {
          command: 'ext.cmd',
          group: 'ext.group1',
          label: 'Cmd',
          order: 1,
          localizeNotes: '',
          enabledWhen: 'ext.flag',
        },
        {
          command: 'ext.extra',
          group: 'ext.group1',
          label: '%hidden%',
          order: 2,
          localizeNotes: '',
          when: 'ext.show',
        },
      ],
    };

    async function openMenu(contextMenu: ContextMenu, webViewId = 'live-webview') {
      mockGetWebViewMenu.mockResolvedValue({
        includeDefaults: false,
        topMenu: undefined,
        contextMenu,
      });
      const promise = overlayService.showContextMenu('ext.myWebView', webViewId);
      await vi.waitFor(() => expect(getOverlays()).toHaveLength(1));
      const overlay = asContextMenuOverlay(getOverlays()[0]);
      return { promise, overlay };
    }

    function currentOverlay(id: string): ContextMenuOverlay {
      return asContextMenuOverlay(getOverlayById(id));
    }

    it('enables an item while open', async () => {
      const { promise, overlay } = await openMenu(fixtureMenu);
      expect(overlay.items[0]).toMatchObject({ id: 'ext.cmd', disabled: true });

      emitKey('ext.flag', true);

      expect(currentOverlay(overlay.id).items[0]).not.toHaveProperty('disabled');
      overlay.resolve(undefined);
      await promise;
    });

    it('shows an item while open', async () => {
      const { promise, overlay } = await openMenu(fixtureMenu);
      expect(overlay.items.some((i) => i.type === 'item' && i.id === 'ext.extra')).toBe(false);

      emitKey('ext.show', true);

      expect(
        currentOverlay(overlay.id).items.some((i) => i.type === 'item' && i.id === 'ext.extra'),
      ).toBe(true);
      overlay.resolve(undefined);
      await promise;
    });

    it('picks up a short-circuited key once the key before it changes', async () => {
      const { promise, overlay } = await openMenu({
        groups: { 'ext.group1': { order: 1 } },
        items: [
          {
            command: 'ext.cmd',
            group: 'ext.group1',
            label: 'Cmd',
            order: 1,
            localizeNotes: '',
            enabledWhen: 'ext.a && ext.b',
          },
        ],
      });
      emitKey('ext.a', true);
      expect(currentOverlay(overlay.id).items[0]).toMatchObject({ disabled: true });

      emitKey('ext.b', true);

      expect(currentOverlay(overlay.id).items[0]).not.toHaveProperty('disabled');
      overlay.resolve(undefined);
      await promise;
    });

    it('looks up the web view project when only enabledWhen uses {projectId}', async () => {
      const definition: SavedWebViewDefinition = {
        id: 'live-webview',
        webViewType: 'ext.myWebView',
        projectId: 'proj1',
      };
      vi.mocked(webViewService.getOpenWebViewDefinition).mockResolvedValue(definition);
      keyValues.set('ext.project.PROJ1.flag', true);

      const { promise, overlay } = await openMenu({
        groups: { 'ext.group1': { order: 1 } },
        items: [
          {
            command: 'ext.cmd',
            group: 'ext.group1',
            label: 'Cmd',
            order: 1,
            localizeNotes: '',
            enabledWhen: 'ext.project.{projectId}.flag',
          },
        ],
      });

      expect(webViewService.getOpenWebViewDefinition).toHaveBeenCalledTimes(1);
      expect(overlay.items[0]).not.toHaveProperty('disabled');
      overlay.resolve(undefined);
      await promise;
    });

    it('ignores a key the menu did not read', async () => {
      const { promise, overlay } = await openMenu(fixtureMenu);
      const before = getOverlayById(overlay.id);

      emitKey('other.key', 1);

      expect(getOverlayById(overlay.id)).toBe(before);
      overlay.resolve(undefined);
      await promise;
    });

    it('closes when every item becomes hidden', async () => {
      keyValues.set('ext.show', true);
      const { promise } = await openMenu({
        groups: { 'ext.group1': { order: 1 } },
        items: [
          {
            command: 'ext.extra',
            group: 'ext.group1',
            label: 'Extra',
            order: 1,
            localizeNotes: '',
            when: 'ext.show',
          },
        ],
      });

      emitKey('ext.show', false);

      await expect(promise).resolves.toBeUndefined();
      expect(getOverlays()).toEqual([]);
    });

    it('stops following keys once resolved', async () => {
      const { promise, overlay } = await openMenu(fixtureMenu);

      resolveAndRemoveOverlay(overlay.id, 'contextMenu', undefined);
      await promise;

      expect(unsubscribeKeyListener).toHaveBeenCalledTimes(1);
      emitKey('ext.flag', true);
      expect(getOverlays()).toEqual([]);
    });

    it('keeps the menu and logs when re-evaluation throws', async () => {
      vi.mocked(validateContextMenuItems)
        .mockImplementationOnce(() => {})
        .mockImplementationOnce(() => {
          throw new Error('bad');
        });
      const { promise, overlay } = await openMenu(fixtureMenu);

      expect(() => emitKey('ext.flag', true)).not.toThrow();

      expect(getOverlayById(overlay.id)).toBeDefined();
      expect(logger.warn).toHaveBeenCalled();
      overlay.resolve(undefined);
      await promise;
    });

    it('prefetches keys of hidden items', async () => {
      const { promise, overlay } = await openMenu(fixtureMenu);

      expect(overlay.localizeKeys).toContain('%hidden%');
      overlay.resolve(undefined);
      await promise;
    });

    it('re-evaluates with the project it looked up once', async () => {
      const definition: SavedWebViewDefinition = {
        id: 'live-webview',
        webViewType: 'ext.myWebView',
        projectId: 'proj1',
      };
      vi.mocked(webViewService.getOpenWebViewDefinition).mockResolvedValue(definition);
      const { promise, overlay } = await openMenu({
        groups: { 'ext.group1': { order: 1 } },
        items: [
          {
            command: 'ext.plain',
            group: 'ext.group1',
            label: 'Plain',
            order: 1,
            localizeNotes: '',
          },
          {
            command: 'ext.cmd',
            group: 'ext.group1',
            label: 'Cmd',
            order: 2,
            localizeNotes: '',
            when: 'ext.project.{projectId}.flag',
          },
        ],
      });
      expect(webViewService.getOpenWebViewDefinition).toHaveBeenCalledTimes(1);
      keyValues.set('ext.project.PROJ1.flag', false);

      emitKey('ext.project.PROJ1.flag', true);

      expect(webViewService.getOpenWebViewDefinition).toHaveBeenCalledTimes(1);
      expect(overlay.items).toHaveLength(1);
      expect(currentOverlay(overlay.id).items).toHaveLength(2);
      overlay.resolve(undefined);
      await promise;
    });
  });

  describe('request options and dismissal', () => {
    type ContextMenu = NonNullable<Localized<WebViewMenu>['contextMenu']>;
    type ShowOptions = Parameters<typeof overlayService.showContextMenu>[2];

    function singleItemMenu(extra: { when?: string; enabledWhen?: string }): ContextMenu {
      return {
        groups: { 'ext.group1': { order: 1 } },
        items: [
          {
            command: 'ext.cmd',
            group: 'ext.group1',
            label: 'Cmd',
            order: 1,
            localizeNotes: '',
            ...extra,
          },
        ],
      };
    }

    async function openMenu(contextMenu: ContextMenu, options?: ShowOptions, webViewId = 'opt-wv') {
      mockGetWebViewMenu.mockResolvedValue({
        includeDefaults: false,
        topMenu: undefined,
        contextMenu,
      });
      const promise = overlayService.showContextMenu('ext.myWebView', webViewId, options);
      await vi.waitFor(() =>
        expect(getOverlays().filter((o) => o.webViewId === webViewId)).toHaveLength(1),
      );
      const overlay = asContextMenuOverlay(getOverlays().find((o) => o.webViewId === webViewId));
      return { promise, overlay };
    }

    function currentOverlay(id: string): ContextMenuOverlay {
      return asContextMenuOverlay(getOverlayById(id));
    }

    it('shouldRunCommand false resolves with the command without sending it', async () => {
      const { promise, overlay } = await openMenu(singleItemMenu({}), { shouldRunCommand: false });

      overlay.resolve('ext.cmd');

      await expect(promise).resolves.toBe('ext.cmd');
      expect(sendCommand).not.toHaveBeenCalled();
    });

    it('runs the picked command by default', async () => {
      const { promise, overlay } = await openMenu(singleItemMenu({}));

      overlay.resolve('ext.cmd');

      await expect(promise).resolves.toBe('ext.cmd');
      expect(sendCommand).toHaveBeenCalledTimes(1);
      expect(sendCommand).toHaveBeenCalledWith('ext.cmd');
    });

    const requestKeyMenu = singleItemMenu({ enabledWhen: 'ext.req.hasSelection' });

    it('enables an item when the request key is true, without asking the shared service', async () => {
      const { promise, overlay } = await openMenu(requestKeyMenu, {
        contextKeys: { 'ext.req.hasSelection': true },
      });

      expect(overlay.items[0]).not.toHaveProperty('disabled');
      expect(contextKeysService.get).not.toHaveBeenCalledWith('ext.req.hasSelection');
      overlay.resolve(undefined);
      await promise;
    });

    it('disables an item when the request key is false', async () => {
      const { promise, overlay } = await openMenu(requestKeyMenu, {
        contextKeys: { 'ext.req.hasSelection': false },
      });

      expect(overlay.items[0]).toMatchObject({ disabled: true });
      expect(contextKeysService.get).not.toHaveBeenCalledWith('ext.req.hasSelection');
      overlay.resolve(undefined);
      await promise;
    });

    it('disables an item when the request key is absent, asking the shared service', async () => {
      const { promise, overlay } = await openMenu(requestKeyMenu);

      expect(overlay.items[0]).toMatchObject({ disabled: true });
      expect(contextKeysService.get).toHaveBeenCalledWith('ext.req.hasSelection');
      overlay.resolve(undefined);
      await promise;
    });

    it('hides an item whose when reads a false request key', async () => {
      const menu: ContextMenu = {
        groups: { 'ext.group1': { order: 1 } },
        items: [
          { command: 'ext.a', group: 'ext.group1', label: 'A', order: 1, localizeNotes: '' },
          {
            command: 'ext.b',
            group: 'ext.group1',
            label: 'B',
            order: 2,
            localizeNotes: '',
            when: 'ext.req.show',
          },
        ],
      };

      const { promise, overlay } = await openMenu(menu, { contextKeys: { 'ext.req.show': false } });

      expect(overlay.items).toEqual([{ type: 'item', id: 'ext.a', label: 'A' }]);
      overlay.resolve(undefined);
      await promise;
    });

    it('lets a request key shadow a shared key of the same name', async () => {
      keyValues.set('ext.req.flag', true);

      const { promise, overlay } = await openMenu(singleItemMenu({ enabledWhen: 'ext.req.flag' }), {
        contextKeys: { 'ext.req.flag': false },
      });

      expect(overlay.items[0]).toMatchObject({ disabled: true });
      overlay.resolve(undefined);
      await promise;
    });

    it('keeps applying request keys when a shared key re-evaluates the menu', async () => {
      const { promise, overlay } = await openMenu(
        singleItemMenu({ enabledWhen: 'ext.req.a && ext.shared.b' }),
        { contextKeys: { 'ext.req.a': true } },
      );
      expect(overlay.items[0]).toMatchObject({ disabled: true });

      emitKey('ext.shared.b', true);

      expect(currentOverlay(overlay.id).items[0]).not.toHaveProperty('disabled');
      overlay.resolve(undefined);
      await promise;
    });

    describe('invalid request keys', () => {
      const twoKeyMenu: ContextMenu = {
        groups: { 'ext.group1': { order: 1 } },
        items: [
          {
            command: 'ext.a',
            group: 'ext.group1',
            label: 'A',
            order: 1,
            localizeNotes: '',
            enabledWhen: 'ext.req.valid',
          },
          {
            command: 'ext.b',
            group: 'ext.group1',
            label: 'B',
            order: 2,
            localizeNotes: '',
            enabledWhen: 'ext.req.object',
          },
        ],
      };

      it('drops an invalid key or value with one warning and still applies the valid keys', async () => {
        // A caller outside TypeScript can send any JSON value over the network
        // eslint-disable-next-line no-type-assertion/no-type-assertion
        const objectValue = { nested: true } as unknown as boolean;

        const { promise, overlay } = await openMenu(twoKeyMenu, {
          contextKeys: {
            'ext.req.valid': true,
            'ext.req.object': objectValue,
            noDots: true,
          },
        });

        expect(overlay.items[0]).not.toHaveProperty('disabled');
        // The dropped key reads as unset, so the item whose truthy object value would have enabled
        // it stays disabled and the shared service is asked instead
        expect(overlay.items[1]).toMatchObject({ disabled: true });
        expect(contextKeysService.get).toHaveBeenCalledWith('ext.req.object');
        expect(logger.warn).toHaveBeenCalledTimes(1);
        const warning = String(vi.mocked(logger.warn).mock.calls[0][0]);
        expect(warning).toContain("'ext.req.object'");
        expect(warning).toContain("'noDots'");
        expect(warning).not.toContain("'ext.req.valid'");
        overlay.resolve(undefined);
        await promise;
      });

      it('warns about nothing when every request key is valid', async () => {
        const { promise, overlay } = await openMenu(twoKeyMenu, {
          contextKeys: { 'ext.req.valid': true, 'ext.req.object': 'text' },
        });

        expect(overlay.items[0]).not.toHaveProperty('disabled');
        expect(overlay.items[1]).not.toHaveProperty('disabled');
        expect(logger.warn).not.toHaveBeenCalled();
        overlay.resolve(undefined);
        await promise;
      });
    });

    it('dismissContextMenu resolves the open menu with undefined and runs no command', async () => {
      const { promise } = await openMenu(singleItemMenu({}));

      await overlayService.dismissContextMenu('opt-wv');

      await expect(promise).resolves.toBeUndefined();
      expect(getOverlays()).toEqual([]);
      expect(sendCommand).not.toHaveBeenCalled();
    });

    describe('dismissContextMenu while the menu is still being prepared', () => {
      function deferred<T>() {
        let settle!: (value: T) => void;
        const promise = new Promise<T>((resolve) => {
          settle = resolve;
        });
        return { promise, resolve: settle };
      }

      const readyMenu: Localized<WebViewMenu> = {
        includeDefaults: false,
        topMenu: undefined,
        contextMenu: {
          groups: { 'ext.group1': { order: 1 } },
          items: [
            { command: 'ext.cmd', group: 'ext.group1', label: 'Cmd', order: 1, localizeNotes: '' },
          ],
        },
      };

      it('cancels a request whose menu data is still pending', async () => {
        const menuData = deferred<Localized<WebViewMenu>>();
        mockGetWebViewMenu.mockReturnValueOnce(menuData.promise);
        const promise = overlayService.showContextMenu('ext.myWebView', 'pending-wv');

        await overlayService.dismissContextMenu('pending-wv');
        menuData.resolve(readyMenu);

        await expect(promise).resolves.toBeUndefined();
        expect(getOverlays()).toEqual([]);
        expect(sendCommand).not.toHaveBeenCalled();
      });

      it('cancels a request whose project lookup is still pending', async () => {
        const lookup = deferred<SavedWebViewDefinition | undefined>();
        vi.mocked(webViewService.getOpenWebViewDefinition).mockReturnValueOnce(lookup.promise);
        mockGetWebViewMenu.mockResolvedValue({
          ...readyMenu,
          contextMenu: singleItemMenu({ enabledWhen: 'ext.project.{projectId}.flag' }),
        });
        const promise = overlayService.showContextMenu('ext.myWebView', 'lookup-wv');
        await vi.waitFor(() => expect(webViewService.getOpenWebViewDefinition).toHaveBeenCalled());

        await overlayService.dismissContextMenu('lookup-wv');
        lookup.resolve({ id: 'lookup-wv', webViewType: 'ext.myWebView', projectId: 'proj1' });

        await expect(promise).resolves.toBeUndefined();
        expect(getOverlays()).toEqual([]);
        expect(sendCommand).not.toHaveBeenCalled();
      });

      it('does not affect a request that starts after the dismissal', async () => {
        await overlayService.dismissContextMenu('later-wv');

        const { promise, overlay } = await openMenu(singleItemMenu({}), undefined, 'later-wv');

        expect(overlay.items).toHaveLength(1);
        overlay.resolve(undefined);
        await promise;
      });

      it("does not cancel another web view's pending request", async () => {
        const menuData = deferred<Localized<WebViewMenu>>();
        mockGetWebViewMenu.mockReturnValueOnce(menuData.promise);
        const promise = overlayService.showContextMenu('ext.myWebView', 'wv-b');

        await overlayService.dismissContextMenu('wv-a');
        menuData.resolve(readyMenu);

        await vi.waitFor(() => expect(getOverlays()).toHaveLength(1));
        asContextMenuOverlay(getOverlays()[0]).resolve(undefined);
        await promise;
      });
    });

    it('dismissContextMenu is a no-op without an open menu', async () => {
      await expect(overlayService.dismissContextMenu('nobody')).resolves.toBeUndefined();
    });

    it("dismissContextMenu leaves another web view's menu open", async () => {
      const mine = await openMenu(singleItemMenu({}), undefined, 'wv-mine');
      resetDebounceState();
      const other = await openMenu(singleItemMenu({}), undefined, 'wv-other');

      await overlayService.dismissContextMenu('wv-mine');

      await expect(mine.promise).resolves.toBeUndefined();
      expect(getOverlayById(other.overlay.id)).toBeDefined();
      other.overlay.resolve(undefined);
      await other.promise;
    });
  });
});
