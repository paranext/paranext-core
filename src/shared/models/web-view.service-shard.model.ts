/**
 * What a window's WebView service shard answers beyond the public WebView service.
 *
 * The public {@link WebViewServiceType} is emitted into `papi.d.ts`, so anything added there becomes
 * extension-facing API. These methods are not that: they exist so the main process's routers can
 * drive one window's dock layout. The shard registers under this extended type and the router
 * resolves it, while the router object it publishes under the generic name stays typed as the
 * public service — so the public surface is byte-identical.
 *
 * See `.context/standards/Architecture.md` § "Service router and service shard".
 */

import { Layout } from '@shared/models/docking-framework.model';
import {
  ContentZoomAreaId,
  OpenWebViewOptions,
  SavedWebViewDefinition,
  WebViewId,
  WebViewType,
} from '@shared/models/web-view.model';
import { WebViewServiceType } from '@shared/services/web-view.service-model';
import { SerializedVerseRef } from '@sillsdev/scripture';
import { ClientPoint, TabDropPlacement, TabDropResolution } from '@shared/models/tab-drag.model';

/**
 * The WebView service as one window serves it: everything public, plus what only that window can do
 * to its own dock layout.
 *
 * @experimental
 */
export interface WebViewServiceShard extends WebViewServiceType {
  /**
   * The public open, plus the one thing only the process that created this window knows.
   *
   * Redeclared here rather than widened on {@link WebViewServiceType}: the public signature is what
   * reaches `papi.d.ts`, and an extension has no use for this parameter — it describes the window
   * the platform is opening into, not the web view being opened. An extra optional parameter is
   * assignable to the public shape, so the extension-facing surface is unchanged.
   *
   * @param webViewType See {@link WebViewServiceType.openWebView}
   * @param layout See {@link WebViewServiceType.openWebView}
   * @param options See {@link WebViewServiceType.openWebView}
   * @param activateWithoutDocumentFocus Dock the web view and make its tab active, but leave
   *   document focus alone. Focusing the new tab focuses its iframe, and a `focus()` inside a
   *   window that does not hold OS focus sets that document's active element without activating the
   *   window — latently, until the window is next activated — so it would still claim the caret for
   *   a window that was deliberately opened in the background, or for one about to be raised, ahead
   *   of whichever tab the raise is actually meant to show. Passed by the main process both when it
   *   created this window without activating it and the user has not activated it since, and when
   *   it is about to raise this window across windows (its own OS-level `focusWindow` call happens
   *   after this returns, so document focus would otherwise be requested too early)
   * @experimental
   */
  openWebView: (
    webViewType: WebViewType,
    layout?: Layout,
    options?: OpenWebViewOptions,
    activateWithoutDocumentFocus?: boolean,
  ) => Promise<WebViewId | undefined>;

  /**
   * Whether this window's dock holds the tab or tab group with the given ID.
   *
   * The router asks each window this to send an open whose layout names a tab or tab group to the
   * window that has it. Every kind of tab counts, so an id belonging to something that is not a
   * WebView is answered too.
   *
   * @param tabOrTabGroupId ID of the tab or tab group to look for
   * @returns `true` if this window's dock holds it, `false` otherwise
   * @experimental
   */
  dockContainsTab(tabOrTabGroupId: string): Promise<boolean>;

  /**
   * Whether anything has been docked in this window since it last reported its dock empty.
   *
   * An emptiness report describes a moment that has already passed by the time the main process
   * acts on it — a routed open or a move's adopt can land in the window while the report is in
   * flight. This is what the decision to close such a window is re-checked against, and what keeps
   * a window created to receive routed content from being cleaned up after the content arrived.
   *
   * @returns `true` if content reached this window's dock since its last emptiness report (or since
   *   the window started, if it has never reported one)
   * @experimental
   */
  hasContentArrivedSinceEmptyReport(): Promise<boolean>;

  /**
   * Open a Settings tab in this window, optionally limited to a project.
   *
   * The project is passed in rather than looked up here: the router already read the owning web
   * view's definition while finding this window, and a second lookup would be another cross-process
   * round trip that can come back with something different.
   *
   * @param projectIdToLimitSettings Project whose settings to show, or nothing for user settings
   * @experimental
   */
  openSettingsTab(projectIdToLimitSettings?: string): Promise<Layout | undefined>;

  /**
   * Zoom one area of a web view in this window by `deltaSteps` (+1 in, −1 out). With no id, the
   * window's last focused tab is the target; with no area, the pane's active area (the one last
   * clicked or focused).
   *
   * @experimental This method is unstable and may change or disappear without notice
   */
  adjustContentZoom(
    webViewId: WebViewId | undefined,
    deltaSteps: number,
    areaId?: ContentZoomAreaId,
  ): Promise<void>;

  /**
   * Return one area of a web view to the Settings default. With no id, the window's last focused
   * tab is the target; with no area, the pane's active area.
   *
   * @experimental This method is unstable and may change or disappear without notice
   */
  resetContentZoom(webViewId: WebViewId | undefined, areaId?: ContentZoomAreaId): Promise<void>;

  /**
   * Point a web view that carries its own independent reference at a new one.
   *
   * Only the window holding the web view can write this — the definition lives in its dock layout.
   *
   * @param webViewId Web view whose detached reference to set
   * @param scrRef Reference to move it to
   * @returns Whether the definition was updated
   * @experimental
   */
  setDetachedScrRef(webViewId: WebViewId, scrRef: SerializedVerseRef): Promise<boolean>;

  /**
   * Capture a web view's definition — carrying the live `useWebViewState` state the definition
   * already holds — and close its tab through the normal close lifecycle. The move primitive's
   * source half: closing first is what lets a one-instance web view be opened in a target window at
   * all, since reuse logic would find and raise the still-open source instead.
   *
   * Waits for a layout load in flight before reading the dock, so a load that drops this web view
   * leaves nothing to capture rather than letting the tab be removed and then restored underneath
   * the move.
   *
   * @param webViewId Web view to capture and close
   * @returns The captured definition, or `undefined` if this window does not hold the web view
   * @throws If `webViewId` is not a non-empty string. Reachable from any process, so it checks
   *   rather than trusts
   * @experimental
   */
  captureAndCloseWebView(webViewId: WebViewId): Promise<SavedWebViewDefinition | undefined>;

  /**
   * Open a web view in this window from a definition captured elsewhere. The move primitive's
   * target half: seeds the captured `useWebViewState` state into this window's storage before the
   * provider runs, then opens through the normal open lifecycle (open event, fresh controller).
   *
   * The seed is undone if the open does not complete — whether the provider throws or declines — so
   * an adopt that fails leaves no state behind under an id this window does not hold.
   *
   * @param savedWebViewDefinition Captured definition to open from
   * @param activateWithoutDocumentFocus Dock the adopted web view and make its tab active, but
   *   leave document focus alone. Focusing the new tab focuses its iframe, and a `focus()` inside a
   *   window that does not hold OS focus sets that document's active element without activating the
   *   window — latently, until the window is next activated — so it would still claim the caret for
   *   a window the move deliberately created in the background. Passed by the main process when it
   *   created this window without activating it and the user has not activated it since
   * @param placement Where a tab dropped into this window from another one lands. Without it the
   *   web view opens where a move from the tab menu puts it. A placement whose tab group is no
   *   longer in this window is logged and the web view opens there instead. A placement that cannot
   *   be applied once the web view has opened (its neighbor tab has gone, say) is logged, leaves
   *   the tab in the tab group it opened into, and still returns the web view's id
   * @returns Id of the web view this window now holds, or `undefined` if the provider declined
   * @throws If the definition does not carry a non-empty `id` and `webViewType`, or if `state` is
   *   present and is not a plain serializable object. Reachable from any process, so it checks
   *   rather than trusts — and checks before the seed, since the seed persists immediately
   * @throws If this window's close has already been decided, at arrival and again after the layout
   *   wait
   * @experimental
   */
  adoptWebView(
    savedWebViewDefinition: SavedWebViewDefinition,
    activateWithoutDocumentFocus?: boolean,
    placement?: TabDropPlacement,
  ): Promise<WebViewId | undefined>;

  /**
   * A tab being dragged from another window is over this one. Called repeatedly while the pointer
   * moves over this window; the main process keeps at most one call in flight per window, so a call
   * describes the newest point it had when it was sent.
   *
   * Shows where the tab would land without taking focus: this window stays in the background until
   * the drop raises it.
   *
   * @param sessionId The drag session, as the main process named it
   * @param point Where the pointer is, in this window's document coordinates
   * @experimental
   */
  tabDragOver(sessionId: string, point: ClientPoint): Promise<void>;

  /**
   * The dragged tab left this window, or the drag ended without dropping here. Removes whatever
   * {@link WebViewServiceShard.tabDragOver} showed. Safe to call for a session this window never
   * saw.
   *
   * @param sessionId The drag session, as the main process named it
   * @experimental
   */
  tabDragLeave(sessionId: string): Promise<void>;

  /**
   * The dragged tab was released over this window: say where it lands, and whether the pointer
   * really reached this window. Computed from this window's dock as it is now, not from the last
   * {@link WebViewServiceShard.tabDragOver}, so a layout that changed during the drag cannot produce
   * a stale placement. Ends the session in this window the way `tabDragLeave` does.
   *
   * Whether the pointer reached this window is read from the OS pointer events this window received
   * since `pointerEventsSince`, which the main process sets to when the drag began. While the
   * source window holds the pointer during the drag, no pointer event reaches any other window, so
   * any event since the drag began is the OS handing the pointer, at the release, to whichever
   * window is on top at that point — however its timestamp compares with the main process's own
   * record of the release, and including one that arrived before this call. That the source holds
   * the pointer was measured on Windows and X11 with a mouse; macOS, and pen or touch input, are
   * unverified.
   *
   * @param sessionId The drag session, as the main process named it
   * @param point Where the tab was released, in this window's document coordinates
   * @param pointerEventsSince When the drag began, in epoch ms (`Date.now()`); both processes read
   *   the same system clock
   * @param waitForPointerMs How long to wait for the OS pointer event before answering that none
   *   came
   * @experimental
   */
  resolveTabDrop(
    sessionId: string,
    point: ClientPoint,
    pointerEventsSince: number,
    waitForPointerMs: number,
  ): Promise<TabDropResolution>;
}
