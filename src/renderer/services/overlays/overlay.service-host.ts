/**
 * Overlay service host - renderer-only service that manages overlay lifecycle. Handles context
 * menus, tab menus, modal dialogs, and popovers rendered outside iframe boundaries.
 *
 * Includes:
 *
 * - Leading-edge debounce with 50ms trailing cooldown per overlay type
 * - WebView visibility checks (context menus/popovers only; modals exempt)
 * - Focus save/restore via window service getFocus/setFocus
 * - Aria-live announcements for cross-iframe screen reader accessibility
 * - Auto-dismiss on scroll, tab change, and window blur (context menus/popovers)
 * - Auto-dismiss on any mouse-down or Escape anywhere in the app window, including inside WebView
 *   iframes, via the main process's app-window input event
 */

import {
  AppWindowInputEvent,
  EVENT_NAME_ON_DID_APP_WINDOW_INPUT,
  FocusSubject,
} from '@shared/services/window.service-model';
import { getNetworkEvent } from '@shared/services/network.service';
import { menuDataService } from '@shared/services/menu-data.service';
import { windowService } from '@shared/services/window.service';
import { localizationService } from '@shared/services/localization.service';
import { logger } from '@shared/services/logger.service';
import { sendCommand } from '@shared/services/command.service';
import {
  ContextKeyValue,
  formatReplacementString,
  isLocalizeKey,
  getErrorMessage,
  isPlatformError,
  isValidContextKey,
  isValidContextKeyValue,
  LocalizeKey,
  newGuid,
  newPlatformError,
  createMenuTemplateVars,
  getTemplateVarNames,
  ReferencedItem,
  ABORTED,
  FAILED_PRECONDITION,
  RESOURCE_EXHAUSTED,
} from 'platform-bible-utils';
import type {
  LanguageStrings,
  Localized,
  MenuItemContainingCommand,
  MultiColumnMenu,
  PlatformError,
  SingleColumnMenu,
} from 'platform-bible-utils';
import { contextKeysService } from '@shared/services/context-keys.service';
import { evaluateMenuRecordingReads } from '@shared/utils/evaluate-menu-recording-reads.util';
import { collectContextMenuKeys } from '@renderer/components/overlays/overlay-context-menu-localization.util';
import { getWebViewIframe } from '@renderer/components/web-view-iframe.util';
import { webViewService } from '@shared/services/web-view.service';
import { isRunningInWebView, shouldSuppressFocusReturn } from 'platform-bible-react';
import type { ReactElement } from 'react';
import {
  CommandPaletteItem,
  CommandPaletteRequest,
  IOverlayService,
  OverlayEntry,
  PopoverContent,
  PopoverRequest,
  TabMenuOverlayOptions,
  ShowContextMenuOptions,
} from './overlay.service-model';
import { filterPaletteItems, getPaletteFilterMode } from './overlay-palette-filter.util';
import { convertContributionToContextMenuItems } from './overlay-menu-converter';
import {
  validateCommandPaletteRequest,
  validateContextMenuItems,
  validatePopoverRequest,
  validateTabMenu,
} from './overlay-validation';
import {
  addOverlay,
  resolveAndRemoveOverlay,
  rejectAndRemoveOverlay,
  getOverlaysByWebView,
  getOverlays,
  getOverlayById,
  getTopmostOverlay,
  updateOverlayContent,
  updateContextMenuItems,
  updateCommandPaletteState,
} from './overlay-store';
import { translateCoordinates, clampToViewport, isWebViewVisible } from './overlay-coordinates';
import {
  markOverlayFocusReturnIfFocusInside,
  resetOverlayFocusReturnMarks,
  takeOverlayFocusReturnMark,
} from './overlay-focus-return.util';
import { isWindowBlurPress } from './window-blur-press.util';

// ── Debounce ──

/**
 * Debounce cooldown in ms. First request goes through immediately; subsequent within window are
 * dropped.
 */
const DEBOUNCE_COOLDOWN_MS = 50;

/**
 * Grace period after creating an overlay during which auto-dismiss listeners (focus changes, window
 * blur) will not dismiss it. This prevents the race condition where right-clicking a webview that
 * doesn't have focus causes focus changes that immediately dismiss the just-created context menu.
 */
const OVERLAY_CREATION_GRACE_MS = 300;

/**
 * When the most recent overlay was created, in `performance.now()` time. Every interval this module
 * measures (the creation grace, the request cooldown, the pointer-down correlation) is read from
 * `performance.now()` rather than `Date.now()`: the wall clock can step backwards (a time sync, a
 * resumed virtual machine), and a negative interval would read as "just now", silently dropping
 * every request until the clock caught up.
 */
let lastOverlayCreatedAt = Number.NEGATIVE_INFINITY;

/** ID of the most recently created overlay, paired with {@link lastOverlayCreatedAt} */
let lastOverlayCreatedId: string | undefined;

/** Records an overlay creation for the auto-dismiss listeners' grace period */
function noteOverlayCreated(overlayId: string): void {
  lastOverlayCreatedAt = performance.now();
  lastOverlayCreatedId = overlayId;
}

/** Whether an overlay was created too recently for an auto-dismiss listener to act on it */
function isWithinOverlayCreationGrace(): boolean {
  return performance.now() - lastOverlayCreatedAt < OVERLAY_CREATION_GRACE_MS;
}

/**
 * Selector matching every parent-document element that is overlay CONTENT: the overlay host's
 * portal container plus popovers and command palettes, which render through Radix portals directly
 * under `document.body` when they are anchored, outside the host div. Kept in one constant so the
 * focus-change and app-window-input listeners cannot drift apart on what counts as interacting with
 * an overlay rather than clicking away from it.
 *
 * The scroll listener deliberately keeps its own, narrower selector: it asks whether the scroll
 * happened inside content that is itself scrollable (a popover, a command palette list or a tab
 * menu), not whether the event touched an overlay, and widening it to the host container would
 * change which scrolls dismiss a context menu.
 */
const OVERLAY_CONTENT_SELECTOR =
  '[data-overlay-host], [data-overlay-popover], [data-overlay-command-palette], [data-radix-popper-content-wrapper]';

/** Tracks the last invocation time (monotonic, `performance.now()`) per overlay type per webViewId */
const lastInvocationTime = new Map<string, number>();

/**
 * Returns true if the request should proceed (leading-edge). Returns false if still within the
 * cooldown window from the last request of the same type from the same webView.
 */
function debounceCheck(overlayType: string, webViewId: string): boolean {
  const key = `${webViewId}:${overlayType}`;
  const now = performance.now();
  const lastTime = lastInvocationTime.get(key);

  if (lastTime !== undefined && now - lastTime < DEBOUNCE_COOLDOWN_MS) {
    return false;
  }

  lastInvocationTime.set(key, now);
  return true;
}

/** Resets debounce tracking state. Exported for use in tests only. @internal */
export function resetDebounceState(): void {
  lastInvocationTime.clear();
}

/**
 * Monotonic sequence over every `showCommandPalette` request, all webViews. Paired with
 * {@link latestCommandPaletteRequestSeqByWebView} so a request that awaited item localization can
 * tell "a newer request arrived while this one was localizing" apart from "this request is still
 * the one the user asked for" — stored-entry creation order cannot, because overlapped requests add
 * in localization-COMPLETION order, not arrival order.
 */
let commandPaletteRequestCounter = 0;

/** The {@link commandPaletteRequestCounter} value of each webView's latest palette request. */
const latestCommandPaletteRequestSeqByWebView = new Map<string, number>();

// ── Focus Save/Restore ──

/** What the overlay service remembers about an overlay in order to return focus when it closes. */
interface FocusRecord {
  /** Id of the web view (or service) that requested the overlay */
  requesterId: string;
  /** Whether the overlay is a modal dialog, which returns focus whenever it is answered */
  isModal: boolean;
  /** The window service's focus subject when the overlay opened; set once `getFocus` answers */
  subject?: FocusSubject;
}

/** Focus records per overlay ID, created synchronously when the overlay opens */
const focusRecords = new Map<string, FocusRecord>();

/**
 * Id of the tab or web view the window service most recently reported as focused. Kept when focus
 * moves outside every tab (into a modal dialog, say), so a modal dialog that the dialog service
 * opened can return to the tab the user was in. A web view's tab id equals its web view id.
 */
let lastFocusedTabId: string | undefined;

/**
 * Starts the focus record for an overlay and fills in the window service's focus subject once it
 * answers. The record exists from the start so a close that beats the answer still knows its
 * requester.
 */
function saveFocus(overlayId: string, requesterId: string, isModal: boolean = false): void {
  const record: FocusRecord = { requesterId, isModal };
  focusRecords.set(overlayId, record);
  windowService
    .getFocus()
    .then((focusSubject) => {
      if (focusSubject) record.subject = focusSubject;
      if (focusSubject && focusSubject.focusType !== 'other' && !lastFocusedTabId)
        lastFocusedTabId = focusSubject.id;
      return undefined;
    })
    .catch(() => {
      // Best-effort focus save
    });
}

/**
 * Whether the document's focused element sits inside the given overlay's own content: every overlay
 * component writes its id to its content roots as `data-overlay-id`. Focus in another overlay of
 * the same type, a web view frame or the rest of the app is not focus this overlay holds.
 */
function isFocusInsideOverlayContent(overlayId: string): boolean {
  let element = document.activeElement;
  while (element) {
    if (element.getAttribute('data-overlay-id') === overlayId) return true;
    element = element.parentElement;
  }
  return false;
}

/**
 * Where focus goes back to: the requesting web view when it is a real web view whose frame exists,
 * so a menu opened in a pane the window service has not yet noticed still returns to that pane.
 * Otherwise (a modal dialog, whose requester is the dialog service) the tab the user was last in,
 * or else the subject the window service reported when the overlay opened. A target that no longer
 * exists is never returned to. Undefined when there is nowhere to go.
 */
function resolveFocusTarget(
  record: FocusRecord,
): { focusType: 'webView' | 'tab'; id: string } | undefined {
  if (getWebViewIframe(record.requesterId)) return { focusType: 'webView', id: record.requesterId };

  if (record.isModal) {
    if (lastFocusedTabId) return { focusType: 'tab', id: lastFocusedTabId };
  }

  const { subject } = record;
  if (!subject || subject.focusType === 'other') return undefined;
  // `setFocus` looks a tab up and does nothing for a missing one, but records a web view blindly
  if (subject.focusType === 'webView' && !getWebViewIframe(subject.id)) return undefined;
  return { focusType: subject.focusType, id: subject.id };
}

/**
 * Puts keyboard focus inside a web view's frame once focus has been returned to that web view.
 * Focusing a web view's tab focuses the tab's panel or its last focused element, not its frame, so
 * a web view whose content never had a focused element (read-only Scripture text) would be left
 * without keyboard focus inside its frame, and Ctrl+C would copy nothing. `contentWindow.focus()`
 * focuses the frame without changing its selection or its own focused element.
 *
 * Does nothing unless the frame exists and is visible, the app window still has focus, and focus is
 * still where returning it left it (the page body, the tab's own panel, or this frame), so whatever
 * the user focused while focus was being returned keeps it. A click on an unfocusable part of the
 * page in that moment also leaves focus on the body, which cannot be told apart from where
 * returning focus leaves a tab whose panel is not focusable, so the frame is focused then too.
 * Never throws.
 */
function focusReturnedWebViewFrame(webViewId: string): void {
  try {
    const frame = getWebViewIframe(webViewId);
    const frameWindow = frame?.contentWindow;
    if (!frame || !frameWindow || !isWebViewVisible(webViewId) || !document.hasFocus()) return;

    const active = document.activeElement;
    if (active !== frame) {
      // Another frame holds focus: the shared focus-return rule leaves it there
      if (shouldSuppressFocusReturn(document, isRunningInWebView())) return;
      const isStillWhereReturnLeftIt =
        !active ||
        active === document.body ||
        active.closest('[data-tab-id]')?.getAttribute('data-tab-id') === webViewId;
      if (!isStillWhereReturnLeftIt) return;
    }
    frameWindow.focus();
  } catch (error) {
    logger.debug(
      `Could not focus the frame of web view ${webViewId} after its context menu closed: ${getErrorMessage(error)}`,
    );
  }
}

/** How an overlay that returns focus to its opener follows that up */
type FocusReturnOptions = {
  /**
   * Also focus the requesting web view's frame once focus is back (see
   * {@link focusReturnedWebViewFrame}). Context menus only.
   */
  focusRequesterFrame?: boolean;
};

/**
 * Settles an overlay's focus record when it closes, returning focus to the opener when asked to.
 * Called synchronously from the one place each overlay type settles. Whether to return focus never
 * depends on where focus currently is, apart from the containment check in
 * {@link settleTransientOverlayFocus}, so a click elsewhere can never pull focus back. Focusing the
 * requester's frame afterwards reads the active element only to avoid overriding a focus move made
 * meanwhile.
 *
 * @param overlayId The overlay that is closing
 * @param shouldReturnFocus Whether this close hands focus back to the opener
 * @param options How returning focus is followed up
 */
function settleFocus(
  overlayId: string,
  shouldReturnFocus: boolean,
  options: FocusReturnOptions = {},
): void {
  const record = focusRecords.get(overlayId);
  focusRecords.delete(overlayId);
  if (!shouldReturnFocus || !record) return;

  const target = resolveFocusTarget(record);
  if (!target) return;
  windowService
    .setFocus(target)
    .then(() => {
      if (options.focusRequesterFrame && target.focusType === 'webView')
        focusReturnedWebViewFrame(target.id);
      return undefined;
    })
    .catch(() => {
      // Best-effort focus restore
    });
}

/**
 * Settles a context menu, popover or command palette that closed. These return focus to the opener
 * when an item was picked (a result came back), or when the close was marked as returning focus and
 * focus was inside the overlay's own content at that moment. A click elsewhere, a pane or tab
 * switch, a replacement, a timeout and a scroll never return focus.
 *
 * @param options How returning focus is followed up; see {@link settleFocus}
 */
function settleTransientOverlayFocus(
  overlayId: string,
  wasPicked: boolean,
  options: FocusReturnOptions = {},
): void {
  const isMarked = takeOverlayFocusReturnMark(overlayId);
  settleFocus(
    overlayId,
    wasPicked || (isMarked && isFocusInsideOverlayContent(overlayId)),
    options,
  );
}

/** Whether a rejection is the replacement or shutdown of an overlay rather than an answer to it */
function isAbortedRejection(reason: unknown): boolean {
  return isPlatformError(reason) && reason.code === ABORTED;
}

// ── Aria-Live Announcements ──

let ariaLiveRegion: HTMLDivElement | undefined;

/** Gets or creates the aria-live region element in the parent document */
function getAriaLiveRegion(): HTMLDivElement {
  if (ariaLiveRegion && document.body.contains(ariaLiveRegion)) return ariaLiveRegion;

  ariaLiveRegion = document.createElement('div');
  ariaLiveRegion.setAttribute('aria-live', 'assertive');
  ariaLiveRegion.setAttribute('aria-atomic', 'true');
  ariaLiveRegion.setAttribute('role', 'status');
  ariaLiveRegion.style.position = 'absolute';
  ariaLiveRegion.style.width = '1px';
  ariaLiveRegion.style.height = '1px';
  ariaLiveRegion.style.overflow = 'hidden';
  ariaLiveRegion.style.clip = 'rect(0, 0, 0, 0)';
  ariaLiveRegion.style.whiteSpace = 'nowrap';
  document.body.appendChild(ariaLiveRegion);
  return ariaLiveRegion;
}

/** Announces a message to screen readers via the aria-live region */
function announceToScreenReader(message: string): void {
  const region = getAriaLiveRegion();
  // Clear then set to trigger announcement
  region.textContent = '';
  // Use a microtask to ensure the clear is processed before the new content
  setTimeout(() => {
    region.textContent = message;
  }, 50);
}

/** Resolves a localization key and announces the result to screen readers */
async function announceLocalizedToScreenReader(
  key: LocalizeKey,
  replacers?: Record<string, string>,
): Promise<void> {
  try {
    const strings = await localizationService.getLocalizedStrings({ localizeKeys: [key] });
    const localized = strings[key];
    announceToScreenReader(replacers ? formatReplacementString(localized, replacers) : localized);
  } catch {
    announceToScreenReader(key);
  }
}

/**
 * The two static palette-announcement templates, resolved ONCE per palette open instead of per
 * announcement: `announceCommandPaletteState` runs on nearly every filtering keystroke (its de-dupe
 * guard keys on the highlighted item and the match count, and typing changes the count), and
 * resolving through `localizationService` is a JSON-RPC round trip to the extension host — so
 * without this cache the palette pays one IPC round trip per keystroke, independent of item count.
 * Refreshed at open so a language change is picked up by the next palette; until the resolve lands
 * (or if it yields nothing), announcements fall back to the per-call path.
 */
let paletteAnnounceStrings:
  | { noResults: string; highlightedItem: string; resultCount: string }
  | undefined;

/** Kicks off (fire-and-forget) the per-open resolution backing {@link paletteAnnounceStrings}. */
function refreshPaletteAnnounceStrings(): void {
  paletteAnnounceStrings = undefined;
  localizationService
    .getLocalizedStrings({
      localizeKeys: [
        '%overlay_aria_commandPaletteNoResults%',
        '%overlay_aria_commandPaletteHighlightedItem%',
        '%overlay_aria_commandPaletteResultCount%',
      ],
    })
    .then((strings) => {
      const noResults = strings['%overlay_aria_commandPaletteNoResults%'];
      const highlightedItem = strings['%overlay_aria_commandPaletteHighlightedItem%'];
      const resultCount = strings['%overlay_aria_commandPaletteResultCount%'];
      if (noResults !== undefined && highlightedItem !== undefined && resultCount !== undefined)
        paletteAnnounceStrings = { noResults, highlightedItem, resultCount };
      return undefined;
    })
    .catch(() => undefined); // the per-call fallback keeps announcing (raw keys at worst)
}

/**
 * The command palette state most recently announced to screen readers. Compared against on every
 * update so an update that changes neither the highlighted item nor the match count announces
 * nothing — a live region that repeats itself talks over the user's next keystroke.
 *
 * One record covers every palette: only one is open per WebView, and a different palette replaces
 * the record rather than adding to it, so a closed palette leaves nothing behind.
 */
let lastAnnouncedPaletteState:
  | { overlayId: string; highlightedItemId: string | undefined; itemCount: number }
  | undefined;

/**
 * Announces a command palette's highlighted item and match count to screen readers, unless neither
 * changed since the last announcement.
 *
 * This live region is the palette's only accessible channel while it is driven from elsewhere: a
 * passive palette never takes focus (the driving WebView keeps it, which is what lets that
 * WebView's own keydown semantics run), and `aria-activedescendant` speaks only from a focused
 * element — so without this, a screen reader user hears the palette open and then nothing about
 * what it went on to show.
 *
 * A list-focused palette has a focused listbox and so speaks its own highlight; it passes
 * `announceHighlightedItem: false` and uses this for the empty case and the match count, which
 * `aria-activedescendant` cannot express.
 *
 * @param overlayId The command palette overlay the state belongs to
 * @param filteredItems The items currently matching the palette's filter text
 * @param selectedIndex The highlighted item's index within `filteredItems`
 * @param announceHighlightedItem Whether the highlighted item is spoken here. False when the
 *   palette focuses its own list, which announces the highlight through `aria-activedescendant`
 */
function announceCommandPaletteState(
  overlayId: string,
  filteredItems: CommandPaletteItem[],
  selectedIndex: number,
  announceHighlightedItem: boolean,
): void {
  const highlightedItem = filteredItems[selectedIndex];
  // The highlight is part of the de-dupe key only when the highlight is what gets spoken. For a
  // list-focused palette it is not, so keying on it would make every arrow key a "change" and
  // repeat the match count over the top of the next keystroke.
  const announcedItemId = announceHighlightedItem ? highlightedItem?.id : undefined;
  const previous = lastAnnouncedPaletteState;
  if (
    previous &&
    previous.overlayId === overlayId &&
    previous.highlightedItemId === announcedItemId &&
    previous.itemCount === filteredItems.length
  )
    return;

  lastAnnouncedPaletteState = {
    overlayId,
    highlightedItemId: announcedItemId,
    itemCount: filteredItems.length,
  };

  if (filteredItems.length === 0) {
    if (paletteAnnounceStrings) announceToScreenReader(paletteAnnounceStrings.noResults);
    else announceLocalizedToScreenReader('%overlay_aria_commandPaletteNoResults%');
    return;
  }
  if (!announceHighlightedItem) {
    // The listbox speaks the highlighted item itself; the COUNT has no other voice.
    const countReplacers = { count: `${filteredItems.length}` };
    if (paletteAnnounceStrings)
      announceToScreenReader(
        formatReplacementString(paletteAnnounceStrings.resultCount, countReplacers),
      );
    else
      announceLocalizedToScreenReader('%overlay_aria_commandPaletteResultCount%', countReplacers);
    return;
  }
  if (!highlightedItem) return;
  const replacers = {
    label: highlightedItem.label,
    index: `${selectedIndex + 1}`,
    count: `${filteredItems.length}`,
  };
  if (paletteAnnounceStrings)
    announceToScreenReader(
      formatReplacementString(paletteAnnounceStrings.highlightedItem, replacers),
    );
  else announceLocalizedToScreenReader('%overlay_aria_commandPaletteHighlightedItem%', replacers);
}

// ── Auto-Dismiss Helpers ──

/** Map of overlay ID to its auto-dismiss timer, cleared on manual dismissal */
const popoverTimers = new Map<string, ReturnType<typeof setTimeout>>();

/** Clears and removes the auto-dismiss timer for a popover if one exists */
function clearPopoverTimer(overlayId: string): void {
  const timer = popoverTimers.get(overlayId);
  if (timer) {
    clearTimeout(timer);
    popoverTimers.delete(overlayId);
  }
}

/** Map of overlay ID to its pending promise resolve/reject, used by onPopoverDismissed */
const popoverPromises = new Map<
  string,
  {
    promise: Promise<string | undefined>;
    resolve: (value: string | undefined) => void;
    reject: (error: PlatformError) => void;
  }
>();

/** Dismiss all overlays matching any of the given types */
function dismissAll(...types: OverlayEntry['type'][]): void {
  const typeSet = new Set(types);
  getOverlays().forEach((overlay) => {
    if (typeSet.has(overlay.type)) {
      resolveAndRemoveOverlay(overlay.id, overlay.type, undefined);
    }
  });
}

/**
 * Dismiss the overlays that clicking away or pressing Escape closes: context menus, tab menus,
 * command palettes, and popovers. Modal dialogs are exempt — they are dismissed by their own
 * shell.
 *
 * A popover that opted out with `dismissOnClickOutside: false` survives a click away but not
 * Escape, matching the popover component's own Escape handler, which dismisses regardless of that
 * option (the option governs click-outside, not the key).
 *
 * @param trigger What is dismissing the overlays. `windowBlur` is the parent window losing focus
 *   and otherwise dismisses exactly as `clickAway` does
 * @param onlyIds When provided, only overlays with these IDs are dismissed. The app-window input
 *   listener uses it to act on exactly the overlays that were open when the input happened — every
 *   one of them for a click away, only the topmost for Escape.
 */
function dismissTransientOverlays(
  trigger: 'clickAway' | 'escape' | 'windowBlur',
  onlyIds?: ReadonlySet<string>,
): void {
  // Escape, and the app losing OS focus (as opposed to a click into a pane, which also blurs the
  // parent window), return focus to the opener when focus is inside the overlay's own content
  const returnsFocusIfInside =
    trigger === 'escape' || (trigger === 'windowBlur' && !document.hasFocus());
  const dismiss = (overlay: OverlayEntry): void => {
    if (returnsFocusIfInside) markOverlayFocusReturnIfFocusInside(overlay.id);
    resolveAndRemoveOverlay(overlay.id, overlay.type, undefined);
  };
  getOverlays().forEach((overlay) => {
    if (onlyIds && !onlyIds.has(overlay.id)) return;
    if (
      overlay.type === 'contextMenu' ||
      overlay.type === 'tabMenu' ||
      overlay.type === 'commandPalette'
    ) {
      dismiss(overlay);
      return;
    }
    if (
      overlay.type === 'popover' &&
      (trigger === 'escape' || overlay.request.dismissOnClickOutside !== false)
    ) {
      dismiss(overlay);
    }
  });
}

/** Whether any item's `when` or `enabledWhen` uses the template variable `{name}`. */
function menuExpressionsUseTemplateVar(menu: Localized<SingleColumnMenu>, name: string): boolean {
  return menu.items.some((item) =>
    [item.when, item.enabledWhen].some((expression) => {
      if (!expression) return false;
      try {
        return getTemplateVarNames(expression).includes(name);
      } catch {
        return false;
      }
    }),
  );
}

// ── Core Service Methods ──

/** A `showContextMenu` call that has not registered its overlay yet */
type PendingContextMenuRequest = { cancel: () => void; isCancelled: () => boolean };

/** The context menu requests of each web view that are still preparing their menu, by web view ID */
const pendingContextMenuRequests = new Map<string, Set<PendingContextMenuRequest>>();

/**
 * Shows a context menu from menu.json contributions registered for the given webViewType. Fetches
 * menu data, renders the menu, and runs the selected command unless `shouldRunCommand` is `false`.
 *
 * @param webViewType The webViewType to look up in the menu data service
 * @param webViewId The webViewId that originated the request
 * @param options Position, whether to run the picked command, and per-request context keys
 * @returns The picked command string, or undefined if dismissed
 * @throws PlatformError with code RESOURCE_EXHAUSTED if a duplicate request arrives within the
 *   debounce cooldown
 */
async function showContextMenu(
  webViewType: string,
  webViewId: string,
  options?: ShowContextMenuOptions,
): Promise<string | undefined> {
  if (!isWebViewVisible(webViewId)) {
    throw newPlatformError('Requesting WebView is not visible', FAILED_PRECONDITION);
  }

  if (!debounceCheck('contextMenu', webViewId)) {
    throw newPlatformError('Overlay request dropped by debounce cooldown', RESOURCE_EXHAUSTED);
  }

  // Registered for the whole call so `dismissContextMenu` can cancel it while it awaits data. An
  // entry lives only as long as its call, so the map cannot outgrow the requests in flight.
  let cancelled = false;
  const request: PendingContextMenuRequest = {
    cancel: () => {
      cancelled = true;
    },
    isCancelled: () => cancelled,
  };
  let pendingForWebView = pendingContextMenuRequests.get(webViewId);
  if (!pendingForWebView) {
    pendingForWebView = new Set();
    pendingContextMenuRequests.set(webViewId, pendingForWebView);
  }
  pendingForWebView.add(request);
  try {
    return await buildAndShowContextMenu(webViewType, webViewId, request, options);
  } finally {
    const remaining = pendingContextMenuRequests.get(webViewId);
    remaining?.delete(request);
    if (remaining?.size === 0) pendingContextMenuRequests.delete(webViewId);
  }
}

/**
 * Keeps the request-scoped context keys the shared context key service would accept from `set`: a
 * valid key name with a string, number or boolean value. Logs one warning naming the keys it drops,
 * so a caller's mistake shows in the log instead of reaching menu evaluation.
 *
 * @param contextKeys The keys the caller passed for this request, if any
 * @param webViewId The web view that requested the menu, named in the warning
 * @returns The valid keys, or `undefined` when the caller passed none
 */
function filterValidRequestContextKeys(
  contextKeys: ShowContextMenuOptions['contextKeys'],
  webViewId: string,
): ShowContextMenuOptions['contextKeys'] {
  if (!contextKeys) return undefined;
  const dropped: string[] = [];
  const valid: Record<string, ContextKeyValue> = {};
  Object.entries(contextKeys).forEach(([key, value]) => {
    if (isValidContextKey(key) && isValidContextKeyValue(value)) valid[key] = value;
    else dropped.push(key);
  });
  if (dropped.length > 0)
    logger.warn(
      `Context menu request from web view ${webViewId} dropped invalid context keys (a key needs at least two dot-separated segments of word characters or hyphens, and a string, number or boolean value): ${dropped.map((key) => `'${key}'`).join(', ')}`,
    );
  return valid;
}

/** Fetches the menu data, then registers the overlay unless the request was cancelled meanwhile. */
async function buildAndShowContextMenu(
  webViewType: string,
  webViewId: string,
  request: PendingContextMenuRequest,
  options?: ShowContextMenuOptions,
): Promise<string | undefined> {
  // Fetch menu contributions for this webViewType
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  const { contextMenu } = await menuDataService.getWebViewMenu(webViewType as ReferencedItem);

  if (!contextMenu || request.isCancelled()) {
    return undefined;
  }

  // The only network call while building a menu, made only when an item's expression uses
  // {projectId}. Through the shared proxy rather than the renderer's own web view service shard: the
  // shard's import graph reaches back to this module through the frontend PAPI, which would be a
  // cycle. A failed lookup leaves the project unset: the menu is evaluated without a project, so positive
  // {projectId} gates read as unset.
  let projectId: string | undefined;
  if (menuExpressionsUseTemplateVar(contextMenu, 'projectId')) {
    try {
      projectId = (await webViewService.getOpenWebViewDefinition(webViewId))?.projectId;
    } catch (error) {
      logger.warn(
        `Could not look up the project of web view ${webViewId}; the context menu is evaluated without a project (positive {projectId} gates read as unset): ${getErrorMessage(error)}`,
      );
    }
  }
  if (request.isCancelled()) return undefined;

  const templateVars = createMenuTemplateVars({ webViewId, webViewType, projectId });
  // `when` hides an item and `enabledWhen` on a command item disables it. `checkedWhen`, and
  // `enabledWhen` on a submenu, are rejected at load. While the menu is open it re-evaluates
  // whenever a context key it read changes, and closes if every item becomes hidden.
  const onEvaluationError = (expression: string, error: unknown) =>
    logger.warn(
      `Error evaluating context menu when-expression '${expression}': ${getErrorMessage(error)}`,
    );
  const requestContextKeys = filterValidRequestContextKeys(options?.contextKeys, webViewId);
  const initialEvaluation = evaluateMenuRecordingReads(
    contextMenu,
    templateVars,
    onEvaluationError,
    requestContextKeys,
  );
  let { readKeys } = initialEvaluation;
  const items = convertContributionToContextMenuItems(initialEvaluation.evaluatedMenu);

  if (items.length === 0) {
    return undefined;
  }

  validateContextMenuItems(items);
  // Every item the menu can show, hidden ones included, so a label that appears later is already
  // localized. The converter ignores `when`/`enabledWhen`, so the unevaluated menu is safe to use.
  const localizeKeys = collectContextMenuKeys(convertContributionToContextMenuItems(contextMenu));

  const existingOverlays = getOverlaysByWebView(webViewId).filter((o) => o.type === 'contextMenu');
  existingOverlays.forEach((existing) => {
    rejectAndRemoveOverlay(
      existing.id,
      newPlatformError('Overlay was replaced by a new request', ABORTED),
    );
  });

  const overlayId = newGuid();
  saveFocus(overlayId, webViewId);

  const rawPosition = options?.position ?? { x: 0, y: 0 };
  const translatedPosition = translateCoordinates(webViewId, rawPosition);
  const clampedPosition = clampToViewport(translatedPosition, 4);

  announceLocalizedToScreenReader('%overlay_aria_contextMenuOpened%');
  noteOverlayCreated(overlayId);

  // Nothing between the first evaluation and the subscription below may await: a key change in
  // that gap would be missed.
  const selectedCommandPromise = new Promise<string | undefined>((resolve, reject) => {
    addOverlay({
      type: 'contextMenu',
      id: overlayId,
      webViewId,
      items,
      localizeKeys,
      position: clampedPosition,
      resolve: (result) => {
        settleTransientOverlayFocus(overlayId, result !== undefined, { focusRequesterFrame: true });
        resolve(result);
      },
      reject: (reason?: unknown) => {
        settleTransientOverlayFocus(overlayId, false, { focusRequesterFrame: true });
        reject(reason);
      },
    });
  });

  const unsubscribe = contextKeysService.onDidChange((event) => {
    if (!readKeys.has(event.key)) return;
    try {
      if (!getOverlayById(overlayId)) return;
      const next = evaluateMenuRecordingReads(
        contextMenu,
        templateVars,
        onEvaluationError,
        requestContextKeys,
      );
      readKeys = next.readKeys;
      const nextItems = convertContributionToContextMenuItems(next.evaluatedMenu);
      if (nextItems.length === 0) {
        resolveAndRemoveOverlay(overlayId, 'contextMenu', undefined);
        return;
      }
      validateContextMenuItems(nextItems);
      updateContextMenuItems(overlayId, nextItems);
    } catch (error) {
      logger.warn(`Could not refresh open context menu ${overlayId}: ${getErrorMessage(error)}`);
    }
  });
  let selectedCommand: string | undefined;
  try {
    selectedCommand = await selectedCommandPromise;
  } finally {
    unsubscribe();
  }

  if (selectedCommand && options?.shouldRunCommand !== false) {
    try {
      // The command string comes from menu contributions at runtime so it can't be statically typed
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      await (sendCommand as (cmd: string) => Promise<unknown>)(selectedCommand);
    } catch (error) {
      logger.warn(`Failed to execute context menu command "${selectedCommand}": ${error}`);
    }
  }

  return selectedCommand;
}

/**
 * Shows a WebView's tab menu over the whole window and settles with the item the user picked. See
 * {@link IOverlayService.showTabMenu}.
 *
 * @param menu The localized menu to show
 * @param webViewId The webViewId that originated the request
 * @param options Where the menu's trigger is, relative to the WebView's iframe, and whether the
 *   keyboard opened it
 * @returns The picked item, or undefined if dismissed
 */
async function showTabMenu(
  menu: Localized<MultiColumnMenu>,
  webViewId: string,
  options: TabMenuOverlayOptions,
): Promise<Localized<MenuItemContainingCommand> | undefined> {
  if (!isWebViewVisible(webViewId)) {
    throw newPlatformError('Requesting WebView is not visible', FAILED_PRECONDITION);
  }

  if (!debounceCheck('tabMenu', webViewId)) {
    throw newPlatformError('Overlay request dropped by debounce cooldown', RESOURCE_EXHAUSTED);
  }

  validateTabMenu(menu, options?.anchor);

  getOverlaysByWebView(webViewId)
    .filter((o) => o.type === 'tabMenu')
    .forEach((existing) => {
      rejectAndRemoveOverlay(
        existing.id,
        newPlatformError('Overlay was replaced by a new request', ABORTED),
      );
    });

  const overlayId = newGuid();
  saveFocus(overlayId, webViewId);

  const { width, height } = options.anchor;
  const { x, y } = translateCoordinates(webViewId, options.anchor);

  announceLocalizedToScreenReader('%overlay_aria_tabMenuOpened%');
  noteOverlayCreated(overlayId);

  // Focusing the web view below blurs this window synchronously, and the blur dismissal settles every
  // open tab menu, this one included, while the store still holds it. Only the first settle counts.
  let isSettled = false;
  return new Promise((resolve, reject) => {
    addOverlay({
      type: 'tabMenu',
      id: overlayId,
      webViewId,
      menu,
      anchor: { x, y, width, height },
      focusFirstItem: options.focusFirstItem ?? false,
      resolve: (item) => {
        if (isSettled) return;
        isSettled = true;
        // The WebView runs the picked item as soon as this settles, and some items act on its own
        // document (the clipboard needs that document focused), so focus goes back synchronously
        // here rather than waiting for the window service below
        if (item) getWebViewIframe(webViewId)?.focus();
        settleTransientOverlayFocus(overlayId, item !== undefined);
        resolve(item);
      },
      reject: (reason?: unknown) => {
        if (isSettled) return;
        isSettled = true;
        settleTransientOverlayFocus(overlayId, false);
        reject(reason);
      },
    });
  });
}

/**
 * Shows a modal dialog overlay with any dialog component. Called internally by the dialog service
 * host. Not exposed on PAPI.
 *
 * @param Component The dialog React component to render inside the modal shell
 * @param props Pre-built props for the component (DialogProps + options, already localized)
 * @param webViewId The WebView that initiated the request. Defaults to 'dialog-service'.
 * @returns The dialog result, or undefined if dismissed
 * @throws PlatformError with code RESOURCE_EXHAUSTED if a duplicate request arrives within the
 *   debounce cooldown
 * @internal
 */
export async function showModalDialogOverlay<TReturn>(
  Component: (props: Record<string, unknown>) => ReactElement,
  props: Record<string, unknown>,
  onOverlayCreated?: (overlayId: string) => void,
  webViewId: string = 'dialog-service',
): Promise<TReturn | undefined> {
  // Leading-edge debounce
  if (!debounceCheck('modalDialog', webViewId)) {
    throw newPlatformError('Overlay request dropped by debounce cooldown', RESOURCE_EXHAUSTED);
  }

  // Replace any existing modal dialog from this webView (only modals, not other overlay types)
  const existingOverlays = getOverlaysByWebView(webViewId).filter((o) => o.type === 'modalDialog');
  existingOverlays.forEach((existing) => {
    rejectAndRemoveOverlay(
      existing.id,
      newPlatformError('Overlay was replaced by a new request', ABORTED),
    );
  });

  const overlayId = newGuid();

  // Save current focus state for later restoration
  saveFocus(overlayId, webViewId, true);

  const title = typeof props.title === 'string' ? props.title : 'Dialog';
  announceLocalizedToScreenReader('%overlay_aria_dialogOpened%', { title });

  // Notify the caller of the overlay ID so they can wire up dismiss callbacks
  onOverlayCreated?.(overlayId);

  return new Promise<TReturn | undefined>((resolve, reject) => {
    addOverlay({
      type: 'modalDialog',
      id: overlayId,
      webViewId,
      Component,
      props,
      // Generic T resolve can't be assigned to unknown resolve without widening
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      resolve: ((result: unknown) => {
        // Every answer to a modal dialog (OK, Cancel, Escape, the close button, the backdrop)
        // returns focus: nothing else is left to hold it once the dialog unmounts.
        settleFocus(overlayId, true);
        // Cast unknown result back to the generic dialog response type
        // eslint-disable-next-line no-type-assertion/no-type-assertion
        resolve(result as TReturn | undefined);
      }) as (result: unknown) => void,
      reject: (reason?: unknown) => {
        // A dialog that reports an error was answered; a replaced or shut-down one was not
        settleFocus(overlayId, !isAbortedRejection(reason));
        reject(reason);
      },
    });
  });
}

/**
 * Rejects every modal dialog overlay this window is currently showing, for a window that is going
 * away.
 *
 * A modal dialog's promise is handed out by {@link showModalDialogOverlay} and lives nowhere else.
 * It is not in the dialog service's map of live requests, so the rejection that fails this window's
 * docked dialogs does not reach it, and the main process lifts the request timeout on `showDialog`,
 * so nothing expires it either. A window destroyed with a modal on screen therefore leaves its
 * requestor — usually in a process that outlives the window — waiting on an answer nobody is left
 * to give.
 *
 * Deliberately narrower than the general dismissal this module does internally: the only caller is
 * the dialog service's unload handler, and what it needs is exactly the modal dialogs this window
 * will never answer, not an arbitrary set of overlay types.
 *
 * @param reason Message the requestors' promises are rejected with
 * @internal
 */
export function rejectModalDialogOverlaysOnShutdown(reason: string): void {
  getOverlays().forEach((overlay) => {
    if (overlay.type === 'modalDialog')
      rejectAndRemoveOverlay(overlay.id, newPlatformError(reason, ABORTED));
  });
}

/**
 * Shows a popover overlay. Validates the request, checks visibility, translates coordinates, and
 * returns the overlay ID. Use onPopoverDismissed to wait for dismissal.
 *
 * @param request The popover request with anchor, content, and options
 * @param webViewId The webViewId that originated the request
 * @returns The overlay ID string
 * @throws PlatformError with code RESOURCE_EXHAUSTED if a duplicate request arrives within the
 *   debounce cooldown
 */
async function showPopover(request: PopoverRequest, webViewId: string): Promise<string> {
  validatePopoverRequest(request);

  // Visibility check (popovers require visible WebView)
  if (!isWebViewVisible(webViewId)) {
    throw newPlatformError('Requesting WebView is not visible', FAILED_PRECONDITION);
  }

  // Leading-edge debounce: reject rapid re-triggers within cooldown window
  if (!debounceCheck('popover', webViewId)) {
    throw newPlatformError('Overlay request dropped by debounce cooldown', RESOURCE_EXHAUSTED);
  }

  // Replace any existing popover from this webView
  const existingOverlays = getOverlaysByWebView(webViewId).filter((o) => o.type === 'popover');
  existingOverlays.forEach((existing) => {
    rejectAndRemoveOverlay(
      existing.id,
      newPlatformError('Overlay was replaced by a new request', ABORTED),
    );
  });

  const overlayId = newGuid();

  // Save current focus state for later restoration
  saveFocus(overlayId, webViewId);

  // Translate coordinates from iframe-relative to document-relative
  const translatedPosition = translateCoordinates(webViewId, request.anchor);
  const clampedPosition = clampToViewport(translatedPosition, 4);

  // Create a deferred promise for onPopoverDismissed
  let resolveDismissed!: (value: string | undefined) => void;
  let rejectDismissed!: (error: PlatformError) => void;
  const dismissedPromise = new Promise<string | undefined>((resolve, reject) => {
    resolveDismissed = resolve;
    rejectDismissed = reject;
  });
  // Suppress unhandled rejection if onPopoverDismissed is never called or the popover is
  // replaced before the consumer attaches handlers. Callers that care about the rejection
  // will observe it via onPopoverDismissed().
  dismissedPromise.catch(() => {});
  popoverPromises.set(overlayId, {
    promise: dismissedPromise,
    resolve: resolveDismissed,
    reject: rejectDismissed,
  });

  addOverlay({
    type: 'popover',
    id: overlayId,
    webViewId,
    request,
    content: request.content,
    position: clampedPosition,
    resolve: (actionId: string | undefined) => {
      clearPopoverTimer(overlayId);
      settleTransientOverlayFocus(overlayId, actionId !== undefined);
      const pending = popoverPromises.get(overlayId);
      if (pending) {
        pending.resolve(actionId);
        popoverPromises.delete(overlayId);
      }
    },
    reject: (error: PlatformError) => {
      clearPopoverTimer(overlayId);
      settleTransientOverlayFocus(overlayId, false);
      const pending = popoverPromises.get(overlayId);
      if (pending) {
        pending.reject(error);
        popoverPromises.delete(overlayId);
      }
    },
  });

  announceLocalizedToScreenReader('%overlay_aria_popoverOpened%');

  noteOverlayCreated(overlayId);

  // Set up auto-dismiss timer if requested
  if (request.dismissAfterMs && request.dismissAfterMs > 0) {
    const timer = setTimeout(() => {
      popoverTimers.delete(overlayId);
      resolveAndRemoveOverlay(overlayId, 'popover', undefined);
    }, request.dismissAfterMs);
    popoverTimers.set(overlayId, timer);
  }

  return overlayId;
}

/**
 * Updates the content of an existing popover.
 *
 * @param overlayId The overlay ID returned by showPopover
 * @param content The new content to display
 * @throws Error if the overlay is not found
 */
async function updatePopover(overlayId: string, content: PopoverContent): Promise<void> {
  const updated = updateOverlayContent(overlayId, content);
  if (!updated) {
    throw new Error(`Popover overlay not found: ${overlayId}`);
  }
}

/**
 * Dismisses a popover overlay, resolving its promise with undefined.
 *
 * @param overlayId The overlay ID to dismiss
 */
async function dismissPopover(overlayId: string): Promise<void> {
  const overlay = getOverlayById(overlayId);
  if (!overlay || overlay.type !== 'popover') return;
  markOverlayFocusReturnIfFocusInside(overlayId);
  resolveAndRemoveOverlay(overlayId, 'popover', undefined);
}

/**
 * Returns a promise that resolves when the popover is dismissed. Resolves with the action button ID
 * if an action was clicked, or undefined if dismissed. Resolves immediately with undefined if the
 * overlay is not found.
 *
 * @param overlayId The overlay ID to watch
 * @returns The action ID or undefined
 */
async function onPopoverDismissed(overlayId: string): Promise<string | undefined> {
  const pending = popoverPromises.get(overlayId);
  if (pending) {
    return pending.promise;
  }
  // Already dismissed or not found
  return undefined;
}

/**
 * Collects the `LocalizeKey` values found in command palette items' `label`, `description`, and
 * `badge` fields. Empty when every field is a plain string.
 */
function collectPaletteItemLocalizeKeys(items: CommandPaletteItem[]): LocalizeKey[] {
  const keys: LocalizeKey[] = [];
  items.forEach((item) => {
    [item.label, item.description, item.badge].forEach((value) => {
      if (value !== undefined && isLocalizeKey(value)) keys.push(value);
    });
  });
  return keys;
}

/**
 * Resolves `LocalizeKey` values in command palette items' `label`/`description`/`badge` fields to
 * localized strings via the localization service; plain-string fields pass through unchanged. A key
 * the service does not know (or a failed lookup) keeps its raw key text — the same fallback the
 * command palette component applies when rendering — so the resolved items are exactly what the
 * palette displays.
 */
async function localizePaletteItems(
  items: CommandPaletteItem[],
  localizeKeys: LocalizeKey[],
): Promise<CommandPaletteItem[]> {
  let localizedStrings: LanguageStrings = {};
  try {
    localizedStrings = await localizationService.getLocalizedStrings({ localizeKeys });
  } catch {
    // Leave the map empty — every key falls back to its raw text below
  }
  const resolve = (value: string | LocalizeKey): string =>
    isLocalizeKey(value) ? (localizedStrings[value] ?? value) : value;
  return items.map((item) => ({
    ...item,
    label: resolve(item.label),
    description: item.description ? resolve(item.description) : undefined,
    badge: item.badge ? resolve(item.badge) : undefined,
  }));
}

/**
 * Rejects (ABORTED) and removes every command palette this WebView already has open — a new request
 * replaces its predecessors rather than stacking on them, which is what keeps the
 * one-palette-per-WebView invariant true in the store. A replaced palette does not return focus.
 */
function replaceExistingCommandPalettes(webViewId: string): void {
  getOverlaysByWebView(webViewId)
    .filter((o) => o.type === 'commandPalette')
    .forEach((existing) => {
      rejectAndRemoveOverlay(
        existing.id,
        newPlatformError('Overlay was replaced by a new request', ABORTED),
      );
    });
}

/**
 * Shows a command palette overlay with searchable/filterable items. Validates the request, checks
 * visibility, translates coordinates, and returns the user's selection or undefined if dismissed.
 *
 * `LocalizeKey` item text (`label`/`description`/`badge`) is resolved to localized strings here,
 * before the overlay entry is stored, so host-side filtering and commit resolution operate on the
 * same strings the palette renders.
 *
 * @param request The command palette request with items and optional anchor
 * @param webViewId The webViewId that originated the request
 * @returns The selected item's ID, or undefined if dismissed
 * @throws PlatformError with code RESOURCE_EXHAUSTED if a duplicate request arrives within the
 *   debounce cooldown while this WebView has no palette open
 */
async function showCommandPalette(
  request: CommandPaletteRequest,
  webViewId: string,
): Promise<string | undefined> {
  validateCommandPaletteRequest(request);

  // Visibility check (command palettes require visible WebView)
  if (!isWebViewVisible(webViewId)) {
    throw newPlatformError('Requesting WebView is not visible', FAILED_PRECONDITION);
  }

  // Leading-edge debounce: drop rapid re-triggers within 50ms — but only when this WebView has NO
  // palette open. A show that REPLACES an open palette is a legitimate rapid second request (the
  // `\` commit key reopens the palette back-to-back), and rejecting one leaves the OLD palette
  // mounted while the owner's rejection cleanup clears its session, dropping keystrokes through to
  // the document under a visible palette. The debounce absorbs accidental double-opens, not
  // replaces.
  const hasExistingPalette = getOverlaysByWebView(webViewId).some(
    (o) => o.type === 'commandPalette',
  );
  if (!hasExistingPalette && !debounceCheck('commandPalette', webViewId)) {
    throw newPlatformError('Overlay request dropped by debounce cooldown', RESOURCE_EXHAUSTED);
  }

  // This request is now the webView's LATEST palette request; anything older is stale. See the
  // post-await check below for what the sequence buys.
  commandPaletteRequestCounter += 1;
  const requestSeq = commandPaletteRequestCounter;
  latestCommandPaletteRequestSeqByWebView.set(webViewId, requestSeq);

  // Replace any existing command palette from this webView BEFORE the localization await below:
  // if the replace ran only on the far side of the await, a second request could start while the
  // first was still resolving localization and BOTH would end up added.
  replaceExistingCommandPalettes(webViewId);

  // Resolve LocalizeKey item text ONCE, up front, so the stored entry only ever holds the same
  // resolved strings the palette renders — host-side filtering and commit can then never disagree
  // with the on-screen list. Skipped entirely (no await) when every item field is a plain string,
  // preserving synchronous overlay creation for those callers.
  const itemLocalizeKeys = collectPaletteItemLocalizeKeys(request.items);
  let { items } = request;
  if (itemLocalizeKeys.length > 0) {
    items = await localizePaletteItems(request.items, itemLocalizeKeys);
    // The await reopened the window the pre-await sweep closed: other requests for this webView
    // may have arrived (and possibly added their palettes) while localization resolved. NEWEST
    // WINS in both directions: a request that is no longer its webView's latest aborts itself
    // exactly as if it had been replaced — overlapped awaits resolve in localization-COMPLETION
    // order, so without this check an older request finishing LAST would sweep out the newer
    // palette and mount its own — and a still-newest request sweeps again so anything that landed
    // mid-await is replaced like any pre-existing palette, keeping one palette per webView.
    if (latestCommandPaletteRequestSeqByWebView.get(webViewId) !== requestSeq) {
      throw newPlatformError('Overlay was replaced by a new request', ABORTED);
    }
    replaceExistingCommandPalettes(webViewId);
  }

  const overlayId = newGuid();

  // Save current focus state for later restoration
  saveFocus(overlayId, webViewId);

  // Translate coordinates from iframe-relative to document-relative (if anchored)
  let position: { x: number; y: number } | undefined;
  if (request.anchor) {
    const translatedPosition = translateCoordinates(webViewId, request.anchor);
    position = clampToViewport(translatedPosition, 4);
  }

  announceLocalizedToScreenReader('%overlay_aria_commandPaletteOpened%');
  // Pre-resolve the per-update announcement templates so the filtering keystrokes that follow
  // format locally instead of paying a localization round trip each (see the cache's doc).
  refreshPaletteAnnounceStrings();
  // Baseline for the highlight/match-count announcements: what the palette shows the moment it
  // opens, unfiltered and highlighting its first item. The first update then announces only if it
  // actually changes one of them.
  lastAnnouncedPaletteState = {
    overlayId,
    highlightedItemId: items[0]?.id,
    itemCount: items.length,
  };

  noteOverlayCreated(overlayId);

  return new Promise<string | undefined>((resolve, reject) => {
    addOverlay({
      type: 'commandPalette',
      id: overlayId,
      webViewId,
      request,
      items,
      selectedIndex: 0,
      position,
      resolve: (selectedId) => {
        settleTransientOverlayFocus(overlayId, selectedId !== undefined);
        resolve(selectedId);
      },
      reject: (reason?: unknown) => {
        settleTransientOverlayFocus(overlayId, false);
        reject(reason);
      },
    });
  });
}

/**
 * A command palette overlay entry, narrowed from the {@link OverlayEntry} union. Alias for the
 * command palette drivers below, which all operate on this variant.
 */
type CommandPaletteEntry = Extract<OverlayEntry, { type: 'commandPalette' }>;

/**
 * Finds the active command palette overlay for the given WebView, if any. The service enforces one
 * command palette per WebView at a time, so a WebView ID alone is a sufficient handle for the
 * `updateCommandPalette`/`commitCommandPaletteSelection`/`dismissCommandPalette` drivers below —
 * unlike the popover family, which is keyed by the overlay ID returned from `showPopover`.
 *
 * @param webViewId The WebView to look up
 * @returns The active command palette overlay entry, or undefined if none is active
 */
function getActiveCommandPalette(webViewId: string): CommandPaletteEntry | undefined {
  // Topmost rather than first-created: the show path keeps one palette per WebView (sweeping both
  // before and after its localization await), but if two ever momentarily coexist, the newest is
  // the one on screen — so it is the one the drivers must drive.
  const entry = getTopmostOverlay((o) => o.type === 'commandPalette' && o.webViewId === webViewId);
  return entry?.type === 'commandPalette' ? entry : undefined;
}

/**
 * Updates the filter text and/or moves the highlighted selection of the active command palette for
 * the given WebView. No-op if no command palette is active for that WebView.
 *
 * @param webViewId The WebView whose command palette should be updated
 * @param update `filterText` and/or `moveSelection` (clamped to the filtered list's bounds).
 *   `filterText` drives passive palettes' list directly and, for ACTIVE palettes, the (controlled)
 *   search input — the extension forwards keystrokes this way when the cross-frame focus handoff
 *   loses and the user's typing lands in the editor instead of the palette.
 */
async function updateCommandPalette(
  webViewId: string,
  update: { filterText?: string; moveSelection?: number },
): Promise<void> {
  const entry = getActiveCommandPalette(webViewId);
  if (!entry) {
    // LOUD: a dropped update means the palette's filter/selection silently diverges from what the
    // user typed (observed live as `\f` + Space committing nothing and stranding the literal).
    logger.warn(
      `updateCommandPalette: no active command palette for WebView ${webViewId} — update dropped ` +
        `(filterText=${JSON.stringify(update.filterText)}, moveSelection=${update.moveSelection})`,
    );
    return;
  }

  let nextFilterText = entry.filterText;
  if (update.filterText !== undefined) {
    // Match the store's own normalization ('' is never stored) so an empty string arriving over a
    // stored `undefined` does not read as a change.
    nextFilterText = update.filterText || undefined;
  } else if (update.moveSelection === undefined) {
    // Nothing to update
    return;
  }

  // A new filter produces a NEWLY RANKED list, so the old highlight index means nothing in it —
  // carrying it forward (the store only clamps) would leave the highlight on whatever now happens
  // to sit at that position and commit that item on Enter, rather than the best match the
  // re-ranked list puts first. Only when the filter actually changed, and never on an arrow-key
  // move, which is the one case that legitimately carries the index.
  const didFilterTextChange = nextFilterText !== entry.filterText;
  const resetSelection = didFilterTextChange && update.moveSelection === undefined;

  const filteredItems = filterPaletteItems(
    entry.items,
    nextFilterText,
    getPaletteFilterMode(entry.request),
    entry.request.searchFields,
  );
  updateCommandPaletteState(entry.id, {
    // The RAW value, not the normalized one: the store reads `undefined` as "leave unchanged" and
    // does its own '' normalization, so passing the normalized form would drop a filter CLEAR.
    filterText: update.filterText,
    selectedIndex: resetSelection ? 0 : undefined,
    selectedIndexDelta: update.moveSelection,
    itemCount: filteredItems.length,
  });

  // Re-read the entry for the index the store clamped, rather than clamping a second time here.
  const updatedEntry = getActiveCommandPalette(webViewId);
  // A PASSIVE palette focuses nothing, so its `aria-activedescendant` cannot speak and every part
  // of the state has to come from here.
  //
  // A LIST-FOCUSED palette DOES focus the listbox that carries it, so the highlighted item is
  // already announced the standard way and saying it again speaks every marker twice, with the
  // second utterance over the next keystroke — the two come from different channels, so the
  // announcer's own de-dupe cannot suppress it. But `aria-activedescendant` has nothing to say
  // when the filter matches NOTHING: without the empty case here, a user who types a marker that
  // does not exist hears silence and then an Enter that does nothing. The match count has no
  // other voice either. So list-focused palettes announce everything EXCEPT the highlight.
  if (updatedEntry && (updatedEntry.request.passive || updatedEntry.request.focusTarget === 'list'))
    announceCommandPaletteState(
      updatedEntry.id,
      filteredItems,
      updatedEntry.selectedIndex,
      !!updatedEntry.request.passive,
    );
}

/**
 * Commits the currently highlighted item of the active command palette for the given WebView,
 * resolving its promise with that item's `id`. Skips `disabled` items, moving forward to the next
 * enabled item in the filtered list; no-ops if none are enabled. No-op if no command palette is
 * active for that WebView.
 *
 * @param webViewId The WebView whose command palette selection should be committed
 */
async function commitCommandPaletteSelection(webViewId: string): Promise<void> {
  const entry = getActiveCommandPalette(webViewId);
  if (!entry) {
    // LOUD: a silent commit no-op strands the requesting flow — the palette promise never
    // resolves, so e.g. the standard-view `\f` + Space/Enter apply never runs and the typed
    // literal stays in the document looking like the commit "did nothing".
    logger.warn(
      `commitCommandPaletteSelection: no active command palette for WebView ${webViewId} — ` +
        `commit dropped`,
    );
    return;
  }

  const filtered = filterPaletteItems(
    entry.items,
    entry.filterText,
    getPaletteFilterMode(entry.request),
    entry.request.searchFields,
  );
  if (filtered.length === 0) {
    logger.warn(
      `commitCommandPaletteSelection: filter ${JSON.stringify(entry.filterText)} matches 0 of ` +
        `${entry.items.length} items — commit dropped, palette left open`,
    );
    return;
  }

  const startIndex = Math.min(Math.max(entry.selectedIndex, 0), filtered.length - 1);
  let item = filtered[startIndex];
  for (let step = 1; item?.disabled && step < filtered.length; step += 1) {
    item = filtered[(startIndex + step) % filtered.length];
  }
  if (!item || item.disabled) {
    logger.warn(
      `commitCommandPaletteSelection: every filtered item is disabled — commit dropped, ` +
        `palette left open`,
    );
    return;
  }

  resolveAndRemoveOverlay(entry.id, 'commandPalette', item.id);
}

/**
 * Dismisses the active command palette for the given WebView, resolving its promise with
 * `undefined`. Works for both active and passive palettes. No-op if no command palette is active
 * for that WebView.
 *
 * @param webViewId The WebView whose command palette should be dismissed
 */
async function dismissCommandPalette(webViewId: string): Promise<void> {
  const entry = getActiveCommandPalette(webViewId);
  if (!entry) return;
  markOverlayFocusReturnIfFocusInside(entry.id);
  resolveAndRemoveOverlay(entry.id, 'commandPalette', undefined);
}

/**
 * Dismisses the open context menu for the given WebView, resolving its `showContextMenu` promise
 * with `undefined` without running a command. It also cancels a context menu of that WebView that
 * is still being prepared, so that menu never opens. No-op if the WebView has neither.
 *
 * @param webViewId The WebView whose context menu should be dismissed
 */
async function dismissContextMenu(webViewId: string): Promise<void> {
  pendingContextMenuRequests.get(webViewId)?.forEach((request) => request.cancel());
  getOverlaysByWebView(webViewId)
    .filter((overlay) => overlay.type === 'contextMenu')
    .forEach((overlay) => {
      markOverlayFocusReturnIfFocusInside(overlay.id);
      resolveAndRemoveOverlay(overlay.id, 'contextMenu', undefined);
    });
}

/** The overlay service instance exposed on papi */
export const overlayService: IOverlayService = {
  showContextMenu,
  showTabMenu,
  showPopover,
  updatePopover,
  dismissPopover,
  onPopoverDismissed,
  showCommandPalette,
  updateCommandPalette,
  commitCommandPaletteSelection,
  dismissCommandPalette,
  dismissContextMenu,
};

// ── Event Listeners for Auto-Dismiss ──

/**
 * How long the dismissal decision for an app-window mouse-down signal waits before it is made. The
 * main process's `before-mouse-event` hook fires BEFORE any frame processes the click, so its
 * network event can arrive ahead of the parent document's own pointerdown listener. The wait lets
 * that pointerdown be recorded first, so a click on overlay content is recognized as one, and is
 * short enough to stay imperceptible.
 */
const APP_WINDOW_INPUT_DEFER_MS = 30;

/**
 * How recent a parent-document pointerdown must be to count as the same gesture as an app-window
 * mouse-down signal. Wide enough to absorb network-event delivery jitter and a busy renderer; short
 * enough that the PREVIOUS click's record is not mistaken for this one when the user clicks the
 * parent document and then a WebView iframe in quick succession.
 */
const PARENT_POINTER_DOWN_CORRELATION_MS = 150;

/**
 * The most recent pointerdown seen in the parent document, where overlays render. Clicks inside a
 * WebView iframe never reach the parent document, so their absence here is what identifies an
 * app-window mouse-down signal as having landed inside a WebView.
 */
let lastParentPointerDown: { time: number; insideOverlay: boolean } | undefined;

/**
 * Resets the parent-document pointerdown record and the focus-return state (open overlays' focus
 * records and the last focused tab). Exported for use in tests only, so one test's recorded click
 * cannot correlate with the next test's input signal and no test inherits another's focus state.
 *
 * @internal
 */
export function resetAppWindowInputState(): void {
  lastParentPointerDown = undefined;
  lastFocusedTabId = undefined;
  focusRecords.clear();
  resetOverlayFocusReturnMarks();
}

/**
 * The overlays an app-window input signal is allowed to dismiss: everything open when the signal
 * arrives, minus an overlay created inside the creation grace window.
 *
 * Capturing the IDs up front is what keeps a click from closing an overlay it opened itself: an
 * overlay created after the signal (the usual order — the main process's hook runs before any frame
 * processes the click) is simply not in the set. The grace exclusion covers the reverse race, where
 * a busy renderer processes the click and creates the overlay before the signal is delivered. Old
 * overlays stay dismissable either way, which a blanket grace check would prevent.
 */
function getDismissableOverlayIds(): Set<string> {
  const ids = new Set(getOverlays().map((overlay) => overlay.id));
  if (lastOverlayCreatedId && isWithinOverlayCreationGrace()) ids.delete(lastOverlayCreatedId);
  return ids;
}

/**
 * Dismiss transient overlays on a mouse-down or Escape anywhere in the app window, as announced by
 * the main process. Its input hooks see every frame, including WebView iframes whose events never
 * reach the parent document, so this is what closes an overlay when the user clicks or presses
 * Escape inside a WebView.
 *
 * Dismissing is idempotent (an overlay resolves once), so overlapping with the handling a frame
 * does for itself — Radix's outside-click dismissal, a WebView's own Escape handling — is safe.
 */
function handleAppWindowInput(event: AppWindowInputEvent): void {
  // Every mouse-down in the app arrives here, so nothing dismissable is the common path
  const dismissableOverlayIds = getDismissableOverlayIds();
  if (dismissableOverlayIds.size === 0) return;

  if (event.kind === 'escape') {
    // Escape closes the topmost surface only, so a stack of overlays unwinds one press at a time
    // (Dismissal Patterns → Accessibility in the platform-bible-react guidelines). The topmost
    // overlay is found WITHOUT filtering any type out: when it is a modal dialog, this press
    // belongs to the modal's own shell, and dismissing anything BENEATH it would unwind two
    // surfaces on one press (the shell answers for the modal while this branch answered for the
    // overlay under it). The same one-surface rule covers an overlay still inside its creation
    // grace: it is the topmost surface, so nothing under it is dismissed either.
    const topmost = getTopmostOverlay(() => true);
    if (!topmost || topmost.type === 'modalDialog') return;
    if (!dismissableOverlayIds.has(topmost.id)) return;
    // A command palette whose requesting session claims Escape (`keyForwarding`) is closed by that
    // session: the key reaches it either directly (a passive palette never takes focus) or
    // forwarded from the palette. Dismissing it here as well races that keydown, which this signal
    // usually wins, and a session that finds its palette already gone no longer claims the key, so
    // the SAME press then also reaches whatever the session sits in - closing a footnotes pane row
    // editor along with the marker palette opened in it.
    if (topmost.type === 'commandPalette' && topmost.request.keyForwarding?.keys.includes('Escape'))
      return;
    dismissTransientOverlays('escape', new Set([topmost.id]));
    return;
  }

  setTimeout(() => {
    const recentParentPointerDown =
      lastParentPointerDown &&
      performance.now() - lastParentPointerDown.time < PARENT_POINTER_DOWN_CORRELATION_MS
        ? lastParentPointerDown
        : undefined;
    // Consume-once: this record correlates ONE app-window signal with ONE parent pointerdown.
    // Left in place, an already-consumed value could satisfy a LATER signal still inside the
    // correlation window — a follow-up click inside a WebView would inherit the previous
    // click's "inside overlay" verdict and skip a dismissal it should have performed.
    lastParentPointerDown = undefined;
    // Clicking overlay content (a palette item, a popover's body) is interacting with the overlay,
    // not clicking away from it. Everything else dismisses, including a click with no recent
    // parent-document pointerdown — that one landed inside a WebView iframe, which is always
    // outside the overlay.
    if (recentParentPointerDown?.insideOverlay) return;

    dismissTransientOverlays('clickAway', dismissableOverlayIds);
  }, APP_WINDOW_INPUT_DEFER_MS);
}

/** Set up scroll, tab change, blur, and app-window input listeners */
function registerAutoDismissListeners(): void {
  // Dismiss context menus and popovers on scroll (capturing phase to catch scroll events from
  // any element in the parent document's DOM tree). Note: scroll events inside iframes don't
  // propagate to the parent window, so this only catches parent-document scrolls.
  // Popovers are hover-initiated and lose context when the anchor scrolls away; programmatic
  // popovers that need to survive scroll should live within the iframe boundary instead.
  // Command palettes are intentionally NOT dismissed on scroll — they contain a scrollable list.
  window.addEventListener(
    'scroll',
    (e) => {
      // Don't dismiss overlays when scrolling inside overlay content (e.g., popover with overflow,
      // or a tab menu taller than the window)
      if (
        e.target instanceof Element &&
        e.target.closest(
          '[data-overlay-popover], [data-overlay-command-palette], [data-overlay-tab-menu]',
        )
      )
        return;

      dismissAll('contextMenu', 'tabMenu', 'popover');
    },
    { capture: true },
  );

  // Dismiss context menus, command palettes, and popovers (except those with
  // dismissOnClickOutside: false) on window blur
  window.addEventListener('blur', () => {
    // Skip if an overlay was just created — focus shifts from panel activation can trigger blur
    if (isWithinOverlayCreationGrace()) return;

    dismissTransientOverlays('windowBlur');
  });

  // Record every parent-document pointerdown, and whether it landed on overlay content, so an
  // app-window mouse-down signal can tell a click in the parent document from one inside a WebView
  // iframe. Capture phase so a handler that stops propagation cannot hide the click.
  document.addEventListener(
    'pointerdown',
    (e) => {
      // The press a window blur produces in this document is not a click, and recording it would
      // make the app-window mouse-down that follows look like a click on overlay content.
      if (isWindowBlurPress(e)) return;
      lastParentPointerDown = {
        time: performance.now(),
        insideOverlay: e.target instanceof Element && !!e.target.closest(OVERLAY_CONTENT_SELECTOR),
      };
    },
    { capture: true },
  );

  // Dismiss overlays on a mouse-down or Escape anywhere in the app window, including inside
  // WebView iframes
  getNetworkEvent(EVENT_NAME_ON_DID_APP_WINDOW_INPUT)(handleAppWindowInput);

  // Dismiss overlays when the focused tab changes
  let lastTrackedFocusId: string | undefined;
  windowService
    .subscribeFocus(undefined, (focusSubject) => {
      if (isPlatformError(focusSubject)) return;

      // Determine the id of the newly focused subject (undefined for 'other')
      const newFocusId = focusSubject.focusType === 'other' ? undefined : focusSubject.id;
      if (newFocusId) lastFocusedTabId = newFocusId;

      // Only dismiss if focus actually moved to a different tab/webView
      if (newFocusId === lastTrackedFocusId) return;
      lastTrackedFocusId = newFocusId;

      // Skip if an overlay was just created — right-clicking a different panel causes focus
      // changes that would otherwise immediately dismiss the just-created context menu
      if (isWithinOverlayCreationGrace()) return;

      // Focus moving INTO an overlay is interacting with it, not leaving it — clicking a palette's
      // own search input must not close that palette. Overlays live in the parent document, so
      // detectFocus classifies focusing one as leaving the webview; check whether the newly active
      // element actually sits inside overlay content before dismissing. OVERLAY_CONTENT_SELECTOR is
      // shared with the app-window input listener so both spare the same content, anchored or not.
      const active = document.activeElement;
      if (active?.closest(OVERLAY_CONTENT_SELECTOR)) return;

      dismissAll('contextMenu', 'tabMenu', 'commandPalette', 'popover');
    })
    .catch((err) => logger.warn(`Failed to subscribe to window focus changes: ${err}`));
}

/** Initialize the overlay service. Called during renderer startup. */
export async function startOverlayService(): Promise<void> {
  registerAutoDismissListeners();
  logger.info('Overlay service started');
}
