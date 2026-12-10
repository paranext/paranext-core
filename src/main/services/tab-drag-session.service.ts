/**
 * Wires the cross-window tab drag (`tab-drag-session.util.ts`) to Electron and the network: the two
 * requests a source window sends, the pointer and window geometry, the target windows' shards, the
 * move, the floating label, and the window events that end a drag.
 *
 * See `adr-cross-window-tab-drag-coordinated-by-main` in `Architecture-Decisions.md`.
 */

import {
  app,
  BrowserWindow,
  nativeTheme,
  screen,
  type Event as ElectronEvent,
  type Rectangle,
  type WebContentsDidStartNavigationEventParams,
} from 'electron';
import chroma from 'chroma-js';
import { getErrorMessage, newGuid } from 'platform-bible-utils';
import * as networkService from '@shared/services/network.service';
import { logger } from '@shared/services/logger.service';
import {
  ClientPoint,
  ScreenPoint,
  Size,
  TAB_DRAG_BEGIN_REQUEST_TYPE,
  TAB_DRAG_END_REQUEST_TYPE,
  TabDragBeginInfo,
  TabDragOutcome,
} from '@shared/models/tab-drag.model';
import {
  TabDragCancelReason,
  TabDragGhost,
  TabDragSessionController,
  TabDragStart,
} from '@main/services/tab-drag-session.util';
import {
  getFocusedWindowId,
  getTrackedWindows,
  getWindowById,
  getWindowIdsByFocusRecency,
  isWindowClosing,
  isWindowReady,
} from '@main/services/window-state.service';
import { getCachedInterfaceMode } from '@main/services/interface-mode-windows.service';
import { isPrimaryWindow } from '@main/services/window-layout-persistence.service';
import { getWebViewShard } from '@main/services/web-view-shard-index';
import { moveWebView } from '@main/services/web-view-move.util';
import { getCurrentThemeSync } from '@main/services/theme.service-host';

/** Size of the floating label, in DIP */
const GHOST_SIZE = { width: 220, height: 32 };
/** Where the floating label sits relative to the pointer, so it never covers the release point */
const GHOST_OFFSET = { x: 16, y: 16 };

/** Whether `point` lies within `bounds` */
function contains(bounds: Rectangle, point: ScreenPoint): boolean {
  return (
    point.x >= bounds.x &&
    point.x < bounds.x + bounds.width &&
    point.y >= bounds.y &&
    point.y < bounds.y + bounds.height
  );
}

/**
 * Whether a window can take part in a drag: on screen, not on its way out, and serving its shard. A
 * minimized or hidden window has bounds that still contain points it does not show.
 */
function isWindowDroppable(windowId: string, window: BrowserWindow): boolean {
  return (
    !window.isDestroyed() &&
    window.isVisible() &&
    !window.isMinimized() &&
    !isWindowClosing(windowId) &&
    isWindowReady(windowId)
  );
}

/**
 * The window of this app under `point`. Where several are, the most recently focused one wins:
 * Electron cannot say which window is on top, and the most recently focused window is the one most
 * likely to be. Windows never focused come after, oldest first.
 */
function findWindowAt(point: ScreenPoint): string | undefined {
  const tracked = getTrackedWindows();
  const recency = getWindowIdsByFocusRecency();
  const ordered = [
    ...recency.flatMap((id) => tracked.filter((window) => window.windowId === id)),
    ...tracked.filter((window) => !recency.includes(window.windowId)),
  ];
  return ordered.find(
    ({ windowId, window }) =>
      isWindowDroppable(windowId, window) && contains(window.getContentBounds(), point),
  )?.windowId;
}

/**
 * `point` in a window's document coordinates: relative to its content, and divided by its interface
 * scaling, which zooms its document (see `adr-interface-scaling-is-per-window-zoom`)
 */
function toClientPoint(windowId: string, point: ScreenPoint): ClientPoint | undefined {
  const window = getWindowById(windowId);
  if (!window) return undefined;
  const content = window.getContentBounds();
  const zoom = window.webContents.getZoomFactor() || 1;
  return { x: (point.x - content.x) / zoom, y: (point.y - content.y) / zoom };
}

/** Escape text for an HTML text node */
function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

type LabelColors = { background: string; text: string; border: string };

/** The label's colors when the theme's cannot be used: plain light or dark, from the OS setting */
function getOsLabelColors(): LabelColors {
  const isDark = nativeTheme.shouldUseDarkColors;
  return {
    background: isDark ? '#2b2b2b' : '#ffffff',
    text: isDark ? '#f0f0f0' : '#1a1a1a',
    border: isDark ? '#555' : '#c8c8c8',
  };
}

/**
 * The label's colors: the app theme's colors for a floating overlay (`popover`,
 * `popover-foreground`) and its `border`, read from the theme the main process holds.
 *
 * Converted to hex, both because the label's page receives them as inline style rather than as the
 * theme's CSS variables, and because a theme can come from an extension: a value that is not a
 * color never reaches the page. If any of the three is missing or not a color, all three fall back
 * to the OS's light or dark colors, so the label never mixes the two.
 *
 * The background is made opaque: it is also the label window's `backgroundColor`, which reads an
 * 8-digit hex as `#AARRGGBB` where CSS reads `#RRGGBBAA`.
 */
function getLabelColors(): LabelColors {
  try {
    const { cssVariables } = getCurrentThemeSync();
    const toHex = (name: string, opaque = false) => {
      const value = cssVariables[name];
      if (!value) throw new Error(`the theme has no '${name}' color`);
      return opaque ? chroma(value).alpha(1).hex() : chroma(value).hex();
    };
    return {
      background: toHex('popover', true),
      text: toHex('popover-foreground'),
      border: toHex('border'),
    };
  } catch (e) {
    logger.debug(`Tab drag label uses the OS's colors: ${getErrorMessage(e)}`);
    return getOsLabelColors();
  }
}

/**
 * The floating label that follows the pointer once it leaves the source window, showing the dragged
 * tab's title. rc-dock's own drag image cannot leave the window that draws it.
 *
 * A window of its own that can never take focus, never shows in the taskbar or the task switcher,
 * and lets the pointer pass through it, so it can never become the drop target or intercept the
 * release. Each drag gets a new one, and `dispose` removes it when the drag ends.
 */
function createGhost(): TabDragGhost & { setTitle(title: string): void } {
  let window: BrowserWindow | undefined;
  let title = '';
  /**
   * The title the label's page was last loaded with, so a pointer that leaves the source window
   * again within the same drag does not reload it
   */
  let renderedTitle: string | undefined;
  /** Settles when the label's current page has loaded, or failed to */
  let pageLoad: Promise<void> = Promise.resolve();
  /** Whether the drag wants the label on screen now */
  let isWanted = false;

  const ensureWindow = (): BrowserWindow => {
    if (window && !window.isDestroyed()) return window;
    window = new BrowserWindow({
      ...GHOST_SIZE,
      show: false,
      frame: false,
      focusable: false,
      skipTaskbar: true,
      resizable: false,
      movable: false,
      hasShadow: false,
      // What shows before the page has painted, if anything does
      backgroundColor: getLabelColors().background,
      // On Windows this makes it a tool window, which the task switcher leaves out
      ...(process.platform === 'win32' ? { type: 'toolbar' } : {}),
      // No DevTools: a dev build opens DevTools for every new window (`electron-debug` in
      // `main.ts`), and that DevTools window takes focus, which ends the drag as a blur of its
      // source window
      webPreferences: { javascript: false, sandbox: true, devTools: false },
    });
    window.setIgnoreMouseEvents(true);
    window.setAlwaysOnTop(true, 'screen-saver');
    // A new window has no page yet, whatever the last one showed
    renderedTitle = undefined;
    pageLoad = Promise.resolve();
    return window;
  };

  /** Load the title into the label. Never rejects: a failed load is logged */
  const render = async (ghostWindow: BrowserWindow) => {
    const colors = getLabelColors();
    // `dir="auto"` so a right-to-left title reads right to left; the title is in its own element
    // because `text-overflow` does not truncate text placed directly in a flex container
    const html = `<!doctype html><html><body style="margin:0;height:100vh;display:flex;align-items:center;padding:0 10px;box-sizing:border-box;font:13px system-ui,sans-serif;border-radius:6px;background:${colors.background};color:${colors.text};border:1px solid ${colors.border}"><span dir="auto" style="min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${escapeHtml(title)}</span></body></html>`;
    try {
      await ghostWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    } catch (e) {
      // Removing the label (the drag ended) aborts a load still in flight; only a load that fails
      // in the label still in use is worth a line
      if (!ghostWindow.isDestroyed() && ghostWindow === window)
        logger.debug(`Tab drag label did not load: ${getErrorMessage(e)}`);
    }
  };

  // Position and size together, every time. On Windows, `setPosition` alone on a display whose
  // scale factor differs from the primary's lets the window's size drift by the ratio of the two on
  // each call, so a label moved every 8 ms over such a display keeps growing
  const place = (ghostWindow: BrowserWindow, point: ScreenPoint) =>
    ghostWindow.setBounds({
      x: Math.round(point.x + GHOST_OFFSET.x),
      y: Math.round(point.y + GHOST_OFFSET.y),
      ...GHOST_SIZE,
    });

  // Shown only once its page has loaded, so it never appears empty, and only while still wanted
  const reveal = (ghostWindow: BrowserWindow) => {
    if (!isWanted || ghostWindow !== window || ghostWindow.isDestroyed()) return;
    ghostWindow.showInactive();
    // Above any always-on-top window another application raised since the last drag
    ghostWindow.moveTop();
  };

  return {
    setTitle(newTitle) {
      title = newTitle;
    },
    show(point) {
      isWanted = true;
      const ghostWindow = ensureWindow();
      place(ghostWindow, point);
      if (renderedTitle !== title) {
        renderedTitle = title;
        pageLoad = render(ghostWindow);
      }
      (async () => {
        await pageLoad;
        reveal(ghostWindow);
      })();
    },
    move(point) {
      if (window && !window.isDestroyed()) place(window, point);
    },
    hide() {
      isWanted = false;
      if (window && !window.isDestroyed()) window.hide();
    },
    dispose() {
      isWanted = false;
      if (window && !window.isDestroyed()) window.destroy();
      window = undefined;
      renderedTitle = undefined;
    },
  };
}

const ghost = createGhost();

const controller = new TabDragSessionController({
  getPointer: () => screen.getCursorScreenPoint(),
  findWindowAt,
  toClientPoint,
  targets: {
    dragOver: async (windowId, sessionId, point) =>
      (await getWebViewShard(windowId))?.tabDragOver(sessionId, point),
    dragLeave: async (windowId, sessionId) =>
      (await getWebViewShard(windowId))?.tabDragLeave(sessionId),
    resolveDrop: async (windowId, sessionId, point, pointerEventsSince, waitForPointerMs) => {
      const shard = await getWebViewShard(windowId);
      if (!shard) return { pointerArrived: false };
      return shard.resolveTabDrop(sessionId, point, pointerEventsSince, waitForPointerMs);
    },
  },
  // Both moves are the user's own act, so the window the tab lands in comes to the front
  moveToWindow: (webViewId, windowId, placement) =>
    moveWebView(webViewId, { kind: 'window', windowId, placement }, true),
  moveToNewWindow: (webViewId, placement) =>
    moveWebView(webViewId, { kind: 'new', placement }, true),
  ghost,
  now: () => Date.now(),
  newSessionId: () => newGuid(),
  log: logger,
});

/** Undoes the window event listeners the tracked drag attached to its source window */
let detachSourceListeners: (() => void) | undefined;

/** Remove the listeners the tracked drag attached to its source window, if it has any */
function detachFromSourceWindow(): void {
  detachSourceListeners?.();
  detachSourceListeners = undefined;
}

function cancel(reason: TabDragCancelReason): void {
  detachFromSourceWindow();
  controller.cancel(reason);
}

/** End the drag when its source window stops being a place a drag can come from */
function attachSourceListeners(window: BrowserWindow): () => void {
  const { webContents } = window;
  // Windows never delivers the release to a window that lost focus mid-drag (Alt+Tab), so a blur
  // has to end the drag; without this it would be tracked until the watchdog
  const onBlur = () => cancel('source-window-blurred');
  const onDestroyed = () => cancel('source-window-closed');
  const onGone = () => cancel('source-window-crashed');
  const onNavigation = (details: ElectronEvent<WebContentsDidStartNavigationEventParams>) => {
    if (details.isMainFrame && !details.isSameDocument) cancel('source-window-reloaded');
  };
  window.on('blur', onBlur);
  webContents.on('destroyed', onDestroyed);
  webContents.on('render-process-gone', onGone);
  webContents.on('did-start-navigation', onNavigation);
  return () => {
    if (window.isDestroyed()) return;
    window.off('blur', onBlur);
    webContents.off('destroyed', onDestroyed);
    webContents.off('render-process-gone', onGone);
    webContents.off('did-start-navigation', onNavigation);
  };
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isPoint(value: unknown): value is ClientPoint {
  return (
    typeof value === 'object' &&
    !!value &&
    'x' in value &&
    'y' in value &&
    isFiniteNumber(value.x) &&
    isFiniteNumber(value.y)
  );
}

function isSize(value: unknown): value is { width: number; height: number } {
  return (
    typeof value === 'object' &&
    !!value &&
    'width' in value &&
    'height' in value &&
    isFiniteNumber(value.width) &&
    isFiniteNumber(value.height) &&
    value.width >= 0 &&
    value.height >= 0
  );
}

/**
 * Why a begin request is not tracked, or `undefined` to track it. Reachable from any renderer, so
 * nothing in it is trusted: the window has to exist, be focused (it is the window the user is
 * dragging in), and not be closing.
 */
function getBeginRefusal(info: TabDragBeginInfo): string | undefined {
  if (getCachedInterfaceMode() !== 'power') return 'tabs move between windows only in Power mode';
  if (
    typeof info !== 'object' ||
    !info ||
    typeof info.sourceWindowId !== 'string' ||
    typeof info.webViewId !== 'string' ||
    !info.webViewId ||
    typeof info.tabTitle !== 'string' ||
    typeof info.isOnlyTabInWindow !== 'boolean' ||
    !isSize(info.tabGroupSize) ||
    !isPoint(info.grabOffset) ||
    !isPoint(info.dockOffset) ||
    !isSize(info.dockChrome)
  )
    return 'the request is malformed';
  const window = getWindowById(info.sourceWindowId);
  if (!window) return `window ${info.sourceWindowId} does not exist`;
  if (isWindowClosing(info.sourceWindowId)) return `window ${info.sourceWindowId} is closing`;
  if (getFocusedWindowId() !== info.sourceWindowId)
    return `window ${info.sourceWindowId} is not the focused window`;
  return undefined;
}

/** A point in CSS px of the source window, in DIP */
function pointToDip(point: ClientPoint, zoom: number): ClientPoint {
  return { x: point.x * zoom, y: point.y * zoom };
}

/** A size in CSS px of the source window, in DIP */
function sizeToDip(size: Size, zoom: number): Size {
  return { width: size.width * zoom, height: size.height * zoom };
}

async function handleBegin(info: TabDragBeginInfo): Promise<{ sessionId: string } | undefined> {
  const refusal = getBeginRefusal(info);
  if (refusal) {
    logger.debug(`Not tracking a tab drag: ${refusal}`);
    return undefined;
  }
  const window = getWindowById(info.sourceWindowId);
  if (!window) return undefined;
  const zoom = window.webContents.getZoomFactor() || 1;
  const start: TabDragStart = {
    sourceWindowId: info.sourceWindowId,
    webViewId: info.webViewId,
    // Decided as the window-emptiness handler decides it: the primary window docks Home when
    // emptied, any other window closes. Whether this is the primary is the main process's own
    // knowledge; only the tab count has to come from the window
    wouldCloseSourceWindow: info.isOnlyTabInWindow && !isPrimaryWindow(info.sourceWindowId),
    tabGroupSize: sizeToDip(info.tabGroupSize, zoom),
    grabOffset: pointToDip(info.grabOffset, zoom),
    dockOffset: pointToDip(info.dockOffset, zoom),
    dockChrome: sizeToDip(info.dockChrome, zoom),
  };
  const sessionId = controller.begin(start);
  if (!sessionId) return undefined;
  ghost.setTitle(info.tabTitle);
  // A drag the controller ended on its own (the watchdog) leaves its listeners behind until here
  detachFromSourceWindow();
  detachSourceListeners = attachSourceListeners(window);
  return { sessionId };
}

async function handleEnd(
  sessionId: string,
  outcome: TabDragOutcome,
  releasedInSourceWindow: unknown,
): Promise<void> {
  if (typeof sessionId !== 'string' || (outcome !== 'released' && outcome !== 'cancelled')) return;
  if (controller.current?.sessionId !== sessionId) return;
  detachFromSourceWindow();
  // Optional: anything but a boolean counts as not sent, and the pointer decides alone
  await controller.end(
    sessionId,
    outcome,
    typeof releasedInSourceWindow === 'boolean' ? releasedInSourceWindow : undefined,
  );
}

/**
 * A window closed: a drag from it, or over it, ends. Called from the window's `closed` handler in
 * `main.ts`.
 */
export function handleTabDragWindowClosed(windowId: string): void {
  if (controller.current?.sourceWindowId === windowId) detachFromSourceWindow();
  controller.handleWindowClosed(windowId);
}

/**
 * Register the two requests a source window sends. Call during main-process startup, before any
 * window is created. Only a window's renderer may call them: `request-access.data.ts` restricts
 * them, whatever a registration declares.
 */
export async function startTabDragSessionService(): Promise<void> {
  app.on('will-quit', () => ghost.dispose());
  await Promise.all([
    networkService.registerRequestHandler(
      TAB_DRAG_BEGIN_REQUEST_TYPE,
      async (...args) => handleBegin(args[0]),
      {
        method: {
          // Internal plumbing between a window's renderer and the main process, but a registered
          // name in the OpenRPC document. Experimental: the cross-window drag is new and its
          // shape is still moving.
          'x-experimental': true,
          summary:
            'A tab started being dragged in a window: track it, in case it leaves the window',
          params: [
            {
              name: 'info',
              required: true,
              summary: 'The source window, the dragged web view, and the geometry of its tab group',
              schema: { type: 'object' },
            },
          ],
          result: {
            name: 'return value',
            summary: 'The drag session id, or nothing when this drag is not tracked',
            schema: {
              oneOf: [
                {
                  type: 'object',
                  properties: { sessionId: { type: 'string' } },
                  required: ['sessionId'],
                },
                { type: 'null' },
              ],
            },
          },
        },
      },
    ),
    networkService.registerRequestHandler(
      TAB_DRAG_END_REQUEST_TYPE,
      async (...args) => handleEnd(args[0], args[1], args[2]),
      {
        method: {
          'x-experimental': true,
          summary: 'A tracked tab drag ended: drop or tear off the tab, or do nothing if cancelled',
          params: [
            {
              name: 'sessionId',
              required: true,
              summary: 'The drag session id the begin request returned',
              schema: { type: 'string' },
            },
            {
              name: 'outcome',
              required: true,
              summary: 'Whether the tab was released or the drag was cancelled',
              schema: { type: 'string', enum: ['released', 'cancelled'] },
            },
            {
              name: 'releasedInSourceWindow',
              required: false,
              summary:
                "Whether the release that ended the drag was inside the source window's page " +
                'viewport, as the source window saw it. Left out for a cancelled drag, and for a ' +
                'release the source window did not see; such a release is decided from the ' +
                'pointer read when this request arrives',
              schema: { type: 'boolean' },
            },
          ],
          result: { name: 'return value', schema: { type: 'null' } },
        },
      },
    ),
  ]);
}
