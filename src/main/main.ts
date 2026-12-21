/**
 * This module executes inside of electron's main process. You can start electron renderer process
 * from here and communicate with the other processes through IPC.
 *
 * When running `npm run build` or `npm run build:main`, this file is compiled to `./src/main.js`
 * using webpack. This gives us some performance wins.
 */

import {
  app,
  BrowserWindow,
  dialog,
  type MessageBoxOptions,
  ipcMain,
  powerMonitor,
  RenderProcessGoneDetails,
  screen,
  session,
  shell,
} from 'electron';
import os from 'os';
import path from 'path';
// Removed until we have a release. See https://github.com/paranext/paranext-core/issues/83
/* import { autoUpdater } from 'electron-updater'; */
import '@main/global-this.model';
import '@node/utils/log-archiver.util';
import { announceAppWindowInput, startAppWindowInputEvent } from '@main/app-window-input.util';
import {
  announceAppWillShutDown,
  announceExtensionHostStopped,
  startLifecycleEvents,
} from '@main/lifecycle-events.util';
import { registerExtensionHostStoppedStateCommand } from '@main/extension-host-stopped-state.command';
import { subscribeCurrentMacosMenubar } from '@main/platform-macos-menubar.util';
import { getVerseNavigationCommand } from '@main/verse-navigation-shortcuts.util';
import { getPhysicalHistoryNavigationDirection } from '@main/reference-history-keyboard.util';
import { createInterfaceScaling } from '@main/interface-scaling.util';
import { matchAppChord, runAppChord } from '@main/app-chords.util';
import { openTermsOfServiceWindow } from '@main/terms-of-service-window';
import chroma from 'chroma-js';
import {
  APP_NAME,
  APP_URI_SCHEME,
  APP_VERSION,
  startAppService,
} from '@main/services/app.service-host';
import { startDialogServiceRouter } from '@main/services/dialog.service-router';
import { startUsersnapServiceRouter } from '@main/services/usersnap.service-router';
import { startBookChapterControlServiceRouter } from '@main/services/book-chapter-control.service-router';
import {
  applyPendingFirstRunReset,
  startFirstRunServiceRouter,
} from '@main/services/first-run.service-router';
import { startOnboardingTourServiceRouter } from '@main/services/onboarding-tour.service-router';
import { startScrollGroupNavigationCommands } from '@main/services/scroll-group-navigation.commands';
import { startDataProtectionService } from '@main/services/data-protection.service-host';
import { registerDisplayMediaRequestHandler } from '@main/services/display-media-request.util';
import { registerUsersnapNetworkErrorLogging } from '@main/services/usersnap-network-error-log.util';
import { registerPapiPortRequestBlock } from '@main/services/papi-port-request-block.util';
import { registerAppUriScheme } from '@main/services/app-uri-scheme-registration.util';
import { dotnetDataProvider } from '@main/services/dotnet-data-provider.service';
import { enhancedResourceProtocolService } from '@main/services/enhanced-resource-protocol.service';
import { extensionAssetProtocolService } from '@main/services/extension-asset-protocol.service';
import { extensionHostService } from '@main/services/extension-host.service';
import { stopChildProcessesInOrder } from '@main/services/process-shutdown-order.util';
import { startNetworkObjectStatusService } from '@main/services/network-object-status.service-host';
import { registerPowerMonitorListeners } from '@main/services/power-monitor-logging.service';
import { startProjectLookupService } from '@main/services/project-lookup.service-host';
import {
  deferAutomaticSyncForSession,
  getAutomaticSyncConsent,
} from '@main/first-run-consent.util';
import {
  performShutdownTasks,
  performWindowCloseTasks,
  resumeSyncQueue,
  shouldResumeSyncQueue,
  startWindowCloseTasksWithoutWaiting,
} from '@main/shutdown-tasks';
import type { WindowCloseDecision } from '@main/services/window-close-decision.service';
import { performStartupTasks } from '@main/startup-tasks';
import { startNotificationServiceRouter } from '@main/services/notification.service-router';
import {
  flushPersistedScrollGroupState,
  getScrollGroupStateForNewWindow,
  startScrollGroupServiceHost,
} from '@main/services/scroll-group.service-host';
import {
  flushPersistedThemeState,
  getCurrentThemeForNewWindow,
  getCurrentThemeSync,
  onDidChangeCurrentTheme,
  startThemeServiceHost,
} from '@main/services/theme.service-host';
import {
  getWindowIdsWithServiceShard,
  getWindowServiceShard,
  onDidRegisterWindowServiceShard,
  startWindowServiceRouter,
} from '@main/services/window.service-router';
import {
  canStartupSyncFireNow,
  isAppQuitRequested,
  isAppShuttingDown,
  markQuitRequested,
  resetShutdownLatchesForNewSession,
  runShutdownTasksOnce,
  shouldWindowCloseAbortReadinessWait,
  whenQuitRequested,
} from '@main/services/shutdown-latch.service';
import { setAppShutdownSignal } from '@main/services/rpc-server';
import {
  getWebViewShard,
  setWebViewWindowCreator,
  startWebViewServiceRouter,
} from '@main/services/web-view.service-router';
import {
  addWindow,
  announceRoutingTargetChange,
  countWindowsThatCouldBeTheLastOne,
  focusWindow,
  getFocusedWindowId,
  getTargetWindowId,
  getTrackedWindows,
  getWindowById,
  getWindowIdOf,
  getWindows,
  handleWindowBlurred,
  isApplicationFocused,
  isWindowAbandoned,
  isWindowClosing as isWindowMarkedClosing,
  isWindowTracked,
  isWindowReady,
  wasWindowEverReady,
  markWindowAbandoned,
  markWindowClosing,
  markWindowNotClosing,
  markWindowNotReady,
  markWindowReady,
  removeWindow,
  setFocusedWindowId,
  setWindowPendingContentPredicate,
  startFocusedWindowIdEvent,
} from '@main/services/window-state.service';
import {
  closeAllPorts as closeAllPapiPorts,
  closeWindowPort as closePapiPortForWindow,
  registerWindow as registerWindowWithPapiPortBroker,
} from '@main/services/papi-port-broker.service';
import { confirmCloseAllWindows } from '@main/services/close-all-prompt.service';
import { decideWindowClose } from '@main/services/window-close-decision.service';
import {
  assignEntryToWindow,
  handleWindowRemoved,
  initializeWindowLayoutPersistence,
  isWindowPendingContent,
  loadWindowLayouts,
  markWindowPendingContent,
  isPrimaryWindow,
  getEntryByWindowId,
  getPreservedEntryIds,
  setMainWindowId,
  setModeSwitchClosePredicate,
  setPendingContentChangeListener,
  trackLegacyWindow,
  trackNewWindow,
  updateWindowBounds,
  writeNow,
} from '@main/services/window-layout-persistence.service';
import { createWindowEmptinessHandler } from '@main/services/window-emptiness.util';
import {
  SELF_FOCUS_WINDOW_MS,
  forgetWindowBounce,
  forgetWindowWithholding,
  hasWindowBouncedFocusBack,
  isWindowAwaitingFirstActivation,
  noteWindowBouncedFocusBack,
  noteWindowWithheldFromActivation,
  shouldBounceFocusBack,
  shouldFlashOnReveal,
  planWindowActivation,
  shouldRevealAfterLoadFailure,
  shouldRevealAfterRendererGone,
} from '@main/window-activation.util';
import {
  clearModeSwitchClose,
  undoModeSwitchClose,
  getCachedInterfaceMode,
  getSwitchGeneration,
  handleInterfaceModeChanged,
  initializeModeSwitchOrchestration,
  isAdditionalWindowRefusedInSimpleMode,
  isClosingForModeSwitch,
  seedInterfaceMode,
} from '@main/services/interface-mode-windows.service';
import { summarizeWindows } from '@main/window-summary.util';
import {
  DEFAULT_WINDOW_HEIGHT,
  DEFAULT_WINDOW_WIDTH,
  areCapturedBoundsTrustworthy,
  correctBoundsForDisplayScale,
  trackDisplaySettle,
  type DisplaySettleState,
  ensureBoundsVisibleOnSomeDisplay,
  getTearOffWindowBounds,
  TEAR_OFF_MIN_HEIGHT_PX,
} from '@main/window-bounds.util';
import type { NewWindowPlacement } from '@shared/models/tab-drag.model';
import {
  handleTabDragWindowClosed,
  startTabDragSessionService,
} from '@main/services/tab-drag-session.service';
import {
  decideRendererCrashReload,
  MAX_CONSECUTIVE_RENDERER_CRASH_RELOADS,
  NO_RENDERER_CRASH_RELOADS_YET,
} from '@main/renderer-crash-reload-budget.util';
import { keepsItsEntryOnClose } from '@main/window-entry-disposition.util';
import {
  chooseNoticeParentWindowId,
  decideAbandonedWindowNotice,
  eligibleNoticeParentCandidates,
  shouldStillCloseAbandonedWindow,
  type AbandonedWindowNoticeParent,
} from '@main/abandoned-window-notice.util';
import {
  WINDOW_EMPTIED_REQUEST_TYPE,
  type WindowBoundsState,
  type WindowLayoutEntry,
  type WindowRectangle,
} from '@shared/data/window-layout-persistence.model';
import { HANDLE_URI_REQUEST_TYPE } from '@node/services/extension.service-model';
import {
  CommandLineArgs,
  getCommandLineArgument,
  getCommandLineSwitch,
} from '@node/utils/command-line.util';
import { resolveHtmlPath } from '@node/utils/util';
import {
  DEV_MODE_QUERY_PARAMETER,
  IS_MAIN_WINDOW_QUERY_PARAMETER,
  LOG_LEVEL_QUERY_PARAMETER,
  SCROLL_GROUP_STATE_QUERY_PARAMETER,
  STARTUP_MARK_PROCESS_START,
  STARTUP_MARKS_QUERY_PARAMETER,
  THEME_STATE_QUERY_PARAMETER,
  USERSNAP_SPACE_API_KEY,
  WINDOW_AWAITING_FIRST_ACTIVATION_QUERY_PARAMETER,
  WINDOW_ID,
} from '@shared/data/platform.data';
import { GET_METHODS, INTENTIONAL_CLOSE_CODE } from '@shared/data/rpc.model';
import { PROJECT_INTERFACE_PLATFORM_BASE } from '@shared/models/project-data-provider.model';
import { WINDOW_MIN_WIDTH_PX } from '@shared/models/window-constraints.model';
import * as commandService from '@shared/services/command.service';
import { localizationService } from '@shared/services/localization.service';
import { logger } from '@shared/services/logger.service';
import { readFile } from 'fs/promises';
import {
  getFeedbackComputerName,
  getFeedbackLogs,
  getFeedbackSystemDetails,
} from '@main/services/feedback-report-sources.util';
import {
  networkObjectService,
  onDidCreateNetworkObject,
} from '@shared/services/network-object.service';
import * as networkService from '@shared/services/network.service';
import { get } from '@shared/services/project-data-provider.service';
import { settingsService } from '@shared/services/settings.service';
import { settingsServiceDataProviderName } from '@shared/services/settings.service-model';
import { initialize as initializeSharedStoreService } from '@shared/services/shared-store.service';
import { markStartup, markStartupOnce } from '@shared/utils/startup-timing.util';
import { SerializedRequestType } from '@shared/utils/util';
import { CommandNames, SettingTypes } from 'papi-shared-types';
import {
  adjustZoomFactor,
  getErrorMessage,
  isPlatformError,
  LocalizeKey,
  serialize,
  ThemeDefinitionExpanded,
  UnsubscriberAsync,
  UnsubscriberAsyncList,
  wait,
  waitForDuration,
} from 'platform-bible-utils';

// #region Helper functions

/** Keeps every window at the zoom factor setting (interface scaling) */
const interfaceScaling = createInterfaceScaling({
  get: () => settingsService.get('platform.zoomFactor'),
  subscribe: (callback) =>
    settingsService.subscribe('platform.zoomFactor', callback, { retrieveDataImmediately: false }),
  onDidCreateNetworkObject,
  settingsProviderName: settingsServiceDataProviderName,
});

/**
 * Save the zoom factor to settings
 *
 * @param factor The zoom factor to save
 */
const setZoomFactor = async (factor: number): Promise<void> => {
  try {
    await settingsService.set('platform.zoomFactor', factor);
  } catch (e) {
    logger.warn(`Failed to save zoom factor to settings: ${getErrorMessage(e)}`);
  }
};

/** Increase the zoom factor of all application windows by one step (0.1), up to 3.0 */
const zoomIn = async () => {
  const currentZoom = await interfaceScaling.read();
  const newZoom = adjustZoomFactor(currentZoom, 1);
  if (newZoom !== currentZoom) await setZoomFactor(newZoom);
};

/** Decrease the zoom factor of all application windows by one step (0.1), down to 0.5 */
const zoomOut = async () => {
  const currentZoom = await interfaceScaling.read();
  const newZoom = adjustZoomFactor(currentZoom, -1);
  if (newZoom !== currentZoom) await setZoomFactor(newZoom);
};

// #endregion

// #region Prevent multiple instances of the app. This needs to stay at the top of the app!

// Prevent multiple instances because an instance launched after the first is likely a URL redirect
// to our protocol client. We handle URI redirects below in `second-instance`

/** Whether this is the first instance of this application. */
const isFirstInstance = app.requestSingleInstanceLock();

if (!isFirstInstance) {
  logger.info(
    `Application launched but not first instance. Exiting. This probably means the application just handled a URL. process.argv: ${process.argv}`,
  );
  app.exit();
}

// #endregion

const PROCESS_CLOSE_TIME_OUT_MS = 2000;

/**
 * How long a window gets to finish closing on its own before it is destroyed outright.
 *
 * Generous next to the page teardown it is waiting for — pruning this window's stored web view
 * state — because the only cost of waiting is a window that is already on its way out staying on
 * screen a moment longer.
 */
const WINDOW_CLOSE_TIME_OUT_MS = 10000;

/**
 * How long to wait for the abandoned-window notice's localized strings before showing it in
 * English.
 *
 * Short on purpose: the window is already unreachable and the notice is what tells the user so, and
 * a wait long enough to notice is worse than untranslated text.
 */
const NOTICE_LOCALIZE_TIME_OUT_MS = 3000;

/** How long to coalesce a window's resize/move events before capturing its bounds */
const BOUNDS_CAPTURE_DEBOUNCE_MS = 100;
// A window that has just crossed to another display is left untrusted for longer than this
// debounce — see `DISPLAY_SETTLE_MS` in `window-bounds.util.ts`, which says why.

/**
 * How a window being created relates to the persisted window-layouts structure: it restores a saved
 * entry, it is the single window of a legacy startup (no structure — its renderer falls back to the
 * pre-multi-window saved layout, placed at the previous bounds keeper's state), or — when omitted —
 * it is a new mid-session window that starts empty.
 */
type WindowRestoreInfo =
  | { kind: 'entry'; entry: WindowLayoutEntry }
  /** A window re-created for an entry a previous power session left behind. */
  | { kind: 'preserved-entry'; entry: WindowLayoutEntry }
  | { kind: 'legacy'; boundsState?: WindowBoundsState };

/** Height of the custom title bar buttons on Windows */
const TITLE_BAR_BUTTON_HEIGHT = 47;
/** Background color of the window buttons in the custom title bar on Windows */
const TITLE_BAR_BUTTON_BACKGROUND_COLOR = 'hsla(0, 0%, 100%, 0)'; // transparent button background until hovered

/**
 * If this is `true`, we will restart soon. Not just using `isAppQuitting` because we need to make
 * sure we only run `relaunch` once which has a slightly different use case than `isAppQuitting`
 */
let willRestart = false;

// Add unhandled exception and rejection handlers
process.on('uncaughtException', (error) => {
  logger.error(`Unhandled exception in main process: ${getErrorMessage(error)}`);
});

process.on('unhandledRejection', (reason) => {
  logger.error(`Unhandled promise rejection in main process, reason: ${getErrorMessage(reason)}`);
});

/**
 * Open a link in the browser following the restrictions we put in place in Platform.Bible
 *
 * Make sure not to allow just any link. See
 * https://benjamin-altpeter.de/shell-openexternal-dangers/
 */
async function openExternal(url: string) {
  if (
    !url.startsWith('https://') &&
    !url.startsWith('mailto:') &&
    !url.startsWith(`${APP_URI_SCHEME}://`)
  )
    throw new Error(
      `External URL must start with 'https://', 'mailto:' or '${APP_URI_SCHEME}://: ${url}`,
    );
  try {
    await shell.openExternal(url);
  } catch (e) {
    logger.warn(getErrorMessage(e));
    throw e;
  }

  return true;
}

async function main() {
  // This is the run boundary the startup-waterfall parser keys on (main + process-start).
  markStartup(STARTUP_MARK_PROCESS_START);

  // Before the first socket can close: main owns the shutdown latch, and the socket-close handler
  // that needs it deliberately does not import it. See `setAppShutdownSignal`.
  setAppShutdownSignal(isAppShuttingDown);

  // The network service has to start first, and it uses the shared store after initialization
  try {
    await networkService.initialize();
  } catch (error) {
    // Everything below — including the `app.whenReady()` that creates windows and the quit
    // handlers — is registered further down in this function, so letting this reject would leave a
    // live process with no window, no way to quit, and the single-instance lock still held, which
    // blocks every later launch too. Exit instead, so the failure is visible and relaunch works.
    logger.error(
      `Could not start the PAPI network service, so the app cannot run: ${getErrorMessage(error)}`,
    );
    app.exit(1);
    return;
  }
  markStartup('network-service-up');
  await initializeSharedStoreService(networkService);

  // Register the app-window input event so the window's mouse/keyboard hooks below can announce
  // the gestures that dismiss transient overlays
  await startAppWindowInputEvent();

  // Register the lifecycle events, then forward the extension host service's unexpected stops to
  // every window. Subscribed before the extension host is started further down, so the very first
  // process is covered too.
  await startLifecycleEvents();
  extensionHostService.onDidStopUnexpectedly(announceExtensionHostStopped);
  // Registered this early so a window that connects while main is still starting up can already ask
  // whether the extension host stopped; a later registration would answer it "no handler". A failure
  // costs only that catch-up, so it is logged rather than aborting startup.
  try {
    await registerExtensionHostStoppedStateCommand();
  } catch (error) {
    logger.error(
      `Failed to register platform.getExtensionHostStoppedState; windows opened after a stop will not show the notice: ${getErrorMessage(error)}`,
    );
  }

  // Register the focused-window-id event so the `focus`/`blur` handlers wired up per window below
  // can announce every change made through `setFocusedWindowId`/`removeWindow`
  await startFocusedWindowIdEvent();

  // The network object status service relies on seeing everything else start up later
  await startNetworkObjectStatusService();

  // The project lookup service relies on the network object status service
  await startProjectLookupService();

  // Claim every app-global network name before any window is created, so a renderer never has to
  // race for one. The service routers claim generic names (e.g. "WebViewService",
  // "platform.openSettings") that renderers answer for behind window-scoped shards; the scroll group
  // and theme service hosts claim names they answer for themselves, since a scroll group and the
  // theme are app-global rather than per window.
  // Started together rather than one after another: each claims its own set of names and none reads
  // anything another one registers, so serializing them only adds their round trips together on the
  // startup path every window is waiting behind.
  // Settled rather than raced to the first rejection: they run together, so `Promise.all` would
  // report whichever failed first and discard what the others went on to say. Startup still stops
  // here — a name that never registered is one nothing answers for the rest of the session — it just
  // stops naming everything that went wrong instead of one thing.
  const globalServiceStarts = [
    { name: 'WebView service router', started: startWebViewServiceRouter() },
    { name: 'dialog service router', started: startDialogServiceRouter() },
    { name: 'Usersnap service router', started: startUsersnapServiceRouter() },
    {
      name: 'BookChapterControl service router',
      started: startBookChapterControlServiceRouter(),
    },
    { name: 'onboarding tour service router', started: startOnboardingTourServiceRouter() },
    { name: 'first-run service router', started: startFirstRunServiceRouter() },
    { name: 'scripture navigation commands', started: startScrollGroupNavigationCommands() },
    { name: 'notification service router', started: startNotificationServiceRouter() },
    { name: 'window service router', started: startWindowServiceRouter() },
    { name: 'scroll group service host', started: startScrollGroupServiceHost() },
    { name: 'theme service host', started: startThemeServiceHost() },
    { name: 'tab drag session service', started: startTabDragSessionService() },
  ];
  const globalServiceOutcomes = await Promise.allSettled(
    globalServiceStarts.map(({ started }) => started),
  );
  const failedGlobalServiceNames = globalServiceOutcomes
    .map((outcome, index) => {
      if (outcome.status === 'fulfilled') return undefined;
      const { name } = globalServiceStarts[index];
      logger.error(`Failed to start the ${name}: ${getErrorMessage(outcome.reason)}`);
      return name;
    })
    .filter((name) => name !== undefined);
  if (failedGlobalServiceNames.length > 0)
    throw new Error(
      `Could not start the app-global services in main: ${failedGlobalServiceNames.join(', ')}. Each failure is logged above.`,
    );

  // Follow the zoom factor setting. Not awaited, as in the theme service host: resolving a provider
  // that is not registered yet spends the whole RPC retry budget, and the extension host that
  // registers this one is only spawned below.
  // TODO(PT-4807): after an extension-host restart the settings service still holds the old
  // provider, so re-subscribing fails and zoom changes stop until the app restarts.
  interfaceScaling.startFollowingSetting();

  // Window layout persistence must register its request handlers before any window exists so a
  // renderer's layout load can never race the registration
  await initializeWindowLayoutPersistence();

  // The routing target passes over a window that is still waiting for its routed content the same
  // way it passes over one whose close has begun: the window takes OS focus the moment it is
  // shown, and anything focus-routed into it before its content arrives is destroyed if the
  // operation that created it fails and closes it. Injected because the pending-content mark lives
  // with window-layout persistence, which the window-state tracker does not import.
  setWindowPendingContentPredicate(isWindowPendingContent);
  // The other half of that injection: the tracker reads the mark but has nothing to tell it the
  // mark changed, so a window gaining or losing one moves the routing target with no event —
  // leaving the routers that hold a resolved shard pointed at the window routing just left.
  setPendingContentChangeListener(announceRoutingTargetChange);

  // Same reasoning as above: a window can report itself empty as soon as it exists, so the handler
  // that decides what happens next must already be registered
  const handleWindowEmptied = createWindowEmptinessHandler({
    // Which windows may stand in as another window's reason to close is the window-state tracker's
    // rule, whole — see `countWindowsThatCouldBeTheLastOne` for what it leaves out and why
    countWindows: countWindowsThatCouldBeTheLastOne,
    // The primary reopens Home when emptied rather than closing; only its ✕ and Quit close it
    isPrimaryWindow,
    closeWindow: (windowId) => getWindowById(windowId)?.close(),
    // A report names its own subject and arrives over the network, so the id is the caller's word.
    // The tracker is what knows whether that word describes a window this process has.
    isWindowTracked,
    markWindowClosing,
    // The shared registry, not only this handler's own decisions: a window the user is closing can
    // report empty mid-teardown, and it must get the same "closing" answer instead of a second close
    isWindowClosing: isWindowMarkedClosing,
    // The reporting window's own reading, asked whenever the answer could still change — a close
    // for most windows, or the primary's Home dock for the primary
    hasContentArrivedSinceEmptyReport: async (windowId) => {
      // A window that is not serving requests cannot be asked, and waiting on one that will never
      // answer would hold up every window's decision behind it. `false` is what the handler reads
      // as "could not tell" — the same answer as "still empty," since either way the report
      // stands: it was the window's own word about its own dock.
      if (!isWindowReady(windowId)) return false;
      const shard = await getWebViewShard(windowId);
      if (!shard) return false;
      return shard.hasContentArrivedSinceEmptyReport();
    },
  });
  await networkService.registerRequestHandler(
    WINDOW_EMPTIED_REQUEST_TYPE,
    async (...args) => handleWindowEmptied(args[0], args[1]),
    {
      method: {
        'x-experimental': true,
        summary: "Report a window's dock empty and learn whether it closes or docks Home",
        params: [
          {
            name: 'windowId',
            required: true,
            summary: 'Id of the window reporting itself empty',
            schema: { type: 'string' },
          },
          {
            name: 'reason',
            required: true,
            summary: 'Why the window is empty',
            schema: { type: 'string', enum: ['emptied-by-removal', 'born-empty'] },
          },
        ],
        result: {
          name: 'return value',
          summary:
            'Whether the window should dock Home, that it is being closed, or that it should stay as it is because content reached it after it reported',
          schema: { type: 'object' },
        },
      },
    },
  );

  // A window is tracked and takes OS focus the moment it is shown, but it cannot serve a routed
  // call until its renderer has registered. Its window service shard appearing is that signal, and
  // routing waits for it rather than following focus alone — see `getTargetWindowId`.
  onDidRegisterWindowServiceShard((readyWindowId) => markWindowReady(readyWindowId));
  // The index has been listening since its module was evaluated, which is well before this line,
  // and the announcement it heard is never repeated. Reconciling here is what makes the two
  // orderings equivalent, so a window that registered in the meantime is not left unroutable for
  // the rest of the session.
  getWindowIdsWithServiceShard().forEach((readyWindowId) => markWindowReady(readyWindowId));

  // The .NET data provider relies on the network service and nothing else
  dotnetDataProvider.start();

  // TODO (maybe): Wait for signal from the .NET data provider process that it is ready

  // Need to start the data protection service before starting the extension host because extensions
  // use it
  await startDataProtectionService();

  // Need to start the app service before starting the extension host because extensions use it
  await startAppService();

  // The extension host service relies on the network service.
  // Extensions inside the extension host might rely on the .NET data provider and each other
  // Some extensions inside the extension host rely on the renderer to accept 'getWebView' commands.
  // The renderer relies on the extension host, so something has to break the dependency loop.
  // For now, the dependency loop is broken by retrying 'getWebView' in a loop for a while.
  await extensionHostService.start(PROCESS_CLOSE_TIME_OUT_MS);
  markStartup('extension-host-forked');

  // TODO (maybe): Wait for signal from the extension host process that it is ready (except 'getWebView')
  // We could then wait for the renderer to be ready and signal the extension host

  // Signals for the fire-and-forget startup tasks:
  //
  // - `startupTasksAbort` stops the startup tasks the moment the app starts going down by either
  //   route, quit or last-window close. This is the long-standing behavior and is what Power mode's
  //   boot-race retry loop runs on; nothing about the Simple-mode readiness gate changes it.
  // - `startupReadinessAbort` stops only Simple mode's readiness wait, and is deliberately NOT
  //   aborted by a macOS last-window close: there the app stays resident, the startup tasks run once
  //   per process, and a dock reactivation still wants that session's startup sync. Kept separate so
  //   that exception cannot leak into Power mode's loop.
  // - a window-interactive clock, so a Power-mode startup sync that only registers late isn't fired
  //   onto an editor the user is already using (see performStartupTasks /
  //   STARTUP_SYNC_FRESHNESS_WINDOW_MS).
  const startupTasksAbort = new AbortController();
  const startupReadinessAbort = new AbortController();
  let mainWindowInteractiveAt: number | undefined;

  /**
   * Whether this process has already created a window. Latched for the life of the process, not per
   * session: the command-line and environment flags that describe how to show a window belong to
   * the launch that set them, and nothing that happens afterwards is that launch again.
   */
  let hasCreatedWindowThisProcess = false;

  // Fire-and-forget startup tasks (initial S/R). Must not block window creation. In Simple mode the
  // S/R command is served by the .NET data provider and is driven through the retrying
  // `commandService.sendCommand`. In Power mode the trigger is `runScheduledSessionSync`, which the
  // send-receive extension registers in the extension host (not the .NET data provider) and which
  // performStartupTasks drives via `requestNoRetry` inside its own bounded 120 s boot-race loop —
  // deliberately NOT sendCommand's retry semantics. Either way failures are swallowed internally.
  // Wrapped in an async IIFE per code-style preference for try/catch over `.catch()` chains.
  (async () => {
    try {
      await performStartupTasks({
        abortSignal: startupTasksAbort.signal,
        readinessAbortSignal: startupReadinessAbort.signal,
        // Answers the state neither abort signal can describe: resident, not quitting, no windows —
        // where macOS leaves the app after its last window closes. `getWindows` already filters out
        // destroyed windows, so a window mid-teardown does not keep this true; the latch is what
        // keeps "no window YET" (the app still coming up) from reading as "went windowless".
        canFireStartupSync: () =>
          canStartupSyncFireNow(getWindows().length, hasCreatedWindowThisProcess),
        getWindowInteractiveElapsedMs: () =>
          mainWindowInteractiveAt === undefined
            ? undefined
            : performance.now() - mainWindowInteractiveAt,
      });
    } catch (e) {
      logger.warn(`performStartupTasks threw unexpectedly: ${getErrorMessage(e)}`);
    }
  })();

  // `before-quit` fires ahead of every window's `close`, so recording it here is what lets a
  // window's close handler tell a whole-app quit from a single window closing. Both this and the
  // shared shutdown-task run live in `shutdown-latch.service` because they are per session rather
  // than per process — see `resetShutdownLatchesForNewSession`, called from `createWindow`.
  //
  // Distinct from the `isAppQuitting` guard on `will-quit` further below, which tracks whether that
  // handler's graceful shutdown has already started.
  app.on('before-quit', () => {
    markQuitRequested();
    // Before any window is destroyed, so a window can read its own connection dying a moment later
    // as the quit it is, rather than as a failure. Best effort; see the event's doc.
    announceAppWillShutDown();
  });

  // #region Set up the protocol client to receive navigation to this app's URI scheme

  // Launch the portable app if we're in it; otherwise use the normal path
  const launchPath = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
  const args = process.argv.slice(1);

  function handleUri(uri: string) {
    // A deep link normally arrives while the app is in the background — that is the point of one —
    // so no window has OS focus and the fallback below is the ordinary path, not the edge case. It
    // asks where routed calls go, which is the window the user was last working in; the oldest
    // tracked window would be an arbitrary choice that also repoints routing there by focusing it.
    // Translated through the tracker rather than read off the window: `getFocusedWindow()` answers
    // with a BrowserWindow, whose `id` is Electron's own and names nothing the platform knows.
    // `focusWindow` takes a platform id, and the two are different values for the same window.
    const focusedWindow = BrowserWindow.getFocusedWindow();
    const windowIdToRaise =
      (focusedWindow ? getWindowIdOf(focusedWindow) : undefined) ?? getTargetWindowId();
    // Deliberately NOT gated on `isApplicationFocused()` the way the in-app raises are. That gate
    // exists to stop us pulling the app in front of whatever the user is working in; this path
    // runs precisely when the app does not own the foreground, so the gate would suppress every
    // raise it exists to perform — the user asked for this window by following the link. Raising
    // through the service rather than the `BrowserWindow` directly is what earns the rest: it is a
    // no-op instead of a throw on a window that has closed, so a raise can never drop the URI
    // before it is dispatched below, and an activation the OS refuses leaves the taskbar flashing,
    // which on this path is the whole signal the user gets that the link landed.
    if (windowIdToRaise !== undefined) focusWindow(windowIdToRaise);
    logger.debug(`Main is handling uri ${uri}`);
    // need to use `new URL` instead of `URL.parse` because Node<22.1.0 doesn't have it. Can change
    // when we get there
    let url: URL;
    try {
      url = new URL(uri);
    } catch (e) {
      logger.debug(
        `Main received uri ${uri} but could not parse it. If this does not look like a uri, that probably means the user tried to open the application again. This is likely not a problem. ${e}`,
      );
      return;
    }
    if (url.protocol !== `${APP_URI_SCHEME}:`) {
      logger.warn(`Main received uri ${uri} but protocol does not match ${APP_URI_SCHEME}`);
      return;
    }

    (async () => {
      try {
        await networkService.request(HANDLE_URI_REQUEST_TYPE, uri);
      } catch (e) {
        logger.warn(
          `Main sent request for extension service to handle uri ${uri}, but it threw. ${e}`,
        );
      }
    })();
  }
  // Resolve the path to this file if we're running the electron app itself and passing in this file
  // Note that this condition (`process.defaultApp`) is not quite the same as whether we're
  // packaged, so we're not using `globalThis.isPackaged` here.
  if (process.defaultApp && args.length > 2) args[2] = path.resolve(args[2]);
  registerAppUriScheme(APP_URI_SCHEME, launchPath, args, (protocol, executablePath, protocolArgs) =>
    app.setAsDefaultProtocolClient(protocol, executablePath, protocolArgs),
  );
  if (process.platform === 'darwin') {
    // Use OSX's event to handle navigation
    app.on('open-url', (_event, url) => handleUri(url));
  } else {
    // Non-OSX attempts to launch a second instance to handle navigation; detect and handle
    // accordingly
    app.on('second-instance', (_event, commandLine) => {
      // Handle the URL
      const uri = commandLine[commandLine.length - 1];
      handleUri(uri);
    });
  }

  // #endregion

  // #region Start the renderer

  // Removed until we have a release. See https://github.com/paranext/paranext-core/issues/83
  /* class AppUpdater {
  constructor() {
    autoUpdater.logger = logger;
    autoUpdater.checkForUpdatesAndNotify();
  }
} */

  if (process.env.NODE_ENV === 'production') {
    const sourceMapSupport = await import('source-map-support');
    sourceMapSupport.install();
  }

  const isDebug = process.env.NODE_ENV === 'development' || process.env.DEBUG_PROD === 'true';

  if (isDebug) {
    const electronDebug = await import('electron-debug');
    // electron-debug docks DevTools into the window, which takes roughly 555px of a 1280px-wide
    // window. That is fine for a human, but it silently shrinks the renderer for anything driving
    // the UI, so layout-sensitive automation ends up interacting with a squeezed dock where tabs
    // sit under web views. Automated runs set PT_NO_DEVTOOLS so the window they measure is the
    // window a user would see; F12 still opens DevTools on demand.
    electronDebug.default({ showDevTools: process.env.PT_NO_DEVTOOLS !== 'true' });
  }

  /** Install extensions into the Chromium renderer process */
  async function installExtensions() {
    const installer = await import('electron-devtools-installer');
    const forceDownload = !!process.env.UPGRADE_EXTENSIONS;
    // Not installing React dev tools since they don't work (as of Aug 2025) and may leak memory
    return installer.default([], forceDownload).catch(logger.info);
  }

  function getAssetPath(...paths: string[]): string {
    return path.join(globalThis.resourcesPath, 'assets', ...paths);
  }

  /**
   * Whether focus can be handed back to this window right now.
   *
   * Asked at the moment of the hand-back rather than when the withheld window was created: the
   * window that held focus can have closed since, and one the user has minimized is not somewhere
   * they are working — restoring it would undo their choice, which is the same harm as taking the
   * foreground, pointed the other way.
   */
  const canWindowTakeFocusBack = (
    windowIdToReturnFocusTo: string | undefined,
    withheldWindowId: string,
  ): boolean => {
    if (windowIdToReturnFocusTo === undefined || windowIdToReturnFocusTo === withheldWindowId)
      return false;
    const target = getWindowById(windowIdToReturnFocusTo);
    return !!target && !target.isDestroyed() && !target.isMinimized();
  };

  /** Sets up the electron BrowserWindow renderer process */
  const createWindow = async (
    restoreInfo: WindowRestoreInfo | undefined,
    creationOptions: {
      isUserRequested: boolean;
      pendingContent?: boolean;
      /**
       * Where a window with no saved placement goes and how large it is (a tear-off's window).
       * Already kept on a connected display by its caller
       */
      initialBounds?: WindowRectangle;
    },
    // The platform id comes back alongside the window because this is the only place that has it:
    // it is minted here and is not readable from the BrowserWindow, so a caller that needs to name
    // the window afterwards would otherwise have to look it up by identity.
  ): Promise<{ window: BrowserWindow; windowId: string }> => {
    // Declared by the caller rather than read from focus state, which answers a different question
    // — see `adr-window-activation-is-declared-not-inferred`. Required rather than defaulted so a
    // call site added later has to say which kind of window it is creating.
    const activation = planWindowActivation(creationOptions.isUserRequested);
    // The menu and the `platform.createWindow` command stay live through a quit, because every
    // window sits in `preventDefault()` waiting on the shared shutdown run for as long as that run
    // takes. Opening a window in that gap would start a session the app is in no position to serve:
    // the latch reset below would clear the shared run mid-flight, so a window closing afterwards
    // would start a second one and the windows still waiting would stop waiting for anything.
    // Thrown rather than returned quietly: `platform.createWindow` and the menu item both await
    // this, and resolving with nothing would report a window that does not exist as created.
    // Asked of both routes the app takes down, not just a quit: closing the last window with the X
    // button never sets the quit flag, and that gap is precisely as long as the shared run this
    // guard exists to protect.
    if (isAppShuttingDown())
      throw new Error('Cannot create a window while the application is quitting');

    // Simple mode is single-window, so a second window has nowhere to be: its chrome is hidden,
    // and nothing in that mode offers a way back to it. Thrown for the same reason as the guard
    // above — both callers await this, and resolving with nothing would report a window that does
    // not exist as created. Refuses nothing until the mode is known, which is what lets the
    // startup restore create its windows before the mode read it depends on has landed.
    if (isAdditionalWindowRefusedInSimpleMode(getCachedInterfaceMode(), getWindows().length))
      throw new Error('Cannot create a window in simple interface mode, which is single-window');

    const isFirstWindow = getWindows().length === 0;

    // A window is being created where there were NONE, so the app is alive and whatever brought
    // the last one down is finished. On macOS that is not the same as process start: closing the
    // final window runs the shutdown tasks and leaves the app resident, and reactivating from the
    // dock lands here — so without this the second and every later session would come down without
    // syncing.
    //
    // Only when there were none. A window opened alongside living windows is not a new session,
    // and resetting there replaces the quit signal the close path may already be waiting on: a
    // primary showing the close-all question holds the OLD signal, so a quit afterwards would
    // settle only the new one, the question would never resolve, and the app would sit half-quit
    // with its latch set.
    if (isFirstWindow) resetShutdownLatchesForNewSession();

    // Shutdown tasks paused the sync queue when the previous session's last window closed; the
    // process outlived it (macOS), so the new session's first window resumes it. Not awaited.
    // resumeSyncQueue logs its own failures and never rejects; the catch only guards the floating
    // promise.
    if (shouldResumeSyncQueue(isFirstWindow, hasCreatedWindowThisProcess))
      resumeSyncQueue().catch(() => {});

    // The flags the process was launched with describe how to show the window that launch is
    // producing, and nothing after it. "No windows tracked" is not that window: on macOS the app
    // stays resident after its last window closes, so a dock click — a window the USER asked for —
    // arrives with nothing tracked and would be minimized or maximized by a flag from a launch that
    // is long over.
    const isFirstWindowOfProcess = !hasCreatedWindowThisProcess;
    hasCreatedWindowThisProcess = true;

    // This window's saved placement — its entry's, or the previous single-window keeper's for a
    // legacy startup — validated against the displays connected right now so a window can never
    // come back on a monitor that is gone. A window with no saved placement gets defaults.
    const savedBoundsState =
      restoreInfo?.kind === 'entry' || restoreInfo?.kind === 'preserved-entry'
        ? restoreInfo.entry
        : restoreInfo?.boundsState;
    let boundsState: WindowBoundsState | undefined;
    if (savedBoundsState)
      boundsState = ensureBoundsVisibleOnSomeDisplay(
        savedBoundsState,
        screen.getAllDisplays(),
        screen.getPrimaryDisplay(),
      );
    // A torn-off window's computed size gives way to --window-size below; only automation passes it
    else if (creationOptions.initialBounds) boundsState = { bounds: creationOptions.initialBounds };

    // If --window-size (or --windowSize) is specified, use those dimensions instead of the saved
    // window state. Useful for automation/headless runs on Windows where xvfb is unavailable.
    const windowSizeArg = getCommandLineArgument(CommandLineArgs.WindowSize);
    let windowWidth = boundsState?.bounds?.width ?? DEFAULT_WINDOW_WIDTH;
    let windowHeight = boundsState?.bounds?.height ?? DEFAULT_WINDOW_HEIGHT;
    let sizeMatch: RegExpExecArray | undefined;
    if (windowSizeArg) {
      sizeMatch = /^([1-9]\d*)[x,]([1-9]\d*)$/i.exec(windowSizeArg) ?? undefined;
      if (sizeMatch) {
        windowWidth = Number.parseInt(sizeMatch[1], 10);
        windowHeight = Number.parseInt(sizeMatch[2], 10);
      } else {
        logger.warn(
          `Invalid --window-size value "${windowSizeArg}". Expected format: WIDTHxHEIGHT (e.g. 1920x1080)`,
        );
      }
    }

    // Deliberately no `title` here, and nothing in main may call `setTitle` on a window either.
    // Each renderer names its own window by publishing a page title, which Electron carries to the
    // native title; that is what the OS switcher shows and what other windows read when they offer
    // this one as a move target. A title set from this process does not stick: at construction it
    // lasts only until the renderer publishes its first page title, and a runtime call holds only
    // until the renderer's next page-title change — either way the main process cannot hold a name
    // against the renderer's own naming. Until the renderer's first title arrives, Electron answers
    // `getTitle()` with its own default, which is why `summarizeWindows` reads a window's readiness
    // rather than trusting its title.
    // interface-scaling.spec.ts's `appWindowOptions` mirrors `show`, the title bar options and
    // `webPreferences` here, so keep the two in step
    const newWindow = new BrowserWindow({
      show: activation.showOnCreate,
      ...(boundsState?.bounds ? { x: boundsState.bounds.x, y: boundsState.bounds.y } : {}),
      width: windowWidth,
      height: windowHeight,
      minWidth: WINDOW_MIN_WIDTH_PX,
      // macOS only (other platforms always allow it): automated runs set PT_ALLOW_LARGER_THAN_SCREEN
      // so a window sized for a 1080px-tall layout is not cut down to a laptop screen's work area.
      // Not tied to --window-size: the E2E fixtures size the window with setSize after launch.
      enableLargerThanScreen: process.env.PT_ALLOW_LARGER_THAN_SCREEN === 'true',
      icon: getAssetPath('icon.png'),
      titleBarStyle: 'hidden',
      // re-add window controls
      ...(process.platform !== 'darwin'
        ? {
            titleBarOverlay: {
              height: TITLE_BAR_BUTTON_HEIGHT,
              color: TITLE_BAR_BUTTON_BACKGROUND_COLOR,
            },
          }
        : {}),
      webPreferences: {
        preload: app.isPackaged
          ? path.join(__dirname, 'preload.js')
          : path.join(globalThis.resourcesPath, '.erb/dll/preload.js'),
      },
    });
    // createWindow re-runs mid-session on macOS (app.on('activate') after the window was closed),
    // so once-guard this so a second window-created mark can't land in the latest run and inflate
    // the waterfall's Total span.
    markStartupOnce('window-created');

    // Track this window immediately, which is also where it is given the platform id everything
    // downstream names it by. Electron's own `BrowserWindow.id` is never used past this point, and
    // the id stays valid in the `closed` handler after the window itself is gone.
    //
    // A window restoring a persisted entry is handed that entry's own durable id, rather than a
    // fresh mint, so per-window state keyed by it (see `local-storage.service.ts`) survives the
    // restart.
    const windowId = addWindow(
      newWindow,
      restoreInfo?.kind === 'entry' || restoreInfo?.kind === 'preserved-entry'
        ? restoreInfo.entry.windowId
        : undefined,
    );
    // Before `loadURL` below: the page asks for its PAPI port as soon as its preload runs, so the
    // handler has to exist first. Registered on the WebContents, so it survives reloads.
    //
    // A window is routable only while it has a live PAPI channel and its window service shard has
    // registered over it, so the ready mark follows the channel: it is cleared whenever the window's
    // port closes, and the shard registering over the next port sets it again. A navigation that
    // starts and is abandoned leaves the channel, and the mark, alone; one that completes, or a
    // crash, closes the channel and clears the mark; and a reload that ends on an error page still
    // clears it, because the old page's port has closed.
    registerWindowWithPapiPortBroker(newWindow.webContents, windowId, {
      onPortClosed: () => markWindowNotReady(windowId),
    });
    // A preload error otherwise shows only in that window's DevTools console
    newWindow.webContents.on('preload-error', (_event, preloadPath, error) => {
      logger.error(`Window ${windowId} preload ${preloadPath} failed: ${getErrorMessage(error)}`);
    });

    // Tie the window to its persisted identity so layout persistence can serve and save it. If the
    // entry has gone (the user closed it while this window was starting), `assignEntryToWindow`
    // falls back to tracking this window as a new one rather than adopting whatever moved into its
    // former position.
    if (restoreInfo?.kind === 'entry' || restoreInfo?.kind === 'preserved-entry')
      assignEntryToWindow(windowId, restoreInfo.entry.windowId);
    else if (restoreInfo?.kind === 'legacy') trackLegacyWindow(windowId);
    else trackNewWindow(windowId);

    if (creationOptions?.pendingContent) markWindowPendingContent(windowId);

    // Content that docks into this window before it has ever been raised still calls focus() on its
    // iframe, and a `focus()` inside a window that does not hold OS focus sets that document's
    // active element without activating the window — latently, until the window is next activated.
    // Left unchecked, whichever tab's content lands last would claim that latent focus and decide
    // who owns the caret once the window is finally raised. Recorded here so the open that follows
    // can withhold document focus and leave that decision open until raise time.
    if (activation.revealWhenReady === 'inactive') noteWindowWithheldFromActivation(windowId);
    // Read at the reveal itself (`showInactive()` below), not here: `isApplicationFocused`
    // answers a live question, and this window is created with `show: false`, so nothing between
    // here and that reveal can raise its own `focus` event to consume a stale answer. The window
    // can, though, sit unrevealed for as long as its page takes to load -- long enough for the
    // user to have switched applications since construction. Whether the application held focus
    // immediately BEFORE the reveal is what tells the hand-back apart from raising one of our own
    // windows over whatever the user is in by the time the window actually appears.
    let wasApplicationFocusedBeforeReveal = false;
    /**
     * When the page may still take focus for itself, on the monotonic clock. Set at the reveal,
     * because that is the paint the self-focus rides in on. Outside it, a focus event is a person,
     * and a person's click must not be undone.
     *
     * Monotonic rather than wall-clock: this is a short deadline armed during window startup, which
     * is exactly when the wall clock gets stepped, and a backwards step would leave the hand-back
     * armed long past the paint it exists for.
     */
    let selfFocusWindowClosesAt: number | undefined;

    // Track which window is focused for multi-window command routing
    newWindow.on('focus', () => {
      // Where focus goes back to if this window takes it on its own: the window that actually HELD
      // focus, not the routing target. They diverge — routing walks past a window that is not ready,
      // is closing, or is pending content — and handing focus to a window the user was not in is a
      // worse outcome than the foreground steal being undone.
      //
      // Asked HERE, at the hand-back, for the same reason the other two inputs to this decision are:
      // a window can sit unrevealed for as long as its page takes to load, and the user is free to
      // move to a different window of this app in that time. An answer taken at construction would
      // hand focus to the window they have since left. Nothing has recorded THIS window as the
      // focused one yet — that happens below, past the bounce — so this still names the window they
      // came from, and `canWindowTakeFocusBack` rejects this window in any case.
      const windowIdToReturnFocusTo = getFocusedWindowId();
      // A window held back from the foreground takes focus anyway when its page first paints —
      // nothing in either process calls for it, so it cannot be prevented here, only handed back.
      if (
        shouldBounceFocusBack({
          isAwaitingFirstActivation: isWindowAwaitingFirstActivation(windowId),
          hasAlreadyBouncedFocusBack: hasWindowBouncedFocusBack(windowId),
          // Its state is asked for here too: the window focus would go back to can have closed or
          // been minimized by now, and restoring a window the user put away is the same harm as
          // stealing the foreground, in the other direction.
          canReturnFocusElsewhere: canWindowTakeFocusBack(windowIdToReturnFocusTo, windowId),
          isWithinSelfFocusWindow:
            selfFocusWindowClosesAt !== undefined && performance.now() <= selfFocusWindowClosesAt,
          wasApplicationFocusedBeforeReveal,
        })
      ) {
        noteWindowBouncedFocusBack(windowId);
        // Deliberately NOT recorded as the routing target: this window holds focus for the moment
        // it takes to give it back, and pointing routing at it in that gap would send whatever a
        // caller asks for next to a window the user is not in. The withholding also stays on — the
        // user has still not been in this window.
        if (windowIdToReturnFocusTo !== undefined) focusWindow(windowIdToReturnFocusTo);
        return;
      }
      setFocusedWindowId(windowId);
      // The user is in this window now, so content arriving in it should take focus like anywhere
      // else. One activation is enough — this window stops being a background one for good.
      forgetWindowWithholding(windowId);
      // Stop asking for attention: they are here. Windows does not cancel a flash on activation on
      // its own, which is why `focusWindow` pairs its own flash the same way.
      if (!newWindow.isDestroyed()) newWindow.flashFrame(false);
    });
    // The other half of focus tracking: a blur with no focus following it is the whole application
    // going to the background, which is what isApplicationFocused answers from
    newWindow.on('blur', () => {
      handleWindowBlurred(windowId);
    });

    // Set our custom protocol handler to load assets from extensions
    extensionAssetProtocolService.initialize();

    // Set our custom protocol handler to load Enhanced Resources binary assets (papi-er://)
    enhancedResourceProtocolService.initialize();

    // Restore the saved maximized/full-screen state — unless a valid --window-size was given,
    // which takes precedence and means "exactly this size, in the normal state"
    if (!(windowSizeArg && sizeMatch)) {
      if (boundsState?.isFullScreen) newWindow.setFullScreen(true);
      else if (boundsState?.isMaximized) newWindow.maximize();
    }

    /**
     * This window's current placement for persistence. Mirrors the previous window-state keeper:
     * the normal bounds (and the display they are on) are captured only while the window is in its
     * normal state, so maximizing/minimizing/full-screening cannot overwrite the last normal
     * placement — only flip the flags.
     */
    // On Windows, getBounds() reports a window's size in the PRIMARY display's units rather than
    // the units of the display it is actually on whenever the two differ in scale factor (see
    // correctBoundsForDisplayScale). Every reading of this window's bounds — the settle-clock seed
    // below and every debounced capture — goes through this first, so the settle tracker, the
    // trustworthiness check, and the persisted state all agree on one corrected value; seeding the
    // clock from an uncorrected reading while captures use a corrected one would make the seed
    // disagree with the display the first real capture lands on, costing the seeded wait it exists
    // to save.
    const captureCorrectedBounds = (bounds: WindowRectangle): WindowRectangle => {
      if (process.platform !== 'win32') return bounds;
      const containingDisplay = screen.getDisplayNearestPoint({ x: bounds.x, y: bounds.y });
      const primaryDisplay = screen.getPrimaryDisplay();
      const corrected = correctBoundsForDisplayScale(bounds, containingDisplay, primaryDisplay);
      logger.debug(
        `window bounds captured: raw ${bounds.width}x${bounds.height} on display ${containingDisplay.id} (scale ${containingDisplay.scaleFactor}, primary ${primaryDisplay.scaleFactor}) -> stored ${corrected.width}x${corrected.height}`,
      );
      return corrected;
    };

    // The settle clock is seeded from where the window is being placed, rather than left unknown
    // until the first capture, so a drag away from the creation display starts counting from
    // creation rather than from that later drag. The window's own creation is a landing like any
    // other — Win32 and Chromium can disagree about a freshly created window's DPI on a scaled
    // display the same way they can mid-drag — so a capture on the creation display still has to
    // clear `areCapturedBoundsTrustworthy`'s settle wait before it earns the trust that lets later
    // captures on that same display through at once.
    const initialDisplaySettle = trackDisplaySettle(
      captureCorrectedBounds(newWindow.getBounds()),
      screen.getAllDisplays(),
      { displayId: undefined, since: Date.now() },
      Date.now(),
    );
    /** Which display this window's bounds lie within, and since when — see `trackDisplaySettle` */
    let displaySettle: DisplaySettleState = initialDisplaySettle;

    const captureWindowBoundsState = (): WindowBoundsState => {
      const isMaximized = newWindow.isMaximized();
      const isFullScreen = newWindow.isFullScreen();
      const capturedState: WindowBoundsState = { isMaximized, isFullScreen };
      if (!isMaximized && !isFullScreen && !newWindow.isMinimized()) {
        const { x, y, width, height } = newWindow.getBounds();
        const bounds = captureCorrectedBounds({ x, y, width, height });
        const displays = screen.getAllDisplays();
        const now = Date.now();
        displaySettle = trackDisplaySettle(bounds, displays, displaySettle, now);
        // A placement the platform has not finished agreeing about is left out entirely, the same
        // way a maximized or minimized window's is: `updateWindowBounds` keeps the last one it was
        // given when a capture carries none, so the window keeps the placement it last held rather
        // than gaining a wrong one. See `areCapturedBoundsTrustworthy`.
        if (areCapturedBoundsTrustworthy(bounds, displays, now - displaySettle.since)) {
          capturedState.bounds = bounds;
        }
      }
      return capturedState;
    };

    // Feed this window's placement to layout persistence as it changes, debounced since
    // resize/move fire continuously during a drag
    let boundsCaptureTimeout: ReturnType<typeof setTimeout> | undefined;
    const cancelPendingBoundsCapture = () => {
      if (boundsCaptureTimeout) {
        clearTimeout(boundsCaptureTimeout);
        boundsCaptureTimeout = undefined;
      }
    };
    const captureBoundsSoon = () => {
      cancelPendingBoundsCapture();
      boundsCaptureTimeout = setTimeout(() => {
        boundsCaptureTimeout = undefined;
        if (newWindow.isDestroyed()) return;
        const capturedState = captureWindowBoundsState();
        updateWindowBounds(windowId, capturedState);
        // A placement withheld only because the window has just reached this display is not lost:
        // nothing else will ask again — the window is sitting still, so no further resize or move
        // is coming — so look once more when the settle period is up. The conditions are exactly
        // the ones under which bounds are withheld for that reason and no other, which is what
        // keeps a straddling window (no containing display) or a minimized one from re-arming
        // this forever.
        if (
          !capturedState.bounds &&
          !capturedState.isMaximized &&
          !capturedState.isFullScreen &&
          !newWindow.isMinimized() &&
          displaySettle.displayId !== undefined
        )
          captureBoundsSoon();
      }, BOUNDS_CAPTURE_DEBOUNCE_MS);
    };
    newWindow.on('resize', captureBoundsSoon);
    newWindow.on('move', captureBoundsSoon);

    // Add several listeners to the window to log events
    newWindow.webContents.on('unresponsive', () => logger.warn(`Window ${windowId} unresponsive`));
    newWindow.webContents.on('responsive', () => logger.warn(`Window ${windowId} responsive`));
    // What this window has spent of its crash-reload budget. Per window, because a crash loop is
    // one window's page failing rather than the app's.
    let crashReloadBudget = NO_RENDERER_CRASH_RELOADS_YET;
    // Whether the user has been told this window was given up on. Per window and set once, because
    // `render-process-gone` can fire again for a window already abandoned and the question has
    // already been answered.
    let hasAskedAboutAbandonment = false;
    /**
     * Show a window that will never reveal itself. A window held back from the constructor is
     * revealed by `ready-to-show`, which a window that failed before it could paint never reaches:
     * an empty window the user can see and close is recoverable, where one that exists, is tracked
     * and routable, and never appears is not. Still inactive — a window nobody asked for does not
     * earn the foreground by failing.
     */
    const revealAfterFailureIfNeeded = (shouldReveal: boolean) => {
      if (shouldReveal && !newWindow.isDestroyed() && !newWindow.isVisible())
        newWindow.showInactive();
    };

    newWindow.webContents.on('render-process-gone', (_, details: RenderProcessGoneDetails) => {
      logger.warn(`Window ${windowId} render process gone: ${JSON.stringify(details)}`);
      // Everything this window registered died with its renderer, so routing has to move to a window
      // that can answer rather than spending the network service's registration retry on handlers
      // that no longer exist.
      markWindowNotReady(windowId);
      // A renderer that died before the window could paint is the other way a withheld window never
      // reaches `ready-to-show`. `did-fail-load` does not fire for it, so without this the window
      // would stay tracked, routable and invisible for the rest of the session.
      revealAfterFailureIfNeeded(
        shouldRevealAfterRendererGone(activation, isWindowAwaitingFirstActivation(windowId)),
      );

      // Nothing else brings a dead renderer back: Electron leaves the window there with no page in
      // it, and the `onDidRegisterWindowServiceShard` subscription that would mark this window ready
      // again only ever hears from a page that is running. Without the reload below the window stays
      // out of the routable set for the rest of the session — a window still on screen, still
      // holding its tabs' worth of the user's work, that every fan-out reports as unreachable and
      // every routed call refuses to go to.
      //
      // A clean exit is the renderer going away on purpose, which is what a window being taken down
      // looks like from here, so it gets no reload — and neither does a window whose close has
      // already begun, which is on its way out with its shutdown work in flight.
      if (
        details.reason === 'clean-exit' ||
        newWindow.isDestroyed() ||
        isWindowMarkedClosing(windowId) ||
        isAppShuttingDown()
      )
        return;

      // A renderer that came back and ran for a while recovered, so its next crash starts the budget
      // over; one that dies again straight away is looping, and stops after the cap.
      const reloadDecision = decideRendererCrashReload(crashReloadBudget, Date.now());
      if (!reloadDecision.shouldReload) {
        logger.error(
          `Window ${windowId} renderer died ${reloadDecision.reloadsAlreadySpent} times in a row despite being reloaded each time, so it is being left down. Closing it keeps what it held, so it comes back next launch or on a switch back to power mode.`,
        );
        // The reload was the only thing that would ever have put this window back in the app, so
        // the window has to stop being treated as one that is coming back. `markWindowNotReady`
        // above leaves it looking like a window that is mid-recovery, and every fan-out in the app
        // refuses to answer while one of those exists — for a window that is never recovering, that
        // is the rest of the session.
        //
        // Marked whatever the window had managed to do before it died. A renderer that never got as
        // far as registering leaves nothing behind for the fan-outs to refuse over, but it is the
        // same window in the same state, and one flag recorded on both paths is what keeps this
        // from needing a second mechanism for the case that is harder to see.
        //
        // The window is deliberately left open and tracked rather than closed from under the user:
        // it is still on screen with the user's tabs' worth of layout behind it, and taking a
        // window away unasked is not this handler's to do. Closing it costs nothing now — an
        // abandoned window keeps its entry, so it comes back holding what it held — which is what
        // makes the offer below worth putting to them rather than deciding for them.
        markWindowAbandoned(windowId);
        // Nothing awaits this: the handler is synchronous and the window is already dead, so the
        // notice runs on its own and reports its own failures. The user is told what happened and
        // offered the way out — closing it keeps its entry, so the window comes back next launch.
        //
        // The notice records that it asked, rather than this line recording it in advance: a
        // decision to stay silent, and a box that could not be shown, both leave the question
        // unasked, and latching either of those would mean the user is never told at all.
        //
        // Not awaited and deliberately not `.catch`-ed: the notice reports its own failures and
        // never rejects, and swallowing here would hide one if that ever stopped being true
        offerToCloseAbandonedWindow(newWindow, windowId, hasAskedAboutAbandonment, () => {
          hasAskedAboutAbandonment = true;
        });
        return;
      }
      crashReloadBudget = reloadDecision.budget;
      logger.warn(
        `Reloading window ${windowId} after its renderer died (attempt ${reloadDecision.attempt} of ${MAX_CONSECUTIVE_RENDERER_CRASH_RELOADS}); it becomes routable again when its window service shard reappears`,
      );
      newWindow.webContents.reload();
    });
    newWindow.webContents.on(
      // @ts-expect-error - TS seems confused, as this matches the d.ts file and the docs
      'did-fail-load',
      (
        _event: Event,
        errorCode: number,
        errorDescription: string,
        validatedURL: string,
        isMainFrame: boolean,
      ) => {
        logger.warn(
          `Window ${windowId} failed to load "${validatedURL}" with error "${errorDescription}" (${errorCode}). isMainFrame: ${isMainFrame}`,
        );
        // A window held back from the constructor is revealed by `ready-to-show`, which a page that
        // failed to load never reaches. Reveal it here instead: an empty window the user can see and
        // close is recoverable, where one that exists, is tracked and routable, and never appears is
        // not. Still inactive — a window nobody asked for does not earn the foreground by failing.
        revealAfterFailureIfNeeded(
          shouldRevealAfterLoadFailure(activation, {
            isMainFrame,
            errorCode,
            isAwaitingFirstActivation: isWindowAwaitingFirstActivation(windowId),
          }),
        );
      },
    );

    /** Helper to call setFocus on this specific window's service data provider */
    const setWindowFocus = async (
      specifier: import('@shared/services/window.service-model').SetFocusSpecifier,
    ) => {
      const windowService = await getWindowServiceShard(windowId);
      if (windowService) await windowService.setFocus(specifier);
      else logger.debug(`Window service for window ${windowId} not available yet`);
    };

    newWindow.webContents.on('before-input-event', async (_, event) => {
      // Key up seems not to change focus in Windows, so we will only change on keyDown
      if (event.type !== 'keyDown') return;

      // Announce Escape so overlays rendered in the parent document dismiss no matter which frame
      // has focus. Deliberately no preventDefault — the focused frame still gets the key and may
      // act on it too (e.g. the scripture editor closes its marker palette), and dismissing an
      // already-dismissed overlay is a no-op.
      announceAppWindowInput(event);

      // Announce a possible focus change
      try {
        await setWindowFocus('detect');
      } catch (e) {
        logger.warn(
          `Failed to instruct window service to detect focus on ${event.type} ${event.key}: ${getErrorMessage(e)}`,
        );
      }
    });

    newWindow.webContents.on('before-mouse-event', async (_, event) => {
      // Mouse up and other events seem not to change focus in Windows, so we will only change on mouseDown
      if (event.type !== 'mouseDown') return;

      // Announce the click so overlays rendered in the parent document dismiss even when it lands
      // inside a WebView iframe, whose events never reach the parent document
      announceAppWindowInput(event);

      // Announce a possible focus change
      try {
        await setWindowFocus('detect');
      } catch (e) {
        logger.warn(
          `Failed to instruct window service to detect focus on ${event.type} ${event.button}: ${getErrorMessage(e)}`,
        );
      }
    });

    /**
     * Unsubscribers to run when the window closes. The app doesn't shut down when the window closes
     * on Mac, so we need to unsubscribe some things
     */
    const windowCloseUnsubscribers = new UnsubscriberAsyncList('Window close unsubscribers');

    newWindow.on('ready-to-show', async () => {
      logger.info(`Window ${windowId} is ready to show`);
      // Anchor the startup-sync freshness clock to when the first window becomes interactive (see
      // the startup-tasks signals above): a late-registering startup sync is only fired if the user
      // hasn't yet had the window long enough to be editing. Windows the user opens later are not
      // part of startup, so they must not move this clock.
      if (isFirstWindow) {
        mainWindowInteractiveAt ??= performance.now();
      }
      // Startup flags only apply to the first window, not windows opened later by the user
      if (isFirstWindowOfProcess && process.env.START_MINIMIZED) {
        logger.info(`Window ${windowId} is starting minimized due to START_MINIMIZED env variable`);
        newWindow.minimize();
      } else {
        // A window nobody asked for appears where it belongs without taking the foreground, and
        // flashes so the user can find it — the same signal `focusWindow` gives when the OS refuses
        // a raise.
        if (activation.revealWhenReady === 'activate') newWindow.show();
        else {
          // Inherits `handleWindowBlurred`'s ordering: a focus handover between two of our own
          // windows clears the flag on the loser's blur, so this can answer false while the user is
          // still in the app, and the hand-back then declines. Known and accepted; the gap is brief
          // and reaching it takes a window the user did not ask for.
          wasApplicationFocusedBeforeReveal = isApplicationFocused();
          // Armed before the window is revealed, so the ordering carries no assumption about when
          // Electron dispatches this window's `focus`: a handler running during `showInactive()`
          // would find the hand-back unarmed and let a window nobody asked for keep the foreground.
          // Arming microseconds early costs nothing against a bound measured in seconds.
          selfFocusWindowClosesAt = performance.now() + SELF_FOCUS_WINDOW_MS;
          newWindow.showInactive();
          // Not flashed when this window already holds focus: `ready-to-show` fires again for a
          // window that is re-created or reloaded, and a flash raised then has no `focus` event
          // coming to pair with the `flashFrame(false)` that cancels it, so it would go on asking
          // for attention the user has already given. `focusWindow` guards its own flash the same
          // way.
          if (shouldFlashOnReveal(activation) && !newWindow.isFocused()) newWindow.flashFrame(true);
        }
        // Once-guarded like window-created above: ready-to-show fires again for a re-created window.
        markStartupOnce('window-shown');
        if (isFirstWindowOfProcess && getCommandLineSwitch(CommandLineArgs.Maximize)) {
          logger.info(
            `Window ${windowId} is starting maximized due to --maximize command-line switch`,
          );
          newWindow.maximize();
        }
      }

      // Adjust the Window button colors based on the current theme
      if (process.platform !== 'darwin') {
        const paintTitleBarForTheme = (newTheme: ThemeDefinitionExpanded) => {
          if (!newTheme.cssVariables.primary) {
            logger.warn(
              `Failed to set title bar window button colors: New theme primary color is falsy!`,
            );
            return;
          }

          // Convert oklch color to hex format for Electron compatibility
          let symbolColorHex: string;
          try {
            symbolColorHex = chroma(newTheme.cssVariables.primary).hex();
          } catch (e) {
            logger.warn(
              `Failed to set title bar window button colors: Could not convert primary color '${newTheme.cssVariables.primary}' to hex: ${getErrorMessage(e)}`,
            );
            return;
          }

          // A destroyed window has no title bar left to color. The unsubscribe that runs when
          // this window closes normally gets here first, but a theme change in flight at that
          // moment can still arrive afterwards — and painting it would otherwise be reported as
          // a color conversion problem, which is the one thing it is not.
          if (newWindow.isDestroyed()) return;

          try {
            newWindow.setTitleBarOverlay({
              color: TITLE_BAR_BUTTON_BACKGROUND_COLOR,
              symbolColor: symbolColorHex,
              height: TITLE_BAR_BUTTON_HEIGHT,
            });
          } catch (e) {
            logger.warn(
              `Failed to set title bar window button colors on window ${windowId}: ${getErrorMessage(e)}`,
            );
          }
        };

        // Read and subscribed locally, not through the theme data provider: the provider is
        // registered by this very process, so going through it would put a JSON-RPC round trip
        // between the theme changing and the object in the next module that already knows.
        //
        // Guarded because this runs inside an `async` handler, where a throw is an unhandled
        // rejection at window creation rather than a caught error. Colouring caption buttons is not
        // worth that, and the subscription below is isolated for the same reason.
        try {
          paintTitleBarForTheme(getCurrentThemeSync());
        } catch (e) {
          logger.warn(
            `Failed to set title bar window button colors on window ${windowId}: ${getErrorMessage(e)}`,
          );
        }
        windowCloseUnsubscribers.add(onDidChangeCurrentTheme(paintTitleBarForTheme));
      }
    });

    // NOTE: the macOS menubar is NOT subscribed here. `Menu.setApplicationMenu` is process-global,
    // so one subscription serves every window; subscribing per window would rebuild and re-set the
    // same application menu once per open window on every change. It is subscribed once at startup
    // instead — see the `darwin` block next to `createWindow()`'s first call.

    // The reason this code is here and not in the `app.on('will-quit')` code is that the
    // `will-quit` event only gets triggered after all windows have been closed (including this
    // one). According to the documentation the event sequence goes
    // app:`before-quit` -> window:`close` -> app:`will-quit` -> app:`quit`
    // Also, the reason why this is in the window:`close` event and not in app:`before-quit` is that
    // when you click on the close button for the main window, it immediately fires the `close`
    // event, superseding the app:`before-quit` event and this process needs to be able to hang
    // the window until the sync completes.
    let isCloseInProgress = false;
    /**
     * Whether this window is showing the close-all question. Distinct from a close in progress: no
     * shutdown work has started, nothing is latched, and a cancel leaves the window exactly as it
     * was — so a further close arriving now must be ignored, not treated as an escape.
     */
    let isAskingAboutClose = false;
    /**
     * Whether this window's close is the app going down, decided on the first pass through the
     * close handler below.
     *
     * Read again in the `closed` handler, which has to tell a deliberate close — rewrite the
     * persisted window-layouts structure without this window — from a quit, where the structure was
     * already flushed with this window still in it and must not be rewritten smaller. It cannot
     * decide that for itself: by then the window is out of the tracked list, so the quit test below
     * would no longer give the same answer.
     */
    let isAppGoingDown = false;
    /**
     * Destroy the window, closing its PAPI port first: `destroy()` skips the page's unload and so
     * the page's own clean close, and a port left to die with the page reads as an unclean 1006 on
     * main.
     */
    const closePapiPortAndDestroy = () => {
      closePapiPortForWindow(windowId, 1001, 'window closing');
      newWindow.destroy();
    };
    newWindow.on('close', async (event) => {
      // A second close click while the first close is still working falls through to Electron's
      // default close on purpose: with the sync's request timeout disabled by the extension, the
      // bounded wait below can hold the window up to AUTO_SYNC_MAX_DURATION_MS with no feedback,
      // and this fall-through is the user's only escape hatch until a real feedback/cancel UX
      // exists (PT-4001 tracks the missing shutdown-sync feedback). It abandons the in-flight sync
      // mid-flight — same risk profile as force-quitting the app.
      if (isCloseInProgress) return;

      // Prevents the window from initially closing. First, and ahead of every decision this handler
      // makes: Electron reads `defaultPrevented` when this synchronous stretch returns, so anything
      // that throws above this line lets the window close with none of the shutdown work below ever
      // running — and an async listener's throw becomes a rejected promise Electron never sees.
      // Below the `isCloseInProgress` guard, though: the second close click has to reach Electron's
      // default close, which is the user's only escape from the wait this handler is about to start.
      event.preventDefault();

      // While the question below is open, a further `close` on this window must not reach the
      // escape hatch above, which exists for a close stuck in the bounded sync wait and would take
      // this window down with none of its shutdown work. A second ✕ where the dialog is not truly
      // modal is simply ignored; the open question still stands. A quit-driven close (Cmd+Q, OS
      // logout) is ignored here too — the question is taken down by that same quit and the
      // decision resolves from it, so the shutdown work runs from THAT pass and this one has
      // nothing to add.
      //
      // An interface-mode switch's close lands here too, and for it this return IS the close not
      // happening — so its claim comes off, exactly as at the `stay-open` exit below. The question
      // already open decides this window's fate now; leaving it claimed would hold it off screen
      // behind a dialog about it. Does nothing for a window the switch never claimed.
      if (isAskingAboutClose) {
        undoModeSwitchClose(windowId);
        return;
      }

      // Closing the primary window while others are open takes every window with it, so the user
      // is asked first. Decided before anything is marked closing: a cancelled close is not a close
      // at all, and a window latched as closing that then stays open would be inert for the rest
      // of the session. On confirm the quit latch is already set by the time this resolves, which
      // is what makes every other window's handler record its layout as staying for next session.
      // Secondary windows and a primary on its own skip the question and close.
      isAskingAboutClose = true;
      let decision: WindowCloseDecision;
      try {
        decision = await decideWindowClose(windowId, () => confirmCloseAllWindows(newWindow));
      } catch (e) {
        // Whatever threw here — the primary/window-count checks `decideWindowClose` runs before it
        // ever asks, or marking the quit latch after an answer — a failure to put the question to
        // the user is already reported and folded into `stay-open` inside the decision itself, so
        // this is a DIFFERENT failure. Nothing has been latched and the window is already prevented
        // from closing, so leaving it open is the safe outcome — but silently would be
        // indistinguishable from the user cancelling, and the next ✕ would ask again with no record
        // of why the first did nothing.
        logger.warn(`Could not decide how to close window ${windowId}: ${getErrorMessage(e)}`);
        decision = 'stay-open';
      } finally {
        isAskingAboutClose = false;
      }
      // A cancelled close is not a close: nothing was latched, so the next close click asks again.
      // One thing may already have been: an interface-mode switch marks a window closing and takes
      // it off screen before its handler decides anything, so that layouts pushed on the way out
      // are dropped. This is the exit where that decision comes back "not closing", so it is where
      // that has to be undone — for a window the switch did not claim it does nothing.
      if (decision === 'stay-open') {
        undoModeSwitchClose(windowId);
        return;
      }

      // Only now is this a close in progress, and only now may a second click reach the escape
      // hatch: the wait it escapes from starts below, not during the question.
      isCloseInProgress = true;
      if (decision === 'quit-all') {
        // Told to close now, ahead of this window's own shutdown work, so all of them go down
        // together rather than after this one has finished. Each runs its own handler and finds
        // the quit latch already set.
        getWindows().forEach((otherWindow) => {
          // Excluded by IDENTITY, not by id: `windowId` is this window's id in whichever namespace
          // the app mints them, and comparing across namespaces would let the primary miss itself
          // and close itself re-entrantly.
          if (otherWindow === newWindow || otherWindow.isDestroyed()) return;
          // A window already on its way out has a close handler mid-flight. Telling it to close
          // again lands on its `isCloseInProgress` guard, which returns WITHOUT preventing the
          // close — the escape hatch — so Electron would destroy it before its bounds flush. Looked
          // up by the platform id, not Electron's own `.id`: the two namespaces no longer coincide.
          const otherWindowId = getWindowIdOf(otherWindow);
          if (otherWindowId !== undefined && isWindowMarkedClosing(otherWindowId)) return;
          otherWindow.close();
        });
      }

      // Everything from here down is inside the guard: the window is now prevented from closing and
      // latched as closing, so a throw that escaped would strand it exactly there — visible, inert,
      // and (from an async listener) reported only as a rejection Electron never sees.
      //
      // The fan-out above is deliberately outside it, and survives being so: each sibling's own
      // close handler is async, so a throw inside one becomes a rejected promise rather than an
      // exception travelling back through `close()` into this loop, and the process-level
      // unhandled-rejection handler reports it.
      try {
        // Recorded before the decision below, and read by every window's handler, so that windows
        // closing at the same moment agree on what is happening rather than each leaving the
        // shutdown tasks to the other. Announces to arbitrary subscribers as it goes, which is the
        // other reason it sits below `preventDefault()`.
        markWindowClosing(windowId);

        // Shutdown tasks belong to the app going down, not to a window going away. Two ways the app
        // goes down, and both have to be caught here: every remaining window closing at once, and a
        // quit (Cmd+Q, menu Quit, OS logout) — which does NOT show up as a last-window close, since
        // Electron closes every window and `isAppQuitRequested` is set from `before-quit`, which
        // fires ahead of any `close`.
        isAppGoingDown = isAppShuttingDown();

        if (isAppGoingDown) {
          // The app is on its way down: stop the startup tasks so they can't fire a startup sync
          // after this shutdown sync, or reach a network connection that is about to be torn down.
          // Unconditional, as it has always been — Power mode's boot-race retry loop in particular
          // must stop here on every platform.
          startupTasksAbort.abort();

          // Simple mode's readiness wait is the one thing that may outlive this close: on macOS the
          // app stays resident and the startup tasks run once per PROCESS, so aborting here would
          // drop the startup sync for good even though a dock reactivation still wants it. The
          // predicate explains why the platform, and not the quit flag alone, has to decide. A wait
          // that does survive still cannot fire into a windowless app — `canFireStartupSync` above
          // is re-checked immediately before the sync goes out.
          if (shouldWindowCloseAbortReadinessWait(process.platform)) startupReadinessAbort.abort();

          // Flush the window-layouts structure so this window's entry holds what it had open when
          // the app went down. Capture its placement first so the flush holds its freshest bounds.
          //
          // On a multi-window quit every window flushes, and the flushes queue behind one another
          // while the windows go down around them. A flush writes the structure as it stands when
          // it reaches the front of the queue — so the LAST flush, the one that survives on disk,
          // is only complete because a window going down with the app keeps its entry (see
          // `handleWindowRemoved`'s disposition below).
          //
          // Only on this path: a window closing while the app stays up is leaving the structure,
          // and its `closed` handler below rewrites the structure without it.
          try {
            cancelPendingBoundsCapture();
            updateWindowBounds(windowId, captureWindowBoundsState());
            await writeNow();
          } catch (e) {
            // Losing the structure costs the user their window arrangement. Skipping the shutdown
            // tasks below would cost them their unsynced edits, which nothing can write back once
            // the app is gone — so a persistence failure is logged and the shutdown continues.
            logger.warn(`Could not persist window layouts during shutdown: ${getErrorMessage(e)}`);
          }

          // On a multi-window quit every window reaches this line, so the tasks are shared rather
          // than run once per window — each window waits on the same run before destroying itself.
          await runShutdownTasksOnce(performShutdownTasks);
        } else if (isClosingForModeSwitch(windowId)) {
          // A window closing because the interface mode changed keeps its entry, so that entry has
          // to hold where the window actually is. Its placement is captured here because the
          // debounced capture is cancelled once the window has gone, and nothing else on this path
          // records it — so without this a window moved on the same display just before the switch
          // would come back at its old position. `captureWindowBoundsState` can still withhold
          // bounds it does not yet trust — a cross-display move finished within the settle window
          // right before this switch leaves `updateWindowBounds` holding the pre-move placement,
          // which is the trade `captureWindowBoundsState` documents at its own withholding site.
          // Wrapped, because the window can be destroyed underneath this: a capture that throws
          // must not take the rest of the close with it.
          try {
            cancelPendingBoundsCapture();
            updateWindowBounds(windowId, captureWindowBoundsState());
          } catch (e) {
            logger.warn(
              `Could not capture the placement of window ${windowId} as the interface mode changed: ${getErrorMessage(e)}`,
            );
          }
          // No send/receive here. The switch starts one for every window it is closing, in a single
          // request, before it closes any of them (`startCloseSyncForWindows`): the send/receive
          // runs one call at a time, so a request per window would cover whichever window got there
          // first and be refused for every other — each of them already closed and unable to be
          // asked again.
        } else {
          // The app stays up, but this window's editors go with it. Only this window can say what
          // it had open, so a sync that runs after it is gone can never cover it — the fan-out asks
          // the windows that are still there. Held open for the sync for the same reason the app
          // shutdown is: there is nothing left to write the edits back later.
          await performWindowCloseTasks(windowId);
        }
      } catch (e) {
        // The window still goes down via the `finally` below; what this adds is the report, which a
        // rejected promise out of an async listener would not give us.
        logger.warn(`Window ${windowId} close handling failed: ${getErrorMessage(e)}`);
      } finally {
        // Out of the routable set before the renderer goes. `closed` is what removes the window from
        // the tracked list, and until that fires a fan-out would still ask a window that cannot
        // answer — and report the coverage of whatever it was doing as incomplete because of it.
        markWindowNotReady(windowId);
        // The PAPI port is closed from here only on the paths that destroy the window, because
        // `destroy()` skips the page's unload and so its `pagehide` close. On the `close()` path
        // the page closes its own port with 1001 after its `beforeunload` teardown has used it.
        // The escape hatch above takes the window down on a second close click, which can happen
        // any time during the wait this handler just came out of
        if (newWindow.isDestroyed()) {
          logger.debug(
            `Window ${windowId} was already destroyed by the time its shutdown work finished`,
          );
        } else if (isAppGoingDown) {
          // `event.preventDefault()` above suppresses Electron's default close; destroy() here
          // triggers the 'closed' event and allows the app to quit.
          closePapiPortAndDestroy();
        } else {
          // Closed rather than destroyed, because the app is staying up and the page still has
          // teardown of its own to run — `destroy()` skips `beforeunload`, which is what prunes
          // this window's stored web view state. The second pass through this handler stops at
          // the `isCloseInProgress` guard above, leaving Electron's default close to run.
          newWindow.close();
          // A renderer that never finishes that teardown would otherwise leave the window on screen
          // and in limbo for the rest of the session: it is out of the routable set and recorded as
          // closing, and only the window actually going away puts either back — so every fan-out
          // skips it silently and the app treats the next window close as the last one. Bounded so
          // the close always completes; losing the page teardown is the smaller loss.
          const forceCloseTimeout = setTimeout(() => {
            if (newWindow.isDestroyed()) return;
            logger.warn(
              `Window ${windowId} did not finish closing within ${WINDOW_CLOSE_TIME_OUT_MS} ms; destroying it`,
            );
            closePapiPortAndDestroy();
          }, WINDOW_CLOSE_TIME_OUT_MS);
          newWindow.once('closed', () => clearTimeout(forceCloseTimeout));
        }
      }
    });

    newWindow.on('closed', async () => {
      // Everything here is keyed off the ID captured while the window was alive. The BrowserWindow
      // is destroyed by now, and reading a property off it can throw — which would abandon the rest
      // of this teardown, leaving the window tracked forever and the app never told it closed.
      //
      // The removal reports what this window's marks said, because it is what clears them. Asking
      // afterwards would answer for a window that is no longer there, and asking beforehand is an
      // ordering rule nothing enforces. Taking it from the return leaves no order to get wrong. The
      // other two marks below are cleared later, by `handleWindowRemoved` and
      // `clearModeSwitchClose`, so they are still true here.
      const { wasAbandoned } = removeWindow(newWindow, windowId);
      // Nothing will ask about this window again, and the sets should not grow for the life of the
      // process.
      forgetWindowWithholding(windowId);
      forgetWindowBounce(windowId);
      // A tab drag from this window, or over it, has nowhere left to go
      handleTabDragWindowClosed(windowId);

      // After the announcement above, which is synchronous and must not wait on a disk write, and
      // before the unsubscribers below, which spend the network service's whole registration retry
      // failing against a renderer that is already gone.
      cancelPendingBoundsCapture();
      // What this window's disappearance means for its entry. A deliberate close — the app stays up
      // — takes the entry with it, and the structure is rewritten without it below so the window
      // does not come back next session. A window going down with the app is NOT leaving the
      // structure: it has to be there next session, so its entry stays — including in every flush
      // still queued behind this moment.
      // A window closed because the interface mode changed is not leaving the structure either: it
      // is meant to come back when the user switches to power again, so its entry stays exactly as
      // it does for a window going down with the app. A window still waiting for its content is the
      // exception — its entry holds nothing, so keeping it would resurrect a blank window on every
      // later switch.
      const keepsItsEntry = keepsItsEntryOnClose({
        isAppGoingDown,
        isAbandoned: wasAbandoned,
        isClosingForModeSwitch: isClosingForModeSwitch(windowId),
        isPendingContent: isWindowPendingContent(windowId),
      });
      handleWindowRemoved(windowId, keepsItsEntry ? 'entry-stays' : 'entry-goes-with-it');
      clearModeSwitchClose(windowId);
      // A window told to close counts as gone from the moment it is told, and stops counting for
      // real only here — its close runs the async work above, and it is open and counted for all of
      // it. Told or not, every window passes through here, and untracked ids are ignored.
      handleWindowEmptied.handleWindowGone(windowId);
      if (!isAppGoingDown) await writeNow();

      try {
        await windowCloseUnsubscribers.runAllUnsubscribers();
      } catch (e) {
        logger.warn(`Window ${windowId} close unsubscribers failed: ${getErrorMessage(e)}`);
      }
    });

    // This sets the menu on Windows and Linux
    // 'null' to interact with external API
    // eslint-disable-next-line no-null/no-null
    newWindow.setMenu(null);

    // Open urls in the user's browser
    // Note that webviews can get to this handler with window.open and anchor tags with
    // target="_blank". Please revise web-view.service-shard.ts as necessary if you make changes here
    newWindow.webContents.setWindowOpenHandler((handlerDetails) => {
      // Only allow https urls
      (async () => {
        try {
          openExternal(handlerDetails.url);
        } catch (e) {
          logger.warn(
            `Window ${windowId} could not open external url "${handlerDetails.url}" from windowOpenHandler. ${e}`,
          );
        }
      })();

      return { action: 'deny' };
    });

    // Built URL search parameters for use in `src/renderer/global-this.model.ts`
    const searchParamsObject: Record<string, string> = {
      [LOG_LEVEL_QUERY_PARAMETER]: globalThis.logLevel,
      // Durable (see `WindowLayoutEntry.windowId`), and settled when the window was tracked above —
      // so the renderer's per-window storage, keyed by this same id, works from the first render in
      // every interface mode rather than waiting on a request to main after the load.
      [WINDOW_ID]: windowId,
    };

    if (globalThis.isNoisyDevModeEnabled) searchParamsObject[DEV_MODE_QUERY_PARAMETER] = '';
    if (globalThis.startupMarks) searchParamsObject[STARTUP_MARKS_QUERY_PARAMETER] = '';
    // Tells the renderer which chrome to draw: the main window keeps the top-level menu, secondary
    // windows do not. Sent as a presence flag like the two above rather than a value.
    if (isFirstWindow) searchParamsObject[IS_MAIN_WINDOW_QUERY_PARAMETER] = '';
    // The renderer has to know this for itself: the focus requests that would undo the withholding
    // are made against this window's own service shard and never reach this process.
    if (activation.revealWhenReady === 'inactive')
      searchParamsObject[WINDOW_AWAITING_FIRST_ACTIVATION_QUERY_PARAMETER] = '';

    // The scroll group state travels with the window rather than being asked for after it loads, so
    // the toolbar and every scroll-group-following web view render the reference the app is actually
    // on instead of the default reference followed by a jump. Omitted when this process has none
    // yet, which is the case the renderer's own fallback covers.
    const scrollGroupStateForWindow = getScrollGroupStateForNewWindow();
    if (scrollGroupStateForWindow)
      searchParamsObject[SCROLL_GROUP_STATE_QUERY_PARAMETER] = serialize(scrollGroupStateForWindow);

    // The current theme travels with the window for the same reason, and matters even earlier: the
    // window's own stylesheet and the one baked into every web view it restores are read during the
    // first render, so a window that had to ask for the theme would paint the default and flash.
    // Omitted when this process has none yet, which is the case the renderer's own fallback covers.
    const currentThemeForWindow = getCurrentThemeForNewWindow();
    if (currentThemeForWindow)
      searchParamsObject[THEME_STATE_QUERY_PARAMETER] = serialize(currentThemeForWindow);

    // If the URL doesn't load, we might need to show something to the user
    const urlToLoad = `${resolveHtmlPath('index.html')}?${new URLSearchParams(searchParamsObject)}`;
    newWindow.loadURL(urlToLoad).catch((e) => {
      logger.error(`Window ${windowId} could not load URL "${urlToLoad}". ${getErrorMessage(e)}`);
    });

    // Window-chrome keyboard shortcuts: dev tools (F12), tab and tab-group navigation, PT9-style
    // verse/reference-history navigation, and Open and Project settings. Content zoom is not among
    // them — the window-chrome zoom chords live in `web-view-content-zoom.chrome-keys.ts`, and the
    // in-view case in the bootstrap script it injects.
    newWindow.webContents.on('before-input-event', (event, input) => {
      // Just act on keyDown and ignore keyUp. Could cause trouble if we need to preventDefault on keyUp
      if (input.type === 'keyUp') return;

      // F12: Open dev tools in both development and production
      if (input.key === 'F12') {
        event.preventDefault();
        if (newWindow.webContents.isDevToolsOpened()) {
          newWindow.webContents.closeDevTools();
        } else {
          newWindow.webContents.openDevTools();
        }
        return;
      }

      // keyboard tab navigation - Ctrl+Tab and Ctrl+Shift+Tab
      if (input.control && input.key === 'Tab') {
        event.preventDefault();
        if (input.shift) setWindowFocus('previousTab');
        else setWindowFocus('nextTab');
        return;
      }

      // PT9 verse navigation shortcuts: F8/Ctrl+F8 chapter, F9/Ctrl+F9 book,
      // Ctrl+Up/Ctrl+Down verse, Ctrl+B open Book Chapter Control (PT-4033).
      // On macOS the modified shortcuts use Command instead of Control
      //
      // TODO (PT-4143): this claims the matching chords app-wide with no focus/modal awareness —
      // `before-input-event` fires before any renderer frame (including web view iframes and text
      // fields) sees the key, so e.g. Ctrl/Cmd+B never reaches an editor as "bold" and Cmd+Up/Down
      // no longer move the caret on macOS. Make the claim focus-aware (skip when a text-editing
      // surface has focus or a modal is open).
      const verseNavigationCommand = getVerseNavigationCommand(
        input,
        process.platform === 'darwin',
      );
      if (verseNavigationCommand) {
        event.preventDefault();
        commandService.sendCommand(verseNavigationCommand).catch((e) => {
          logger.warn(
            `Failed to send ${verseNavigationCommand} for keyboard shortcut: ${getErrorMessage(e)}`,
          );
        });
        return;
      }

      // Reference history navigation (PT-4033). Key detection lives in
      // reference-history-keyboard.util.ts (unit tested there); the physical→logical RTL swap is
      // resolved in the renderer (resolveReferenceHistoryDirection in platform-bible-utils). This
      // handler only maps the physical key to a left/right command — it never needs the UI
      // direction. Synthesized CDP input cannot reach this handler; see the skipped keyboard test in
      // e2e-tests/tests/isolated/navigation-history/navigation-history.spec.ts.
      const physicalHistoryDirection = getPhysicalHistoryNavigationDirection(
        input,
        process.platform,
      );
      if (physicalHistoryDirection) {
        // NOTE (PT-4143): this preventDefault is global and focus-blind — it fires for any focus
        // context, including inside WebView iframes, and even when there is no history to navigate
        // to. No shipping keybinding is shadowed today (the Lexical editor indents with Tab), but a
        // future editor/extension binding ⌘[ / ⌘] or Alt+Arrow would be silently swallowed here.
        // Tracked in PT-4143.
        event.preventDefault();
        // Dispatch the PHYSICAL direction (left/right) and nothing else. The renderer resolves it to
        // a logical back/forward for the current UI layout direction (RTL swaps the pair — see
        // resolveReferenceHistoryDirection in platform-bible-utils, shared with the toolbar's hint
        // display) AND resolves which scroll group to act on — the active one the top toolbar follows
        // — so the main process stays agnostic of both the UI direction and the active scroll group.
        // Auto-repeat is intentional: holding the key steps through history entry-by-entry, matching
        // Paratext 9.
        (async () => {
          try {
            await commandService.sendCommand(
              physicalHistoryDirection === 'left'
                ? 'platform.navigateLeftInReferenceHistory'
                : 'platform.navigateRightInReferenceHistory',
            );
          } catch (e) {
            logger.warn(`Reference history keyboard navigation failed. ${getErrorMessage(e)}`);
          }
        })();
        return;
      }

      // Ctrl/Cmd+O opens Home (not in Simple mode, which hides Open) and Ctrl/Cmd+J opens Project
      // settings for the web view whose tab has focus in this window. Both send the command their
      // menu item runs, so the chord and the item cannot drift apart.
      //
      // TODO (PT-4143): claimed regardless of focus, like the chords above.
      const appChord = matchAppChord(
        input,
        process.platform === 'darwin',
        getCachedInterfaceMode(),
      );
      if (appChord) {
        event.preventDefault();
        runAppChord(appChord, {
          getFocus: async () => (await getWindowServiceShard(windowId))?.getFocus(),
          sendCommand: commandService.sendCommand,
        }).catch((e) => {
          logger.warn(`Failed to run the ${appChord} keyboard shortcut: ${getErrorMessage(e)}`);
        });
        return;
      }

      if (process.platform !== 'darwin') {
        // Non-Mac shortcuts

        // keyboard tab group navigation - Ctrl+PgUp and Ctrl+PgDown
        if (input.control && (input.key === 'PageUp' || input.key === 'PageDown')) {
          event.preventDefault();
          if (input.key === 'PageUp') setWindowFocus('previousTabGroup');
          else setWindowFocus('nextTabGroup');
          return;
        }

        return;
      }

      // Mac-only shortcuts

      // More keyboard tab navigation - Cmd+Shift+[]
      if (input.meta && input.shift && (input.key === '[' || input.key === ']')) {
        event.preventDefault();
        if (input.key === '[') setWindowFocus('previousTab');
        else setWindowFocus('nextTab');
        return;
      }

      // keyboard tab group navigation - Cmd+Option+Up and Cmd+Option+Down
      if (input.meta && input.alt && (input.key === 'ArrowUp' || input.key === 'ArrowDown')) {
        event.preventDefault();
        if (input.key === 'ArrowUp') setWindowFocus('previousTabGroup');
        else setWindowFocus('nextTabGroup');
      }
    });

    // Keep this window at the zoom factor setting through every document it loads and every change
    const stopInterfaceScaling = interfaceScaling.addWindow(newWindow);
    windowCloseUnsubscribers.add(async () => {
      stopInterfaceScaling();
      return true;
    });

    // Remove this if your app does not use auto updates
    // eslint-disable-next-line
    // Removed until we have a release. See https://github.com/paranext/paranext-core/issues/83
    // new AppUpdater();

    return { window: newWindow, windowId };
  };

  /** Bounds for a torn-off tab's window, on the display the tab was dropped on */
  const getTearOffWindowBoundsAt = (placement: NewWindowPlacement): WindowRectangle =>
    getTearOffWindowBounds(placement, screen.getDisplayNearestPoint(placement.dropPoint).workArea, {
      width: WINDOW_MIN_WIDTH_PX,
      height: TEAR_OFF_MIN_HEIGHT_PX,
    });

  // The router that serves `openWebView` starts before this closure exists, so it is handed the
  // window facilities once they are real. A caller that reaches the router first (e.g. an extension
  // opening a window from `activate()`) waits, bounded, for this call rather than failing outright —
  // so this must stay wired without first waiting for extension-host readiness: a wait here for an
  // extension-host ready signal would deadlock against that wait.
  setWebViewWindowCreator({
    createPendingContentWindow: async (isUserRequested: boolean, placement) =>
      (
        await createWindow(undefined, {
          isUserRequested,
          pendingContent: true,
          initialBounds: placement ? getTearOffWindowBoundsAt(placement) : undefined,
        })
      ).windowId,
    closeWindow: (windowId) => {
      // Rolling back an open that never delivered must not put the close-all question on screen,
      // and it cannot: a window still waiting for its content never answers for the application, so
      // this close is never read as the primary's. That exclusion is what makes the rollback safe to
      // do without asking, and it is the reason no guard stands here — one would only ever refuse a
      // close the router does not await, leaving a blank window standing while the caller is told
      // the rollback succeeded.
      getWindowById(windowId)?.close();
    },
  });

  /**
   * The interface mode, read once a window exists to show the user something.
   *
   * Every path through the restore reports what it read, because the mode the restore ACTED on is
   * what the window orchestration is seeded with. A path that returned nothing would leave the
   * orchestration's mode unknown, and the first notification to arrive would then look like a
   * change — running a switch reaction on an ordinary launch, which un-minimizes a window started
   * minimized and pulls a window in front of a user who has already moved on.
   */
  const readInterfaceModeForRestore = async (): Promise<
    SettingTypes['platform.interfaceMode'] | undefined
  > => {
    try {
      return await settingsService.get('platform.interfaceMode');
    } catch (e) {
      logger.warn(
        `Could not read platform.interfaceMode; restoring only the main window: ${getErrorMessage(e)}`,
      );
      return undefined;
    }
  };

  /**
   * Create the app's windows from the persisted window-layouts structure: one window per saved
   * entry, in entry order — except in simple interface mode, which is single-window, so only the
   * main entry's window is created and the other entries stay preserved in the structure. With no
   * usable structure (first run, or an upgrade from the single-window keeper), one legacy window is
   * created whose renderer falls back to the pre-multi-window saved layout.
   *
   * Runs at startup and again on macOS re-activation after the last window closed (the quit-like
   * close path flushed the structure when that window went down).
   */
  const restoreWindows = async (): Promise<SettingTypes['platform.interfaceMode'] | undefined> => {
    const plan = await loadWindowLayouts();
    if (plan.kind === 'legacy') {
      const legacyWindow = await createWindow(
        { kind: 'legacy', boundsState: plan.boundsState },
        { isUserRequested: true },
      );
      setMainWindowId(legacyWindow.windowId);
      return readInterfaceModeForRestore();
    }

    // The main entry's window is created first — before the interface-mode read below, which can
    // block on the extension host early in startup — so the first window never waits on it. The
    // saved structure keeps entry order regardless of window creation order.
    const { entries, mainEntryIndex } = plan;
    const mainWindow = await createWindow(
      {
        kind: 'entry',
        entry: entries[mainEntryIndex],
      },
      { isUserRequested: true },
    );
    setMainWindowId(mainWindow.windowId);

    // Simple mode is single-window: restore only the main window no matter how many entries the
    // structure holds. Same when the mode cannot be read — restoring too few is recoverable
    // because an entry not assigned to a window this session is preserved in the structure, while
    // restoring too many would put a Power user's secondary windows on a Simple user's screen.
    //
    // Read even when there is only one entry, which is every Simple user and every fresh install:
    // the value is what seeds the orchestration, and a single-entry launch that reported nothing
    // would leave the mode unknown and make the first notification look like a switch.
    const interfaceMode = await readInterfaceModeForRestore();
    if (entries.length <= 1) return interfaceMode;
    if (interfaceMode !== 'power') return interfaceMode;

    for (let entryIndex = 0; entryIndex < entries.length; entryIndex += 1) {
      if (entryIndex !== mainEntryIndex) {
        // Sequential on purpose: creating windows one at a time keeps the tracked window order
        // (and so the focus fallback and save order) deterministic
        // eslint-disable-next-line no-await-in-loop
        await createWindow(
          { kind: 'entry', entry: entries[entryIndex] },
          { isUserRequested: true },
        );
      }
    }
    return interfaceMode;
  };

  /**
   * Which window an abandoned-window notice should be shown on.
   *
   * @param parent Where the decision said to put it
   * @param abandonedWindow The window the notice is about
   * @param abandonedWindowId That window's id, read while it was still alive
   * @returns The window to parent the box to, or `undefined` to show it unparented
   */
  function resolveNoticeParent(
    parent: AbandonedWindowNoticeParent,
    abandonedWindow: BrowserWindow,
    abandonedWindowId: string,
  ): BrowserWindow | undefined {
    if (parent === 'abandoned-window') return abandonedWindow;
    // The runtime answer, as the mode switch uses — including its fallback to the oldest live
    // window — rather than the persisted flag, which is empty whenever no live window holds the
    // marked entry. `getWindows` has already left out the destroyed ones; `eligibleNoticeParentCandidates`
    // additionally rules out a window whose own close has begun, one itself given up on, and one
    // that is minimized or hidden — none of which could actually show the question to the user.
    const liveWindows = getWindows();
    const candidates = liveWindows.flatMap((window) => {
      const windowId = getWindowIdOf(window);
      return windowId === undefined ? [] : [{ window, windowId }];
    });
    const parentWindowId = chooseNoticeParentWindowId(
      abandonedWindowId,
      eligibleNoticeParentCandidates(
        candidates.map(({ window, windowId }) => ({
          windowId,
          isPrimary: isPrimaryWindow(windowId),
          isClosing: isWindowMarkedClosing(windowId),
          isAbandoned: isWindowAbandoned(windowId),
          isVisible: !window.isMinimized() && window.isVisible(),
        })),
      ),
    );
    return candidates.find((candidate) => candidate.windowId === parentWindowId)?.window;
  }

  /**
   * Tell the user a window has been given up on, and offer to close it.
   *
   * A window whose renderer crash-looped past its budget is left open on purpose — taking a window
   * away unasked is not the crash handler's to do. But left alone it is a dead page with no
   * explanation, absent from `platform.getWindows`, and the only advice for it is a log line nobody
   * reads. This puts the question to the user instead, and the close is safe to offer:
   * {@link keepsItsEntryOnClose} keeps an abandoned window's entry, so closing it brings the window
   * back — next launch, or sooner on a switch back to power mode — rather than costing them its
   * tabs.
   *
   * Failures are swallowed and logged. The window is already dead either way, and a notice that
   * could not be shown or localized must not also take down the crash handling around it.
   *
   * @param abandonedWindow Window whose renderer was given up on
   * @param abandonedWindowId That window's id
   * @param hasAlreadyAsked Whether the user has been asked about this window before
   * @param recordAsked Called once localization has settled, right before the box goes up, so a
   *   notice that stayed silent leaves the offer available rather than spending it. Recording here
   *   rather than at entry means a second `render-process-gone` arriving during the whole bounded
   *   localization wait — up to `NOTICE_LOCALIZE_TIME_OUT_MS`, not just the moment the box itself
   *   would show — could still reach past the check and show a duplicate. The trade is deliberate
   *   the other way round: recording at entry would close that window but spend the offer on a
   *   notice whose localization or dialog call itself failed and never reached the user at all.
   */
  async function offerToCloseAbandonedWindow(
    abandonedWindow: BrowserWindow,
    abandonedWindowId: string,
    hasAlreadyAsked: boolean,
    recordAsked: () => void,
  ): Promise<void> {
    try {
      const decision = decideAbandonedWindowNotice({
        isAppShuttingDown: isAppShuttingDown(),
        isWindowClosing: isWindowMarkedClosing(abandonedWindowId),
        hasAlreadyAsked,
        // Asked of the window rather than assumed: a minimized or hidden window would carry the
        // question off screen with it
        isAbandonedWindowVisible: !abandonedWindow.isMinimized() && abandonedWindow.isVisible(),
        isAbandonedWindowPendingContent: isWindowPendingContent(abandonedWindowId),
      });
      if (decision.kind === 'stay-silent') return;

      const parentWindow = resolveNoticeParent(decision.parent, abandonedWindow, abandonedWindowId);
      const messageKey = '%abandonedWindow_confirm_message%' satisfies LocalizeKey;
      const detailKey = '%abandonedWindow_confirm_detail%' satisfies LocalizeKey;
      const closeKey = '%abandonedWindow_confirm_close%' satisfies LocalizeKey;
      const leaveOpenKey = '%abandonedWindow_confirm_leaveOpen%' satisfies LocalizeKey;
      const fallbackStrings: Record<
        typeof messageKey | typeof detailKey | typeof closeKey | typeof leaveOpenKey,
        string
      > = {
        [messageKey]: 'This window stopped responding',
        [detailKey]:
          'It could not be restored after several attempts. Closing it will bring it back the next time you open the application.',
        [closeKey]: 'Close window',
        [leaveOpenKey]: 'Leave it open',
      };
      let strings = fallbackStrings;
      try {
        // Bounded for the same reason the close-all prompt is: a hang would leave the user with a
        // dead window and no explanation at all, and English on time beats localized eventually.
        strings = {
          ...fallbackStrings,
          ...(await Promise.race([
            localizationService.getLocalizedStrings({
              localizeKeys: [messageKey, detailKey, closeKey, leaveOpenKey],
            }),
            wait(NOTICE_LOCALIZE_TIME_OUT_MS).then<never>(() => {
              throw new Error(`no answer within ${NOTICE_LOCALIZE_TIME_OUT_MS} ms`);
            }),
          ])),
        };
      } catch (e) {
        logger.warn(
          `Could not localize the abandoned-window notice; showing English: ${getErrorMessage(e)}`,
        );
      }

      const closeIndex = 0;
      const leaveOpenIndex = 1;
      // A quit arriving while this question is open takes the box down with it, the same way
      // `confirmCloseAllWindows` does — see that function's own comment on `dismissOnQuit`. Without
      // this the question would sit on screen, inert, through the whole shutdown.
      const dismissOnQuit = new AbortController();
      const armDismissalOnQuit = async () => {
        await whenQuitRequested();
        dismissOnQuit.abort();
      };
      armDismissalOnQuit().catch((e: unknown) =>
        logger.warn(`Could not arm the abandoned-window notice's dismissal: ${getErrorMessage(e)}`),
      );
      const noticeOptions: MessageBoxOptions = {
        signal: dismissOnQuit.signal,
        type: 'warning',
        // No `title`, matching the close-all prompt: macOS hides it and the others print it twice
        message: strings[messageKey],
        detail: strings[detailKey],
        buttons: [strings[closeKey], strings[leaveOpenKey]],
        // Closing is the useful answer, but it is still a window going away, so it is not what a
        // reflex press lands on. Esc and the window manager's dismiss both leave the window alone.
        defaultId: leaveOpenIndex,
        cancelId: leaveOpenIndex,
        // As the close-all prompt does, so the application's two native questions look alike:
        // without it Windows may render these as command links rather than buttons
        noLink: true,
      };
      // Recorded here rather than on return: from this line the box is going up, and a second
      // `render-process-gone` for the same window must not put a duplicate beside it. The trade is
      // named in the parameter's doc — a `showMessageBox` that fails spends the offer — and it is
      // the right way round, because a duplicate dialog is the commoner accident.
      recordAsked();
      // Unparented when no window can carry it. Every window there is is either the one this is
      // about — off screen, which is why the question is not on it — or gone, and a question the
      // platform floats on its own still reaches the user.
      const { response } = parentWindow
        ? await dialog.showMessageBox(parentWindow, noticeOptions)
        : await dialog.showMessageBox(noticeOptions);
      if (response !== closeIndex) return;
      // Re-checked here rather than trusted from the decision made before the box went up: that
      // decision is up to `NOTICE_LOCALIZE_TIME_OUT_MS` old by the time the user answers, long
      // enough for the window to have been destroyed or for some other close to have already
      // started on it. Acting on a stale decision here would call `close()` on a window already
      // mid-close, which lands on that handler's own early return and destroys the window without
      // running its shutdown work.
      if (
        !shouldStillCloseAbandonedWindow(
          abandonedWindow.isDestroyed(),
          isWindowMarkedClosing(abandonedWindowId),
        )
      ) {
        logger.info(
          `Not closing abandoned window ${abandonedWindowId}: it is already gone or already closing`,
        );
        return;
      }
      logger.info(`Closing abandoned window ${abandonedWindowId} at the user's request`);
      abandonedWindow.close();
    } catch (e) {
      logger.warn(
        `Could not offer to close abandoned window ${abandonedWindowId}: ${getErrorMessage(e)}`,
      );
    }
  }

  app.on('window-all-closed', () => {
    // The macOS convention of keeping the application resident after its last window closes only
    // applies when no quit is in flight. Every window's `close` handler calls `preventDefault()`
    // to run its shutdown work, and that cancels a requested quit — so a quit that closed the
    // windows must be re-issued here, or the app stays resident with zero windows and `will-quit`
    // never runs.
    if (process.platform !== 'darwin' || isAppQuitRequested()) {
      app.quit();
    }
  });

  /**
   * Ends the one process-global macOS menubar subscription. Undefined off macOS, before the
   * subscription is made, and once it has been run — the quit teardown below runs it exactly once.
   */
  let unsubscribeMacosMenubar: (() => Promise<boolean>) | undefined;

  /**
   * Ends the one process-global interface-mode subscription. Undefined before the subscription is
   * made and once it has been run — the quit teardown below runs it exactly once.
   */
  let unsubscribeInterfaceMode: UnsubscriberAsync | undefined;

  let isAppQuitting = false;
  app.on('will-quit', async (e) => {
    if (!isAppQuitting) {
      logger.info('Main process is quitting');
      // Before anything that can fail or wait: the scroll group and theme hosts let their stores lag
      // memory so a held-down navigation key does not fsync per verse and a dragged colour picker
      // does not fsync per frame, and this is the last moment that lag can be closed. Synchronous
      // and unconditional, so quitting right after navigating or changing the theme still opens on
      // the right reference, in the right theme, next time.
      flushPersistedScrollGroupState();
      flushPersistedThemeState();
      // Stop the startup boot-race retry loop before networkService.shutdown() tears down the
      // connection, so a late retry can't resurrect it (a no-op if the window close already aborted).
      startupTasksAbort.abort();
      // A real quit ends the Simple-mode readiness wait too, including the macOS last-window-close
      // case the window handler deliberately let through — that exception exists for an app that
      // stays resident, and this one is not.
      startupReadinessAbort.abort();

      // Prevent closing before graceful shutdown is complete.
      // Also, in the future, this should allow a "are you sure?" dialog to display.
      e.preventDefault();
      isAppQuitting = true;

      // Cleared before it is run so a second pass through here cannot run it again
      const unsubscribeMode = unsubscribeInterfaceMode;
      unsubscribeInterfaceMode = undefined;
      const unsubscribeMenubar = unsubscribeMacosMenubar;
      unsubscribeMacosMenubar = undefined;

      /**
       * Unsubscribe one session-long subscription on the way out, bounded.
       *
       * Each is an RPC to the extension host, which is still up at this point and should answer at
       * once — but one that has stopped answering would otherwise hold the whole quit for the
       * request timeout, and a subscription left behind in a process about to exit costs nothing.
       *
       * @param name What is being unsubscribed, for the log
       * @param unsubscribe The unsubscriber, if there is one
       */
      const unsubscribeBounded = async (
        name: string,
        unsubscribe: (() => Promise<boolean>) | undefined,
      ) => {
        if (!unsubscribe) return;
        const didFinishUnsubscribing = await waitForDuration(async () => {
          try {
            await unsubscribe();
          } catch (error) {
            logger.warn(`Failed to unsubscribe ${name}: ${getErrorMessage(error)}`);
          }
          return true;
        }, PROCESS_CLOSE_TIME_OUT_MS);
        if (!didFinishUnsubscribing)
          logger.warn(
            `${name} did not unsubscribe within ${PROCESS_CLOSE_TIME_OUT_MS} ms; quitting anyway`,
          );
      };

      // Together rather than one after the other: they are independent, and waiting on them in turn
      // would make the quit's worst case before the process-close waits the sum of their bounds.
      await Promise.all([
        unsubscribeBounded('the interface mode', unsubscribeMode),
        unsubscribeBounded('the macOS menubar', unsubscribeMenubar),
      ]);

      await stopChildProcessesInOrder({
        waitForExtensionHostToClose: () =>
          extensionHostService.waitForClose(PROCESS_CLOSE_TIME_OUT_MS),
        closeWebSocketClients: () =>
          networkService.closeWebSocketClients(INTENTIONAL_CLOSE_CODE, 'app shutdown'),
        waitForDataProviderToClose: () =>
          dotnetDataProvider.waitForClose(PROCESS_CLOSE_TIME_OUT_MS),
      });
      // Windows are normally destroyed by now, so this closes nothing; it is the backstop for a
      // port still open when the network goes down, so it reads as an intentional close.
      closeAllPapiPorts(INTENTIONAL_CLOSE_CODE, 'app shutdown');
      await networkService.shutdown();

      // In development, the dotnet watcher was killed so we have to wait here.
      if (process.env.NODE_ENV !== 'production') await wait(500);

      app.quit();
    } else {
      dotnetDataProvider.kill();
      extensionHostService.kill();
    }
  });

  app
    .whenReady()
    .then(async () => {
      // Set up ipc handlers
      ipcMain.handle(
        'electronAPI:env.test',
        (_event, message: string) => `From main.ts: test ${message}`,
      );

      // powerMonitor throws if touched before 'ready', so this is registered here rather than at
      // module load time.
      registerPowerMonitorListeners(powerMonitor);

      // When packaged, the app loads from file:// which has an opaque (null) origin and sends no
      // Referer header. YouTube embeds require a non-null HTTP/HTTPS Referer and show Error 153
      // when none is present. Intercept YouTube requests and add a Referer so embedded YouTube
      // iframes work in the packaged app. See more about this requirement at
      // https://developers.google.com/youtube/terms/required-minimum-functionality#embedded-player-api-client-identity
      session.defaultSession.webRequest.onBeforeSendHeaders(
        { urls: ['https://*.youtube.com/*', 'https://*.youtube-nocookie.com/*'] },
        (details, respond) => {
          const { requestHeaders } = details;
          if (!requestHeaders.Referer)
            // Made up URL that communicates the general idea that the request is coming from our app
            requestHeaders.Referer = 'https://app.platform.paratext.org/';
          respond({ requestHeaders });
        },
      );

      // Usersnap's native screenshot asks for a display-media stream. When Usersnap is configured,
      // serve the window's top frame without showing an OS screen picker. Code in the top frame's
      // origin, including web views created with the default `allowSameOrigin`, shares that grant;
      // web views with `allowSameOrigin: false` and any other iframe are denied (see
      // `selectDisplayMediaSource`).
      registerDisplayMediaRequestHandler(session.defaultSession, USERSNAP_SPACE_API_KEY);
      // Logs why Usersnap requests failed, which the renderer cannot see. This takes defaultSession's
      // only onCompleted and onErrorOccurred listeners (Electron keeps one per event), so route any
      // other use of those events through it rather than registering another.
      registerUsersnapNetworkErrorLogging(session.defaultSession, USERSNAP_SPACE_API_KEY);

      // Web views can borrow the renderer's native WebSocket, so the PAPI port is closed to every
      // renderer window here. This owns the default session's only `onBeforeRequest` listener;
      // registering another would replace it and silently reopen the port.
      registerPapiPortRequestBlock(session.defaultSession);

      // Install Chromium devtools extensions once (not per-window)
      if (isDebug) {
        await installExtensions();
      }

      // Subscribe to macOS menubar once globally (not per-window). Its unsubscribe is handed to the
      // ordered teardown in `will-quit` rather than registered as a second listener there: a second
      // listener runs on the FIRST emission, while that teardown has only begun, and `will-quit` is
      // emitted again after the teardown re-quits, so it would run twice as well as too early.
      if (process.platform === 'darwin') {
        try {
          unsubscribeMacosMenubar = await subscribeCurrentMacosMenubar();
        } catch (error) {
          logger.info(`Failed to build the macOS menubar ${error}`);
        }
      }

      await applyPendingFirstRunReset();

      // Caught here rather than left to reject this chain: `createWindow` refuses outright during a
      // quit and the restore reads from disk, so this can fail — and a rejection would skip the
      // `activate` registration below, which is the only thing that brings windows back on macOS
      // after the last one closes.
      let startupInterfaceMode: SettingTypes['platform.interfaceMode'] | undefined;
      try {
        // The mode the restore ACTED on, rather than a second read of the same setting. Two reads
        // with an await between them can disagree — the user can change the mode while the restore
        // is still creating windows — and seeding the orchestration with the later one would leave
        // it recording a mode whose window set was never built, which the same-value guard below
        // would then never correct.
        startupInterfaceMode = await restoreWindows();
      } catch (e) {
        logger.error(`Failed to restore windows at startup: ${getErrorMessage(e)}`);
      }

      // Which windows the application has is the interface mode's to decide from here on: simple
      // mode is single-window, power mode is not. Wired AFTER the restore, so the restore creates
      // its windows against an unknown mode and is never refused by the single-window guard.
      //
      // Subscribed once for the session rather than per window, like the macOS menubar above: the
      // mode is one global value, and the reaction is about the set of windows rather than about
      // any one of them.
      setModeSwitchClosePredicate(isClosingForModeSwitch);
      initializeModeSwitchOrchestration(
        {
          getTrackedWindowIds: () => getTrackedWindows().map((tracked) => tracked.windowId),
          isPrimaryWindow,
          isWindowClosing: isWindowMarkedClosing,
          isWindowAbandoned,
          markWindowClosing,
          unmarkWindowClosing: markWindowNotClosing,
          hideWindow: (windowId) => getWindowById(windowId)?.hide(),
          // `showInactive`, not `show`: a window coming back from a close that did not happen must
          // not pull focus off whichever window the switch brought forward. A window the user had
          // minimized still comes back restored — `hide` does not record that it was minimized —
          // which is a smaller wrong than stealing focus.
          showWindow: (windowId) => getWindowById(windowId)?.showInactive(),
          closeWindow: (windowId) => {
            const window = getWindowById(windowId);
            if (!window) return false;
            window.close();
            return true;
          },
          startCloseSyncForWindows: startWindowCloseTasksWithoutWaiting,
          focusWindow,
          isAppShuttingDown,
          getPreservedEntryIds,
          createWindowForEntry: async (entryWindowId) => {
            const entry = getEntryByWindowId(entryWindowId);
            if (!entry) {
              logger.warn(
                `Not reopening window entry ${entryWindowId}; it is no longer in the structure`,
              );
              return;
            }
            await createWindow({ kind: 'preserved-entry', entry }, { isUserRequested: true });
          },
          writeInterfaceModeSetting: async (mode) => {
            await settingsService.set('platform.interfaceMode', mode);
          },
        },
        startupInterfaceMode,
      );
      try {
        unsubscribeInterfaceMode = await settingsService.subscribe(
          'platform.interfaceMode',
          async (newMode) => {
            if (isPlatformError(newMode)) {
              logger.warn(`Could not read the updated interface mode: ${getErrorMessage(newMode)}`);
              return;
            }
            await handleInterfaceModeChanged(newMode);
          },
          // Not retrieved immediately. The restore reports the mode it acted on and that value is
          // the seed, so an initial delivery could only ever repeat it — and treating it as a
          // change would run a switch reaction on an ordinary launch, un-minimizing a window
          // started minimized and pulling a window in front of a user who has moved on.
          { retrieveDataImmediately: false },
        );
      } catch (e) {
        logger.warn(`Failed to subscribe to interface mode changes: ${getErrorMessage(e)}`);
      }

      // Collapse overlapping restores: 'activate' can fire again (rapid dock clicks) while a
      // previous restore is still creating windows — and before the first window exists, the
      // no-windows guard below does not catch that. A second concurrent restoreWindows run would
      // reset the layout persistence tracking mid-restore and create duplicate windows, so late
      // callers await the in-flight run instead of starting their own.
      let restoreWindowsInFlight:
        | Promise<SettingTypes['platform.interfaceMode'] | undefined>
        | undefined;
      // The switch generation as of the moment the in-flight restore started reading the mode.
      // Seeding below compares against it, so a real switch delivered while the restore was
      // running is not clobbered by the restore's now-stale reading once it finishes.
      let restoreGeneration = 0;
      app.on('activate', async () => {
        // On macOS it's common to re-create windows in the app when the
        // dock icon is clicked and there are no other windows open.
        //
        // Asking whether the app is on its way down as well as counting windows, because for the
        // moment between a window being destroyed and its `closed` handler stopping tracking it,
        // the two disagree: the window is out of the count already but is still recorded as
        // closing. `createWindow` refuses in that state, correctly — reporting the refusal as a
        // failure to restore windows is what this avoids.
        if (getWindows().length !== 0 || isAppShuttingDown()) return;
        try {
          if (!restoreWindowsInFlight) {
            restoreGeneration = getSwitchGeneration();
            restoreWindowsInFlight = restoreWindows().finally(() => {
              restoreWindowsInFlight = undefined;
            });
          }
          // Seeded from this restore too. A session that reactivates with no windows reads the mode
          // again, and the orchestration has to agree with the window set this restore just built.
          seedInterfaceMode(await restoreWindowsInFlight, restoreGeneration);
        } catch (e) {
          logger.error(`Failed to restore windows on activate: ${getErrorMessage(e)}`);
        }
      });

      return undefined;
    })
    .catch((e) => logger.error(`Error in app.whenReady: ${getErrorMessage(e)}`));

  // #endregion

  // #region Ensure the request timeout has been set

  // settingsService updates the request timeout during initialization, so using the service in any
  // way ensures the timeout is set
  try {
    logger.debug(`Request timeout is ${await settingsService.get('platform.requestTimeout')} sec`);
  } catch (e) {
    logger.warn(`Failed to get request timeout from settings: ${getErrorMessage(e)}`);
  }

  // #endregion

  // #region Register commands

  // `main.ts`'s command handler declarations are in `papi-shared-types.ts` so papi-dts sees them

  commandService.registerCommand('platform.restartExtensionHost', restartExtensionHost, {
    method: {
      summary:
        'Restart the extension host which reloads and reinitializes TS/JS extensions. Resolves ' +
        'once the new process is forked. A call while a restart is already in flight (until the ' +
        'new extension host announces its start) joins that restart and resolves with it, at ' +
        'once if the new process is already forked.',
      params: [],
      result: {
        name: 'return value',
        schema: { type: 'null' },
      },
    },
  });

  commandService.registerCommand(
    'platform.getLogFileContent',
    async () => {
      try {
        const logFile = logger.transports.file.getFile();
        const logFilePath = logFile.toString();

        const logContent = await readFile(logFilePath, 'utf8');

        return logContent;
      } catch (error) {
        return `Error reading log file: ${error instanceof Error ? error.message : String(error)}`;
      }
    },
    {
      method: {
        summary: 'Get the current log file content for debugging purposes',
        params: [],
        result: {
          name: 'return value',
          schema: { type: 'string' },
        },
      },
    },
  );

  commandService.registerCommand('platform.getFeedbackSystemDetails', getFeedbackSystemDetails, {
    method: {
      'x-experimental': true,
      summary:
        'Get the computer details sent with every feedback report: operating system, graphics, ' +
        'display scale, and memory. None of them identifies the user or the computer. A source ' +
        'that fails or is too slow is left out',
      params: [],
      result: {
        name: 'return value',
        schema: { type: 'object' },
      },
    },
  });

  commandService.registerCommand(
    'platform.getFeedbackComputerName',
    async () => getFeedbackComputerName(),
    {
      method: {
        'x-experimental': true,
        summary:
          "Get the computer's name for a feedback report. It is personal: callers need the " +
          "user's consent before sending it anywhere",
        params: [],
        result: {
          name: 'return value',
          schema: { type: 'string' },
        },
      },
    },
  );

  commandService.registerCommand(
    'platform.getFeedbackLogs',
    async () => getFeedbackLogs(logger.transports.file.getFile().toString()),
    {
      method: {
        'x-experimental': true,
        summary:
          'Get the newest part (at most 1 MB each) of the current and previous log files for a ' +
          'feedback report. Callers need the ' +
          "user's consent before sending the result anywhere, and should not call this before " +
          'the user consents. A file that is missing, unreadable, or too slow is left ' +
          'out',
        params: [],
        result: {
          name: 'return value',
          schema: { type: 'object' },
        },
      },
    },
  );

  commandService.registerCommand(
    'platform.createWindow',
    async () => {
      await createWindow(undefined, { isUserRequested: true });
    },
    {
      method: {
        'x-experimental': true,
        summary:
          'Create a new application window. Rejected in simple interface mode, which is ' +
          'single-window',
        params: [],
        result: {
          name: 'return value',
          schema: { type: 'null' },
        },
      },
    },
  );

  commandService.registerCommand(
    'platform.getFocusedWindowId',
    async () => {
      // The honest answer about focus, not the window calls are routed to. Those differ while a
      // newly opened window has OS focus but has not finished starting, and callers of this command
      // are asking about the window the user is looking at.
      return getFocusedWindowId();
    },
    {
      method: {
        'x-experimental': true,
        summary: 'Get the ID of the currently focused window',
        params: [],
        result: {
          name: 'return value',
          schema: { oneOf: [{ type: 'string' }, { type: 'null' }] },
        },
      },
    },
  );

  commandService.registerCommand(
    'platform.getWindows',
    async () => {
      // Read on call rather than pushed on change: callers want this at the moment they offer the
      // user a choice of windows and never again, so there is nothing to keep in sync.
      //
      // Offered windows are ones that can still take the work: a window whose close has begun is
      // on its way out, and one whose renderer is dead with no reload coming can never receive
      // anything. Picking either sends the user's action nowhere. A window that has not finished
      // starting is deliberately still offered — it is on screen, the user can see it, and work
      // sent to it lands once it is ready. Its name is the one thing it cannot supply yet, which is
      // why its readiness travels with it.
      const availableWindows = getTrackedWindows()
        .filter(({ windowId }) => !isWindowMarkedClosing(windowId) && !isWindowAbandoned(windowId))
        .map(({ windowId, window }) => ({
          windowId,
          getTitle: () => window.getTitle(),
          wasEverReady: wasWindowEverReady(windowId),
        }));
      return summarizeWindows(availableWindows, isPrimaryWindow);
    },
    {
      method: {
        'x-experimental': true,
        summary:
          'List every open window with the title it is currently showing, for offering the user ' +
          'a choice of window. Titles follow each window’s own content, so they can repeat',
        params: [],
        result: {
          name: 'return value',
          schema: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                windowId: { type: 'string' },
                label: { type: 'string' },
                isMain: { type: 'boolean' },
              },
              required: ['windowId', 'label', 'isMain'],
            },
          },
        },
      },
    },
  );

  commandService.registerCommand(
    'platform.quit',
    async () => {
      app.quit();
    },
    {
      method: {
        summary: 'Close the platform, including all processes started by it',
        params: [],
        result: {
          name: 'return value',
          schema: { type: 'null' },
        },
      },
    },
  );

  commandService.registerCommand(
    'platform.restart',
    async () => {
      // Only set up to restart once. This could accidentally be called twice if `app.quit` is
      // canceled or if someone requested to restart multiple times in the few seconds it takes
      // `app.quit` to run because of the `will-quit` event
      if (!willRestart) {
        willRestart = true;

        app.relaunch({
          // If in portable app, relaunch properly. If not, take default action. Thanks to Araxeus at
          // https://github.com/electron-userland/electron-builder/issues/4110#issuecomment-1050149429
          execPath: process.env.PORTABLE_EXECUTABLE_FILE,
        });
      }
      app.quit();
    },
    {
      method: {
        summary: 'Restart the platform, including all processes started by it',
        params: [],
        result: {
          name: 'return value',
          schema: { type: 'null' },
        },
      },
    },
  );

  commandService.registerCommand(
    'platform.getOSPlatform',
    async () => {
      return os.platform();
    },
    {
      method: {
        summary: 'Get the os platform ("win32", "darwin", "linux")',
        params: [],
        result: {
          name: 'return value',
          schema: { type: 'null' },
        },
      },
    },
  );

  commandService.registerCommand('platform.getAutomaticSyncConsent', getAutomaticSyncConsent, {
    method: {
      summary:
        'Whether the first-run sync consent gate allows an automatic Simple-mode Send/Receive to start now',
      params: [],
      result: {
        name: 'return value',
        schema: {
          type: 'string',
          enum: ['granted', 'unconfirmed', 'unreadable', 'deferred', 'notYetSynced'],
        },
      },
    },
  });

  commandService.registerCommand(
    'platform.deferAutomaticSyncForSession',
    async () => deferAutomaticSyncForSession(),
    {
      method: {
        summary: 'Withhold automatic Simple-mode Send/Receive for the rest of this app session',
        params: [],
        result: {
          name: 'return value',
          schema: { type: 'null' },
        },
      },
    },
  );

  commandService.registerCommand(
    'platform.isFullScreen',
    async () => {
      return false; // TODO implement;
    },
    {
      method: {
        summary: 'If platform runs in full screen mode',
        params: [],
        result: {
          name: 'return value',
          schema: { type: 'null' },
        },
      },
    },
  );

  const liveDocsUrl = `https://playground.open-rpc.org/?transport=websocket&schemaUrl=${encodeURIComponent('ws://localhost:8876\n')}&uiSchema[appBar][ui:splitView]=false&uiSchema[appBar][ui:input]=false&uiSchema[appBar][ui:examplesDropdown]=false&uiSchema[appBar][ui:transports]=false&uiSchema[appBar][ui:darkMode]=true&uiSchema[appBar][ui:title]=PAPI`;
  commandService.registerCommand(
    'platform.openDeveloperDocumentationUrl',
    async () => {
      await openExternal(liveDocsUrl);
    },
    {
      method: {
        summary: 'Open the OpenRPC documentation in a browser',
        params: [],
        result: {
          name: 'return value',
          schema: { type: 'null' },
        },
      },
    },
  );

  commandService.registerCommand(
    'platform.openWindow',
    async (url) => {
      logger.debug(`Main opening window with url from command: ${url}`);
      await openExternal(url);
    },
    {
      method: {
        summary: "Open a link in the user's default browser",
        params: [
          {
            name: 'url',
            required: true,
            summary: 'The url to open',
            schema: { type: 'string' },
          },
        ],
        result: {
          name: 'return value',
          schema: { type: 'null' },
        },
      },
    },
  );

  commandService.registerCommand(
    'platform.openTermsOfService',
    async () => {
      // Parented to the window the user clicked the link in, so Electron closes the document with
      // it and counts it against that window rather than keeping the application alive on its own.
      // Falls back to any tracked window: the parent only has to be an application window, and the
      // focused one is merely the best guess at which.
      const focusedWindowId = getFocusedWindowId();
      const parent =
        (focusedWindowId ? getWindowById(focusedWindowId) : undefined) ?? getWindows()[0];
      await openTermsOfServiceWindow(openExternal, parent);
    },
    {
      method: {
        summary: 'Open the Terms of Service document that ships with the application',
        params: [],
        result: {
          name: 'return value',
          schema: { type: 'null' },
        },
      },
    },
  );

  commandService.registerCommand(
    'platform.zoomIn',
    async () => {
      await zoomIn();
    },
    {
      method: {
        summary:
          'Increase the app-wide interface scaling — menus, toolbars and content — to the next ' +
          '10 % mark in that direction. Has no default keyboard shortcut; per-pane content zoom ' +
          'uses platform.webViewContentZoomIn.',
        params: [],
        result: {
          name: 'return value',
          schema: { type: 'null' },
        },
      },
    },
  );

  commandService.registerCommand(
    'platform.zoomOut',
    async () => {
      await zoomOut();
    },
    {
      method: {
        summary:
          'Decrease the app-wide interface scaling — menus, toolbars and content — to the next ' +
          '10 % mark in that direction. Has no default keyboard shortcut; per-pane content zoom ' +
          'uses platform.webViewContentZoomOut.',
        params: [],
        result: {
          name: 'return value',
          schema: { type: 'null' },
        },
      },
    },
  );

  // #endregion

  // #region Noisy dev tests

  if (globalThis.isNoisyDevModeEnabled) {
    // Register commands only for testing purposes
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const testCommandHandlers: { [commandName: string]: (...args: any[]) => any } = {
      'test.echo': async (message: string) => {
        return message;
      },
      'test.echoExtensionHost': async (message: string) => {
        await commandService.sendCommand('test.addMany', 3, 5, 7, 1, 4);
        return message;
      },
      'test.throwError': async (message: string) => {
        throw new Error(`Test Error thrown in throwError command: ${message}`);
      },
    };

    Object.entries(testCommandHandlers).forEach(([commandName, handler]) => {
      // Re-assert type after passing through `forEach`.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      commandService.registerCommand(commandName as CommandNames, handler);
    });

    // Call a test command registered elsewhere
    setTimeout(async () => {
      logger.debug(
        `Add Many (from EH): ${await commandService.sendCommand('test.addMany', 2, 5, 9, 7)}`,
      );
    }, 20000);

    // Register a test network object
    const testMain = {
      doStuff: (stuff: string) => {
        const result = `testMain did stuff: ${stuff}!`;
        logger.debug(result);
        return result;
      },
      dispose: () => {
        logger.debug('testMain.dispose() ran in testMain');
        return Promise.resolve(true);
      },
    };

    const testMainDisposer = await networkObjectService.set('testMain', testMain);
    testMain.doStuff('main things');
    testMainDisposer.onDidDispose(() => {
      logger.debug('testMain disposed in main message #1');
    });
    testMainDisposer.onDidDispose(() => {
      logger.debug('testMain disposed in main message #2');
    });

    setTimeout(testMainDisposer.dispose, 20000);

    // Create a test network object registered elsewhere
    setTimeout(async () => {
      let testExtensionHost = await networkObjectService.get<{
        getVerse: () => Promise<string>;
      }>('testExtensionHost');
      if (testExtensionHost) {
        logger.debug(`get verse: ${await testExtensionHost.getVerse()}`);
        testExtensionHost.onDidDispose(() => {
          logger.debug('testExtensionHost disposed in main');
          testExtensionHost = undefined;
        });
      } else logger.error('Could not get testExtensionHost from main');
    }, 5000);

    // Dump all the network objects after things have settled a bit
    setTimeout(async () => {
      logger.info(
        `Available network request types after 30 seconds: ${serialize(
          // `GET_METHODS` is required by OpenRPC to get the list of available methods
          // eslint-disable-next-line no-type-assertion/no-type-assertion
          await networkService.request(GET_METHODS as SerializedRequestType, {}),
        )}`,
      );
    }, 30000);

    // Get a data provider and do something with it
    setTimeout(async () => {
      const usxPdp = await get(
        'platformScripture.USX_Chapter',
        '32664dc3288a28df2e2bb75ded887fc8f17a15fb',
      );
      const verse = await usxPdp.getChapterUSX({ book: 'JHN', chapterNum: 1, verseNum: 1 });
      logger.info(`Got PDP data: ${verse}`);

      if (verse !== undefined)
        await usxPdp.setChapterUSX({ book: 'JHN', chapterNum: 1, verseNum: 1 }, verse);

      const basePdp = await get(
        PROJECT_INTERFACE_PLATFORM_BASE,
        '32664dc3288a28df2e2bb75ded887fc8f17a15fb',
      );
      basePdp.setExtensionData(
        { extensionName: 'foo', dataQualifier: 'fooData' },
        'This is the data from extension foo',
      );
    }, 20000);
  }

  // #endregion
}

async function restartExtensionHost() {
  logger.info('Restarting extension host');
  await extensionHostService.restart(PROCESS_CLOSE_TIME_OUT_MS);
}

(async () => {
  logger.info(`Starting ${APP_NAME} version ${APP_VERSION}`);
  await main();
})().catch(logger.error);
