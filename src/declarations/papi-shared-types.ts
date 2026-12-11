declare module 'papi-shared-types' {
  import type { PlatformError, UnsubscriberAsync } from 'platform-bible-utils';
  import type {
    DataProviderDataType,
    DataProviderDataTypes,
    DataProviderSubscriberOptions,
    DataProviderUpdateInstructions,
  } from '@shared/models/data-provider.model';
  import type {
    ExtensionDataEnumerationProjectDataTypes,
    ExtensionDataScope,
    MandatoryProjectDataTypes,
    PROJECT_INTERFACE_PLATFORM_BASE,
    PROJECT_INTERFACE_PLATFORM_EXTENSION_DATA_ENUMERATION,
    WithProjectDataProviderEngineExtensionDataEnumerationMethods,
    WithProjectDataProviderEngineExtensionDataMethods,
  } from '@shared/models/project-data-provider.model';
  import type {
    IDataProvider,
    IDisposableDataProvider,
  } from '@shared/models/data-provider.interface';
  import type { ExtractDataProviderDataTypes } from '@shared/models/extract-data-provider-data-types.model';
  import type {
    NetworkableObject,
    NetworkObjectDetails,
  } from '@shared/models/network-object.model';
  import type {
    ReferenceHistoryUpdateInfo,
    ScrollGroupUpdateInfo,
  } from '@shared/services/scroll-group.service-model';
  import type { FeedbackLogs, FeedbackSystemDetails } from '@shared/models/feedback-report.model';
  import type { ExtensionHostStoppedEvent } from '@shared/models/extension-host-lifecycle.model';
  import type {
    AppWindowInputEvent,
    FocusedWindowIdEvent,
    WindowSummary,
  } from '@shared/services/window.service-model';
  import type {
    CloseWebViewEvent,
    OpenWebViewEvent,
    UpdateWebViewEvent,
  } from '@shared/services/web-view.service-model';
  // Used in JSDocs
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  import type { WebViewFactory } from '@shared/models/web-view-factory.model';
  // Used in JSDocs
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  import type { IWebViewProvider } from '@shared/models/web-view-provider.model';
  import { ContentZoomAreaId, WebViewId } from '@shared/models/web-view.model';

  // #region Commands

  /**
   * What `platform.resetFirstRun` does with the Paratext registration in Platform.Bible's own
   * ParatextData folder. Paratext 9's registration is never changed.
   *
   * - `keep`: leave the registration as it is
   * - `copyFromParatext9`: on the restart, replace Platform.Bible's registration and internet
   *   settings with fresh copies of Paratext 9's, the way a Paratext 9 user's first launch does.
   *   With no registered Paratext 8 or 9 on the machine, this leaves Platform.Bible unregistered
   *   and on default internet settings.
   * - `clear`: remove the registration, like a Paratext 9 user who never registered
   *
   * @experimental This type is unstable and may change or disappear without notice
   */
  export type ResetFirstRunRegistration = 'keep' | 'copyFromParatext9' | 'clear';

  /**
   * Options for `platform.resetFirstRun`
   *
   * @experimental This type is unstable and may change or disappear without notice
   */
  export type ResetFirstRunOptions = {
    /** What to do with the registration. Defaults to `keep`. */
    registration?: ResetFirstRunRegistration;
  };

  // TODO: Adding an index type removes type checking on the key :( How do we make sure extensions provide only functions?
  /**
   * Function types for each command available on the papi. Each extension can extend this interface
   * to add commands that it registers on the papi with `papi.commands.registerCommand`.
   *
   * Note: Command names must consist of two strings separated by at least one period. We recommend
   * one period and lower camel case in case we expand the api in the future to allow dot notation.
   *
   * An extension can extend this interface to add types for the commands it registers by adding the
   * following to its `.d.ts` file:
   *
   * @example
   *
   * ```typescript
   * declare module 'papi-shared-types' {
   *   export interface CommandHandlers {
   *     'myExtension.myCommand1': (foo: string, bar: number) => string;
   *     'myExtension.myCommand2': (foo: string) => Promise<void>;
   *   }
   * }
   * ```
   */
  export interface CommandHandlers {
    // These commands are provided in `main.ts`. They are only here because I needed them to use in
    // other places, but building `papi-dts` wasn't working because it didn't see `main.ts`
    'test.echo': (message: string) => string;
    'test.echoExtensionHost': (message: string) => Promise<string>;
    'test.throwError': (message: string) => void;
    /**
     * Restart the extension host, which reloads and reinitializes TS/JS extensions. Resolves once
     * the new process is forked, before it has started; `platform.onDidStartExtensionHost` says
     * when it has.
     *
     * A call while a restart is already in flight (from its start until the new extension host
     * announces its start) joins that restart and resolves with it, at once if the new process is
     * already forked, rather than stopping the host that is still starting.
     *
     * Only the app's windows, including any WebView in them, and the extension host may call it;
     * other connections are refused with `MethodNotFound`.
     */
    'platform.restartExtensionHost': () => Promise<void>;
    /**
     * Whether the extension host is currently stopped without main having asked it to, and why. A
     * window asks this once at startup, in case the stop happened before it was listening for
     * `platform.onDidStopExtensionHost`.
     *
     * @returns The stop, or nothing while the extension host is running (or has been restarted
     *   since). Over JSON-RPC that "nothing" arrives as `null`, not `undefined`, so test the result
     *   for truthiness rather than comparing it with `undefined`.
     * @experimental
     */
    'platform.getExtensionHostStoppedState': () => Promise<ExtensionHostStoppedEvent | undefined>;
    /** Shut down the application */
    'platform.quit': () => Promise<void>;
    /** Restart the application */
    'platform.restart': () => Promise<void>;
    /** Get the operating system platform */
    'platform.getOSPlatform': () => Promise<string | undefined>;
    /**
     * Get the current log file content for debugging purposes. Only the app's windows, including
     * any WebView in them, may call it; the extension host and other connections are refused with
     * `MethodNotFound`.
     *
     * @deprecated 2026-12-08. Nothing in the app calls it, and it will be removed in a later
     *   version. Use `platform.getFeedbackLogs`, which returns the newest part of the current and
     *   previous log files.
     */
    'platform.getLogFileContent': () => Promise<string>;
    /**
     * Get the computer details sent with every feedback report: operating system, graphics, display
     * scale, and memory. None of them identifies the user or the computer. A source that fails or
     * is too slow is left out. Only the app's windows, including any WebView in them, may call it;
     * the extension host and other connections are refused with `MethodNotFound`.
     *
     * @experimental
     */
    'platform.getFeedbackSystemDetails': () => Promise<FeedbackSystemDetails>;
    /**
     * Get the computer's name for a feedback report. It is personal: callers need the user's
     * consent before sending it anywhere. Only the app's windows, including any WebView in them,
     * may call it; the extension host and other connections are refused with `MethodNotFound`. The
     * access rule does not enforce consent: only the app's report flow asks for it.
     *
     * @experimental
     */
    'platform.getFeedbackComputerName': () => Promise<string>;
    /**
     * Get the newest part (at most 1 MB each) of the current and previous log files for a feedback
     * report. Callers need the user's consent before sending the result anywhere, and should not
     * call this before the user consents. A file that is missing, unreadable, or too slow is left
     * out. Only the app's windows, including any WebView in them, may call it; the extension host
     * and other connections are refused with `MethodNotFound`. The access rule does not enforce
     * consent: only the app's report flow asks for it.
     *
     * @experimental
     */
    'platform.getFeedbackLogs': () => Promise<FeedbackLogs>;
    /** If the browser window is in full screen */
    'platform.isFullScreen': () => Promise<boolean>;
    /**
     * Whether the first-run sync consent gate allows an automatic Simple-mode Send/Receive to start
     * now: `granted`; `unconfirmed` when the first-run wizard has not been answered; `unreadable`
     * when its completion flag or the first-sync state could not be read; `deferred` when the user
     * chose "Don't sync yet" earlier in this app session; or `notYetSynced` when the first
     * Send/Receive (`platform.firstSyncState` is `pending`) has not succeeded yet. Only meaningful
     * in Simple mode: the completion flag is never written in Power mode, so a Power-mode sync must
     * not consult this.
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.getAutomaticSyncConsent': () => Promise<
      'granted' | 'unconfirmed' | 'unreadable' | 'deferred' | 'notYetSynced'
    >;
    /**
     * Withhold automatic Simple-mode Send/Receive for the rest of this app session. Called when the
     * user chooses "Don't sync yet" in the first-run wizard; the next launch syncs as usual.
     * One-way on purpose: nothing lifts the deferral before a restart.
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.deferAutomaticSyncForSession': () => Promise<void>;
    /**
     * Create a new application window.
     *
     * Rejects in simple interface mode, which is single-window and has no chrome that could reach a
     * second window. The first window of a launch is never refused.
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.createWindow': () => Promise<void>;
    /**
     * Get the ID of the currently focused window, or undefined if no window is focused
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.getFocusedWindowId': () => Promise<string | undefined>;
    /**
     * List every open window with the title it is currently showing, for offering the user a choice
     * of window. Titles follow each window's own content, so two windows showing the same thing
     * carry the same label and nothing distinguishes them.
     *
     * Only windows that can still take the work are listed: a window whose close has begun, and one
     * whose renderer has been given up on, are both left out. Either can be the window holding the
     * primary role, so the list can carry no `isMain` at all — absence is not evidence that some
     * other window holds it.
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.getWindows': () => Promise<WindowSummary[]>;
    /**
     * Increase the app-wide interface scaling — menus, toolbars and content — to the next 10 % mark
     * in that direction. Has no default keyboard shortcut; per-pane content zoom uses
     * `platform.webViewContentZoomIn`.
     */
    'platform.zoomIn': () => Promise<void>;
    /**
     * Decrease the app-wide interface scaling — menus, toolbars and content — to the next 10 % mark
     * in that direction. Has no default keyboard shortcut; per-pane content zoom uses
     * `platform.webViewContentZoomOut`.
     */
    'platform.zoomOut': () => Promise<void>;
    /**
     * Zoom one area of a web view's content in by one step (10 %). Without an id, the focused
     * window's last focused tab is the target; without an area, the pane's active area (the one
     * last clicked or focused). Only web views that mark at least one zoom area respond.
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.webViewContentZoomIn': (
      webViewId?: WebViewId,
      areaId?: ContentZoomAreaId,
    ) => Promise<void>;
    /**
     * Zoom one area of a web view's content out by one step (10 %). Without an id, the focused
     * window's last focused tab is the target; without an area, the pane's active area.
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.webViewContentZoomOut': (
      webViewId?: WebViewId,
      areaId?: ContentZoomAreaId,
    ) => Promise<void>;
    /**
     * Return one area of a web view's content to the default zoom set in Settings. Without an id,
     * the focused window's last focused tab is the target; without an area, the pane's active
     * area.
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.webViewContentZoomReset': (
      webViewId?: WebViewId,
      areaId?: ContentZoomAreaId,
    ) => Promise<void>;
    /** Open a browser to the platform's OpenRPC documentation */
    'platform.openDeveloperDocumentationUrl': () => Promise<void>;
    /**
     * Open a link in a new browser window. Like `window.open` in the frontend with
     * `target='_blank'` Consider using a visual indication along with this. E.g. for a menu
     * download the https://lucide.dev/icons/external-link icon, add it to your extension's assets
     * folder and use it like
     *
     * - `"iconPathAfter": "papi-extension://<yourExtension>/assets/icons/external-link.svg"`. We plan
     *   to provide a common set of icons via an API in the future.
     *
     * For a button that opens external urls add
     *
     * - `aria-label="{localizedStrings['%ariaLabel_opensInBrowser%']}"`
     * - Lucide icon `<ExternalLink />`
     */
    'platform.openWindow': (url: string) => Promise<void>;
    /**
     * Open the Terms of Service document that ships beside the application - the terms the
     * distributed application is licensed to the user under, rather than this repository's AGPL
     * source (see LICENSING.md).
     *
     * The document is a self-contained HTML file, shown in a window the application owns rather
     * than handed to the operating system. One window at a time: a second request focuses the one
     * already open. Every link in the document leaves through the browser, so the window only ever
     * shows the document.
     *
     * @throws If the document could not be loaded. A caller that offers this as a link needs to be
     *   able to tell the user the document did not open, so the failure is reported rather than
     *   only logged.
     */
    'platform.openTermsOfService': () => Promise<void>;

    // These commands are provided in `web-view.service-shard.ts`
    /** @deprecated 3 December 2024. Renamed to `platform.openSettings` */
    'platform.openProjectSettings': (webViewId: string) => Promise<void>;
    /** @deprecated 3 December 2024. Renamed to `platform.openSettings` */
    'platform.openUserSettings': () => Promise<void>;
    'platform.openSettings': (webViewId?: WebViewId) => Promise<void>;
    /**
     * Open a Settings tab limited to the project shown in the given web view — the same as
     * `platform.openSettings`, under a name of its own so a web view's Project settings menu item
     * can show its keyboard shortcut without the main menu's Settings item, which runs
     * `platform.openSettings`, showing it too.
     *
     * @param webViewId Web view whose project the Settings tab should be limited to, if any
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.openProjectSettingsForWebView': (webViewId?: WebViewId) => Promise<void>;

    // These commands are provided in `web-view.service-router.ts` (main)
    /**
     * Move a web view to a window created for it.
     *
     * A move closes the web view in the window that holds it and reopens it — same
     * `useWebViewState` state — in the target window. Consumers see a close event in the source and
     * an open event in the target, and the web view controller is disposed and re-created: a held
     * controller reference must be re-acquired after a move. The returned id is the authoritative
     * id of the web view after the move — the same id as `webViewId`, since a web view keeps the id
     * it was minted with for its whole life, across any number of moves — so use the returned id
     * for anything after the move. In Simple mode — single-window by design — there is no other
     * window to move to, and this does nothing.
     *
     * A failed move says where it left the web view, as a machine-readable marker at the front of
     * the error message: `[webViewMoveFailure:<where>]`, where `<where>` is
     * `reopened-in-source-window` (nothing about where it lives changed),
     * `reopened-in-focused-window` (it did move, just not to the window that was asked for),
     * `not-reopened` (it is open in no window, and only the log holds what it was),
     * `reached-new-window-unconfirmed` (the window created for the move is holding it, but the move
     * could not get that confirmed), `possibly-closed` (taking it out of its window is what failed,
     * so where it is cannot be told), or `already-moving` (this call was refused before it started,
     * because another move of the same web view was already running — the web view is wherever that
     * other move leaves it). The marker rides in the message because a rejection that crosses
     * processes reaches its caller as a code and a message and nothing else. A failure decided
     * before the move touches the web view for any other reason — an unknown target window, a
     * target on its way out, an interface mode that could not be read — carries no marker. Strip
     * the marker before showing the message to a user — it is there to be classified on, not read.
     *
     * @param webViewId Web view to move
     * @param isUserRequested Whether a person in this app asked for this move — a tab's own context
     *   menu did. Defaults to `false`, which is the right answer for an extension moving a view on
     *   its own: the window that appears does not take the foreground, so it cannot interrupt
     *   whatever the user is doing. Pass `true` only from a control the user operated
     * @returns Authoritative id of the web view in its new window — the same id as `webViewId`; see
     *   above
     * @experimental The `isUserRequested` parameter is new; the rest of this command is
     *   long-established.
     */
    'platform.moveWebViewToNewWindow': (
      webViewId: WebViewId,
      isUserRequested?: boolean,
    ) => Promise<WebViewId>;
    /**
     * Move a web view to an existing window, named by its window id (see
     * `papi.window.getWindowId()` for the id of the window the caller is in, or
     * `platform.getFocusedWindowId` for whichever window the user is looking at). Ids are
     * platform-assigned and never reused within a profile.
     *
     * Same semantics as `platform.moveWebViewToNewWindow` — including the marker a failed move
     * carries to say where it left the web view — and: moving a web view to the window it is
     * already in does nothing, and naming a window that does not exist is an error that leaves the
     * web view where it is.
     *
     * @param webViewId Web view to move
     * @param targetWindowId Window to move it to
     * @param isUserRequested Whether a person in this app asked for this move — a tab's own context
     *   menu did. Defaults to `false`, which is the right answer for an extension moving a view on
     *   its own. A target window the platform opened without activation and the user has not yet
     *   been in stays backgrounded unless this is `true`: naming it is the user asking to go there,
     *   which is what raises it. Pass `true` only from a control the user operated
     * @returns Authoritative id of the web view in its new window — the same id as `webViewId`; see
     *   `platform.moveWebViewToNewWindow`
     * @experimental The `isUserRequested` parameter is new; the rest of this command is
     *   long-established.
     */
    'platform.moveWebViewToWindow': (
      webViewId: WebViewId,
      targetWindowId: string,
      isUserRequested?: boolean,
    ) => Promise<WebViewId>;

    /** Open a dialog that displays essential information about the application */
    'platform.about': () => Promise<void>;
    /**
     * Open Usersnap feedback form to submit an idea. The idea is sent with technical details about
     * the app and this computer that do not identify the user; the app adds no personal details or
     * logs.
     */
    'platform.usersnapSubmitIdea': () => Promise<void>;
    /**
     * Start reporting an issue through Usersnap: asks the user whether to include their personal
     * details, then opens the feedback form. Resolves as soon as the request starts, before the
     * user answers or the form opens.
     */
    'platform.usersnapReportIssue': () => Promise<void>;
    /** Check if a Usersnap form is currently open */
    'platform.isUsersnapFormCurrentlyOpen': () => Promise<boolean>;
    /** Call close function for Usersnap forms known to the application */
    'platform.closeOpenUsersnapForm': () => Promise<void>;

    // This command is provided in `onboarding-tour.service-router.ts` (main)
    /**
     * Show the orientation tour again from its first stop, in the window the user is working in.
     * Available in both interface modes: in Power mode the tour reduces to the stops whose anchors
     * exist there, which today is the toolbar's profile button.
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.showOnboardingTour': () => Promise<void>;

    // This command is provided in `first-run.service-router.ts` (main)
    /**
     * Developer and tester tool, not for extensions to call: it can delete the user's registration.
     *
     * Forget first-run progress and restart into the first-run wizard, in Simple mode, as a new
     * user — or a Paratext 9 user launching Platform.Bible for the first time — would see it. Also
     * clears the orientation tour's completion and whether the user was asked for an internet-use
     * choice (`platform.internetUseChoiceAsked`), sets `platform.firstSyncState` to `pending` so
     * the wizard's Sync step returns and automatic syncs wait until a sync succeeds again (a later
     * successful Send/Receive sets it back to `synced`), and turns `platform.syncOnStartup` and
     * `platform.showRegistrationReminderOnStartup` back on. It writes `pending` even in a build
     * without Send/Receive, where no sync can clear it, so afterwards
     * `platform.getAutomaticSyncConsent` answers `notYetSynced` there from then on; such a build
     * runs no automatic syncs, so nothing is held back. Works in installed builds: press F12 and
     * run `await papi.commands.sendCommand('platform.resetFirstRun')` in the console. Only the
     * app's windows, including any WebView in them, may call it; the extension host and other
     * connections are refused with `MethodNotFound`.
     *
     * @param options What to do with the Paratext registration; see {@link ResetFirstRunOptions}
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.resetFirstRun': (options?: ResetFirstRunOptions) => Promise<void>;

    // These commands are provided in `scroll-group-navigation.commands.ts` (main)
    /**
     * Navigate the active scroll group to the next chapter (rolls into the next book)
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.goToNextChapter': () => Promise<void>;
    /**
     * Navigate the active scroll group to the previous chapter (rolls into the previous book)
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.goToPreviousChapter': () => Promise<void>;
    /**
     * Navigate the active scroll group to the next book (chapter 1, verse 1)
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.goToNextBook': () => Promise<void>;
    /**
     * Navigate the active scroll group to the previous book (chapter 1, verse 1)
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.goToPreviousBook': () => Promise<void>;
    /**
     * Navigate the active scroll group to the next verse
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.goToNextVerse': () => Promise<void>;
    /**
     * Navigate the active scroll group to the previous verse
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.goToPreviousVerse': () => Promise<void>;
    /**
     * Open the appropriate Book Chapter Control (the active tab's if it shows one, else the top
     * toolbar's) and focus its input, ready for typing a reference
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.openBookChapterControl': () => Promise<void>;
    /**
     * Navigate the reference history in the physical "left" direction. Acts on the same scroll
     * group the top toolbar follows (the active web view's scroll group), so a keyboard shortcut
     * and the on-screen history buttons can never disagree. The window supplies its UI layout
     * direction and the physical direction is resolved to a logical one against it: left = back in
     * LTR, forward in RTL (the pair swaps, physical-direction preserving). The main-process
     * keyboard handler dispatches this directly so it never needs to know the UI direction or the
     * active scroll group.
     *
     * @returns `true` if navigation happened; `false` when there is no history in that direction or
     *   the active web view has no scroll group (a detached ref)
     * @throws If there is no window to navigate in, or the window could not say what to navigate.
     *   `false` reports only that there was nowhere to move to, never that the command could not be
     *   run.
     * @experimental
     */
    'platform.navigateLeftInReferenceHistory': () => Promise<boolean>;
    /**
     * Navigate the reference history in the physical "right" direction. Acts on the same scroll
     * group the top toolbar follows (the active web view's scroll group), so a keyboard shortcut
     * and the on-screen history buttons can never disagree. The window supplies its UI layout
     * direction and the physical direction is resolved to a logical one against it: right = forward
     * in LTR, back in RTL (the pair swaps, physical-direction preserving). The main-process
     * keyboard handler dispatches this directly so it never needs to know the UI direction or the
     * active scroll group.
     *
     * @returns `true` if navigation happened; `false` when there is no history in that direction or
     *   the active web view has no scroll group (a detached ref)
     * @throws If there is no window to navigate in, or the window could not say what to navigate.
     *   `false` reports only that there was nowhere to move to, never that the command could not be
     *   run.
     * @experimental
     */
    'platform.navigateRightInReferenceHistory': () => Promise<boolean>;

    // These commands are provided in `extension-host.ts`. They are only here because I needed them to
    // use in other places, but building `papi-dts` wasn't working because it didn't see
    // `extension-host.ts`
    'test.addMany': (...nums: number[]) => number;
    'test.throwErrorExtensionHost': (message: string) => void;
  }

  /**
   * Names for each command available on the papi.
   *
   * Automatically includes all extensions' commands that are added to {@link CommandHandlers}.
   *
   * @example 'platform.quit';
   */
  export type CommandNames = keyof CommandHandlers;
  // #endregion

  // #region User Settings

  /** Whether the user's first Send/Receive has succeeded. See `platform.firstSyncState`. */
  export type FirstSyncState = 'unknown' | 'pending' | 'synced';

  /**
   * Types corresponding to each user setting available in Platform.Bible. Keys are setting names,
   * and values are setting data types. Extensions can add more user setting types with
   * corresponding user setting IDs by adding details to their `.d.ts` file.
   *
   * Note: Setting names must consist of two strings separated by at least one period. We recommend
   * one period and lower camel case in case we expand the api in the future to allow dot notation.
   *
   * An extension can extend this interface to add types for the user settings it registers by
   * adding the following to its `.d.ts` file (in this example, we are adding the
   * `myExtension.highlightColor` setting):
   *
   * @example
   *
   * ```typescript
   * declare module 'papi-shared-types' {
   *   export interface SettingTypes {
   *     'myExtension.highlightColor': string | { r: number; g: number; b: number };
   *   }
   * }
   * ```
   */
  export interface SettingTypes {
    /**
     * List of locales to use when localizing the interface. First in the list receives highest
     * priority. Please always add 'en' (English) at the end when using this setting so everything
     * localizes to English if it does not have a localization in a higher-priority locale.
     */
    'platform.interfaceLanguage': string[];
    /**
     * Mementos managed in the dotnet process and used for interacting with PtxUtils. Mementos are
     * persisted objects containing some data. They are stored as xml strings.
     */
    'platform.ptxUtilsMementoData': { [key: string]: string };
    /**
     * Tracking last S/R registry data cache time managed in the dotnet process and used for
     * interacting with ParatextData.
     */
    'platform.paratextDataLastRegistryDataCachedTimes': { [key: string]: string };
    /** @deprecated 20 November 2025. */
    'platform.commentsEnabled': boolean;
    /**
     * Timeout in seconds for requests to be resolved before they are considered to have failed.
     *
     * If the timeout is set to 0, then requests will never timeout.
     */
    'platform.requestTimeout': number;
    /**
     * Default content zoom applied to every zoom area of a web view pane that has no level of its
     * own (shown in Settings as "Tab content default zoom"). A factor: 1.0 = 100 %. Allowed range
     * is 0.5 to 3.0. Ctrl+`+` / Ctrl+`-` give one area its own level; Ctrl+`0` returns that area to
     * this default. This factor multiplies with any font size a view sets for itself (for example a
     * project's font size) and never replaces it; resetting a pane returns it to this default, not
     * to that font size.
     *
     * @experimental This setting is unstable and may change or disappear without notice
     */
    'platform.webViewContentZoom': number;
    /**
     * Per-project memory of content zoom levels, keyed `<kind>:<identity>:<area>` (kind is
     * `editor`, `resource` or `notes`; identity is the project id, or the resource id for views
     * without a project; area is the zoom area id, `main` for a view with one area). Written by the
     * platform when an area's own level changes; read when a pane for that project opens. Local to
     * this machine.
     *
     * A hidden setting rather than a main-process store, for the same reason as
     * `platform.ptxUtilsMementoData`: settings already give cross-window persistence and change
     * notification for free. Writes are best-effort last-write-wins across windows, and a direct
     * `papi.settings.set` on this key is tolerated rather than guarded against.
     *
     * @experimental This setting is unstable and may change or disappear without notice
     */
    'platform.webViewContentZoomMemory': { [key: string]: number };
    /**
     * The zoom factor that applies to the entire application, including menus and toolbars (shown
     * in Settings as "Interface scaling"). 1.0 is the default. Allowed range is 0.5 to 3.0. Written
     * from Settings and by the `platform.zoomIn` and `platform.zoomOut` commands; no keyboard
     * shortcut changes it — the zoom chords drive per-pane content zoom, which is
     * `platform.webViewContentZoom`.
     */
    'platform.zoomFactor': number;
    /**
     * The interface mode for the application. `simple` provides a streamlined experience, while
     * `power` exposes advanced features.
     *
     * WARNING: This setting is experimental. The default mode may change, available modes may
     * change, and new modes may be added in the future. Changing the modes available will not be
     * considered a breaking change until this warning is removed.
     *
     * @default `simple`
     */
    'platform.interfaceMode': 'simple' | 'power';
    /**
     * Whether the simple-mode first-run setup wizard has been completed. Hidden; managed by the
     * first-run state machine, not user-configurable. `false` (default) means onboarding has not
     * finished and the wizard should gate the app on the next simple-mode startup.
     */
    'platform.firstRunComplete': boolean;
    /**
     * Whether the user's first Send/Receive has succeeded, so the first-run wizard knows whether to
     * keep reopening its Sync step. Hidden; managed by the first-run flow and the Send/Receive
     * backend, not user-configurable.
     *
     * - `'unknown'` (default): never written. This setup predates the state or no wizard has run.
     * - `'pending'`: a first run started and no sync has succeeded yet.
     * - `'synced'`: a sync has succeeded at least once.
     *
     * Treat anything other than `'pending'` as "has synced".
     */
    'platform.firstSyncState': FirstSyncState;
    /**
     * Organizational area the user last picked when reporting a problem. Hidden; remembered so the
     * report-details dialog can pre-select it. `''` means none picked yet. Otherwise one of the
     * fixed area names, which are not localized.
     *
     * @experimental
     */
    'platform.feedbackArea': string;
    /**
     * Whether to perform automatic startup sync. Hidden; not exposed in the settings UI. Read on
     * each launch by the Simple-mode startup sync only — Power mode never reads it. Absent or
     * `true` means sync, `false` means skip. Only the automatic startup sync is affected; manual
     * Send/Receive is unaffected. The first-run wizard does not write it: declining there ("Don't
     * sync yet") withholds automatic sync for that session only. A `false` can be left over from an
     * earlier first-run wizard, which wrote it on decline, and nothing in core resets it.
     *
     * TODO(PT-4607): give profiles left with that `false` a way back to automatic startup sync.
     */
    'platform.syncOnStartup': boolean;
    /**
     * Whether to re-show the registration reminder at startup for an already-onboarded Simple-mode
     * user whose Paratext registration has become invalid. `true` (default) keeps showing the
     * reminder; `false` suppresses it (set by the wizard's "Don't show this on startup again"
     * checkbox). Only consulted for completed users; the fresh-user onboarding flow ignores it.
     */
    'platform.showRegistrationReminderOnStartup': boolean;
    /**
     * Whether the user has been asked to choose how Paratext accesses the internet, or did not need
     * to be. Hidden; set by the first-run wizard when it saves the user's internet-use choice, and
     * by Power-mode startup once it has checked the saved value (opening the Internet &
     * connectivity settings if that value turns off sync and the Digital Bible Library). `false`
     * (default) means the next Power-mode startup checks.
     */
    'platform.internetUseChoiceAsked': boolean;
  }

  /**
   * Names for each user setting available on the papi.
   *
   * Automatically includes all extensions' user settings that are added to {@link SettingTypes}.
   *
   * @example 'platform.interfaceLanguage'
   */
  export type SettingNames = keyof SettingTypes;

  // #endregion

  // #region Project Settings

  /**
   * Types corresponding to each project setting available in Platform.Bible. Keys are project
   * setting names, and values are project setting data types. Extensions can add more project
   * setting types with corresponding project setting IDs by adding details to their `.d.ts` file.
   *
   * Note: Project setting names must consist of two strings separated by at least one period. We
   * recommend one period and lower camel case in case we expand the api in the future to allow dot
   * notation.
   *
   * An extension can extend this interface to add types for the project settings it registers by
   * adding the following to its `.d.ts` file (in this example, we are adding the
   * `myExtension.highlightColor` project setting):
   *
   * @example
   *
   * ```typescript
   * declare module 'papi-shared-types' {
   *   export interface ProjectSettingTypes {
   *     'myExtension.highlightColor': string | { r: number; g: number; b: number };
   *   }
   * }
   * ```
   */
  export interface ProjectSettingTypes {
    /**
     * Localized name of the language in which this project is written. This will be displayed
     * directly in the UI.
     *
     * @example 'English'
     */
    'platform.language': string;
    /**
     * The BCP 47 language tag for the writing system of this project.
     *
     * @example 'en-GB'
     */
    'platform.languageTag': string;
    /**
     * Short name of the project (not necessarily unique). This will be displayed directly in the
     * UI.
     *
     * @example 'WEB'
     */
    'platform.name': string;
    /**
     * Localized full name of the project. This will be displayed directly in the UI.
     *
     * @example 'World English Bible'
     */
    'platform.fullName': string;
    /**
     * Whether or not the primary content of the project is currently editable. If this is `false`,
     * ancillary data may still be editable. This is a project-wide "editable"; if this is `true`,
     * that does not necessarily mean it is editable by the current user.
     *
     * This setting is intended to be used as a central location to turn off all editing of the
     * primary content of the project temporarily. For example, an administrator of a Scripture
     * project may want to disable editing the Scripture text while allowing users to comment on the
     * project for a period of review.
     *
     * Each project may implement this differently. For Paratext Scripture projects, not editable
     * means the following are not editable:
     *
     * - Scripture text
     * - Inventory approval statuses
     * - Biblical terms renderings
     *
     * While most everything else on the project is still editable such as the following
     * (non-exhaustive):
     *
     * - Project comments
     * - Biblical terms renderings descriptions
     * - Project settings
     * - Project plan
     * - User permissions
     *
     * Note: not all of these editable rules are necessarily enforced on an API level for Paratext
     * Scripture projects; some rules may be enforced only in UI.
     *
     * This is a coarse, project-level approximation of "the user can edit the primary content of
     * this project" and currently doubles as our user-permissions proxy for editing primary project
     * data. In the future, using it to check for editing permissions will be replaced by
     * fine-grained user permissions.
     *
     * Use this setting when you need to determine whether **a project's primary content may be
     * edited**.
     *
     * For determining whether a project should be treated as a fully read-only published reference
     * / resource, use {@link ProjectSettingTypes['platform.isPublished'] | `platform.isPublished`}.
     * If the project is read-only or a published resource, this setting should be `false` and
     * {@link ProjectSettingTypes['platform.isPublished'] | `platform.isPublished`} should be
     * `true`.
     *
     * If `isPublished` is `true`, then `isEditable` should always be `false`.
     *
     * Defaults to `true`.
     */
    'platform.isEditable': boolean;
    /**
     * Whether this project has been published and is therefore not currently writeable in any way.
     *
     * A "published" project is one that has been packaged or delivered for use as a reference (e.g.
     * a Bible resource downloaded from DBL, a global-note-type resource). Nothing on a published
     * project is writeable — not the primary content or ancillary data.
     *
     * Use this setting when you need to:
     *
     * - Determine whether a project has been packaged/delivered in a way that it is intended to be
     *   used as a reference for consultation rather than a project that is actively being worked
     *   on.
     * - Determine whether ancillary data on a project (extension data, settings, etc.) may be
     *   modified. On a published project the answer is always "no"; on a non-published project it
     *   may still be "no" for other reasons but is at least not gated by publication.
     *
     * Do **not** use this setting as the sole gate on editing the primary content of a project —
     * that is what {@link ProjectSettingTypes['platform.isEditable'] | `platform.isEditable`} is
     * for. A non-published project may still have non-editable primary content for other reasons.
     *
     * If `isPublished` is `true`, then `isEditable` should always be `false`.
     *
     * Defaults to `false`.
     */
    'platform.isPublished': boolean;
    /**
     * Whether this project is registered with the Paratext Registry. A registered project's
     * {@link ProjectSettingTypes['platform.name'] | `platform.name`} and
     * {@link ProjectSettingTypes['platform.fullName'] | `platform.fullName`} can be changed only
     * through the registry. A project can be shared through Send/Receive without being registered.
     *
     * Computed by the project data provider; it cannot be set.
     *
     * Defaults to `false`.
     */
    'platform.isRegistered': boolean;
    /**
     * Whether the current user has the administrator role on this project. Unlike most project
     * settings, the answer depends on who is asking. A project with no notion of roles counts its
     * user as its administrator.
     *
     * Computed by the project data provider; it cannot be set.
     *
     * Defaults to `true`.
     */
    'platform.isCurrentUserAdministrator': boolean;
    /**
     * Which way the project's text flows. 'ltr' = left-to-right; 'rtl' = right-to-left. '' or
     * undefined = left-to-right (may be changed in the future to detect). Defaults to ''. This is
     * generally derived from the language definition for the project's language code. Note that
     * additional string options may be added in the future, so handle accordingly. Adding
     * additional options will not be considered a breaking change.
     */
    'platform.textDirection': 'ltr' | 'rtl' | '' | undefined;
  }

  /**
   * Names for each user setting available on the papi.
   *
   * Automatically includes all extensions' user settings that are added to
   * {@link ProjectSettingTypes}.
   *
   * @example 'platform.fullName'
   */
  export type ProjectSettingNames = keyof ProjectSettingTypes;

  // #endregion

  // #region Project Data Provider

  /**
   * The `Setting` methods required for a Project Data Provider Engine to fulfill the requirements
   * of {@link MandatoryProjectDataTypes}'s `Setting` data type.
   */
  export type WithProjectDataProviderEngineSettingMethods<
    TProjectDataTypes extends DataProviderDataTypes,
  > = {
    /**
     * Set the value of the specified project setting on this project.
     *
     * Note for implementing: `setSetting` must call `papi.projectSettings.isValid` before allowing
     * the setting change.
     *
     * @param key The string id of the project setting to change
     * @param newSetting The value that is to be set to the project setting.
     * @returns Information that papi uses to interpret whether to send out updates. Defaults to
     *   `true` (meaning send updates only for this data type).
     * @throws If the setting validator failed.
     * @see {@link DataProviderUpdateInstructions} for more info on what to return
     */
    setSetting: <ProjectSettingName extends ProjectSettingNames>(
      key: ProjectSettingName,
      newSetting: ProjectSettingTypes[ProjectSettingName],
    ) => Promise<DataProviderUpdateInstructions<TProjectDataTypes & MandatoryProjectDataTypes>>;
    /**
     * Get the value of the specified project setting.
     *
     * Note: This is good for retrieving a project setting once. If you want to keep the value
     * up-to-date, use `subscribeSetting` instead, which can immediately give you the value and keep
     * it up-to-date.
     *
     * Note for implementing: `getSetting` must call `papi.projectSettings.getDefault` if this
     * project does not have a value for this setting
     *
     * @param key The string id of the project setting to get
     * @returns The value of the specified project setting. Returns default setting value if the
     *   project setting does not exist on the project.
     * @throws If no default value is available for the setting.
     */
    getSetting: <ProjectSettingName extends ProjectSettingNames>(
      key: ProjectSettingName,
    ) => Promise<ProjectSettingTypes[ProjectSettingName]>;
    /**
     * Deletes the specified project setting, setting it back to its default value.
     *
     * Note for implementing: `resetSetting` should remove the value for this setting for this
     * project such that calling `getSetting` later would cause it to call
     * `papi.projectSettings.getDefault` and return the default value.
     *
     * @param key The string id of the project setting to reset
     * @returns `true` if successfully reset the project setting, `false` otherwise
     */
    resetSetting: <ProjectSettingName extends ProjectSettingNames>(
      key: ProjectSettingName,
    ) => Promise<boolean>;
  };

  /**
   * An object on the papi for interacting with that project data. Created by the papi and layers
   * over an {@link IProjectDataProviderEngine} provided by an extension. Returned from getting a
   * project data provider with `papi.projectDataProviders.get`.
   *
   * Project Data Providers are a specialized version of {@link IDataProvider} that work with
   * projects by exposing methods according to a set of `projectInterface`s. For each project
   * available, a Project Data Provider Factory that supports that project with some set of
   * `projectInterface`s creates a new instance of a PDP with the supported `projectInterface`s.
   *
   * Often, these objects are Layering PDPs, meaning they manipulate data provided by Base PDPs
   * which actually control the saving and loading of the data. Base PDPs must implement
   * {@link IBaseProjectDataProvider}, which imposes additional requirements.
   *
   * See more information, including the difference between Base and Layering PDPs, at
   * {@link ProjectDataProviderInterfaces}.
   */
  export type IProjectDataProvider<TProjectDataTypes extends DataProviderDataTypes> =
    IDataProvider<TProjectDataTypes>;

  /**
   * An object on the papi for interacting with that project data. Created by the papi and layers
   * over an {@link IBaseProjectDataProviderEngine} provided by an extension. Sometimes returned from
   * getting a project data provider with `papi.projectDataProviders.get` (depending on if the PDP
   * supports the `platform.base` `projectInterface`).
   *
   * Project Data Providers are a specialized version of {@link IDataProvider} that work with
   * projects by exposing methods according to a set of `projectInterface`s. For each project
   * available, a Project Data Provider Factory that supports that project with some set of
   * `projectInterface`s creates a new instance of a PDP with the supported `projectInterface`s.
   *
   * Every Base PDP **must** fulfill the requirements of this interface in order to support the
   * methods the PAPI requires for interacting with project data.
   *
   * See more information, including the difference between Base and Layering PDPs, at
   * {@link ProjectDataProviderInterfaces}.
   */
  export type IBaseProjectDataProvider<TProjectDataTypes extends DataProviderDataTypes> =
    IProjectDataProvider<TProjectDataTypes & MandatoryProjectDataTypes> &
      WithProjectDataProviderEngineSettingMethods<TProjectDataTypes> &
      WithProjectDataProviderEngineExtensionDataMethods<TProjectDataTypes> & {
        /**
         * Subscribe to receive updates to the specified project setting.
         *
         * Note: By default, this `subscribeSetting` function automatically retrieves the current
         * project setting value and runs the provided callback as soon as possible. That way, if
         * you want to keep your data up-to-date, you do not also have to run `getSetting`. You can
         * turn this functionality off in the `options` parameter.
         *
         * @param key The string id of the project setting for which to listen to changes
         * @param callback Function to run with the updated project setting value. If there is an
         *   error while retrieving the updated data, the function will run with a
         *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this
         *   value to check if it is an error.
         * @param options Various options to adjust how the subscriber emits updates
         * @returns Unsubscriber to stop listening for updates
         */
        subscribeSetting: <ProjectSettingName extends ProjectSettingNames>(
          key: ProjectSettingName,
          callback: (value: ProjectSettingTypes[ProjectSettingName] | PlatformError) => void,
          options?: DataProviderSubscriberOptions,
        ) => Promise<UnsubscriberAsync>;
        /**
         * Subscribe to receive updates to an extension's project data identified by `dataScope` in
         * this project
         *
         * @param dataScope Information about what data is being referenced by the calling extension
         *   given to this Project Data Provider
         * @param callback Function to run with the updated data corresponding to the `dataScope`.
         *   If there is an error while retrieving the updated data, the function will run with a
         *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this
         *   value to check if it is an error. A document that cannot be decoded as text arrives
         *   this way too (see `getExtensionData`), so do not treat an error as an empty document.
         * @param options Various options to adjust how the subscriber emits updates
         * @returns Unsubscriber to stop listening for updates
         */
        subscribeExtensionData(
          dataScope: ExtensionDataScope,
          callback: (extensionData: string | undefined | PlatformError) => void,
          options?: DataProviderSubscriberOptions,
        ): Promise<UnsubscriberAsync>;
      };

  /**
   * A Project Data Provider that can list the `dataQualifier`s an extension has data for in its
   * project. Returned from `papi.projectDataProviders.get('platform.extensionDataEnumeration',
   * projectId)`.
   *
   * This is its own `projectInterface` rather than a member of `platform.base`, because not every
   * PDP can enumerate its extension data (one over a remote store may not be able to) and a PDP
   * method is never optional. A project whose PDP can enumerate lists
   * `'platform.extensionDataEnumeration'` in its metadata `projectInterfaces`
   * (`papi.projectLookup.getMetadataForProject`), so check there first:
   * `papi.projectDataProviders.get` throws for a project that does not advertise the interface, and
   * on a platform that predates the interface no project advertises it. Treat "not advertised" as
   * "cannot enumerate", never as "no data".
   *
   * The qualifiers it lists are exactly the ones `getExtensionData` on the same project's
   * `platform.base` PDP reads.
   */
  export type IExtensionDataEnumerationProjectDataProvider =
    IProjectDataProvider<ExtensionDataEnumerationProjectDataTypes> &
      WithProjectDataProviderEngineExtensionDataEnumerationMethods;

  /** This is just a simple example so we have more than one. It's not intended to be real. */
  export type NotesOnlyProjectDataTypes = MandatoryProjectDataTypes & {
    Notes: DataProviderDataType<string, string | undefined, string>;
  };

  /**
   * {@link IProjectDataProvider} types for each `projectInterface` supported by PAPI. Extensions can
   * add more Project Data Providers with corresponding `projectInterface`s by adding details to
   * their `.d.ts` file and registering a Project Data Provider factory with the corresponding
   * `projectInterface`.
   *
   * There are two types of Project Data Providers (and Project Data Provider Factories that serve
   * them):
   *
   * 1. Base Project Data Provider - provides project data via some `projectInterface`s for its own
   *    projects with **its own unique project ids**. These PDPs **must support the `platform.base`
   *    `projectInterface` by implementing {@link IBaseProjectDataProvider}**. More information
   *    below.
   * 2. Layering Project Data Provider - layers over other PDPs and provides additional
   *    `projectInterface`s for projects on other PDPs. Likely **does not provide its own unique
   *    project ids** but rather layers over base PDPs' project ids. These PDPs **do not need to
   *    support the `platform.base` `projectInterface` and should instead implement
   *    {@link IProjectDataProvider}**. Instead of providing projects themselves, they likely use the
   *    `ExtensionData` data type exposed via the `platform.base` `projectInterface` on Base PDPs to
   *    provide additional project data on top of Base PDPs.
   *
   * All Base Project Data Provider Interfaces' data types **must** implement
   * {@link IBaseProjectDataProvider} (which extends {@link MandatoryProjectDataTypes}) like in the
   * following example. Please see its documentation for information on how Project Data Providers
   * can implement this interface.
   *
   * Note: The keys of this interface are the `projectInterface`s for the associated Project Data
   * Provider Interfaces. `projectInterface`s represent standardized sets of methods on a PDP.
   *
   * WARNING: Each Base Project Data Provider **must** fulfill certain requirements for its
   * `getSetting`, `setSetting`, `resetSetting`, `getExtensionData`, and `setExtensionData` methods.
   * See {@link IBaseProjectDataProvider} and {@link MandatoryProjectDataTypes} for more information.
   *
   * An extension can extend this interface to add types for the Project Data Provider Interfaces
   * its registered factory provides by adding the following to its `.d.ts` file (in this example,
   * we are adding a Base Project Data Provider interface for the `MyExtensionBaseProjectInterface`
   * `projectInterface` and a Layering Project Data Provider interface for the
   * `MyExtensionLayeringProjectInterface` `projectInterface`):
   *
   * @example
   *
   * ```typescript
   * declare module 'papi-shared-types' {
   *   export type MyBaseProjectDataTypes = {
   *     MyProjectData: DataProviderDataType<string, string, string>;
   *   };
   *
   *   export type MyLayeringProjectDataTypes = {
   *     MyOtherProjectData: DataProviderDataType<number, number, number>;
   *   };
   *
   *   export interface ProjectDataProviderInterfaces {
   *     // Note that the base PDP implements `I**Base**ProjectDataProvider`
   *     MyExtensionBaseProjectInterface: IBaseProjectDataProvider<MyProjectDataTypes>;
   *     // Note that the layering PDP only implements `IProjectDataProvider` because the base PDP already
   *     // provides the `platform.base` data types
   *     MyExtensionLayeringProjectInterface: IProjectDataProvider<MyLayeringProjectDataTypes>;
   *   }
   * }
   * ```
   */
  export interface ProjectDataProviderInterfaces {
    /**
     * Base `projectInterface` that all PDPs that expose their own unique project ids must
     * implement.
     *
     * There should be a PDP that provides `platform.base` for all available project ids.
     */
    [PROJECT_INTERFACE_PLATFORM_BASE]: IBaseProjectDataProvider<MandatoryProjectDataTypes>;
    /**
     * `projectInterface` a PDP serves when it can list the `dataQualifier`s an extension has data
     * for. Its one method is `listExtensionDataQualifiers`. Separate from `platform.base` because
     * not every PDP can enumerate its extension data and a PDP method is never optional; see
     * {@link IExtensionDataEnumerationProjectDataProvider} for how a consumer discovers it.
     */
    [PROJECT_INTERFACE_PLATFORM_EXTENSION_DATA_ENUMERATION]: IExtensionDataEnumerationProjectDataProvider;
    'platform.notesOnly': IProjectDataProvider<NotesOnlyProjectDataTypes>;
    'platform.placeholder': IProjectDataProvider<PlaceholderDataTypes>;
  }

  /**
   * Names for each `projectInterface` available on the papi. `projectInterface`s represent
   * standardized sets of methods on a PDP. Extensions can register a Project Data Provider Factory
   * with one or more `projectInterface`s to indicate that factory provides Project Data Providers
   * that have the methods associated with those `projectInterface`s.
   *
   * Automatically includes all extensions' `projectInterface`s that are added to
   * {@link ProjectDataProviderInterfaces}.
   *
   * @example 'platform.notesOnly'
   */
  export type ProjectInterfaces = keyof ProjectDataProviderInterfaces;

  /**
   * `DataProviderDataTypes` for each Project Data Provider Interface supported by PAPI. These are
   * the data types served by Project Data Providers for each `projectInterface`.
   *
   * Automatically includes all extensions' `projectInterface`s that are added to
   * {@link ProjectDataProviderInterfaces}.
   *
   * Note: The keys of this interface are the `projectInterface`s for the associated project data
   * provider interface data types. `projectInterface`s represent standardized sets of methods on a
   * PDP.
   *
   * @example
   *
   * ```typescript
   * ProjectInterfaceDataTypes['MyExtensionProjectInterfaceName'] => MandatoryProjectDataTypes & {
   *     MyProjectData: DataProviderDataType<string, string, string>;
   *   }
   * ```
   */
  export type ProjectInterfaceDataTypes = {
    [ProjectInterface in ProjectInterfaces]: ExtractDataProviderDataTypes<
      ProjectDataProviderInterfaces[ProjectInterface]
    >;
  };

  // #endregion

  // #region Data Provider

  type StuffDataTypes = { Stuff: DataProviderDataType<string, number, never> };

  type PlaceholderDataTypes = {
    Placeholder: DataProviderDataType<{ thing: number }, string[], number>;
  };

  /**
   * {@link IDataProvider} types for each data provider supported by PAPI. Extensions can add more
   * data providers with corresponding data provider IDs by adding details to their `.d.ts` file and
   * registering a data provider engine in their `activate` function with
   * `papi.dataProviders.registerEngine`.
   *
   * Note: Data Provider names must consist of two strings separated by at least one period. We
   * recommend one period and lower camel case in case we expand the api in the future to allow dot
   * notation.
   *
   * An extension can extend this interface to add types for the data provider it registers by
   * adding the following to its `.d.ts` file (in this example, we are adding the
   * `'helloSomeone.people'` data provider types):
   *
   * @example
   *
   * ```typescript
   * declare module 'papi-shared-types' {
   *   export type PeopleDataTypes = {
   *     Greeting: DataProviderDataType<string, string | undefined, string>;
   *     Age: DataProviderDataType<string, number | undefined, number>;
   *     People: DataProviderDataType<undefined, PeopleData, never>;
   *   };
   *
   *   export type PeopleDataMethods = {
   *     deletePerson(name: string): Promise<boolean>;
   *     testRandomMethod(things: string): Promise<string>;
   *   };
   *
   *   export type PeopleDataProvider = IDataProvider<PeopleDataTypes> & PeopleDataMethods;
   *
   *   export interface DataProviders {
   *     'helloSomeone.people': PeopleDataProvider;
   *   }
   * }
   * ```
   */
  export interface DataProviders {
    // These are examples. Feel free to take them out if we actually need to provide real ones in core
    'platform.stuff': IDataProvider<StuffDataTypes>;
    'platform.placeholder': IDataProvider<PlaceholderDataTypes>;
  }

  /**
   * Names for each data provider available on the papi.
   *
   * Automatically includes all extensions' data providers that are added to {@link DataProviders}.
   *
   * @example 'platform.placeholder'
   */
  export type DataProviderNames = keyof DataProviders;

  /**
   * `DataProviderDataTypes` for each data provider supported by PAPI. These are the data types
   * served by each data provider.
   *
   * Automatically includes all extensions' data providers that are added to {@link DataProviders}.
   *
   * @example
   *
   * ```typescript
   * DataProviderTypes['helloSomeone.people'] => {
   *     Greeting: DataProviderDataType<string, string | undefined, string>;
   *     Age: DataProviderDataType<string, number | undefined, number>;
   *     People: DataProviderDataType<undefined, PeopleData, never>;
   *   }
   * ```
   */
  export type DataProviderTypes = {
    [DataProviderName in DataProviderNames]: ExtractDataProviderDataTypes<
      DataProviders[DataProviderName]
    >;
  };

  /**
   * Disposable version of each data provider type supported by PAPI. These objects are only
   * returned from `papi.dataProviders.registerEngine` - only the one who registers a data provider
   * engine is allowed to dispose of the data provider.
   *
   * Automatically includes all extensions' data providers that are added to {@link DataProviders}.
   */
  export type DisposableDataProviders = {
    [DataProviderName in DataProviderNames]: IDisposableDataProvider<
      DataProviders[DataProviderName]
    >;
  };

  /**
   * {@link NetworkableObject} types for each web view controller supported by PAPI. A Web View
   * Controller is a network object that represents a web view and whose methods facilitate
   * communication between its associated web view and extensions that want to interact with it.
   * `WebViewControllers` can be created by {@link IWebViewProvider} of the same `webViewType`.
   * Extensions can add web view controllers with corresponding `webViewType`s by adding details to
   * their `.d.ts` file and registering a web view controller in their web view provider's
   * `getWebView` function with `papi.webViewProviders.registerWebViewController`. If you want to
   * create web view controllers, we recommend you create a class derived from the abstract class
   * {@link WebViewFactory}, which automatically manage the lifecycle of the web view controllers for
   * you.
   *
   * Note: The keys of this interface are the `webViewType`s for the web views associated with these
   * web view controllers. They must consist of two strings separated by at least one period. We
   * recommend one period and lower camel case in case we expand the api in the future to allow dot
   * notation.
   *
   * An extension can extend this interface to add a type for the web view controller it registers
   * by adding the following to its `.d.ts` file (in this example, we are adding the
   * `'helloSomeone.peopleWebView'` web view controller type):
   *
   * @example
   *
   * ```typescript
   * declare module 'papi-shared-types' {
   *   export type PeopleWebViewController = NetworkableObject<{
   *     setSelectedPerson(name: string): Promise<boolean>;
   *     testRandomMethod(things: string): Promise<string>;
   *   }>;
   *
   *   export interface WebViewControllers {
   *     'helloSomeone.peopleWebView': PeopleWebViewController;
   *   }
   * }
   * ```
   */
  export interface WebViewControllers {
    // These are examples. Feel free to take them out if we actually need to provide real ones in core
    'platform.stuffWebView': NetworkableObject<{ doStuff(thing: string): Promise<boolean> }>;
    'platform.placeholderWebView': NetworkableObject<{
      runPlaceholderStuff(thing: string): Promise<boolean>;
    }>;
  }

  /**
   * `webViewType`s for each web view controller available on the papi.
   *
   * Automatically includes all extensions' web view controllers that are added to
   * {@link WebViewControllers}.
   *
   * @example 'platform.placeholderWebView'
   */
  export type WebViewControllerTypes = keyof WebViewControllers;

  // #endregion

  // #region Network Events

  /**
   * Network events emitted from multiple processes (each process emits its own local event under
   * the same name). Declared by the platform; not extensible by extensions.
   *
   * The names listed here are the source of truth for which event names use multi-source semantics
   * at the central registry. An event name in this type allows registration from multiple processes
   * (each process registers once, all emitters are valid sources). Any other event name uses
   * single-source semantics (one registrant ever).
   *
   * Subscribers do not need to know which events are multi-source — `getNetworkEvent` handles both
   * kinds identically.
   *
   * See {@link NetworkEvents} for the full registry of known event names.
   */
  export type MultiSourceNetworkEvents = {
    /**
     * Emitted when a network object is created in any process. Payload includes the new object's
     * details.
     */
    'object:onDidCreateNetworkObject': NetworkObjectDetails;
    /**
     * Emitted when a network object is disposed in any process. Payload is the disposed object's
     * ID.
     */
    'object:onDidDisposeNetworkObject': string;
    /**
     * Emitted when the set of available projects changes (a project is added or removed) or when a
     * project's display metadata (name/fullName/language/languageTag/isEditable) changes. Consumers
     * refetch cheap project metadata; there is no payload. Multi-source so any project-providing
     * process/factory may announce it (the .NET data provider emits it today). Keep the name in
     * sync with `LocalParatextProjects.PROJECTS_CHANGED_EVENT_TYPE` (C#).
     *
     * @experimental Recently added; may change as we learn how it is used.
     */
    'platform.onDidChangeProjects': undefined;
    /**
     * Emitted when the Scripture reference for a scroll group changes. Multi-source because every
     * open window navigates its own UI and announces the result — a scroll group is app-wide, so
     * each window must be able to tell the others where it moved to.
     */
    'scrollGroup:onDidUpdateScrRef': ScrollGroupUpdateInfo;
    /**
     * Emitted when a scroll group's back/forward reference history changes. Multi-source for the
     * same reason as {@link MultiSourceNetworkEvents['scrollGroup:onDidUpdateScrRef']}.
     *
     * @experimental
     */
    'scrollGroup:onDidChangeReferenceHistory': ReferenceHistoryUpdateInfo;
    /**
     * Multi-source because web views belong to the window that opened them, so every window
     * announces its own.
     *
     * @deprecated 13 November 2024. Use the `webView:onDidOpenWebView` event instead.
     */
    'webView:onDidAddWebView': OpenWebViewEvent;
    /** Emitted when a WebView is created in any window. */
    'webView:onDidOpenWebView': OpenWebViewEvent;
    /** Emitted when a WebView is updated in any window. */
    'webView:onDidUpdateWebView': UpdateWebViewEvent;
    /** Emitted when a WebView is closed in any window. */
    'webView:onDidCloseWebView': CloseWebViewEvent;
  };

  /**
   * Mapping of network event names to their payload types. Extensions augment this to declare their
   * own events. Inherits the platform's multi-source events from {@link MultiSourceNetworkEvents}
   * automatically.
   *
   * To declare a new event for use with `createNetworkEventEmitterAsync`:
   *
   * ```ts
   * declare module 'papi-shared-types' {
   *   export interface NetworkEvents {
   *     'myExt.somethingHappened': { foo: string };
   *   }
   * }
   * ```
   *
   * Mark a single event as experimental by adding an `@experimental` JSDoc tag in a doc comment
   * directly above its entry.
   */
  export interface NetworkEvents extends MultiSourceNetworkEvents {
    /** Emitted when extensions finish reloading. `true` if reload succeeded, `false` if it failed. */
    'platform.onDidReloadExtensions': boolean;
    /**
     * Emitted by the main process for every mouse-down and every Escape key-down anywhere in the
     * app window, including inside WebView iframes. Transient overlays (context menus, command
     * palettes, dismissable popovers) dismiss on it.
     *
     * @experimental
     */
    'platform.onDidAppWindowInput': AppWindowInputEvent;
    /**
     * Emitted by the main process when the window it considers focused changes. Survives the whole
     * application losing OS focus (alt-tabbing to another application) — the payload keeps naming
     * the window the user was last working in.
     *
     * @experimental
     */
    'platform.onDidChangeFocusedWindowId': FocusedWindowIdEvent;
    /**
     * Emitted by the main process when the extension host stops without being asked to: it lost its
     * connection to main (`'lost-connection'`) or exited for any other reason (`'crashed'`). Not
     * emitted for a requested restart or during app shutdown.
     *
     * @experimental
     */
    'platform.onDidStopExtensionHost': ExtensionHostStoppedEvent;
    /**
     * Emitted by the extension host once its extensions have initialized, including on the first
     * start. No payload. The readiness signal after `platform.restartExtensionHost`.
     *
     * @experimental
     */
    'platform.onDidStartExtensionHost': undefined;
    /**
     * Emitted by the main process when the app quits. On an explicit quit (Cmd+Q, the Quit menu
     * item, `platform.quit` or `platform.restart`) it comes before any window is destroyed. When
     * closing windows shuts the app down (close-all from the primary window, or the last window on
     * Windows and Linux) it comes only after every window is gone, so no window sees it; those
     * windows' connections were closed cleanly, as a normal close rather than a failure, before
     * they were destroyed. No payload. Best effort: a window may be gone before it arrives.
     *
     * @experimental
     */
    'platform.onWillShutDown': undefined;
  }

  /** Union of all known network event names (keys of {@link NetworkEvents}). */
  export type NetworkEventTypes = keyof NetworkEvents;

  // #endregion
}
