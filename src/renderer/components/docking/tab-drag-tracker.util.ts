import DockLayout, { addDragStateListener, DragState, removeDragStateListener } from 'rc-dock';
import { Filter } from 'rc-dock/lib/Algorithm';
import { getErrorMessage } from 'platform-bible-utils';
import { TabDragBeginInfo, TabDragOutcome, ClientPoint } from '@shared/models/tab-drag.model';
import { TAB_TYPE_WEBVIEW } from '@shared/models/docking-framework.model';
import {
  isTab,
  RCDockTabInfo,
} from '@renderer/components/docking/docking-framework-internal.model';

/** What the tracker needs from its window, so tests can stand in for each */
export type TabDragTrackerOptions = {
  /** The document the dock is in */
  document: Document;
  /** This window's rc-dock instance */
  getDock: () => DockLayout | undefined;
  /** This window's platform id */
  getWindowId: () => string | undefined;
  /** Tell the main process a tab started being dragged; answers its session id, if it tracks it */
  sendBegin: (info: TabDragBeginInfo) => Promise<{ sessionId: string } | undefined>;
  /**
   * Tell the main process the drag ended. For a released drag whose release the tracker saw, also
   * whether that release was inside this page's viewport; left out for a cancelled drag, and for a
   * release the tracker did not see
   */
  sendEnd: (
    sessionId: string,
    outcome: TabDragOutcome,
    releasedInSourceWindow?: boolean,
  ) => Promise<void>;
  /** Report a request that failed; the drag inside this window is not affected */
  onError: (message: string) => void;
};

type TrackedDrag = {
  begin: Promise<{ sessionId: string } | undefined>;
  wasEscapePressed: boolean;
  /** Whether the release that ended the drag was inside this page's viewport, once seen */
  releasedInSourceWindow?: boolean;
};

/** The rect of a dock element, by rc-dock's `data-dockid`, or `undefined` if it is not rendered */
function getDockElementRect(document: Document, dockId: string): DOMRect | undefined {
  // Compared rather than put in a selector: a tab group id is not guaranteed to be selector-safe
  return [...document.querySelectorAll('.dock-panel')]
    .find((panel) => panel.getAttribute('data-dockid') === dockId)
    ?.getBoundingClientRect();
}

/** Whether the dock holds any tab but `tabId`, floating tabs included */
function hasOtherTabs(dock: DockLayout, tabId: string): boolean {
  return !!dock.find((item) => isTab(item) && item.id !== tabId, Filter.AnyTab);
}

/**
 * The source-window half of a tab drag that may leave its window: tell the main process when a
 * web-view tab starts being dragged in this window, and how the drag ended.
 *
 * Only a single web-view tab is tracked: a whole tab group dragged by its tab bar, or a floating
 * tab group rc-dock drags as a group, carries no tab in rc-dock's drag data and is left to rc-dock
 * alone. Everything inside this window stays rc-dock's: the main process acts only on a release
 * outside it.
 *
 * Rc-dock reports a drag's start and its end (drop, release over nothing, or Escape) through its
 * drag-state listeners, but not which of them ended it. Escape is the one that must not move the
 * tab, so the tracker watches for it itself while a drag is tracked. Escape reaches it only while
 * this document has keyboard focus: pressing a tab header to drag it moves focus out of a web view
 * into this document, so the key arrives here in practice.
 *
 * The tracker also records where the release was, from the `mouseup` or `touchend` rc-dock ends the
 * drag on, and tells the main process whether it was inside this page's viewport. By the time the
 * end request arrives, the pointer may have crossed the window's edge since the release. DevTools
 * docked in this window are outside the viewport, so a release over them counts as a release
 * outside the window, which can tear the tab off. Accepted: DevTools are a developer tool, and that
 * release does land outside the page.
 *
 * See `adr-cross-window-tab-drag-coordinated-by-main` in `Architecture-Decisions.md`.
 *
 * @returns Stops tracking
 */
export function installTabDragTracker(options: TabDragTrackerOptions): () => void {
  const { document } = options;
  /**
   * Where the primary button, pen or finger last went down, which is where the pointer holds the
   * dragged tab. `pointerdown` rather than `mousedown`: rc-dock starts a touch drag from
   * `touchstart`, which fires no `mousedown` first
   */
  let lastPointerDown: ClientPoint | undefined;
  let tracked: TrackedDrag | undefined;
  /** A drag rc-dock has ended whose outcome is not read yet: the event that ended it may be Escape */
  let ending: TrackedDrag | undefined;

  const onPointerDown = (event: MouseEvent) => {
    if (event.button === 0) lastPointerDown = { x: event.clientX, y: event.clientY };
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const drag = tracked ?? ending;
    if (drag && event.key === 'Escape') drag.wasEscapePressed = true;
  };
  // The events rc-dock ends a drag on, and this document gets them even when the release is
  // outside the window. Their position and the viewport's size are both in this document's CSS px,
  // so interface scaling does not change the answer
  const onRelease = (event: MouseEvent | TouchEvent) => {
    const drag = tracked ?? ending;
    const view = document.defaultView;
    if (!drag || !view || drag.releasedInSourceWindow !== undefined) return;
    const at = 'changedTouches' in event ? event.changedTouches[0] : event;
    if (!at) return;
    drag.releasedInSourceWindow =
      at.clientX >= 0 &&
      at.clientX < view.innerWidth &&
      at.clientY >= 0 &&
      at.clientY < view.innerHeight;
  };

  const start = () => {
    const dock = options.getDock();
    const windowId = options.getWindowId();
    if (!dock || !windowId) return;
    const tab = DragState.getData('tab', dock.getDockId());
    if (!isTab(tab)) return;
    // Tabs in this dock are the `RCDockTabInfo` the dock component builds
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    const tabInfo = tab as RCDockTabInfo;
    const webViewId = tab.id;
    if (tabInfo.tabType !== TAB_TYPE_WEBVIEW || !tab.parent?.id || !webViewId) return;

    const tabGroupRect = getDockElementRect(document, tab.parent.id);
    const dockRect = dock.getRootElement()?.getBoundingClientRect();
    if (!tabGroupRect || !dockRect) return;
    const view = document.defaultView;
    const grabbedAt = lastPointerDown ?? { x: tabGroupRect.left, y: tabGroupRect.top };
    // rc-dock clones the tab header into its drag image before it calls drag-state listeners, so
    // its visible title element holds the title exactly as the user sees it, localized. Only that
    // element: the header also holds hidden copies of the title for measuring.
    const shownTitle = document
      .querySelector('body > .dragging-layer .platform-tab-title-text')
      ?.textContent?.trim();

    tracked = {
      wasEscapePressed: false,
      begin: options
        .sendBegin({
          sourceWindowId: windowId,
          webViewId,
          tabTitle: shownTitle || (typeof tabInfo.tabTitle === 'string' ? tabInfo.tabTitle : ''),
          isOnlyTabInWindow: !hasOtherTabs(dock, webViewId),
          tabGroupSize: { width: tabGroupRect.width, height: tabGroupRect.height },
          grabOffset: { x: grabbedAt.x - tabGroupRect.left, y: grabbedAt.y - tabGroupRect.top },
          dockOffset: { x: dockRect.left, y: dockRect.top },
          dockChrome: {
            width: (view?.innerWidth ?? dockRect.width) - dockRect.width,
            height: (view?.innerHeight ?? dockRect.height) - dockRect.height,
          },
        })
        .catch((e) => {
          options.onError(
            `Could not tell the main process a tab drag began: ${getErrorMessage(e)}`,
          );
          return undefined;
        }),
    };
  };

  const end = () => {
    const drag = tracked;
    tracked = undefined;
    if (!drag) return;
    ending = drag;
    // After every listener of the event that ended the drag has run, so an Escape keydown that rc-dock
    // handled before this tracker's own listener saw it is still counted
    setTimeout(async () => {
      if (ending === drag) ending = undefined;
      const session = await drag.begin;
      if (!session) return;
      const outcome: TabDragOutcome = drag.wasEscapePressed ? 'cancelled' : 'released';
      // Read here rather than when rc-dock ended the drag: its `mouseup` listener and this
      // tracker's can run in either order
      const { releasedInSourceWindow } = drag;
      try {
        if (outcome === 'released' && releasedInSourceWindow !== undefined)
          await options.sendEnd(session.sessionId, outcome, releasedInSourceWindow);
        else await options.sendEnd(session.sessionId, outcome);
      } catch (e) {
        options.onError(`Could not tell the main process a tab drag ended: ${getErrorMessage(e)}`);
      }
    });
  };

  const onDragStateChange = (scope: unknown) => {
    if (scope) start();
    else end();
  };

  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('keydown', onKeyDown, true);
  document.addEventListener('mouseup', onRelease, true);
  document.addEventListener('touchend', onRelease, true);
  addDragStateListener(onDragStateChange);
  return () => {
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('keydown', onKeyDown, true);
    document.removeEventListener('mouseup', onRelease, true);
    document.removeEventListener('touchend', onRelease, true);
    removeDragStateListener(onDragStateChange);
  };
}
