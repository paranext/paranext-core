declare module 'shared/utils/util' {
  import { ProcessType } from 'shared/global-this.model';
  /**
   * Source (no anchors, no flags) of the hex-grouped shape a durable window id has. Shared so every
   * matcher that needs to recognize a window id by shape (a scoped web view id's suffix, a per-window
   * storage key's prefix) spells the shape out once rather than once per matcher.
   *
   * Deliberately NOT an RFC-4122 pattern, and it has to stay that way even though every id minted now
   * comes from `createUuid()` and is RFC-4122. A window id reaches disk only on builds that persist
   * one, and the first of those minted it with `newGuid()` (`platform-bible-utils`), which does not
   * constrain the variant nibble: measured over 20,000 samples, about half of its output fails an
   * RFC-4122 pattern. Profiles carrying those ids are in use, so tightening this would stop
   * recognizing about half of what they hold — orphaning the per-window storage those keys name,
   * since the prune matches positively on this shape, and breaking suffix stripping on scoped web
   * view ids. Tightening it needs a migration of persisted ids first.
   *
   * @experimental This constant is unstable and may change or disappear without notice
   */
  export const WINDOW_ID_SHAPE_PATTERN_SOURCE =
    '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
  /**
   * Create a nonce that is at least 128 bits long and should be (is not currently) cryptographically
   * random. See nonce spec at https://w3c.github.io/webappsec-csp/#security-nonces
   *
   * WARNING: THIS IS NOT CURRENTLY CRYPTOGRAPHICALLY SECURE! TODO: Make this cryptographically
   * random! Use some polymorphic library that works in all contexts?
   * https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues only works in browser
   */
  export function newNonce(): string;
  /**
   * Modules that someone might try to require in their extensions that we have similar apis for. When
   * an extension requires these modules, an error throws that lets them know about our similar api.
   */
  export const MODULE_SIMILAR_APIS: Readonly<{
    [moduleName: string]:
      | string
      | {
          [process in ProcessType | 'default']?: string;
        }
      | undefined;
  }>;
  /**
   * Get a message that says the module import was rejected and to try a similar api if available.
   *
   * @param moduleName Name of `require`d module that was rejected
   * @returns String that says the import was rejected and a similar api to try
   */
  export function getModuleSimilarApiMessage(moduleName: string): string;
  /** Separator between parts of a serialized request */
  const REQUEST_TYPE_SEPARATOR = ':';
  /** Information about a request that tells us what to do with it */
  export type RequestType = {
    /** The general category of request */
    category: string;
    /** Specific identifier for this type of request */
    directive: string;
  };
  /**
   * String version of a request type that tells us what to do with a request.
   *
   * Consists of two strings concatenated by a colon
   */
  export type SerializedRequestType = `${string}${typeof REQUEST_TYPE_SEPARATOR}${string}`;
  /**
   * Create a request message requestType string from a category and a directive
   *
   * @param category The general category of request
   * @param directive Specific identifier for this type of request
   * @returns Full requestType for use in network calls
   */
  export function serializeRequestType(category: string, directive: string): SerializedRequestType;
  /** Split a request message requestType string into its parts */
  export function deserializeRequestType(requestType: SerializedRequestType): RequestType;
  /**
   * Allow an object to bind all its class-defined functions to itself to ensure all references to
   * "this" in its functions refer to the object rather than the caller of the function. For example,
   * if a function on the class is provided to a callback, if "this" isn't bound to the object then
   * "this" will refer to the entity running the callback.
   */
  export function bindClassMethods<T extends object>(this: T): void;
}
declare module 'shared/services/scroll-group.service-model' {
  import { SerializedVerseRef } from '@sillsdev/scripture';
  import { PlatformEvent, ScrollGroupId } from 'platform-bible-utils';
  export const NETWORK_OBJECT_NAME_SCROLL_GROUP_SERVICE = 'ScrollGroupService';
  /** Name to use when creating a network event that is fired when webViews are updated */
  export const EVENT_NAME_ON_DID_UPDATE_SCR_REF: 'scrollGroup:onDidUpdateScrRef';
  /**
   * Name to use when creating a network event that is fired when a tracked project's versification
   * changes. Host↔hook INTERNAL: intentionally NOT declared in the public `NetworkEvents` map (not
   * part of the `@papi/*` surface).
   */
  export const EVENT_NAME_ON_DID_CHANGE_VERSIFICATION: 'scrollGroup:onDidChangeVersification';
  /**
   * Name to use when creating a network event that is fired when a scroll group's reference history
   * changes
   */
  export const EVENT_NAME_ON_DID_CHANGE_REFERENCE_HISTORY: 'scrollGroup:onDidChangeReferenceHistory';
  /**
   * `localStorage` key the scroll group state is persisted under: every group's Scripture reference.
   *
   * Named here rather than in the host because two processes spell it: main's host, which owns the
   * store, and the renderer, whose one-time handover reads the copy left in its own `localStorage`
   * from when a renderer held this state. Those are two different stores under one key name, and the
   * handover only finds anything if the name stays identical in both.
   *
   * @experimental
   */
  export const SCR_REFS_STORAGE_KEY = 'scroll-group.service-host.scrRefs';
  /**
   * `localStorage` key the scroll group state is persisted under: the project whose versification
   * each group's reference is expressed in. Spelled in two processes for the same reason as
   * {@link SCR_REFS_STORAGE_KEY}.
   *
   * @experimental
   */
  export const SCR_REF_SOURCE_PROJECT_IDS_STORAGE_KEY =
    'scroll-group.service-host.scrRefSourceProjectIds';
  /**
   * Combination of a {@link ScrollGroupId} and a SerializedVerseRef. If this value is a number, that
   * means this should be synced with the scroll group sharing that number. If this value is an
   * object, that means it is an independent Scripture reference and should not be synced with any
   * scroll group.
   */
  export type ScrollGroupScrRef = ScrollGroupId | SerializedVerseRef;
  /**
   * Information about an update to a scroll group. Informs about the new SerializedVerseRef at a
   * {@link ScrollGroupId}
   *
   * @param scrRef The new Scripture reference for the scroll group
   * @param scrollGroupId The scroll group that was updated
   * @param sourceProjectId Project whose versification the `scrRef` is expressed in. `undefined` =
   *   unknown
   */
  export type ScrollGroupUpdateInfo = {
    scrRef: SerializedVerseRef;
    scrollGroupId: ScrollGroupId;
    sourceProjectId?: string;
  };
  /**
   * One visited location in a scroll group's reference history
   *
   * @experimental
   */
  export type ReferenceHistoryEntry = {
    /** The visited Scripture reference */
    scrRef: SerializedVerseRef;
    /**
     * Project whose versification `scrRef` is expressed in. `undefined` = unknown. Preserved so
     * navigating back restores the reference in its original versification context
     */
    sourceProjectId?: string;
  };
  /**
   * Back/forward reference history for one scroll group. Session-only (in-memory; resets on app
   * restart)
   *
   * @experimental
   */
  export type ReferenceHistory = {
    /** The current location, or `undefined` when nothing has been recorded yet */
    current: ReferenceHistoryEntry | undefined;
    /** Entries strictly behind the current location, nearest first (offsets -1, -2, ...) */
    back: ReferenceHistoryEntry[];
    /** Entries strictly ahead of the current location, nearest first (offsets +1, +2, ...) */
    forward: ReferenceHistoryEntry[];
  };
  /**
   * Information about a change to a scroll group's reference history
   *
   * @experimental
   */
  export type ReferenceHistoryUpdateInfo = {
    /** The scroll group whose history changed */
    scrollGroupId: ScrollGroupId;
    /** The new history state (a copy, safe to keep) */
    history: ReferenceHistory;
  };
  /**
   * Per-scroll-group values keyed by {@link ScrollGroupId}. Serialized as a plain object, so a group
   * that has never been touched is simply absent rather than present-and-`undefined`.
   *
   * @experimental
   */
  export type ScrollGroupMap<T> = {
    [scrollGroupId: ScrollGroupId]: T | undefined;
  };
  /**
   * The scroll group state that survives an app restart: each group's Scripture reference and the
   * project whose versification that reference is expressed in. Reference history is deliberately NOT
   * here — it is session-only (see {@link ReferenceHistory}).
   *
   * @experimental
   */
  export type PersistedScrollGroupState = {
    scrRefs: ScrollGroupMap<SerializedVerseRef>;
    scrRefSourceProjectIds: ScrollGroupMap<string>;
  };
  /**
   * The whole scroll group state at one instant, for a consumer that keeps a local cache of it and
   * needs to (re)seed that cache in one round trip rather than asking per group.
   *
   * @experimental
   */
  export type ScrollGroupSnapshot = PersistedScrollGroupState & {
    referenceHistories: ScrollGroupMap<ReferenceHistory>;
  };
  /** Parts of the Scroll Group Service that are exposed through the network object */
  export interface IScrollGroupRemoteService {
    /**
     * Get the SerializedVerseRef associated with the provided scroll group, in the versification of
     * whichever project last set it (see {@link ScrollGroupUpdateInfo.sourceProjectId}).
     *
     * NOTE: this returns the raw stored reference without versification conversion. If your consumer
     * displays or navigates in a specific project's versification, use {@link getScrRefForProject}
     * instead so mixed-versification projects land on the right verse.
     *
     * NOTE: a window's own synchronous writers move that window's UI before the host has answered, so
     * a caller in another process can read a reference the window it is looking at has already left.
     * The host's `onDidUpdateScrRef` is what everything converges on; subscribe to it rather than
     * polling if you need to follow a group.
     *
     * @param scrollGroupId Scroll group whose Scripture reference to get. Defaults to 0
     * @returns Scripture reference associated with the provided scroll group, in its source project's
     *   versification
     */
    getScrRef(scrollGroupId?: ScrollGroupId): Promise<SerializedVerseRef>;
    /**
     * Sets the SerializedVerseRef associated with the provided scroll group
     *
     * @param scrollGroupId Scroll group whose Scripture reference to get. If `undefined`, defaults to
     *   0
     * @param scrRef Scripture reference to which to set the scroll group
     * @param sourceProjectId Project whose versification `scrRef` is expressed in. `undefined` =
     *   unknown
     * @returns `true` if the scroll group's reference or its versification source changed. `false`
     *   otherwise
     */
    setScrRef(
      scrollGroupId: ScrollGroupId | undefined,
      scrRef: SerializedVerseRef,
      sourceProjectId?: string,
    ): Promise<boolean>;
    /**
     * Get the SerializedVerseRef associated with the provided scroll group, converted into the
     * versification of `projectId`. The scroll group stores its reference in the versification of
     * whichever project last set it; this converts it into `projectId`'s versification so any
     * consumer gets a reference it can use directly. Returns the raw reference when no conversion is
     * needed.
     *
     * @param scrollGroupId Scroll group whose Scripture reference to get. If `undefined`, defaults to
     *   0
     * @param projectId Project into whose versification to convert the reference
     * @returns Scripture reference in `projectId`'s versification
     */
    getScrRefForProject(
      scrollGroupId: ScrollGroupId | undefined,
      projectId: string,
    ): Promise<SerializedVerseRef>;
    /**
     * Get a copy of the reference history for the provided scroll group
     *
     * @param scrollGroupId Scroll group whose history to get
     * @returns Copy of the scroll group's reference history
     * @experimental
     */
    getReferenceHistory(scrollGroupId: ScrollGroupId): Promise<ReferenceHistory>;
    /**
     * Navigate within the reference history of the provided scroll group, browser-`history.go` style:
     * negative offset = back that many steps, positive = forward that many steps.
     *
     * @param scrollGroupId Scroll group whose history to navigate
     * @param offset Signed number of steps. -1 = back one, +1 = forward one
     * @returns `true` if navigation happened; `false` if the offset was 0 or out of range
     * @experimental
     */
    navigateReferenceHistory(scrollGroupId: ScrollGroupId, offset: number): Promise<boolean>;
  }
  /**
   * Scroll group operations that exist for the platform's own cache-keeping rather than for
   * consumers. They are deliberately kept off {@link IScrollGroupService}, so `papi.scrollGroups` does
   * not offer them.
   *
   * That is the whole guarantee, and it is a discoverability one rather than a privacy one: these
   * ride on the same network object as {@link IScrollGroupRemoteService} under the same name, so any
   * process that resolves the object itself can call them. That reachability is why they are
   * `@experimental` on both surfaces (TSDoc here, `x-experimental` in the registration's OpenRPC
   * document) rather than pretending to be private.
   *
   * @experimental
   */
  export interface IScrollGroupInternalService {
    /**
     * Get every scroll group's current reference, source project, and reference history at once, so a
     * process keeping a local cache can (re)seed it in one round trip rather than one per group.
     *
     * @returns Copy of the whole scroll group state, safe to keep
     * @experimental
     */
    getScrollGroupSnapshot(): Promise<ScrollGroupSnapshot>;
    /**
     * Hand over scroll group state persisted somewhere the host cannot read, so the host can adopt it
     * into its own store. Idempotent: the first offer to be adopted wins and every later one is
     * refused, so several callers offering their own copies cannot interleave into a mixture of
     * them.
     *
     * Resolving is terminal for the caller either way: `true` means the state now lives in the host's
     * store, `false` means the host already has state that beats the offer. In both cases the
     * caller's copy is dead and should be discarded. A rejection means neither — the offer can be
     * made again.
     *
     * @param state Previously persisted scroll group state
     * @returns `true` if the offer was adopted, `false` if it was refused
     * @experimental
     */
    migrateStoredScrollGroupState(state: PersistedScrollGroupState): Promise<boolean>;
  }
  /**
   * Everything the scroll group service host registers on its network object: what consumers call
   * plus the platform's own cache-keeping operations.
   *
   * @experimental
   */
  export type IScrollGroupHostService = IScrollGroupRemoteService & IScrollGroupInternalService;
  /**
   *
   * Provides functions related to scroll groups and Scripture references at those scroll groups
   */
  export interface IScrollGroupService extends IScrollGroupRemoteService {
    /**
     * Event that emits with information about a changed Scripture Reference for a scroll group. The
     * emitted `scrRef` is in the source project's versification (see
     * {@link ScrollGroupUpdateInfo.sourceProjectId}); a consumer that needs it in a specific project's
     * versification should call {@link getScrRefForProject} for that project.
     */
    onDidUpdateScrRef: PlatformEvent<ScrollGroupUpdateInfo>;
    /**
     * Event that emits when a scroll group's reference history changes
     *
     * @experimental
     */
    onDidChangeReferenceHistory: PlatformEvent<ReferenceHistoryUpdateInfo>;
  }
}
declare module 'shared/models/web-view.model' {
  import type { ScrollGroupScrRef } from 'shared/services/scroll-group.service-model';
  import { SerializedVerseRef } from '@sillsdev/scripture';
  import { LocalizeKey, ScrollGroupId } from 'platform-bible-utils';
  /**
   * The type of code that defines a webview's content.
   *
   * If `react`: This webview is a React webview. It must specify its component by setting it to
   * `globalThis.webViewComponent`. See {@link WebViewDefinitionReact} for more information.
   *
   * If `html`: This webview is a raw HTML/JS/CSS webview. See {@link WebViewDefinitionHtml} for more
   * information.
   *
   * If `url`: This webview's content is fetched from the url specified (iframe `src` attribute). Note
   * that webViews of this type cannot access the `papi` because they cannot be on the same origin as
   * the parent window. See {@link WebViewDefinitionURL} for more information.
   */
  export type WebViewContentType = 'react' | 'html' | 'url';
  /**
   * String values for each {@link WebViewContentType}. As opposed to {@link WebViewContentType}, these
   * can only be used in core
   */
  export const WEB_VIEW_CONTENT_TYPE: Readonly<{
    REACT: 'react';
    HTML: 'html';
    URL: 'url';
  }>;
  /** What type a WebView is. Each WebView definition must have a unique type. */
  export type WebViewType = string;
  /** ID for a specific WebView. Each WebView has a unique ID */
  export type WebViewId = string;
  /** Base WebView properties that all WebViews share */
  type WebViewDefinitionBase = {
    /** What type of WebView this is. Unique to all other WebView definitions */
    webViewType: WebViewType;
    /** Unique ID among webviews specific to this webview instance. */
    id: WebViewId;
    /**
     * The content for the WebView that papi puts into an iframe. This field differs significantly
     * depending on which `contentType` you use in your `WebViewDefinition` as described below. If you
     * are using a React or HTML WebView, you will probably want to use a bundler to bundle your code
     * together and provide it here.
     * [`paranext-extension-template`](https://github.com/paranext/paranext-extension-template) is set
     * up for this use case. Feel free to use it for your extension!
     *
     *     ---
     *
     * **For React WebViews (default):** string containing all the code you want to run in the iframe
     * on the frontend. You should set a function component to `globalThis.webViewComponent` in this
     * code.
     *
     * For example, you could pass the bundled output of the following code to as your React Web View
     * `content`:
     *
     * ```tsx
     * globalThis.webViewComponent = function MyWebView() {
     *  return <div>Hello World!! This is my React WebView!</div>;
     * }
     * ```
     *
     * **For HTML WebViews:** string containing all the code you want to run in the iframe on the
     * frontend. This should be a complete HTML document. Usually,
     *
     * For example, you could pass the following string as your HTML Web View `content`:
     *
     * ```html
     * <html>
     *   <head>
     *     <style>
     *       .title {
     *         color: darkgreen;
     *       }
     *     </style>
     *   </head>
     *   <body>
     *     <div class="title">Hello World!! This is my HTML Web View!</div>
     *   </body>
     * </html>
     * ```
     *
     *     ---
     *
     * **For URL WebViews:** the url you want to load into the iframe on the frontend.
     *
     * Note: URL WebViews must have `papi-extension:` or `https:` urls.
     *
     * For example, you could pass the following string as your URL Web View `content`:
     *
     * ```plain
     * https://example.com/
     * ```
     */
    content: string;
    /**
     * Url of image to show on the title bar of the tab
     *
     * Defaults to the software's standard logo.
     */
    iconUrl?: string;
    /**
     * Name of a lucide icon (kebab-case, e.g. `refresh-cw`) to show on the title bar of the tab. The
     * icon follows the tab's text colour, so it suits every theme and tab state. Takes precedence
     * over {@link WebViewDefinitionBase.iconUrl}. The icons the platform can show are listed in
     * `LUCIDE_ICON_NAMES` (exported from `platform-bible-react/experimental`). If the name is not one
     * of them, `iconUrl` is used instead (and then the software's standard logo).
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    iconName?: string;
    /**
     * Name of the tab (or a localizeKey for the name that will automatically be localized) for the
     * WebView
     */
    title?: string | LocalizeKey;
    /** Tooltip that is shown when hovering over the webview title */
    tooltip?: string;
    /**
     * Project id associated with this web view.
     *
     * Note: This field may be used in other contexts (like menu commands) for project-specific
     * operations related to this web view.
     */
    projectId?: string;
    /**
     * With which scroll group this web view is synced or the SerializedVerseRef this web view is
     * focusing independently of a scroll group
     */
    scrollGroupScrRef?: ScrollGroupScrRef;
    /**
     * General object to store unique state for this webview.
     *
     * WARNING: This storage is not private; other extensions can access this data. Do not store
     * secrets in here
     */
    state?: Record<string, unknown>;
    /**
     * Whether to allow the WebView iframe to interact with its parent as a same-origin website.
     * Setting this to true adds `allow-same-origin` to the WebView iframe's [sandbox
     * attribute](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/iframe#sandbox). Defaults
     * to `true`.
     *
     * Setting this to false on an HTML or React WebView prevents the iframe from importing the `papi`
     * and such and also prevents others from accessing its document. This could be useful when you
     * need secure input from the user because other WebViews may be able to attach event listeners to
     * your inputs if you are on the same origin. Setting this to `false` on HTML or React WebViews is
     * a big security win, but it makes interacting with the platform more challenging in some ways.
     *
     * Setting this to false on a URL WebView prevents the iframe from accessing same-origin features
     * on its host website like storage APIs (localstorage, cookies, etc) and such. This will likely
     * break many websites.
     *
     * It is best practice to set this to `false` where possible.
     *
     * Note: Until we have a message-passing API for WebViews, there is currently no way to interact
     * with the platform via a WebView with `allowSameOrigin: false`.
     *
     * WARNING: If your WebView accepts secure user input like passwords on HTML or React WebViews,
     * you MUST set this to `false` or you will risk exposing that secure input to other extensions
     * who could be phishing for it.
     */
    allowSameOrigin?: boolean;
    /**
     * Whether to allow scripts to run in this iframe. Setting this to true adds `allow-scripts` to
     * the WebView iframe's [sandbox
     * attribute](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/iframe#sandbox). Defaults
     * to `true` for HTML and React WebViews and `false` for URL WebViews
     *
     * WARNING: Setting this to `true` increases the possibility of a security threat occurring. If it
     * is not necessary to run scripts in your WebView, you should set this to `false` to reduce
     * risk.
     */
    allowScripts?: boolean;
    /**
     * **For HTML and React WebViews:** List of [Host or scheme
     * values](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy#host-source)
     * to include in the [`frame-src`
     * directive](https://developer.mozilla.org/en-US/docs/Web/HTTP/Headers/Content-Security-Policy/frame-src)
     * for this WebView's iframe content-security-policy. This allows iframes with `src` attributes
     * matching these host values to be loaded in your WebView. You can only specify values starting
     * with `papi-extension:` and `https:`; any others are ignored. Specifying urls in this array
     * whitelists those urls so you can embed iframes with those urls as the `src` attribute. By
     * default, no urls are available to be iframes. If you want to embed iframes with the `src`
     * attribute in your webview, you must include them in this property.
     *
     * For example, if you specify `allowFrameSources: ['https://example.com/']`, you will be able to
     * embed iframes with urls starting with `papi-extension:` and on the same host as
     * `https://example.com/`
     *
     * If you plan on embedding any iframes in your WebView, it is best practice to list only the host
     * values you need to function. The more you list, the higher the theoretical security risks.
     *
     *     ---
     *
     * **For URL WebViews:** List of strings representing RegExp patterns (passed into [the RegExp
     * constructor](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/RegExp))
     * to match against the `content` url specified (using the
     * [`test`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/test)
     * function) to determine whether this iframe will be allowed to load. Specifying urls in this
     * array is essentially a security check to make sure the url you pass is one of the urls you
     * intend it to be. By default, the url you specify in `content` will be accepted (you do not have
     * to specify this unless you want to, but it is recommended in some scenarios).
     *
     * Note: URL WebViews must have `papi-extension:` or `https:` urls. This property does not
     * override that requirement.
     *
     * For example, if you specify `allowFrameSources: ['^papi-extension:',
     * '^https://example\\.com.*']`, only `papi-extension:` and `https://example.com` urls will be
     * accepted.
     *
     * If your WebView url is a `const` string and cannot change for any reason, you do not need to
     * specify this property. However, if your WebView url is dynamic and can change in any way, it is
     * best practice to specify this property and to list only the urls you need for your URL WebView
     * to function. The more you list, the higher the theoretical security risks.
     */
    allowedFrameSources?: string[];
    /**
     * Whether to allow this iframe to open separate windows with window.open and anchor tags with
     * `target="_blank"`. Setting this to true adds `allow-popups` to the WebView iframe's [sandbox
     * attribute](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/iframe#sandbox). Defaults
     * to `false`
     */
    allowPopups?: boolean;
    /**
     * Whether a toolbar should be displayed at the top of the web view. Currently this toolbar cannot
     * be modified and is provided as is. It displays a BookChapterControl and a ScrollGroupSelector.
     *
     * @default false
     */
    shouldShowToolbar?: boolean;
    /**
     * Whether this WebView's tab can be closed by the user (shows the tab's close button and allows
     * closing the tab with a middle click anywhere on its header). Set to `false` for tabs that must
     * always remain open, such as views that are part of the default layout.
     *
     * Note: this default is applied by consumers (treat `undefined` as `true`, e.g. `isClosable ??
     * true`), not enforced by the type.
     *
     * @default true
     */
    isClosable?: boolean;
  };
  /** WebView representation using React */
  export type WebViewDefinitionReact = WebViewDefinitionBase & {
    /** Indicates this WebView uses React. See {@link WebViewContentType} for more information. */
    contentType?: 'react';
    /** String of styles to be loaded into the iframe for this WebView */
    styles?: string;
  };
  /** WebView representation using HTML */
  export type WebViewDefinitionHtml = WebViewDefinitionBase & {
    /** Indicates this WebView uses HTML. See {@link WebViewContentType} for more information. */
    contentType: 'html';
  };
  /**
   * WebView representation using a URL.
   *
   * Note: you can only use `papi-extension:` and `https:` urls
   */
  export type WebViewDefinitionURL = WebViewDefinitionBase & {
    /** Indicates this WebView uses a URL. See {@link WebViewContentType} for more information. */
    contentType: 'url';
  };
  /** Properties defining a type of WebView created by extensions to show web content */
  export type WebViewDefinition =
    | WebViewDefinitionReact
    | WebViewDefinitionHtml
    | WebViewDefinitionURL;
  /**
   * The keys of properties on a WebViewDefinition that are omitted when converting to a
   * {@link SavedWebViewDefinition}
   */
  export const SAVED_WEBVIEW_DEFINITION_OMITTED_KEYS: readonly [
    'content',
    'styles',
    'allowScripts',
    'allowSameOrigin',
    'allowedFrameSources',
    'allowPopups',
  ];
  /**
   * The keys of properties on a WebViewDefinition that are omitted when converting to a
   * {@link SavedWebViewDefinition}
   */
  export type SavedWebViewDefinitionOmittedKeys =
    (typeof SAVED_WEBVIEW_DEFINITION_OMITTED_KEYS)[number];
  /**
   * Saved WebView information that does not contain the actual content of the WebView. Saved into
   * layouts. Could have as little as the type and ID. WebView providers load these into actual
   * {@link WebViewDefinition}s and verify any existing properties on the WebViews.
   */
  export type SavedWebViewDefinition = (
    | Partial<Omit<WebViewDefinitionReact, SavedWebViewDefinitionOmittedKeys>>
    | Partial<Omit<WebViewDefinitionHtml, SavedWebViewDefinitionOmittedKeys>>
    | Partial<Omit<WebViewDefinitionURL, SavedWebViewDefinitionOmittedKeys>>
  ) &
    Pick<WebViewDefinitionBase, 'id' | 'webViewType'>;
  /**
   * Id of one zoom area — a named part of a web view's content that zooms as one and keeps its own
   * content zoom level. Ids are lower-case letters, digits and hyphens, starting with a letter
   * (`[a-z][a-z0-9-]*`), and are stable strings a web view chooses once (for example `main` for a
   * view's primary content; a view that has several independently zoomable parts gives each its own
   * id).
   *
   * `default` is reserved: its CSS custom property is the pane-wide default every other area falls
   * back to, so an area of that name would set the default for the whole pane. The platform ignores
   * an area marked with it — pick any other id.
   *
   * @experimental This type is unstable and may change or disappear without notice
   */
  export type ContentZoomAreaId = string;
  /**
   * Id of the zoom area a web view marks without naming one. Every web view that opts into content
   * zoom has at least this area.
   *
   * Three attribute values name it: an empty value (`data-platform-content-zoom-root=""`), the id
   * itself (`="main"`), and `="true"` — the value React serializes a bare JSX prop (`<div
   * data-platform-content-zoom-root />`) to. Because `"true"` names this area, an area genuinely
   * called `true` is not available.
   *
   * Extension code cannot import this value at runtime — `@papi/core` is types-only — so a web view
   * writes the literal `'main'` itself and keeps it equal to this constant.
   *
   * @experimental This constant is unstable and may change or disappear without notice
   */
  export const MAIN_CONTENT_ZOOM_AREA = 'main';
  /**
   * Web-view definition `state` key holding the pane's own content zoom levels: a map from zoom area
   * id to factor. An area with no entry follows the default from Settings. Written only by the
   * platform; web views may read it.
   *
   * A web view whose `getWebViewDefinition` rebuilds its own definition on re-point (a
   * `reloadWebView` pointed at another project through the same web view id) must carry its saved
   * `state` through wholesale, by spreading it rather than copying only the keys the view itself
   * uses: the platform stores a companion identity stamp next to this key, and a view that drops the
   * stamp while keeping the levels has the platform silently re-attribute the previous project's
   * level to the new one, rather than losing it.
   *
   * Extension code cannot import this value at runtime — `@papi/core` is types-only — so a web view
   * that reads this state key writes the literal `'platform.contentZoomLevels'` itself and keeps it
   * equal to this constant.
   *
   * @experimental This constant is unstable and may change or disappear without notice
   */
  export const CONTENT_ZOOM_LEVELS_STATE_KEY = 'platform.contentZoomLevels';
  /**
   * Attribute a web view puts on each element that wraps one zoom area's content (below its own
   * toolbar, outside dividers and headers). The attribute value is the area id. Three values name the
   * {@link MAIN_CONTENT_ZOOM_AREA} area instead: an empty value
   * (`data-platform-content-zoom-root=""`), `="main"`, and the `="true"` React serializes a bare JSX
   * prop (`<div data-platform-content-zoom-root />`) to. Write the empty value in static markup and
   * the bare prop in JSX; either way the area is `main`. The platform's injected stylesheet applies
   * `zoom: var(--platform-content-zoom-<area>)` to it. A marker inside another marker is ignored —
   * matched by neither the platform's stylesheet nor its report of the view's areas — so nesting
   * never compounds one area's zoom into another's. A web view that renders no element with this
   * attribute is not zoomed at all, unless core declares its web view type zoomable: it renders at
   * 100 % content zoom, its tab menu has no zoom items, and the zoom chords and Ctrl/⌘+wheel do
   * nothing there. Interface scaling still applies to it.
   *
   * Extension code cannot import this value at runtime — `@papi/core` is types-only — so a web view
   * writes the literal `'data-platform-content-zoom-root'` itself and keeps it equal to this
   * constant.
   *
   * @experimental This constant is unstable and may change or disappear without notice
   */
  export const CONTENT_ZOOM_ROOT_ATTRIBUTE = 'data-platform-content-zoom-root';
  /**
   * Attribute a web view puts on an element that is not itself scaled — a row, a column, a card — to
   * say that a click, a focus or a Ctrl/⌘+wheel anywhere inside it means one zoom area. The value is
   * that area's id, spelled as for {@link CONTENT_ZOOM_ROOT_ATTRIBUTE}. The platform consults it only
   * where no zoom area's marked element encloses the target: a marked element always wins. It changes
   * which area the chords, the wheel and the tab menu act on; it scales nothing, and a scope naming
   * an area the view does not render is ignored.
   *
   * Extension code cannot import this value at runtime — `@papi/core` is types-only — so a web view
   * writes the literal `'data-platform-content-zoom-scope'` itself (or imports the mirror from
   * `platform-bible-react`) and keeps it equal to this constant.
   *
   * @experimental This constant is unstable and may change or disappear without notice
   */
  export const CONTENT_ZOOM_SCOPE_ATTRIBUTE = 'data-platform-content-zoom-scope';
  /**
   * Attribute a web view may add to an element carrying {@link CONTENT_ZOOM_ROOT_ATTRIBUTE} to name
   * that zoom area for the user. The zoom indicator then reads `<label> · <level>` (for example `HSV
   * · 120 %`) instead of the level alone. Plain text; the platform reads the first non-empty label
   * among the area's marked elements. An area without a label shows the level alone.
   *
   * Extension code cannot import this value at runtime — `@papi/core` is types-only — so a web view
   * writes the literal `'data-platform-content-zoom-label'` itself (or uses `ContentZoomRoot`'s
   * `label` prop) and keeps it equal to this constant.
   *
   * @experimental This constant is unstable and may change or disappear without notice
   */
  export const CONTENT_ZOOM_LABEL_ATTRIBUTE = 'data-platform-content-zoom-label';
  /**
   * Prefix of the CSS custom properties the platform sets on every web view's root element, one per
   * zoom area, with that area's effective factor (own level, else the Settings default):
   * `--platform-content-zoom-main`, `--platform-content-zoom-<area>`, …
   *
   * Extension code cannot import this value at runtime — `@papi/core` is types-only — so a web view
   * that reads its own zoom variable writes the literal `'--platform-content-zoom-'` itself and keeps
   * it equal to this constant.
   *
   * @experimental This constant is unstable and may change or disappear without notice
   */
  export const CONTENT_ZOOM_CSS_VARIABLE_PREFIX = '--platform-content-zoom-';
  /**
   * CSS custom property holding the Settings default, the fallback for any zoom area without its own
   * variable.
   *
   * Extension code cannot import this value at runtime — `@papi/core` is types-only — so a web view
   * that reads the default zoom variable writes the literal `'--platform-content-zoom-default'`
   * itself and keeps it equal to this constant.
   *
   * @experimental This constant is unstable and may change or disappear without notice
   */
  export const CONTENT_ZOOM_DEFAULT_CSS_VARIABLE = '--platform-content-zoom-default';
  /**
   * The `webViewType` of the Scripture editor web views provided by the `platform-scripture-editor`
   * extension. Must match `SCRIPTURE_EDITOR_WEBVIEW_TYPE` in `platform-scripture-editor.utils.ts` —
   * core code cannot import extension source, so the value is mirrored here as the single core-side
   * copy.
   */
  export const SCRIPTURE_EDITOR_WEBVIEW_TYPE = 'platformScriptureEditor.react';
  /**
   * The `webViewType` of the Find web view provided by the `platform-scripture` extension. Must match
   * `findWebViewType` in `extensions/src/platform-scripture/src/find.web-view-provider.ts` — core
   * code cannot import extension source, so the value is mirrored here as the single core-side copy.
   */
  export const FIND_WEBVIEW_TYPE = 'platformScripture.find';
  /**
   * Finds the first open Scripture editor web view that has a project (first match in the given
   * order, which is dock-layout order for the open web view lists) — the shared "current project
   * editor" rule used by the project picker and by BCV navigation-target resolution so the two can
   * never disagree on which editor is primary.
   */
  export function findFirstEditorWebViewDefinition(
    definitions: SavedWebViewDefinition[],
  ): SavedWebViewDefinition | undefined;
  /**
   * The keys of properties on a WebViewDefinition that may be updated when that webview is already
   * displayed
   */
  export const WEBVIEW_DEFINITION_UPDATABLE_PROPERTY_KEYS: readonly [
    'iconUrl',
    'iconName',
    'title',
    'tooltip',
    'projectId',
    'scrollGroupScrRef',
    'state',
    'isClosable',
  ];
  /** The properties on a WebViewDefinition that may be updated when that webview is already displayed */
  export type WebViewDefinitionUpdatableProperties = Pick<
    WebViewDefinitionBase,
    (typeof WEBVIEW_DEFINITION_UPDATABLE_PROPERTY_KEYS)[number]
  >;
  /**
   * WebViewDefinition properties for updating a WebView that is already displayed. Any unspecified
   * properties will stay the same
   */
  export type WebViewDefinitionUpdateInfo = Partial<WebViewDefinitionUpdatableProperties>;
  /**
   *
   * A React hook for working with a state object tied to a webview. Returns a WebView state value and
   * a function to set it. Use similarly to `useState`.
   *
   * Only used in WebView iframes.
   *
   * _＠param_ `stateKey` Key of the state value to use. The webview state holds a unique value per
   * key.
   *
   * WARNING: MUST BE STABLE - const or wrapped in useState, useMemo, etc. The reference must not be
   * updated every render
   *
   * _＠param_ `defaultStateValue` Value to use if the web view state didn't contain a value for the
   * given 'stateKey'
   *
   * Note: this parameter is internally assigned to a `ref`, so changing it will not cause any hooks
   * to re-run with its new value. Running `resetWebViewState()` will always update the state value
   * returned to the latest `defaultStateValue`, and changing the `stateKey` will use the latest
   * `defaultStateValue`. However, if `defaultStateValue` is changed while a state is
   * `defaultStateValue` (meaning it is reset and has no value), the returned state value will not be
   * updated to the new `defaultStateValue`. A state value showing `defaultStateValue` keeps that same
   * object across updates to other keys of the web view state, but still pass a stable default
   * (module-level or memoized) if the value is used in an effect's dependency list. Likewise, a saved
   * value that is deeply equal to the current state value keeps the current object, so saving an
   * equal new object does not give the state value a new identity.
   *
   * _＠returns_ `[stateValue, setStateValue, resetWebViewState]`
   *
   * - `webViewStateValue`: The current value for the web view state at the key specified or
   *   `defaultStateValue` if a state was not found
   * - `setWebViewState`: Function to use to update the web view state value at the key specified
   * - `resetWebViewState`: Function that removes the web view state and resets the value to
   *   `defaultStateValue`
   *
   * _＠example_
   *
   * ```typescript
   * const [lastPersonSeen, setLastPersonSeen] = useWebViewState('lastSeen', 'No one');
   * ```
   */
  export type UseWebViewStateHook = <T>(
    stateKey: string,
    defaultStateValue: T,
  ) => [
    webViewStateValue: T,
    setWebViewState: (stateValue: T) => void,
    resetWebViewState: () => void,
  ];
  /**
   *
   * A React hook for working with this web view's scroll group and Scripture Reference. Returns a
   * value and a function to set the value for both the SerializedVerseRef and the
   * {@link ScrollGroupId} with which this web view is synced (using this web view's
   * `scrollGroupScrRef` property). Use similarly to `useState`.
   *
   * Only used in WebView iframes. Please use `useScrollGroupScrRef` outside of WebViews.
   *
   * _＠returns_ `[scrRef, setScrRef, scrollGroupId, setScrollGroupId, sourceProjectId]`
   *
   * - `scrRef`: The current value for the Scripture reference this web view is on
   * - `setScrRef`: Function to use to update the Scripture reference this web view is on. If it is
   *   synced to a scroll group, sets the scroll group's Scripture reference
   * - `scrollGroupId`: The current value for the scroll group this web view is synced with. If not
   *   synced to a scroll group, this is `undefined`
   * - `setScrollGroupId`: Function to use to update the scroll group with which this web view is synced
   * - `sourceProjectId`: The id of the project that last set this web view's scroll group reference
   *   (the source frame of `scrRef`); this web view's own project when not synced to a scroll group.
   *   `undefined` when unknown. Useful for a web view that must follow whichever project is driving
   *   the active Scripture reference
   *
   * _＠example_
   *
   * ```typescript
   * const [scrRef, setScrRef, scrollGroupId, setScrollGroupId, sourceProjectId] =
   *   useWebViewScrollGroupScrRef();
   * ```
   */
  export type UseWebViewScrollGroupScrRefHook = () => [
    scrRef: SerializedVerseRef,
    setScrRef: (newScrRef: SerializedVerseRef) => void,
    scrollGroupId: ScrollGroupId | undefined,
    setScrollGroupId: (newScrollGroupId: ScrollGroupId | undefined) => void,
    sourceProjectId: string | undefined,
  ];
  /**
   *
   * Gets the saved properties on this WebView's WebView definition
   *
   * _＠returns_ saved properties this WebView's WebView definition or undefined if not found for some
   * reason
   */
  export type GetSavedWebViewDefinition = () => SavedWebViewDefinition | undefined;
  /**
   *
   * Updates this WebView with the specified properties
   *
   * _＠param_ `updateInfo` properties to update on the WebView. Any unspecified properties will stay
   * the same
   *
   * _＠param_ `shouldBringToFront` If true, the tab will be brought to the front and unobscured by
   * other tabs. Defaults to `false`
   *
   * _＠returns_ true if successfully found the WebView to update and actually updated any properties;
   * false otherwise
   *
   * _＠example_
   *
   * ```typescript
   * updateWebViewDefinition({ title: `Hello ${name}` });
   * ```
   */
  export type UpdateWebViewDefinition = (
    updateInfo: WebViewDefinitionUpdateInfo,
    shouldBringToFront?: boolean,
  ) => boolean;
  /** Props that are passed into the web view itself inside the iframe in the web view tab component */
  export type WebViewProps = SavedWebViewDefinition & {
    /**
     *
     * A React hook for working with a state object tied to a webview. Returns a WebView state value and
     * a function to set it. Use similarly to `useState`.
     *
     * Only used in WebView iframes.
     *
     * _＠param_ `stateKey` Key of the state value to use. The webview state holds a unique value per
     * key.
     *
     * WARNING: MUST BE STABLE - const or wrapped in useState, useMemo, etc. The reference must not be
     * updated every render
     *
     * _＠param_ `defaultStateValue` Value to use if the web view state didn't contain a value for the
     * given 'stateKey'
     *
     * Note: this parameter is internally assigned to a `ref`, so changing it will not cause any hooks
     * to re-run with its new value. Running `resetWebViewState()` will always update the state value
     * returned to the latest `defaultStateValue`, and changing the `stateKey` will use the latest
     * `defaultStateValue`. However, if `defaultStateValue` is changed while a state is
     * `defaultStateValue` (meaning it is reset and has no value), the returned state value will not be
     * updated to the new `defaultStateValue`. A state value showing `defaultStateValue` keeps that same
     * object across updates to other keys of the web view state, but still pass a stable default
     * (module-level or memoized) if the value is used in an effect's dependency list. Likewise, a saved
     * value that is deeply equal to the current state value keeps the current object, so saving an
     * equal new object does not give the state value a new identity.
     *
     * _＠returns_ `[stateValue, setStateValue, resetWebViewState]`
     *
     * - `webViewStateValue`: The current value for the web view state at the key specified or
     *   `defaultStateValue` if a state was not found
     * - `setWebViewState`: Function to use to update the web view state value at the key specified
     * - `resetWebViewState`: Function that removes the web view state and resets the value to
     *   `defaultStateValue`
     *
     * _＠example_
     *
     * ```typescript
     * const [lastPersonSeen, setLastPersonSeen] = useWebViewState('lastSeen', 'No one');
     * ```
     */
    useWebViewState: UseWebViewStateHook;
    /**
     *
     * A React hook for working with this web view's scroll group and Scripture Reference. Returns a
     * value and a function to set the value for both the SerializedVerseRef and the
     * {@link ScrollGroupId} with which this web view is synced (using this web view's
     * `scrollGroupScrRef` property). Use similarly to `useState`.
     *
     * Only used in WebView iframes. Please use `useScrollGroupScrRef` outside of WebViews.
     *
     * _＠returns_ `[scrRef, setScrRef, scrollGroupId, setScrollGroupId, sourceProjectId]`
     *
     * - `scrRef`: The current value for the Scripture reference this web view is on
     * - `setScrRef`: Function to use to update the Scripture reference this web view is on. If it is
     *   synced to a scroll group, sets the scroll group's Scripture reference
     * - `scrollGroupId`: The current value for the scroll group this web view is synced with. If not
     *   synced to a scroll group, this is `undefined`
     * - `setScrollGroupId`: Function to use to update the scroll group with which this web view is synced
     * - `sourceProjectId`: The id of the project that last set this web view's scroll group reference
     *   (the source frame of `scrRef`); this web view's own project when not synced to a scroll group.
     *   `undefined` when unknown. Useful for a web view that must follow whichever project is driving
     *   the active Scripture reference
     *
     * _＠example_
     *
     * ```typescript
     * const [scrRef, setScrRef, scrollGroupId, setScrollGroupId, sourceProjectId] =
     *   useWebViewScrollGroupScrRef();
     * ```
     */
    useWebViewScrollGroupScrRef: UseWebViewScrollGroupScrRefHook;
    /**
     *
     * Updates this WebView with the specified properties
     *
     * _＠param_ `updateInfo` properties to update on the WebView. Any unspecified properties will stay
     * the same
     *
     * _＠param_ `shouldBringToFront` If true, the tab will be brought to the front and unobscured by
     * other tabs. Defaults to `false`
     *
     * _＠returns_ true if successfully found the WebView to update and actually updated any properties;
     * false otherwise
     *
     * _＠example_
     *
     * ```typescript
     * updateWebViewDefinition({ title: `Hello ${name}` });
     * ```
     */
    updateWebViewDefinition: UpdateWebViewDefinition;
  };
  /** Options that affect what `papi.webViews.reloadWebView` does. */
  export type ReloadWebViewOptions = {
    /**
     * Whether to bring the reloaded WebView to the front.
     *
     * Defaults to `true`
     */
    bringToFront?: boolean;
  };
  /** Options that affect what `webViews.openWebView` does */
  export type OpenWebViewOptions = ReloadWebViewOptions & {
    /**
     * If provided and if a web view with this ID exists, requests from the web view provider an
     * existing WebView with this ID if one exists. The web view provider can deny the request if it
     * chooses to do so.
     *
     * Alternatively, set this to '?' to attempt to find any existing web view with the specified
     * webViewType.
     */
    existingId?: string | '?';
    /**
     * Limit an `existingId: '?'` search to web views showing this project.
     *
     * Only meaningful with `existingId: '?'` — a concrete `existingId` already names one exact web
     * view, so combining it with a project filter is contradictory and is rejected as an error.
     * Without this, `'?'` matches any web view of the type regardless of project. Providing this
     * without any `existingId` at all is the same contradiction — there is no `'?'` search for it to
     * limit — and is rejected the same way.
     *
     * @experimental
     */
    existingProjectId?: string;
    /**
     * Whether to create a WebView with a new ID if a WebView with ID `existingId` was not found. Only
     * relevant if `existingId` is provided. If `existingId` is not provided, this property is
     * ignored.
     *
     * Defaults to true
     */
    createNewIfNotFound?: boolean;
    /**
     * Whether to bring the WebView to the front if it already exists. Only relevant if `existingId`
     * is provided. If `existingId` is not provided, this property is ignored.
     *
     * Defaults to `true`
     *
     * If a new WebView is created, it is always brought to the front, regardless of this option.
     *
     * When the existing WebView is in a window other than the one this call is otherwise headed for,
     * this also determines whether that other window is raised to the front of the OS window order.
     * Set this to `false` for a call that should not disturb whatever window the user is currently
     * looking at.
     */
    bringToFront?: boolean;
    /**
     * Id of the application window to open the web view in, instead of the window the user is working
     * in. Applies to `tab`, `panel`, and `float` layouts; combining it with a `'window'` layout
     * (which asks for a NEW window) is an error. The open fails if no such window is serving web
     * views — a caller that names a window wants that window, not a guess.
     *
     * Combining it with a 'replace-tab' layout is likewise an error — the tab being replaced already
     * names the window.
     *
     * Window ids are assigned by the platform and never reused within a profile, in this run of the
     * app or any later one, so an id names one window and only ever that window. Get the id of the
     * window this code is running in with `papi.window.getWindowId()` — not
     * `platform.getFocusedWindowId`, which answers with a different window's id whenever this one is
     * not the focused window.
     *
     * @experimental This option is unstable and may change or disappear without notice
     */
    targetWindowId?: string;
  };
  /** @deprecated 16 May 2025. Renamed to {@link OpenWebViewOptions}. */
  export type GetWebViewOptions = OpenWebViewOptions;
}
declare module 'shared/global-this.model' {
  import type { LogLevel } from 'electron-log';
  import { FunctionComponent } from 'react';
  import {
    ContentZoomAreaId,
    GetSavedWebViewDefinition,
    SavedWebViewDefinition,
    UpdateWebViewDefinition,
    UseWebViewScrollGroupScrRefHook,
    UseWebViewStateHook,
    WebViewDefinitionUpdateInfo,
    WebViewId,
    WebViewProps,
  } from 'shared/models/web-view.model';
  /**
   * Variables that are defined in global scope. These must be defined in main.ts (main), index.ts
   * (renderer), and extension-host.ts (extension host)
   */
  global {
    /** Type of process this is. Helps with running specific code based on which process you're in */
    var processType: ProcessType;
    /** Whether this process is packaged or running from sources */
    var isPackaged: boolean;
    /**
     * Path to the app's resources directory. This is a string representation of the resources uri on
     * frontend
     */
    var resourcesPath: string;
    /** How much logging should be recorded. Defaults to 'debug' if not packaged, 'info' if packaged */
    var logLevel: LogLevel;
    /**
     * A function that each React WebView extension must provide for Platform.Bible to display it.
     * Only used in WebView iframes.
     */
    var webViewComponent: FunctionComponent<WebViewProps>;
    /** The id of the current web view. Only used in WebView iframes. */
    var webViewId: WebViewId;
    /**
     *
     * A React hook for working with a state object tied to a webview. Returns a WebView state value and
     * a function to set it. Use similarly to `useState`.
     *
     * Only used in WebView iframes.
     *
     * _＠param_ `stateKey` Key of the state value to use. The webview state holds a unique value per
     * key.
     *
     * WARNING: MUST BE STABLE - const or wrapped in useState, useMemo, etc. The reference must not be
     * updated every render
     *
     * _＠param_ `defaultStateValue` Value to use if the web view state didn't contain a value for the
     * given 'stateKey'
     *
     * Note: this parameter is internally assigned to a `ref`, so changing it will not cause any hooks
     * to re-run with its new value. Running `resetWebViewState()` will always update the state value
     * returned to the latest `defaultStateValue`, and changing the `stateKey` will use the latest
     * `defaultStateValue`. However, if `defaultStateValue` is changed while a state is
     * `defaultStateValue` (meaning it is reset and has no value), the returned state value will not be
     * updated to the new `defaultStateValue`. A state value showing `defaultStateValue` keeps that same
     * object across updates to other keys of the web view state, but still pass a stable default
     * (module-level or memoized) if the value is used in an effect's dependency list. Likewise, a saved
     * value that is deeply equal to the current state value keeps the current object, so saving an
     * equal new object does not give the state value a new identity.
     *
     * _＠returns_ `[stateValue, setStateValue, resetWebViewState]`
     *
     * - `webViewStateValue`: The current value for the web view state at the key specified or
     *   `defaultStateValue` if a state was not found
     * - `setWebViewState`: Function to use to update the web view state value at the key specified
     * - `resetWebViewState`: Function that removes the web view state and resets the value to
     *   `defaultStateValue`
     *
     * _＠example_
     *
     * ```typescript
     * const [lastPersonSeen, setLastPersonSeen] = useWebViewState('lastSeen', 'No one');
     * ```
     */
    var useWebViewState: UseWebViewStateHook;
    /**
     *
     * A React hook for working with this web view's scroll group and Scripture Reference. Returns a
     * value and a function to set the value for both the SerializedVerseRef and the
     * {@link ScrollGroupId} with which this web view is synced (using this web view's
     * `scrollGroupScrRef` property). Use similarly to `useState`.
     *
     * Only used in WebView iframes. Please use `useScrollGroupScrRef` outside of WebViews.
     *
     * _＠returns_ `[scrRef, setScrRef, scrollGroupId, setScrollGroupId, sourceProjectId]`
     *
     * - `scrRef`: The current value for the Scripture reference this web view is on
     * - `setScrRef`: Function to use to update the Scripture reference this web view is on. If it is
     *   synced to a scroll group, sets the scroll group's Scripture reference
     * - `scrollGroupId`: The current value for the scroll group this web view is synced with. If not
     *   synced to a scroll group, this is `undefined`
     * - `setScrollGroupId`: Function to use to update the scroll group with which this web view is synced
     * - `sourceProjectId`: The id of the project that last set this web view's scroll group reference
     *   (the source frame of `scrRef`); this web view's own project when not synced to a scroll group.
     *   `undefined` when unknown. Useful for a web view that must follow whichever project is driving
     *   the active Scripture reference
     *
     * _＠example_
     *
     * ```typescript
     * const [scrRef, setScrRef, scrollGroupId, setScrollGroupId, sourceProjectId] =
     *   useWebViewScrollGroupScrRef();
     * ```
     */
    var useWebViewScrollGroupScrRef: UseWebViewScrollGroupScrRefHook;
    /**
     * Retrieve the value from web view state with the given 'stateKey', if it exists. Otherwise
     * return default value
     */
    var getWebViewState: <T>(stateKey: string, defaultValue: T) => T;
    /** Set the value for a given key in the web view state. */
    var setWebViewState: <T>(stateKey: string, stateValue: T) => void;
    /** Remove the value for a given key in the web view state */
    var resetWebViewState: (stateKey: string) => void;
    var getSavedWebViewDefinitionById: (webViewId: string) => SavedWebViewDefinition | undefined;
    var updateWebViewDefinitionById: (
      webViewId: string,
      webViewDefinitionUpdateInfo: WebViewDefinitionUpdateInfo,
      shouldBringToFront?: boolean,
    ) => boolean;
    var getWebViewStateById: <T>(id: string, stateKey: string, defaultValue: T) => T;
    var setWebViewStateById: <T>(id: string, stateKey: string, stateValue: T) => void;
    var resetWebViewStateById: (id: string, stateKey: string) => void;
    /**
     *
     * Gets the saved properties on this WebView's WebView definition
     *
     * _＠returns_ saved properties this WebView's WebView definition or undefined if not found for some
     * reason
     */
    var getSavedWebViewDefinition: GetSavedWebViewDefinition;
    /**
     *
     * Updates this WebView with the specified properties
     *
     * _＠param_ `updateInfo` properties to update on the WebView. Any unspecified properties will stay
     * the same
     *
     * _＠param_ `shouldBringToFront` If true, the tab will be brought to the front and unobscured by
     * other tabs. Defaults to `false`
     *
     * _＠returns_ true if successfully found the WebView to update and actually updated any properties;
     * false otherwise
     *
     * _＠example_
     *
     * ```typescript
     * updateWebViewDefinition({ title: `Hello ${name}` });
     * ```
     */
    var updateWebViewDefinition: UpdateWebViewDefinition;
    /**
     * Zoom one area of a web view by `deltaSteps` (+1 in, −1 out). Omit `areaId` to zoom the web
     * view's active area.
     *
     * @experimental This function is unstable and may change or disappear without notice
     */
    var adjustContentZoomById: (
      webViewId: string,
      deltaSteps: number,
      areaId?: ContentZoomAreaId,
    ) => void;
    /**
     * Return one area of a web view to the Settings default. Omit `areaId` to reset the web view's
     * active area.
     *
     * @experimental This function is unstable and may change or disappear without notice
     */
    var resetContentZoomById: (webViewId: string, areaId?: ContentZoomAreaId) => void;
    /**
     * Report the zoom areas a web view's bootstrap discovered, in document order.
     *
     * @experimental This function is unstable and may change or disappear without notice
     */
    var reportContentZoomAreasById: (webViewId: string, areaIds: ContentZoomAreaId[]) => void;
    /**
     * Report the zoom area a web view's bootstrap last saw clicked or focused.
     *
     * @experimental This function is unstable and may change or disappear without notice
     */
    var reportContentZoomActiveAreaById: (webViewId: string, areaId: ContentZoomAreaId) => void;
    /** Indicates whether test code meant just for developers to see should be run */
    var isNoisyDevModeEnabled: boolean;
    /**
     * Whether to emit startup timing marks (see `markStartup`). Off by default; enabled per launch
     * via the `PT_STARTUP_MARKS=true` environment variable. Propagated to all processes the same way
     * as `isNoisyDevModeEnabled`.
     */
    var startupMarks: boolean;
    /**
     * Id of the window this code is running in, as the platform assigns them. Set from the URL search
     * params in the renderer process, and `undefined` outside a window — which is how code shared
     * with the extension host tells the two apart, so test it against `undefined` rather than for
     * truthiness.
     *
     * The same id names this window everywhere else: in `platform.getWindows`, in a move's
     * `targetWindowId`, and in main. No window is ever given an id another window has had, in this
     * run of the app or any earlier one on the same profile.
     *
     * @experimental
     */
    var windowId: string | undefined;
    /**
     * Whether this window was created without being activated, as of the moment it was created. Set
     * in the renderer process from the URL search params; no other process assigns it, so it reads
     * `undefined` there.
     *
     * This is the window's state at creation, not now: what content should do about it also depends
     * on whether the user has since done anything in the window, which the renderer tracks
     * separately.
     *
     * @experimental
     */
    var wasWindowCreatedWithoutActivation: boolean | undefined;
    /**
     * Whether this renderer is the main window — the one that draws the top-level menu. On Windows
     * and Linux, secondary windows get identical chrome minus that menu; on macOS the top-level menu
     * lives in the OS-level menu bar rather than in-window, so this flag does not remove it there —
     * every window can still reach it through the system menu bar, which is process-global and cannot
     * differ per window.
     *
     * Set from the URL search params in the renderer process, and `undefined` everywhere else: the
     * main process and the extension host never assign it, and neither does the web view prelude, so
     * code outside a renderer must not read this as a reliable `false`.
     *
     * Fixed at window creation and never updated, so it cannot describe a window becoming the main
     * one later (for instance after the main window closes). PT-4278's window-manager service is the
     * durable answer; replace this when it lands.
     *
     * @experimental
     */
    var isMainWindow: boolean | undefined;
  }
  /** Type of Platform.Bible process */
  export enum ProcessType {
    Main = 'main',
    Renderer = 'renderer',
    ExtensionHost = 'extension-host',
  }
}
declare module 'shared/utils/internal-util' {
  /** Utility functions specific to the internal technologies we are using. */
  import { ProcessType } from 'shared/global-this.model';
  /**
   * Determine if running on a client process (renderer, extension-host) or on the server.
   *
   * @returns Returns true if running on a client, false otherwise
   */
  export const isClient: () => boolean;
  /**
   * Determine if running on the server process (main)
   *
   * @returns Returns true if running on the server, false otherwise
   */
  export const isServer: () => boolean;
  /**
   * Determine if running on the renderer process
   *
   * @returns Returns true if running on the renderer, false otherwise
   */
  export const isRenderer: () => boolean;
  /**
   * Determine if running on the extension host
   *
   * @returns Returns true if running on the extension host, false otherwise
   */
  export const isExtensionHost: () => boolean;
  /**
   * Gets which kind of process this is (main, renderer, extension-host)
   *
   * @returns ProcessType for this process
   */
  export const getProcessType: () => ProcessType;
}
declare module 'shared/utils/logger.utils' {
  import { MainLogger, RendererLogger } from 'electron-log';
  /**
   * Format a string of a service message
   *
   * @param message Message from the service
   * @param serviceName Name of the service to show in the log
   * @returns Formatted string of a service message
   */
  export function formatLog(message: string, serviceName: string): string;
  /** Does shared setup on the logger in any process */
  export function setUpLogger(log: MainLogger | RendererLogger): void;
}
declare module 'shared/services/logger.service' {
  import log from 'electron-log';
  /**
   *
   * All extensions and services should use this logger to provide a unified output of logs
   */
  export const logger: log.MainLogger & {
    default: log.MainLogger;
  };
  export default logger;
}
declare module 'shared/data/rpc.model' {
  import { SerializedRequestType } from 'shared/utils/util';
  import {
    JSONRPCErrorCode,
    JSONRPCErrorResponse,
    JSONRPCRequest,
    JSONRPCResponse,
    JSONRPCSuccessResponse,
  } from 'json-rpc-2.0';
  /** Port to use for the WebSocket */
  export const WEBSOCKET_PORT = 8876;
  /**
   * WebSocket handshake request header in which a child main launched presents its client secret.
   * Mirrored by `CLIENT_SECRET_HEADER` in `c-sharp/PapiClient.cs`.
   */
  export const PAPI_CLIENT_SECRET_HEADER = 'x-papi-client-secret';
  /**
   * WebSocket handshake reply header in which main proves itself to a child it launched. Mirrored by
   * `SERVER_SECRET_HEADER` in `c-sharp/PapiClient.cs`.
   */
  export const PAPI_SERVER_SECRET_HEADER = 'x-papi-server-secret';
  /**
   * The two secrets main hands a child it launches: the client secret the child presents in
   * {@link PAPI_CLIENT_SECRET_HEADER}, and the server secret main returns in
   * {@link PAPI_SERVER_SECRET_HEADER}. The .NET data provider parses the same JSON shape
   * (`LaunchSecrets.Parse` in `c-sharp/LaunchSecrets.cs`).
   */
  export type LaunchSecrets = {
    clientSecret: string;
    serverSecret: string;
  };
  /**
   * Largest message the WebSocket transport carries. A message over this is not a failed request: the
   * receiver closes the connection with 1009, taking down every request in flight on it and, for the
   * C# data provider, the process itself. Declared here rather than left to the `ws` default so a
   * producer sizing a response against it - see `Pt9InterlinearReader.MaxPt9InterlinearDataBytes` -
   * is measuring against a number this repository states.
   */
  export const MAX_WEBSOCKET_PAYLOAD_BYTES: number;
  /**
   * How many times to try sending a request before giving up if the request is not yet registered.
   * Exported so callers that layer their own retry policy on top of {@link requestWithRetry}'s cadence
   * (e.g. the Power-mode startup sync's boot-race loop) can derive from this shared policy instead of
   * re-declaring the literal and silently diverging if it is ever retuned.
   *
   * @experimental
   */
  export const MAX_REQUEST_ATTEMPTS = 10;
  /**
   * How long in ms to wait between request attempts if the request is not yet registered. Exported
   * for the same derive-don't-duplicate reason as {@link MAX_REQUEST_ATTEMPTS}.
   *
   * @experimental
   */
  export const REQUEST_ATTEMPT_WAIT_TIME_MS = 1000;
  /**
   * Whether an RPC object is setting up or has finished setting up its connection and is ready to
   * communicate on the network
   */
  export enum ConnectionStatus {
    /** Not connected to the network */
    Disconnected = 0,
    /** Attempting to connect to the network */
    Connecting = 1,
    /** Finished setting up its connection */
    Connected = 2,
  }
  /** Parameters provided to an RPC request message */
  export type RequestParams = Array<any>;
  /**
   * Function to call internally when a request is received. The return value is sent back as the
   * response to the request. If the request was received over the network, the response will be
   * packaged into a JSONRPCSuccessResponse message.
   */
  export type InternalRequestHandler = (...requestParams: RequestParams) => any;
  /** Function that processes an event received locally or over the network */
  export type EventHandler = <T>(eventType: string, event: T) => void;
  /**
   * ID of an individual request. It must be unique between an RPC client and server for a single
   * connection. Once a connection has closed and reopens, IDs can be reused.
   */
  export type RequestId = number | string;
  /**
   * Create a JSONRPCRequest message
   *
   * @param requestType Indicates what to do with the request
   * @param requestParams Parameters to pass along when the request is processed
   * @param requestId Unique ID for this connection of this request
   * @returns JSONRPCRequest message that can be serialized and sent over a connection
   */
  export function createRequest(
    requestType: SerializedRequestType,
    requestParams: RequestParams,
    requestId: RequestId,
  ): JSONRPCRequest;
  /**
   * Create a JSONRPCSuccessResponse message
   *
   * @param contents Data to return to the requester when the request succeeds
   * @param requestId ID of the request that this response is intended to address. If no ID was
   *   provided, don't pass a value to this parameter.
   * @returns JSONRPCSuccessResponse message that can be serialized and sent over a connection
   */
  export function createSuccessResponse<T>(
    contents: T,
    requestId?: RequestId,
  ): JSONRPCSuccessResponse;
  /**
   * Create a JSONRPCErrorResponse message
   *
   * @param errorMessage Text to provide to the requester about why this request failed
   * @param errorCode JSONRPCErrorCode value that best aligns with the purpose of the failure
   * @param requestId ID of the request that this response is intended to address. If no ID was
   *   provided, don't pass a value to this parameter.
   * @returns JSONRPCErrorResponse message that can be serialized and sent over a connection
   */
  export function createErrorResponse(
    errorMessage: string,
    errorCode?: JSONRPCErrorCode,
    requestId?: RequestId,
  ): JSONRPCErrorResponse;
  /**
   * Maximum characters retained from a single logged detail that can originate from a remote peer (a
   * close `reason`, an error `message`)
   */
  export const MAX_LOGGED_DETAIL_LENGTH = 200;
  /**
   * Maximum characters retained from a logged stack trace.
   *
   * Far more generous than {@link MAX_LOGGED_DETAIL_LENGTH} because a stack is generated locally
   * rather than supplied by a peer, so the flood-protection rationale does not apply — and because a
   * stack bounded to a couple of hundred characters is one or two frames, which is rarely the frame
   * that explains a disconnect.
   */
  export const MAX_LOGGED_STACK_LENGTH = 4000;
  /**
   * Close code used when we close a PAPI socket on purpose (shutdown, teardown). The WebSocket spec
   * reserves 3000-4999 for application use, so carrying intent in the code itself lets a close
   * handler tell a deliberate shutdown from a connection that died, with no extra state to keep in
   * sync.
   */
  export const INTENTIONAL_CLOSE_CODE = 4000;
  /**
   * Whether a WebSocket close `code` represents a clean, expected shutdown rather than a connection
   * that died.
   *
   * Clean codes: 1000 (normal), 1001 (going away — a page or window navigating away or closing), 1005
   * (no status code was present in the close frame, which a plain `close()` with no arguments
   * produces), and {@link INTENTIONAL_CLOSE_CODE}, this codebase's own marker for a close we initiated
   * on purpose. What all four have in common is that a closing handshake completed. The code that
   * matters is 1006: no close frame was ever received, the fingerprint of a connection that died
   * rather than being closed — the shape a suspend produces.
   *
   * Shared so the client and server close handlers cannot independently drift on which codes count as
   * clean. {@link isCleanCloseEvent} is the predicate to use where the event itself is in hand.
   *
   * @param code `code` from a WebSocket `close` event
   * @returns `true` if the code indicates a completed closing handshake, `false` otherwise (including
   *   for a non-numeric code)
   */
  export function isCleanCloseCode(code: unknown): boolean;
  /**
   * Whether a close event represents an orderly shutdown rather than a connection that died.
   *
   * `wasClean` is the authoritative answer — it reports whether a closing handshake completed — so it
   * wins whenever the event carries it. Both Chromium and the `ws` library always set it; the
   * {@link isCleanCloseCode} fallback covers a partial or foreign event shape that does not.
   *
   * Deciding on the code alone would misreport a close frame that carried no status: that arrives as
   * 1005 with `wasClean` true, which a plain `close()` produces on every window close and page
   * reload. Marking those abnormal would bury a genuine socket death under routine noise.
   *
   * @param ev A WebSocket `close` event, or anything at all — a non-event is reported as not clean
   * @returns Whether a closing handshake completed
   */
  export function isCleanCloseEvent(ev: unknown): boolean;
  /**
   * Describe a WebSocket `close` event for a log line.
   *
   * Chromium and the `ws` library deliver structurally different close events, and both keep
   * `code`/`reason`/`wasClean` as accessors on the prototype rather than own properties — so
   * `JSON.stringify` on one yields `{}`. Read the fields explicitly instead.
   *
   * `code` is the single most diagnostic field: 1006 (no close frame) means the connection died
   * rather than being closed politely. A reader should not need the WebSocket code table memorized to
   * see that, so an event that {@link isCleanCloseEvent} rejects also carries an `abnormal=true` pair.
   * The marker is its own pair rather than a parenthetical inside `code=` so the whole detail stays a
   * sequence of space-separated `key=value` pairs.
   *
   * @param ev A WebSocket `close` event, or anything at all
   * @returns Space-separated `key=value` pairs — `code`, `abnormal` (only when the connection died),
   *   `reason` (JSON-quoted, so a reason containing a quote or a bracket cannot forge the surrounding
   *   log line) and `wasClean`. A field that cannot be read is reported as `n/a`, so a non-event
   *   yields `code=n/a reason=n/a wasClean=n/a` rather than throwing.
   */
  export function describeWebSocketCloseEvent(ev: unknown): string;
  /**
   * Describe a WebSocket `error` event for a log line.
   *
   * The `ws` library's `ErrorEvent` keeps `message` and `error` as accessors on the prototype, so
   * `JSON.stringify` on the event yields `{}` — only own properties are serialized. Read the fields
   * explicitly.
   *
   * Note a browser `WebSocket` fires a plain `Event` on error, carrying no detail at all by
   * specification, so `message=unknown` is the expected result on the renderer end.
   *
   * @param ev A WebSocket `error` event, or anything at all
   * @returns A single log line holding `message=`, `code=` and, when the error carried one, a
   *   `stack:` section. Never contains a line break, so an error keeps the one-record-per-line shape
   *   every other line here has; a field that cannot be read is reported as `unknown`/`n/a` rather
   *   than throwing.
   */
  export function describeWebSocketErrorEvent(ev: unknown): string;
  /**
   * The subset of a socket the main-process RPC layer touches. Both `ws`'s server-side sockets and
   * the DOM `WebSocket` type satisfy it structurally, and so does a MessagePort wrapped to look like
   * one. `RpcServer` and `RpcWebSocketListener` are written against this rather than against
   * `WebSocket` so that main can serve a client over something other than a TCP socket.
   *
   * @experimental
   */
  export interface ServerSocketLike {
    /**
     * 0=CONNECTING, 1=OPEN, 2=CLOSING, 3=CLOSED, as on `WebSocket.readyState`
     *
     * @experimental
     */
    readonly readyState: number;
    /** @experimental */
    send(data: string | ArrayBufferLike | Blob | ArrayBufferView): void;
    /** @experimental */
    close(code?: number, reason?: string): void;
    /** @experimental */
    addEventListener<K extends 'close' | 'error' | 'message'>(
      type: K,
      listener: (ev: WebSocketEventMap[K]) => void,
    ): void;
    /** @experimental */
    removeEventListener<K extends 'close' | 'error' | 'message'>(
      type: K,
      listener: (ev: WebSocketEventMap[K]) => void,
    ): void;
  }
  /** Serialize a payload, if needed, and send it over the provided WebSocket */
  export function sendPayloadToWebSocket(ws: ServerSocketLike | undefined, payload: unknown): void;
  /**
   * Deserialize a payload from the network and return it as a JSONRPC message or array of messages.
   * Note that all `null` values from the payload will be converted into `undefined` values except for
   * `result` values in JSONRPCSuccessResponse messages. A `null` value as the response to a request
   * must not be converted to `undefined` per the JSONRPC protocol.
   *
   * After a request has been processed by the protocol stack, call `fixupResponse` to restore
   * `undefined` responses.
   */
  export function deserializeMessage(
    payload: string,
  ): JSONRPCRequest | JSONRPCResponse | Array<JSONRPCRequest | JSONRPCResponse>;
  /**
   * Convert `null` results back to `undefined` once we're out of the protocol stack.
   *
   * This works in tandem with `deserializeMessage` to properly handle `null` values in JSONRPC
   * messages.
   */
  export function fixupResponse(response: JSONRPCResponse): JSONRPCResponse;
  /**
   * Runs the request callback and retries a number of times if `requestCallback` resolves to a method
   * not found error
   *
   * @param requestCallback Function to run to send a JSON-RPC request. Should return a JSONRPC error
   *   with code {@link JSONRPCErrorCode.MethodNotFound} if it fails to find the method
   * @param name Name of the handler running this request for logging purposes
   * @param requestType Type of request for logging purposes
   * @returns The response from the request including the method not found error if it times out
   */
  export function requestWithRetry(
    requestCallback: () => Promise<JSONRPCResponse>,
    name: string,
    requestType: string,
  ): Promise<JSONRPCResponse>;
  /**
   * Register a method on the network so that requests of the given type are routed to your request
   * handler.
   */
  export const REGISTER_METHOD = 'network:registerMethod';
  /**
   * Unregister a method on the network so that requests of the given type are no longer routed to
   * your request handler.
   */
  export const UNREGISTER_METHOD = 'network:unregisterMethod';
  /**
   * Tell main which peer is on the other end of this socket, so main's connection log lines can be
   * joined to the client's own. Main labels each socket with an incrementing id, which appears
   * nowhere in the client's logs; the client labels itself with a name it alone knows.
   */
  export const ANNOUNCE_PEER = 'network:announcePeer';
  /**
   * Register a network event emitter with the main process so that the event is tracked centrally.
   * Multi-source vs. single-source semantics are determined by looking up the event name in
   * `MULTI_SOURCE_EVENT_NAMES`.
   */
  export const REGISTER_EVENT = 'network:registerEvent';
  /**
   * Unregister a network event emitter from the main process so that the event is no longer tracked
   * centrally.
   */
  export const UNREGISTER_EVENT = 'network:unregisterEvent';
  /**
   * Get all methods that are currently registered on the network. Required to be 'rpc.discover' by
   * the OpenRPC specification.
   */
  export const GET_METHODS = 'rpc.discover';
  /** Prefix on requests that indicates that the request is a command */
  export const CATEGORY_COMMAND = 'command';
  /**
   * Builds the exact prefix that `network.service`'s `doRequest` embeds in the message it throws for
   * a JSON-RPC _error response_ with the given `code` — the full thrown message is this prefix
   * followed by `: <error message>`.
   *
   * Exported so the few callers that must classify these thrown errors by message (there is no richer
   * machine-readable marker for a "method not found" response) derive the format from this single
   * producer instead of hand-copying the literal. Hand-copied copies silently drift: reformat the
   * producer and a separate matcher/fixture keeps matching its old string while real errors stop
   * matching, and the tests stay green. Everything routing through this function stays in lockstep.
   *
   * @param code The JSON-RPC error code from the error response being classified
   * @returns The exact message prefix `doRequest` uses for an error response with that `code`
   * @experimental
   */
  export function getJsonRpcRequestErrorMessagePrefix(code: number): string;
  /**
   * Whether `error` is what `networkService`'s request plumbing (`doRequest` in `network.service.ts`)
   * throws for a JSON-RPC "method not found" response — i.e. no handler for the requested method has
   * registered anywhere on the network.
   *
   * Callers that want to treat "nobody is listening" as a benign outcome must key off the JSON-RPC
   * error _code_, never off the human-readable text that follows it. The two producers of a
   * method-not-found response word that text differently (`'<method>' not found` in `rpc-server.ts`,
   * `No handler found for <method>` in `rpc-websocket-listener.ts`), and matching the text alone also
   * matches an unrelated failure from a handler that _did_ run and threw a message with the same
   * words in it — turning "no validator, allow it" into "the validator rejected this, allow it
   * anyway". The code is the only part that distinguishes the two.
   *
   * The code has to be read back out of the message because `doRequest` flattens every RPC-level
   * error — method-not-found and a handler throwing alike — into a thrown value whose `message` is
   * `JSON-RPC Request error (${code}): ${message}`, with no other machine-readable marker for this
   * case: a "no handler yet" response has no `error.data` at all, so the thrown error has no platform
   * error `code` either. (That `code` is set only when a handler that did run threw one, as the .NET
   * data provider's `PlatformErrorCodes.WithCode` does.) Deriving the format from
   * {@link getJsonRpcRequestErrorMessagePrefix}, the same producer `doRequest` builds the message
   * with, keeps this matcher in lockstep with any reformat there.
   *
   * @param error Error thrown by a `networkService` request
   * @param requestType If provided, additionally require the error to name this request type, so a
   *   method-not-found response for some _other_ request cannot be mistaken for this one's. Both
   *   producers embed the raw request type in their message.
   * @returns Whether `error` is a method-not-found response (for `requestType`, when given)
   * @experimental
   */
  export function isJsonRpcMethodNotFoundError(error: unknown, requestType?: string): boolean;
  /**
   * Prefix that `network.service`'s `doRequest` embeds in the message it throws when a request times
   * out client-side before any response arrives. Exported for the same drift-prevention reason as
   * {@link getJsonRpcRequestErrorMessagePrefix}.
   *
   * @experimental
   */
  export const JSON_RPC_REQUEST_TIMED_OUT_MESSAGE_PREFIX = 'JSON-RPC Request timed out:';
  /**
   * Whether `error` is what `network.service`'s request plumbing throws when a request expires
   * client-side before any answer arrives (`doRequest` builds `JSON-RPC Request timed out:
   * <requestType> <args>` when its per-request wait runs out). Matched by message substring — no
   * richer machine-readable marker exists for this failure — deriving the format from its one
   * producer ({@link JSON_RPC_REQUEST_TIMED_OUT_MESSAGE_PREFIX}), so a reformat there cannot silently
   * stop this matcher from matching.
   *
   * @experimental
   */
  export function isRequestTimedOutError(error: unknown): boolean;
}
declare module 'shared/models/openrpc.model' {
  import type { JSONSchema7 } from 'json-schema';
  /**
   * Describes APIs available to call using JSON-RPC 2.0
   *
   * See https://github.com/open-rpc/meta-schema/releases - Release 1.14.3 aligns with OpenRPC 1.3.0.
   * https://github.com/open-rpc/meta-schema/releases/download/1.14.3/open-rpc-meta-schema.json
   *
   * We declare OpenRPC `1.3.0` because notifications (a method with no `result`) were introduced in
   * 1.3.0 — `result` was required in 1.2.6, so a document with notifications is invalid under the
   * 1.2.6 meta-schema. The OpenRPC playground (https://playground.open-rpc.org/) is still capped at
   * 1.2.6 (https://github.com/open-rpc/playground/issues/606), but it renders a 1.3.0 document fine
   * in practice; it lists notifications under the same "Methods" heading (without a results field),
   * which we mitigate by prefixing notification summaries with {@link NOTIFICATION_OPENRPC_PREFIX}.
   *
   * Note that the types from https://www.npmjs.com/package/@open-rpc/meta-schema/v/1.14.3 are not
   * very good. For example, all the properties of `Components` are of type `any` instead of the
   * specific types they should be, and they redefine types for JSON Schema. So we're using our own
   * types here instead.
   */
  export type OpenRpc = {
    openrpc: string;
    info: Info;
    servers?: Server[];
    methods: (Method | OpenRpcNotification)[];
    components?: Components;
    externalDocs?: ExternalDocumentation;
  };
  export type Components = {
    schemas?: {
      [key: string]: Schema;
    };
    contentDescriptors?: {
      [key: string]: ContentDescriptor;
    };
    examples?: {
      [key: string]: Example;
    };
    links?: {
      [key: string]: Link;
    };
    errors?: {
      [key: string]: Error;
    };
    tags?: {
      [key: string]: Tag;
    };
  };
  export type ComponentsReference = `#/components/${string}`;
  export type Contact = {
    name?: string;
    email?: string;
    url?: string;
  };
  export type ContentDescriptor = {
    name: string;
    schema: Schema;
    required?: boolean;
    summary?: string;
    description?: string;
    deprecated?: boolean;
  };
  export type Error = {
    code: number;
    message: string;
    data?: any;
  };
  export type Example = {
    name: string;
    value: any;
    summary?: string;
    description?: string;
  };
  export type ExamplePairingObject = {
    name: string;
    params: (Example | Reference)[];
    result: Example | Reference;
    description?: string;
  };
  export type ExternalDocumentation = {
    url: string;
    description?: string;
  };
  export type Info = {
    title: string;
    version: string;
    description?: string;
    termsOfService?: string;
    contact?: Contact;
    license?: License;
  };
  export type License = {
    name: string;
    url?: string;
  };
  export type Link = {
    name?: string;
    summary?: string;
    description?: string;
    method?: string;
    params?: {
      [key: string]: any;
    };
    server?: Server;
  };
  export type Method = {
    /** The canonical name for the method. The name MUST be unique within the methods array. */
    name: string;
    params: (ContentDescriptor | Reference)[];
    result: ContentDescriptor | Reference;
    /**
     * Set to `true` to mark this method as experimental — its shape may change without notice.
     * Informational only; does not affect runtime behavior. See the
     * {@link https://github.com/paranext/paranext-extension-template/wiki/Experimental-APIs | experimental APIs wiki page}.
     */
    'x-experimental'?: boolean;
    /** A short summary of what the method does. */
    summary?: string;
    /**
     * A verbose explanation of the method behavior. GitHub Flavored Markdown syntax MAY be used for
     * rich text representation.
     */
    description?: string;
    deprecated?: boolean;
    servers?: Server[];
    tags?: (Tag | Reference)[];
    /** Format the server expects the params. Defaults to 'either'. */
    paramStructure?: 'by-name' | 'by-position' | 'either';
    errors?: (Error | Reference)[];
    links?: (Link | Reference)[];
    examples?: (ExamplePairingObject | Reference)[];
    externalDocs?: ExternalDocumentation;
  };
  export type Reference = {
    $ref: ComponentsReference;
  };
  export type Server = {
    url: string;
    name?: string;
    description?: string;
    summary?: string;
    variables?: {
      [key: string]: ServerVariable;
    };
  };
  export type ServerVariable = {
    default: string;
    description?: string;
    enum?: string[];
  };
  export type Schema = JSONSchema7;
  export type Tag = {
    name: string;
    description?: string;
    externalDocs?: ExternalDocumentation;
  };
  export type MethodDocumentationWithoutName = Omit<Method, 'name'>;
  /**
   * Documentation about a single {@link Method}.
   *
   * Set `method['x-experimental']: true` to mark this method as experimental. Informational only;
   * appears in the generated OpenRPC document.
   */
  export type SingleMethodDocumentation = {
    method: MethodDocumentationWithoutName;
    components?: Components;
  };
  /**
   * An OpenRPC notification — same shape as a {@link Method}, but without `result`. Used for events /
   * one-way messages from server to client. Per the OpenRPC convention (no `result` ⇒ notification),
   * these are serialized into the same root `methods` array as Methods on the wire.
   *
   * Set `'x-experimental': true` on the notification object to mark it as experimental. Informational
   * only; appears in the generated OpenRPC document.
   */
  export type OpenRpcNotification = Omit<Method, 'result'>;
  /**
   * Documentation about a single {@link OpenRpcNotification}.
   *
   * Set `notification['x-experimental']: true` to mark this notification as experimental.
   * Informational only; appears in the generated OpenRPC document.
   */
  export type SingleNotificationDocumentation = {
    notification: Omit<OpenRpcNotification, 'name'>;
    components?: Components;
  };
  /**
   * Documentation about a network object — what it is, and OpenRPC documentation for each of its
   * methods.
   */
  export type NetworkObjectDocumentation = {
    summary?: string;
    description?: string;
    methods?: Method[];
    components?: Components;
    /**
     * Set to `true` to mark every {@link Method} registered for this network object as experimental.
     * The marker is fanned out onto each method's `'x-experimental'` field inside
     * `networkObjectService.set`.
     */
    'x-experimental'?: boolean;
  };
  /** Create an object of type {@link OpenRpc} to hold documentation for PAPI websocket methods */
  export function createEmptyOpenRpc(papiVersion: string): OpenRpc;
  /**
   * Get an empty {@link OpenRpc} method document object. Useful for populating documentation for
   * methods that didn't have their own documentation provided.
   */
  export function getEmptyMethodDocs(): MethodDocumentationWithoutName;
  /**
   * Get an empty {@link OpenRpcNotification} documentation object. Useful for surfacing events that
   * didn't have their own documentation provided so that every registered event still appears in the
   * OpenRPC document (mirroring how undocumented methods are surfaced via
   * {@link getEmptyMethodDocs}).
   */
  export function getEmptyNotificationDocs(): Omit<MethodDocumentationWithoutName, 'result'>;
  /** Prefix prepended to the `summary` and `description` of experimental methods and notifications. */
  export const EXPERIMENTAL_OPENRPC_PREFIX = '[EXPERIMENTAL] ';
  /**
   * Returns a shallow copy of an OpenRPC {@link Method} or {@link OpenRpcNotification} with
   * {@link EXPERIMENTAL_OPENRPC_PREFIX} prepended to its `summary` and `description` when the entry is
   * marked `'x-experimental'`. Both fields are always set on an experimental entry — even a missing
   * or empty summary/description becomes the bare prefix so the marker is never lost. Idempotent: an
   * entry already starting with the prefix is left unchanged. Returns the entry untouched when it is
   * not experimental.
   */
  export function withExperimentalPrefix<T extends Method | OpenRpcNotification>(entry: T): T;
  /**
   * Prefix prepended to a notification's `summary`. OpenRPC carries notifications in the same root
   * `methods` array as methods, so tooling that lists both together (e.g. the OpenRPC playground)
   * shows them under one "Methods" heading. This prefix makes notifications distinguishable at a
   * glance, the same way {@link EXPERIMENTAL_OPENRPC_PREFIX} marks experimental entries.
   */
  export const NOTIFICATION_OPENRPC_PREFIX = '(Notification) ';
  /**
   * Returns a shallow copy of an OpenRPC {@link OpenRpcNotification} with
   * {@link NOTIFICATION_OPENRPC_PREFIX} prepended to its `summary` so it is distinguishable from
   * methods in tooling that lists both together. Applied to every notification (unlike the
   * experimental prefix). Idempotent: an entry whose summary already starts with the prefix is left
   * unchanged.
   */
  export function withNotificationPrefix(entry: OpenRpcNotification): OpenRpcNotification;
}
declare module 'shared/services/shared-store.service' {
  import { ContextKeyValue, PlatformEvent } from 'platform-bible-utils';
  /**
   * Prefix of the request method every non-main process registers, suffixed with its shared store
   * process ID. The method exists exactly as long as the process is connected, so main learns which
   * process died from the disconnect event's removed method names and can release that process's
   * keys.
   *
   * @experimental This constant is unstable and may change or disappear without notice
   */
  export const SHARED_STORE_OWNER_METHOD_PREFIX = 'shared-store:owner:';
  type LamportClock = {
    counter: number;
    processId: string;
  };
  type StoreEntry = {
    value?: unknown;
    clock: LamportClock;
    deleted?: boolean;
    released?: boolean;
  };
  export type StoreChangeEvent = StoreEntry & {
    key: string;
  };
  /**
   * Event describing a change to a value in the shared store
   *
   * @experimental This type is unstable and may change or disappear without notice
   */
  export type SharedStoreChangeEvent = {
    key: string;
    value: unknown;
  };
  /**
   * Event that fires whenever any value in the shared store changes, whether the change was made in
   * this process or applied from another process. Platform-internal. Not intended for use by
   * extensions — extensions should use settings and other data providers for sharing data.
   *
   * @experimental This constant is unstable and may change or disappear without notice
   */
  export const onDidChangeSharedStore: PlatformEvent<SharedStoreChangeEvent>;
  type NetworkService = typeof import('shared/services/network.service');
  /**
   * Initialize the shared store service, setting up request handlers and event listeners. Idempotent:
   * subsequent calls return the same promise as the first call.
   *
   * @param networkService The network service module.
   * @returns A promise that resolves when the service is initialized
   */
  export function initialize(networkService: NetworkService): Promise<void>;
  /**
   * Wait for the shared store service to be ready.
   *
   * - If {@link initialize} has already been called, returns the existing in-flight promise (no timeout
   *   — we wait as long as init takes).
   * - Otherwise waits for {@link initialize} to be called, then returns the resulting promise.
   *
   * @param startTimeoutMs Time to wait for initialize() to be called before throwing. A non-positive
   *   value (the default, `0`) waits indefinitely. A positive value throws if initialize() is not
   *   called within that many milliseconds. Callers that can tolerate the absence of a ready shared
   *   store should pass a positive timeout and catch/fall back.
   * @throws If `startTimeoutMs` is positive and initialize() is not called within that window.
   */
  export function waitForInitialization(startTimeoutMs?: number): Promise<void>;
  /**
   * Reset the shared store service state for testing. This function is only exported for testing
   * purposes and should not be used in production code.
   */
  export function resetForTesting(): void;
  /**
   * Get a value from the shared store with proper typing.
   *
   * This runs synchronously and does not wait for initialization: it may return `undefined` if the
   * shared store service has not yet been populated (e.g. during the bootstrap window, before initial
   * sync completes). Use {@link getAsync} if you need to wait for a populated value. Note that even
   * after the store is populated, the returned value may not reflect the most up-to-date value, since
   * changes from other processes arrive asynchronously.
   *
   * @param key The key of the value to retrieve
   * @returns A cloned copy of the value associated with the key, or `undefined` if not found, not yet
   *   populated, or the value could not be cloned
   */
  function get<K extends SharedStoreKeys>(key: K): SharedStoreValues[K] | undefined;
  /**
   * Set a value in the shared store and notify other processes. Note that if a value with the given
   * key already exists, it can only be set again by the process that created it. This is to prevent
   * race conditions between processes setting values that don't incorporate each others' updates.
   *
   * A set refused because another process owns the key is held (the latest one per key) and applied
   * if that owner later removes the key or disconnects. Setting or removing the key from this process
   * drops the held set.
   *
   * This runs synchronously and throws if the shared store service has not started initializing (it
   * must be able to broadcast the change). Use {@link setAsync} if you need to wait for initialization
   * before setting.
   *
   * @param key The key to set
   * @param value The value to set. Note that the stored value is a cloned copy of the provided value,
   *   so changes to the original value will not affect the stored value. Also, any non-serializable
   *   data will removed from the value during the cloning process.
   */
  function set<K extends SharedStoreKeys>(key: K, value?: SharedStoreValues[K]): void;
  /**
   * Remove a value from the shared store and notify other processes of the change.
   *
   * Removing a key releases it: any process may set it afterwards, and a set another process had
   * refused while this one owned the key is applied. This holds for every shared-store caller
   * (context keys, the network request timeouts in `network.service.ts`, `dialog.service-router.ts`).
   * The .NET `SharedStore.Remove` writes a live default value (for example `null`, or `false` for a
   * bool), never a released tombstone, so release semantics do not apply to keys written from C#.
   *
   * After removal the key is treated as absent — reads return no value (a removed key is distinct
   * from a key whose value is `undefined`). The entry and its Lamport clock are retained internally
   * for conflict resolution (so the removal can win against concurrent sets and the key can be re-set
   * quickly), but they are not exposed as a value.
   *
   * This runs synchronously and throws if the shared store service has not started initializing. Use
   * {@link removeAsync} if you need to wait for initialization before removing.
   *
   * @param key The key to remove
   */
  function remove<K extends SharedStoreKeys>(key: K): void;
  /**
   * Get a value from the shared store, waiting for the shared store service to be initialized first.
   *
   * Unlike {@link get}, this waits (via {@link waitForInitialization}) until the shared store service
   * is initialized, then reads synchronously. A key with a live value returns that value — which may
   * legitimately be `undefined`. A key that is absent or has been removed has no value: with no
   * `defaultValue` argument this throws; with a `defaultValue` (which may itself be `undefined`) it
   * returns that default.
   *
   * If the shared store service is already initialized, the awaited promise is already settled, so
   * execution continues here on the next microtask without yielding to timers or other queued
   * macrotasks — effectively synchronous from the caller's perspective. Note the returned value may
   * not reflect the most up-to-date value, since changes from other processes arrive asynchronously.
   *
   * @param key The key of the value to retrieve
   * @param defaultValue Returned when the key has no value. Omit to throw instead.
   * @returns A cloned copy of the stored value, or `defaultValue` if the key has no value
   * @throws If the key has no value and no `defaultValue` was provided
   */
  function getAsync<K extends SharedStoreKeys>(key: K): Promise<SharedStoreValues[K]>;
  function getAsync<K extends SharedStoreKeys>(
    key: K,
    defaultValue: SharedStoreValues[K],
  ): Promise<SharedStoreValues[K]>;
  /**
   * Set a value in the shared store, waiting for the shared store service to be initialized first.
   *
   * Unlike {@link set}, this waits (via {@link waitForInitialization}) until the shared store service
   * has been initialized, then performs the set synchronously. See {@link set} for the per-key
   * ownership and cloning semantics.
   *
   * If the shared store service is already initialized, the awaited promise is already settled, so
   * execution continues here on the next microtask without yielding to timers or other queued
   * macrotasks — effectively synchronous from the caller's perspective.
   *
   * @param key The key to set
   * @param value The value to set
   */
  function setAsync<K extends SharedStoreKeys>(key: K, value?: SharedStoreValues[K]): Promise<void>;
  /**
   * Remove a value from the shared store, waiting for the shared store service to be initialized
   * first.
   *
   * Unlike {@link remove}, this waits (via {@link waitForInitialization}) until the shared store
   * service has been initialized, then performs the removal synchronously.
   *
   * If the shared store service is already initialized, the awaited promise is already settled, so
   * execution continues here on the next microtask without yielding to timers or other queued
   * macrotasks — effectively synchronous from the caller's perspective.
   *
   * @param key The key to remove
   */
  function removeAsync<K extends SharedStoreKeys>(key: K): Promise<void>;
  /**
   * Returns `true` once {@link initialize} has fully completed (process ID assigned, emitter ready,
   * and — outside the main process — initial store data synced). Used to distinguish "value genuinely
   * absent" from "shared store not initialized yet" for optional reads that have a sensible default.
   */
  function isInitialized(): boolean;
  /**
   * Keys for timeout lengths for network requests. Keys are dynamically constructed by adding this
   * prefix to the `requestType`.
   */
  export type RequestTimeoutSharedStoreKey = `platform.customNetworkTimeoutMs.${string}`;
  /**
   * Keys for context key values (see `context-keys.service.ts`). Keys are dynamically constructed by
   * adding this prefix to the context key name.
   *
   * @experimental This type is unstable and may change or disappear without notice
   */
  export type ContextKeySharedStoreKey = `contextKeys.${string}`;
  /**
   * Defines the keys and types of values held in key-value pairs within the shared store service.
   * Since this service is not part of the public API, the keys and types are not included in
   * `papi-shared-types.ts`. If the platform needs more key-value pairs, they should be added here.
   */
  export interface SharedStoreValues {
    [timeoutKey: RequestTimeoutSharedStoreKey]: number | undefined;
    /** @experimental This field is unstable and may change or disappear without notice */
    [contextKey: ContextKeySharedStoreKey]: ContextKeyValue | undefined;
  }
  export type SharedStoreKeys = keyof SharedStoreValues;
  /**
   * This provides an in-memory, key-value store that can be read without a network call but updates
   * automatically in the background using network events. This allows synchronous reading of shared,
   * non-persisted key-value pairs between processes. It can be thought of as a distributed key-value
   * store. It relies only on the network service, not other services like network objects or
   * settings.
   *
   * This uses {@link https://en.wikipedia.org/wiki/Lamport_timestamp | Lamport logical clocks} for
   * conflict resolution to ensure consistency across processes.
   *
   * This service is not intended to be accessed directly by extensions. It was created as a utility
   * for the platform and is not part of the public API. Extensions should use settings and other data
   * providers for sharing data.
   */
  export const sharedStoreService: {
    get: typeof get;
    set: typeof set;
    remove: typeof remove;
    getAsync: typeof getAsync;
    setAsync: typeof setAsync;
    removeAsync: typeof removeAsync;
    isInitialized: typeof isInitialized;
  };
}
declare module 'shared/models/papi-network-event-emitter.model' {
  import { PlatformEventHandler, PlatformEventEmitter } from 'platform-bible-utils';
  /**
   * Networked version of EventEmitter - accepts subscriptions to an event and runs the subscription
   * callbacks when the event is emitted. Events on NetworkEventEmitters can be emitted across
   * processes. They are coordinated between processes by their type. Use eventEmitter.event(callback)
   * to subscribe to the event. Use eventEmitter.emit(event) to run the subscriptions. Generally, this
   * EventEmitter should be private, and its event should be public. That way, the emitter is not
   * publicized, but anyone can subscribe to the event.
   *
   * WARNING: Do not use this class directly outside of NetworkService, or it will not do what you
   * expect. Use NetworkService.createNetworkEventEmitter.
   *
   * WARNING: You cannot emit events with complex types on the network.
   */
  export class PapiNetworkEventEmitter<T> extends PlatformEventEmitter<T> {
    /** Callback that sends the event to other processes on the network when it is emitted */
    private networkSubscriber;
    /** Callback that runs when the emitter is disposed - should handle unlinking from the network */
    private networkDisposer;
    /**
     * Creates a NetworkEventEmitter
     *
     * @param networkSubscriber Callback that accepts the event and emits it to other processes
     * @param networkDisposer Callback that unlinks this emitter from the network
     */
    constructor(
      /** Callback that sends the event to other processes on the network when it is emitted */
      networkSubscriber: PlatformEventHandler<T>,
      /** Callback that runs when the emitter is disposed - should handle unlinking from the network */
      networkDisposer: () => void,
    );
    emit: (event: T) => void;
    /**
     * Sends the event to the other processes and runs this process's subscriptions for it, keeping
     * each of those subscribers' failures to itself. See {@link PlatformEventEmitter.emitIsolated}.
     *
     * @param event Event data to provide to subscribed callbacks
     * @param handleSubscriberError Run with the error a subscriber threw and that subscriber's
     *   position in the subscription order. Must not throw. Only local subscribers are reported here;
     *   a failure to reach the network is reported where the network callback was supplied.
     * @experimental
     */
    emitIsolated: (
      event: T,
      handleSubscriberError: (error: unknown, subscriberIndex: number) => void,
    ) => void;
    /**
     * Runs only the subscriptions for the event that are on this process. Does not send over network
     *
     * @param event Event data to provide to subscribed callbacks
     */
    emitLocal(event: T): void;
    /**
     * Runs only the subscriptions for the event that are on this process, keeping each subscriber's
     * failure to itself. Does not send over network. See {@link PlatformEventEmitter.emitIsolated}.
     *
     * @param event Event data to provide to subscribed callbacks
     * @param handleSubscriberError Run with the error a subscriber threw and that subscriber's
     *   position in the subscription order. Must not throw.
     * @experimental
     */
    emitLocalIsolated(
      event: T,
      handleSubscriberError: (error: unknown, subscriberIndex: number) => void,
    ): void;
    dispose: () => Promise<boolean>;
  }
  export default PapiNetworkEventEmitter;
}
declare module 'shared/models/network.model' {
  /**
   * A process main can identify: `'renderer'` (the app's windows and every WebView in them),
   * `'extensionHost'` (all backend extensions), `'dotnetDataProvider'`.
   */
  export type RequestCallerProcess = 'renderer' | 'extensionHost' | 'dotnetDataProvider';
  /** Options related to calling a method over the network */
  export type NetworkMethodHandlerOptions = {
    /**
     * Custom timeout to use for callers of a method instead of the platform-wide timeout value. Set
     * to 0 to disable the timeout.
     */
    timeoutMilliseconds?: number;
    /**
     * Processes that may call this handler; main always may. When omitted, anything may call it,
     * including browser pages and local tools. A refused caller gets `MethodNotFound`.
     *
     * Names processes, not extensions: `'extensionHost'` admits every extension and `'renderer'`
     * every WebView. Ignored for request types the platform restricts itself.
     */
    allowedCallers?: readonly RequestCallerProcess[];
  };
}
declare module 'shared/models/rpc.interface' {
  import {
    ConnectionStatus,
    EventHandler,
    InternalRequestHandler,
    RequestParams,
    ServerSocketLike,
  } from 'shared/data/rpc.model';
  import {
    SingleMethodDocumentation,
    SingleNotificationDocumentation,
  } from 'shared/models/openrpc.model';
  import { SerializedRequestType } from 'shared/utils/util';
  import type {
    NetworkMethodHandlerOptions,
    RequestCallerProcess,
  } from 'shared/models/network.model';
  import { JSONRPCResponse } from 'json-rpc-2.0';
  import { PlatformEvent } from 'platform-bible-utils';
  /**
   * What a process took with it when its connection to the network went away
   *
   * @experimental
   */
  export type RpcClientDisconnectEvent = {
    /**
     * Names of the methods that were registered by the departed process and have now been removed
     * from the central registry, in registration order. Nothing has interpreted these names; a
     * subscriber that knows how a given kind of name is formed is the one that can say what died.
     */
    removedMethodNames: string[];
  };
  /**
   * Defines how to support sending requests on the network and emitting events on the network
   *
   * NOTE: In JSONRPC jargon, a "request" is made to a "method". In our code we talk about "request
   * types", but JSONRPC doesn't have the notion of a "request type". However, a "request type" is
   * really just the name of a method in JSONRPC. So "method names" and "request types" are treated as
   * the same thing. Similarly, what we call a "request handler" is the same thing as a "method" that
   * has been registered with a JSONRPC server.
   */
  export interface IRpcHandler {
    /**
     * Whether this connector is setting up or has finished setting up its connection and is ready to
     * communicate on the network
     */
    connectionStatus: ConnectionStatus;
    /**
     * Sets up the RPC handler by populating connector info, setting up event handlers, and doing one
     * of the following:
     *
     * - On clients: connecting to the server
     * - On servers: opening an endpoint for clients to connect
     *
     * An implementation that opens an endpoint MUST NOT resolve `true` until that endpoint is
     * actually accepting connections. Callers treat this resolving as permission to start processes
     * that immediately connect, and those clients may get a single attempt with no retry — so
     * reporting ready optimistically surfaces as a client that was refused, whose symptoms appear in
     * a different process entirely. See `adr-papi-websocket-hostname-bind`.
     *
     * @param localEventHandler Function that handles events from the server by accepting an eventType
     *   and an event and emitting the event locally. Used when receiving an event over the network.
     * @returns `true` once the connection is established and usable — for a server, once its endpoint
     *   is accepting connections. `false` if the connection could not be established.
     *
     *   TODO(PT-4495): implementations disagree on what they return when this handler was already
     *   connected or connecting, so a caller can neither rely on that case nor tell a benign
     *   double-connect from a real failure. PT-4495 replaces the boolean with a result type that
     *   distinguishes the three outcomes; until then, only the two states above are contractual.
     */
    connect: (localEventHandler: EventHandler) => Promise<boolean>;
    /**
     * Disconnects from the connection:
     *
     * - On clients: disconnects from the server
     * - On servers: disconnects from all clients and closes its connection endpoint
     */
    disconnect: () => Promise<void>;
    /**
     * Send a request and resolve after receiving a response
     *
     * @param requestType Type of request (or "method" in JSONRPC jargon) to call
     * @param requestParams Parameters associated with this request
     * @param skipRetry Whether to skip the retry process that will retry up to 10 times
     * @returns Promise that resolves to a JSONRPCSuccessResponse or JSONRPCErrorResponse message
     */
    request: (
      requestType: SerializedRequestType,
      requestParams: RequestParams,
      skipRetry?: boolean,
    ) => Promise<JSONRPCResponse>;
    /**
     * Sends an event to other processes. Does NOT run the local event subscriptions as they should be
     * run by NetworkEventEmitter after sending on network.
     *
     * @param eventType Unique network event type for coordinating between processes
     * @param event Event data to emit on the network
     */
    emitEventOnNetwork: EventHandler;
  }
  /**
   * Represents anything that handles the RPC protocol and allows callers to register methods that can
   * be called remotely over the network.
   *
   * NOTE: In JSONRPC jargon, a "request" is made to a "method". In our code we talk about "request
   * types", but JSONRPC doesn't have the notion of a "request type". However, a "request type" is
   * really just the name of a method in JSONRPC. So "method names" and "request types" are treated as
   * the same thing. Similarly, what we call a "request handler" is the same thing as a "method" that
   * has been registered with a JSONRPC server.
   */
  export interface IRpcMethodRegistrar extends IRpcHandler {
    /**
     * Register a method that will be called if an RPC request is made. `options.allowedCallers`
     * limits which processes may call it; see `NetworkMethodHandlerOptions.allowedCallers`.
     */
    registerMethod: (
      methodName: string,
      method: InternalRequestHandler,
      methodDocs?: SingleMethodDocumentation,
      options?: RpcMethodRegistrationOptions,
    ) => Promise<boolean>;
    /** Unregister a method so it is no longer available to RPC requests */
    unregisterMethod: (methodName: string) => Promise<boolean>;
    /**
     * Register a centrally-tracked network event with the main process. Multi-source vs single-source
     * semantics is determined by looking up the event name in `MULTI_SOURCE_EVENT_NAMES`. See
     * {@link MultiSourceNetworkEvents} for multi-source vs single-source semantics.
     *
     * Returns `true` if the registration was accepted, `false` otherwise. Used by
     * `createNetworkEventEmitterAsync`; not for direct caller use.
     */
    registerEvent: (
      eventName: string,
      documentation?: SingleNotificationDocumentation,
    ) => Promise<boolean>;
    /** Unregister a network event emitter so it is no longer tracked centrally */
    unregisterEvent: (eventName: string) => Promise<boolean>;
    /**
     * Event that fires when a process disconnects from the network, carrying the method names its
     * departure removed from the central registry.
     *
     * This is platform-internal core plumbing between the process that owns the websocket server and
     * the services that know how their own registered names are formed, not part of the `@papi/*`
     * surface.
     *
     * This is a local, in-process event: only the process that owns the connections can observe one
     * being lost, so it fires exclusively in the process holding the websocket server. Everywhere
     * else it is a real event that simply never fires.
     *
     * @experimental
     */
    onDidDisconnectClient: PlatformEvent<RpcClientDisconnectEvent>;
    /**
     * Event that fires when this process's own connection to the network is lost unexpectedly — the
     * websocket closed without the app having asked it to.
     *
     * This is platform-internal core plumbing between the process that holds a client connection and
     * the services that react to losing one, not part of the `@papi/*` surface — the same status as
     * `onDidDisconnectClient` above, which is this seam in the opposite direction.
     *
     * This is a local, in-process event. Only a process that holds a client connection can lose one,
     * so it fires exclusively on clients; in the process that owns the websocket server it is a real
     * event that simply never fires. A deliberate disconnect does not fire it: intent travels in the
     * close code, and a close the app asked for is not a loss.
     *
     * Nor does a connection that was never established. A socket that dies during the opening
     * handshake is a failed connection ATTEMPT, which `connect` reports through its own return value.
     * The renderer surfaces a failed first connect itself (`initializeNetworkReportingFailure`); the
     * extension host does not yet (PT-4495). This event is only for losing a connection that was up.
     *
     * Carries no payload. The close detail is logged where it is observed, and a subscriber's job is
     * to react to the loss rather than to classify it.
     *
     * @experimental
     */
    onDidLoseConnection: PlatformEvent<void>;
  }
  export type RegisteredRpcMethodDetails = {
    handler: IRpcHandler;
    methodDocs?: SingleMethodDocumentation;
    /** The processes the registrant allowed to call the method, if it restricted them */
    allowedCallers?: readonly RequestCallerProcess[];
  };
  /**
   * Options a process sends with a method registration. Travels as the third parameter of
   * `network:registerMethod`.
   */
  export type RpcMethodRegistrationOptions = Pick<NetworkMethodHandlerOptions, 'allowedCallers'>;
  /**
   * Minimal interface for event registries so that {@link RpcServer} can participate in event
   * registration without importing from `rpc-websocket-listener.ts` (which would create a circular
   * dependency).
   *
   * @internal
   */
  export interface IRpcEventRegistry {
    tryRegister(
      handler: unknown,
      eventName: string,
      documentation?: SingleNotificationDocumentation,
    ): boolean;
    tryUnregister(handler: unknown, eventName: string): boolean;
    /** Remove all event registrations for the given handler (e.g. when a websocket closes) */
    unregisterAll(handler: unknown): void;
  }
  /**
   * An RPC handler that can serve a client whose socket was created by the caller rather than
   * accepted from the websocket server. Only the process that owns the server (main) implements this;
   * it is how a renderer's MessagePort-backed connection joins the same registry as the websocket
   * clients.
   *
   * @experimental
   */
  export interface IRpcLocalClientAcceptor {
    /**
     * Start serving `socket` as a client of this process's RPC server.
     *
     * @param socket The server end of the client's connection
     * @param name Label for this client in log lines, in place of the incrementing websocket number
     * @throws If this handler is not currently accepting clients
     * @experimental
     */
    acceptLocalClient(socket: ServerSocketLike, name: string): void;
  }
  /**
   * An RPC handler that can close the connections of the clients its websocket server accepted. Only
   * the process that owns the server (main) implements this.
   *
   * @experimental
   */
  export interface IRpcWebSocketClientCloser {
    /**
     * Close every client connection accepted from the websocket server, telling each why. Clients
     * served through {@link IRpcLocalClientAcceptor.acceptLocalClient} are left open: whoever handed
     * their sockets over owns closing them.
     *
     * @param code WebSocket close code to send to each client
     * @param reason Human-readable reason to send to each client
     * @experimental
     */
    closeWebSocketClients(code: number, reason: string): void;
  }
}
declare module 'shared/data/papi-port.model' {
  /**
   * Wire shapes of the renderer's PAPI MessagePort transport: the IPC channels the preload uses to
   * obtain the port from main, the message the preload forwards into the page's main world, and the
   * close frame both adapters send before closing a port. Nothing here is a JSON-RPC message; the RPC
   * layer never sees these shapes.
   *
   * Kept free of imports so the preload bundle can use it without pulling in the logger or
   * `electron`.
   */
  /**
   * The PAPI part of the bridge the preload exposes on `window.electronAPI.papi`. The preload
   * declares its object against this type and the page reads the bridge through it, so both sides
   * fail to compile if either renames or reshapes a member.
   *
   * @experimental
   */
  export type PapiPortBridge = {
    /**
     * Ask main for this window's PAPI MessagePort. The reply arrives as a `window` `message` event (a
     * {@link PapiPortMainWorldMessage}), not as a return value, because a port can only travel over
     * `postMessage`.
     *
     * @experimental
     */
    requestPort(): void;
  };
  /**
   * IPC channel the preload sends on to ask main for this window's PAPI MessagePort
   *
   * @experimental
   */
  export const PAPI_PORT_REQUEST_CHANNEL = 'electronAPI:papi.requestPort';
  /**
   * IPC channel main replies on, carrying a {@link PapiPortGrant} and the port as its one transferred
   * object. Also the `type` of the message the preload forwards into the main world.
   *
   * @experimental
   */
  export const PAPI_PORT_CHANNEL = 'electronAPI:papi.port';
  /**
   * IPC channel main replies on when it cannot hand out a port, carrying a {@link PapiPortError}. Also
   * the `type` of the message the preload forwards into the main world.
   *
   * @experimental
   */
  export const PAPI_PORT_ERROR_CHANNEL = 'electronAPI:papi.portError';
  /**
   * What main says alongside the port it grants
   *
   * @experimental
   */
  export type PapiPortGrant = {
    /**
     * Platform id of the window the port was granted to, for the renderer's log lines
     *
     * @experimental
     */
    windowId: string;
  };
  /**
   * Why main declined to grant a port
   *
   * @experimental
   */
  export type PapiPortError = {
    /** @experimental */
    reason: string;
  };
  /**
   * Message the preload posts into the page's main world: either the port (in the event's `ports`)
   * with its grant, or the error
   *
   * @experimental
   */
  export type PapiPortMainWorldMessage =
    | ({
        type: typeof PAPI_PORT_CHANNEL;
      } & PapiPortGrant)
    | ({
        type: typeof PAPI_PORT_ERROR_CHANNEL;
      } & PapiPortError);
  /**
   * Whether `data` from a `window` `message` event is a {@link PapiPortMainWorldMessage}. Anything can
   * land on `window.postMessage`, so a shape check is the only filter.
   *
   * @experimental
   */
  export function isPapiPortMainWorldMessage(data: unknown): data is PapiPortMainWorldMessage;
  /**
   * `type` of the in-band close frame. A MessagePort's own `close` event carries no code, so the side
   * that closes on purpose posts this first; the other side then reports the close with the code and
   * reason given here, and treats a port close that arrives with no frame as 1006 (the connection
   * died).
   *
   * @experimental
   */
  export const PAPI_PORT_CLOSE_FRAME_TYPE = 'papi:close';
  /**
   * Reason a port adapter reports when its port closes with no close frame first, alongside code 1006
   *
   * @experimental
   */
  export const PORT_CLOSED_WITHOUT_FRAME_REASON = 'port closed without a close frame';
  /**
   * The in-band close frame. Distinguishable from every JSON-RPC payload, which is a string.
   *
   * @experimental
   */
  export type PapiPortCloseFrame = {
    /** @experimental */
    type: typeof PAPI_PORT_CLOSE_FRAME_TYPE;
    /**
     * A WebSocket close code, so both ends keep using `isCleanCloseCode` unchanged
     *
     * @experimental
     */
    code: number;
    /** @experimental */
    reason: string;
  };
  /**
   * Build the close frame a port adapter posts before closing its port on purpose
   *
   * @experimental
   */
  export function createPapiPortCloseFrame(code: number, reason: string): PapiPortCloseFrame;
  /**
   * Whether a message received over a PAPI port is a {@link PapiPortCloseFrame}
   *
   * @experimental
   */
  export function isPapiPortCloseFrame(data: unknown): data is PapiPortCloseFrame;
  /**
   * The close event a port adapter hands to the RPC layer. Only the fields
   * `describeWebSocketCloseEvent`, `isCleanCloseEvent` and `RpcWebSocketListener.onClientDisconnect`
   * read; a real `CloseEvent` cannot be constructed in every environment the adapters run in, and the
   * RPC layer reads these properties reflectively.
   *
   * @experimental
   */
  export type SyntheticCloseEvent = {
    /** @experimental */
    type: 'close';
    /** @experimental */
    target: unknown;
    /** @experimental */
    code: number;
    /** @experimental */
    reason: string;
    /** @experimental */
    wasClean: boolean;
  };
  /**
   * Build the close event a port adapter dispatches to its `close` listeners
   *
   * @experimental
   */
  export function createSyntheticCloseEvent(
    target: unknown,
    code: number,
    reason: string,
    wasClean: boolean,
  ): SyntheticCloseEvent;
}
declare module 'client/services/web-socket.interface' {
  /**
   * Interface that defines the webSocket functionality the extension host and the renderer must
   * implement. Used by WebSocketFactory to supply the right kind of WebSocket to
   * ClientNetworkConnector. For now, we are just using the browser WebSocket type. We may need
   * specific functionality that don't line up between the ws library's implementation and the browser
   * implementation. We can adjust as needed at that point.
   */
  export type IWebSocket = WebSocket;
}
declare module 'shared/data/request-access.data' {
  import type { RequestCallerProcess } from 'shared/models/network.model';
  /**
   * Which process a PAPI connection belongs to, as main determined it when it accepted the
   * connection. `'main'` is main's own in-process calls; `'unidentified'` is a WebSocket client that
   * presented no launch secret.
   */
  export type ConnectionIdentity = 'main' | RequestCallerProcess | 'unidentified';
  /** Who may call and who may register a restricted request type */
  export type RequestAccessRule = Readonly<{
    /** Processes allowed to call the request type. Main is always allowed as well. */
    callers: readonly RequestCallerProcess[];
    /** The only identity allowed to register a handler for the request type */
    registrant: Exclude<ConnectionIdentity, 'unidentified'>;
  }>;
  /**
   * Gets the rule restricting a request type, if any.
   *
   * @param requestType Serialized request type, e.g. `command:platform.getLogFileContent`
   * @returns The frozen rule, or `undefined` when the request type is not restricted
   */
  export function getRequestAccessRule(requestType: string): RequestAccessRule | undefined;
  /**
   * Whether a connection may register a handler for a request type. Anyone may register a request
   * type with no rule; a restricted one only by its registrant.
   */
  export function isRegistrationAllowed(
    requestType: string,
    registrant: ConnectionIdentity,
  ): boolean;
  /**
   * Whether a connection may call a request type. Main may always call. A request type with a rule
   * follows the rule, whatever the registrant declared; otherwise the registrant's `allowedCallers`
   * applies when it declared one.
   *
   * @param requestType Serialized request type
   * @param caller Identity of the calling connection
   * @param registrantAllowedCallers The `allowedCallers` the registering process declared, if any
   */
  export function isCallAllowed(
    requestType: string,
    caller: ConnectionIdentity,
    registrantAllowedCallers?: readonly RequestCallerProcess[],
  ): boolean;
  /**
   * The error message a refused request is answered with. It says the request type is not available
   * rather than that it is forbidden, and is sent with `MethodNotFound`.
   */
  export function getRefusedRequestMessage(requestType: string): string;
  /**
   * Validates an `allowedCallers` value that arrived from another process.
   *
   * @param value The value to validate
   * @returns `undefined` when `value` is `undefined`, otherwise a copy of the validated array
   * @throws When `value` is anything but an array of {@link RequestCallerProcess}
   */
  export function parseAllowedCallers(value: unknown): RequestCallerProcess[] | undefined;
}
declare module 'client/services/launch-secrets' {
  import type { ConnectionIdentity } from 'shared/data/request-access.data';
  import type { LaunchSecrets } from 'shared/data/rpc.model';
  /** Keeps the secrets main handed this process until the connection to main takes them */
  export function setLaunchSecrets(secrets: LaunchSecrets): void;
  /**
   * Makes the connection to main wait until secrets on their way have arrived, so a PAPI call made
   * before then cannot connect unidentified
   */
  export function setLaunchSecretsArrival(arrival: Promise<void>): void;
  /** Resolves once secrets on their way have arrived; at once when none are expected */
  export function waitForLaunchSecretsArrival(): Promise<void>;
  /**
   * Returns the secrets once, then forgets them, so nothing that runs after the connection is made
   * can read them.
   */
  export function takeLaunchSecrets(): LaunchSecrets | undefined;
  /**
   * Which process main knows this one as. `'unidentified'` until a connection has proven itself: for
   * the extension host, a handshake whose reply carried the right server secret.
   */
  export function getLocalConnectionIdentity(): ConnectionIdentity;
  /** Records which process main knows this one as, once the connection has proven it */
  export function markLocalConnectionIdentified(identity: ConnectionIdentity): void;
}
declare module 'shared/data/papi-port-close-handshake' {
  import { PapiPortCloseFrame, SyntheticCloseEvent } from 'shared/data/papi-port.model';
  /**
   * What an adapter hands the handshake: its own port primitives, and what to do once closed
   *
   * @experimental
   */
  export type PortCloseHandshakeHooks = {
    /**
     * Post a close frame on the port. May throw; the close still completes.
     *
     * @experimental
     */
    postFrame(frame: PapiPortCloseFrame): void;
    /**
     * Close the port
     *
     * @experimental
     */
    closePort(): void;
    /**
     * Called exactly once, when the connection is closed for whatever reason: detach from the port,
     * record the closed state, and dispatch `event` to the adapter's close listeners
     *
     * @experimental
     */
    onClosed(event: SyntheticCloseEvent): void;
  };
  /**
   * One connection's close handshake. Records the close exactly once, whichever side or event caused
   * it.
   *
   * @experimental
   */
  export type PortCloseHandshake = {
    /**
     * Whether the connection has closed. Once true, nothing more is reported.
     *
     * @experimental
     */
    readonly isClosed: boolean;
    /**
     * Close on purpose: post a close frame, report the close, then close the port. A no-op once
     * closed.
     *
     * @param code WebSocket close code. Defaults to 1000.
     * @param reason Human-readable reason. Defaults to empty.
     * @experimental
     */
    close(code?: number, reason?: string): void;
    /**
     * Offer a message that arrived on the port. A close frame is reported as the peer's close and the
     * port is closed; anything arriving once closed is dropped.
     *
     * @param data The message's `data`
     * @returns `true` when the message was consumed here, `false` when it is for the adapter to
     *   deliver
     * @experimental
     */
    handleIncoming(data: unknown): boolean;
    /**
     * The port's own `close` event arrived. Reported as 1006 unless the handshake already finished.
     *
     * @experimental
     */
    handlePortClosed(): void;
  };
  /**
   * Create the close handshake for one connection
   *
   * @param target The adapter, reported as the close event's `target`
   * @param hooks The adapter's port primitives and close handling
   * @experimental
   */
  export function createPortCloseHandshake(
    target: unknown,
    hooks: PortCloseHandshakeHooks,
  ): PortCloseHandshake;
}
declare module 'renderer/services/message-port-web-socket' {
  /**
   * The surface of a DOM `MessagePort` this adapter uses. Node's `worker_threads` `MessagePort`
   * satisfies it too, which is what the in-process tests use.
   *
   * @experimental
   */
  export type MessagePortLike = {
    /** @experimental */
    addEventListener(type: 'message', listener: (ev: { data: unknown }) => void): void;
    /** @experimental */
    addEventListener(type: 'close', listener: () => void): void;
    /** @experimental */
    removeEventListener(type: 'message', listener: (ev: { data: unknown }) => void): void;
    /** @experimental */
    removeEventListener(type: 'close', listener: () => void): void;
    /** @experimental */
    postMessage(message: unknown): void;
    /** @experimental */
    start(): void;
    /** @experimental */
    close(): void;
  };
  /**
   * How the adapter obtains its port. Calls exactly one of the handlers, once. The Electron
   * implementation asks main through the preload; tests hand a port over directly.
   *
   * @experimental
   */
  export type PapiPortProvider = (handlers: {
    onPort: (port: MessagePortLike, windowId: string) => void;
    onError: (reason: string) => void;
  }) => void;
  type SocketEventName = keyof WebSocketEventMap;
  /**
   * A `WebSocket` whose wire is an Electron `MessagePort` to the main process instead of a TCP
   * socket. Chromium closes every TCP client socket when the OS suspends; a MessagePort is a Mojo
   * pipe, which observes no power events, so the connection survives sleep.
   *
   * Isomorphic with the DOM `WebSocket` for everything `RpcClient` uses: `readyState`, `url`, `send`,
   * `close`, and the `open`/`message`/`error`/`close` events. A port has no close code, so intent
   * travels in a close frame: `close(code, reason)` posts one before closing the port, a frame from
   * main is reported as main's close, and a port that closes with no frame is 1006 with `wasClean:
   * false`, the same shape a websocket that died produces. `pagehide` closes with 1001 so a reload or
   * window close reads as clean on main.
   *
   * Keeps the first port it is handed and ignores any other: the bridge that hands ports out is
   * reachable from same-origin web views, and a page has exactly one connection.
   *
   * @experimental
   */
  export class MessagePortWebSocket implements WebSocket {
    /** @experimental */
    readonly CONNECTING: 0;
    /** @experimental */
    readonly OPEN: 1;
    /** @experimental */
    readonly CLOSING: 2;
    /** @experimental */
    readonly CLOSED: 3;
    /** @experimental */
    readyState: number;
    /** @experimental */
    url: string;
    /** @experimental */
    readonly bufferedAmount = 0;
    /** @experimental */
    readonly extensions = '';
    /** @experimental */
    readonly protocol = '';
    /** @experimental */
    binaryType: BinaryType;
    /** @experimental */
    onopen: ((this: WebSocket, ev: Event) => unknown) | null;
    /** @experimental */
    onmessage: ((this: WebSocket, ev: MessageEvent) => unknown) | null;
    /** @experimental */
    onerror: ((this: WebSocket, ev: Event) => unknown) | null;
    /** @experimental */
    onclose: ((this: WebSocket, ev: CloseEvent) => unknown) | null;
    private port;
    private readonly handshake;
    private readonly listeners;
    /**
     * @param provider How to obtain the port
     * @param options `addPageHideListener` defaults to true; tests that share one jsdom window pass
     *   false so sockets do not pile listeners onto it
     * @experimental
     */
    constructor(
      provider: PapiPortProvider,
      options?: {
        addPageHideListener?: boolean;
      },
    );
    /** @experimental */
    send(data: string | ArrayBufferLike | Blob | ArrayBufferView): void;
    /** @experimental */
    close(code?: number, reason?: string): void;
    /** @experimental */
    addEventListener<K extends SocketEventName>(
      type: K,
      listener: (this: WebSocket, ev: WebSocketEventMap[K]) => unknown,
    ): void;
    /** @experimental */
    removeEventListener<K extends SocketEventName>(
      type: K,
      listener: (this: WebSocket, ev: WebSocketEventMap[K]) => unknown,
    ): void;
    /** @experimental */
    dispatchEvent(event: Event): boolean;
    private acceptPort;
    private failToOpen;
    private onPortMessage;
    private onPortClose;
    /** Detach from the port and tell close listeners; the handshake calls this exactly once */
    private onClosed;
    private emit;
  }
  export default MessagePortWebSocket;
}
declare module 'renderer/services/electron-papi-port-provider' {
  import type { PapiPortProvider } from 'renderer/services/message-port-web-socket';
  /**
   * Obtains this page's PAPI MessagePort from main through the preload's bridge.
   *
   * Installs its `message` listener BEFORE sending the request, so the reply cannot land before
   * anyone is listening; that ordering is what lets this skip the `onload` handshake Electron's
   * documented pattern needs. Accepts only a message posted by this window itself (the preload posts
   * from the top window; a web view is a different `source`) that carries a port, reports the first
   * outcome, and then stops listening, so nothing that arrives later can be mistaken for the port.
   *
   * @param win The window whose bridge to use. Defaults to the global `window`.
   * @experimental
   */
  export function createElectronPapiPortProvider(win?: Window): PapiPortProvider;
}
declare module 'renderer/services/renderer-web-socket.service' {
  /**
   * Runs `initialize`, then blocks web views from the PAPI network whether it resolved or rejected,
   * so a renderer that failed to connect does not keep running with extension sandboxing off.
   *
   * The block cannot run before `initialize` settles: without an Electron bridge, the renderer's own
   * connection to main is a `PapiRendererWebSocket` to the PAPI port (see `web-socket.factory.ts`).
   * Until it settles (at most about 10 s, the connect timeout) web views are not blocked; none can
   * exist yet, because the web view service starts only after this call in `index.tsx`.
   *
   * @param initialize Starts the renderer's network service
   * @throws Whatever `initialize` threw or rejected with, after blocking
   */
  export function initializeNetworkThenBlockPapiWebSockets(
    initialize: () => Promise<void>,
  ): Promise<void>;
  /** This wraps the browser's WebSocket implementation to provide
   * better control over internet access. It is isomorphic with the standard WebSocket, so it should
   * act as a drop-in replacement.
   *
   * Note that the Node WebSocket implementation is different and not wrapped here.
   */
  export class PapiRendererWebSocket implements WebSocket {
    static readonly CONNECTING = 0;
    static readonly OPEN = 1;
    static readonly CLOSING = 2;
    static readonly CLOSED = 3;
    readonly CONNECTING: 0;
    readonly OPEN: 1;
    readonly CLOSING: 2;
    readonly CLOSED: 3;
    addEventListener: <K extends keyof WebSocketEventMap>(
      type: K,
      listener: (this: WebSocket, ev: WebSocketEventMap[K]) => any,
      options?: boolean | AddEventListenerOptions,
    ) => void;
    binaryType: BinaryType;
    bufferedAmount: number;
    close: (code?: number, reason?: string) => void;
    dispatchEvent: (event: Event) => boolean;
    extensions: string;
    onclose: ((this: WebSocket, ev: CloseEvent) => any) | null;
    onerror: ((this: WebSocket, ev: Event) => any) | null;
    onmessage: ((this: WebSocket, ev: MessageEvent) => any) | null;
    onopen: ((this: WebSocket, ev: Event) => any) | null;
    protocol: string;
    readyState: number;
    removeEventListener: <K extends keyof WebSocketEventMap>(
      type: K,
      listener: (this: WebSocket, ev: WebSocketEventMap[K]) => any,
      options?: boolean | EventListenerOptions,
    ) => void;
    send: (data: string | ArrayBufferLike | Blob | ArrayBufferView) => void;
    url: string;
    constructor(url: string | URL, protocols?: string | string[]);
    /**
     * Sockets this class returns are native `WebSocket` instances, so `socket instanceof WebSocket`
     * keeps working for code that sees this class as its `WebSocket`
     */
    static [Symbol.hasInstance](instance: unknown): boolean;
  }
  /**
   * Puts `PapiRendererWebSocket` in place of the native `WebSocket` on `target` (the top window), and
   * makes it the `constructor` of every native socket, so a same-origin web view that borrows the
   * constructor through `window.top` or through a socket it was handed gets the PAPI-port check too.
   *
   * This is defence in depth that gives a clear `Invalid URL` error: a fresh iframe in the top
   * document still gets its own native `WebSocket`, so the main process's `onBeforeRequest` block
   * (`papi-port-request-block.util.ts`) is what actually closes the port.
   *
   * @param target The window whose `WebSocket` to replace
   */
  export function replaceTopWindowWebSocket(target: { WebSocket: unknown }): void;
  export default PapiRendererWebSocket;
}
declare module 'node/utils/crypto-util' {
  export function createUuid(): string;
  /**
   * Create a cryptographically secure nonce that is at least 128 bits long. See nonce spec at
   * https://w3c.github.io/webappsec-csp/#security-nonces
   *
   * @param encoding: "base64url" (HTML safe, shorter string) or "hex" (longer string) From
   *   https://base64.guru/standards/base64url, the purpose of this encoding is "the ability to use
   *   the encoding result as filename or URL address"
   * @param numberOfBytes: Number of bytes the resulting nonce should contain
   * @returns Cryptographically secure, pseudo-randomly generated value encoded as a string
   */
  export function createNonce(encoding: 'base64url' | 'hex', numberOfBytes?: number): string;
  /**
   * Calculates the hash of a given data buffer
   *
   * @param hashAlgorithm Name of the hash algorithm to use, such as "sha512"
   * @param encodingType String encoding to use for returning the binary hash value that is calculated
   * @param buffer Raw data to be fed into the hash algorithm
   * @returns String encoded value of the digest (https://csrc.nist.gov/glossary/term/hash_digest)
   */
  export function generateHashFromBuffer(
    hashAlgorithm: string,
    encodingType: 'base64' | 'base64url' | 'hex' | 'binary',
    buffer: Buffer,
  ): string;
  /**
   * SHA-256 digest of a string's UTF-8 bytes. Two digests are the same length whatever the inputs, so
   * they can be compared with `crypto.timingSafeEqual`.
   */
  export function sha256Digest(value: string): Buffer;
}
declare module 'extension-host/services/extension-host-web-socket.model' {
  import WebSocket from 'ws';
  import { LaunchSecrets } from 'shared/data/rpc.model';
  /**
   * Opens the extension host's connection to main presenting its launch secret. The connection only
   * opens if main's handshake reply carries the matching server secret, proving it is the main that
   * launched this process; otherwise it is closed before it opens.
   *
   * @param url Address of main's PAPI WebSocket
   * @param secrets The secrets main handed this process. Not kept after the handshake.
   */
  export function createIdentifiedWebSocket(url: string, secrets: LaunchSecrets): WebSocket;
  /**
   * Extension-host client uses ws as its WebSocket client, but the renderer can't use it. So we need
   * to exclude it from the renderer webpack bundle like this.
   */
  export default WebSocket;
}
declare module 'client/services/web-socket.factory' {
  import { IWebSocket } from 'client/services/web-socket.interface';
  /**
   * Creates a WebSocket for the renderer or extension host depending on where you're running
   *
   * @returns WebSocket
   */
  export const createWebSocket: (url: string) => Promise<IWebSocket>;
}
declare module 'client/services/rpc-client' {
  import { JSONRPCResponse } from 'json-rpc-2.0';
  import {
    IRpcMethodRegistrar,
    RpcClientDisconnectEvent,
    RpcMethodRegistrationOptions,
  } from 'shared/models/rpc.interface';
  import {
    ConnectionStatus,
    EventHandler,
    InternalRequestHandler,
    RequestParams,
  } from 'shared/data/rpc.model';
  import { PlatformEvent } from 'platform-bible-utils';
  import { SerializedRequestType } from 'shared/utils/util';
  import {
    SingleMethodDocumentation,
    SingleNotificationDocumentation,
  } from 'shared/models/openrpc.model';
  /**
   * Manages the JSON-RPC protocol on the client end of a websocket that connects to main
   *
   * Created by any process that connects to the websocket server owned by main
   */
  export class RpcClient implements IRpcMethodRegistrar {
    connectionStatus: ConnectionStatus;
    /**
     * Never fires here. Only the process that owns the websocket server sees a connection being lost;
     * this end of the seam exists so shared code can subscribe in any process without asking which
     * one it is running in.
     *
     * @experimental
     */
    readonly onDidDisconnectClient: PlatformEvent<RpcClientDisconnectEvent>;
    /**
     * Fires when this client's established websocket closes without the app having asked it to. A
     * socket that dies before it ever opened is a failed connection attempt rather than a loss, and
     * is silent here. See {@link IRpcMethodRegistrar.onDidLoseConnection}.
     *
     * @experimental
     */
    readonly onDidLoseConnection: PlatformEvent<void>;
    /**
     * Whether {@link onWebSocketClose} has already run for the current socket.
     *
     * A closed socket's listener is already removed, but a caller holding a stale reference to the
     * bound handler could still invoke it directly; this makes a second call a no-op rather than
     * double-logging and re-running teardown. Deliberately its own field rather than a read of
     * `connectionStatus`, which is public and mutable: keyed off that, the natural future edit of
     * setting `Disconnected` in `disconnect()` would skip teardown for the close that follows and
     * permanently leak everything the socket had registered.
     */
    private hasCompletedTeardown;
    private ws;
    private requestId;
    /** Refers to the current process that created this object (i.e., not main) */
    private readonly jsonRpcServer;
    /** The `allowedCallers` each method registered in this process was registered with */
    private readonly allowedCallersByLocalMethodName;
    /** Refers to main */
    private readonly jsonRpcClient;
    private readonly jsonRpcClientServer;
    private readonly connectionMutex;
    private readonly registrationMutexMap;
    private readonly connectionComplete;
    private readonly clientDisconnectEmitter;
    private readonly connectionLostEmitter;
    /**
     * Label identifying this process in connection log lines, so multi-window logs stay readable.
     *
     * The logger already prefixes every line with a per-process-type tag (`[rend]`/`[exth]`), so
     * `peerName` alone (e.g. plain `'renderer'`) would add nothing. Each `BrowserWindow` is its own
     * renderer process, so two windows would otherwise emit identical lines; a per-instance
     * discriminator is appended so they can be told apart.
     */
    private readonly peerName;
    constructor(peerName?: string);
    private static handleError;
    /**
     * A discriminator distinguishing this client from another of the same type, for the `peerName`
     * label.
     *
     * Prefers `globalThis.windowId`, the id main assigns each `BrowserWindow` and passes in by query
     * parameter, because it is the only one of the three that is STABLE: it survives a reload, so
     * "the same window reconnected" reads differently from "a second window appeared". The renderer
     * has no access to `process` (see `identifyCaller` in `logger.utils.ts`), so a pid would never be
     * reached there anyway; it is kept for the extension host, which has a pid and no window. The
     * random id is a last resort so the label never reads `undefined`; being per-instance, it cannot
     * be correlated across a reload.
     */
    private static getPeerDiscriminator;
    connect(localEventHandler: EventHandler): Promise<boolean>;
    disconnect(): Promise<void>;
    request(
      requestType: SerializedRequestType,
      requestParams: RequestParams,
    ): Promise<JSONRPCResponse>;
    emitEventOnNetwork<T>(eventType: string, event: T): void;
    registerMethod(
      methodName: string,
      method: InternalRequestHandler,
      methodDocs?: SingleMethodDocumentation,
      options?: RpcMethodRegistrationOptions,
    ): Promise<boolean>;
    unregisterMethod(methodName: string): Promise<boolean>;
    registerEvent(
      eventName: string,
      documentation?: SingleNotificationDocumentation,
    ): Promise<boolean>;
    unregisterEvent(eventName: string): Promise<boolean>;
    private createNextRequestId;
    private addEventListenersToWebSocket;
    private removeEventListenersFromWebSocket;
    /**
     * Tell main which peer owns this socket. Main labels sockets with an incrementing id that appears
     * nowhere in this process's logs, so without this a close line on each end cannot be joined to
     * the other.
     *
     * Deliberately not awaited: this is diagnostic metadata, so neither a slow response nor a peer
     * that does not implement the method may delay or fail a connection that is already up.
     */
    private announcePeerToServer;
    /**
     * An error event is usually the FIRST symptom of a socket going bad, so it needs the peer label
     * as much as the close line does — in the renderer the event carries no detail at all by
     * specification, leaving the peer as the only thing separating one window's error from another's.
     * An instance method (bound by `bindClassMethods`) rather than a static one for that reason.
     */
    private onError;
    /**
     * Reports a failure to whichever connection attempt is still waiting, if any.
     *
     * An `AsyncVariable` is single-use and freezes once settled, so this is a no-op after the attempt
     * has already succeeded or failed. That is what makes it safe to call from both the `error` and
     * the `close` handler, since a refused socket fires both.
     */
    private failConnectionAttempt;
    private onWebSocketOpen;
    private onWebSocketClose;
    private onMessageReceivedByWebSocket;
  }
  export default RpcClient;
}
declare module 'main/services/rpc-server' {
  import { JSONRPCResponse } from 'json-rpc-2.0';
  import {
    IRpcEventRegistry,
    IRpcHandler,
    RegisteredRpcMethodDetails,
  } from 'shared/models/rpc.interface';
  import { ConnectionStatus, RequestParams, ServerSocketLike } from 'shared/data/rpc.model';
  import { SerializedRequestType } from 'shared/utils/util';
  import {
    SingleMethodDocumentation,
    SingleNotificationDocumentation,
  } from 'shared/models/openrpc.model';
  import { ConnectionIdentity } from 'shared/data/request-access.data';
  /**
   * Tell socket-close severity how to ask whether the app is shutting down.
   *
   * Called once by the process that owns the answer, before the network starts. See
   * {@link isAppShuttingDown} for why this is wired in rather than imported.
   *
   * @param signal Returns whether the app is currently coming down
   */
  export function setAppShutdownSignal(signal: () => boolean): void;
  type PropagateEventMethod = <T>(source: RpcServer, eventType: string, event: T) => void;
  /** Called by an RpcServer with the method names its client's departure removed from the registry */
  type AnnounceClientDisconnectMethod = (removedMethodNames: string[]) => void;
  /**
   * Manages the JSON-RPC protocol on the server end of a websocket owned by main. This class is not
   * intended to be instantiated by anything other than RpcWebSocketListener.
   *
   * Created by RpcWebSocketListener when a client connects to the web socket server. There is one
   * RpcServer object per client that connects to the web socket server.
   */
  export class RpcServer implements IRpcHandler {
    connectionStatus: ConnectionStatus;
    /** Which process is on the other end of this connection, as main determined when accepting it */
    readonly identity: ConnectionIdentity;
    /**
     * Whether {@link onWebSocketClose} has already run for the current socket.
     *
     * A closed socket's listener is already removed, but a caller holding a stale reference to the
     * bound handler could still invoke it directly; this makes a second call a no-op rather than
     * double-logging and re-running teardown. Deliberately its own field rather than a read of
     * `connectionStatus`, which is public and mutable: keyed off that, the natural future edit of
     * setting `Disconnected` in `disconnect()` would skip teardown for the close that follows and
     * permanently leak everything the socket had registered.
     */
    private hasCompletedTeardown;
    private ws;
    private requestId;
    /** Only used for logging to differentiate from other RpcServer objects */
    private readonly name;
    /**
     * How the peer on the other end of this socket labels itself in its own logs, once it has said so
     * (see {@link ANNOUNCE_PEER}). Undefined until then, and for a peer that never announces — the
     * .NET data provider does not.
     */
    private peerName;
    /** Refers to the main process */
    private readonly jsonRpcServer;
    /** Refers to any process that connected to main over the websocket */
    private readonly jsonRpcClient;
    private readonly rpcMethodDetailsByMethodName;
    private readonly rpcEventDetailsByEventName;
    /** Called by an RpcServer when all other RpcServers should emit an event over the network */
    private readonly propagateEventMethod;
    /** Called by an RpcServer once its client's methods have been removed from the registry */
    private readonly announceClientDisconnectMethod;
    /**
     * @param identity Which process is on the other end, as main determined when accepting the
     *   connection. Defaults to `'unidentified'`, so a connection nobody vouched for gets no more
     *   than an unknown client.
     */
    constructor(
      name: string,
      webSocket: ServerSocketLike,
      propagateEventMethod: PropagateEventMethod,
      rpcMethodDetailsByMethodName: Map<string, RegisteredRpcMethodDetails>,
      rpcEventDetailsByEventName: IRpcEventRegistry,
      announceClientDisconnectMethod: AnnounceClientDisconnectMethod,
      identity?: ConnectionIdentity,
    );
    connect(): Promise<boolean>;
    disconnect(): Promise<void>;
    request(
      requestType: SerializedRequestType,
      requestParams: RequestParams,
      skipRetry?: boolean,
    ): Promise<JSONRPCResponse>;
    emitEventOnNetwork<T>(eventType: string, event: T): void;
    registerRemoteMethod(
      methodName: string,
      methodDocs?: SingleMethodDocumentation,
      options?: unknown,
    ): boolean;
    unregisterRemoteMethod(methodName: string): boolean;
    registerRemoteEvent(
      eventName: string,
      documentation?: SingleNotificationDocumentation,
    ): boolean;
    unregisterRemoteEvent(eventName: string): boolean;
    /**
     * Record how the peer on the other end labels itself, so this socket's log lines can be joined to
     * that process's own. Called remotely by a connecting client; see {@link ANNOUNCE_PEER}.
     *
     * A socket gets to say this once. Accepting later announcements would let a peer relabel itself
     * mid-session — so log lines already attributed to one name could be continued under another —
     * and would let it re-log this line as often as it liked.
     *
     * @param peerName The peer's label for itself
     * @returns Whether a usable label was recorded
     */
    setPeerName(peerName: string): boolean;
    private createNextRequestId;
    private addMethodToRpcServer;
    private handleError;
    /**
     * How to name this socket in a log line: main's own incrementing id, plus the peer's self-applied
     * label once it has announced one. Both halves are needed — the id is what main's other lines
     * use, and the label is the only thing that ties a line here to the same disconnect as reported
     * by the process that owns the other end.
     */
    private describePeer;
    private addEventListenersToWebSocket;
    private removeEventListenersFromWebSocket;
    private onWebSocketClose;
    private onWebSocketError;
    private onMessageReceivedByWebSocket;
    private processMessage;
  }
  export default RpcServer;
}
declare module 'main/services/launch-secrets.service' {
  import type { LaunchSecrets } from 'shared/data/rpc.model';
  import type { RequestCallerProcess } from 'shared/models/network.model';
  /**
   * The child processes main launches and identifies by a launch secret. Each presents its client
   * secret in its PAPI WebSocket handshake and checks main's reply for its server secret.
   */
  export type LaunchedIdentity = Exclude<RequestCallerProcess, 'renderer'>;
  /** What a presented client secret tells main about the connection that presented it */
  export type IdentifiedLaunch = {
    identity: LaunchedIdentity;
    serverSecret: string;
    launchId: number;
  };
  /**
   * Creates new secrets for a child about to be launched. Replaces any secrets issued earlier for the
   * identity, so a connection can no longer be made with those.
   *
   * Never log the returned secrets or put them on a command line or in main's own environment.
   */
  export function issueLaunchSecrets(identity: LaunchedIdentity): LaunchSecrets;
  /**
   * Finds which launched child a presented client secret belongs to. Compares digests in constant
   * time, so a malformed value of any length is simply not found.
   *
   * @param presented The client secret a connection presented
   * @returns The identity, the server secret to return to it, and a number that changes each time
   *   secrets are issued for the identity; `undefined` when the secret matches no current launch
   */
  export function identifyClientSecret(presented: string): IdentifiedLaunch | undefined;
  /** Forgets the secrets issued for an identity, e.g. when its process has exited */
  export function revokeLaunchSecrets(identity: LaunchedIdentity): void;
}
declare module 'shared/data/network-event-names' {
  /**
   * Source of truth for which event names use multi-source semantics at the central registry. Must
   * stay in sync with `MultiSourceNetworkEvents` (the public events) plus the platform-internal
   * multi-source events — the test `network.service.shared-events.test.ts` checks the contents.
   *
   * Add entries to {@link PUBLIC_MULTI_SOURCE_EVENT_NAMES} when adding a new public multi-source event
   * to `MultiSourceNetworkEvents`, or to {@link INTERNAL_MULTI_SOURCE_EVENT_NAMES} for a new internal
   * one.
   */
  export const MULTI_SOURCE_EVENT_NAMES: ReadonlySet<string>;
}
declare module 'main/services/rpc-event-registry' {
  import { SingleNotificationDocumentation } from 'shared/models/openrpc.model';
  interface EventRegistrant {
    handler: unknown;
    documentation?: SingleNotificationDocumentation;
  }
  /**
   * Tracks registered network event emitters, enforcing shared vs. exclusive ownership policy.
   *
   * @internal Exported for unit-testing only; not part of the public API.
   */
  export class RpcEventRegistry {
    private byName;
    /**
     * Try to register an event. Returns `true` if accepted, `false` if rejected.
     *
     * - Name in `MULTI_SOURCE_EVENT_NAMES` (multi-source): multiple handlers may register; same handler
     *   twice rejected.
     * - Name not in `MULTI_SOURCE_EVENT_NAMES` (single-source): first registrant wins; any subsequent
     *   registration from any handler is rejected.
     */
    tryRegister(
      handler: unknown,
      eventName: string,
      documentation?: SingleNotificationDocumentation,
    ): boolean;
    /**
     * Classify an attempt to announce (emit) an event on the network against the registry. Used to
     * warn about misuse without blocking the announcement.
     *
     * - `'ok'` — the announcement is valid: the event is multi-source (any process may announce it,
     *   whether or not it registered), or it is single-source and announced by its registrant.
     * - `'unregistered'` — the event is single-source and no process has registered this name
     *   centrally. Emitting a single-source event that was never registered is deprecated (it does
     *   not appear in the OpenRPC document).
     * - `'foreign-single-source'` — the event is single-source but is being announced by a handler that
     *   did not register it; only the registering process should emit a single-source event.
     */
    checkAnnouncement(
      handler: unknown,
      eventName: string,
    ): 'ok' | 'unregistered' | 'foreign-single-source';
    /** Whether any handler has centrally registered this event name. */
    has(eventName: string): boolean;
    /** Remove a registrant. Returns `true` if the handler had registered this event. */
    tryUnregister(handler: unknown, eventName: string): boolean;
    /** Remove all event registrations for the given handler (e.g. when a websocket closes) */
    unregisterAll(handler: unknown): void;
    entries(): IterableIterator<[string, EventRegistrant[]]>;
  }
  export default RpcEventRegistry;
}
declare module 'main/services/rpc-websocket-listener' {
  import {
    ConnectionStatus,
    EventHandler,
    InternalRequestHandler,
    RequestParams,
    ServerSocketLike,
  } from 'shared/data/rpc.model';
  import {
    IRpcLocalClientAcceptor,
    IRpcMethodRegistrar,
    IRpcWebSocketClientCloser,
    RpcClientDisconnectEvent,
    RpcMethodRegistrationOptions,
  } from 'shared/models/rpc.interface';
  import {
    OpenRpc,
    SingleMethodDocumentation,
    SingleNotificationDocumentation,
  } from 'shared/models/openrpc.model';
  import { PlatformEvent } from 'platform-bible-utils';
  import { JSONRPCResponse } from 'json-rpc-2.0';
  import { SerializedRequestType } from 'shared/utils/util';
  import { RpcEventRegistry } from 'main/services/rpc-event-registry';
  export { RpcEventRegistry };
  /**
   * Owns the WebSocketServer that listens for clients to connect to the web socket. When a client
   * connects, an RpcServer is created in this same process to service that connection.
   *
   * Also owns a map of all registered methods tied to the IRpcHandler that knows how to respond to
   * those methods. Methods registered within "main" will be tied to this class. Methods registered by
   * other processes will be tied to the RPCServer that services the connection for that other
   * process.
   *
   * Created by the main process on start up when the network service initializes
   */
  export class RpcWebSocketListener
    implements IRpcMethodRegistrar, IRpcLocalClientAcceptor, IRpcWebSocketClientCloser
  {
    private readonly port;
    connectionStatus: ConnectionStatus;
    /**
     * Event that fires when a connected process goes away, carrying the method names its departure
     * removed from the registry. Local to this process: it is announced as part of tearing the
     * connection down, so it cannot outrun the teardown the way anything the departing process sent
     * can.
     *
     * @experimental
     */
    readonly onDidDisconnectClient: PlatformEvent<RpcClientDisconnectEvent>;
    /**
     * Never fires here. Only a process holding a client connection can lose one; this end of the seam
     * exists so shared code can subscribe in any process without asking which one it is running in.
     *
     * @experimental
     */
    readonly onDidLoseConnection: PlatformEvent<void>;
    private localEventHandler;
    private webSocketServer;
    private nextSocketNumber;
    private readonly connectionMutex;
    private readonly rpcServerBySocket;
    private readonly rpcMethodDetailsByMethodName;
    private readonly localMethodsByMethodName;
    private readonly rpcEventDetailsByEventName;
    /**
     * Event names we've already warned about being announced while unregistered. Deduped so a
     * high-frequency unregistered event does not flood the log — the deprecation notice only needs to
     * be surfaced once per event name.
     */
    private readonly warnedUnregisteredAnnouncements;
    /**
     * Event names we've already warned about being announced from a process that did not register the
     * single-source event. Deduped for the same reason as {@link warnedUnregisteredAnnouncements}.
     */
    private readonly warnedForeignAnnouncements;
    private readonly clientDisconnectEmitter;
    private readonly connectionLostEmitter;
    /** Handshakes that presented a valid client secret, kept until their connection is set up */
    private readonly verifiedLaunchByRequest;
    /** The one open connection each launched child may have */
    private readonly openConnectionByLaunchedIdentity;
    /**
     * @param port Port to listen on. Defaults to `WEBSOCKET_PORT`, which the whole app uses;
     *   overridden only by tests that need to bind a real socket without colliding with a running
     *   app.
     */
    constructor(port?: number);
    get nextSocketId(): string;
    connect(localEventHandler: EventHandler): Promise<boolean>;
    disconnect(): Promise<void>;
    request(
      requestType: SerializedRequestType,
      requestParams: RequestParams,
      skipRetry?: boolean,
    ): Promise<JSONRPCResponse>;
    registerMethod(
      methodName: string,
      method: InternalRequestHandler,
      methodDocs?: SingleMethodDocumentation,
      options?: RpcMethodRegistrationOptions,
    ): Promise<boolean>;
    unregisterMethod(methodName: string): Promise<boolean>;
    registerEvent(
      eventName: string,
      documentation?: SingleNotificationDocumentation,
    ): Promise<boolean>;
    unregisterEvent(eventName: string): Promise<boolean>;
    /**
     * Start serving a caller-created socket as a client of main's RPC server. See
     * {@link IRpcLocalClientAcceptor.acceptLocalClient}.
     *
     * @experimental
     */
    acceptLocalClient(socket: ServerSocketLike, name: string): void;
    /**
     * Close every client the websocket server accepted. See
     * {@link IRpcWebSocketClientCloser.closeWebSocketClients}.
     *
     * @experimental
     */
    closeWebSocketClients(code: number, reason: string): void;
    generateOpenRpcSchema(): OpenRpc;
    emitEventOnNetwork<T>(eventType: string, event: T): void;
    private propagateEvent;
    /**
     * Warn (once per event name) when an event is announced (emitted) on the network that the central
     * registry would flag as misuse:
     *
     * - The event is single-source and was never registered centrally — emitting an unregistered event
     *   is deprecated and the ability to do so will be removed in a future release.
     * - The event is single-source but is being announced from a process that did not register it,
     *   which is also deprecated.
     *
     * Announcements are never blocked; this only surfaces a warning to help authors migrate to
     * `createNetworkEventEmitterAsync` or `createCoreMultiSourceEventEmitter` for core code.
     *
     * @param handler The handler announcing the event (an {@link RpcServer} for a client, or `this`
     *   for main's own emissions).
     * @param eventType The event name being announced.
     */
    private warnIfInvalidEventAnnouncement;
    /**
     * Decides whether to complete a WebSocket handshake. A client that presents no secret is served
     * as `unidentified`. One that presents a secret must present a current launch's client secret,
     * and that launch must not already have an open connection.
     *
     * Never logs the presented header: it may be a real secret sent to the wrong place.
     */
    private verifyClient;
    /** Proves main to a child it identified by returning that launch's server secret */
    private addServerSecretToHandshakeReply;
    /**
     * @param upgradeRequest The handshake request, which `ws` always passes. Without one the client
     *   is served as `unidentified`.
     */
    private onClientConnect;
    /**
     * Records the open connection of a launched child. A connection from an earlier launch of the
     * same child is closed: main has replaced that process, and its socket may not have closed yet.
     *
     * @returns `false` when the same launch already has an open connection, which happens only when
     *   two handshakes with the same secret pass the handshake check together
     */
    private trackLaunchedConnection;
    /** Attach an `RpcServer` to a socket and track it until the socket closes */
    private serveClient;
    private announceClientDisconnect;
    private onClientDisconnect;
  }
  export default RpcWebSocketListener;
}
declare module 'shared/services/rpc-handler.factory' {
  import { IRpcMethodRegistrar } from 'shared/models/rpc.interface';
  /** Creates a server or client RPC handler depending on if we're in main or some other process */
  export const createRpcHandler: () => Promise<IRpcMethodRegistrar>;
}
declare module 'shared/services/network.service' {
  /**
   * Handles requests, responses, subscriptions, etc. to the backend. Likely shouldn't need/want to
   * expose this whole service on papi, but there are a few things that are exposed via
   * papiNetworkService
   */
  import { InternalRequestHandler, ServerSocketLike } from 'shared/data/rpc.model';
  import { PlatformEvent, PlatformEventEmitter, UnsubscriberAsync } from 'platform-bible-utils';
  import { StoreChangeEvent } from 'shared/services/shared-store.service';
  import { SerializedRequestType } from 'shared/utils/util';
  import { RpcClientDisconnectEvent } from 'shared/models/rpc.interface';
  import {
    SingleMethodDocumentation,
    SingleNotificationDocumentation,
  } from 'shared/models/openrpc.model';
  import { NetworkMethodHandlerOptions } from 'shared/models/network.model';
  import type {
    MultiSourceNetworkEvents,
    NetworkEvents,
    NetworkEventTypes,
  } from 'papi-shared-types';
  import { MULTI_SOURCE_EVENT_NAMES } from 'shared/data/network-event-names';
  export { MULTI_SOURCE_EVENT_NAMES };
  /**
   * Event that fires when a process disconnects from the network, carrying the names of the methods
   * its departure removed from the central registry.
   *
   * This is platform-internal core plumbing between the process that owns the websocket server and
   * the services that know how their own registered names are formed, not part of the `@papi/*`
   * surface.
   *
   * A process that goes away abruptly — most commonly a window the user closed — announces nothing on
   * its way out, so this is derived from the connection teardown itself: it is emitted only once the
   * departed process's methods are out of the registry, and therefore cannot report a death that has
   * not finished happening. Only the process holding the websocket server can observe a connection
   * being lost, so this only ever fires there; elsewhere it is a real event that never fires, which
   * lets shared code subscribe without knowing which process it is running in.
   *
   * @experimental
   */
  export const onDidDisconnectClient: PlatformEvent<RpcClientDisconnectEvent>;
  /**
   * Fires when this process's own connection to the network is lost unexpectedly — the websocket
   * closed without the app having asked it to.
   *
   * This is platform-internal core plumbing between the process that holds a client connection and
   * the services that react to losing one, not part of the `@papi/*` surface — the same status as
   * `onDidDisconnectClient` above, which is this seam in the opposite direction.
   *
   * This is a local, in-process event. Only a process that holds a client connection can lose one, so
   * it fires exclusively on clients; in the process that owns the websocket server it is a real event
   * that simply never fires. A deliberate disconnect does not fire it: intent travels in the close
   * code, and a close the app asked for is not a loss. Neither does a connection that never opened —
   * only an established connection can be lost, so a failed startup attempt is silent here.
   *
   * Relayed through this service's own emitter so subscribers can subscribe before there is an RPC
   * handler to subscribe to. Carries no payload; the close detail is logged where it is observed.
   *
   * @experimental
   */
  export const onDidLoseConnection: PlatformEvent<void>;
  export function initialize(): Promise<void>;
  /** Closes the network services gracefully */
  export const shutdown: () => Promise<void>;
  /**
   * Serve `socket` as a client of this process's RPC server, under `name`. Main-process only: it is
   * how a renderer's MessagePort-backed connection joins the same method and event registries as the
   * websocket clients on port 8876. Throws rather than returning `false` so the caller can put the
   * reason in front of the client immediately instead of letting its connect attempt time out.
   *
   * @param socket The server end of the client's connection
   * @param name Label for this client in log lines
   * @throws If this is not the main process, the network service is not initialized, or its handler
   *   cannot accept local clients
   * @experimental
   */
  export function acceptLocalClient(socket: ServerSocketLike, name: string): void;
  /**
   * Close every client connected to this process's PAPI websocket server on port 8876, telling each
   * why. Main-process only. A client such as the .NET data provider runs until its connection drops,
   * so this is how main asks it to finish up and exit. Renderers' local connections are left open;
   * see {@link IRpcWebSocketClientCloser.closeWebSocketClients}.
   *
   * Does nothing when the network service is not initialized, since then no client is connected.
   *
   * @param code WebSocket close code to send to each client
   * @param reason Human-readable reason to send to each client
   * @throws If this is not the main process, or its handler cannot close websocket clients
   * @experimental
   */
  export function closeWebSocketClients(code: number, reason: string): void;
  /** Set the number of seconds that network requests in this process should wait before timing out */
  export function setRequestTimeout(timeoutSeconds: number): void;
  /**
   * Send a request on the network and resolve the response contents.
   *
   * @param requestType The type of request
   * @param args Arguments to send in the request (put in request.contents)
   * @returns Promise that resolves with the response message
   */
  export const request: <TParam extends Array<unknown>, TReturn>(
    requestType: SerializedRequestType,
    ...args: TParam
  ) => Promise<TReturn>;
  /**
   * Send a request on the network without retrying if the handler is not yet registered. Use for
   * requests where immediate failure is preferable to waiting, such as commands sent during app
   * shutdown.
   *
   * WARNING: the no-retry flag only holds in the main process (whose `RpcServer` /
   * `RpcWebSocketListener` honor it). From any other process the flag does not cross the wire:
   * `RpcClient.request` drops it, and main re-dispatches the incoming request through its
   * registration-race retry loop (`requestWithRetry` in `shared/data/rpc.model.ts` —
   * `MAX_REQUEST_ATTEMPTS` attempts, `REQUEST_ATTEMPT_WAIT_TIME_MS` apart) before failing. So a
   * renderer-side `requestNoRetry` to an unregistered handler still costs ~9 s and one `debug` log
   * per attempt in main before it rejects.
   *
   * @param requestType The type of request
   * @param args Arguments to send in the request (put in request.contents)
   * @returns Promise that resolves with the response message
   */
  export const requestNoRetry: <TParam extends Array<unknown>, TReturn>(
    requestType: SerializedRequestType,
    ...args: TParam
  ) => Promise<TReturn>;
  /**
   * Register a local request handler to run on requests.
   *
   * @param requestType The type of request on which to register the handler
   * @param requestHandler Function to register to run on requests
   * @param requestDocs Documentation for this requestType
   * @param requestHandlerOptions Options to change the behavior of the request handler
   * @returns Promise that resolves if the request successfully registered and unsubscriber function
   *   to run to stop the passed-in function from handling requests
   */
  export function registerRequestHandler(
    requestType: SerializedRequestType,
    requestHandler: InternalRequestHandler,
    requestDocs?: SingleMethodDocumentation,
    requestHandlerOptions?: NetworkMethodHandlerOptions,
  ): Promise<UnsubscriberAsync>;
  /**
   * Creates a function that is a request function with a baked requestType. This is also nice because
   * you get TypeScript type support using this function.
   *
   * @param requestType RequestType for request function
   * @returns Function to call with arguments of request that performs the request and resolves with
   *   the response contents
   */
  export const createRequestFunction: <TParam extends Array<unknown>, TReturn>(
    requestType: SerializedRequestType,
  ) => (...args: TParam) => Promise<TReturn>;
  /**
   * Creates an event emitter that works properly over the network.
   *
   * @deprecated 8 June 2026. Use `createNetworkEventEmitterAsync`. Events created via the sync API
   *   are not centrally registered and do not appear in the OpenRPC document. The async version
   *   restricts central _registration_ of an event name to a single source (unless the event is
   *   declared in {@link MultiSourceNetworkEvents}, in which case it accepts multiple registrants by
   *   design). Note this restricts central _registration_, not emission: the registry does not block
   *   emits today, but it warns when an event is announced without a matching registration or from a
   *   process that did not register it. That tolerance is transitional — announcing an unregistered
   *   or cross-process single-source event is deprecated and is expected to become an error (with the
   *   registry gating emission) in a future release, so treat the warning as something to fix, not as
   *   the permanent behavior.
   *
   *   WARNING: You can only create a network event emitter once per eventType to prevent hijacked event
   *   emitters.
   * @param eventType Unique network event type for coordinating between connections
   * @returns Event emitter whose event works between connections
   */
  export const createNetworkEventEmitter: <T>(eventType: string) => PlatformEventEmitter<T>;
  /**
   * Create a network event emitter that participates in central registration. Every centrally
   * registered event appears in the OpenRPC document; providing `documentation` fills in its summary,
   * params, and `x-experimental` flag, otherwise it is surfaced with placeholder docs.
   *
   * If the event name is in {@link MultiSourceNetworkEvents}, the central registry uses multi-source
   * semantics: multiple processes may register the same name (each process registers once); all
   * corresponding emitters are valid sources.
   *
   * Otherwise the registry uses single-source semantics: only one process may register a given name;
   * subsequent registrations from any process are rejected.
   *
   * Intra-process duplicate registration is always rejected regardless of the event's domain.
   *
   * See {@link MultiSourceNetworkEvents} for multi-source vs single-source semantics.
   *
   * @param eventType The name of the event to register. Must be a key of {@link NetworkEvents}.
   * @param documentation Optional notification documentation. Carries
   *   `notification['x-experimental']: true` to mark the event as experimental.
   */
  export const createNetworkEventEmitterAsync: <EventType extends NetworkEventTypes>(
    eventType: EventType,
    documentation?: SingleNotificationDocumentation,
  ) => Promise<PlatformEventEmitter<NetworkEvents[EventType]>>;
  /**
   * How to buffer emits made before a buffered network event finishes registering.
   *
   * - `'queue'` — keep every buffered event and flush them in emit order.
   * - `{ latestByKey }` — keep only the most recent buffered event per key, flushed in first-seen key
   *   order. Use for "only the latest matters" events (e.g. a scroll reference per scroll group, or a
   *   web view update per web view id).
   *
   * @experimental
   */
  export type NetworkEventBufferStrategy<T> =
    | 'queue'
    | {
        latestByKey: (event: T) => string;
      };
  /**
   * Buffers network events emitted before their emitter is ready, per a
   * {@link NetworkEventBufferStrategy}. Exported only for unit testing.
   *
   * @experimental
   * @internal
   */
  export class NetworkEventBuffer<T> {
    private readonly strategy;
    private readonly queued;
    private readonly latest;
    constructor(strategy: NetworkEventBufferStrategy<T>);
    add(event: T): void;
    /** Returns the buffered events in flush order and empties the buffer. */
    drain(): T[];
    clear(): void;
  }
  /**
   * Synchronously create a buffered emitter for a single-source network event. Use this for events
   * that may be emitted before the network emitter finishes registering — e.g. from a UI handler or a
   * command that can fire during extension activation, where the eager
   * {@link createNetworkEventEmitterAsync} would leave a module-level emitter `undefined`.
   *
   * The returned `emit` is usable immediately. Emits made before central registration completes are
   * buffered per `options.bufferStrategy` and flushed once registration succeeds; after that `emit`
   * passes straight through. If registration fails, buffered events are dropped (with a warning) and
   * `registeredEmitter` rejects so the caller can respond.
   *
   * @param eventType A key of {@link NetworkEvents}.
   * @param documentation Optional notification documentation. Carries
   *   `notification['x-experimental']: true` to mark the event as experimental.
   * @param options.bufferStrategy How to buffer pre-registration emits. Defaults to `'queue'`.
   * @returns `emit` (usable immediately), `registeredEmitter` (resolves to the underlying emitter, or
   *   rejects if registration failed), and `dispose`.
   * @experimental
   */
  export const createBufferedNetworkEventEmitter: <EventType extends NetworkEventTypes>(
    eventType: EventType,
    documentation?: SingleNotificationDocumentation,
    options?: {
      bufferStrategy?: NetworkEventBufferStrategy<NetworkEvents[EventType]>;
    },
  ) => {
    emit: (event: NetworkEvents[EventType]) => void;
    registeredEmitter: Promise<PlatformEventEmitter<NetworkEvents[EventType]>>;
    dispose: () => void;
  };
  /**
   * Core-internal map of multi-source network events. Extends the public
   * {@link MultiSourceNetworkEvents} with platform-internal multi-source events that are intentionally
   * NOT advertised on the PAPI — the shared store change event, for example, because the shared store
   * service is not part of the public API. Used to type {@link createCoreMultiSourceEventEmitter}.
   */
  export type InternalMultiSourceNetworkEvents = MultiSourceNetworkEvents & {
    'shared-store:change': StoreChangeEvent;
  };
  /**
   * Synchronously create a network event emitter for one of the pre-approved multi-source events —
   * those listed in {@link MULTI_SOURCE_EVENT_NAMES}. Throws synchronously if `eventType` is not such
   * an event.
   *
   * This is core-internal (not exposed on `papiNetworkService`, hence the `Core` in the name):
   * multi-source events are platform events, not for extensions to create.
   *
   * Unlike {@link createNetworkEventEmitterAsync}, the emitter is returned immediately so callers can
   * use it without awaiting. Central registration with the RPC handler is performed in the
   * background; the returned `registeredEmitterPromise` resolves to the same emitter once
   * registration completes. If registration fails, the promise logs a warning and rejects with the
   * underlying error.
   *
   * Multi-source emitters are NOT unregistered on dispose (multiple emitters for the same name can
   * coexist); the central registry cleans them up when the process disconnects. See
   * {@link disposeNetworkEventEmitter}.
   *
   * @param eventType The name of the multi-source event to create. Must be a key of
   *   {@link InternalMultiSourceNetworkEvents}.
   * @param documentation Optional notification documentation. Carries
   *   `notification['x-experimental']: true` to mark the event as experimental.
   * @returns An object with the synchronously-created `emitter` and a `registeredEmitterPromise` that
   *   resolves to that same emitter when central registration completes.
   */
  export const createCoreMultiSourceEventEmitter: <
    EventType extends keyof InternalMultiSourceNetworkEvents,
  >(
    eventType: EventType,
    documentation?: SingleNotificationDocumentation,
  ) => {
    emitter: PlatformEventEmitter<InternalMultiSourceNetworkEvents[EventType]>;
    registeredEmitterPromise: Promise<
      PlatformEventEmitter<InternalMultiSourceNetworkEvents[EventType]>
    >;
  };
  /**
   * Subscribe to a typed network event. The payload type is inferred from the event's declaration in
   * {@link NetworkEvents}.
   *
   * @param eventType The name of the event to subscribe to. Must be a key of {@link NetworkEvents}.
   * @returns Event for the event type that runs the callback provided when the event is emitted
   */
  export function getNetworkEvent<EventType extends NetworkEventTypes>(
    eventType: EventType,
  ): PlatformEvent<NetworkEvents[EventType]>;
  /**
   * Subscribe to a network event with an explicit payload type.
   *
   * @deprecated 8 June 2026. Use the typed signature: declare the event in {@link NetworkEvents} and
   *   call `getNetworkEvent('your.event.name')` without an explicit type parameter.
   * @param eventType Unique network event type for coordinating between connections
   * @returns Event for the event type that runs the callback provided when the event is emitted
   */
  export function getNetworkEvent<T>(eventType: string): PlatformEvent<T>;
  export interface PapiNetworkService {
    createNetworkEventEmitter: typeof createNetworkEventEmitter;
    createNetworkEventEmitterAsync: typeof createNetworkEventEmitterAsync;
    createBufferedNetworkEventEmitter: typeof createBufferedNetworkEventEmitter;
    getNetworkEvent: typeof getNetworkEvent;
  }
  /**
   *
   * Service that provides a way to send and receive network events
   */
  export const papiNetworkService: PapiNetworkService;
}
declare module 'shared/services/network-object.service' {
  import { PlatformEvent, UnsubscriberAsync } from 'platform-bible-utils';
  import {
    NetworkObject,
    DisposableNetworkObject,
    NetworkableObject,
    LocalObjectToProxyCreator,
    NetworkObjectDetails,
  } from 'shared/models/network-object.model';
  import { NetworkObjectDocumentation } from 'shared/models/openrpc.model';
  /** Sets up the service. Only runs once and always returns the same promise after that */
  const initialize: () => Promise<void>;
  /**
   * The request type one method of a network object is served under.
   *
   * This module decides that format, so anything that has to name a single method of a network object
   * from the outside — attaching a custom request timeout to it, for instance — derives the name here
   * rather than spelling it a second time somewhere a change to the format would never reach.
   *
   * @param networkObjectId ID the network object was registered under
   * @param methodName Method on that object to name
   * @returns The request type that method's calls travel on
   * @experimental This export is unstable and may change shape or disappear without notice
   */
  export const getNetworkObjectMethodRequestType: (
    networkObjectId: string,
    methodName: string,
  ) => `${string}:${string}`;
  /**
   * Search locally known network objects for the given ID. Don't look on the network for more
   * objects.
   *
   * @returns Whether we know of an existing network object with the provided ID already on the
   *   network
   */
  const hasKnown: (id: string) => boolean;
  /**
   * Event that fires when a new object has been created on the network (locally or remotely). The
   * event contains information about the new network object.
   */
  export const onDidCreateNetworkObject: PlatformEvent<NetworkObjectDetails>;
  /** Event that fires with a network object ID when that object is disposed locally or remotely */
  export const onDidDisposeNetworkObject: PlatformEvent<string>;
  interface IDisposableObject {
    dispose?: UnsubscriberAsync;
  }
  /** If `dispose` already exists on `objectToMutate`, we will call it in addition to `newDispose` */
  export function overrideDispose(
    objectToMutate: IDisposableObject,
    newDispose: UnsubscriberAsync,
  ): void;
  /**
   * Get a network object that has previously been set up to be shared on the network. A network
   * object is a proxy to an object living somewhere else that local code can use.
   *
   * Running this function twice with the same inputs yields the same network object.
   *
   * @param id ID of the network object - all processes must use this ID to look up this network
   *   object
   * @param createLocalObjectToProxy Function that creates an object that the network object proxy
   *   will be based upon. The object this function creates cannot have an `onDidDispose` property.
   *   This function is useful for setting up network events on a network object.
   * @returns A promise for the network object with specified ID if one exists, undefined otherwise
   */
  const get: <T extends object>(
    id: string,
    createLocalObjectToProxy?: LocalObjectToProxyCreator<T>,
  ) => Promise<NetworkObject<T> | undefined>;
  /**
   * Set up an object to be shared on the network.
   *
   * @param id ID of the object to share on the network. All processes must use this ID to look it up.
   * @param objectToShare The object to set up as a network object. It will have an event named
   *   `onDidDispose` added to its properties. An error will be thrown if the object already had an
   *   `onDidDispose` property on it. If the object already contained a `dispose` function, a new
   *   `dispose` function will be set that calls the existing function (amongst other things). If the
   *   object did not already define a `dispose` function, one will be added.
   *
   *   WARNING: setting a network object mutates the provided object.
   * @param objectType String identifier for the network object type (e.g. `'object'`,
   *   `'dataProvider'`)
   * @param objectAttributes Optional key-value metadata attached to the network object registration.
   * @param objectDocumentation Optional {@link NetworkObjectDocumentation} for this network object.
   *   Set `objectDocumentation['x-experimental']: true` to mark all methods on this network object as
   *   experimental.
   * @returns `objectToShare` modified to be a network object
   */
  const set: <T extends NetworkableObject>(
    id: string,
    objectToShare: T,
    objectType?: string,
    objectAttributes?:
      | {
          [property: string]: unknown;
        }
      | undefined,
    objectDocumentation?: NetworkObjectDocumentation,
  ) => Promise<DisposableNetworkObject<T>>;
  export interface FrontendNetworkObjectService {
    get: typeof get;
    onDidCreateNetworkObject: typeof onDidCreateNetworkObject;
  }
  export interface BackendNetworkObjectService extends FrontendNetworkObjectService {
    set: typeof set;
  }
  export interface NetworkObjectService extends BackendNetworkObjectService {
    initialize: typeof initialize;
    hasKnown: typeof hasKnown;
  }
  /**
   *
   * Network objects are distributed objects within PAPI for TS/JS objects. @see
   * https://en.wikipedia.org/wiki/Distributed_object
   *
   * Objects registered via {@link networkObjectService.set} are retrievable using
   * {@link networkObjectService.get}.
   *
   * Function calls made on network objects retrieved via {@link networkObjectService.get} are proxied
   * and sent to the original objects registered via {@link networkObjectService.set}. All functions on
   * the registered object are proxied except for constructors, `dispose`, and functions starting with
   * `on` since those should be events (which are not intended to be proxied) based on our naming
   * convention. If you don't want a function to be proxied, don't make it a property of the
   * registered object.
   *
   * Functions on a network object will be called asynchronously by other processes regardless of
   * whether the functions are synchronous or asynchronous, so it is best to make them all
   * asynchronous. All shared functions' arguments and return values must be serializable to be called
   * across processes.
   *
   * When a service registers an object via {@link networkObjectService.set}, it is the responsibility
   * of that service, and only that service, to call `dispose` on that object when it is no longer
   * intended to be shared with other services.
   *
   * When an object is disposed by calling `dispose`, all functions registered with the `onDidDispose`
   * event handler will be called. After an object is disposed, calls to its functions will no longer
   * be proxied to the original object.
   */
  export const networkObjectService: NetworkObjectService;
  export default networkObjectService;
  /**
   *
   * Network objects are distributed objects within PAPI for TS/JS objects. @see
   * https://en.wikipedia.org/wiki/Distributed_object
   *
   * Objects registered via {@link networkObjectService.set} are retrievable using
   * {@link networkObjectService.get}.
   *
   * Function calls made on network objects retrieved via {@link networkObjectService.get} are proxied
   * and sent to the original objects registered via {@link networkObjectService.set}. All functions on
   * the registered object are proxied except for constructors, `dispose`, and functions starting with
   * `on` since those should be events (which are not intended to be proxied) based on our naming
   * convention. If you don't want a function to be proxied, don't make it a property of the
   * registered object.
   *
   * Functions on a network object will be called asynchronously by other processes regardless of
   * whether the functions are synchronous or asynchronous, so it is best to make them all
   * asynchronous. All shared functions' arguments and return values must be serializable to be called
   * across processes.
   *
   * When a service registers an object via {@link networkObjectService.set}, it is the responsibility
   * of that service, and only that service, to call `dispose` on that object when it is no longer
   * intended to be shared with other services.
   *
   * When an object is disposed by calling `dispose`, all functions registered with the `onDidDispose`
   * event handler will be called. After an object is disposed, calls to its functions will no longer
   * be proxied to the original object.
   */
  export const frontendNetworkObjectService: FrontendNetworkObjectService;
  /**
   *
   * Network objects are distributed objects within PAPI for TS/JS objects. @see
   * https://en.wikipedia.org/wiki/Distributed_object
   *
   * Objects registered via {@link networkObjectService.set} are retrievable using
   * {@link networkObjectService.get}.
   *
   * Function calls made on network objects retrieved via {@link networkObjectService.get} are proxied
   * and sent to the original objects registered via {@link networkObjectService.set}. All functions on
   * the registered object are proxied except for constructors, `dispose`, and functions starting with
   * `on` since those should be events (which are not intended to be proxied) based on our naming
   * convention. If you don't want a function to be proxied, don't make it a property of the
   * registered object.
   *
   * Functions on a network object will be called asynchronously by other processes regardless of
   * whether the functions are synchronous or asynchronous, so it is best to make them all
   * asynchronous. All shared functions' arguments and return values must be serializable to be called
   * across processes.
   *
   * When a service registers an object via {@link networkObjectService.set}, it is the responsibility
   * of that service, and only that service, to call `dispose` on that object when it is no longer
   * intended to be shared with other services.
   *
   * When an object is disposed by calling `dispose`, all functions registered with the `onDidDispose`
   * event handler will be called. After an object is disposed, calls to its functions will no longer
   * be proxied to the original object.
   */
  export const backendNetworkObjectService: BackendNetworkObjectService;
}
declare module 'shared/models/network-object.model' {
  import {
    CanHaveOnDidDispose,
    CannotHaveOnDidDispose,
    Dispose,
    OnDidDispose,
  } from 'platform-bible-utils';
  /**
   * An object of this type is returned from {@link networkObjectService.get}.
   *
   * Override the NetworkableObject type's force-undefined onDidDispose to NetworkObject's
   * onDidDispose type because it will have an onDidDispose added.
   *
   * If an object of type T had `dispose` on it, `networkObjectService.get` will remove the ability to
   * call that method. This is because we don't want users of network objects to dispose of them. Only
   * the caller of `networkObjectService.set` should be able to dispose of the network object.
   *
   * WARNING: this object's proxy is revoked as soon as the `onDidDispose` handlers return — the
   * handlers are not awaited. An `async` handler may therefore read and call the object freely before
   * its first `await`, but everything it touches afterward throws `TypeError: Cannot perform 'get' on
   * a proxy that has been revoked`. Capture whatever you need (property values, results of calls you
   * start immediately) before awaiting anything.
   *
   * @see {@link networkObjectService}
   */
  export type NetworkObject<T extends NetworkableObject> = Omit<CanHaveOnDidDispose<T>, 'dispose'> &
    OnDidDispose;
  /**
   * An object of this type is returned from {@link networkObjectService.set}.
   *
   * @see {@link networkObjectService}
   */
  export type DisposableNetworkObject<T extends NetworkableObject> = NetworkObject<T> & Dispose;
  /**
   * An object of this type is passed into {@link networkObjectService.set}.
   *
   * @see {@link networkObjectService}
   */
  export type NetworkableObject<T = object> = T & CannotHaveOnDidDispose;
  /**
   * If a network object with the provided ID exists remotely but has not been set up to use inside
   * this process, this function is run in {@link networkObjectService.get}, and the returned object is
   * used as a base on which to set up a NetworkObject for use on this process. All properties that
   * are exposed in the base object will be used as-is, and all other properties will be assumed to
   * exist on the remote network object.
   *
   * @param id ID of the network object to get
   * @param networkObjectContainer Holds a reference to the NetworkObject that will be setup within
   *   {@link networkObjectService.get}. It is passed in to allow the return value to call functions on
   *   the NetworkObject. NOTE: networkObjectContainer.contents does not point to a real NetworkObject
   *   while this function is running. The real reference is assigned later, but before the
   *   NetworkObject will be used. The return value should always reference the NetworkObject as
   *   `networkObjectContainer.contents` to avoid acting upon an undefined NetworkObject.
   * @returns The local object to proxy into a network object.
   *
   *   Note: This function should return Partial<T>. For some reason, TypeScript can't infer the type
   *   (probably has to do with that it's a wrapped and layered type). Functions that implement this
   *   type should return Partial<T>
   * @see {@link networkObjectService}
   */
  export type LocalObjectToProxyCreator<T extends NetworkableObject> = (
    id: string,
    networkObjectPromise: Promise<NetworkObject<T>>,
  ) => Partial<NetworkableObject>;
  /** Data about an object shared on the network */
  export type NetworkObjectDetails = {
    /** ID of the network object that processes use to reference it */
    id: string;
    /**
     * Name of the type of this network object. Note this isn't about TypeScript types, but instead
     * focused on the platform data model. Names of types for the same logical thing (e.g., Project
     * Data Providers => `pdp`) should be the same across all process on the network regardless of
     * what programming language they use. For generic network objects, `networkObject` is
     * appropriate.
     */
    objectType: string;
    /** Array of strings with the function names exposed on this network object */
    functionNames: string[];
    /**
     * Optional object containing properties that describe this network object. The properties
     * associated with this network object depend on the `objectType`.
     */
    attributes?: Record<string, unknown>;
  };
}
declare module 'shared/models/data-provider.model' {
  import { UnsubscriberAsync, PlatformEventHandler, PlatformError } from 'platform-bible-utils';
  import { NetworkableObject } from 'shared/models/network-object.model';
  /** Various options to adjust how the data provider subscriber emits updates */
  export type DataProviderSubscriberOptions = {
    /**
     * Whether to immediately retrieve the data for this subscriber and run the callback as soon as
     * possible.
     *
     * This allows a subscriber to simply subscribe and provide a callback instead of subscribing,
     * running `get`, and managing the race condition of an event coming in to update the data and the
     * initial `get` coming back in.
     *
     * @default true
     */
    retrieveDataImmediately?: boolean;
    /**
     * Under which conditions to run the callback when we receive updates to the data.
     *
     * - `'deeply-equal'` - only run the update callback when the data at this selector has changed.
     *
     *   For example, suppose your selector is targeting John 3:5, and the data provider updates its
     *   data for Luke 5:3. Your data at John 3:5 does not change, and your callback will not run.
     * - `'*'` - run the update callback every time the data has been updated whether or not the data at
     *   this selector has changed.
     *
     *   For example, suppose your selector is targeting John 3:5, and the data provider updates its
     *   data for Luke 5:3. Your data at John 3:5 does not change, but your callback will run again
     *   with the same data anyway.
     *
     * @default 'deeply-equal'
     */
    whichUpdates?: 'deeply-equal' | '*';
  };
  /**
   * Information that papi uses to interpret whether to send out updates on a data provider when the
   * engine runs `set<data_type>` or `notifyUpdate`.
   *
   * - `'*'` update subscriptions for all data types on this data provider
   * - `string` name of data type - update subscriptions for this data type
   * - `string[]` names of data types - update subscriptions for the data types in the array
   * - `true` (or other truthy values other than strings and arrays)
   *
   *   - In `set<data_type>` - update subscriptions for this data type
   *   - In `notifyUpdate` - same as '*'
   * - `false` (or falsy) do not update subscriptions
   */
  export type DataProviderUpdateInstructions<TDataTypes extends DataProviderDataTypes> =
    | '*'
    | DataTypeNames<TDataTypes>
    | DataTypeNames<TDataTypes>[]
    | boolean;
  /**
   * Set a subset of data according to the selector.
   *
   * Note: if a data provider engine does not provide `set` (possibly indicating it is read-only),
   * this will throw an exception.
   *
   * Note: a data provider's `set<data_type>` must follow this function signature because it is called
   * programmatically by {@link DataProviderSubscriber | `subscribe<data_type>`}. You cannot omit the
   * first parameter `selector` and include only the second in place of the first. However, if your
   * data provider's data type does not need a `selector`, you can use `undefined` and effectively
   * ignore the parameter.
   *
   * @param selector Tells the provider what subset of data is being set
   * @param data The data that determines what to set at the selector
   * @returns Information that papi uses to interpret whether to send out updates. Defaults to `true`
   *   (meaning send updates only for this data type).
   * @see {@link DataProviderUpdateInstructions} for more info on what to return
   */
  export type DataProviderSetter<
    TDataTypes extends DataProviderDataTypes,
    DataType extends keyof TDataTypes,
  > = (
    selector: TDataTypes[DataType]['selector'],
    data: TDataTypes[DataType]['setData'],
  ) => Promise<DataProviderUpdateInstructions<TDataTypes>>;
  /**
   * Get a subset of data from the provider according to the selector.
   *
   * Note: This is good for retrieving data from a provider once. If you want to keep the data
   * up-to-date, use `subscribe` instead, which can immediately give you the data and keep it
   * up-to-date.
   *
   * Note: a data provider's `get<data_type>` must follow this function signature because it is called
   * programmatically by {@link DataProviderSubscriber | `subscribe<data_type>`}. You cannot omit the
   * first parameter `selector` and include some other parameter in place of the first. However, if
   * your data provider's data type does not need a `selector`, you can use `undefined` and
   * effectively ignore the parameter.
   *
   * @param selector Tells the provider what subset of data to get
   * @returns The subset of data represented by the selector
   */
  export type DataProviderGetter<TDataType extends DataProviderDataType> = (
    selector: TDataType['selector'],
  ) => Promise<TDataType['getData']>;
  /**
   * Subscribe to receive updates relevant to the provided selector from this data provider for a
   * specific data type.
   *
   * Note: By default, this `subscribe<data_type>` function automatically retrieves the current state
   * of the data and runs the provided callback as soon as possible. That way, if you want to keep
   * your data up-to-date, you do not also have to run `get<data_type>`. You can turn this
   * functionality off in the `options` parameter.
   *
   * Note: a data provider's `subscribe<data_type>` method is a TypeScript feature that is
   * automatically created by the PAPI and internally calls
   * {@link DataProviderGetter | `get<data_type>`} and {@link DataProviderSetter | `set<data_type>`}
   *
   * @param selector Tells the provider what data this listener is listening for
   * @param callback Function to run with the updated data for this selector. If there is an error
   *   while retrieving the updated data, the function will run with a {@link PlatformError} instead of
   *   the data. You can call {@link isPlatformError} on this value to check if it is an error.
   * @param options Various options to adjust how the subscriber emits updates
   * @returns Unsubscriber to stop listening for updates
   */
  export type DataProviderSubscriber<TDataType extends DataProviderDataType> = (
    selector: TDataType['selector'],
    callback: PlatformEventHandler<TDataType['getData'] | PlatformError>,
    options?: DataProviderSubscriberOptions,
  ) => Promise<UnsubscriberAsync>;
  /**
   * A helper type describing the types associated with a data provider's methods for a specific data
   * type it handles.
   *
   * @type `TSelector` - The type of selector used to get some data from this provider at this data
   *   type. A selector is an object a caller provides to the data provider to tell the provider what
   *   subset of data it wants at this data type.
   * @type `TGetData` - The type of data provided by this data provider when you run `get<data_type>`
   *   based on a provided selector
   * @type `TSetData` - The type of data ingested by this data provider when you run `set<data_type>`
   *   based on a provided selector
   */
  export type DataProviderDataType<
    TSelector = unknown,
    TGetData = TSelector,
    TSetData = TGetData,
  > = {
    /**
     * The type of selector used to get some data from this provider at this data type. A selector is
     * an object a caller provides to the data provider to tell the provider what subset of data it
     * wants at this data type.
     */
    selector: TSelector;
    /**
     * The type of data provided by this data provider when you run `get<data_type>` based on a
     * provided selector
     */
    getData: TGetData;
    /**
     * The type of data ingested by this data provider when you run `set<data_type>` based on a
     * provided selector
     */
    setData: TSetData;
  };
  /**
   * A helper type describing all the data types a data provider handles. Each property on this type
   * (consisting of a DataProviderDataType, which describes the types that correspond to that data
   * type) describes a data type that the data provider handles. The data provider has a
   * `set<data_type>`, `get<data_type>`, and `subscribe<data_type>` for each property (aka data type)
   * listed in this type.
   *
   * @example A data provider that handles greeting strings and age numbers (as well as an All data
   * type that just provides all the data) could have a DataProviderDataTypes that looks like the
   * following:
   *
   * ```typescript
   * {
   * Greeting: DataProviderDataType<string, string | undefined, string>;
   * Age: DataProviderDataType<string, number | undefined, number>;
   * All: DataProviderDataType<undefined, { greeting: string, age: number }, never>;
   * }
   * ```
   */
  export type DataProviderDataTypes = {
    [dataType: string]: DataProviderDataType;
  };
  /**
   * Names of data types in a DataProviderDataTypes type. Indicates the data types that a data
   * provider can handle (so it will have methods with these names like `set<data_type>`)
   *
   * @see {@link DataProviderDataTypes} for more information
   */
  export type DataTypeNames<TDataTypes extends DataProviderDataTypes = DataProviderDataTypes> =
    keyof TDataTypes & string;
  /**
   * Set of all `set<data_type>` methods that a data provider provides according to its data types.
   *
   * @see {@link DataProviderSetter} for more information
   */
  export type DataProviderSetters<TDataTypes extends DataProviderDataTypes> = {
    [DataType in keyof TDataTypes as `set${DataType & string}`]: DataProviderSetter<
      TDataTypes,
      DataType
    >;
  };
  /**
   * Set of all `get<data_type>` methods that a data provider provides according to its data types.
   *
   * @see {@link DataProviderGetter} for more information
   */
  export type DataProviderGetters<TDataTypes extends DataProviderDataTypes> = {
    [DataType in keyof TDataTypes as `get${DataType & string}`]: DataProviderGetter<
      TDataTypes[DataType]
    >;
  };
  /**
   * Set of all `subscribe<data_type>` methods that a data provider provides according to its data
   * types.
   *
   * @see {@link DataProviderSubscriber} for more information
   */
  export type DataProviderSubscribers<TDataTypes extends DataProviderDataTypes> = {
    [DataType in keyof TDataTypes as `subscribe${DataType & string}`]: DataProviderSubscriber<
      TDataTypes[DataType]
    >;
  };
  /**
   * An internal object created locally when someone runs dataProviderService.registerEngine. This
   * object layers over the data provider engine and runs its methods along with other methods. This
   * object is transformed into an IDataProvider by networkObjectService.set.
   *
   * @see {@link IDataProvider}
   */
  export type DataProviderInternal<
    TDataTypes extends DataProviderDataTypes = DataProviderDataTypes,
  > = NetworkableObject<
    DataProviderSetters<TDataTypes> &
      DataProviderGetters<TDataTypes> &
      DataProviderSubscribers<TDataTypes>
  >;
  /**
   * Get the data type for a data provider function based on its name
   *
   * @param fnName Name of data provider function e.g. `getVerse`
   * @returns Data type for that data provider function e.g. `Verse`
   */
  export function getDataProviderDataTypeFromFunctionName<
    TDataTypes extends DataProviderDataTypes = DataProviderDataTypes,
  >(fnName: string): DataTypeNames<TDataTypes>;
  export default DataProviderInternal;
}
declare module 'shared/models/project-data-provider.model' {
  import type {
    DataProviderDataType,
    DataProviderDataTypes,
    DataProviderUpdateInstructions,
  } from 'shared/models/data-provider.model';
  /**
   * The name of the `projectInterface` representing the essential methods every Base Project Data
   * Provider must implement
   */
  export const PROJECT_INTERFACE_PLATFORM_BASE = 'platform.base';
  /**
   * The name of the `projectInterface` a Project Data Provider serves when it can list the
   * `dataQualifier`s an extension has data for in a project (`listExtensionDataQualifiers`).
   *
   * This is its own `projectInterface`, not a member of `platform.base`: not every PDP can enumerate
   * its extension data (one over a remote store may not be able to), and a PDP method is never
   * optional. A PDP that can enumerate advertises this interface and one that cannot leaves it off,
   * so a consumer learns which it is from the project's metadata `projectInterfaces` instead of by
   * calling and failing.
   */
  export const PROJECT_INTERFACE_PLATFORM_EXTENSION_DATA_ENUMERATION =
    'platform.extensionDataEnumeration';
  /** Indicates to a PDP what extension data is being referenced */
  export type ExtensionDataScope = {
    /** Name of an extension as provided in its manifest */
    extensionName: string;
    /**
     * Name of a unique partition or segment of data within the extension. Some examples include (but
     * are not limited to):
     *
     * - Name of an important data structure that is maintained in a project
     * - Name of a downloaded data set that is being cached
     * - Name of a resource created by a user that should be maintained in a project
     *
     * This is the smallest level of granularity provided by a PDP for accessing extension data. There
     * is no way to get or set just a portion of data identified by a single `dataQualifier` value.
     */
    dataQualifier: string;
  };
  /**
   * Indicates to a PDP whose `dataQualifier`s to list: the extension named, and nothing narrower. The
   * whole list comes back; filter it at the call site.
   */
  export type ExtensionDataListScope = Pick<ExtensionDataScope, 'extensionName'>;
  /**
   * `DataProviderDataTypes` that each project data provider **must** implement. They are assumed to
   * exist and are used by other data providers.
   *
   *     ---
   *
   * ### Setting
   *
   * The `Setting` data type handles getting and setting project settings. All Project Data Providers
   * must implement these methods `getSetting` and `setSetting` as well as `resetSetting` in order to
   * properly support project settings.
   *
   * Note: the `Setting` data type is not actually part of {@link MandatoryProjectDataTypes} because
   * the methods would not be able to create a generic type extending from `ProjectSettingNames` in
   * order to return the specific setting type being requested. As such, `getSetting`, `setSetting`,
   * and `subscribeSetting` are all specified on {@link IProjectDataProvider} instead. Unfortunately,
   * as a result, using Intellisense with `useProjectData` will not show `Setting` as a data type
   * option, but you can use `useProjectSetting` instead. However, do note that the `Setting` data
   * type is fully functional.
   *
   * The closest possible representation of the `Setting` data type follows:
   *
   * ```typescript
   * Setting: DataProviderDataType<
   *   ProjectSettingNames,
   *   ProjectSettingTypes[ProjectSettingNames],
   *   ProjectSettingTypes[ProjectSettingNames]
   * >;
   * ```
   *
   * WARNING: Each Project Data Provider **must** fulfill the following requirements for its
   * settings-related methods:
   *
   * - `getSetting`: if a project setting value is present for the key requested, return it. Otherwise,
   *   you must call `papi.projectSettings.getDefault` to get the default value or throw if that call
   *   throws. This functionality preserves the intended type of the setting and avoids returning
   *   `undefined` unexpectedly.
   * - `setSetting`: must call `papi.projectSettings.isValid` before setting the value and should return
   *   false if the call returns `false` and throw if the call throws. This functionality preserves
   *   the intended intended type of the setting and avoids allowing the setting to be set to the
   *   wrong type.
   * - `resetSetting`: deletes the value at the key and sends a setting update event. After this,
   *   `getSetting` should again see the setting value is not present, call
   *   `papi.projectSettings.getDefault`, and return the default value.
   * - Note: see {@link WithProjectDataProviderEngineSettingMethods} for method signatures for these
   *   three methods.
   *
   *   .---
   *
   * ### ExtensionData
   *
   * All Project Data Provider data types must have an `ExtensionData` type. We strongly recommend all
   * Project Data Provider data types extend from this type in order to standardize the
   * `ExtensionData` types.
   *
   * Benefits of following this standard:
   *
   * - If an extension uses the `ExtensionData` endpoint for any project, it will likely use this
   *   standardized interface, so using this interface on your Project Data Provider data types
   *   enables your PDP to support generic extension data
   * - In the future, we may enforce that callers to `ExtensionData` endpoints include `extensionName`,
   *   so following this interface ensures your PDP will not break if such a requirement is
   *   implemented.
   */
  export type MandatoryProjectDataTypes = {
    ExtensionData: DataProviderDataType<ExtensionDataScope, string | undefined, string>;
  };
  /**
   * The `ExtensionData` methods required for a Project Data Provider Engine to fulfill the
   * requirements of {@link MandatoryProjectDataTypes}'s `ExtensionData` data type.
   *
   * Note: These methods are already covered by {@link MandatoryProjectDataTypes}, but this type adds
   * JSDocs for them.
   */
  export type WithProjectDataProviderEngineExtensionDataMethods<
    TProjectDataTypes extends DataProviderDataTypes,
  > = {
    /**
     * Gets an extension's project data identified by `dataScope` in this project
     *
     * Rejects, preferably with a `PlatformError` whose `code` is `DATA_LOSS`, when the stored
     * document cannot be decoded as text without losing data, rather than resolving with characters
     * replaced. Treat a rejection as unknown contents, never as an empty document: writing a fresh
     * value overwrites whatever the document still holds.
     *
     * @param dataScope Information about what data is being referenced by the calling extension given
     *   to this Project Data Provider
     * @returns Extension project data in this project for an extension to use in serving its
     *   extension project data
     */
    getExtensionData(dataScope: ExtensionDataScope): Promise<string | undefined>;
    /**
     * Sets an extension's project data identified by `dataScope` in this project
     *
     * Rejects `data` that cannot be stored without loss, or that is `undefined` or `null`, and leaves
     * the stored document unchanged. Pass `""` to clear a document.
     *
     * @param dataScope Information about what data is being referenced by the calling extension given
     *   to this Project Data Provider
     * @param data Updated value of extension project data in this project to set
     * @returns Information that papi uses to interpret whether to send out updates. Defaults to
     *   `true` (meaning send updates only for this data type).
     * @see {@link DataProviderUpdateInstructions} for more info on what to return
     */
    setExtensionData(
      dataScope: ExtensionDataScope,
      data: string,
    ): Promise<DataProviderUpdateInstructions<TProjectDataTypes>>;
  };
  /**
   * `DataProviderDataTypes` for the `platform.extensionDataEnumeration` `projectInterface`. There are
   * none: the interface is one method with no paired setter and nothing to subscribe to, so it
   * contributes no `get*`/`set*`/`subscribe*` trio.
   */
  export type ExtensionDataEnumerationProjectDataTypes = {};
  /**
   * The method a Project Data Provider Engine provides to serve the
   * `platform.extensionDataEnumeration` `projectInterface`
   * ({@link PROJECT_INTERFACE_PLATFORM_EXTENSION_DATA_ENUMERATION}). It is the interface's whole
   * surface; an engine that claims the interface must implement it.
   */
  export type WithProjectDataProviderEngineExtensionDataEnumerationMethods = {
    /**
     * Lists the `dataQualifier`s an extension has data for in this project.
     *
     * Every returned string is a valid `dataQualifier` for `getExtensionData` under the same
     * `extensionName`, exactly as it would be passed: forward slashes, relative to the extension's
     * own data, nested paths included. The list is sorted and includes empty documents.
     *
     * Listing never creates anything, so an extension that has never written any data gets `[]`.
     *
     * Only a PDP that advertises `platform.extensionDataEnumeration` has this method. A consumer
     * learns that from the project's metadata `projectInterfaces` before asking for the PDP; see
     * `IExtensionDataEnumerationProjectDataProvider` in `papi-shared-types`.
     *
     * @param scope Which extension's `dataQualifier`s to list
     * @returns Sorted `dataQualifier`s that exist for that extension in this project
     */
    listExtensionDataQualifiers(scope: ExtensionDataListScope): Promise<string[]>;
  };
}
declare module 'shared/models/data-provider.interface' {
  import {
    DataProviderDataTypes,
    DataProviderGetters,
    DataProviderSetters,
    DataProviderSubscribers,
  } from 'shared/models/data-provider.model';
  import { Dispose, OnDidDispose } from 'platform-bible-utils';
  /**
   * An object on the papi that manages data and has methods for interacting with that data. Created
   * by the papi and layers over an {@link IDataProviderEngine} provided by an extension. Returned from
   * getting a data provider with `papi.dataProviders.get`.
   *
   * Note: each `set<data_type>` method has a corresponding `get<data_type>` and
   * `subscribe<data_type>` method.
   */
  export type IDataProvider<TDataTypes extends DataProviderDataTypes = DataProviderDataTypes> =
    DataProviderSetters<TDataTypes> &
      DataProviderGetters<TDataTypes> &
      DataProviderSubscribers<TDataTypes> &
      OnDidDispose;
  export default IDataProvider;
  /**
   * A data provider that has control over disposing of it with dispose. Returned from registering a
   * data provider (only the service that set it up should dispose of it) with
   * dataProviderService.registerEngine
   *
   * @see {@link IDataProvider}
   */
  export type IDisposableDataProvider<TDataProvider extends IDataProvider<any>> = TDataProvider &
    Dispose;
}
declare module 'shared/models/data-provider-engine.model' {
  import {
    DataProviderDataTypes,
    DataProviderGetters,
    DataProviderUpdateInstructions,
    DataProviderSetters,
  } from 'shared/models/data-provider.model';
  import { NetworkableObject } from 'shared/models/network-object.model';
  /**
   *
   * Method to run to send clients updates for a specific data type outside of the `set<data_type>`
   * method. papi overwrites this function on the DataProviderEngine itself to emit an update based on
   * the `updateInstructions` and then run the original `notifyUpdateMethod` from the
   * `DataProviderEngine`.
   *
   * _＠example_ To run `notifyUpdate` function so it updates the Verse and Heresy data types (in a
   * data provider engine):
   *
   * ```typescript
   * this.notifyUpdate(['Verse', 'Heresy']);
   * ```
   *
   * _＠example_ You can log the manual updates in your data provider engine by specifying the
   * following `notifyUpdate` function in the data provider engine:
   *
   * ```typescript
   * notifyUpdate(updateInstructions) {
   *   papi.logger.info(updateInstructions);
   * }
   * ```
   *
   * Note: This function's return is treated the same as the return from `set<data_type>`
   *
   * _＠param_ `updateInstructions` Information that papi uses to interpret whether to send out
   * updates. Defaults to `'*'` (meaning send updates for all data types) if parameter
   * `updateInstructions` is not provided or is undefined. Otherwise returns `updateInstructions`.
   * papi passes the interpreted update value into this `notifyUpdate` function. For example, running
   * `this.notifyUpdate()` will call the data provider engine's `notifyUpdate` with
   * `updateInstructions` of `'*'`.
   *
   * _＠see_ {@link DataProviderUpdateInstructions} for more info on the `updateInstructions` parameter
   *
   * WARNING: Do not update a data type in its `get<data_type>` method (unless you make a base case)!
   * It will create a destructive infinite loop.
   */
  export type DataProviderEngineNotifyUpdate<TDataTypes extends DataProviderDataTypes> = (
    updateInstructions?: DataProviderUpdateInstructions<TDataTypes>,
  ) => void;
  /**
   * Addon type for IDataProviderEngine to specify that there is a `notifyUpdate` method on the data
   * provider engine. You do not need to specify this type unless you are creating an object that is
   * to be registered as a data provider engine and you need to use `notifyUpdate`.
   *
   * @see {@link DataProviderEngineNotifyUpdate} for more information on `notifyUpdate`.
   * @see {@link IDataProviderEngine} for more information on using this type.
   */
  export type WithNotifyUpdate<TDataTypes extends DataProviderDataTypes> = {
    /**
     *
     * Method to run to send clients updates for a specific data type outside of the `set<data_type>`
     * method. papi overwrites this function on the DataProviderEngine itself to emit an update based on
     * the `updateInstructions` and then run the original `notifyUpdateMethod` from the
     * `DataProviderEngine`.
     *
     * _＠example_ To run `notifyUpdate` function so it updates the Verse and Heresy data types (in a
     * data provider engine):
     *
     * ```typescript
     * this.notifyUpdate(['Verse', 'Heresy']);
     * ```
     *
     * _＠example_ You can log the manual updates in your data provider engine by specifying the
     * following `notifyUpdate` function in the data provider engine:
     *
     * ```typescript
     * notifyUpdate(updateInstructions) {
     *   papi.logger.info(updateInstructions);
     * }
     * ```
     *
     * Note: This function's return is treated the same as the return from `set<data_type>`
     *
     * _＠param_ `updateInstructions` Information that papi uses to interpret whether to send out
     * updates. Defaults to `'*'` (meaning send updates for all data types) if parameter
     * `updateInstructions` is not provided or is undefined. Otherwise returns `updateInstructions`.
     * papi passes the interpreted update value into this `notifyUpdate` function. For example, running
     * `this.notifyUpdate()` will call the data provider engine's `notifyUpdate` with
     * `updateInstructions` of `'*'`.
     *
     * _＠see_ {@link DataProviderUpdateInstructions} for more info on the `updateInstructions` parameter
     *
     * WARNING: Do not update a data type in its `get<data_type>` method (unless you make a base case)!
     * It will create a destructive infinite loop.
     */
    notifyUpdate: DataProviderEngineNotifyUpdate<TDataTypes>;
  };
  /**
   * The object to register with the DataProviderService to create a data provider. The
   * DataProviderService creates an {@link IDataProvider} on the papi that layers over this engine,
   * providing special functionality.
   *
   * See {@link DataProviderDataTypes} for information on how to make powerful types that work well
   * with Intellisense.
   *
   * Note: papi creates a `notifyUpdate` function on the data provider engine if one is not provided,
   * so it is not necessary to provide one in order to call `this.notifyUpdate`. However, TypeScript
   * does not understand that papi will create one as you are writing your data provider engine, so
   * you can avoid type errors with one of the following options:
   *
   * 1. If you are using a class to create a data provider engine, you can extend the
   *    {@link DataProviderEngine} class, and it will provide `notifyUpdate` for you:
   *
   * ```typescript
   * class MyDPE extends DataProviderEngine<MyDataTypes> implements IDataProviderEngine<MyDataTypes> {
   *   ...
   * }
   * ```
   *
   * 2. If you are using an object or class not extending {@link DataProviderEngine} to create a data
   *    provider engine, you can add a `notifyUpdate` function (and, with an object, add the
   *    {@link WithNotifyUpdate} type) to your data provider engine like so:
   *
   * ```typescript
   * const myDPE: IDataProviderEngine<MyDataTypes> & WithNotifyUpdate<MyDataTypes> = {
   *   notifyUpdate(updateInstructions) {},
   *   ...
   * }
   * ```
   *
   * OR
   *
   * ```typescript
   * class MyDPE implements IDataProviderEngine<MyDataTypes> {
   *   notifyUpdate(updateInstructions?: DataProviderEngineNotifyUpdate<MyDataTypes>) {}
   *   ...
   * }
   * ```
   *
   * @type `TDataTypes` - The data types that this data provider engine serves. For each data type
   *   defined, the engine must have corresponding `get<data_type>` and `set<data_type> function`
   *   functions.
   */
  export type IDataProviderEngine<
    TDataTypes extends DataProviderDataTypes = DataProviderDataTypes,
  > = NetworkableObject &
    /**
     * Set of all `set<data_type>` methods that a data provider engine must provide according to its
     * data types. papi overwrites this function on the DataProviderEngine itself to emit an update
     * after running the defined `set<data_type>` method in the DataProviderEngine.
     *
     * Note: papi requires that each `set<data_type>` method has a corresponding `get<data_type>`
     * method.
     *
     * Note: to make a data type read-only, you can always return false or throw from
     * `set<data_type>`.
     *
     * WARNING: Do not run this recursively in its own `set<data_type>` method! It will create as
     * many updates as you run `set<data_type>` methods.
     *
     * @see {@link DataProviderSetter} for more information
     */
    DataProviderSetters<TDataTypes> &
    /**
     * Set of all `get<data_type>` methods that a data provider engine must provide according to its
     * data types. Run by the data provider on `get<data_type>`
     *
     * Note: papi requires that each `set<data_type>` method has a corresponding `get<data_type>`
     * method.
     *
     * @see {@link DataProviderGetter} for more information
     */
    DataProviderGetters<TDataTypes> &
    Partial<WithNotifyUpdate<TDataTypes>>;
  export default IDataProviderEngine;
  /**
   *
   * Abstract class that provides a placeholder `notifyUpdate` for data provider engine classes. If a
   * data provider engine class extends this class, it doesn't have to specify its own `notifyUpdate`
   * function in order to use `notifyUpdate`.
   *
   * @see {@link IDataProviderEngine} for more information on extending this class.
   */
  export abstract class DataProviderEngine<TDataTypes extends DataProviderDataTypes>
    implements WithNotifyUpdate<TDataTypes>
  {
    notifyUpdate(updateInstructions?: DataProviderUpdateInstructions<TDataTypes>): void;
  }
}
declare module 'shared/models/extract-data-provider-data-types.model' {
  import { IDataProviderEngine } from 'shared/models/data-provider-engine.model';
  import { IDataProvider, IDisposableDataProvider } from 'shared/models/data-provider.interface';
  import { DataProviderInternal } from 'shared/models/data-provider.model';
  /**
   * Get the `DataProviderDataTypes` associated with the `IDataProvider` - essentially, returns
   * `TDataTypes` from `IDataProvider<TDataTypes>`.
   *
   * Works with generic types `IDataProvider`, `DataProviderInternal`, `IDisposableDataProvider`, and
   * `IDataProviderEngine` along with the `papi-shared-types` extensible interfaces `DataProviders`
   * and `DisposableDataProviders`.
   *
   * A data provider with no data types at all - a `projectInterface` made only of non-data methods,
   * such as `platform.extensionDataEnumeration` - resolves to `{}`. The `infer` branches cannot
   * recover `{}` on their own: the `get*`/`set*`/`subscribe*` mapped types over no keys simplify
   * away, leaving nothing to infer from, so without the explicit branch the result would be `never`,
   * which in a mapped type over its keys means _every_ key rather than none.
   */
  export type ExtractDataProviderDataTypes<TDataProvider> =
    TDataProvider extends IDataProvider<infer TDataProviderDataTypes>
      ? TDataProviderDataTypes
      : TDataProvider extends DataProviderInternal<infer TDataProviderDataTypes>
        ? TDataProviderDataTypes
        : TDataProvider extends IDisposableDataProvider<infer TDataProviderDataTypes>
          ? TDataProviderDataTypes
          : TDataProvider extends IDataProviderEngine<infer TDataProviderDataTypes>
            ? TDataProviderDataTypes
            : TDataProvider extends IDataProvider<{}>
              ? {}
              : never;
  export default ExtractDataProviderDataTypes;
}
declare module 'shared/models/feedback-report.model' {
  /**
   * Computer details sent with every feedback report. None of them identifies the user or the
   * computer; the computer name comes from `platform.getFeedbackComputerName` instead.
   *
   * @experimental
   */
  export type FeedbackSystemDetails = {
    /** Operating system platform, for example `win32`, `darwin` or `linux` */
    osPlatform: string;
    /** Operating system version */
    osVersion: string;
    /** CPU architecture, for example `x64` or `arm64` */
    osArch: string;
    /** Name of the active graphics device. Absent when it could not be determined in time. */
    graphicsDevice?: string;
    /** Version of the active graphics driver. Absent when it could not be determined in time. */
    graphicsDriver?: string;
    /** Scale factor of the primary display, for example `1.25`. Absent when unavailable. */
    displayScale?: number;
    /** Total physical memory in megabytes */
    totalMemoryMb: number;
    /** Memory in use by all of the app's processes in megabytes. Absent when unavailable. */
    appMemoryMb?: number;
  };
  /**
   * Recent log text attached to a feedback report. Personal: callers need the user's consent before
   * reading this or sending it anywhere.
   *
   * @experimental
   */
  export type FeedbackLogs = {
    /**
     * The newest part of the current log file, at most 1 MB. A cut log starts with a note saying so.
     * Absent when it could not be read in time.
     */
    log?: string;
    /**
     * The newest part of the previous log file, at most 1 MB. A cut log starts with a note saying so.
     * Absent when there is none or it could not be read in time.
     */
    previousLog?: string;
  };
  /**
   * Kind of feedback a user submits through Usersnap.
   *
   * @experimental
   */
  export type FeedbackType = 'BugReport' | 'Idea';
}
declare module 'shared/models/extension-host-lifecycle.model' {
  import type { Schema } from 'shared/models/openrpc.model';
  /**
   * Why the extension host stopped without main asking it to.
   *
   * - `'lost-connection'`: the extension host lost its connection to main and ended itself, since it
   *   cannot do anything without that connection.
   * - `'crashed'`: any other exit main did not request — an OS signal, an out-of-memory kill, a native
   *   crash, or a non-zero exit during startup — and a restart that could not start a new process.
   *
   * @experimental
   */
  export type ExtensionHostStopReason = 'lost-connection' | 'crashed';
  /**
   * Payload of the {@link EVENT_NAME_ON_DID_STOP_EXTENSION_HOST} network event and the answer of
   * `platform.getExtensionHostStoppedState`. Carries the reason only; the exit code, signal and pid
   * stay in main's log.
   *
   * @experimental
   */
  export type ExtensionHostStoppedEvent = {
    reason: ExtensionHostStopReason;
  };
  /**
   * OpenRPC schema of an {@link ExtensionHostStoppedEvent}, shared by every registration that sends
   * one over the network. Frozen throughout, so a registration cannot change it for the others.
   *
   * @experimental
   */
  export const EXTENSION_HOST_STOPPED_EVENT_SCHEMA: Schema;
  /**
   * Name of the network event main emits when the extension host stops without being asked to. Not
   * emitted for a restart main itself requested (`platform.restartExtensionHost`, the dev-mode file
   * watcher) or while the app is shutting down. Every window shows its "extensions have stopped"
   * notice on it.
   *
   * @experimental
   */
  export const EVENT_NAME_ON_DID_STOP_EXTENSION_HOST = 'platform.onDidStopExtensionHost';
  /**
   * Name of the network event the extension host emits once its extensions have initialized. No
   * payload. Emitted by every extension host process, including the first; its use is the readiness
   * signal a window waits for after `platform.restartExtensionHost`, since that command settles at
   * fork time, long before the new process can serve anything.
   *
   * @experimental
   */
  export const EVENT_NAME_ON_DID_START_EXTENSION_HOST = 'platform.onDidStartExtensionHost';
  /**
   * How long after a restart begins a new extension host may take to announce its start
   * ({@link EVENT_NAME_ON_DID_START_EXTENSION_HOST}) before it is no longer waited for. A dev build
   * needs about a minute to transpile and activate extensions; a packaged build is faster.
   *
   * Main and the windows share it so they give up at about the same time: main, timing from when the
   * restart began, stops treating the restart as in flight (a further `platform.restartExtensionHost`
   * call then starts a new restart instead of joining it), and a window's stopped notice stops
   * waiting and shows the restart as unconfirmed.
   *
   * @experimental
   */
  export const EXTENSION_HOST_RESTART_READY_TIMEOUT_MS = 90000;
  /**
   * Name of the network event main emits when the app quits. No payload. On an explicit quit (Cmd+Q,
   * the Quit menu item, `platform.quit` or `platform.restart`) it is emitted before any window is
   * destroyed, and a window uses it to read the death of its own connection a moment later as the app
   * going away rather than as a failure.
   *
   * When closing windows shuts the app down instead (a close-all from the primary window's close
   * button, or closing the last window on Windows and Linux), it is emitted only after every window
   * is gone, so no window sees it. Those windows need no hint: each one's connection was closed
   * cleanly, as a normal close rather than a failure, before the window was destroyed. Other peers,
   * such as the extension host, still receive it. Best effort even on an explicit quit: delivery is
   * asynchronous and a window may be gone before it arrives, so a subscriber must still cope without
   * it.
   *
   * @experimental
   */
  export const EVENT_NAME_ON_WILL_SHUT_DOWN = 'platform.onWillShutDown';
}
declare module 'shared/models/docking-framework.model' {
  import { MutableRefObject, ReactNode } from 'react';
  import { WebViewDefinition, WebViewDefinitionUpdateInfo } from 'shared/models/web-view.model';
  import { LocalizeKey } from 'platform-bible-utils';
  /**
   * Opaque object representing a saved dock layout. Treat this as a black box: it round-trips through
   * `localStorage` and back into the dock layout component, but no consumer should inspect its
   * contents. The renderer's `platform-dock-layout` is the only place that knows the real shape (it
   * is `LayoutBase` from `rc-dock`).
   *
   * Kept opaque here so this shared model does not have to import from `rc-dock`, which keeps
   * `papi.d.ts` (and therefore every extension's typecheck) free of the rc-dock dependency.
   *
   * Eventually, to decouple further from rc-dock, we may implement this as our own layout format and
   * convert to/from `LayoutBase` at the dock layout boundary.
   */
  export type LayoutInfo = Record<string, unknown>;
  /** Information about a layout change passed from the dock layout to the web view service. */
  export type LayoutChangeInfo = {
    /**
     * Whether the most recent layout change closed a web view. When `true`, `webViewDefinition` is
     * the definition of the web view that was just closed.
     */
    didCloseWebView: boolean;
    /**
     * The web view definition associated with the layout change, if the change involved a web view.
     * `undefined` for non-web-view tabs and for changes that don't target a single tab.
     */
    webViewDefinition?: WebViewDefinition;
  };
  /**
   * Saved information used to recreate a tab.
   *
   * - {@link TabLoader} loads this into {@link TabInfo}
   * - {@link TabSaver} saves {@link TabInfo} into this
   */
  export type SavedTabInfo = {
    /**
     * Tab ID - a unique identifier that identifies this tab. If this tab is a WebView, this ID will
     * match the `WebViewDefinition.id`
     */
    id: string;
    /** Type of tab - indicates what kind of built-in tab this info represents */
    tabType: string;
    /** Data needed to load the tab */
    data?: unknown;
  };
  /** {@link SavedTabInfo.tabType} for web view tabs. A web view tab's id matches its `WebViewId` */
  export const TAB_TYPE_WEBVIEW = 'webView';
  /**
   * Information that Platform.Bible uses to create a tab in the dock layout.
   *
   * - {@link TabLoader} loads {@link SavedTabInfo} into this
   * - {@link TabSaver} saves this into {@link SavedTabInfo}
   */
  export type TabInfo = SavedTabInfo & {
    /**
     * Url of image to show on the title bar of the tab
     *
     * Defaults to the software's standard logo.
     */
    tabIconUrl?: string;
    /**
     * Name of a lucide icon (kebab-case, e.g. `refresh-cw`) to show on the title bar of the tab
     * instead of {@link tabIconUrl}. The icons the platform can show are listed in `LUCIDE_ICON_NAMES`
     * (exported from `platform-bible-react/experimental`). An unknown name is ignored, so
     * {@link tabIconUrl} (and then the standard logo) is shown instead.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    tabIconName?: string;
    /**
     * Text to show (or a localizeKey that will automatically be localized) on the title bar of the
     * tab
     */
    tabTitle: string | LocalizeKey;
    /** Text to show when hovering over the title bar of the tab */
    tabTooltip?: string;
    /** The last time (`Date.now()`) the tab was instructed to flash its contents in the UI. */
    flashTriggerTime?: number;
    /** Content to show inside the tab. */
    content: ReactNode;
    /** (optional) Minimum width that the tab can become in CSS `px` units */
    minWidth?: number;
    /** (optional) Minimum height that the tab can become in CSS `px` units */
    minHeight?: number;
    /** Last known focused element. Used for restoring focus in the tab */
    lastFocusedElement?: HTMLElement;
    /**
     * Whether this tab can be closed by the user (shows the tab's close button and allows closing it
     * with a middle click anywhere on its header). Set to `false` for tabs that must always remain
     * open, such as views that are part of the default layout.
     *
     * Note: this default is applied by consumers (treat `undefined` as `true`, e.g. `isClosable ??
     * true`), not enforced by the type.
     *
     * @default true
     */
    isClosable?: boolean;
  };
  /**
   * Function that takes a {@link SavedTabInfo} and creates a Platform.Bible tab out of it. Each type
   * of tab must provide a {@link TabLoader}.
   *
   * For now all tab creators must do their own data type verification
   */
  export type TabLoader = (savedTabInfo: SavedTabInfo) => TabInfo;
  /**
   * Function that takes a Platform.Bible tab and creates a saved tab out of it. Each type of tab can
   * provide a {@link TabSaver}. If they do not provide one, the properties added by `TabInfo` are
   * stripped from TabInfo by `saveTabInfoBase` before saving (so it is just a {@link SavedTabInfo}).
   *
   * @param tabInfo The Platform.Bible tab to save
   * @returns The saved tab info for Platform.Bible to persist. If `undefined`, does not save the tab
   */
  export type TabSaver = (tabInfo: TabInfo) => SavedTabInfo | undefined;
  export const DIRECTION_NEXT_TAB: 'nextTab';
  export const DIRECTION_PREVIOUS_TAB: 'previousTab';
  export const DIRECTION_NEXT_TAB_OR_GROUP: 'nextTabOrGroup';
  export const DIRECTION_PREVIOUS_TAB_OR_GROUP: 'previousTabOrGroup';
  export const DIRECTION_NEAR_TAB_OR_NEXT_GROUP: 'nearTabOrNextGroup';
  export const DIRECTION_NEXT_TAB_GROUP: 'nextTabGroup';
  export const DIRECTION_PREVIOUS_TAB_GROUP: 'previousTabGroup';
  /**
   *
   * Direction relative to a tab pointing to another tab. Can be used to navigate between tabs in the
   * dock layout. These directions are for navigating to a tab directly before or after the current
   * tab, which may be within the same tab group or may cross tab groups. For directions that can also
   * navigate to tabs specifically in other tab groups, see {@link DirectionFromTab}.
   *
   * Note: In the following descriptions, "forward"/"next" means right in LTR and left in RTL, and
   * "backward"/"previous" means left in LTR and right in RTL
   *
   * - `nextTab` - go forward one tab. If there are no more tabs after this tab in this tab's tab group,
   *   go to the backward-most tab in the next tab group (useful for cycling through all tabs)
   * - `previousTab` - go backward one tab. If there are no more tabs before this tab in this tab's tab
   *   group, go to the forward-most tab in the previous tab group (useful for cycling through all
   *   tabs)
   * - `nextTabOrGroup` - go forward one tab. If there are no more tabs after this tab in this tab's tab
   *   group, go to the active tab in the next tab group
   * - `previousTabOrGroup` - go backward one tab. If there are no more tabs before this tab in this
   *   tab's tab group, go to the active tab in the previous tab group
   * - `nearTabOrNextGroup` - go forward or backward one tab if there is another in the same tab group.
   *   If there are no more tabs in this tab's tab group, go to the active tab in the next tab group
   *   (useful for closing a tab)
   */
  export const DIRECTION_FROM_TAB_ADJACENT: readonly [
    'nextTab',
    'previousTab',
    'nextTabOrGroup',
    'previousTabOrGroup',
    'nearTabOrNextGroup',
  ];
  /**
   *
   * Direction relative to a tab pointing to another tab. Can be used to navigate between tabs in the
   * dock layout. These directions are for navigating to a tab directly before or after the current
   * tab, which may be within the same tab group or may cross tab groups. For directions that can also
   * navigate to tabs specifically in other tab groups, see {@link DirectionFromTab}.
   *
   * Note: In the following descriptions, "forward"/"next" means right in LTR and left in RTL, and
   * "backward"/"previous" means left in LTR and right in RTL
   *
   * - `nextTab` - go forward one tab. If there are no more tabs after this tab in this tab's tab group,
   *   go to the backward-most tab in the next tab group (useful for cycling through all tabs)
   * - `previousTab` - go backward one tab. If there are no more tabs before this tab in this tab's tab
   *   group, go to the forward-most tab in the previous tab group (useful for cycling through all
   *   tabs)
   * - `nextTabOrGroup` - go forward one tab. If there are no more tabs after this tab in this tab's tab
   *   group, go to the active tab in the next tab group
   * - `previousTabOrGroup` - go backward one tab. If there are no more tabs before this tab in this
   *   tab's tab group, go to the active tab in the previous tab group
   * - `nearTabOrNextGroup` - go forward or backward one tab if there is another in the same tab group.
   *   If there are no more tabs in this tab's tab group, go to the active tab in the next tab group
   *   (useful for closing a tab)
   */
  export type DirectionFromTabAdjacent = (typeof DIRECTION_FROM_TAB_ADJACENT)[number];
  /**
   *
   * Direction relative to a tab pointing to another tab. Can be used to navigate between tabs in the
   * dock layout. In addition to navigating sequentially between tabs, these directions can navigate
   * to tabs specifically in other tab groups. For directions that only navigate to a tab directly
   * before or after the current tab, see {@link DirectionFromTabAdjacent}.
   *
   * Note: In the following descriptions, "forward"/"next" means right in LTR and left in RTL, and
   * "backward"/"previous" means left in LTR and right in RTL
   *
   * - See {@link DirectionFromTabAdjacent} for directions that look for a tab directly before or after
   *   the current tab, which may be in the same or a different tab group
   * - `nextTabGroup` - go to the active tab in the tab group forward from the tab group this tab is in
   * - `previousTabGroup` - go to the active tab in the tab group backward from the tab group this tab
   *   is in
   */
  export const DIRECTION_FROM_TAB: readonly [
    'nextTab',
    'previousTab',
    'nextTabOrGroup',
    'previousTabOrGroup',
    'nearTabOrNextGroup',
    'nextTabGroup',
    'previousTabGroup',
  ];
  /**
   *
   * Direction relative to a tab pointing to another tab. Can be used to navigate between tabs in the
   * dock layout. In addition to navigating sequentially between tabs, these directions can navigate
   * to tabs specifically in other tab groups. For directions that only navigate to a tab directly
   * before or after the current tab, see {@link DirectionFromTabAdjacent}.
   *
   * Note: In the following descriptions, "forward"/"next" means right in LTR and left in RTL, and
   * "backward"/"previous" means left in LTR and right in RTL
   *
   * - See {@link DirectionFromTabAdjacent} for directions that look for a tab directly before or after
   *   the current tab, which may be in the same or a different tab group
   * - `nextTabGroup` - go to the active tab in the tab group forward from the tab group this tab is in
   * - `previousTabGroup` - go to the active tab in the tab group backward from the tab group this tab
   *   is in
   */
  export type DirectionFromTab = (typeof DIRECTION_FROM_TAB)[number];
  /**
   * Checks if the specified direction is a valid {@link DirectionFromTab}.
   *
   * @param direction The direction to check
   * @returns True if the direction is a valid {@link DirectionFromTab}, false otherwise
   */
  export function isDirectionFromTab(direction: unknown): direction is DirectionFromTab;
  /** Information about a tab in a panel */
  interface TabLayout {
    type: 'tab';
    /** Id of the parent dock box that the tab belongs to */
    parentTabGroupId?: string;
  }
  /**
   * Indicates where to display a floating window
   *
   * - `cascade` - place the window a bit below and to the right of the previously created floating
   *   window
   * - `center` - center the window in the dock layout
   */
  type FloatPosition = 'cascade' | 'center';
  /** The dimensions for a floating tab in CSS `px` units */
  export type FloatSize = {
    width: number;
    height: number;
  };
  /** Information about a floating window */
  export interface FloatLayout {
    type: 'float';
    floatSize?: FloatSize;
    /** Where to display the floating window. Defaults to `cascade` */
    position?: FloatPosition;
  }
  export type PanelDirection =
    | 'left'
    | 'right'
    | 'bottom'
    | 'top'
    | 'before-tab'
    | 'after-tab'
    | 'maximize'
    | 'move'
    | 'active'
    | 'update';
  /**
   * Information about a panel: a tab opened beside the tab group holding `targetTabId`, or beside
   * that tab itself. When no `targetTabId` is given (or it is not in this window), the target is the
   * tab most recently opened as a `'tab'` or re-opened in this window, else the first tab in it.
   *
   * `before-tab` and `after-tab` add the tab, as the active tab, to the target's own tab group, just
   * before or after the target. This holds whether that group is docked, floating, or maximized. A
   * group that cannot take the tab gets it beside the group instead, as `left` would for
   * `before-tab`, or `right` for `after-tab`. Such a group is one of Simple mode's fixed columns, or
   * a group that holds another kind of tab. Either way, `before-tab` lands on the target's
   * reading-start side and `after-tab` on its reading-end side.
   *
   * For `left`, `right`, `top`, or `bottom`, when the target's tab group is docked, the tab is added,
   * as its active tab, to the tab group directly on the `direction` side instead of a new group being
   * created, if that group can take it: it sits beside the target's group (a group touching it only
   * at a corner does not count), has at least one tab, holds the same kind of tab, is not one of
   * Simple mode's fixed columns, and is at least as wide (as tall for `top` and `bottom`) as a new
   * group beside the target would be. Otherwise the tab opens as a new group beside the target's
   * group.
   *
   * For `left`, `right`, `top`, or `bottom`, when the target's tab group is floating or maximized,
   * the tab opens as a new group at the reading-end edge of the dock area (the right, or the left in
   * a right-to-left UI), whichever side was asked for, and a floating target that would cover that
   * group is moved aside. `left` and `right` are mirrored in a right-to-left UI.
   *
   * A target in another application window is placed by these same rules in the window that holds it.
   */
  interface PanelLayout {
    type: 'panel';
    /**
     * Where to open, in reading order. A side opens beside the target's tab group: `right` is the
     * reading-end side, which is the left in a right-to-left UI. `before-tab` and `after-tab` open in
     * the target's own tab group, just before or after the target in its tab order, which is reading
     * order as for {@link DirectionFromTab}: `after-tab` puts the tab where `nextTab` from the target
     * goes.
     */
    direction?: PanelDirection;
    /**
     * If undefined (or not in this window), the panel is placed relative to the tab most recently
     * opened as a `'tab'` or re-opened in this window, else the first tab in it.
     */
    targetTabId?: string;
  }
  interface ReplaceTabLayout {
    type: 'replace-tab';
    /** The ID of the tab to replace */
    targetTabId: string;
  }
  /**
   * Information about opening a tab in its own application window.
   *
   * In Simple mode — which is single-window by design — this degrades to `'tab'`: the web view opens
   * as a normal tab in the window the user is working in. An interface mode that cannot be read takes
   * the same degraded path rather than failing the open, so a caller in Power mode can get a tab
   * instead of a window when the mode read fails.
   *
   * It degrades the same way for an open that also passed `existingId: '?'` whose reuse search could
   * not be answered because some window was unreachable. Such an open goes ahead rather than failing,
   * accepting that it may be making a second copy of a web view that already exists somewhere — and a
   * duplicate as a tab is one the user can see and close, where a duplicate as a window takes the
   * screen and OS focus and can hide the original behind it.
   *
   * @experimental This type is unstable and may change or disappear without notice
   */
  export interface WindowLayout {
    type: 'window';
  }
  /** Information about how a Platform.Bible tab fits into the dock layout */
  export type Layout = TabLayout | FloatLayout | PanelLayout | ReplaceTabLayout | WindowLayout;
  /** Props that are passed to the web view tab component */
  export type WebViewTabProps = WebViewDefinition;
  /**
   * Async callback invoked by the dock layout component when the layout changes. The web view service
   * implements this to persist the layout and to emit web-view lifecycle events.
   *
   * @param newLayout The changed layout to save.
   * @param currentTabId The tab being changed, if a single tab is identifiable.
   * @param changeInfo Optional metadata about the change (e.g. whether a web view was closed). Only
   *   populated when meaningful — for example, calls from `loadLayout` pass only `newLayout`.
   * @returns Promise that resolves when the service has finished handling the change.
   */
  export type OnLayoutChange = (
    newLayout: LayoutInfo,
    currentTabId?: string,
    changeInfo?: LayoutChangeInfo,
  ) => Promise<void>;
  /** Properties related to the dock layout */
  export type PapiDockLayout = {
    /**
     * A ref to a function that runs when the layout changes. We set this ref to our
     * {@link onLayoutChange} function
     */
    onLayoutChangeRef: MutableRefObject<OnLayoutChange | undefined>;
    /**
     * Apply a saved layout to the dock. Used by the web view service when restoring layouts from
     * persistent storage. Does not invoke `onLayoutChangeRef`.
     *
     * @param layout Saved layout to apply
     */
    loadLayout: (layout: LayoutInfo) => void;
    /**
     * Find the ID of the first open web view whose `webViewType` matches the one supplied.
     *
     * @param webViewType The web view type to search for
     * @param projectId Optionally limits the search to web views showing a given project
     * @returns The WebViewDefinition of the matching web view, or `undefined` if no web view of that
     *   type is open
     * @experimental The optional `projectId` filter is new; the rest of this member is
     *   long-established.
     */
    findFirstWebViewDefinitionByType: (
      webViewType: string,
      projectId?: string,
    ) => WebViewDefinition | undefined;
    /**
     * Add or update a tab in the layout
     *
     * @param savedTabInfo Info for tab to add or update
     * @param layout Information about where to put a new tab
     * @param shouldBringToFront If true, the tab will be brought to the front and unobscured by other
     *   tabs. Defaults to `true`
     * @returns If tab added, final layout used to display the new tab. If existing tab updated,
     *   `undefined`
     */
    addTabToDock: (
      savedTabInfo: SavedTabInfo,
      layout: Layout,
      shouldBringToFront?: boolean,
    ) => Layout | undefined;
    /**
     * Add or update a webview in the layout
     *
     * @param webView Web view to add or update
     * @param layout Information about where to put a new webview
     * @param shouldBringToFront If true, the tab will be brought to the front and unobscured by other
     *   tabs. Defaults to `true`
     * @param activateWithoutDocumentFocus If true, the tab is made active in its tab group without
     *   taking document focus. Focusing a tab focuses its web view's iframe, and a `focus()` inside a
     *   window that does not hold OS focus sets that document's active element without activating the
     *   window — latently, until the window is next activated — so a window opened deliberately in
     *   the background docks its content without taking that latent focus, leaving who owns the caret
     *   to be decided when the window is actually raised. Left unspecified, this defaults to whether
     *   this window is still awaiting its first activation.
     * @returns If WebView added, final layout used to display the new webView. If existing webView
     *   updated, `undefined`
     * @experimental The optional `activateWithoutDocumentFocus` parameter is new; the rest of this
     *   member is long-established.
     */
    addWebViewToDock: (
      webView: WebViewTabProps,
      layout: Layout,
      shouldBringToFront?: boolean,
      activateWithoutDocumentFocus?: boolean,
    ) => Layout | undefined;
    /**
     * Remove a tab in the layout
     *
     * @param tabId ID of the tab to remove
     */
    removeTabFromDock: (tabId: string) => boolean;
    /**
     * Float a tab in the layout
     *
     * @param tabId ID of the tab to float
     */
    floatTabById: (tabId: string) => void;
    /**
     * Get the WebView definitions for every open WebView tab across the dock layout.
     *
     * Used by consumers (e.g. ProjectSelector) that need to seed initial state at mount time.
     * `papi.webViews.onDidOpenWebView` does not replay for tabs already open at subscription time, so
     * subscribers that mount after some tabs are already open need this enumeration to bootstrap.
     *
     * @returns Array of WebView definitions, one per currently-open WebView tab. Empty array when the
     *   dock layout has no WebView tabs.
     */
    getAllWebViewDefinitions: () => WebViewDefinition[];
    /**
     * Counts every open tab in the dock layout, of any type — not only web views.
     *
     * Used to tell whether moving a tab out of a window would leave that window with nothing at all,
     * which depends on every tab it holds, not only on its web views.
     *
     * @returns The number of tabs open anywhere in the layout, whatever its docking state
     * @experimental
     */
    getOpenTabCount: () => number;
    /**
     * Gets the WebView definition for the web view with the specified ID
     *
     * @param webViewId The ID of the WebView whose web view definition to get
     * @returns WebView definition with the specified ID or undefined if not found
     */
    getWebViewDefinition: (webViewId: string) => WebViewDefinition | undefined;
    /**
     * Updates the tab with the specified id with the specified properties. No need to have all the
     * tab info; just specify the properties you want to update.
     *
     * WARNING: This does not work well with `tab.data` `WebViewDefinition` information. Use
     * `updateWebViewDefinition` for that instead
     *
     * @param tabId ID of the tab to update
     * @param partialTabInfo Partial tab info to update. Any unspecified properties will stay the same
     * @param shouldBringToFront If true, the tab will flash, will be brought to the front, and will
     *   be unobscured by other tabs. Defaults to `false`
     * @returns Updated tab info or `undefined` if the tab was not found
     * @throws If the item found in the dock layout with the specified ID is not a tab
     */
    updateTabPartial: (
      tabId: string,
      partialTabInfo: Partial<TabInfo>,
      shouldBringToFront?: boolean,
    ) => TabInfo | undefined;
    /**
     * Updates the WebView with the specified ID with the specified properties
     *
     * @param webViewId The ID of the WebView to update
     * @param updateInfo Properties to update on the WebView. Any unspecified properties will stay the
     *   same. Note: `state` will be treated like any other property, meaning it will be overwritten
     *   completely if specified here and the object is referentially different from the current state
     *   object. It is not compared deeply (because we are working across contexts, where `deepEqual`
     *   doesn't always work well) or merged (so we can remove properties from `state`).
     * @param shouldBringToFront If true, the tab will be brought to the front and unobscured by other
     *   tabs. Defaults to `false`
     * @param activateWithoutDocumentFocus If true, a tab brought to the front is made active without
     *   being given document focus. For content arriving in a window the user has not activated:
     *   focusing the tab focuses its iframe, and a `focus()` call inside a window that does not hold
     *   OS focus sets that document's active element without raising the window — so without this,
     *   whichever tab's content focuses last would claim the caret the moment the window is finally
     *   raised, rather than the tab the raise is actually showing. Left unspecified, this defaults to
     *   whether this window is still awaiting its first activation.
     * @returns True if successfully found the WebView to update; false otherwise
     * @experimental The optional `activateWithoutDocumentFocus` parameter is new; the rest of this
     *   member is long-established.
     */
    updateWebViewDefinition: (
      webViewId: string,
      updateInfo: WebViewDefinitionUpdateInfo,
      shouldBringToFront?: boolean,
      activateWithoutDocumentFocus?: boolean,
    ) => boolean;
    /**
     * Gets info for a tab in a direction from the source tab.
     *
     * @param sourceTabId ID of tab to go from to get to destination tab
     * @param direction Direction to go from the source tab to get to the destination tab
     * @returns Info for the destination tab or `undefined` if source tab or destination tab is not
     *   found
     * @throws If the item found in the dock layout with the source tab ID is not a tab
     * @throws If the item found in the dock layout with the destination tab ID is not a tab
     */
    getTabInfoByDirectionFromTab: (
      sourceTabId: string,
      direction: DirectionFromTab,
    ) => TabInfo | undefined;
    /**
     * Gets info for the tab that contains the specified DOM element
     *
     * @param tabElement The DOM element in the tab whose info to get
     * @returns Info for the tab in question or `undefined` if tab is not found
     * @throws If found a tab id in the DOM but there was no corresponding tab info in the dock layout
     */
    getTabInfoByElement: (tabElement: Element) => TabInfo | undefined;
    /**
     * Gets info for the tab with the specified ID
     *
     * @param tabId The ID of the tab whose info to get
     * @returns Info for the tab in question or `undefined` if tab is not found
     * @throws If the item found in the dock layout with the specified ID is not a tab
     */
    getTabInfoById: (tabId: string) => TabInfo | undefined;
    /**
     * Whether this dock holds the tab or tab group with the given ID.
     *
     * Tabs and tab groups are looked up the same way, so one question answers for either kind of ID.
     * Every kind of tab counts, not only WebView tabs.
     *
     * @param tabOrTabGroupId ID of the tab or tab group to look for
     * @returns `true` if this dock holds it, `false` otherwise
     * @experimental
     */
    containsTab: (tabOrTabGroupId: string) => boolean;
    /**
     * Sets an existing tab as the active tab in its tab group, makes sure it is unobscured by other
     * tabs, and sets the document focus in that tab
     *
     * @param tabId ID of the tab to set active and focused
     * @param activateWithoutDocumentFocus If true, the tab is made active in its tab group without
     *   taking document focus. Every mounted panel and every loaded web view asks to be focused, and
     *   a `focus()` call inside a window that does not hold OS focus only sets that document's active
     *   element — it does not raise the window — so without this, whichever tab's content focuses
     *   last would claim the caret the moment a window still awaiting its first activation is finally
     *   raised. Left unspecified, this defaults to whether this window is still awaiting its first
     *   activation.
     * @returns `true` if successfully found tab to update, `false` otherwise
     * @experimental The optional `activateWithoutDocumentFocus` parameter is new; the rest of this
     *   member is long-established.
     */
    focusTab: (tabId: string, activateWithoutDocumentFocus?: boolean) => boolean;
    /**
     * The layout to use as the default layout if the dockLayout doesn't have a layout loaded.
     *
     * TODO: This should be removed and the `testLayout` imported directly in this file once this
     * service is refactored to split the code between processes. The only reason this is passed from
     * `platform-dock-layout.component.tsx` is that we cannot import `testLayout` here since this
     * service is currently all shared code. Refactor should happen in PT-2799
     */
    testLayout: LayoutInfo;
    /**
     * The layout to load when `platform.interfaceMode` is `'simple'`.
     *
     * TODO: Same as `testLayout` — should be imported directly once PT-2799 is resolved.
     */
    simpleLayout: LayoutInfo;
  };
}
declare module 'shared/services/window.service-model' {
  import { OnDidDispose, UnsubscriberAsync, PlatformError } from 'platform-bible-utils';
  import {
    DataProviderDataType,
    DataProviderSubscriberOptions,
    DataProviderUpdateInstructions,
  } from 'shared/models/data-provider.model';
  import { IDataProvider } from 'shared/models/data-provider.interface';
  import { DirectionFromTab } from 'shared/models/docking-framework.model';
  /**
   *
   * This name identifies the window data provider on the papi. Every window registers a provider of
   * its own under a window-scoped name — this name with the window's id appended — and what you get
   * from this property depends on where you read it.
   *
   * From a renderer or a web view, it is that window's own scoped name, so the provider found by it
   * — with the useData hook, for instance — both reports and changes the focus of the window you
   * are in. Read it from `papi.window` and use it as it comes.
   *
   * From the extension host, which runs in no window, it is the bare unscoped name. That name
   * resolves to whichever window the router is currently targeting, so two reads can answer for
   * different windows. The bare {@link windowServiceProviderName} constant behaves the same way
   * wherever it is imported. To act on one particular window from there,
   * `platform.getFocusedWindowId` reports which window has focus.
   */
  export const windowServiceProviderName = 'platform.windowServiceDataProvider';
  export const windowServiceObjectToProxy: Readonly<{
    /**
     *
     * This name identifies the window data provider on the papi. Every window registers a provider of
     * its own under a window-scoped name — this name with the window's id appended — and what you get
     * from this property depends on where you read it.
     *
     * From a renderer or a web view, it is that window's own scoped name, so the provider found by it
     * — with the useData hook, for instance — both reports and changes the focus of the window you
     * are in. Read it from `papi.window` and use it as it comes.
     *
     * From the extension host, which runs in no window, it is the bare unscoped name. That name
     * resolves to whichever window the router is currently targeting, so two reads can answer for
     * different windows. The bare {@link windowServiceProviderName} constant behaves the same way
     * wherever it is imported. To act on one particular window from there,
     * `platform.getFocusedWindowId` reports which window has focus.
     */
    dataProviderName: 'platform.windowServiceDataProvider';
    /**
     * Get the id of the window this code is currently running in.
     *
     * Works from the renderer and from inside a web view. A web view's iframe has no window id of its
     * own; it reaches this through the `papi` object it shares with the renderer hosting it, and this
     * code runs as part of that renderer — so it answers with the id of the window the web view is
     * in. Returns `undefined` in the extension host, which has no window of its own.
     *
     * This answers a different question than `platform.getFocusedWindowId`, which reports which
     * window the user is currently looking at — that call returns a _different_ window's id whenever
     * this one is not the focused window.
     *
     * @returns The id of the current window, or `undefined` if there is no current window (e.g. in
     *   the extension host)
     * @experimental This method is unstable and may change or disappear without notice
     */
    getWindowId(): string | undefined;
  }>;
  /** A window's focus is on a WebView iframe with the specified id */
  export type FocusSubjectWebView = {
    focusType: 'webView';
    /** ID of the WebView in focus (its tab ID is the same) */
    id: string;
  };
  /**
   * A window's focus is somewhere in a tab (header, toolbar, menu, content, etc.)
   *
   * Note that the focused tab could be a WebView, in which case the tab is focused but it is not
   * focused in the WebView's iframe
   */
  export type FocusSubjectTab = {
    focusType: 'tab';
    /** The type of tab. `webView` if it is a WebView tab. */
    tabType: 'webView' | string;
    /** ID of the tab in focus (if this is a WebView, its WebView ID is the same) */
    id: string;
  };
  /** A window's focus is somewhere not in a tab (app menu, app toolbar, etc.) */
  export type FocusSubjectOther = {
    focusType: 'other';
  };
  /** Current item that is the subject of top-level focus in a window */
  export type FocusSubject = FocusSubjectWebView | FocusSubjectTab | FocusSubjectOther;
  /**
   * Gets the id of the web view a focus subject refers to, if it refers to one: either the web view
   * itself (`focusType: 'webView'`) or a web view's tab (`focusType: 'tab'` with
   * {@link TAB_TYPE_WEBVIEW}; a web view tab's id is the same as its `WebViewId`). Returns `undefined`
   * for focus subjects that do not refer to a web view.
   *
   * Shared so every consumer that projects a focus subject to a web view id (e.g. the window
   * service's last-selected tracking and `platform.openBookChapterControl`) stays in lockstep when
   * focus subject shapes change. Extensions cannot import this at runtime, so the Scripture editor
   * keeps its own copy (`getEditorFocusLocation` in `platform-scripture-editor.web-view.utils.ts`):
   * update it too.
   */
  export function getWebViewIdFromFocusSubject(focusSubject: FocusSubject): string | undefined;
  /**
   * A raw input gesture in the app window that transient overlays (context menus, command palettes,
   * dismissable popovers) treat as a request to dismiss.
   *
   * - `'mouseDown'` — a mouse button went down anywhere in the window
   * - `'escape'` — the Escape key went down anywhere in the window
   *
   * These two gestures are deliberately the ONLY inputs this type can describe. Do not add other keys
   * or richer mouse detail — see the security note on {@link EVENT_NAME_ON_DID_APP_WINDOW_INPUT}.
   *
   * @experimental
   */
  export type AppWindowInputKind = 'mouseDown' | 'escape';
  /**
   * Payload of the {@link EVENT_NAME_ON_DID_APP_WINDOW_INPUT} network event.
   *
   * Deliberately carries nothing but which of the two gestures happened — no key identity, no mouse
   * coordinates, button, or target. See the security note on
   * {@link EVENT_NAME_ON_DID_APP_WINDOW_INPUT} before adding fields.
   *
   * @experimental
   */
  export type AppWindowInputEvent = {
    /** Which input gesture happened */
    kind: AppWindowInputKind;
  };
  /**
   * Name of the network event the main process emits for every mouse-down and every Escape key-down
   * in the app window.
   *
   * The main process's `before-mouse-event`/`before-input-event` hooks see input in EVERY frame,
   * including WebView iframes whose events never reach the parent document. Overlays render in the
   * parent document, so this event is the only way they learn that a click landed inside a WebView.
   * Escape is announced without `preventDefault`, so the focused frame still receives the key and can
   * act on it too.
   *
   * SECURITY: network events are visible to every process and every extension, and the hooks feeding
   * this one see ALL input in the window — including keystrokes typed into other extensions' web
   * views. The announcement is therefore restricted to the two overlay-dismissal gestures, with no
   * key identity, coordinates, or any other detail, so the event cannot be used as a keylogger or to
   * surveil user input. Do not broaden what is announced here without a security review.
   */
  export const EVENT_NAME_ON_DID_APP_WINDOW_INPUT = 'platform.onDidAppWindowInput';
  /**
   * Payload of the {@link EVENT_NAME_ON_DID_CHANGE_FOCUSED_WINDOW_ID} network event.
   *
   * @experimental
   */
  export type FocusedWindowIdEvent = {
    /**
     * The window the main process considers focused, or `undefined` if no window of this application
     * currently does. Survives the whole application losing OS focus (e.g. the user alt-tabbing to
     * another application) — it names the window the user was last working in, not whether any window
     * currently holds OS focus. See `getFocusedWindowId`.
     */
    focusedWindowId: string | undefined;
  };
  /**
   * Name of the network event the main process emits when the window it considers focused changes.
   *
   * Fires when a window takes focus (including the first window at startup) and when the focused
   * window closes, leaving none. Deliberately does NOT fire when the application loses OS focus
   * without a new window taking it (e.g. alt-tabbing away) — the payload keeps naming the window the
   * user was last in, matching `getFocusedWindowId`'s survive-blur semantic, so a renderer that shows
   * per-window UI (e.g. an active-tab focus ring) based on this event keeps showing it on the window
   * the user will land back in rather than clearing it everywhere the moment the app is
   * backgrounded.
   *
   * @experimental
   */
  export const EVENT_NAME_ON_DID_CHANGE_FOCUSED_WINDOW_ID = 'platform.onDidChangeFocusedWindowId';
  /** Specific item that is intended to be focused in the top-level app window */
  export type SetFocusSubject = FocusSubjectWebView | Omit<FocusSubjectTab, 'tabType'>;
  /** Instructions that indicate how to change the focus within a window */
  export type SetFocusSpecifier = SetFocusSubject | DirectionFromTab | 'detect' | undefined;
  export type WindowDataTypes = {
    Focus: DataProviderDataType<undefined, FocusSubject | undefined, SetFocusSpecifier>;
    /**
     *
     * Get the `projectId` of the web view that BCV navigation (the top toolbar's book/chapter/verse
     * controls and the `platform.goTo*` commands) currently drives in this window, or `undefined`
     * when there is nothing to navigate.
     *
     * Which web view that is depends on the interface mode:
     *
     * - Simple mode: always the main Scripture editor, so this is the project the user is working in.
     * - Power mode: the Scripture-navigable web view the user most recently focused — which may be a
     *   resource or other reference panel rather than an editor, and whose `projectId` may be
     *   `undefined` — falling back to the first open Scripture editor that has a project. So it
     *   changes as focus moves between tabs, and is not necessarily an editor's project.
     *
     * Use this to learn which project is active, not to interpret a Scripture reference's
     * versification frame (that is what a scroll group's own source project is for).
     *
     * @param selector `undefined`. Does not have to be provided
     * @returns The project id, or `undefined`
     * @experimental
     */
    ActiveEditorProjectId: DataProviderDataType<undefined, string | undefined, never>;
  };
  module 'papi-shared-types' {
    interface DataProviders {
      [windowServiceProviderName]: IWindowService;
    }
  }
  /**
   *
   * Service for interacting with an application window. Every window hosts its own, so a call from a
   * renderer acts on the window it runs in.
   *
   * The extension host is in no window, so a call made there acts on the window that most recently
   * had focus — `platform.getFocusedWindowId`, which stays set while the application is in the
   * background. Two calls can answer for different windows, and a subscription binds to the window
   * focused when it was made rather than following focus afterwards. If there is no focused window,
   * or the focused window has not registered its window service — either because it is still starting
   * or because it has just gone away — the call throws rather than falling back to another window.
   *
   * This is a different resolver from the one the `windowServiceProviderName` doc describes: the bare
   * unscoped name goes through the router; `papi.window` does not.
   */
  export type IWindowService = {
    /**
     *
     * Get information about the current subject of focus in the current window
     *
     * @param selector `undefined`. Does not have to be provided
     * @returns Information about the current window's current subject of focus
     */
    getFocus(selector: undefined): Promise<FocusSubject>;
    /**
     *
     * Get information about the current subject of focus in the current window
     *
     * @param selector `undefined`. Does not have to be provided
     * @returns Information about the current window's current subject of focus
     */
    getFocus(): Promise<FocusSubject>;
    /**
     * Sets the subject of focus in the current window.
     *
     * @param focusSubject What to set the current window's focus to. Provide `'detect'` to instruct
     *   that window to update its current focus based on what is actually focused in it (only
     *   necessary when an action happens that changes the focus but the window service does not
     *   detect already). In most cases, you will not need to set `'detect'` manually.
     * @returns `true` or an array of strings if the focus successfully updated; `false` otherwise
     * @see {@link DataProviderUpdateInstructions} for more info on what to return
     */
    setFocus(
      focusSubject: SetFocusSpecifier,
    ): Promise<DataProviderUpdateInstructions<WindowDataTypes>>;
    /**
     * Sets the subject of focus in the current window.
     *
     * @param selector `undefined`. Does not have to be provided
     * @param focusSubject What to set the current window's focus to. Provide `'detect'` to instruct
     *   that window to update its current focus based on what is actually focused in it (only
     *   necessary when an action happens that changes the focus but the window service does not
     *   detect already). In most cases, you will not need to set `'detect'` manually.
     *
     *   Note: `'detect'` is on a debounce because it sometimes takes a moment for
     *   `document.activeElement` to be updated. It may take a short moment when awaiting setting
     *   `'detect'`.
     * @returns `true` or an array of strings if the focus successfully updated; `false` otherwise
     * @see {@link DataProviderUpdateInstructions} for more info on what to return
     */
    setFocus(
      selector: undefined,
      focusSubject: SetFocusSpecifier,
    ): Promise<DataProviderUpdateInstructions<WindowDataTypes>>;
    /**
     * Subscribe to run a callback function when the current window's subject of focus is changed
     *
     * @param selector `undefined`. Does not have to be provided
     * @param callback Function to run with the window's updated subject of focus. If there is an
     *   error while retrieving the updated data, the function will run with a {@link PlatformError}
     *   instead of the data. You can call {@link isPlatformError} on this value to check if it is an
     *   error.
     * @param options Various options to adjust how the subscriber emits updates
     * @returns Unsubscriber function (run to unsubscribe from listening for updates)
     */
    subscribeFocus(
      selector: undefined,
      callback: (focusSubject: FocusSubject | PlatformError) => void,
      options?: DataProviderSubscriberOptions,
    ): Promise<UnsubscriberAsync>;
    /**
     *
     * Get the `projectId` of the web view that BCV navigation (the top toolbar's book/chapter/verse
     * controls and the `platform.goTo*` commands) currently drives in this window, or `undefined`
     * when there is nothing to navigate.
     *
     * Which web view that is depends on the interface mode:
     *
     * - Simple mode: always the main Scripture editor, so this is the project the user is working in.
     * - Power mode: the Scripture-navigable web view the user most recently focused — which may be a
     *   resource or other reference panel rather than an editor, and whose `projectId` may be
     *   `undefined` — falling back to the first open Scripture editor that has a project. So it
     *   changes as focus moves between tabs, and is not necessarily an editor's project.
     *
     * Use this to learn which project is active, not to interpret a Scripture reference's
     * versification frame (that is what a scroll group's own source project is for).
     *
     * @param selector `undefined`. Does not have to be provided
     * @returns The project id, or `undefined`
     * @experimental
     */
    getActiveEditorProjectId(selector: undefined): Promise<string | undefined>;
    /**
     *
     * Get the `projectId` of the web view that BCV navigation (the top toolbar's book/chapter/verse
     * controls and the `platform.goTo*` commands) currently drives in this window, or `undefined`
     * when there is nothing to navigate.
     *
     * Which web view that is depends on the interface mode:
     *
     * - Simple mode: always the main Scripture editor, so this is the project the user is working in.
     * - Power mode: the Scripture-navigable web view the user most recently focused — which may be a
     *   resource or other reference panel rather than an editor, and whose `projectId` may be
     *   `undefined` — falling back to the first open Scripture editor that has a project. So it
     *   changes as focus moves between tabs, and is not necessarily an editor's project.
     *
     * Use this to learn which project is active, not to interpret a Scripture reference's
     * versification frame (that is what a scroll group's own source project is for).
     *
     * @param selector `undefined`. Does not have to be provided
     * @returns The project id, or `undefined`
     * @experimental
     */
    getActiveEditorProjectId(): Promise<string | undefined>;
    /**
     * This data cannot be changed. Trying to use this setter will always throw. The project follows
     * whichever web view BCV navigation drives; see `getActiveEditorProjectId`.
     *
     * @throws Always
     * @experimental
     */
    setActiveEditorProjectId(): Promise<DataProviderUpdateInstructions<WindowDataTypes>>;
    /**
     * Subscribe to run a callback function when the project `getActiveEditorProjectId` reports
     * changes.
     *
     * @param selector `undefined`. Does not have to be provided
     * @param callback Function to run with the new active project id. If there is an error while
     *   retrieving the updated data, the function will run with a {@link PlatformError} instead of the
     *   data. You can call {@link isPlatformError} on this value to check if it is an error.
     * @param options Various options to adjust how the subscriber emits updates
     * @returns Unsubscriber function (run to unsubscribe from listening for updates)
     * @experimental
     */
    subscribeActiveEditorProjectId(
      selector: undefined,
      callback: (projectId: string | undefined | PlatformError) => void,
      options?: DataProviderSubscriberOptions,
    ): Promise<UnsubscriberAsync>;
  } & OnDidDispose &
    typeof windowServiceObjectToProxy &
    IDataProvider<WindowDataTypes>;
  /**
   * One open application window, as a caller choosing a window to act on needs to see it.
   *
   * @experimental This type is unstable and may change or disappear without notice
   */
  export type WindowSummary = {
    /**
     * The window's durable id: persisted in its layout entry and handed back to whichever window
     * restores that entry, so it is stable across restarts.
     */
    windowId: string;
    /**
     * The window's title, which follows its own content. Two windows showing the same thing carry the
     * same label, and nothing disambiguates them.
     */
    label: string;
    /**
     * Whether this window is the one answering for the application's lifetime right now — the window
     * whose close asks about closing everything, and which docks Home rather than closing when it is
     * emptied.
     *
     * This is the live answer, not the persisted flag of the same name. Usually they agree, but when
     * no open window holds the marked entry the role falls to one of the windows that are open while
     * the flag stays where it is, and this reports the window that actually answers.
     *
     * At most one window carries it, and possibly none — the window holding the role may be absent
     * from the list it appears in, because a window whose close has begun and one whose renderer has
     * been given up on are both left out. So a caller must not read "no window is flagged" as "then
     * it must be me".
     */
    isMain: boolean;
  };
}
declare module 'shared/models/network-object-status.service-model' {
  import { NetworkObjectDetails } from 'shared/models/network-object.model';
  export interface NetworkObjectStatusRemoteServiceType {
    /**
     * Get details about all available network objects
     *
     * @returns Object whose keys are the names of the network objects and whose values are the
     *   {@link NetworkObjectDetails} for each network object
     */
    getAllNetworkObjectDetails: () => Promise<Record<string, NetworkObjectDetails>>;
  }
  /**
   *
   * Provides functions related to the set of available network objects
   */
  export interface NetworkObjectStatusServiceType extends NetworkObjectStatusRemoteServiceType {
    /**
     * Get a promise that resolves when a network object is registered or rejects if a timeout is hit
     *
     * @param objectDetailsToMatch Subset of object details on the network object to wait for.
     *   Compared to object details using {@link isSubset}
     * @param timeoutInMS Max duration to wait for the network object. If not provided, it will wait
     *   indefinitely
     * @returns Promise that either resolves to the {@link NetworkObjectDetails} for a network object
     *   once the network object is registered, or rejects with a {@link PlatformError} (not an
     *   `Error`) if a timeout is provided and the timeout is reached before the network object is
     *   registered (`code` is {@link DEADLINE_EXCEEDED}), or if the current set of network objects
     *   could not be read (`code` is {@link UNKNOWN})
     */
    waitForNetworkObject: (
      objectDetailsToMatch: Partial<NetworkObjectDetails>,
      timeoutInMS?: number,
    ) => Promise<NetworkObjectDetails>;
  }
  export const networkObjectStatusServiceNetworkObjectName = 'NetworkObjectStatusService';
}
declare module 'shared/services/network-object-status.service' {
  import { NetworkObjectStatusServiceType } from 'shared/models/network-object-status.service-model';
  /**
   *
   * Provides functions related to the set of available network objects
   */
  export const networkObjectStatusService: NetworkObjectStatusServiceType;
  export default networkObjectStatusService;
}
declare module 'shared/services/web-view.service-model' {
  import {
    GetWebViewOptions,
    OpenWebViewOptions,
    ReloadWebViewOptions,
    SavedWebViewDefinition,
    WebViewId,
    WebViewType,
  } from 'shared/models/web-view.model';
  import { Layout } from 'shared/models/docking-framework.model';
  import { PlatformEvent } from 'platform-bible-utils';
  import { WebViewControllers, WebViewControllerTypes } from 'papi-shared-types';
  import { NetworkObject } from 'shared/models/network-object.model';
  /**
   *
   * Service exposing various functions related to using webViews
   *
   * WebViews are iframes in the Platform.Bible UI into which extensions load frontend code, either
   * HTML or React components.
   */
  export interface WebViewServiceType {
    /** @deprecated 13 November 2024. Renamed to {@link onDidOpenWebView} */
    onDidAddWebView: PlatformEvent<OpenWebViewEvent>;
    /** Event that emits with webView info when a webView is created */
    onDidOpenWebView: PlatformEvent<OpenWebViewEvent>;
    /** Event that emits with webView info when a webView is updated */
    onDidUpdateWebView: PlatformEvent<UpdateWebViewEvent>;
    /** Event that emits with webView info when a webView is closed */
    onDidCloseWebView: PlatformEvent<CloseWebViewEvent>;
    /** @deprecated 6 November 2024. Renamed to {@link openWebView}. */
    getWebView: (
      webViewType: WebViewType,
      layout?: Layout,
      options?: GetWebViewOptions,
    ) => Promise<WebViewId | undefined>;
    /**
     * Creates a new web view or gets an existing one depending on if you request an existing one. If
     * you request an existing one, it will not reload the WebView. To reload an existing Webview, use
     * {@link WebViewServiceType.reloadWebView}.
     *
     * @param webViewType Type of WebView to create
     * @param layout Information about where you want the new web view to go. Defaults to adding as a
     *   tab. Does nothing on an existing WebView
     * @param options Options that affect what this method does. For example, you can provide an
     *   existing web view ID to request an existing web view with that ID.
     * @returns Promise that resolves to the ID of the webview we got or undefined if the provider did
     *   not create a WebView for this request.
     * @throws If something went wrong like the provider for the webViewType was not found
     */
    openWebView: (
      webViewType: WebViewType,
      layout?: Layout,
      options?: OpenWebViewOptions,
    ) => Promise<WebViewId | undefined>;
    /**
     * Attempts to reload an existing WebView with the specified ID. This method asks the
     * WebViewProvider for the given `webViewType` to generate a new `WebViewDefinition` for the
     * WebView with the specified `webViewId` using {@link IWebViewProvider.getWebView}. The
     * `WebViewProvider` can technically return a new WebView or not give you one if it chooses not to
     * reload the `WebView` with the `webViewId` provided.
     *
     * This is the only way to modify {@link WebViewDefinition} properties that are not
     * {@link WebViewDefinitionUpdatableProperties} - the `WebViewProvider` must make the changes in
     * its `getWebView` method. It is also the only way to modify
     * {@link WebViewDefinitionUpdatableProperties} on the {@link WebViewServiceType}. However, WebViews
     * can modify their own {@link WebViewDefinitionUpdatableProperties} with
     * {@link WebViewProps.updateWebViewDefinition}.
     *
     * If the WebView is not found, it returns `undefined`.
     *
     * @param webViewType Type of WebView to create
     * @param webViewId The ID of the WebView to reload
     * @param options Options that affect what this method does
     * @returns Promise that resolves to the ID of the reloaded WebView or `undefined` if the WebView
     *   was not found or if the provider returned `undefined` for the reload request.
     * @throws If something went wrong like the provider for the webViewType was not found
     */
    reloadWebView(
      webViewType: WebViewType,
      webViewId: WebViewId,
      options?: ReloadWebViewOptions,
    ): Promise<WebViewId | undefined>;
    /**
     * Closes an open WebView, in whichever window holds it, the same way the user closing its tab
     * does: {@link WebViewServiceType.onDidCloseWebView} fires, and a window whose dock this leaves
     * with no tab docked gets Home docked in it or closes, as after the user's own close.
     *
     * A WebView can close itself by passing its own id (`WebViewProps.id`). Make this the last thing
     * it does: the close can tear down the WebView's iframe before the returned promise settles, so
     * code after it may never run.
     *
     * @param webViewId The ID of the WebView to close
     * @returns Promise that resolves to `true` if the WebView was closed, or `false` if no window had
     *   it open
     * @throws If the WebView's tab is one the user cannot close (`isClosable: false`), such as the
     *   tabs that make up Simple mode's layout
     * @throws If no window claimed the WebView and some window could not be asked. The WebView may be
     *   in the window that did not answer, so `false` there would be indistinguishable from the
     *   WebView genuinely not being open.
     * @experimental This method is new and may change
     */
    closeWebView(webViewId: WebViewId): Promise<boolean>;
    /** @deprecated 6 November 2024. Renamed to {@link getOpenWebViewDefinition} */
    getSavedWebViewDefinition(webViewId: string): Promise<SavedWebViewDefinition | undefined>;
    /**
     * Gets the saved properties on the WebView definition with the specified ID
     *
     * Note: this only returns a representation of the current WebView definition, not the actual web
     * view definition itself. Changing properties on the returned definition does not affect the
     * actual WebView definition. You can possibly change the actual WebView definition by calling
     * {@link WebViewServiceType.reloadWebView} with certain `options`, depending on what options the
     * WebView provider has made available.
     *
     * @param webViewId The ID of the WebView whose saved properties to get
     * @returns Saved properties of the WebView definition with the specified ID or undefined if not
     *   found
     * @throws If no window claimed the WebView and some window could not be asked. The WebView may be
     *   in the window that did not answer, so `undefined` there would be indistinguishable from the
     *   WebView genuinely not existing.
     */
    getOpenWebViewDefinition(webViewId: string): Promise<SavedWebViewDefinition | undefined>;
    /**
     * Get the saved properties on every currently-open WebView definition. Returns the same
     * representation `getOpenWebViewDefinition` does, just for every open WebView in one call.
     *
     * Use this at mount time to seed initial state for subscribers of `onDidOpenWebView` /
     * `onDidUpdateWebView` / `onDidCloseWebView` — those events do not replay for tabs already open
     * at subscription time. Combined with the live event stream, this gives a complete picture of the
     * WebView landscape from any point in the app's lifetime.
     *
     * Note: this only returns a representation of the current WebView definitions, not the actual web
     * view definitions themselves. Changing properties on returned definitions does not affect the
     * actual WebView definitions.
     *
     * @returns Saved properties of every open WebView, each listed once under the id it was minted
     *   with — a web view keeps that id for its whole life, across any number of moves. Empty array
     *   if no WebViews are open. A WebView being moved between windows is included even though it is
     *   docked in neither of them for the length of the move, so it is not left out of the result
     *   while a move is open; treat the result as what is open in the app, not as what is docked in
     *   some window right now.
     *
     *   Do not deduplicate this list by web view type plus project: two open WebViews can genuinely
     *   share both, and collapsing them would lose one.
     * @throws If any window could not be asked what it has open. Callers read this as the complete
     *   picture, and a window that could not answer is indistinguishable in the result from one with
     *   nothing open, so a short list is refused rather than passed off as the whole landscape.
     */
    getAllOpenWebViewDefinitions(): Promise<SavedWebViewDefinition[]>;
    /**
     * Get an existing web view controller for an open web view.
     *
     * A Web View Controller is a network object that represents a web view and whose methods
     * facilitate communication between its associated web view and extensions that want to interact
     * with it.
     *
     * Web View Controllers are registered on the web view provider service.
     *
     * @param webViewType Type of webview controller you expect to get. If the web view controller's
     *   `webViewType` does not match this, an error will be thrown
     * @param webViewId Id of web view for which to get the corresponding web view controller if one
     *   exists
     * @returns Web view controller with the given name if one exists, undefined otherwise
     */
    getWebViewController<WebViewType extends WebViewControllerTypes>(
      webViewType: WebViewType,
      webViewId: WebViewId,
    ): Promise<NetworkObject<WebViewControllers[WebViewType]> | undefined>;
  }
  /** Get request type for posting a message to a web view */
  export function getWebViewMessageRequestType(webViewId: WebViewId): `${string}:${string}`;
  /**
   * Type of function to receive messages sent to a web view.
   *
   * See `web-view-provider.service.ts`'s `postMessageToWebView` and `web-view.component` for
   * information on this type
   */
  export type WebViewMessageRequestHandler = (
    webViewNonce: string,
    message: unknown,
    targetOrigin?: string,
  ) => Promise<void>;
  /** Gets the id for the web view controller network object with the given name */
  export const getWebViewControllerObjectId: (webViewId: string) => string;
  /** Network object type for web view controllers */
  export const WEB_VIEW_CONTROLLER_OBJECT_TYPE = 'webViewController';
  /** See {@link WebViewServiceType.getWebViewController} */
  export function getWebViewController<WebViewType extends WebViewControllerTypes>(
    webViewType: WebViewType,
    webViewId: WebViewId,
  ): Promise<NetworkObject<WebViewControllers[WebViewType]> | undefined>;
  /** @deprecated 13 November 2024. Renamed to {@link EVENT_NAME_ON_DID_OPEN_WEB_VIEW} */
  export const EVENT_NAME_ON_DID_ADD_WEB_VIEW: 'webView:onDidAddWebView';
  /** Name to use when creating a network event that is fired when webViews are created */
  export const EVENT_NAME_ON_DID_OPEN_WEB_VIEW: 'webView:onDidOpenWebView';
  /** Event emitted when webViews are created */
  export type OpenWebViewEvent = {
    webView: SavedWebViewDefinition;
    layout: Layout;
  };
  /** Name to use when creating a network event that is fired when webViews are updated */
  export const EVENT_NAME_ON_DID_UPDATE_WEB_VIEW: 'webView:onDidUpdateWebView';
  /** Event emitted when webViews are updated */
  export type UpdateWebViewEvent = {
    webView: SavedWebViewDefinition;
  };
  /** Name to use when creating a network event that is fired when webViews are closed */
  export const EVENT_NAME_ON_DID_CLOSE_WEB_VIEW: 'webView:onDidCloseWebView';
  /** Event emitted when webViews are closed */
  export type CloseWebViewEvent = {
    webView: SavedWebViewDefinition;
  };
  export const NETWORK_OBJECT_NAME_WEB_VIEW_SERVICE = 'WebViewService';
}
declare module 'shared/models/web-view-provider.model' {
  import {
    WebViewDefinition,
    SavedWebViewDefinition,
    OpenWebViewOptions,
  } from 'shared/models/web-view.model';
  import {
    DisposableNetworkObject,
    NetworkObject,
    NetworkableObject,
  } from 'shared/models/network-object.model';
  /**
   * An object associated with a specific `webViewType` that provides a {@link WebViewDefinition} when
   * the PAPI wants to open a web view with that `webViewType`. An extension registers a web view
   * provider with `papi.webViewProviders.register`.
   *
   * Web View Providers provide the contents of all web views in Platform.Bible.
   *
   * If you want to provide {@link WebViewControllers} to facilitate interaction between your web views
   * and extensions, you can extend the abstract class {@link WebViewFactory} to make the process
   * easier. Alternatively, if you want to manage web view controllers manually, you can register them
   * in {@link IWebViewProvider.getWebView}.
   */
  export interface IWebViewProvider extends NetworkableObject {
    /**
     * Receives a {@link SavedWebViewDefinition} and fills it out into a full {@link WebViewDefinition},
     * providing the contents of the web view and other properties that are important for displaying
     * the web view.
     *
     * The PAPI calls this method as part of opening a new web view or (re)loading an existing web
     * view. If you want to create {@link WebViewControllers} for the web views the PAPI creates from
     * this method, you should register it using `papi.webViewProviders.registerWebViewController`
     * before returning from this method (resolving the returned promise). The {@link WebViewFactory}
     * abstract class handles this for you, so please consider extending it.
     *
     * @param savedWebViewDefinition The saved web view information from which to build a complete web
     *   view definition. Filled out with all {@link SavedWebViewDefinition} properties of the existing
     *   web view if an existing webview is being called for (matched by ID). Just provides the
     *   minimal properties required on {@link SavedWebViewDefinition} if this is a new request or if
     *   the web view with the existing ID was not found.
     * @param openWebViewOptions Various options that affect what calling `papi.webViews.openWebView`
     *   should do. When options are passed to `papi.webViews.openWebView`, some defaults are set up
     *   on the options, then those options are passed directly through to this method. That way, if
     *   you want to adjust what this method does based on the contents of the options passed to
     *   `papi.WebViews.openWebView`, you can. You can even read other properties on these options if
     *   someone passes options with other properties to `papi.webViews.openWebView`.
     * @param webViewNonce Nonce used to perform privileged interactions with the web view created
     *   from this method's returned {@link WebViewDefinition} such as
     *   `papi.webViewProviders.postMessageToWebView`. The web view service generates this nonce and
     *   sends it _only here_ to this web view provider that creates the web view with this id. It is
     *   generally recommended that this web view provider not share this nonce with anyone else but
     *   only use it within itself and in the web view controller created for this web view if
     *   applicable (See `papi.webViewProviders.registerWebViewController`).
     * @returns Full {@link WebViewDefinition} including the content and other important display
     *   properties based on the {@link SavedWebViewDefinition} provided
     */
    getWebView(
      savedWebViewDefinition: SavedWebViewDefinition,
      openWebViewOptions: OpenWebViewOptions,
      webViewNonce: string,
    ): Promise<WebViewDefinition | undefined>;
  }
  /**
   * A web view provider that has been registered with the PAPI.
   *
   * This is what the papi gives on `webViewProviderService.get` (not exposed on the PAPI). Basically
   * a layer over NetworkObject
   *
   * This type is internal to core and is not used by extensions
   */
  export interface IRegisteredWebViewProvider extends NetworkObject<IWebViewProvider> {}
  /**
   * A web view provider that has been registered with the PAPI and returned to the extension that
   * registered it. It is able to be disposed with `dispose`.
   *
   * The PAPI returns this type from `papi.webViewProviders.register`.
   */
  export interface IDisposableWebViewProvider extends DisposableNetworkObject<IWebViewProvider> {}
}
declare module 'shared/services/web-view.service' {
  import { WebViewServiceType } from 'shared/services/web-view.service-model';
  export const webViewService: WebViewServiceType;
  export default webViewService;
}
declare module 'shared/services/web-view-provider.service' {
  /**
   * Handles registering web view providers and serving web views around the papi. Exposed on the
   * papi.
   */
  import {
    IDisposableWebViewProvider,
    IWebViewProvider,
    IRegisteredWebViewProvider,
  } from 'shared/models/web-view-provider.model';
  import type { NetworkObjectDocumentation } from 'shared/models/openrpc.model';
  import { WebViewControllers, WebViewControllerTypes } from 'papi-shared-types';
  import { DisposableNetworkObject } from 'shared/models/network-object.model';
  import { WebViewId } from 'shared/models/web-view.model';
  /** Sets up the service. Only runs once and always returns the same promise after that */
  const initialize: () => Promise<void>;
  /**
   * Register a web view provider to serve webViews for a specified type of webViews
   *
   * @param webViewType Type of web view to provide
   * @param webViewProvider Object to register as a webView provider including control over disposing
   *   of it.
   *
   *   WARNING: setting a webView provider mutates the provided object.
   * @param attributes Optional additional attributes to attach to the network object. The platform
   *   overwrites the `webViewType` field — that field is always the platform-canonical value.
   * @param documentation Optional {@link NetworkObjectDocumentation} for this web view provider. Set
   *   `documentation['x-experimental']: true` to mark all methods on this web view provider as
   *   experimental.
   * @returns `webViewProvider` modified to be a network object and able to be disposed with `dispose`
   */
  function registerWebViewProvider(
    webViewType: string,
    webViewProvider: IWebViewProvider,
    attributes?: {
      [property: string]: unknown;
    },
    documentation?: NetworkObjectDocumentation,
  ): Promise<IDisposableWebViewProvider>;
  /**
   * Get a web view provider that has previously been set up
   *
   * @param webViewType Type of webview provider to get
   * @param shouldWaitPatiently Whether to keep re-arming the wait, allowing much longer overall for
   *   the provider's extension to finish activating, instead of failing after the default timeout.
   *   Set this for `retrieveWebViewContent`'s callers — a tab-restore request and the
   *   extension-reload re-fetch; leave it `false` (the default) for a fresh `openWebView()` request.
   *   Defaults to `false`
   * @returns Web view provider with the given name if one exists, undefined otherwise
   */
  function getWebViewProvider(
    webViewType: string,
    shouldWaitPatiently?: boolean,
  ): Promise<IRegisteredWebViewProvider | undefined>;
  /**
   * Register a web view controller to represent a web view. It is expected that a web view provider
   * calls this to register a web view controller for a web view that is being created. If a web view
   * provider extends {@link WebViewFactory}, it will call this function automatically.
   *
   * A Web View Controller is a network object that represents a web view and whose methods facilitate
   * communication between its associated web view and extensions that want to interact with it.
   *
   * You can get web view controllers with {@link webViewService.getWebViewController}.
   *
   * @param webViewType Type of web view for which you are providing this web view controller
   * @param webViewId Id of web view for which to register the web view controller
   * @param webViewController Object to register as a web view controller including control over
   *   disposing of it. Note: the web view controller will be disposed automatically when the web view
   *   is closed
   *
   *   WARNING: setting a web view controller mutates the provided object.
   * @returns `webViewController` modified to be a network object
   */
  function registerWebViewController<WebViewType extends WebViewControllerTypes>(
    webViewType: WebViewType,
    webViewId: WebViewId,
    webViewController: WebViewControllers[WebViewType],
  ): Promise<DisposableNetworkObject<WebViewControllers[WebViewType]>>;
  /**
   * Sends a message to the specified web view. Expected to be used only by the
   * {@link IWebViewProvider} that created the web view or the {@link WebViewControllers} that
   * represents the web view created by the Web View Provider.
   *
   * [`postMessage`](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage) is used to
   * deliver the message to the web view iframe. The web view can use
   * [`window.addEventListener("message",
   * ...)`](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage#the_dispatched_event)
   * in order to receive these messages.
   *
   * @param webViewId Id of the web view to which to send a message.
   * @param webViewNonce Nonce used to perform privileged interactions with the web view. Pass in the
   *   nonce the web view provider received from {@link IWebViewProvider.getWebView}'s `webViewNonce`
   *   parameter or from {@link WebViewFactory.createWebViewController}'s `webViewNonce` parameter
   * @param message Data to send to the web view. Can only send serializable information
   * @param targetOrigin Expected origin of the web view. Does not send the message if the web view's
   *   origin does not match. See [`postMessage`'s
   *   `targetOrigin`](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage#targetorigin)
   *   for more information. Defaults to same origin only (works automatically with React and HTML web
   *   views)
   */
  function postMessageToWebView(
    webViewId: WebViewId,
    webViewNonce: string,
    message: unknown,
    targetOrigin?: string,
  ): Promise<void>;
  export interface WebViewProviderService {
    initialize: typeof initialize;
    registerWebViewProvider: typeof registerWebViewProvider;
    getWebViewProvider: typeof getWebViewProvider;
    registerWebViewController: typeof registerWebViewController;
    postMessageToWebView: typeof postMessageToWebView;
  }
  export interface PapiWebViewProviderService {
    /** @deprecated 13 November 2024. Renamed to {@link registerWebViewProvider} */
    register: (
      ...args: Parameters<typeof registerWebViewProvider>
    ) => ReturnType<typeof registerWebViewProvider>;
    registerWebViewProvider: typeof registerWebViewProvider;
    registerWebViewController: typeof registerWebViewController;
    postMessageToWebView: typeof postMessageToWebView;
  }
  export const webViewProviderService: WebViewProviderService;
  /**
   *
   * Interface for registering webView providers, registering webView controllers, and performing
   * privileged interactions with web views
   */
  export const papiWebViewProviderService: PapiWebViewProviderService;
  export default webViewProviderService;
}
declare module 'shared/models/web-view-factory.model' {
  import { WebViewControllers, WebViewControllerTypes } from 'papi-shared-types';
  import type { IWebViewProvider } from 'shared/models/web-view-provider.model';
  import {
    SavedWebViewDefinition,
    WebViewDefinition,
    OpenWebViewOptions,
  } from 'shared/models/web-view.model';
  /**
   *
   * A partial implementation of {@link IWebViewProvider} that includes creating
   * {@link WebViewControllers} for each web view served by the web view provider. This class handles
   * registering, disposing, and making sure there is only one web view controller for each web view
   * for you.
   *
   * You can create a new class extending this abstract class to create a web view provider that
   * serves web views and web view controllers of a specific `webViewType` to facilitate interaction
   * between those web views and other extensions. You can register it with the PAPI using
   * `papi.webViewProviders.register`.
   *
   * If you want to change your existing `IWebViewProvider` from a plain object to extending this
   * class, you will need to change your object's existing method named `getWebView`
   * ({@link IWebViewProvider.getWebView}) to be named `getWebViewDefinition`
   * ({@link WebViewFactory.getWebViewDefinition}), which is a drop-in replacement. You likely do NOT
   * want to overwrite this class's `getWebView` because that will eliminate most of the benefits
   * associated with using this class.
   *
   * @see {@link IWebViewProvider} for more information on extending this class.
   */
  export abstract class WebViewFactory<WebViewType extends WebViewControllerTypes>
    implements IWebViewProvider
  {
    readonly webViewType: WebViewType;
    private readonly webViewControllersMutexMap;
    private readonly webViewControllersCleanupList;
    private readonly webViewControllersById;
    /**
     * Whether {@link dispose} has run, so nothing this factory registers will ever be cleaned up
     * again.
     *
     * `dispose` cannot take the per-web-view locks — it is not about any one web view — so a
     * controller already being created can finish after it and land on a cleanup list that has
     * already been drained, which tears that controller down on arrival. Returning a web view
     * definition at that point would produce a web view whose controller is already dead.
     */
    private isDisposed;
    constructor(webViewType: WebViewType);
    /**
     * Receives a {@link SavedWebViewDefinition} and fills it out into a full {@link WebViewDefinition},
     * providing the contents of the web view and other properties that are important for displaying
     * the web view.
     *
     * WARNING: This method must NOT be overridden if you want any of the benefits of this class. You
     * are probably looking for {@link WebViewFactory.getWebViewDefinition}.
     *
     * If you are transferring a web view provider using a plain object to extending this class, you
     * should rename your existing `getWebView` to `getWebViewDefinition`.
     */
    getWebView(
      savedWebViewDefinition: SavedWebViewDefinition,
      openWebViewOptions: OpenWebViewOptions,
      webViewNonce: string,
    ): Promise<WebViewDefinition | undefined>;
    /** Disposes of all WVCs that were created by this provider */
    dispose(): Promise<boolean>;
    /**
     * Receives a {@link SavedWebViewDefinition} and fills it out into a full {@link WebViewDefinition},
     * providing the contents of the web view and other properties that are important for displaying
     * the web view.
     *
     * {@link WebViewFactory} calls this as part of its {@link getWebView}, which is called by the PAPI
     * as part of opening a new web view. It will also create a web view controller after running this
     * if applicable.
     *
     * See {@link IWebViewProvider.getWebView} for more information on how this method works.
     *
     * @param savedWebViewDefinition The saved web view information from which to build a complete web
     *   view definition. Filled out with all {@link SavedWebViewDefinition} properties of the existing
     *   web view if an existing webview is being called for (matched by ID). Just provides the
     *   minimal properties required on {@link SavedWebViewDefinition} if this is a new request or if
     *   the web view with the existing ID was not found.
     * @param openWebViewOptions Various options that affect what calling `papi.webViews.openWebView`
     *   should do. When options are passed to `papi.webViews.openWebView`, some defaults are set up
     *   on the options, then those options are passed directly through to this method. That way, if
     *   you want to adjust what this method does based on the contents of the options passed to
     *   `papi.WebViews.openWebView`, you can. You can even read other properties on these options if
     *   someone passes options with other properties to `papi.webViews.openWebView`.
     * @param webViewNonce Nonce used to perform privileged interactions with the web view created
     *   from this method's returned {@link WebViewDefinition} such as
     *   `papi.webViewProviders.postMessageToWebView`. The web view service generates this nonce and
     *   sends it _only here_ to this web view provider that creates the web view with this id. It is
     *   generally recommended that this web view provider not share this nonce with anyone else but
     *   only use it within itself and in the web view controller created for this web view if
     *   applicable (See `papi.webViewProviders.registerWebViewController`).
     * @returns Full {@link WebViewDefinition} including the content and other important display
     *   properties based on the {@link SavedWebViewDefinition} provided
     */
    abstract getWebViewDefinition(
      savedWebViewDefinition: SavedWebViewDefinition,
      openWebViewOptions: OpenWebViewOptions,
      webViewNonce: string,
    ): Promise<WebViewDefinition | undefined>;
    /**
     * Creates a {@link WebViewController} that corresponds to the {@link WebViewDefinition} provided.
     * {@link WebViewFactory} calls this as part of its {@link getWebView}. {@link WebViewFactory} will
     * automatically register this controller with the web view provider service
     * (`papi.webViewProviders.registerWebViewController`), run its `dispose` when the web view is
     * closed or this `WebViewFactory` is disposed, and make sure just one web view controller is
     * created for each web view.
     *
     * Alternatively, if you do not want to create web view controllers (or a controller for a
     * specific web view), feel free to return `undefined` from this method.
     *
     * @param webViewDefinition The definition for the web view for which to create a web view
     *   controller
     * @param webViewNonce Nonce used to perform privileged interactions with the web view created
     *   from the `webViewDefinition` parameter such as `papi.webViewProviders.postMessageToWebView`.
     *   The web view service generates this nonce and sends it _only here_ to this web view provider
     *   that creates the web view with this id. It is generally recommended that this web view
     *   provider not share this nonce with anyone else but only use it within itself and here in the
     *   web view controller created for this web view.
     * @returns Web view controller for the web view with the `webViewDefinition` provided. Or
     *   `undefined` if you do not want to create a web view controller for this web view.
     */
    abstract createWebViewController(
      webViewDefinition: WebViewDefinition,
      webViewNonce: string,
    ): Promise<WebViewControllers[WebViewType]>;
  }
}
declare module 'papi-shared-types' {
  import type { PlatformError, UnsubscriberAsync } from 'platform-bible-utils';
  import type {
    DataProviderDataType,
    DataProviderDataTypes,
    DataProviderSubscriberOptions,
    DataProviderUpdateInstructions,
  } from 'shared/models/data-provider.model';
  import type {
    ExtensionDataEnumerationProjectDataTypes,
    ExtensionDataScope,
    MandatoryProjectDataTypes,
    PROJECT_INTERFACE_PLATFORM_BASE,
    PROJECT_INTERFACE_PLATFORM_EXTENSION_DATA_ENUMERATION,
    WithProjectDataProviderEngineExtensionDataEnumerationMethods,
    WithProjectDataProviderEngineExtensionDataMethods,
  } from 'shared/models/project-data-provider.model';
  import type {
    IDataProvider,
    IDisposableDataProvider,
  } from 'shared/models/data-provider.interface';
  import type { ExtractDataProviderDataTypes } from 'shared/models/extract-data-provider-data-types.model';
  import type { NetworkableObject, NetworkObjectDetails } from 'shared/models/network-object.model';
  import type {
    ReferenceHistoryUpdateInfo,
    ScrollGroupUpdateInfo,
  } from 'shared/services/scroll-group.service-model';
  import type { FeedbackLogs, FeedbackSystemDetails } from 'shared/models/feedback-report.model';
  import type { ExtensionHostStoppedEvent } from 'shared/models/extension-host-lifecycle.model';
  import type {
    AppWindowInputEvent,
    FocusedWindowIdEvent,
    WindowSummary,
  } from 'shared/services/window.service-model';
  import type {
    CloseWebViewEvent,
    OpenWebViewEvent,
    UpdateWebViewEvent,
  } from 'shared/services/web-view.service-model';
  import { ContentZoomAreaId, WebViewId } from 'shared/models/web-view.model';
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
  type ResetFirstRunRegistration = 'keep' | 'copyFromParatext9' | 'clear';
  /**
   * Options for `platform.resetFirstRun`
   *
   * @experimental This type is unstable and may change or disappear without notice
   */
  type ResetFirstRunOptions = {
    /** What to do with the registration. Defaults to `keep`. */
    registration?: ResetFirstRunRegistration;
  };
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
  interface CommandHandlers {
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
    /**
     * Show the orientation tour again from its first stop, in the window the user is working in.
     * Available in both interface modes: in Power mode the tour reduces to the stops whose anchors
     * exist there, which today is the toolbar's profile button.
     *
     * @experimental This command is unstable and may change or disappear without notice
     */
    'platform.showOnboardingTour': () => Promise<void>;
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
  type CommandNames = keyof CommandHandlers;
  /** Whether the user's first Send/Receive has succeeded. See `platform.firstSyncState`. */
  type FirstSyncState = 'unknown' | 'pending' | 'synced';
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
  interface SettingTypes {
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
    'platform.ptxUtilsMementoData': {
      [key: string]: string;
    };
    /**
     * Tracking last S/R registry data cache time managed in the dotnet process and used for
     * interacting with ParatextData.
     */
    'platform.paratextDataLastRegistryDataCachedTimes': {
      [key: string]: string;
    };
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
    'platform.webViewContentZoomMemory': {
      [key: string]: number;
    };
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
  type SettingNames = keyof SettingTypes;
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
  interface ProjectSettingTypes {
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
  type ProjectSettingNames = keyof ProjectSettingTypes;
  /**
   * The `Setting` methods required for a Project Data Provider Engine to fulfill the requirements
   * of {@link MandatoryProjectDataTypes}'s `Setting` data type.
   */
  type WithProjectDataProviderEngineSettingMethods<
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
  type IProjectDataProvider<TProjectDataTypes extends DataProviderDataTypes> =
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
  type IBaseProjectDataProvider<TProjectDataTypes extends DataProviderDataTypes> =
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
  type IExtensionDataEnumerationProjectDataProvider =
    IProjectDataProvider<ExtensionDataEnumerationProjectDataTypes> &
      WithProjectDataProviderEngineExtensionDataEnumerationMethods;
  /** This is just a simple example so we have more than one. It's not intended to be real. */
  type NotesOnlyProjectDataTypes = MandatoryProjectDataTypes & {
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
  interface ProjectDataProviderInterfaces {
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
  type ProjectInterfaces = keyof ProjectDataProviderInterfaces;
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
  type ProjectInterfaceDataTypes = {
    [ProjectInterface in ProjectInterfaces]: ExtractDataProviderDataTypes<
      ProjectDataProviderInterfaces[ProjectInterface]
    >;
  };
  type StuffDataTypes = {
    Stuff: DataProviderDataType<string, number, never>;
  };
  type PlaceholderDataTypes = {
    Placeholder: DataProviderDataType<
      {
        thing: number;
      },
      string[],
      number
    >;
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
  interface DataProviders {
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
  type DataProviderNames = keyof DataProviders;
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
  type DataProviderTypes = {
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
  type DisposableDataProviders = {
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
  interface WebViewControllers {
    'platform.stuffWebView': NetworkableObject<{
      doStuff(thing: string): Promise<boolean>;
    }>;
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
  type WebViewControllerTypes = keyof WebViewControllers;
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
  type MultiSourceNetworkEvents = {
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
  interface NetworkEvents extends MultiSourceNetworkEvents {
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
  type NetworkEventTypes = keyof NetworkEvents;
}
declare module 'shared/services/command.service' {
  import { UnsubscriberAsync } from 'platform-bible-utils';
  import { CommandHandlers, CommandNames } from 'papi-shared-types';
  import { SingleMethodDocumentation } from 'shared/models/openrpc.model';
  import { NetworkMethodHandlerOptions } from 'shared/models/network.model';
  /**
   * Register a command on the papi to be handled here
   *
   * @param commandName Command name to register for handling here
   *
   *   - Note: Command names must consist of two strings separated by at least one period. We recommend
   *       one period and lower camel case in case we expand the API in the future to allow dot
   *       notation.
   *
   * @param handler Function to run when the command is invoked
   * @param commandDocs Documentation for the command
   * @param commandOptions Options for the command
   * @returns Promise that resolves if the command successfully registered and unsubscriber function
   *   to run to stop the passed-in function from handling commands
   */
  export const registerCommand: <CommandName extends CommandNames>(
    commandName: CommandName,
    handler: CommandHandlers[CommandName],
    commandDocs?: SingleMethodDocumentation,
    commandOptions?: NetworkMethodHandlerOptions,
  ) => Promise<UnsubscriberAsync>;
  /** Send a command to the backend. */
  export const sendCommand: <CommandName extends CommandNames>(
    commandName: CommandName,
    ...args: Parameters<CommandHandlers[CommandName]>
  ) => Promise<Awaited<ReturnType<CommandHandlers[CommandName]>>>;
  /**
   * Creates a function that is a command function with a baked commandName. This is also nice because
   * you get TypeScript type support using this function.
   *
   * @param commandName Command name for command function
   * @returns Function to call with arguments of command that sends the command and resolves with the
   *   result of the command
   */
  export const createSendCommandFunction: <CommandName extends CommandNames>(
    commandName: CommandName,
  ) => (
    ...args: Parameters<CommandHandlers[CommandName]>
  ) => Promise<Awaited<ReturnType<CommandHandlers[CommandName]>>>;
  /**
   *
   * The command service allows you to exchange messages with other components in the platform. You
   * can register a command that other services and extensions can send you. You can send commands to
   * other services and extensions that have registered commands.
   */
  export type ModuleSummaryComments = {};
}
declare module 'extension-host/services/extension-logger.util' {
  import type { MainLogger } from 'electron-log';
  /** The logger extensions get as `papi.logger`: only electron-log's logging methods */
  export type ExtensionLogger = Readonly<
    Pick<MainLogger, 'error' | 'warn' | 'info' | 'verbose' | 'debug' | 'silly' | 'log'>
  >;
  /**
   * Wraps `logger` so extensions can log through it but cannot reach its settings. electron-log's
   * `transports.file` can point the log file, and `readAllLogs`, at any path, and freezing the logger
   * does not freeze its nested settings.
   *
   * The methods are bound rather than wrapped in functions, because a bound function adds no stack
   * frame: the logger finds the caller it shows on each line by counting frames from its own.
   *
   * @param logger The logger to forward to
   * @returns A frozen object with only the logging methods
   */
  export function createExtensionLogger(logger: MainLogger): ExtensionLogger;
}
declare module 'shared/services/internet.service' {
  /** Our shim over fetch. Allows us to control internet access. */
  const papiFetch: typeof fetch;
  export interface InternetService {
    fetch: typeof papiFetch;
  }
  /**
   *
   * Service that provides a way to call `fetch` since the original function is not available
   */
  export const internetService: InternetService;
  export default internetService;
}
declare module 'shared/models/notification.service-model' {
  import { CommandHandlers } from 'papi-shared-types';
  import { LocalizeKey } from 'platform-bible-utils';
  import type { NetworkObjectDocumentation } from 'shared/models/openrpc.model';
  import type { WebViewId } from 'shared/models/web-view.model';
  export type Severity = 'info' | 'warning' | 'error';
  /**
   * The placements a notification can appear in, as a frozen array so it can be the single source of
   * truth for both the {@link NotificationPosition} type and the notification service's OpenRPC
   * `position` enum ({@link NOTIFICATION_SERVICE_NETWORK_OBJECT_DOCS} spreads from this).
   *
   * @experimental
   */
  export const NOTIFICATION_POSITIONS: readonly [
    'top-left',
    'top-center',
    'top-right',
    'bottom-left',
    'bottom-center',
    'bottom-right',
  ];
  /**
   * Where a notification is shown on screen. Mirrors the placements the host toast library supports.
   * Omit to use the app's default placement.
   *
   * @experimental
   */
  export type NotificationPosition = (typeof NOTIFICATION_POSITIONS)[number];
  /** Data needed to display a notification to the user */
  export interface PlatformNotification {
    /**
     * Text to display to the user.
     *
     * Automatically localized if this is a {@link LocalizeKey}.
     */
    message: string | LocalizeKey;
    /** Severity of the notification */
    severity: Severity;
    /**
     * Optional label for users to click when the notification shows. Always rendered as the
     * notification's PRIMARY action button - the visually emphasized one - while
     * {@link secondaryClickCommandLabel} always gets the muted secondary styling.
     *
     * Automatically localized if this is a {@link LocalizeKey}.
     */
    clickCommandLabel?: string | LocalizeKey;
    /**
     * Optional command to run if users click on the label in the notification. The command will be
     * sent one argument:
     *
     * - NotificationId: The ID of the notification that was clicked
     *
     * The command handler should have the type signature {@link NotificationClickCommandHandler}.
     */
    clickCommand?: keyof CommandHandlers;
    /**
     * Optional label for a second action button, shown alongside {@link clickCommandLabel}. Provide
     * this together with {@link secondaryClickCommand} to give the notification two actions.
     *
     * Always rendered as the visually SECONDARY button (muted styling, like the shadcn `secondary`
     * button variant) so the {@link clickCommandLabel} button keeps the emphasis - the platform
     * decides each button's styling from which field it came from, never from ordering.
     *
     * Automatically localized if this is a {@link LocalizeKey}.
     *
     * @experimental
     */
    secondaryClickCommandLabel?: string | LocalizeKey;
    /**
     * Optional command to run if users click on the secondary label in the notification. Like
     * {@link clickCommand}, the command is sent one argument:
     *
     * - NotificationId: The ID of the notification that was clicked
     *
     * The command handler should have the type signature {@link NotificationClickCommandHandler}.
     *
     * @experimental
     */
    secondaryClickCommand?: keyof CommandHandlers;
    /**
     * Optional command to run if the user dismisses the notification themselves - by swiping/dragging
     * it away, or by clicking the close button that a notification with no time limit shows. Sent no
     * arguments other than the notification id, like {@link clickCommand}:
     *
     * - NotificationId: The ID of the notification that was dismissed
     *
     * The command handler should have the type signature {@link NotificationClickCommandHandler}.
     *
     * IMPORTANT: this fires when the user dismisses the notification themselves (swiping/dragging it
     * away, or clicking the close button of a notification with no time limit) AND when the
     * notification auto-closes because its `duration` elapsed - a timeout is treated as an implicit
     * dismissal, so a must-answer toast that times out still runs this command instead of vanishing
     * silently. It does NOT fire when the notification is dismissed programmatically via
     * {@link INotificationService.dismiss}, nor when the user clicks {@link clickCommand} /
     * {@link secondaryClickCommand}. Use this to treat a swipe-away (or timeout) as an explicit
     * decision - e.g. pairing it with a "postpone" command lets a two-button, must-answer-style toast
     * keep {@link dismissible} `true` (see the warning on {@link dismissible}). If you need the toast
     * to persist until the user actually answers, also set `duration` to `0`.
     *
     * @experimental
     */
    dismissClickCommand?: keyof CommandHandlers;
    /**
     * Optional placement of the notification on screen. When omitted, the app's default placement is
     * used.
     *
     * @experimental
     */
    position?: NotificationPosition;
    /**
     * Whether the user can dismiss the notification directly (e.g. by swiping/dragging it away, or
     * via a close button). Defaults to `true`.
     *
     * The host toast library (Sonner) gates both the {@link secondaryClickCommand} button and the
     * user-dismiss gesture that fires {@link dismissClickCommand} on this same flag, so a naive
     * `dismissible: false` would silently turn those controls into dead buttons. To prevent that, the
     * platform IGNORES `dismissible: false` when the notification renders a secondary action button
     * (a {@link secondaryClickCommand} paired with its {@link secondaryClickCommandLabel}) or has a
     * {@link dismissClickCommand} - the notification stays user-dismissible so those controls keep
     * working. `dismissible: false` therefore only takes effect on a notification with no secondary
     * button and no dismiss command. For a notification the user must explicitly answer, prefer
     * leaving `dismissible: true` and using {@link dismissClickCommand} so a swipe-away still counts
     * as a real (e.g. "postpone") decision.
     *
     * NOTE: `dismissible: false` does not keep the notification on screen. Auto-close is governed
     * solely by `duration` (when omitted, 10-35 seconds computed from message length), so a
     * non-dismissible notification still auto-closes on that timer. Also set `duration` to `0` (or
     * less) if the notification must stay up until it is answered or programmatically dismissed via
     * {@link INotificationService.dismiss}.
     *
     * @experimental
     */
    dismissible?: boolean;
    /**
     * Optional ID of a previous notification to update instead of showing a new notification.
     *
     * On an update (a `send` reusing an id that is still showing), any optional field you omit keeps
     * the value it had on the previous `send` for that id - omitting a field never clears it. Pass
     * the field explicitly to change it.
     *
     * The one exception is {@link webViewId}: which window a `send` runs in is decided in the main
     * process before the renderer ever sees the notification to merge it, so omitting `webViewId` on
     * an update does NOT keep routing to the window the original send resolved to - it always routes
     * by the rules {@link webViewId} documents, using only what this call passed. An update that lands
     * in a different window updates nothing: that window has never seen the id, so it opens a second
     * notification with no merge applied, and the original stays up in the window it was routed to.
     * Pass the same `webViewId` on every `send` that shares an id.
     */
    notificationId?: string | number;
    /**
     * Optional duration in milliseconds for how long the notification is displayed. To make the
     * notification show indefinitely, specify a `duration` of `0` or less. Such a notification gets a
     * close button, so it can be closed without a mouse, unless it is not user-dismissible (see
     * {@link dismissible}, which also says when `false` is ignored).
     *
     * When omitted, duration is computed from message length (minimum 10 seconds, maximum 35
     * seconds).
     */
    duration?: number;
    /**
     * Optional id of a web view this notification is about. When provided, the notification is routed
     * to the window that owns that web view instead of the focused window — for a notification or
     * prompt raised about a specific project or editor that may not be the one the user is currently
     * looking at. Falls back to the focused window whenever the web view's window cannot be
     * determined — it is open nowhere, a window that might have it could not be asked, or it is
     * moving between windows.
     *
     * Omit for a generic notice, which should keep routing to the focused window — where the user is
     * looking is the right place for something that is not about anything in particular.
     *
     * The narrowest key available: a notification about a project with no web view currently open has
     * no `webViewId` to name, and routes to the focused window like a generic notice would.
     *
     * @experimental
     */
    webViewId?: WebViewId;
  }
  /**
   * Type signature for a command handler that is called when a user clicks on a notification.
   *
   * Register a command handler with this signature and pass its name as the `clickCommand` property
   * of a {@link PlatformNotification} to have it called when the user clicks on the notification.
   *
   * @param notificationId ID of the notification that was clicked
   */
  export type NotificationClickCommandHandler = (notificationId: string | number) => Promise<void>;
  /**
   *
   * Service that sends notifications to users in the UI
   */
  export interface INotificationService {
    /**
     * Send a notification to the user. If a notification with the same ID is already showing, it will
     * be updated with the new notification.
     *
     * @param notification Notification to send
     * @returns Promise that resolves with the ID of the notification
     */
    send(notification: PlatformNotification): Promise<string | number>;
    /**
     * Dismiss a notification by its ID. If the notification is not found, this is a no-op.
     *
     * @param notificationId ID of the notification to dismiss, as returned by {@link send}
     */
    dismiss(notificationId: string | number): Promise<void>;
  }
  export const NotificationServiceNetworkObjectName = 'NotificationService';
  /**
   * OpenRPC documentation for the notification service network object.
   *
   * Attached in two places: each window's renderer registers its window-scoped name (e.g.
   * `NotificationService-f81d4fae-7dec-11d0-a765-00a0c91e6bf6`) with these docs, and the main process
   * attaches the same docs when it registers its service router under the generic
   * {@link NotificationServiceNetworkObjectName} — the name consumers actually call — so the public
   * name does not show undocumented in `rpc.discover`.
   *
   * @experimental
   */
  export const NOTIFICATION_SERVICE_NETWORK_OBJECT_DOCS: NetworkObjectDocumentation;
}
declare module 'shared/utils/paratext-error-notification.util' {
  import { PlatformNotification } from 'shared/models/notification.service-model';
  /**
   * One id for every internet-block notification: a single block fails every subscription that
   * reaches the network, and without a shared id each one would raise its own identical
   * notification.
   *
   * `internet-block-notification.utils.ts` in the platform-get-resources extension sends the same
   * message under this same literal, so a block noticed there and here shows once. The two cannot
   * import each other across the extension boundary, so they are kept in step by hand; the tests
   * beside each pin the value.
   *
   * @experimental This export is unstable and may change shape or disappear without notice
   */
  export const INTERNET_BLOCKED_NOTIFICATION_ID = 'platform.internetBlocked';
  /**
   * Builds the notification for a ParatextData failure the user can do something about — internet
   * blocked, or a registration that is no longer valid — with an action that opens the setting
   * responsible. Anything else gets no notification: its message describes ParatextData internals,
   * and there is nothing for the user to act on.
   *
   * @param exception The error, or its message, to classify
   * @returns The notification to send, or `undefined` if the error is not one the user can act on
   * @experimental This export is unstable and may change shape or disappear without notice
   */
  export function constructParatextErrorNotification(
    exception: unknown,
  ): PlatformNotification | undefined;
}
declare module 'shared/services/notification.service' {
  import { type INotificationService } from 'shared/models/notification.service-model';
  /**
   *
   * Service that sends notifications to users in the UI
   */
  export const notificationService: INotificationService;
  export default notificationService;
}
declare module 'shared/services/data-provider.service' {
  /** Handles registering data providers and serving data around the papi. Exposed on the papi. */
  import { DataProviderDataTypes } from 'shared/models/data-provider.model';
  import {
    DataProviderEngine,
    IDataProviderEngine,
  } from 'shared/models/data-provider-engine.model';
  import {
    DataProviderNames,
    DataProviderTypes,
    DataProviders,
    DisposableDataProviders,
  } from 'papi-shared-types';
  import { IDataProvider, IDisposableDataProvider } from 'shared/models/data-provider.interface';
  import type { NetworkObjectDocumentation } from 'shared/models/openrpc.model';
  /**
   * Gets the id for the data provider network object with the given name Don't add the suffix to the
   * provider name if it's already there to avoid duplication
   *
   * Exported because anything that has a provider NAME and needs to recognize that provider's network
   * object — `useDataProvider`'s re-lookup listener, for one — has to derive the id the same way this
   * service does rather than assume the name is the id.
   *
   * @experimental
   */
  export const getDataProviderObjectId: (providerName: string) => string;
  /**
   *
   * Indicate if we are aware of an existing data provider with the given name. If a data provider
   * with the given name is somewhere else on the network, this function won't tell you about it
   * unless something else in the existing process is subscribed to it.
   */
  function hasKnown(providerName: string): boolean;
  /**
   *
   * Decorator function that marks a data provider engine `set___` or `get___` method to be ignored.
   * papi will not layer over these methods or consider them to be data type methods
   *
   * @example Use this as a decorator on a class's method:
   *
   * ```typescript
   * class MyDataProviderEngine {
   * ＠papi.dataProviders.decorators.ignore
   * async getInternal() {}
   * }
   * ```
   *
   * WARNING: Do not copy and paste this example. The `@` symbol does not render correctly in JSDoc
   * code blocks, so a different unicode character was used. Please use a normal `@` when using a
   * decorator.
   *
   * OR
   *
   * @example Call this function signature on an object's method:
   *
   * ```typescript
   * const myDataProviderEngine = {
   *   async getInternal() {},
   * };
   * papi.dataProviders.decorators.ignore(dataProviderEngine.getInternal);
   * ```
   *
   * @param method The method to ignore
   */
  function ignore(
    method: Function & {
      isIgnored?: boolean;
    },
  ): void;
  /**
   * Decorator function that marks a data provider engine `set___` or `get___` method to be ignored.
   * papi will not layer over these methods or consider them to be data type methods
   *
   * @param target The class that has the method to ignore
   * @param member The name of the method to ignore
   *
   *   Note: this is the signature that provides the actual decorator functionality. However, since
   *   users will not be using this signature, the example usage is provided in the signature above.
   */
  function ignore(target: object, member: string): void;
  /**
   *
   * Decorator function that marks a data provider engine `set<data_type>` method not to automatically
   * emit an update and notify subscribers of a change to the data. papi will still consider the
   * `set<data_type>` method to be a data type method, but it will not layer over it to emit updates.
   *
   * @example Use this as a decorator on a class's method:
   *
   * ```typescript
   * class MyDataProviderEngine {
   * ＠papi.dataProviders.decorators.doNotNotify
   * async setVerse() {}
   * }
   * ```
   *
   * WARNING: Do not copy and paste this example. The `@` symbol does not render correctly in JSDoc
   * code blocks, so a different unicode character was used. Please use a normal `@` when using a
   * decorator.
   *
   * OR
   *
   * @example Call this function signature on an object's method:
   *
   * ```typescript
   * const myDataProviderEngine = {
   *   async setVerse() {},
   * };
   * papi.dataProviders.decorators.ignore(dataProviderEngine.setVerse);
   * ```
   *
   * @param method The method not to layer over to send an automatic update
   */
  function doNotNotify(
    method: Function & {
      doNotNotify?: boolean;
    },
  ): void;
  /**
   * Decorator function that marks a data provider engine `set<data_type>` method not to automatically
   * emit an update and notify subscribers of a change to the data. papi will still consider the
   * `set<data_type>` method to be a data type method, but it will not layer over it to emit updates.
   *
   * @param target The class that has the method not to layer over to send an automatic update
   * @param member The name of the method not to layer over to send an automatic update
   *
   *   Note: this is the signature that provides the actual decorator functionality. However, since
   *   users will not be using this signature, the example usage is provided in the signature above.
   */
  function doNotNotify(target: object, member: string): void;
  /**
   *
   * A collection of decorators to be used with the data provider service
   *
   * @example To use the `ignore` a decorator on a class's method:
   *
   * ```typescript
   * class MyDataProviderEngine {
   * ＠papi.dataProviders.decorators.ignore
   * async getInternal() {}
   * }
   * ```
   *
   * WARNING: Do not copy and paste this example. The `@` symbol does not render correctly in JSDoc
   * code blocks, so a different unicode character was used. Please use a normal `@` when using a
   * decorator.
   */
  const decorators: {
    /**
     *
     * Decorator function that marks a data provider engine `set___` or `get___` method to be ignored.
     * papi will not layer over these methods or consider them to be data type methods
     *
     * @example Use this as a decorator on a class's method:
     *
     * ```typescript
     * class MyDataProviderEngine {
     * ＠papi.dataProviders.decorators.ignore
     * async getInternal() {}
     * }
     * ```
     *
     * WARNING: Do not copy and paste this example. The `@` symbol does not render correctly in JSDoc
     * code blocks, so a different unicode character was used. Please use a normal `@` when using a
     * decorator.
     *
     * OR
     *
     * @example Call this function signature on an object's method:
     *
     * ```typescript
     * const myDataProviderEngine = {
     *   async getInternal() {},
     * };
     * papi.dataProviders.decorators.ignore(dataProviderEngine.getInternal);
     * ```
     *
     * @param method The method to ignore
     */
    ignore: typeof ignore;
    /**
     *
     * Decorator function that marks a data provider engine `set<data_type>` method not to automatically
     * emit an update and notify subscribers of a change to the data. papi will still consider the
     * `set<data_type>` method to be a data type method, but it will not layer over it to emit updates.
     *
     * @example Use this as a decorator on a class's method:
     *
     * ```typescript
     * class MyDataProviderEngine {
     * ＠papi.dataProviders.decorators.doNotNotify
     * async setVerse() {}
     * }
     * ```
     *
     * WARNING: Do not copy and paste this example. The `@` symbol does not render correctly in JSDoc
     * code blocks, so a different unicode character was used. Please use a normal `@` when using a
     * decorator.
     *
     * OR
     *
     * @example Call this function signature on an object's method:
     *
     * ```typescript
     * const myDataProviderEngine = {
     *   async setVerse() {},
     * };
     * papi.dataProviders.decorators.ignore(dataProviderEngine.setVerse);
     * ```
     *
     * @param method The method not to layer over to send an automatic update
     */
    doNotNotify: typeof doNotNotify;
  };
  /**
   *
   * Creates a data provider to be shared on the network layering over the provided data provider
   * engine.
   *
   * @param providerName Name this data provider should be called on the network
   * @param dataProviderEngine The object to layer over with a new data provider object
   * @param dataProviderType String to send in a network event to clarify what type of data provider
   *   is represented by this engine. For generic data providers, the default value of `dataProvider`
   *   can be used. For data provider types that have multiple instances (e.g., project data
   *   providers), a unique type name should be used to distinguish from generic data providers.
   * @param dataProviderAttributes Optional object that will be sent in a network event to provide
   *   additional metadata about the data provider represented by this engine.
   * @param documentation Optional OpenRPC-style documentation for the data provider network object.
   *   When `documentation['x-experimental']` is `true`, the provider's methods will be automatically
   *   tagged as experimental in the OpenRPC document.
   *
   *   WARNING: registering a dataProviderEngine mutates the provided object. Its `notifyUpdate` and
   *   `set` methods are layered over to facilitate data provider subscriptions.
   * @returns The data provider including control over disposing of it. Note that this data provider
   *   is a new object distinct from the data provider engine passed in.
   */
  function registerEngine<DataProviderName extends DataProviderNames>(
    providerName: DataProviderName,
    dataProviderEngine: IDataProviderEngine<DataProviderTypes[DataProviderName]>,
    dataProviderType?: string,
    dataProviderAttributes?:
      | {
          [property: string]: unknown;
        }
      | undefined,
    documentation?: NetworkObjectDocumentation | undefined,
  ): Promise<DisposableDataProviders[DataProviderName]>;
  /**
   * Creates a data provider to be shared on the network layering over the provided data provider
   * engine.
   *
   * @type `TDataTypes` - The data provider data types served by the data provider to create.
   *
   *   This is not exposed on the papi as it is a helper function to enable other services to layer over
   *   this service and create their own subsets of data providers with other types than
   *   `DataProviders` types using this function and {@link getByType}
   * @param providerName Name this data provider should be called on the network
   * @param dataProviderEngine The object to layer over with a new data provider object
   * @param dataProviderType String to send in a network event to clarify what type of data provider
   *   is represented by this engine. For generic data providers, the default value of `dataProvider`
   *   can be used. For data provider types that have multiple instances (e.g., project data
   *   providers), a unique type name should be used to distinguish from generic data providers.
   * @param dataProviderAttributes Optional object that will be sent in a network event to provide
   *   additional metadata about the data provider represented by this engine.
   * @param documentation Optional OpenRPC-style documentation for the data provider network object.
   *   When `documentation['x-experimental']` is `true`, the provider's methods will be automatically
   *   tagged as experimental in the OpenRPC document.
   *
   *   WARNING: registering a dataProviderEngine mutates the provided object. Its `notifyUpdate` and
   *   `set` methods are layered over to facilitate data provider subscriptions.
   * @returns The data provider including control over disposing of it. Note that this data provider
   *   is a new object distinct from the data provider engine passed in.
   */
  export function registerEngineByType<TDataTypes extends DataProviderDataTypes>(
    providerName: string,
    dataProviderEngine: IDataProviderEngine<TDataTypes>,
    dataProviderType?: string,
    dataProviderAttributes?:
      | {
          [property: string]: unknown;
        }
      | undefined,
    documentation?: NetworkObjectDocumentation | undefined,
  ): Promise<IDisposableDataProvider<IDataProvider<TDataTypes>>>;
  /**
   *
   * Get a data provider that has previously been set up
   *
   * @param providerName Name of the desired data provider
   * @returns The data provider with the given name if one exists, undefined otherwise
   */
  function get<DataProviderName extends DataProviderNames>(
    providerName: DataProviderName,
  ): Promise<DataProviders[DataProviderName] | undefined>;
  /**
   * Get a data provider that has previously been set up
   *
   * @type `T` - The type of data provider to get. Use `IDataProvider<TDataProviderDataTypes>`,
   *   specifying your own types, or provide a custom data provider type
   *
   *   This is not exposed on the papi as it is a helper function to enable other services to layer over
   *   this service and create their own subsets of data providers with other types than
   *   `DataProviders` types using this function and {@link registerEngineByType}
   * @param providerName Name of the desired data provider
   * @returns The data provider with the given name if one exists, undefined otherwise
   */
  export function getByType<T extends IDataProvider<any>>(
    providerName: string,
  ): Promise<T | undefined>;
  export interface DataProviderService {
    /**
     *
     * Indicate if we are aware of an existing data provider with the given name. If a data provider
     * with the given name is somewhere else on the network, this function won't tell you about it
     * unless something else in the existing process is subscribed to it.
     */
    hasKnown: typeof hasKnown;
    /**
     *
     * Creates a data provider to be shared on the network layering over the provided data provider
     * engine.
     *
     * @param providerName Name this data provider should be called on the network
     * @param dataProviderEngine The object to layer over with a new data provider object
     * @param dataProviderType String to send in a network event to clarify what type of data provider
     *   is represented by this engine. For generic data providers, the default value of `dataProvider`
     *   can be used. For data provider types that have multiple instances (e.g., project data
     *   providers), a unique type name should be used to distinguish from generic data providers.
     * @param dataProviderAttributes Optional object that will be sent in a network event to provide
     *   additional metadata about the data provider represented by this engine.
     * @param documentation Optional OpenRPC-style documentation for the data provider network object.
     *   When `documentation['x-experimental']` is `true`, the provider's methods will be automatically
     *   tagged as experimental in the OpenRPC document.
     *
     *   WARNING: registering a dataProviderEngine mutates the provided object. Its `notifyUpdate` and
     *   `set` methods are layered over to facilitate data provider subscriptions.
     * @returns The data provider including control over disposing of it. Note that this data provider
     *   is a new object distinct from the data provider engine passed in.
     */
    registerEngine: typeof registerEngine;
    /**
     *
     * Get a data provider that has previously been set up
     *
     * @param providerName Name of the desired data provider
     * @returns The data provider with the given name if one exists, undefined otherwise
     */
    get: typeof get;
    /**
     *
     * A collection of decorators to be used with the data provider service
     *
     * @example To use the `ignore` a decorator on a class's method:
     *
     * ```typescript
     * class MyDataProviderEngine {
     * ＠papi.dataProviders.decorators.ignore
     * async getInternal() {}
     * }
     * ```
     *
     * WARNING: Do not copy and paste this example. The `@` symbol does not render correctly in JSDoc
     * code blocks, so a different unicode character was used. Please use a normal `@` when using a
     * decorator.
     */
    decorators: typeof decorators;
    /**
     *
     * Abstract class that provides a placeholder `notifyUpdate` for data provider engine classes. If a
     * data provider engine class extends this class, it doesn't have to specify its own `notifyUpdate`
     * function in order to use `notifyUpdate`.
     *
     * @see {@link IDataProviderEngine} for more information on extending this class.
     */
    DataProviderEngine: typeof DataProviderEngine;
  }
  /**
   *
   * Service that allows extensions to send and receive data to/from other extensions
   */
  export const dataProviderService: DataProviderService;
  export default dataProviderService;
}
declare module 'shared/models/project-metadata.model' {
  import { ProjectInterfaces } from 'papi-shared-types';
  /**
   * Low-level information describing a project that Platform.Bible directly manages and uses to load
   * project data
   *
   * Returned from Project Data Provider Factories in order to inform others about what projects they
   * support in what form. Layered over to create {@link ProjectMetadata}
   */
  export type ProjectMetadataWithoutFactoryInfo = {
    /** ID of the project (must be unique and case insensitive) */
    id: string;
    /**
     * All `projectInterface`s (aka standardized sets of methods on a PDP) that Project Data Providers
     * for this project support. Indicates what sort of project data should be available on this
     * project.
     */
    projectInterfaces: ProjectInterfaces[];
    /**
     * Short display name of the project. Absent when the producing Project Data Provider Factory does
     * not supply it; consumers should fall back to {@link id}.
     *
     * @experimental Recently added; may change as we learn how it is used.
     */
    name?: string;
    /**
     * Full display name of the project. Absent when not supplied; consumers should fall back to
     * {@link name}, then {@link id}.
     *
     * @experimental Recently added; may change as we learn how it is used.
     */
    fullName?: string;
    /**
     * Language of the project (raw setting value). Absent when not supplied (no language to show).
     *
     * @experimental Recently added; may change as we learn how it is used.
     */
    language?: string;
    /**
     * BCP-47 language tag of the project. Absent when not supplied (no language to show).
     *
     * @experimental Recently added; may change as we learn how it is used.
     */
    languageTag?: string;
    /**
     * Whether the project's primary content (e.g. Scripture text) is editable.
     *
     * **Absence is NOT the same as `false`.** An absent value means the registered default of
     * `platform.isEditable`, which is `true` - i.e. a factory that omits this field means "editable".
     * Only an explicit `false` (e.g. a read-only published resource) marks a project non-editable.
     * Consumers must treat missing as editable (test `isEditable !== false`), never `isEditable ??
     * false`.
     *
     * @experimental Recently added; may change as we learn how it is used.
     */
    isEditable?: boolean;
    /**
     * Whether the project is a published (read-only) resource. An absent value means the registered
     * default of `platform.isPublished`, which is `false` (not a published resource).
     *
     * @experimental Recently added; may change as we learn how it is used.
     */
    isPublished?: boolean;
    /**
     * Localize key explaining why Platform.Bible cannot open the project (e.g. a Study Bible
     * Additions project). **Absent or empty means the project can be opened**, and so does a failed
     * metadata lookup, so an error never locks a user out of a real project.
     *
     * - Tool pickers leave such a project out. Surfaces where users open projects (Home, New Tab, the
     *   Simple-mode project picker) show it disabled with the localized reason.
     * - Platform.Bible refuses the project's Scripture text with an error containing
     *   `(PROJECT_OPEN_BLOCKED)`. A web view of your own that opens projects must check this field.
     * - The project's data stays available for Send/Receive, settings and metadata.
     * - For producers: the value must be a registered localize key; omit the field rather than setting
     *   `''`. When several factories serve a project, the first non-empty reason wins, and no factory
     *   can clear it.
     *
     * @experimental Recently added; may change as we learn how it is used.
     */
    unsupportedReason?: string;
  };
  export type ProjectDataProviderFactoryMetadataInfo = {
    /**
     * Which `projectInterface`s (aka standardized sets of methods on a PDP) the Project Data Provider
     * for this project created by this Project Data Provider Factory supports. Indicates what sort of
     * project data should be available on this project from this PDP Factory.
     */
    projectInterfaces: ProjectInterfaces[];
  };
  /**
   * Low-level information describing a project that Platform.Bible directly manages and uses to load
   * project data
   *
   * `papi.projectLookup` retrieves, aggregates, and augments
   * {@link ProjectMetadataWithoutFactoryInfo}s from Project Data Provider Factories to create these in
   * order to inform others about what projects are available and in what forms. This metadata may be
   * merged from metadata provided by multiple PDPFs.
   */
  export type ProjectMetadata = ProjectMetadataWithoutFactoryInfo & {
    /**
     * Specifics regarding which Project Data Provider Factories provide which `projectInterface`s.
     * This is additional metadata in addition to the `projectInterfaces` property that may be useful
     * in a few specific situations. All `projectInterfaces` contained in this data are already listed
     * in `projectInterfaces`, so you can use that unless you have a specific need to use this extra
     * information.
     *
     * The keys of this object are ids of the PDP Factories that provide the metadata, namely the
     * `projectInterface`s for this project (meaning this PDPF can provide a Project Data Provider for
     * this project with these `projectInterfaces`)
     */
    pdpFactoryInfo: {
      [pdpFactoryId: string]: ProjectDataProviderFactoryMetadataInfo | undefined;
    };
  };
}
declare module 'shared/models/project-data-provider-factory.interface' {
  import { Dispose, ModifierProject } from 'platform-bible-utils';
  import { ProjectMetadataWithoutFactoryInfo } from 'shared/models/project-metadata.model';
  export const PDP_FACTORY_OBJECT_TYPE: string;
  export type ProjectMetadataFilterOptions = ModifierProject & {
    /** Project IDs to include */
    includeProjectIds?: string | string[];
    /** Project IDs to exclude */
    excludeProjectIds?: string | string[];
  };
  /**
   * Network object that creates Project Data Providers of a specific set of `projectInterface`s as
   * requested on the `papi`. These are created internally within the platform to layer over
   * TypeScript-extension-provided {@link IProjectDataProviderEngineFactory} or are created by
   * independent processes on the `papi`.
   *
   * A PDP Factory can provide its own unique project ids (Base PDP Factory) or layer over other PDPFs
   * and provide additional `projectInterface`s on those projects (Layering PDP Factory). Base PDP
   * Factories must create PDPs that support the `platform.base` `projectInterface`. See
   * {@link IBaseProjectDataProvider} and {@link ProjectDataProviderInterfaces} for more information.
   */
  export interface IProjectDataProviderFactory extends Dispose {
    /**
     *
     * Get metadata about all projects that can be served by PDPs created by this PDP factory.
     *
     * If this is a Base PDP Factory, this method should return this PDP Factory's own unique project
     * IDs.
     *
     * If this is a Layering PDP Factory, this method should call
     * `papi.projectLookup.getMetadataForAllProjectsWithoutRetries` with some set of metadata filters
     * in order to determine which projects it can layer over. The set of metadata filters relevant to
     * this PDP Factory **absolutely must** be merged with the `layeringFilters` provided using
     * `papi.projectLookup.mergeMetadataFilters`, or it will get into an infinite loop of calling
     * other layering PDPs.
     *
     * WARNING: If this is a Layering PDP Factory, it **absolutely must** merge its metadata filters
     * with `layeringFilters` provided using `papi.projectLookup.mergeMetadataFilters`! Otherwise you
     * will cause an infinite loop that will break things.
     *
     * @param layeringFilters If applicable, filters used to prevent this Layering PDP Factory from
     *   entering an infinite loop with another Layering PDP Factory. You **absolutely must** merge
     *   these filters with your own filters using `papi.projectLookup.mergeMetadataFilters` when
     *   calling `papi.projectLookup.getMetadataForAllProjectsWithoutRetries` inside this method. If
     *   you are not calling `getMetadataForAllProjectsWithoutRetries` inside this method (likely if
     *   this is a Base PDPF), you can safely ignore this parameter.
     */
    getAvailableProjects(
      layeringFilters?: ProjectMetadataFilterOptions,
    ): Promise<ProjectMetadataWithoutFactoryInfo[]>;
    /**
     * Returns the registered network object name of a PDP for the given project ID. Called by the
     * platform when someone uses the project data provider service to access a project's data.
     *
     * @param projectId Id of the project for which to return a project data provider.
     * @returns Id of the project data provider this `IProjectDataProviderFactory` created for this
     *   project id. It should return the same project data provider for the same combination of
     *   parameters throughout one session (in other words, in general, there should just be one
     *   project data provider for one project id).
     */
    getProjectDataProviderId(projectId: string): Promise<string>;
  }
  export default IProjectDataProviderFactory;
}
declare module 'shared/models/project-lookup.service-model' {
  import {
    ProjectDataProviderFactoryMetadataInfo,
    ProjectMetadata,
  } from 'shared/models/project-metadata.model';
  import { ProjectInterfaces } from 'papi-shared-types';
  import { ProjectMetadataFilterOptions } from 'shared/models/project-data-provider-factory.interface';
  import { normalizeProjectId } from 'platform-bible-utils';
  export const NETWORK_OBJECT_NAME_PROJECT_LOOKUP_SERVICE = 'ProjectLookupService';
  /**
   * Transform the well-known pdp factory id into an id for its network object to use
   *
   * @param pdpFactoryId Id extensions use to identify this pdp factory
   * @returns Id for the network object for this pdp factory
   */
  export function getPDPFactoryNetworkObjectNameFromId(pdpFactoryId: string): string;
  /**
   * Transform a network object id for a pdp factory into its well-known pdp factory id
   *
   * @param pdpFactoryNetworkObjectName Id for the network object for this pdp factory
   * @returns Id extensions use to identify this pdp factory
   */
  export function getPDPFactoryIdFromNetworkObjectName(pdpFactoryNetworkObjectName: string): string;
  /**
   *
   * Provides metadata for projects known by the platform
   *
   * Note: this service runs locally everywhere in the TypeScript processes. It is also exposed on the
   * PAPI websocket. Note these functions are all asynchronous on the PAPI websocket regardless of if
   * their types are synchronous locally.
   */
  export type ProjectLookupServiceType = {
    /**
     * Provide metadata for all projects that have PDP factories
     *
     * This method will wait for some metadata to be available, so it may take some time to return. If
     * you want to get available project metadata without waiting, you can use
     * {@link ProjectLookupServiceType.getMetadataForAllProjectsWithoutRetries}. However, that might
     * not provide you with all the metadata you want if it isn't available yet.
     *
     * Note: If there are multiple PDPs available whose metadata matches the conditions provided by
     * the parameters, their project metadata will all be combined, so all available
     * `projectInterface`s provided by the PDP Factory with the matching ID (or all PDP Factories if
     * no ID is specified) for the project will be returned. If you need `projectInterface`s supported
     * by specific PDP Factories, you can access it at {@link ProjectMetadata.pdpFactoryInfo}.
     *
     * @param options Options for specifying filters for the project metadata retrieved. If a PDP
     *   Factory ID does not match the filter, it will not be contacted at all for this function call.
     *   As a result, a PDP factory that intends to layer over other PDP factories **must** specify
     *   its ID in `options.excludePdpFactoryIds` to avoid an infinite loop of calling this function.
     * @returns ProjectMetadata for all projects that are currently available on the local system
     */
    getMetadataForAllProjects(options?: ProjectMetadataFilterOptions): Promise<ProjectMetadata[]>;
    /**
     * Provide metadata for all projects that have currently available PDP factories
     *
     * This is intended for use by Layering PDP Factories in their
     * {@link IProjectDataProviderFactory.getAvailableProjects} implementations to avoid blocking the
     * parent metadata lookup with nested retry loops during startup.
     *
     * For most use cases, consider {@link ProjectLookupServiceType.getMetadataForAllProjects} which
     * automatically retries during startup to wait for PDP Factories to register.
     *
     * Note: If there are multiple PDPs available whose metadata matches the conditions provided by
     * the parameters, their project metadata will all be combined, so all available
     * `projectInterface`s provided by the PDP Factory with the matching ID (or all PDP Factories if
     * no ID is specified) for the project will be returned. If you need `projectInterface`s supported
     * by specific PDP Factories, you can access it at {@link ProjectMetadata.pdpFactoryInfo}.
     *
     * @param options Options for specifying filters for the project metadata retrieved. If a PDP
     *   Factory ID does not match the filter, it will not be contacted at all for this function call.
     *   As a result, a PDP factory that intends to layer over other PDP factories **must** specify
     *   its ID in `options.excludePdpFactoryIds` to avoid an infinite loop of calling this function.
     * @returns ProjectMetadata for all projects that are currently available on the local system
     */
    getMetadataForAllProjectsWithoutRetries(
      options?: ProjectMetadataFilterOptions,
    ): Promise<ProjectMetadata[]>;
    /**
     * Look up metadata for a specific project ID
     *
     * Note: If there are multiple PDPs available whose metadata matches the conditions provided by
     * the parameters, their project metadata will all be combined, so all available
     * `projectInterface`s provided by the PDP Factory with the matching id (or all PDP Factories if
     * no id is specified) for the project will be returned. If you need `projectInterface`s supported
     * by specific PDP Factories, you can access it at {@link ProjectMetadata.pdpFactoryInfo}.
     *
     * @param projectId ID of the project to load
     * @param projectInterface Optional `projectInterface` of the project to load. If not provided,
     *   then look at all `projectInterface`s for the given project ID.
     * @param pdpFactoryId Optional ID of the PDP factory where the project ID should be loaded. If
     *   not provided, then look in all available PDP factories for the given project ID.
     * @returns ProjectMetadata for the given project
     */
    getMetadataForProject(
      projectId: string,
      projectInterface?: ProjectInterfaces,
      pdpFactoryId?: string,
    ): Promise<ProjectMetadata>;
    /**
     * Compare two project ids to determine if they are equal
     *
     * We're treating project IDs as case insensitive strings.
     *
     * From
     * https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Collator/Collator:
     *
     * Only strings that differ in base letters or accents and other diacritic marks compare as
     * unequal. Examples: a ≠ b, a ≠ á, a = A.
     */
    areProjectIdsEqual(projectIdA: string, projectIdB: string): boolean;
    /** Filter an array of {@link ProjectMetadata} in various ways */
    filterProjectsMetadata(
      projectsMetadata: ProjectMetadata[],
      options: ProjectMetadataFilterOptions,
    ): ProjectMetadata[];
    /**
     * Combines two project metadata filters, removing duplicate items
     *
     * Note: uses additive (OR) semantics for include lists — if one filter specifies an include list
     * and the other does not, the merged filter keeps the include list (not "include all"). If you
     * need "include all" to win, ensure both sides are undefined.
     */
    mergeMetadataFilters(
      metadataFilter1: ProjectMetadataFilterOptions | undefined,
      metadataFilter2: ProjectMetadataFilterOptions | undefined,
    ): ProjectMetadataFilterOptions;
    /**
     * Get the best (most specific) PDP Factory match for the provided `projectInterface` to avoid
     * unnecessary PDP layering
     *
     * @param projectMetadata Metadata for project for which to get minimally matching PDPF
     * @param projectInterface Which `projectInterface` to minimally match for
     * @returns PDP Factory id whose `projectInterface`s minimally match the provided
     *   `projectInterface` if at least one PDP Factory was found that supports the `projectInterface`
     *   provided
     */
    getMinimalMatchPdpFactoryId(
      projectMetadata: ProjectMetadata,
      projectInterface: ProjectInterfaces,
    ): string | undefined;
  };
  /** Local object of functions to run locally on each process as part of the project lookup service */
  export const projectLookupServiceBase: ProjectLookupServiceType;
  /**
   * Gets project metadata from PDPFs filtered down by various filtering options
   *
   * Note: If there are multiple PDPs available whose metadata matches the conditions provided by the
   * parameters, their project metadata will all be combined, so all available `projectInterface`s
   * provided by the PDP Factory with the matching id (or all PDP Factories if no id is specified) for
   * the project will be returned. If you need `projectInterface`s supported by specific PDP
   * Factories, you can access it at {@link ProjectMetadata.pdpFactoryInfo}.
   */
  function internalGetMetadata(options?: ProjectMetadataFilterOptions): Promise<ProjectMetadata[]>;
  function transformGetMetadataForProjectParametersToFilter(
    projectId?: string,
    projectInterface?: ProjectInterfaces,
    pdpFactoryId?: string,
  ): {
    includeProjectIds: string | undefined;
    includeProjectInterfaces: string | undefined;
    includePdpFactoryIds: string | undefined;
  };
  export { normalizeProjectId };
  /**
   * Determines whether the given project interfaces are included based on specified inclusion and
   * exclusion rules.
   *
   * This function checks if a set of project interfaces meets the criteria defined by regular
   * expressions for inclusion and exclusion.
   *
   * - A project interface is excluded if it matches any of the provided exclusion patterns.
   * - A project interface is included only if it matches at least one of the provided inclusion
   *   patterns.
   *
   * @param projectInterfaces - An array of project interfaces to evaluate against the inclusion and
   *   exclusion patterns.
   * @param includeProjectInterfaces - An array of regular expressions or arrays of regular
   *   expressions defining which interfaces should be included.
   * @param excludeProjectInterfaces - An array of regular expressions or arrays of regular
   *   expressions defining which interfaces should be excluded.
   * @returns A boolean value indicating whether the project interfaces satisfy the inclusion and
   *   exclusion criteria.
   */
  export function areProjectInterfacesIncluded(
    projectInterfaces: ProjectInterfaces[],
    includeProjectInterfaces: (RegExp | RegExp[])[],
    excludeProjectInterfaces: (RegExp | RegExp[])[],
  ): boolean;
  /**
   * Compare function (for array sorting and such) that compares two PDPF Metadata infos by best (most
   * specific) match to the `projectInterface` in question to avoid unnecessary PDP layering
   *
   * @param pdpFMetadataInfoA First ProjectDataProviderFactoryMetadataInfo to compare
   * @param pdpFMetadataInfoB Second ProjectDataProviderFactoryMetadataInfo to compare
   * @returns -1 if a is less than b, 0 if equal, and 1 otherwise
   */
  function compareProjectDataProviderFactoryMetadataInfoMinimalMatch(
    pdpFMetadataInfoA: ProjectDataProviderFactoryMetadataInfo | undefined,
    pdpFMetadataInfoB: ProjectDataProviderFactoryMetadataInfo | undefined,
  ): -1 | 0 | 1;
  /** This is an internal-only export for testing purposes and should not be used in development */
  export const testingProjectLookupService: {
    internalGetMetadata: typeof internalGetMetadata;
    compareProjectDataProviderFactoryMetadataInfoMinimalMatch: typeof compareProjectDataProviderFactoryMetadataInfoMinimalMatch;
    transformGetMetadataForProjectParametersToFilter: typeof transformGetMetadataForProjectParametersToFilter;
    LOAD_TIME_GRACE_PERIOD_MS: number;
  };
}
declare module 'shared/services/project-lookup.service' {
  export const projectLookupService: import('shared/models/project-lookup.service-model').ProjectLookupServiceType;
  export default projectLookupService;
}
declare module 'shared/models/project-data-provider-engine-factory.model' {
  import { IProjectDataProviderEngine } from 'shared/models/project-data-provider-engine.model';
  import { ProjectMetadataFilterOptions } from 'shared/models/project-data-provider-factory.interface';
  import { ProjectMetadataWithoutFactoryInfo } from 'shared/models/project-metadata.model';
  import type { NetworkObjectDocumentation } from 'shared/models/openrpc.model';
  import { ProjectInterfaces } from 'papi-shared-types';
  /**
   * Envelope that {@link IProjectDataProviderEngineFactory.createProjectDataProviderEngine} may return
   * instead of the engine directly, carrying per-PDP network object metadata alongside the engine.
   *
   * WARNING: `projectDataProviderEngine` is a reserved discriminating property — do not expose a
   * property by that name on a raw engine, or the platform will treat the engine as an envelope.
   */
  export interface ProjectDataProviderEngineEnvelope<
    SupportedProjectInterfaces extends ProjectInterfaces[],
  > {
    projectDataProviderEngine: IProjectDataProviderEngine<SupportedProjectInterfaces>;
    attributes?: {
      [property: string]: unknown;
    };
    documentation?: NetworkObjectDocumentation;
  }
  /**
   * Type guard: whether a `createProjectDataProviderEngine` return value is a
   * {@link ProjectDataProviderEngineEnvelope} rather than a raw engine. Guards against `typeof null
   * === 'object'` and against a raw engine that merely exposes a `projectDataProviderEngine` property
   * of a non-object type. Written as a user-defined type guard so the value check doesn't defeat the
   * narrowing at call sites.
   */
  export function isProjectDataProviderEngineEnvelope<
    SupportedProjectInterfaces extends ProjectInterfaces[],
  >(
    value:
      | IProjectDataProviderEngine<SupportedProjectInterfaces>
      | ProjectDataProviderEngineEnvelope<SupportedProjectInterfaces>,
  ): value is ProjectDataProviderEngineEnvelope<SupportedProjectInterfaces>;
  /**
   * A factory object registered with the papi that creates a Project Data Provider Engine for each
   * project with the factory's specified `projectInterface`s when the papi requests. Used by the papi
   * to create {@link IProjectDataProviderEngine}s for a specific project and `projectInterface` when
   * someone gets a project data provider with `papi.projectDataProviders.get`. When this factory
   * object is registered with `papi.projectDataProviders.registerProjectDataProviderEngineFactory`,
   * the papi creates a {@link ProjectDataProviderFactory} that layers over this engine to create
   * {@link IProjectDataProvider}s.
   *
   * Project Data Provider Engine Factories create Project Data Provider Engines for specific
   * `projectInterface`s. For each project id available on a Project Data Provider Factory, the
   * factory that supports that project with some set of `projectInterface`s creates a new instance of
   * a PDP with the supported `projectInterface`s.
   *
   * A PDP Factory can provide its own unique project ids (Base PDP Factory) or layer over other PDPFs
   * and provide additional `projectInterface`s on those projects (Layering PDP Factory). Base PDP
   * Factories must create PDPs that support the `platform.base` `projectInterface`. See
   * {@link IBaseProjectDataProvider} and {@link ProjectDataProviderInterfaces} for more information.
   *
   * WARNING: For Layering PDPFs, `getAvailableProjects` has very specific requirements that
   * **absolutely must** be met. Please see
   * {@link IProjectDataProviderEngineFactory.getAvailableProjects} for more information on the
   * requirements.
   *
   * To make creating a Layering PDPF easier, you can extend
   * {@link LayeringProjectDataProviderEngineFactory}, which automatically fulfills the special
   * requirements for Layering PDPFs. We highly recommend using it.
   */
  export interface IProjectDataProviderEngineFactory<
    SupportedProjectInterfaces extends ProjectInterfaces[],
  > {
    /**
     *
     * Get metadata about all projects that can be served by PDPs created by this PDP factory.
     *
     * If this is a Base PDP Factory, this method should return this PDP Factory's own unique project
     * IDs.
     *
     * If this is a Layering PDP Factory, this method should call
     * `papi.projectLookup.getMetadataForAllProjectsWithoutRetries` with some set of metadata filters
     * in order to determine which projects it can layer over. The set of metadata filters relevant to
     * this PDP Factory **absolutely must** be merged with the `layeringFilters` provided using
     * `papi.projectLookup.mergeMetadataFilters`, or it will get into an infinite loop of calling
     * other layering PDPs.
     *
     * WARNING: If this is a Layering PDP Factory, it **absolutely must** merge its metadata filters
     * with `layeringFilters` provided using `papi.projectLookup.mergeMetadataFilters`! Otherwise you
     * will cause an infinite loop that will break things.
     *
     * @param layeringFilters If applicable, filters used to prevent this Layering PDP Factory from
     *   entering an infinite loop with another Layering PDP Factory. You **absolutely must** merge
     *   these filters with your own filters using `papi.projectLookup.mergeMetadataFilters` when
     *   calling `papi.projectLookup.getMetadataForAllProjectsWithoutRetries` inside this method. If
     *   you are not calling `getMetadataForAllProjectsWithoutRetries` inside this method (likely if
     *   this is a Base PDPF), you can safely ignore this parameter.
     */
    getAvailableProjects(
      layeringFilters?: ProjectMetadataFilterOptions,
    ): Promise<ProjectMetadataWithoutFactoryInfo[]>;
    /**
     * Create an {@link IProjectDataProviderEngine} for the project requested so the papi can create an
     * {@link IProjectDataProvider} for the project.
     *
     * The return value may be either the engine directly, or an envelope containing the engine and
     * PDP network metadata (per-PDP attributes and documentation).
     *
     * The platform overwrites `projectId` and `projectInterfaces` in any supplied per-PDP attributes
     * — those fields are always the platform-canonical values.
     *
     * @param projectId Id of the project for which to create an {@link IProjectDataProviderEngine}
     * @returns Either the {@link IProjectDataProviderEngine} or an envelope containing the engine and
     *   per-PDP network object metadata (attributes and documentation).
     */
    createProjectDataProviderEngine(
      projectId: string,
    ): Promise<
      | IProjectDataProviderEngine<SupportedProjectInterfaces>
      | ProjectDataProviderEngineEnvelope<SupportedProjectInterfaces>
    >;
  }
  /**
   *
   * Abstract class with partial implementation of {@link IProjectDataProviderEngineFactory}
   * specifically for Layering PDPFs. You can extend this class to make creating a Layering PDPF
   * easier.
   *
   * Extending this class automatically fulfills the special requirements for Layering PDPfs, so we
   * highly recommend extending this class. Please see
   * {@link IProjectDataProviderEngineFactory.getAvailableProjects} for more information on the
   * requirements.
   */
  export abstract class LayeringProjectDataProviderEngineFactory<
    SupportedProjectInterfaces extends ProjectInterfaces[],
  > {
    pdpfId: string;
    /** Regex-escaped string of this `pdpfId`. */
    protected pdpfIdRegexString: string;
    /**
     * String representation of `RegExp` pattern(s) to match against projects' `projectInterface`s
     * (using the
     * [`test`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/test)
     * function) to determine if they should be included in the available projects this Layering PDPF
     * provides. This is used as {@link ProjectMetadataFilterOptions.includeProjectInterfaces} when
     * determining what available projects this layering PDPF supports. You should list here all
     * combinations of `projectInterface`s your Layering PDPs require to make sure this layering PDPF
     * announces that it supports the right projects.
     *
     * See {@link ProjectMetadataFilterOptions.includeProjectInterfaces} for more information on how to
     * use this field.
     *
     * @example
     *
     * ```typescript
     * projectInterfacesToLayerOver: ['one', ['two', 'three']];
     * ```
     *
     * This layering PDPF will announce that it supports projects whose `projectInterface`s fulfill at
     * least one of the following conditions (At least one entry in the array must match) and will
     * provide `providedProjectInterfaces` for those projects:
     *
     * - Include `one`
     * - Include both `two` and `three`.
     */
    abstract projectInterfacesToLayerOver: undefined | string | (string | string[])[];
    /**
     * The list of `projectInterface`s that this layering PDPF provides on top of existing projects.
     *
     * @example
     *
     * ```typescript
     * providedProjectInterfaces: ['four', 'five'];
     * ```
     *
     * This layering PDPF will announce that its provides the `projectInterface`s `four` and `five`
     * for projects that match `projectInterfacesToLayerOver`.
     */
    abstract providedProjectInterfaces: SupportedProjectInterfaces;
    /** @param pdpfId The id of this Project Data Provider Factory */
    constructor(pdpfId: string);
    /**
     * Implementation of {@link IProjectDataProviderEngineFactory.getAvailableProjects} that properly
     * fulfills the requirements of the method for Layering PDPFs. Announces that this Layering PDPF
     * provides the `providedProjectInterfaces` for projects that match
     * `projectInterfacesToLayerOver`.
     */
    getAvailableProjects(
      layeringFilters?: ProjectMetadataFilterOptions,
    ): Promise<ProjectMetadataWithoutFactoryInfo[]>;
  }
}
declare module 'shared/models/project-data-provider-engine.model' {
  import {
    DataProviderEngine,
    IDataProviderEngine,
  } from 'shared/models/data-provider-engine.model';
  import { DataProviderDataTypes } from 'shared/models/data-provider.model';
  import { ProjectInterfaceDataTypes, ProjectInterfaces } from 'papi-shared-types';
  import { UnionToIntersection } from 'platform-bible-utils';
  /**
   * The object to return from
   * {@link IProjectDataProviderEngineFactory.createProjectDataProviderEngine} that the PAPI registers
   * to create a Project Data Provider for a specific project. The ProjectDataProviderService creates
   * an {@link IProjectDataProvider} on the papi that layers over this engine, providing special
   * functionality.
   *
   * See {@link DataProviderDataTypes} for information on how to make powerful types that work well
   * with Intellisense.
   *
   * Note: papi creates a `notifyUpdate` function on the Project Data Provider Engine if one is not
   * provided, so it is not necessary to provide one in order to call `this.notifyUpdate`. However,
   * TypeScript does not understand that papi will create one as you are writing your Project Data
   * Provider Engine, so you can avoid type errors with one of the following options:
   *
   * 1. If you are using a class to create a Project Data Provider Engine, you can extend the
   *    {@link ProjectDataProviderEngine} class, and it will provide `notifyUpdate` as well as inform
   *    Intellisense that you can run `notifyUpdate` with the `Setting` data type for you:
   *
   * ```typescript
   * class MyPDPE extends ProjectDataProviderEngine<['MyProjectData']> implements IProjectDataProviderEngine<['MyProjectData']> {
   *   ...
   * }
   * ```
   *
   * 2. If you are using an object or class not extending {@link ProjectDataProviderEngine} to create a
   *    Project Data Provider Engine, you can add a `notifyUpdate` function (and, with an object, add
   *    the {@link WithNotifyUpdate} type) to your Project Data Provider Engine like so:
   *
   * ```typescript
   * const myPDPE: IProjectDataProviderEngine<['MyProjectData']> & WithNotifyUpdate<ProjectDataTypes['MyProjectData']> = {
   *   notifyUpdate(updateInstructions) {},
   *   ...
   * }
   * ```
   *
   * OR
   *
   * ```typescript
   * class MyPDPE implements IProjectDataProviderEngine<['MyProjectData']> {
   *   notifyUpdate(updateInstructions?: DataProviderEngineNotifyUpdate<ProjectDataTypes['MyProjectData']>) {}
   *   ...
   * }
   * ```
   */
  export type IProjectDataProviderEngine<SupportedProjectInterfaces extends ProjectInterfaces[]> =
    IDataProviderEngine<
      UnionToIntersection<ProjectInterfaceDataTypes[SupportedProjectInterfaces[number]]> & {}
    >;
  /**
   *
   * Abstract class that provides a placeholder `notifyUpdate` for Project Data Provider Engine
   * classes. If a Project Data Provider Engine class extends this class, it doesn't have to specify
   * its own `notifyUpdate` function in order to use `notifyUpdate`.
   *
   * Additionally, extending this class informs Intellisense that you can run `notifyUpdate` with the
   * `Setting` data type if needed like so:
   *
   * ```typescript
   * this.notifyUpdate('Setting');
   * ```
   *
   * @see {@link IProjectDataProviderEngine} for more information on extending this class.
   */
  export abstract class ProjectDataProviderEngine<
    SupportedProjectInterfaces extends ProjectInterfaces[],
    AdditionalDataTypes extends DataProviderDataTypes = {},
  > extends DataProviderEngine<
    UnionToIntersection<ProjectInterfaceDataTypes[SupportedProjectInterfaces[number]]> &
      AdditionalDataTypes
  > {}
}
declare module 'shared/models/base-project-data-provider-engine.model' {
  import {
    ProjectInterfaces,
    ProjectInterfaceDataTypes,
    WithProjectDataProviderEngineSettingMethods,
    ProjectSettingNames,
    ProjectSettingTypes,
  } from 'papi-shared-types';
  import {
    PROJECT_INTERFACE_PLATFORM_BASE,
    WithProjectDataProviderEngineExtensionDataMethods,
  } from 'shared/models/project-data-provider.model';
  import { DataProviderDataType } from 'shared/models/data-provider.model';
  import { UnionToIntersection } from 'platform-bible-utils';
  import {
    IProjectDataProviderEngine,
    ProjectDataProviderEngine,
  } from 'shared/models/project-data-provider-engine.model';
  /**
   * The object to return from
   * {@link IProjectDataProviderEngineFactory.createProjectDataProviderEngine} that the PAPI registers
   * to create a Base Project Data Provider for a specific project. The ProjectDataProviderService
   * creates an {@link IBaseProjectDataProvider} on the papi that layers over this engine, providing
   * special functionality.
   *
   * See {@link DataProviderDataTypes} for information on how to make powerful types that work well
   * with Intellisense.
   *
   * Note: papi creates a `notifyUpdate` function on the Project Data Provider Engine if one is not
   * provided, so it is not necessary to provide one in order to call `this.notifyUpdate`. However,
   * TypeScript does not understand that papi will create one as you are writing your Base Project
   * Data Provider Engine, so you can avoid type errors with one of the following options:
   *
   * 1. If you are using a class to create a Base Project Data Provider Engine, you can extend the
   *    {@link BaseProjectDataProviderEngine} class, and it will provide `notifyUpdate` as well as
   *    inform Intellisense that you can run `notifyUpdate` with the `Setting` data type for you:
   *
   * ```typescript
   * class MyPDPE extends BaseProjectDataProviderEngine<['MyProjectData']> implements IBaseProjectDataProviderEngine<['MyProjectData']> {
   *   ...
   * }
   * ```
   *
   * 2. If you are using an object or class not extending {@link BaseProjectDataProviderEngine} to create
   *    a Base Project Data Provider Engine, you can add a `notifyUpdate` function (and, with an
   *    object, add the {@link WithNotifyUpdate} type) to your Base Project Data Provider Engine like
   *    so:
   *
   * ```typescript
   * const myPDPE: IBaseProjectDataProviderEngine<['MyProjectData']> & WithNotifyUpdate<ProjectDataTypes['MyProjectData']> = {
   *   notifyUpdate(updateInstructions) {},
   *   ...
   * }
   * ```
   *
   * OR
   *
   * ```typescript
   * class MyPDPE implements IBaseProjectDataProviderEngine<['MyProjectData']> {
   *   notifyUpdate(updateInstructions?: DataProviderEngineNotifyUpdate<ProjectDataTypes['MyProjectData']>) {}
   *   ...
   * }
   * ```
   */
  export type IBaseProjectDataProviderEngine<
    SupportedProjectInterfaces extends ProjectInterfaces[],
  > = IProjectDataProviderEngine<
    [typeof PROJECT_INTERFACE_PLATFORM_BASE, ...SupportedProjectInterfaces]
  > &
    WithProjectDataProviderEngineSettingMethods<
      UnionToIntersection<ProjectInterfaceDataTypes[SupportedProjectInterfaces[number]]> & {}
    > &
    WithProjectDataProviderEngineExtensionDataMethods<
      UnionToIntersection<ProjectInterfaceDataTypes[SupportedProjectInterfaces[number]]> & {}
    >;
  /**
   *
   * Abstract class that provides a placeholder `notifyUpdate` for Base Project Data Provider Engine
   * classes. If a Base Project Data Provider Engine class extends this class, it doesn't have to
   * specify its own `notifyUpdate` function in order to use `notifyUpdate`.
   *
   * Additionally, extending this class informs Intellisense that you can run `notifyUpdate` with the
   * `Setting` data type if needed like so:
   *
   * ```typescript
   * this.notifyUpdate('Setting');
   * ```
   *
   * @see {@link IBaseProjectDataProviderEngine} for more information on extending this class.
   */
  export abstract class BaseProjectDataProviderEngine<
    SupportedProjectInterfaces extends ProjectInterfaces[],
  > extends ProjectDataProviderEngine<
    [typeof PROJECT_INTERFACE_PLATFORM_BASE, ...SupportedProjectInterfaces],
    {
      Setting: DataProviderDataType<
        ProjectSettingNames,
        ProjectSettingTypes[ProjectSettingNames],
        ProjectSettingTypes[ProjectSettingNames]
      >;
    }
  > {}
}
declare module 'shared/services/project-data-provider.service' {
  import { ProjectInterfaces, ProjectDataProviderInterfaces } from 'papi-shared-types';
  import { Dispose } from 'platform-bible-utils';
  import { IProjectDataProviderEngineFactory } from 'shared/models/project-data-provider-engine-factory.model';
  import type { NetworkObjectDocumentation } from 'shared/models/openrpc.model';
  /**
   * Add a new Project Data Provider Factory to PAPI that uses the given engine.
   *
   * @param pdpFactoryId Unique id for this PDP factory.
   * @param projectInterfaces The standardized sets of methods (`projectInterface`s) supported by the
   *   Project Data Provider Engines produced by this factory. Indicates what sort of project data
   *   should be available on the PDPEs created by this factory.
   * @param pdpEngineFactory Used in a ProjectDataProviderFactory to create ProjectDataProviders.
   * @param attributes Optional registration-level attributes. The platform overwrites the
   *   `projectInterfaces` field — that field is always the platform-canonical value.
   * @param documentation Optional {@link NetworkObjectDocumentation} for the factory itself. Set
   *   `documentation['x-experimental']: true` to mark all methods on this factory as experimental.
   * @returns Promise that resolves to a disposable object when the registration operation completes.
   */
  export function registerProjectDataProviderEngineFactory<
    SupportedProjectInterfaces extends ProjectInterfaces[],
  >(
    pdpFactoryId: string,
    projectInterfaces: SupportedProjectInterfaces,
    pdpEngineFactory: IProjectDataProviderEngineFactory<SupportedProjectInterfaces>,
    attributes?: {
      [property: string]: unknown;
    },
    documentation?: NetworkObjectDocumentation,
  ): Promise<Dispose>;
  /**
   * Get a Project Data Provider for the given project ID.
   *
   * @example
   *
   * ```typescript
   * const pdp = await get('platformScripture.USFM_Verse', 'ProjectID12345');
   * pdp.getVerseUSFM({ book: 'JHN', chapterNum: 1, verseNum: 1 });
   * ```
   *
   * @param projectInterface `projectInterface` that the project to load must support. The TypeScript
   *   type for the returned project data provider will have the project data provider interface type
   *   associated with this `projectInterface`. If the project does not implement this
   *   `projectInterface` (according to its metadata), an error will be thrown.
   * @param projectId ID for the project to load
   * @param pdpFactoryId Optional ID of the PDP factory from which to get the project data provider if
   *   the PDP factory supports this project id and project interface. If not provided, then look in
   *   all available PDP factories for the given project ID.
   * @returns Project data provider with types that are associated with the given `projectInterface`
   * @throws If did not find a project data provider for the project id that supports the requested
   *   `projectInterface` (and from the requested PDP factory if specified)
   */
  export function get<ProjectInterface extends ProjectInterfaces>(
    projectInterface: ProjectInterface,
    projectId: string,
    pdpFactoryId?: string,
  ): Promise<ProjectDataProviderInterfaces[ProjectInterface]>;
  export interface PapiBackendProjectDataProviderService {
    registerProjectDataProviderEngineFactory: typeof registerProjectDataProviderEngineFactory;
    get: typeof get;
  }
  /**
   *
   * Service that registers and gets project data providers
   */
  export const papiBackendProjectDataProviderService: PapiBackendProjectDataProviderService;
  export interface PapiFrontendProjectDataProviderService {
    get: typeof get;
  }
  /**
   *
   * Service that gets project data providers
   */
  export const papiFrontendProjectDataProviderService: {
    get: typeof get;
  };
}
declare module 'shared/data/file-system.model' {
  /** Types to use with file system operations */
  /**
   * Represents a path in file system or other. Has a scheme followed by :// followed by a relative
   * path. If no scheme is provided, the app scheme is used. Available schemes are as follows:
   *
   * - `app://` - goes to the `.platform.bible` directory inside the user's home directory.
   *
   *   - On Linux and Mac, this is `$HOME/.platform.bible`
   *   - On Windows, this is `%USERPROFILE%/.platform.bible`
   *   - Note: In development, `app://` always goes to `paranext-core/dev-appdata`
   * - `cache://` - goes to the app's temporary file cache at `app://cache`
   * - `data://` - goes to the app's data storage location at `app://data`
   * - `resources://` - goes to the `resources` directory inside the install directory
   *
   *   - Note: In development, `resources://` always goes to the repo root, `paranext-core`. Not all files
   *       are copied into the production `resources` folder, though. See `electron-builder.json5`'s
   *       `extraResources` for some that are copied.
   * - `file://` - an absolute file path from drive root
   *
   * Note: projects are stored in the production version of `app://projects` regardless of whether you
   * are in production or development
   *
   * @example This kind of Uri could look like `app://projects/1234/notes.txt`
   *
   * Note: This kind of Uri does not include extension Uris, which support an additional set of
   * schemes and are only available for use in the extension host.
   *
   * @example An extension Uri might look like `papi-extension://my-extension/assets/notes.txt`
   *
   * You can convert from a `Uri` to a file path using `getPathFromUri`.
   *
   * You can convert from an Extension Uri to a Uri using `getUriFromExtensionUri`.
   */
  export type Uri = string;
}
declare module 'node/utils/util' {
  import { Uri } from 'shared/data/file-system.model';
  /** Name of the directory in app that should be used to hold extension data */
  export const EXTENSION_DATA_DIR = 'extensions';
  /** Name of the directory in app where installed extensions live */
  export const INSTALLED_EXTENSIONS_DIR = 'installed-extensions';
  /** Name of the directory in app where disabled extensions live */
  export const DISABLED_EXTENSIONS_DIR = 'disabled-extensions';
  /** Name of the directory in cache where installed extensions are unzipped and run */
  export const UNZIPPED_EXTENSIONS_CACHE_DIR = 'extensions';
  export const FILE_PROTOCOL = 'file://';
  export const RESOURCES_PROTOCOL = 'resources://';
  export function resolveHtmlPath(htmlFileName: string): string;
  /**
   * Gets the platform-specific user Platform.Bible folder for this application
   *
   * When running in development: `<repo_directory>/dev-appdata`
   *
   * When packaged: `<user_home_directory>/.platform.bible`
   */
  export const getAppDir: import('memoize-one').MemoizedFn<() => string>;
  /**
   * Resolves the uri to a path
   *
   * @param uri The uri to resolve
   * @returns Real path to the uri supplied
   */
  export function getPathFromUri(uri: Uri): string;
  /**
   * Combines the uri passed in with the paths passed in to make one uri
   *
   * @param uri Uri to start from
   * @param paths Paths to combine into the uri
   * @returns One uri that combines the uri and the paths in left-to-right order
   */
  export function joinUriPaths(uri: Uri, ...paths: string[]): Uri;
  /**
   * Determines if running in noisy dev mode
   *
   * @returns True if the process is running in noisy dev mode, false otherwise
   */
  export const isNoisyDevModeEnvVariableSet: () => boolean;
  /**
   * Determines if startup timing marks are requested for this launch
   *
   * @returns True if the `PT_STARTUP_MARKS` environment variable requests startup timing marks, false
   *   otherwise
   */
  export const isStartupMarksEnvVariableSet: () => boolean;
}
declare module 'node/services/node-file-system.service' {
  /** File system calls from Node */
  import fs, { BigIntStats } from 'fs';
  import { Uri } from 'shared/data/file-system.model';
  /** Type containing the buffer encoding strings for the `readFileText` function */
  export type BufferEncoding =
    | 'ascii'
    | 'utf8'
    | 'utf-8'
    | 'utf16le'
    | 'utf-16le'
    | 'ucs2'
    | 'ucs-2'
    | 'base64'
    | 'base64url'
    | 'latin1'
    | 'binary'
    | 'hex';
  /**
   * Read a text file
   *
   * @param uri URI of file
   * @returns Promise that resolves to the contents of the file
   */
  export function readFileText(uri: Uri, encoding?: BufferEncoding): Promise<string>;
  /**
   * Read a binary file
   *
   * @param uri URI of file
   * @returns Promise that resolves to the contents of the file
   */
  export function readFileBinary(uri: Uri): Promise<Buffer>;
  /**
   * Write data to a file
   *
   * @param uri URI of file
   * @param fileContents String or Buffer to write into the file
   * @returns Promise that resolves after writing the file
   */
  export function writeFile(uri: Uri, fileContents: string | Buffer): Promise<void>;
  /**
   * Copies a file from one location to another. Creates the path to the destination if it does not
   * exist
   *
   * @param sourceUri The location of the file to copy
   * @param destinationUri The uri to the file to create as a copy of the source file
   * @param mode Bitwise modifiers that affect how the copy works. See
   *   [`fsPromises.copyFile`](https://nodejs.org/api/fs.html#fspromisescopyfilesrc-dest-mode) for
   *   more information
   */
  export function copyFile(
    sourceUri: Uri,
    destinationUri: Uri,
    mode?: Parameters<typeof fs.promises.copyFile>[2],
  ): Promise<void>;
  /**
   * Moves a file from one location to another
   *
   * @param sourceUri The location of the file to move
   * @param destinationUri The uri where the file should be moved
   */
  export function moveFile(sourceUri: Uri, destinationUri: Uri): Promise<void>;
  /**
   * Delete a file if it exists
   *
   * @param uri URI of file
   * @returns Promise that resolves when the file is deleted or determined to not exist
   */
  export function deleteFile(uri: Uri): Promise<void>;
  /**
   * Get stats about the file or directory. Note that BigInts are used instead of ints to avoid.
   * https://en.wikipedia.org/wiki/Year_2038_problem
   *
   * @param uri URI of file or directory
   * @returns Promise that resolves to object of type https://nodejs.org/api/fs.html#class-fsstats if
   *   file or directory exists, undefined if it doesn't
   */
  export function getStats(uri: Uri): Promise<BigIntStats | undefined>;
  /**
   * Set the last modified and accessed times for the file or directory
   *
   * @param uri URI of file or directory
   * @returns Promise that resolves once the touch operation finishes
   */
  export function touch(uri: Uri, date: Date): Promise<void>;
  /** Type of file system item in a directory */
  export enum EntryType {
    File = 'file',
    Directory = 'directory',
    Unknown = 'unknown',
  }
  /** All entries in a directory, mapped from entry type to array of uris for the entries */
  export type DirectoryEntries = Readonly<{
    [entryType in EntryType]: Uri[];
  }>;
  /**
   * Reads a directory and returns lists of entries in the directory by entry type.
   *
   * @param uri - URI of directory.
   * @param entryFilter - Function to filter out entries in the directory based on their names.
   * @returns Map of entry type to list of uris for each entry in the directory with that type.
   */
  export function readDir(
    uri: Uri,
    entryFilter?: (entryName: string) => boolean,
  ): Promise<DirectoryEntries>;
  /**
   * Create a directory in the file system if it does not exist. Does not throw if it already exists.
   *
   * @param uri URI of directory
   * @returns Promise that resolves once the directory has been created
   */
  export function createDir(uri: Uri): Promise<void>;
  /**
   * Remove a directory and all its contents recursively from the file system
   *
   * @param uri URI of directory
   * @returns Promise that resolves when the delete operation finishes
   */
  export function deleteDir(uri: Uri): Promise<void>;
}
declare module 'shared/models/extension-basic-data.model' {
  /** Represents an object that contains the most basic information about an extension */
  export type ExtensionBasicData = {
    /** Name of an extension */
    name: string;
  };
}
declare module 'node/models/execution-token.model' {
  import { ExtensionBasicData } from 'shared/models/extension-basic-data.model';
  /** For now this is just for extensions, but maybe we will want to expand this in the future */
  export type ExecutionTokenType = 'extension';
  /** Execution tokens can be passed into API calls to provide context about their identity */
  export class ExecutionToken implements ExtensionBasicData {
    readonly type: ExecutionTokenType;
    readonly name: string;
    readonly nonce: string;
    constructor(tokenType: ExecutionTokenType, name: string);
    getHash(): string;
  }
}
declare module 'node/services/execution-token.service' {
  import { ExecutionToken } from 'node/models/execution-token.model';
  /**
   * This should be called when extensions are being loaded
   *
   * @param extensionName Name of the extension to register
   * @returns Token that can be passed to `tokenIsValid` to authenticate or authorize API callers. It
   *   is important that the token is not shared to avoid impersonation of API callers.
   */
  function registerExtension(extensionName: string): ExecutionToken;
  /**
   * Remove a registered token. Note that a hash of a token is what is needed to unregister, not the
   * full token itself (notably not the nonce), so something can be delegated the ability to
   * unregister a token without having been given the full token itself.
   *
   * @param extensionName Name of the extension that was originally registered
   * @param tokenHash Value of `getHash()` of the token that was originally registered.
   * @returns `true` if the token was successfully unregistered, `false` otherwise
   */
  function unregisterExtension(extensionName: string, tokenHash: string): boolean;
  /**
   * This should only be needed by services that need to contextualize the response for the caller
   *
   * @param executionToken Token that was previously registered.
   * @returns `true` if the token matches a token that was previous registered, `false` otherwise.
   */
  function tokenIsValid(executionToken: ExecutionToken): boolean;
  export const executionTokenService: {
    registerExtension: typeof registerExtension;
    unregisterExtension: typeof unregisterExtension;
    tokenIsValid: typeof tokenIsValid;
  };
  export default executionTokenService;
}
declare module 'extension-host/services/extension-storage.service' {
  import { ExecutionToken } from 'node/models/execution-token.model';
  import { Buffer } from 'node:buffer';
  /**
   * This is only intended to be called by the extension service. This service cannot call into the
   * extension service or it causes a circular dependency.
   */
  export function setExtensionUris(urisPerExtension: Map<string, string>): void;
  /** Return a URI to the specified file or directory within the extension's installation directory */
  export function buildExtensionUriFromPath(extensionName: string, filePath: string): string;
  /**
   * Read a text file from the the extension's installation directory
   *
   * @param token ExecutionToken provided to the extension when `activate()` was called
   * @param filePath Path to the file or directory to be read
   * @returns Promise for a string with the contents of the file
   */
  function readTextFileFromInstallDirectory(
    token: ExecutionToken,
    filePath: string,
  ): Promise<string>;
  /**
   * Read a binary file from the the extension's installation directory
   *
   * @param token ExecutionToken provided to the extension when `activate()` was called
   * @param filePath Path to the file or directory to be read
   * @returns Promise for a Buffer with the contents of the file
   */
  function readBinaryFileFromInstallDirectory(
    token: ExecutionToken,
    filePath: string,
  ): Promise<Buffer>;
  /**
   * Read data specific to the user (as identified by the OS) and extension (as identified by the
   * ExecutionToken)
   *
   * @param token ExecutionToken provided to the extension when `activate()` was called
   * @param key Unique identifier of the data
   * @returns Promise for a string containing the data
   */
  function readUserData(token: ExecutionToken, key: string): Promise<string>;
  /**
   * Write data specific to the user (as identified by the OS) and extension (as identified by the
   * ExecutionToken)
   *
   * @param token ExecutionToken provided to the extension when `activate()` was called
   * @param key Unique identifier of the data
   * @param data Data to be written
   * @returns Promise that will resolve if the data is written successfully
   */
  function writeUserData(token: ExecutionToken, key: string, data: string): Promise<void>;
  /**
   * Delete data previously written that is specific to the user (as identified by the OS) and
   * extension (as identified by the ExecutionToken)
   *
   * @param token ExecutionToken provided to the extension when `activate()` was called
   * @param key Unique identifier of the data
   * @returns Promise that will resolve if the data is deleted successfully
   */
  function deleteUserData(token: ExecutionToken, key: string): Promise<void>;
  export interface ExtensionStorageService {
    readTextFileFromInstallDirectory: typeof readTextFileFromInstallDirectory;
    readBinaryFileFromInstallDirectory: typeof readBinaryFileFromInstallDirectory;
    readUserData: typeof readUserData;
    writeUserData: typeof writeUserData;
    deleteUserData: typeof deleteUserData;
  }
  /**
   *
   * This service provides extensions in the extension host the ability to read/write data based on
   * the extension identity and current user (as identified by the OS). This service will not work
   * within the renderer.
   */
  export const extensionStorageService: ExtensionStorageService;
  export default extensionStorageService;
}
declare module 'shared/models/dialog-options.model' {
  import { LocalizeKey } from 'platform-bible-utils';
  /** General options to adjust dialogs (created from `papi.dialogs`) */
  export type DialogOptions = {
    /**
     * Dialog title to display in the header. If you provide a {@link LocalizeKey}, it will be
     * localized before displaying.
     *
     * Default depends on the dialog
     */
    title?: string | LocalizeKey;
    /** Url of dialog icon to display in the header. Default is Platform.Bible logo */
    iconUrl?: string;
    /**
     * Name of a lucide icon (kebab-case, e.g. `refresh-cw`) to display in the header. Takes
     * precedence over {@link DialogOptions.iconUrl}. The icons the platform can show are listed in
     * `LUCIDE_ICON_NAMES` (exported from `platform-bible-react/experimental`). An unknown name is
     * ignored and {@link DialogOptions.iconUrl} is used instead.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    iconName?: string;
    /**
     * The message to show the user in the dialog. If you provide a {@link LocalizeKey}, it will be
     * localized before displaying.
     *
     * Default depends on the dialog
     */
    prompt?: string | LocalizeKey;
    /** Whether to render as a modal overlay instead of an rc-dock floating tab. Defaults to false. */
    isModal?: boolean;
  };
  /** Keys of properties on {@link DialogOptions} that should be localized if they are LocalizeKeys */
  export const DIALOG_OPTIONS_LOCALIZABLE_PROPERTY_KEYS: readonly [
    'title',
    'prompt',
    'okLabel',
    'cancelLabel',
  ];
  /** Data in each tab that is a dialog. Added to DialogOptions in `dialog.service-shard.ts` */
  export type DialogData = DialogOptions & {
    isDialog: true;
  };
}
declare module 'shared/data/feedback-areas.data' {
  /** The {@link FEEDBACK_AREAS} entry that is sent as no area at all */
  export const FEEDBACK_AREA_OTHER = 'Other';
  /**
   * Organizational areas a user can pick when reporting a problem, in Paratext 9's order. Values are
   * sent to Usersnap verbatim, so they match Support's records; the dialog shows each one under a
   * localized label instead.
   */
  export const FEEDBACK_AREAS: readonly [
    'UBS Africa',
    'UBS Americas',
    'UBS Asia-Pacific',
    'UBS Europe Middle-East',
    'SIL Africa',
    'SIL Americas',
    'SIL Asia',
    'SIL Pacific',
    'SIL Eurasia',
    'Other',
  ];
  /** One of the fixed {@link FEEDBACK_AREAS} */
  export type FeedbackArea = (typeof FEEDBACK_AREAS)[number];
  /** Whether `value` is one of the fixed {@link FEEDBACK_AREAS} */
  export function isFeedbackArea(value: unknown): value is FeedbackArea;
}
declare module 'renderer/components/dialogs/dialog-base.data' {
  import { FloatSize, TabLoader, TabSaver } from 'shared/models/docking-framework.model';
  import { DialogData } from 'shared/models/dialog-options.model';
  import { ReactElement } from 'react';
  /** Base type for DialogDefinition. Contains reasonable defaults for dialogs */
  export type DialogDefinitionBase = Readonly<{
    /** Overwritten in {@link DialogDefinition}. Must be specified by all DialogDefinitions */
    tabType?: string;
    /** Overwritten in {@link DialogDefinition}. Must be specified by all DialogDefinitions */
    Component?: (props: DialogProps) => ReactElement;
    /**
     * The default icon for this dialog. This may be overridden by the `DialogOptions.iconUrl`
     *
     * Defaults to the Platform.Bible logo
     */
    defaultIconUrl?: string;
    /**
     * The default title for this dialog. This may be overridden by the `DialogOptions.title`
     *
     * Defaults to the DialogDefinition's `tabType`
     */
    defaultTitle?: string;
    /** The width and height at which the dialog will be loaded in CSS `px` units */
    initialSize: FloatSize;
    /** The minimum width to which the dialog can be set in CSS `px` units */
    minWidth?: number;
    /** The minimum height to which the dialog can be set in CSS `px` units */
    minHeight?: number;
    /**
     * The ARIA role to use when this dialog is rendered as a modal overlay.
     *
     * - `'alertdialog'` for dialogs that interrupt the user and require acknowledgment (alert, confirm)
     * - `'dialog'` for general-purpose dialogs (selection, about, etc.)
     *
     * Defaults to `'dialog'`
     */
    dialogRole?: 'dialog' | 'alertdialog';
    /**
     * Whether this dialog's own `Component` renders a `DialogTitle`.
     *
     * When it does, the modal shell must not also render its fallback title: Radix derives the id
     * from the `Dialog.Root` context, so a second title reuses the same id. The duplicate id is a
     * `duplicate-id-aria` accessibility violation, and `aria-labelledby` resolves to whichever
     * element comes first in document order — the shell's generic text, not the component's specific,
     * localized text.
     *
     * Independent of {@link providesOwnDescription} on purpose: a dialog that renders a title but no
     * description (or the reverse) still needs the shell's fallback for the half it omits, and a
     * single combined flag would make it choose between a duplicate id and no accessible description
     * at all.
     *
     * Defaults to `false`, which keeps the fallback title for dialogs that render none.
     */
    providesOwnTitle?: boolean;
    /**
     * Whether this dialog's own `Component` renders a `DialogDescription`.
     *
     * The description half of {@link providesOwnTitle}, with the same duplicate-id consequence. Set it
     * only when the component renders a description for EVERY state it can be opened in — a
     * description that renders conditionally (from an optional `prompt`, say) leaves the dialog with
     * no description at all whenever the value is absent, because the shell's fallback is gone.
     *
     * Defaults to `false`, which keeps the fallback description for dialogs that render none.
     */
    providesOwnDescription?: boolean;
    /**
     * The function used to load the dialog into the dock layout. Default uses the `Component` field
     * and passes in the `DialogProps`
     */
    loadDialog: TabLoader;
    /**
     * The function used to save the dialog into the dock layout
     *
     * Default does not save the dialog as they cannot properly be restored yet.
     *
     * TODO: preserve requests between refreshes - save the dialog info in such a way that it works
     * when loading again after refresh
     */
    saveDialog: TabSaver;
  }>;
  /** Props provided to the dialog component */
  export type DialogProps<TData = unknown> = DialogData & {
    /**
     * Sends the data as a resolved response to the dialog request and closes the dialog
     *
     * @param data Data with which to resolve the request
     */
    submitDialog(data: TData): void;
    /** Cancels the dialog request (resolves the response with `undefined`) and closes the dialog */
    cancelDialog(): void;
    /**
     * Rejects the dialog request with the specified message and closes the dialog
     *
     * @param errorMessage Message to explain why the dialog request was rejected
     */
    rejectDialog(errorMessage: string): void;
  };
  /**
   * Set the functionality of submitting and canceling dialogs. This should be called specifically by
   * `dialog.service-shard.ts` immediately on startup and by nothing else. This is only here to
   * mitigate a dependency cycle
   *
   * @param dialogServiceFunctions Functions from the dialog service shard for resolving and rejecting
   *   dialogs
   */
  export function hookUpDialogService({
    resolveDialogRequest: resolve,
    rejectDialogRequest: reject,
  }: {
    resolveDialogRequest: (id: string, data: unknown | undefined) => void;
    rejectDialogRequest: (id: string, message: string) => void;
  }): void;
  /**
   * Static definition of a dialog that can be shown in Platform.Bible
   *
   * For good defaults, dialogs can include all the properties of this dialog. Dialogs must then
   * specify `tabType` and `Component` in order to comply with `DialogDefinition`
   *
   * Note: this is not a class that can be inherited because all properties would be static but then
   * we would not be able to use the default `loadDialog` because it would be using a static reference
   * to a nonexistent `Component`. Instead of inheriting this as a class, any dialog definition can
   * spread this `{ ...DIALOG_BASE }`
   */
  export const DIALOG_BASE: DialogDefinitionBase;
  export default DIALOG_BASE;
}
declare module 'renderer/components/dialogs/dialog-definition.model' {
  import { DialogOptions } from 'shared/models/dialog-options.model';
  import type { FeedbackArea } from 'shared/data/feedback-areas.data';
  import { DialogDefinitionBase, DialogProps } from 'renderer/components/dialogs/dialog-base.data';
  import { ReactElement } from 'react';
  import { ProjectMetadataFilterOptions } from 'shared/models/project-data-provider-factory.interface';
  import { DblResourceData, LocalizeKey, ResourceType } from 'platform-bible-utils';
  /** The tabType for the about dialog in `about-dialog.component.tsx` */
  export const ABOUT_DIALOG_TYPE = 'platform.aboutDialog';
  /** The tabType for the select project dialog in `select-project.dialog.tsx` */
  export const SELECT_PROJECT_DIALOG_TYPE = 'platform.selectProject';
  /** The tabType for the select multiple projects dialog in `select-multiple-projects.dialog.tsx` */
  export const SELECT_MULTIPLE_PROJECTS_DIALOG_TYPE = 'platform.selectMultipleProjects';
  /**
   * The tabType for the select books dialog in `select-books-dialog.component.tsx`
   *
   * @deprecated 2026-05-13. This dialog is no longer used by Platform.Bible and will be removed in a
   *   later version. To let users select books, use the `SelectBooks` component from
   *   `platform-bible-react` instead.
   */
  export const SELECT_BOOKS_DIALOG_TYPE = 'platform.selectBooks';
  /** The dialogType for alert dialogs rendered via overlay */
  export const ALERT_DIALOG_TYPE = 'platform.alert';
  /** The dialogType for confirm dialogs rendered via overlay */
  export const CONFIRM_DIALOG_TYPE = 'platform.confirm';
  /**
   * The tabType for the resource picker dialog in `resource-picker.dialog.tsx`
   *
   * @experimental This dialog was recently added, and its shape may change as we learn how it is used.
   *   It is not yet a stable contract.
   */
  export const RESOURCE_PICKER_DIALOG_TYPE = 'platform.resourcePicker';
  /**
   * The tabType for the project picker dialog in `project-picker.dialog.tsx`. Lists the user's
   * projects only — editable and read-only — never published resources.
   *
   * @experimental This dialog was recently added, and its shape may change as we learn how it is used.
   *   It is not yet a stable contract.
   */
  export const PROJECT_PICKER_DIALOG_TYPE = 'platform.projectPicker';
  /**
   * The tabType for the Team layout dialog in `team-layout.dialog.tsx`.
   *
   * The `shareLayout` spelling here, in `SHARE_LAYOUT_DIALOG_TYPE` and in the `%shareLayoutDialog_*%`
   * localization keys is deliberately frozen: these are published contracts, and renaming them would
   * break saved layouts and translator catalogs for a cosmetic gain.
   */
  export const SHARE_LAYOUT_DIALOG_TYPE = 'platform.shareLayoutDialog';
  /**
   * The dialogType for the report-details consent dialog in `report-details-consent.dialog.tsx`.
   * Shown before the problem-report form opens so the user can decide whether their personal details
   * go with the report.
   *
   * @experimental This dialog was recently added, and its shape may change as we learn how it is used.
   *   It is not yet a stable contract.
   */
  export const REPORT_DETAILS_CONSENT_DIALOG_TYPE = 'platform.reportDetailsConsent';
  type ProjectDialogOptionsBase = DialogOptions & ProjectMetadataFilterOptions;
  /**
   * Options to provide when showing the Select Project dialog. Projects that cannot be opened (see
   * `ProjectMetadata.unsupportedReason`) are never listed, even when named in `includeProjectIds`.
   */
  export type SelectProjectDialogOptions = ProjectDialogOptionsBase;
  /**
   * Options to provide when showing the Select Multiple Project dialog. Projects that cannot be
   * opened (see `ProjectMetadata.unsupportedReason`) are never listed, even when named in
   * `includeProjectIds`.
   */
  export type SelectMultipleProjectsDialogOptions = ProjectDialogOptionsBase & {
    /**
     * Project IDs that should start selected in the dialog. The id of a project that cannot be opened
     * has no row to unselect, so it is returned unchanged on submit.
     */
    selectedProjectIds?: string[];
  };
  /**
   * Options to provide when showing the Select Books dialog
   *
   * @deprecated 2026-05-13. This dialog is no longer used by Platform.Bible and will be removed in a
   *   later version. To let users select books, use the `SelectBooks` component from
   *   `platform-bible-react` instead.
   */
  export type SelectBooksDialogOptions = DialogOptions & {
    /** Books IDs that should start selected in the dialog */
    selectedBookIds?: string[];
  };
  /** Options to provide when showing an alert dialog */
  export type AlertDialogOptions = DialogOptions & {
    /** The message body displayed in the dialog. Required for alert dialogs. */
    prompt: string | LocalizeKey;
    /** Custom label for the OK button. Defaults to a localized "OK". */
    okLabel?: string | LocalizeKey;
  };
  /**
   * Options to provide when showing the Resource Picker dialog
   *
   * @experimental This dialog was recently added, and its shape may change as we learn how it is used.
   *   It is not yet a stable contract.
   */
  export type ResourcePickerDialogOptions = DialogOptions & {
    /** If provided, only resources of this type (or any of the listed types) are shown */
    resourceType?: ResourceType | ResourceType[];
    /** IDs of resources already selected in the calling panel */
    selectedResourceIds?: string[];
    /**
     * IDs among `selectedResourceIds` that belong to the team: the resources a project administrator
     * shared, which the user cannot remove. When provided, the selected resources are listed as "Team
     * resources", locked, and "User resources"; when omitted, they are all listed as "Included". An
     * ID that is not also in `selectedResourceIds` is ignored.
     */
    teamResourceIds?: string[];
    /**
     * When true, and `teamResourceIds` is provided, each row under "User resources" gets a remove
     * button, and pressing it returns that resource with the action `'remove'`. Defaults to false:
     * selected resources cannot be picked or removed.
     */
    allowRemove?: boolean;
    /**
     * Already-localized sentence shown above the resource list explaining something the caller knows
     * that limits what picking a resource will do. Shown ahead of any explanation the dialog itself
     * has for an incomplete list.
     */
    notice?: string;
    /**
     * When false, resources already installed on this computer are shown but cannot be picked. Use it
     * when the caller can act on a resource that still needs installing but has nothing to do with
     * one that is already on disk. Defaults to true.
     */
    allowSelectingInstalled?: boolean;
  };
  /**
   * What the Resource Picker dialog returns: the resource the user chose, and whether they chose to
   * add it or to remove it from their list (see `allowRemove`)
   *
   * @experimental This dialog was recently added, and its shape may change as we learn how it is used.
   *   It is not yet a stable contract.
   */
  export type ResourcePickerDialogResult = {
    resource: DblResourceData;
    action: 'add' | 'remove';
  };
  /**
   * Options to provide when showing the Project Picker dialog (no extra options needed). The dialog
   * lists the user's projects only — editable and read-only — never published resources.
   *
   * @experimental This dialog was recently added, and its shape may change as we learn how it is used.
   *   It is not yet a stable contract.
   */
  export type ProjectPickerOptions = DialogOptions;
  /** Options to provide when showing the Team layout dialog */
  export type ShareLayoutDialogOptions = DialogOptions & {
    /** The project whose layout is being shared */
    projectId: string;
  };
  /**
   * The personal details the report-details consent dialog lists. Never holds log content. Absent
   * fields are not shown.
   *
   * @experimental
   */
  export type ReportDetailsForConsent = {
    /** Name the user is registered under */
    registeredUser?: string;
    /**
     * Email address the user registered with. The dialog offers it as the reply address rather than
     * listing it, and it is never sent as a detail.
     */
    email?: string;
    /** Name of the supporter (organization) the user is registered with */
    supporter?: string;
    /** Name of this computer */
    computerName?: string;
    /** Part of the app the user was working in when reporting */
    component?: string;
  };
  /**
   * The user's choices from the report-details consent dialog.
   *
   * @experimental
   */
  export type ReportDetailsChoice = {
    /** Whether the user agreed to send the personal details and logs with this report */
    includePersonalDetails: boolean;
    /** Area the user picked. `Other` is sent as no area. */
    area?: FeedbackArea;
    /**
     * The trimmed address the user chose to be replied to at, which goes in the report form's email
     * field whether or not they included their details. Absent when they chose not to be replied to.
     */
    replyEmail?: string;
  };
  /**
   * Options to provide when showing the report-details consent dialog.
   *
   * @experimental
   */
  export type ReportDetailsConsentDialogOptions = DialogOptions & {
    /** The personal details the dialog lists. Absent fields are not shown. */
    details: ReportDetailsForConsent;
    /** Area to pre-select, typically the one the user picked last time */
    initialArea?: string;
    /**
     * Pre-fills the reply address for a user with no registration email, typically the address they
     * last typed on a feedback form themselves. Ignored when `details` has an email.
     */
    lastTypedEmail?: string;
  };
  /** Options to provide when showing a confirm dialog */
  export type ConfirmDialogOptions = DialogOptions & {
    /** The message body displayed in the dialog. Required for confirm dialogs. */
    prompt: string | LocalizeKey;
    /** Custom label for the OK button. Defaults to a localized "OK". */
    okLabel?: string | LocalizeKey;
    /** Custom label for the Cancel button. Defaults to a localized "Cancel". */
    cancelLabel?: string | LocalizeKey;
    /** Whether to style the OK button as a destructive action (e.g., red) */
    isDestructive?: boolean;
  };
  /**
   * Mapped type for dialog functions to use in getting various types for dialogs
   *
   * Keys should be dialog names, and values should be {@link DialogDataTypes}
   */
  export interface DialogTypes {
    [ABOUT_DIALOG_TYPE]: DialogDataTypes<DialogOptions, void>;
    [SELECT_PROJECT_DIALOG_TYPE]: DialogDataTypes<SelectProjectDialogOptions, string>;
    [SELECT_MULTIPLE_PROJECTS_DIALOG_TYPE]: DialogDataTypes<
      SelectMultipleProjectsDialogOptions,
      string[]
    >;
    /**
     * @deprecated 2026-05-13. This dialog is no longer used by Platform.Bible and will be removed in
     *   a later version. To let users select books, use the `SelectBooks` component from
     *   `platform-bible-react` instead.
     */
    [SELECT_BOOKS_DIALOG_TYPE]: DialogDataTypes<SelectBooksDialogOptions, string[]>;
    [ALERT_DIALOG_TYPE]: DialogDataTypes<AlertDialogOptions, true>;
    [CONFIRM_DIALOG_TYPE]: DialogDataTypes<ConfirmDialogOptions, boolean>;
    /**
     * @experimental This dialog was recently added, and its shape may change as we learn how it is
     *   used. It is not yet a stable contract.
     */
    [RESOURCE_PICKER_DIALOG_TYPE]: DialogDataTypes<
      ResourcePickerDialogOptions,
      ResourcePickerDialogResult
    >;
    /**
     * @experimental This dialog was recently added, and its shape may change as we learn how it is
     *   used. It is not yet a stable contract.
     */
    [PROJECT_PICKER_DIALOG_TYPE]: DialogDataTypes<ProjectPickerOptions, string>;
    [SHARE_LAYOUT_DIALOG_TYPE]: DialogDataTypes<ShareLayoutDialogOptions, boolean>;
    /**
     * @experimental This dialog was recently added, and its shape may change as we learn how it is
     *   used. It is not yet a stable contract.
     */
    [REPORT_DETAILS_CONSENT_DIALOG_TYPE]: DialogDataTypes<
      ReportDetailsConsentDialogOptions,
      ReportDetailsChoice
    >;
  }
  /** All dialog types that have DialogDefinition entries */
  export type DialogTabTypes = keyof DialogTypes;
  /** Types related to a specific dialog */
  export type DialogDataTypes<TOptions extends DialogOptions, TReturnType> = {
    /**
     * The dialog options to specify when calling the dialog. Passed into `loadDialog` as
     * SavedTabInfo.data
     *
     * The default implementation of `loadDialog` passes all the options down to the dialog component
     * as props
     */
    options: TOptions;
    /** The type of the response to the dialog request */
    responseType: TReturnType;
    /** Props provided to the dialog component */
    props: DialogProps<TReturnType> & TOptions;
  };
  export type DialogDefinition<DialogTabType extends DialogTabTypes> = Readonly<
    DialogDefinitionBase & {
      /**
       * Type of tab - indicates what kind of built-in dock layout tab this dialog definition
       * represents
       */
      tabType: DialogTabType;
      /**
       * React component to render for this dialog
       *
       * This must be specified only if you do not overwrite the default `loadDialog`
       *
       * @param props Props that will be passed through from the dialog tab's data
       * @returns React element to render
       */
      Component: (
        props: DialogProps<DialogTypes[DialogTabType]['responseType']> &
          DialogTypes[DialogTabType]['options'],
      ) => ReactElement;
    }
  >;
}
declare module 'shared/services/dialog.service-model' {
  import {
    DialogTabTypes,
    DialogTypes,
    SelectProjectDialogOptions,
  } from 'renderer/components/dialogs/dialog-definition.model';
  /**
   *
   * Prompt the user for responses with dialogs
   */
  export interface DialogService {
    /**
     * Shows a dialog to the user and prompts the user to respond
     *
     * @type `TReturn` - The type of data the dialog responds with
     * @param dialogType The type of dialog to show the user
     * @param options Various options for configuring the dialog that shows
     * @returns Returns the user's response or `undefined` if the user cancels
     */
    showDialog<DialogTabType extends DialogTabTypes>(
      dialogType: DialogTabType,
      options?: DialogTypes[DialogTabType]['options'],
    ): Promise<DialogTypes[DialogTabType]['responseType'] | undefined>;
    /**
     * Shows a select project dialog to the user and prompts the user to select a project
     *
     * @param options Various options for configuring the dialog that shows
     * @returns Returns the user's selected project id or `undefined` if the user cancels
     */
    selectProject(options?: SelectProjectDialogOptions): Promise<string | undefined>;
    /** Shows the about dialog */
    showAboutDialog(): Promise<void>;
  }
  /** Prefix on requests that indicates that the request is related to dialog operations */
  export const CATEGORY_DIALOG = 'dialog';
}
declare module 'shared/services/dialog.service' {
  import { DialogService } from 'shared/services/dialog.service-model';
  export const dialogService: DialogService;
  export default dialogService;
}
declare module 'shared/models/create-process-privilege.model' {
  import {
    ChildProcess,
    ChildProcessByStdio,
    ForkOptions,
    SpawnOptionsWithStdioTuple,
    StdioPipe,
  } from 'child_process';
  import { Readable, Writable } from 'stream';
  import { ExtensionBasicData } from 'shared/models/extension-basic-data.model';
  /**
   *
   * Run {@link spawn} to create a child process. The platform will automatically kill all child
   * processes created this way in packaged builds.
   *
   * This method is essentially a layer over the [`spawn`
   * method](https://nodejs.org/api/child_process.html#child_processspawncommand-args-options) from
   * the Node `child_process` module. Please see its documentation for more information.
   *
   * @example The following example assumes there are subdirectories in the extension's files for
   * win32, linux, and macOS that include appropriate executables.
   *
   * ```@typescript
   * export async function activate(context: ExecutionActivationContext) {
   *   const { executionToken } = context;
   *   const { createProcess } = context.elevatedPrivileges;
   *   if (!createProcess)
   *     throw new Error('Forgot to add "createProcess" to "elevatedPrivileges" in manifest.json');
   *   switch (createProcess.osData.platform) {
   *     case 'win32':
   *       createProcess.spawn(executionToken, 'win32/RunMe.exe', [], { stdio: [null, null, null] });
   *       break;
   *     case 'linux':
   *       createProcess.spawn(executionToken, 'linux/runMe', [], { stdio: [null, null, null] });
   *       break;
   *     case 'darwin':
   *       createProcess.spawn(executionToken, 'macOS/runMe', [], { stdio: [null, null, null] });
   *       break;
   *     default:
   *       throw new Error(`Unsupported platform: ${createProcess.osData.platform}`);
   *   }
   * ```
   *
   * @param executionToken ExecutionToken object provided when an extension was activated
   * @param command Command to run to start the process
   * @param args Arguments to pass to the command
   * @param options Options to pass to `spawn`. The `cwd` option will be overridden to the extension's
   *   root directory.
   * @returns A {@link ChildProcessByStdio} object representing the command
   */
  export type PlatformSpawn = (
    executionToken: ExtensionBasicData,
    command: string,
    args: readonly string[],
    options: Omit<SpawnOptionsWithStdioTuple<StdioPipe, StdioPipe, StdioPipe>, 'cwd'>,
  ) => ChildProcessByStdio<Writable, Readable, Readable>;
  /**
   *
   * Run {@link fork} to create a child process. The platform will automatically kill all child
   * processes created this way in packaged builds.
   *
   * This method is essentially a layer over the [`fork`
   * method](https://nodejs.org/api/child_process.html#child_processforkmodulepath-args-options) from
   * the Node `child_process` module. Please see its documentation for more information.
   *
   * @example The following example assumes there is a file named `childProcess.js` in the extension's
   * `assets` subdirectory
   *
   * ```@typescript
   * export async function activate(context: ExecutionActivationContext) {
   *   const { executionToken } = context;
   *   const { createProcess } = context.elevatedPrivileges;
   *   if (!createProcess)
   *     throw new Error('Forgot to add "createProcess" to "elevatedPrivileges" in manifest.json');
   *   createProcess.fork(executionToken, 'assets/childProcess.js');
   * ```
   *
   * @param executionToken ExecutionToken object provided when an extension was activated
   * @param modulePath The module to run in the child
   * @param args Arguments to pass when creating the node process
   * @param options Options to pass to `fork`. The `cwd` option will be overridden to the extension's
   *   root directory.
   * @returns A {@link ChildProcess} object representing the process running the module
   */
  export type PlatformFork = (
    executionToken: ExtensionBasicData,
    modulePath: string,
    args?: readonly string[],
    options?: Omit<ForkOptions, 'cwd'>,
  ) => ChildProcess;
  /** Data about the operating system on which this process is running */
  export type OperatingSystemData = {
    /** Value of `os.platform()` in Node */
    platform: string;
    /** Value of `os.type()` in Node */
    type: string;
    /** Value of `os.release()` in Node */
    release: string;
  };
  export type CreateProcess = {
    /**
     *
     * Run {@link spawn} to create a child process. The platform will automatically kill all child
     * processes created this way in packaged builds.
     *
     * This method is essentially a layer over the [`spawn`
     * method](https://nodejs.org/api/child_process.html#child_processspawncommand-args-options) from
     * the Node `child_process` module. Please see its documentation for more information.
     *
     * @example The following example assumes there are subdirectories in the extension's files for
     * win32, linux, and macOS that include appropriate executables.
     *
     * ```@typescript
     * export async function activate(context: ExecutionActivationContext) {
     *   const { executionToken } = context;
     *   const { createProcess } = context.elevatedPrivileges;
     *   if (!createProcess)
     *     throw new Error('Forgot to add "createProcess" to "elevatedPrivileges" in manifest.json');
     *   switch (createProcess.osData.platform) {
     *     case 'win32':
     *       createProcess.spawn(executionToken, 'win32/RunMe.exe', [], { stdio: [null, null, null] });
     *       break;
     *     case 'linux':
     *       createProcess.spawn(executionToken, 'linux/runMe', [], { stdio: [null, null, null] });
     *       break;
     *     case 'darwin':
     *       createProcess.spawn(executionToken, 'macOS/runMe', [], { stdio: [null, null, null] });
     *       break;
     *     default:
     *       throw new Error(`Unsupported platform: ${createProcess.osData.platform}`);
     *   }
     * ```
     *
     * @param executionToken ExecutionToken object provided when an extension was activated
     * @param command Command to run to start the process
     * @param args Arguments to pass to the command
     * @param options Options to pass to `spawn`. The `cwd` option will be overridden to the extension's
     *   root directory.
     * @returns A {@link ChildProcessByStdio} object representing the command
     */
    spawn: PlatformSpawn;
    /**
     *
     * Run {@link fork} to create a child process. The platform will automatically kill all child
     * processes created this way in packaged builds.
     *
     * This method is essentially a layer over the [`fork`
     * method](https://nodejs.org/api/child_process.html#child_processforkmodulepath-args-options) from
     * the Node `child_process` module. Please see its documentation for more information.
     *
     * @example The following example assumes there is a file named `childProcess.js` in the extension's
     * `assets` subdirectory
     *
     * ```@typescript
     * export async function activate(context: ExecutionActivationContext) {
     *   const { executionToken } = context;
     *   const { createProcess } = context.elevatedPrivileges;
     *   if (!createProcess)
     *     throw new Error('Forgot to add "createProcess" to "elevatedPrivileges" in manifest.json');
     *   createProcess.fork(executionToken, 'assets/childProcess.js');
     * ```
     *
     * @param executionToken ExecutionToken object provided when an extension was activated
     * @param modulePath The module to run in the child
     * @param args Arguments to pass when creating the node process
     * @param options Options to pass to `fork`. The `cwd` option will be overridden to the extension's
     *   root directory.
     * @returns A {@link ChildProcess} object representing the process running the module
     */
    fork: PlatformFork;
    /** Data about the operating system on which this process is running */
    osData: OperatingSystemData;
  };
}
declare module 'shared/models/elevated-privilege-names.model' {
  /** String constants that are listed in an extension's manifest.json to state needed privileges */
  export enum ElevatedPrivilegeNames {
    CreateProcess = 'createProcess',
    ManageExtensions = 'manageExtensions',
    HandleUri = 'handleUri',
    RequestRegistryTokens = 'requestRegistryTokens',
  }
}
declare module 'extension-host/extension-types/extension-manifest.model' {
  import { ElevatedPrivilegeNames } from 'shared/models/elevated-privilege-names.model';
  /** Information about an extension provided by the extension developer. */
  export type ExtensionManifest = {
    /** Name of the extension */
    name: string;
    /**
     * Extension version - expected to be [semver](https://semver.org/) like `"0.1.3"`.
     *
     * Note: semver may become a hard requirement in the future, so we recommend using it now.
     */
    version: string;
    /**
     * Path to the JavaScript file to run in the extension host. Relative to the extension's root
     * folder.
     *
     * Must be specified. Can be an empty string if the extension does not have any JavaScript to run.
     */
    main: string;
    /** List of special permissions required by the extension to work as intended */
    elevatedPrivileges: `${ElevatedPrivilegeNames}`[];
    /**
     * Services this extension may request Paratext Registry access tokens for, as exact resource
     * identifiers (for example `https://assistant.example.org`). Required, and must be non-empty,
     * when `elevatedPrivileges` includes `requestRegistryTokens`; otherwise ignored.
     */
    paratextRegistryTokenResources?: string[];
    /**
     * Path to the TypeScript type declaration file that describes this extension and its interactions
     * on the PAPI. Relative to the extension's root folder.
     *
     * If not provided, Platform.Bible will look in the following locations:
     *
     * 1. `<extension-name>.d.ts` (kebab-case version of the extension name)
     * 2. `<extension-name><other_stuff>.d.ts` (kebab-case version of the extension name)
     * 3. `index.d.ts`
     *
     * See [Extension Anatomy - Type Declaration
     * Files](https://github.com/paranext/paranext-extension-template/wiki/Extension-Anatomy#type-declaration-files-dts)
     * for more information about extension type declaration files.
     */
    types?: string;
    /** Path to the JSON file that defines the menu items this extension is adding. */
    menus?: string;
    /** Path to the JSON file that defines the settings this extension is adding. */
    settings?: string;
    /** Path to the JSON file that defines the project settings this extension is adding. */
    projectSettings?: string;
    /** Path to the JSON file that defines the localized strings this extension is adding. */
    localizedStrings?: string;
    /** Path to the JSON file that defines the themes this extension is adding. */
    themes?: string;
    /**
     * List of events that occur that should cause this extension to be activated. Not yet
     * implemented.
     */
    activationEvents: string[];
    /** List of extension dependencies required for this extension to work */
    extensionDependencies?: Record<string, string>;
    /** Path to the JSON file that defines the display data this extension is adding */
    displayData?: string;
    /** Id of publisher who published this extension on the extension marketplace */
    publisher?: string;
  };
}
declare module 'shared/models/full-extension-data.model' {
  import { ExtensionManifest } from 'extension-host/extension-types/extension-manifest.model';
  import { LanguageStrings } from 'platform-bible-utils';
  /** Interface that stores extension icon information */
  export interface ExtensionIcon {
    /** Path to the icon's file. Could be a URL */
    filepath: string;
    /** Icon file extension (png, svg, ...) */
    filetype: string;
    /** Raw binary data of the icon, intended to be encoded in a base64 string */
    data: string;
    /** True if this icon was submitted as a URL, else false. */
    isUrl: boolean;
  }
  /**
   * Full set of descriptive metadata for an extension including the extension manifest and
   * visualization data that is useful for the extension marketplace
   */
  export type FullExtensionData = Readonly<
    ExtensionManifest & {
      /** Localized display name data used to visualize the extension name */
      displayName: LanguageStrings;
      /** Localized short summary for the extension which is used as a sort of subtitle for extensions */
      shortSummary: LanguageStrings;
      /** Localized descriptions for the extension to describe the functionality of the extension */
      description: LanguageStrings;
      /** Extension icon object used to visualize the extension icon */
      icon: ExtensionIcon;
      /** Locales that the extension supports which have been formatted to be in the BCP 47 format */
      locales: string[];
      /** Supplied URL to find more information about the extension */
      moreInfoUrl: string;
      /** Supplied URL to get support concerning the extension */
      supportUrl: string;
      /**
       * File size of the extension ZIP file for extension file validation. Can be `-1` if the
       * extension ZIP could not be found.
       */
      fileSize: number;
      /**
       * Generated hash codes for the extension ZIP file for extension file validation validation. Can
       * be an empty object if the extension ZIP could not be found.
       */
      hashcode: Record<string, string>;
    }
  >;
}
declare module 'shared/models/manage-extensions-privilege.model' {
  import { FullExtensionData } from 'shared/models/full-extension-data.model';
  /** Base64 encoded hash values */
  export type HashValues = Partial<{
    sha256: string;
    sha512: string;
  }>;
  /** Represents an extension that can be enabled or disabled */
  export type ExtensionIdentifier = {
    extensionName: string;
    extensionVersion: string;
  };
  /**
   * Represents all extensions that are installed. Note that packaged extensions cannot be disabled,
   * so they are implied to always be enabled.
   */
  export type InstalledExtensions = {
    /**
     * Extensions that are explicitly bundled to be part of the application. They cannot be disabled.
     * At runtime no extensions can be added or removed from the set of packaged extensions.
     *
     * Reflects the bundled extensions with code to run that were discovered for this build, not what
     * is currently running: an extension appears here even if it has not finished activating or
     * failed to activate. So this answers "did this ship with the application?", asked at any time,
     * and never "can I call its commands right now?" A bundled extension that contributes no code to
     * run (its manifest has an empty `main`) is not in this list.
     */
    packaged: ExtensionIdentifier[];
    /**
     * Extensions that are running but can be dynamically disabled. At runtime extensions can be added
     * or removed from the set of enabled extensions.
     */
    enabled: ExtensionIdentifier[];
    /**
     * Extensions that are not running but can be dynamically enabled. At runtime extensions can be
     * added or removed from the set of disabled extensions.
     *
     * The only difference between a disabled extension and an extension that isn't installed is that
     * disabled extensions do not need to be downloaded again to run them.
     */
    disabled: ExtensionIdentifier[];
  };
  /**
   * Download an extension from a given URL and enable it
   *
   * @param extensionUrlToDownload URL to the extension ZIP file to download
   * @param fileSize Expected size of the file
   * @param fileHashes Hash value(s) of the file to download. Note that only one hash value may be
   *   validated, but multiple hash values may be provided so the installer can choose any of them for
   *   validation. For example, if you provide a sha256 hash value and a sha512 hash value, the
   *   installer may only use the sha512 hash value for validation.
   * @returns Promise that resolves when the extension has been installed
   */
  export type InstallExtensionFunction = (
    extensionUrlToDownload: string,
    fileSize: number,
    fileHashes: HashValues,
  ) => Promise<void>;
  /**
   * Start running an extension that had been previously downloaded and disabled
   *
   * @param extensionIdentifier Details of the extension to enable
   * @returns Promise that resolves when the extension has been enabled, throws if enabling fails
   */
  export type EnableExtensionFunction = (extensionIdentifier: ExtensionIdentifier) => Promise<void>;
  /**
   * Stop running an extension that had been previously downloaded and enabled
   *
   * @param extensionIdentifier Details of the extension to disable
   * @returns Promise that resolves when the extension has been enabled, throws if enabling fails
   */
  export type DisableExtensionFunction = (
    extensionIdentifier: ExtensionIdentifier,
  ) => Promise<void>;
  /** Get extension identifiers of all extensions on the system */
  export type GetInstalledExtensionsFunction = () => Promise<InstalledExtensions>;
  /** Get full extension data for a specified list of extensions */
  export type GetExtensionsDataFunction = (
    extensionIds: ExtensionIdentifier[],
  ) => Promise<FullExtensionData[]>;
  /** Functions needed to manage extensions */
  export type ManageExtensions = {
    /** Function to download an extension and enable it */
    installExtension: InstallExtensionFunction;
    /** Function to start running an extension that had been previously downloaded and disabled */
    enableExtension: EnableExtensionFunction;
    /** Function to stop running an extension that had been previously downloaded and enabled */
    disableExtension: DisableExtensionFunction;
    /** Function to retrieve details about all installed extensions */
    getInstalledExtensions: GetInstalledExtensionsFunction;
    /**
     * Function to retrieve descriptive metadata and visualization data for an extension. Useful for
     * the extension marketplace.
     */
    getExtensionsData: GetExtensionsDataFunction;
  };
}
declare module 'shared/models/handle-uri-privilege.model' {
  import { Unsubscriber } from 'platform-bible-utils';
  /** Function that is called when the system navigates to a URI that this handler is set up to handle. */
  export type UriHandler = (uri: string) => Promise<void> | void;
  /**
   * Function that registers a {@link UriHandler} to be called when the system navigates to a URI that
   * matches the handler's scope
   */
  export type RegisterUriHandler = (uriHandler: UriHandler) => Unsubscriber;
  /**
   * Functions and properties related to listening for when the system navigates to a URI built for an
   * extension
   */
  export type HandleUri = {
    /**
     * Register a handler function to listen for when the system navigates to a URI built for this
     * extension. Each extension can only register one uri handler at a time.
     *
     * Each extension has its own exclusive URI that it can handle. Extensions cannot handle each
     * others' URIs outside of a development environment. The URIs this extension's handler will
     * receive will have the following structure:
     *
     *     `<redirect-uri><additional-data>`;
     *
     * - `<redirect-uri>` is {@link HandleUri.redirectUri}.
     * - `<additional-data>` is anything else that is on the URI as the application receives it. This
     *   could include path, query (aka parameters), and fragment (aka anchor).
     *
     * Handling URIs is useful for authentication workflows and other interactions with this extension
     * from outside the application.
     *
     * Note: There is currently no check in place to guarantee that a call to this handler will only
     * come from navigating to the uri; a process connecting over the PAPI WebSocket could fake a call
     * to this handler. However, there is no expectation for this to happen.
     *
     * Note: In a development environment, localhost-based redirect URIs can be used instead of app
     * name-based redirect URIs. These localhost-based URIs are passed to all extensions that have
     * registered any URI handler. That means in a development environment, extensions may have access
     * to URI data intended for other extensions for localhost-based redirect URIs.
     */
    registerUriHandler: RegisterUriHandler;
    /**
     * The most basic URI this extension can handle with {@link HandleUri.registerUriHandler}. This
     * `redirectUri` has the following structure:
     *
     *     `<app-uri-scheme>://<extension-publisher>.<extension-name>`;
     *
     * - `<app-uri-scheme>` is the URI scheme this application supports. You can retrieve this value
     *   using `papi.app.getAppInfo()`
     * - `<extension-publisher>` is the publisher id of this extension as specified in the extension
     *   manifest
     * - `<extension-name>` is the name of this extension as specified in the extension manifest
     *
     * Note: In a development environment, other `redirectUri` structures are possible, such as
     * localhost-based URIs. These alternative URI structures will not be used in packaged
     * applications by end users.
     *
     * Additional data can be added to the end of the URI; this is just the scheme and authority. See
     * {@link HandleUri.registerUriHandler} for more information.
     */
    redirectUri: string;
  };
}
declare module 'shared/models/request-registry-tokens-privilege.model' {
  /**
   * Every {@link RegistryReadScope}, as a list. Keep in sync with `AllowedScopes` in
   * `c-sharp/Users/RegistryAccessTokenService.cs`; a test on each side pins the same scopes.
   */
  export const REGISTRY_READ_SCOPES: readonly [
    'projects.members:read',
    'projects:read',
    'projects.progress:read',
    'orgs:read',
    'users.org:read',
  ];
  /**
   * The read-only Paratext Registry scopes Platform.Bible requests on an extension's behalf. The
   * Registry would issue write scopes to a registration-code caller too; Platform.Bible never asks
   * for them.
   */
  export type RegistryReadScope = (typeof REGISTRY_READ_SCOPES)[number];
  /** What an extension asks for when it requests a Paratext Registry access token */
  export type RegistryAccessTokenRequest = {
    /**
     * Identifier of the service the token is for (an RFC 8707 resource, for example
     * `https://assistant.example.org`). Must exactly match an entry in the extension manifest's
     * `paratextRegistryTokenResources`, and must be registered with the Paratext Registry that this
     * Platform.Bible is pointed at.
     */
    resource: string;
    /**
     * Scopes the token should carry. Pass them explicitly: if omitted, the token carries none. As of
     * 2026-10 the Paratext Registry both documents and implements that for a caller using a
     * registration code; its default scopes apply only to trusted clients.
     */
    scope?: RegistryReadScope[];
  };
  /** A Paratext Registry access token for one service */
  export type RegistryAccessToken = {
    /** Bearer token, valid only at the requested `resource`. Never log it. */
    accessToken: string;
    /**
     * When the token expires, in milliseconds since the Unix epoch. A token handed out by
     * {@link RequestRegistryTokens.getAccessToken} has at least two minutes left unless the Registry
     * issues shorter-lived tokens.
     */
    expiresAt: number;
  };
  /**
   * Gets Paratext Registry access tokens that identify the current user to a service the extension
   * names, using the user's existing Paratext registration. The registration code never leaves
   * Platform.Bible.
   *
   * To receive this, an extension lists `requestRegistryTokens` in its manifest's
   * `elevatedPrivileges` and lists the services it may request tokens for in
   * `paratextRegistryTokenResources`:
   *
   * ```json
   * {
   *   "elevatedPrivileges": ["requestRegistryTokens"],
   *   "paratextRegistryTokenResources": ["https://assistant.example.org"]
   * }
   * ```
   */
  export type RequestRegistryTokens = {
    /**
     * Gets an access token for `request.resource`. Tokens are cached, so call this before each
     * request to the service instead of storing the token.
     *
     * Call this, and the service, from extension-host code. Never return the token from, or store it
     * in, a command, network object, data provider, web view state or web view message: commands are
     * callable by every extension and web views are same-origin, so any other extension could read it
     * there.
     *
     * Send the token only to `request.resource`: whoever receives it can call that service as the
     * user until it expires, so build request URLs from the resource instead of accepting them from
     * callers.
     *
     * Rejects with a `PlatformError`. Its `code` says why; its `message` is an English diagnostic for
     * logs, so show users your own localized text based on the `code`:
     *
     * - `PERMISSION_DENIED`: `resource` is not in the manifest's `paratextRegistryTokenResources`, or
     *   the Registry accepted the registration but refused to issue the token (HTTP 403), which
     *   registering again won't fix
     * - `INVALID_ARGUMENT`: a scope is not allowed, or the Registry rejected the request (for example,
     *   the resource is not registered with this Registry)
     * - `UNAUTHENTICATED`: the user has no valid registration, or the Registry did not accept it
     * - `FAILED_PRECONDITION`: the user's Internet & connectivity settings block it: "Disable access to
     *   some Bible translation services" or "Block internet when in sensitive locations" is selected
     * - `UNAVAILABLE`: there is no internet connection, reading the registration or the Internet &
     *   connectivity settings failed or took too long, or the Registry could not be reached or did
     *   not return a usable token; retrying later may help
     *
     * Other failures, such as a request that times out, reject without a `code`. Treat them like
     * `UNAVAILABLE`.
     *
     * @param request The service to get a token for and the scopes the token should carry
     * @returns The token and when it expires
     */
    getAccessToken(request: RegistryAccessTokenRequest): Promise<RegistryAccessToken>;
  };
}
declare module 'shared/models/elevated-privileges.model' {
  import type { CreateProcess } from 'shared/models/create-process-privilege.model';
  import type { ManageExtensions } from 'shared/models/manage-extensions-privilege.model';
  import type { HandleUri } from 'shared/models/handle-uri-privilege.model';
  import type { RequestRegistryTokens } from 'shared/models/request-registry-tokens-privilege.model';
  /** Object that contains properties with special capabilities for extensions that required them */
  export type ElevatedPrivileges = {
    /** Functions that can be run to start new processes */
    createProcess: CreateProcess | undefined;
    /** Functions that can be run to manage what extensions are running */
    manageExtensions: ManageExtensions | undefined;
    /**
     * Functions and properties related to listening for when the system navigates to a URI built for
     * this extension
     */
    handleUri: HandleUri | undefined;
    /**
     * Functions for getting Paratext Registry access tokens for the services listed in the manifest's
     * `paratextRegistryTokenResources`
     */
    requestRegistryTokens: RequestRegistryTokens | undefined;
  };
}
declare module 'extension-host/extension-types/extension-activation-context.model' {
  import { ExecutionToken } from 'node/models/execution-token.model';
  import { UnsubscriberAsyncList } from 'platform-bible-utils';
  import { ElevatedPrivileges } from 'shared/models/elevated-privileges.model';
  /** An object of this type is passed into `activate()` for each extension during initialization */
  export type ExecutionActivationContext = {
    /** Canonical name of the extension */
    name: string;
    /** Used to save and load data by the storage service. */
    executionToken: ExecutionToken;
    /**
     * Objects that provide special capabilities required by an extension based on the
     * `elevatedPrivileges` values listed in its manifest. For example, if an extension needs to be
     * able to manage other extensions, then it should include `manageExtensions` in the
     * `elevatedPrivileges` array in `manifest.json`. Then when the extension is activated this
     * {@link ElevatedPrivileges} object will have the `manageExtensions` property set to an object
     * with functions used to manage extensions.
     *
     * See {@link ElevatedPrivilegeNames} for the full list of elevated privileges available.
     */
    elevatedPrivileges: ElevatedPrivileges;
    /** Tracks all registrations made by an extension so they can be cleaned up when it is unloaded */
    registrations: UnsubscriberAsyncList;
  };
}
declare module 'renderer/hooks/hook-generators/create-use-network-object-hook.util' {
  import { NetworkObject, NetworkObjectDetails } from 'shared/models/network-object.model';
  /**
   * What a network-object hook knows about the object it was asked for.
   *
   * A bare `NetworkObject | undefined` cannot separate "not yet", "there is nothing to ask for", and
   * "asking failed" — so a consumer handed `undefined` cannot tell a window it should wait out from a
   * dead end it should report. It also cannot say that the object on hand answers a source the caller
   * has stopped asking about, which is what lets one project's data be read, and written, under
   * another's id.
   *
   * Deliberately a discriminated union rather than an object of flags, because the object exists in
   * exactly one of these states — see `adr-async-hook-state-shape`. Pass the whole state around; do
   * not split it into a status plus a nullable object, which reintroduces the pairing it forbids.
   */
  export type NetworkObjectState<T> =
    /** No source was given, so there is nothing to look up. Not a failure — nothing was asked. */
    | {
        status: 'noSource';
      }
    /** A lookup for the CURRENT source is in flight. Whatever was shown before is now stale. */
    | {
        status: 'loading';
      }
    /** The object answers the source being asked for right now. The only state that may be acted on. */
    | {
        status: 'ready';
        networkObject: T;
      }
    /**
     * The lookup for the current source finished without a usable object. For a project data provider
     * this most often means the project does not implement the requested `projectInterface`, which no
     * amount of waiting or retrying changes — so report it rather than spinning.
     *
     * What re-runs the lookup depends on how this status was reached. If the hook instance has never
     * held an object that was then disposed, only a change of source (or of the hook's other
     * arguments) re-runs it, so a transient failure — for instance the bounded wait inside
     * `getMetadataForProject` timing out on a slow start — persists for as long as the caller keeps
     * asking for the same thing. Once an object this hook held has been disposed, it also looks again
     * whenever a matching network object is published (as the hook's
     * `doesCreatedNetworkObjectMatchSource` decides), so `unavailable` reached after a disposal can
     * recover on its own. If a consumer needs recovery beyond that, the fix is an opt-in retry on the
     * hook — see PT-4515 — rather than a retry affordance in each consumer.
     */
    | {
        status: 'unavailable';
        error?: unknown;
      };
  /**
   * This function takes in a getNetworkObject function and creates a hook with that function in it
   * which will return a network object
   *
   * @param getNetworkObject A function that takes in an id string and returns a network object
   * @param mapParametersToNetworkObjectSource Function that takes the parameters passed into the hook
   *   and returns the `networkObjectSource` associated with those parameters. Defaults to taking the
   *   first parameter passed into the hook and using that as the `networkObjectSource`.
   *
   *   - Note: `networkObjectSource` is string name of the network object to get OR `networkObject`
   *       (result of this hook, if you want this hook to just return the network object again)
   *
   * @param doesCreatedNetworkObjectMatchSource Function that decides whether a network object that
   *   was just created on the network means the hook should look its source up again. Defaults to
   *   comparing the new object's id to the `networkObjectSource`.
   *
   *   - MUST be supplied by any caller whose `networkObjectSource` is not literally the id the object is
   *       registered under — a data provider name becomes `{name}-data`, a web view id becomes
   *       `webViewController{id}`, and so on. Left at the default, such a hook's re-lookup listener
   *       compares two strings that can never be equal, so it never fires and the hook is left with
   *       the single re-lookup a disposal drives.
   *
   * @returns A function that takes in a networkObjectSource and returns a NetworkObject
   */
  function createUseNetworkObjectCoreHook<THookParams extends unknown[]>(
    getNetworkObject: (...args: THookParams) => Promise<NetworkObject<object> | undefined>,
    mapParametersToNetworkObjectSource?: (
      ...args: THookParams
    ) => string | NetworkObject<object> | undefined,
    doesCreatedNetworkObjectMatchSource?: (
      networkObjectDetails: NetworkObjectDetails,
      networkObjectSource: string,
    ) => boolean,
  ): (...args: THookParams) => {
    networkObject: NetworkObject<object> | undefined;
    state: NetworkObjectState<NetworkObject<object>>;
  };
  /**
   * Creates a hook that returns the network object for a source, or `undefined`.
   *
   * `undefined` conflates "not yet", "nothing to ask for", and "asking failed", and across a source
   * change this keeps serving the PREVIOUS source's object until the new lookup settles — so a
   * consumer whose source can change in place should use {@link createUseNetworkObjectStateHook}
   * instead, whose union can tell those apart. See {@link NetworkObjectState}.
   *
   * If the new lookup rejects, this serves `undefined` rather than keeping the previous object, which
   * answers for a source the caller is no longer asking about.
   *
   * @param getNetworkObject See {@link createUseNetworkObjectStateHook}
   * @param mapParametersToNetworkObjectSource See {@link createUseNetworkObjectStateHook}
   * @param doesCreatedNetworkObjectMatchSource See {@link createUseNetworkObjectStateHook}
   * @returns A function that takes in a networkObjectSource and returns the network object, or
   *   `undefined`
   */
  export function createUseNetworkObjectHook<THookParams extends unknown[]>(
    ...createArgs: Parameters<typeof createUseNetworkObjectCoreHook<THookParams>>
  ): (...args: THookParams) => NetworkObject<object> | undefined;
  /**
   * Creates a hook that returns a {@link NetworkObjectState} for a source — which of "nothing asked",
   * "in flight", "here it is", and "not available" the lookup is in, so a consumer can wait out a
   * transient window, report a dead end, and act only on an object that answers the source it is
   * asking about right now.
   *
   * Shares its implementation with {@link createUseNetworkObjectHook}, so re-lookup on disposal and on
   * factory publication behave identically.
   *
   * @param getNetworkObject Function that takes the hook's parameters and returns the network object
   *   they name
   * @param mapParametersToNetworkObjectSource Function that takes the parameters passed into the hook
   *   and returns the `networkObjectSource` associated with them. Defaults to using the first
   *   parameter.
   *
   *   Note: `networkObjectSource` is the string name of the network object to get OR the network object
   *   itself (the result of this hook, if you want it handed straight back).
   * @param doesCreatedNetworkObjectMatchSource Decides whether a network object that was just created
   *   means the hook should look its source up again. Defaults to comparing the new object's id to
   *   the `networkObjectSource`.
   *
   *   MUST be supplied by any caller whose `networkObjectSource` is not literally the id the object is
   *   registered under — a data provider name becomes `{name}-data`, a web view id becomes
   *   `webViewController{id}`, and so on. Left at the default, such a hook's re-lookup listener
   *   compares two strings that can never be equal.
   * @returns A function that takes in a networkObjectSource and returns its state
   */
  export function createUseNetworkObjectStateHook<THookParams extends unknown[]>(
    ...createArgs: Parameters<typeof createUseNetworkObjectCoreHook<THookParams>>
  ): (...args: THookParams) => NetworkObjectState<NetworkObject<object>>;
  export default createUseNetworkObjectHook;
}
declare module 'renderer/hooks/papi-hooks/use-dialog-callback.hook' {
  import { DialogTabTypes, DialogTypes } from 'renderer/components/dialogs/dialog-definition.model';
  export type UseDialogCallbackOptions = {
    /**
     * How many dialogs are allowed to be open at once from this dialog callback. Calling the callback
     * when this number of maximum open dialogs has been reached does nothing. Set to -1 for
     * unlimited. Defaults to 1.
     */
    maximumOpenDialogs?: number;
  };
  /**
   *
   * Enables using `papi.dialogs.showDialog` in React more easily. Returns a callback to run that will
   * open a dialog with the provided `dialogType` and `options` then run the `resolveCallback` with
   * the dialog response or `rejectCallback` if there is an error. By default, only one dialog can be
   * open at a time.
   *
   * If you need to open multiple dialogs and track which dialog is which, you can set
   * `options.shouldOpenMultipleDialogs` to `true` and add a counter to the `options` when calling the
   * callback. Then `resolveCallback` will be resolved with that options object including your
   * counter.
   *
   * @type `DialogTabType` The dialog type you are using. Should be inferred by parameters
   * @param dialogType Dialog type you want to show on the screen
   *
   *   Note: this parameter is internally assigned to a `ref`, so changing it will not cause any hooks
   *   to re-run with its new value. This means that updating this parameter will not cause a new
   *   callback to be returned. However, because of the nature of calling dialogs, this has no adverse
   *   effect on the functionality of this hook. Calling the callback will always use the latest
   *   `dialogType`.
   * @param options Various options for configuring the dialog that shows and this hook. If an
   *   `options` parameter is also provided to the returned `showDialog` callback, those
   *   callback-provided `options` merge over these hook-provided `options`
   *
   *   Note: this parameter is internally assigned to a `ref`, so changing it will not cause any hooks
   *   to re-run with its new value. This means that updating this parameter will not cause a new
   *   callback to be returned. However, because of the nature of calling dialogs, this has no adverse
   *   effect on the functionality of this hook. Calling the callback will always use the latest
   *   `options`.
   * @param resolveCallback `(response, dialogType, options)` The function that will be called if the
   *   dialog request resolves properly
   *
   *   - `response` - the resolved value of the dialog call. Either the user's response or `undefined` if
   *       the user cancels
   *   - `dialogType` - the value of `dialogType` at the time that this dialog was called
   *   - `options` the `options` provided to the dialog at the time that this dialog was called. This
   *       consists of the `options` provided to the returned `showDialog` callback merged over the
   *       `options` provided to the hook and additionally contains {@link UseDialogCallbackOptions}
   *       properties
   *
   *   Note: this parameter is internally assigned to a `ref`, so changing it will not cause any hooks
   *   to re-run with its new value. This means that updating this parameter will not cause a new
   *   callback to be returned. However, because of the nature of calling dialogs, this has no adverse
   *   effect on the functionality of this hook. When the dialog resolves, it will always call the
   *   latest `resolveCallback`.
   * @param rejectCallback `(error, dialogType, options)` The function that will be called if the
   *   dialog request throws an error
   *
   *   - `error` - the error thrown while calling the dialog
   *   - `dialogType` - the value of `dialogType` at the time that this dialog was called
   *   - `options` the `options` provided to the dialog at the time that this dialog was called. This
   *       consists of the `options` provided to the returned `showDialog` callback merged over the
   *       `options` provided to the hook and additionally contains {@link UseDialogCallbackOptions}
   *       properties
   *
   *   Note: this parameter is internally assigned to a `ref`, so changing it will not cause any hooks
   *   to re-run with its new value. This means that updating this parameter will not cause a new
   *   callback to be returned. However, because of the nature of calling dialogs, this has no adverse
   *   effect on the functionality of this hook. If the dialog throws an error, it will always call
   *   the latest `rejectCallback`.
   * @returns `showDialog(options?)` - callback to run to show the dialog to prompt the user for a
   *   response
   *
   *   - `optionsOverrides?` - `options` object you may specify that will merge over the `options` you
   *       provide to the hook before passing to the dialog. All properties are optional, so you may
   *       specify as many or as few properties here as you want to overwrite the properties in the
   *       `options` you provide to the hook
   */
  export function useDialogCallback<
    DialogTabType extends DialogTabTypes,
    DialogOptions extends DialogTypes[DialogTabType]['options'],
  >(
    dialogType: DialogTabType,
    options: DialogOptions & UseDialogCallbackOptions,
    resolveCallback: (
      response: DialogTypes[DialogTabType]['responseType'] | undefined,
      dialogType: DialogTabType,
      options: DialogOptions,
    ) => void,
    rejectCallback: (error: unknown, dialogType: DialogTabType, options: DialogOptions) => void,
  ): (optionOverrides?: Partial<DialogOptions & UseDialogCallbackOptions>) => Promise<void>;
  /**
   *
   * Enables using `papi.dialogs.showDialog` in React more easily. Returns a callback to run that will
   * open a dialog with the provided `dialogType` and `options` then run the `resolveCallback` with
   * the dialog response or `rejectCallback` if there is an error. By default, only one dialog can be
   * open at a time.
   *
   * If you need to open multiple dialogs and track which dialog is which, you can set
   * `options.shouldOpenMultipleDialogs` to `true` and add a counter to the `options` when calling the
   * callback. Then `resolveCallback` will be resolved with that options object including your
   * counter.
   *
   * @type `DialogTabType` The dialog type you are using. Should be inferred by parameters
   * @param dialogType Dialog type you want to show on the screen
   *
   *   Note: this parameter is internally assigned to a `ref`, so changing it will not cause any hooks
   *   to re-run with its new value. This means that updating this parameter will not cause a new
   *   callback to be returned. However, because of the nature of calling dialogs, this has no adverse
   *   effect on the functionality of this hook. Calling the callback will always use the latest
   *   `dialogType`.
   * @param options Various options for configuring the dialog that shows and this hook. If an
   *   `options` parameter is also provided to the returned `showDialog` callback, those
   *   callback-provided `options` merge over these hook-provided `options`
   *
   *   Note: this parameter is internally assigned to a `ref`, so changing it will not cause any hooks
   *   to re-run with its new value. This means that updating this parameter will not cause a new
   *   callback to be returned. However, because of the nature of calling dialogs, this has no adverse
   *   effect on the functionality of this hook. Calling the callback will always use the latest
   *   `options`.
   * @param resolveCallback `(response, dialogType, options)` The function that will be called if the
   *   dialog request resolves properly
   *
   *   - `response` - the resolved value of the dialog call. Either the user's response or `undefined` if
   *       the user cancels
   *   - `dialogType` - the value of `dialogType` at the time that this dialog was called
   *   - `options` the `options` provided to the dialog at the time that this dialog was called. This
   *       consists of the `options` provided to the returned `showDialog` callback merged over the
   *       `options` provided to the hook and additionally contains {@link UseDialogCallbackOptions}
   *       properties
   *
   *   Note: this parameter is internally assigned to a `ref`, so changing it will not cause any hooks
   *   to re-run with its new value. This means that updating this parameter will not cause a new
   *   callback to be returned. However, because of the nature of calling dialogs, this has no adverse
   *   effect on the functionality of this hook. When the dialog resolves, it will always call the
   *   latest `resolveCallback`.
   * @param rejectCallback `(error, dialogType, options)` The function that will be called if the
   *   dialog request throws an error
   *
   *   - `error` - the error thrown while calling the dialog
   *   - `dialogType` - the value of `dialogType` at the time that this dialog was called
   *   - `options` the `options` provided to the dialog at the time that this dialog was called. This
   *       consists of the `options` provided to the returned `showDialog` callback merged over the
   *       `options` provided to the hook and additionally contains {@link UseDialogCallbackOptions}
   *       properties
   *
   *   Note: this parameter is internally assigned to a `ref`, so changing it will not cause any hooks
   *   to re-run with its new value. This means that updating this parameter will not cause a new
   *   callback to be returned. However, because of the nature of calling dialogs, this has no adverse
   *   effect on the functionality of this hook. If the dialog throws an error, it will always call
   *   the latest `rejectCallback`.
   * @returns `showDialog(options?)` - callback to run to show the dialog to prompt the user for a
   *   response
   *
   *   - `optionsOverrides?` - `options` object you may specify that will merge over the `options` you
   *       provide to the hook before passing to the dialog. All properties are optional, so you may
   *       specify as many or as few properties here as you want to overwrite the properties in the
   *       `options` you provide to the hook
   */
  export function useDialogCallback<
    DialogTabType extends DialogTabTypes,
    DialogOptions extends DialogTypes[DialogTabType]['options'],
  >(
    dialogType: DialogTabType,
    options: DialogOptions & UseDialogCallbackOptions,
    resolveCallback: (
      response: DialogTypes[DialogTabType]['responseType'] | undefined,
      dialogType: DialogTabType,
      options: DialogOptions,
    ) => void,
  ): (optionOverrides?: Partial<DialogOptions & UseDialogCallbackOptions>) => Promise<void>;
  export default useDialogCallback;
}
declare module 'renderer/hooks/papi-hooks/use-data-provider.hook' {
  import { DataProviderNames, DataProviders } from 'papi-shared-types';
  /**
   * Gets a data provider with specified provider name
   *
   * @type `T` - The type of data provider to return. Use `IDataProvider<TDataProviderDataTypes>`,
   *   specifying your own types, or provide a custom data provider type
   * @param dataProviderSource String name of the data provider to get OR dataProvider (result of
   *   useDataProvider, if you want this hook to just return the data provider again)
   * @returns Undefined if the data provider has not been retrieved, data provider if it has been
   *   retrieved and is not disposed, and undefined again if the data provider is disposed
   */
  export const useDataProvider: <DataProviderName extends DataProviderNames>(
    dataProviderSource: DataProviderName | DataProviders[DataProviderName] | undefined,
  ) => DataProviders[DataProviderName] | undefined;
  export default useDataProvider;
}
declare module 'renderer/hooks/hook-generators/create-use-data-hook.util' {
  import {
    DataProviderSubscriberOptions,
    DataProviderUpdateInstructions,
  } from 'shared/models/data-provider.model';
  import { IDataProvider } from 'shared/models/data-provider.interface';
  import { PlatformError } from 'platform-bible-utils';
  import { ExtractDataProviderDataTypes } from 'shared/models/extract-data-provider-data-types.model';
  /**
   * Events of one kind within {@link RUNAWAY_WINDOW_MS} that trip the runaway guard. The threshold is
   * arbitrary, chosen by observing a dev environment; the guard trips ON this many events, so this
   * many is one more than it tolerates.
   */
  export const RUNAWAY_EVENTS_PER_WINDOW = 100;
  /** Rolling window the runaway guard measures over */
  export const RUNAWAY_WINDOW_MS = 1000;
  /**
   * How long the guard stays tripped before it re-arms and resubscribes. Long enough that a genuine
   * loop is throttled to a small fraction of its free-running rate, short enough that a legitimate
   * burst — a Send/Receive or bulk import — heals without the user closing the tab. See
   * `adr-runaway-data-hook-guard` for why the trip expires rather than latching.
   */
  export const RUNAWAY_COOLDOWN_MS = 5000;
  /**
   * The final function called as part of the `useData` hook that is the actual React hook
   *
   * This is the `.Greeting(...)` part of `useData('helloSomeone.people').Greeting(...)`
   */
  type UseDataFunctionWithProviderType<
    TDataProvider extends IDataProvider<any>,
    TDataType extends keyof ExtractDataProviderDataTypes<TDataProvider>,
  > = (
    selector: ExtractDataProviderDataTypes<TDataProvider>[TDataType]['selector'],
    defaultValue: ExtractDataProviderDataTypes<TDataProvider>[TDataType]['getData'],
    subscriberOptions?: DataProviderSubscriberOptions,
  ) => [
    ExtractDataProviderDataTypes<TDataProvider>[TDataType]['getData'] | PlatformError,
    (
      | ((
          newData: ExtractDataProviderDataTypes<TDataProvider>[TDataType]['setData'],
        ) => Promise<DataProviderUpdateInstructions<ExtractDataProviderDataTypes<TDataProvider>>>)
      | undefined
    ),
    boolean,
  ];
  /**
   * A proxy that serves the actual hooks for a single data provider
   *
   * This is the `useData('helloSomeone.people')` part of
   * `useData('helloSomeone.people').Greeting(...)`
   */
  type UseDataProxy<TDataProvider extends IDataProvider<any>> = {
    [TDataType in keyof ExtractDataProviderDataTypes<TDataProvider>]: UseDataFunctionWithProviderType<
      TDataProvider,
      TDataType
    >;
  };
  /**
   * React hook to use data provider data with various data types
   *
   * @example `useData('helloSomeone.people').Greeting('Bill', 'Greeting loading')`
   *
   * @type `TDataProvider` - The type of data provider to get. Use
   *   `IDataProvider<TDataProviderDataTypes>`, specifying your own types, or provide a custom data
   *   provider type
   */
  type UseDataHookGeneric<TUseDataProviderParams extends unknown[]> = {
    <TDataProvider extends IDataProvider<any>>(
      ...args: TUseDataProviderParams
    ): UseDataProxy<TDataProvider>;
  };
  /** Longest selector description included in the runaway-render warning. Exported for tests. */
  export const MAX_SELECTOR_DESCRIPTION_LENGTH = 80;
  /**
   * Create a `useData(...).DataType(selector, defaultValue, options)` hook for a specific subset of
   * data providers as supported by `useDataProviderHook`
   *
   * @param useDataProviderHook Hook that gets a data provider from a specific subset of data
   *   providers
   * @returns `useData` hook for getting data from a data provider
   */
  export function createUseDataHook<TUseDataProviderParams extends unknown[]>(
    useDataProviderHook: (...args: TUseDataProviderParams) => IDataProvider | undefined,
  ): UseDataHookGeneric<TUseDataProviderParams>;
  export default createUseDataHook;
}
declare module 'renderer/hooks/papi-hooks/use-data.hook' {
  import {
    DataProviderSubscriberOptions,
    DataProviderUpdateInstructions,
  } from 'shared/models/data-provider.model';
  import { DataProviderNames, DataProviderTypes, DataProviders } from 'papi-shared-types';
  import { PlatformError } from 'platform-bible-utils';
  /**
   * React hook to use data from a data provider
   *
   * @example `useData('helloSomeone.people').Greeting('Bill', 'Greeting loading')`
   */
  type UseDataHook = {
    <DataProviderName extends DataProviderNames>(
      dataProviderSource: DataProviderName | DataProviders[DataProviderName] | undefined,
    ): {
      [TDataType in keyof DataProviderTypes[DataProviderName]]: (
        // @ts-ignore TypeScript pretends it can't find `selector`, but it works just fine
        selector: DataProviderTypes[DataProviderName][TDataType]['selector'],
        // @ts-ignore TypeScript pretends it can't find `getData`, but it works just fine
        defaultValue: DataProviderTypes[DataProviderName][TDataType]['getData'],
        subscriberOptions?: DataProviderSubscriberOptions,
      ) => [
        // @ts-ignore TypeScript pretends it can't find `getData`, but it works just fine
        DataProviderTypes[DataProviderName][TDataType]['getData'] | PlatformError,
        (
          | ((
              // @ts-ignore TypeScript pretends it can't find `setData`, but it works just fine
              newData: DataProviderTypes[DataProviderName][TDataType]['setData'],
            ) => Promise<DataProviderUpdateInstructions<DataProviderTypes[DataProviderName]>>)
          | undefined
        ),
        boolean,
      ];
    };
  };
  /**
   * ```typescript
   * useData<DataProviderName extends DataProviderNames>(
   *     dataProviderSource: DataProviderName | DataProviders[DataProviderName] | undefined,
   *   ).DataType(
   *       selector: DataProviderTypes[DataProviderName][DataType]['selector'],
   *       defaultValue: DataProviderTypes[DataProviderName][DataType]['getData'],
   *       subscriberOptions?: DataProviderSubscriberOptions,
   *     ) => [
   *       DataProviderTypes[DataProviderName][DataType]['getData'] | PlatformError,
   *       (
   *         | ((
   *             newData: DataProviderTypes[DataProviderName][DataType]['setData'],
   *           ) => Promise<DataProviderUpdateInstructions<DataProviderTypes[DataProviderName]>>)
   *         | undefined
   *       ),
   *       boolean,
   *     ]
   * ```
   *
   * React hook to use data from a data provider. Subscribes to run a callback on a data provider's
   * data with specified selector on the specified data type that data provider serves.
   *
   * Usage: Specify the data provider and the data type on the data provider with
   * `useData('<data_provider>').<data_type>` and use like any other React hook.
   *
   * _＠example_ Subscribing to Verse data at JHN 11:35 on the `'quickVerse.quickVerse'` data provider:
   *
   * ```typescript
   * const [verseText, setVerseText, verseTextIsLoading] = useData('quickVerse.quickVerse').Verse(
   *   'JHN 11:35',
   *   'Verse text goes here',
   * );
   * ```
   *
   * _＠param_ `dataProviderSource` string name of data provider to get OR dataProvider (result of
   * useDataProvider if you want to consolidate and only get the data provider once)
   *
   * _＠param_ `selector` tells the provider what data this listener is listening for
   *
   * WARNING: MUST BE STABLE - const or wrapped in useState, useMemo, etc. The reference must not be
   * updated every render
   *
   * _＠param_ `defaultValue` the initial value to return while first awaiting the data
   *
   * _＠param_ `subscriberOptions` various options to adjust how the subscriber emits updates
   *
   * Note: this parameter is internally assigned to a `ref`, so changing it will not cause any hooks
   * to re-run with its new value. This means that `subscriberOptions` will be passed to the data
   * provider's `subscribe<data_type>` method as soon as possible and will not be updated again until
   * `dataProviderSource` or `selector` changes.
   *
   * _＠returns_ `[data, setData, isLoading]`
   *
   * - `data`: the current value for the data from the data provider with the specified data type and
   *   selector. This will be the `defaultValue`, the resolved data, or a {@link PlatformError} if the
   *   data provider throws an error. You can call {@link isPlatformError} on this value to check if it
   *   is an error.
   * - `setData`: asynchronous function to request that the data provider update the data at this data
   *   type and selector. Returns `true` if successful. Note that this function does not update the
   *   data. The data provider sends out an update to this subscription if it successfully updates
   *   data.
   * - `isLoading`: whether the data with the data type and selector is awaiting retrieval from the data
   *   provider
   *
   * **Throttling.** This hook stops a runaway loop that would otherwise lock up the web view. If one
   * subscription receives — or resubscribes — about 100 times within a second, the hook drops its
   * subscription for a few seconds, then re-arms and resubscribes on its own. While throttled it
   * reports `data` as a {@link PlatformError} whose `code` is `RESOURCE_EXHAUSTED`, `setData` as
   * `undefined`, and `isLoading` as `true`, and it logs a warning naming the data type. Handle it as
   * you would any other unresolved state; the usual cause is a `selector` or `dataProviderSource`
   * that is rebuilt every render instead of being memoized. (`subscriberOptions` is held as a ref and
   * cannot cause this.) The error's `message` is developer-facing English and is not localized —
   * branch on the `RESOURCE_EXHAUSTED` code and supply your own localized text rather than rendering
   * `message` to users.
   */
  export const useData: UseDataHook;
  export default useData;
}
declare module 'shared/services/reference-history.util' {
  import {
    ReferenceHistory,
    ReferenceHistoryEntry,
  } from 'shared/services/scroll-group.service-model';
  /**
   * Maximum number of entries a scroll group's history keeps in total, counting the current location
   * (matches Paratext 9). The back stack therefore holds at most this many minus one.
   *
   * @experimental
   */
  export const REFERENCE_HISTORY_MAX_DEPTH = 20;
  /**
   * Create a new, empty reference history
   *
   * @experimental
   */
  export function createEmptyReferenceHistory(): ReferenceHistory;
  /**
   * Record a navigation to `entry` in `history` (mutates `history`). Matches Paratext 9
   * `WindowCollectionBase.AddVerseRefToHistory`: a move within the current book+chapter replaces the
   * current entry in place (preserving the forward stack); a genuinely new chapter pushes the old
   * current onto the back stack, clears the forward stack, caps same-book runs, and trims to
   * {@link REFERENCE_HISTORY_MAX_DEPTH} total entries.
   *
   * @experimental
   */
  export function recordNavigation(history: ReferenceHistory, entry: ReferenceHistoryEntry): void;
  /**
   * Navigate within `history` by a signed `offset` (mutates `history`), browser-`history.go` style:
   * negative = back that many steps, positive = forward that many steps. The entries passed over
   * transfer to the opposite stack, and the old current moves one step in the opposite direction
   * (matches Paratext 9's dropdown jump).
   *
   * @returns The destination entry (the new current), or `undefined` (history unchanged) when
   *   `offset` is 0, non-integer, or out of range
   * @experimental
   */
  export function navigateHistory(
    history: ReferenceHistory,
    offset: number,
  ): ReferenceHistoryEntry | undefined;
}
declare module 'shared/data/platform.data' {
  import { MAX_ZOOM_FACTOR, MIN_ZOOM_FACTOR, ZOOM_STEP } from 'platform-bible-utils';
  /**
   * Namespace to use for features like commands, settings, etc. on the PAPI that are provided by
   * Platform.Bible core
   */
  export const PLATFORM_NAMESPACE = 'platform';
  /** Query parameter passed to the renderer. Determines which log level to use */
  export const LOG_LEVEL_QUERY_PARAMETER = 'logLevel';
  /** Query parameter passed to the renderer. Determines if it should enable noisy dev mode */
  export const DEV_MODE_QUERY_PARAMETER = 'noisyDevMode';
  /**
   * Query parameter key used to pass a window's platform id to its renderer process. Durable: on a
   * restored window this is the id its persisted layout entry already carries (see
   * `WindowLayoutEntry.windowId`), so the renderer's per-window storage keyed by it survives a
   * restart under the same id.
   *
   * @experimental
   */
  export const WINDOW_ID = 'windowId';
  /** Query parameter passed to the renderer. Determines if it should emit startup timing marks */
  export const STARTUP_MARKS_QUERY_PARAMETER = 'startupMarks';
  /**
   * Query parameter passed to the renderer. Present only on the main window, absent on every
   * secondary window, so the renderer can tell which chrome to draw — on Windows and Linux the main
   * window keeps the top-level menu and secondary windows do not. On macOS the top-level menu lives
   * in the OS-level menu bar, which is process-global and reachable from every window regardless of
   * this flag.
   *
   * Fixed at window creation, which is a deliberate limitation: it cannot describe a window becoming
   * the main one later. PT-4278's window-manager service is the durable answer; replace this when it
   * lands.
   *
   * @experimental
   */
  export const IS_MAIN_WINDOW_QUERY_PARAMETER = 'isMainWindow';
  /**
   * Query parameter passed to the renderer. Present when the window was created without being
   * activated. Written once, at creation, and never removed — whether the user has been in the window
   * since is the renderer's own to track.
   *
   * A window told to stay in the background still has its own content calling `focus()` as it lands:
   * every mounted panel and every loaded web view asks this window's service to focus it, and
   * focusing a tab focuses its web view's iframe. A `focus()` inside a window that does not hold OS
   * focus sets that document's active element without activating the window, latently, until the
   * window is next activated — so left unchecked, whichever call lands last would decide who owns the
   * caret once the window is finally raised. Those calls resolve this window's own service shard by
   * name and never reach the main process, so this is how the fact gets to them. The renderer stops
   * honouring it the first time the window is activated.
   *
   * @experimental
   */
  export const WINDOW_AWAITING_FIRST_ACTIVATION_QUERY_PARAMETER = 'awaitingFirstActivation';
  /**
   * Query parameter key used to pass the serialized scroll group state main holds at the moment a
   * window is created, so that window's synchronous readers are right on its first render instead of
   * showing the default reference until a round trip returns.
   *
   * Absent when main has nothing to pass — a profile that has never navigated, or one whose state is
   * still only in a renderer's own store awaiting its one-time handover. A renderer that does not
   * find it falls back to what it can read for itself, and then to the default.
   *
   * @experimental
   */
  export const SCROLL_GROUP_STATE_QUERY_PARAMETER = 'scrollGroupState';
  /**
   * Query parameter key used to pass the serialized current theme main holds at the moment a window
   * is created, so that window paints its first frame — and bakes its web views' stylesheets — with
   * the theme the app is actually on instead of the default followed by a flash.
   *
   * Absent when main has nothing to pass — a profile that has never chosen a theme, or one whose
   * theme is still only in a renderer's own store awaiting its one-time handover. A renderer that
   * does not find it falls back to what it can read for itself, and then to the default.
   *
   * @experimental
   */
  export const THEME_STATE_QUERY_PARAMETER = 'themeState';
  /** How a query parameter's text maps to the value the app uses. */
  type UrlParameterKind = 'flag' | 'integer' | 'enum' | 'string' | 'serialized';
  /** What a reader needs to turn one query parameter's text into a value it can trust. */
  type UrlParameterSpec = {
    kind: UrlParameterKind;
    default?: string;
    allowed?: readonly string[];
  };
  /**
   * Every query parameter passed to a renderer, keyed by its parameter name, and what its text means:
   * a `flag` is present-or-absent (any value, including none, means true), an `integer` or `enum` is
   * a single value read at face value, a `string` is a single opaque value used as-is, and
   * `serialized` is the output of platform-bible-utils' `serialize`, opaque to this table.
   *
   * Declarative on purpose, not a table of encode/decode functions: this module is import-free so the
   * `ts-node` startup-waterfall CLI can read it without pulling in the logger, and codec functions
   * would need `serialize`/`deserialize` from platform-bible-utils, a runtime import. `deserialize`
   * returns `any`, so a `serialized` entry is exactly as much of an unchecked cast at its read site
   * as an `enum` one — the table exists so both kinds of drift are visible in the same place instead
   * of only the ones a linter happens to flag.
   *
   * @experimental
   */
  export const URL_PARAMETERS: Readonly<Record<string, UrlParameterSpec>>;
  /**
   * Prefix that identifies a startup timing mark in the logs (see
   * `@shared/utils/startup-timing.util`'s `markStartup`). Lives in this import-free data module so
   * the startup-waterfall CLI parser (`.erb/scripts/startup-waterfall.util.ts`) can import it without
   * dragging in logger side effects. Keep identical to the C# emitter (`StartupTiming`).
   */
  export const STARTUP_MARK_PREFIX = 'STARTUP_MARK';
  /**
   * Name of the mark each process emits first, right after start. The main process's copy is the
   * run-boundary the startup-waterfall parser uses to slice a multi-launch log down to the latest run
   * (see `.erb/scripts/startup-waterfall.util.ts`'s `selectLatestRun`). Emitters: `src/main/main.ts`
   * and `src/extension-host/extension-host.ts`.
   */
  export const STARTUP_MARK_PROCESS_START = 'process-start';
  /**
   * Process tag (the `<proc>` field of a mark) of the main process - the value of `ProcessType.Main`.
   * Lives here as a bare literal (not `ProcessType.Main`) so the import-free startup-waterfall CLI
   * can identify the run boundary without importing `global-this.model` (which pulls in React and
   * aliases the CLI can't resolve). Keep in sync with `ProcessType.Main` in
   * `src/shared/global-this.model.ts`.
   */
  export const STARTUP_MARK_MAIN_PROCESS_TAG = 'main';
  /** ID of the default theme family for use in the application */
  export const DEFAULT_THEME_FAMILY = '';
  /** Type of the default theme for use in the application */
  export const DEFAULT_THEME_TYPE = 'light';
  /**
   * Usersnap client key of the space that holds the in-app feedback forms (Usersnap projects). Like
   * the project keys below, it is write-only: it can only SUBMIT reports to a Usersnap project, not
   * RETRIEVE any information from it.
   *
   * The Usersnap keys are intentionally empty in Platform.Bible. A product built on top of core
   * (Paratext 10) sets them at build time through its repository patch, together with the Help menu
   * items that open the forms. While this key is empty, Usersnap is never initialized and makes no
   * network request.
   *
   * Typed as `string` rather than the literal `''` so a build that sets it still type-checks.
   *
   * @experimental
   */
  export const USERSNAP_SPACE_API_KEY: string;
  /**
   * Usersnap client key of the "report a bug / send feedback" form. Write-only, and empty in
   * Platform.Bible; see {@link USERSNAP_SPACE_API_KEY}.
   *
   * @experimental
   */
  export const USERSNAP_PROJECT_REPORT_ISSUE_API_KEY: string;
  /**
   * Usersnap client key of the "submit an idea" form. Write-only, and empty in Platform.Bible; see
   * {@link USERSNAP_SPACE_API_KEY}.
   *
   * @experimental
   */
  export const USERSNAP_PROJECT_SUBMIT_IDEA_API_KEY: string;
  /** Zoom factor where 1 = the application's default, unscaled size. */
  export const DEFAULT_ZOOM_FACTOR = 1;
  /**
   * Range and step for the application's zoom factor, defined once in `platform-bible-utils`;
   * re-exported here alongside {@link DEFAULT_ZOOM_FACTOR} so app code has one place to reach all four
   * zoom constants.
   */
  export { MAX_ZOOM_FACTOR, MIN_ZOOM_FACTOR, ZOOM_STEP };
  /**
   * Upper bound (10 minutes) on how long a single app-driven ("automatic") Send/Receive is allowed to
   * run — one the app starts itself rather than the user driving it from the Send/Receive dialog
   * (which has its own progress and Cancel). A sync of a large repo can run for minutes, so this is
   * deliberately long.
   *
   * Consumed by the main process (`shutdown-tasks.ts`), which uses it to bound how long app shutdown
   * waits on its final sync. It also conceptually matches the C# write gate's stall watchdog, which
   * bounds the same "one automatic Send/Receive" window. The renderer does not time blocking locally
   * — it reads the backend write gate's snapshot (`auto-sync-blocking-store.ts`), so blocking clears
   * only once the backend says so rather than on a renderer-side timeout.
   *
   * @experimental
   */
  export const AUTO_SYNC_MAX_DURATION_MS: number;
}
declare module 'renderer/services/window-creation-state.util' {
  /**
   * Record the state this window now holds under the query parameter main created it with, so a
   * reload of this document seeds from it rather than from the state the window was created with.
   *
   * Call from wherever the cache is updated — by the host's events, and by a locally predicted write.
   *
   * Written straight through rather than coalesced the way the host's store is: this is a
   * same-document history entry, not an fsync, and not on the event loop the whole app's JSON-RPC
   * traffic shares. It is skipped when the query already says this, which is what keeps a predicted
   * write and the host's echo of it from writing twice, and a run of changes that really are
   * different (dragging a colour picker through a user theme) costs one serialize and one
   * `replaceState` per change in each window — the same order as re-rendering the change itself.
   *
   * @param parameterName Query parameter main passes this state on, e.g.
   *   `SCROLL_GROUP_STATE_QUERY_PARAMETER`
   * @param state State to serialize into that parameter
   * @experimental
   */
  export function refreshWindowCreationState(parameterName: string, state: unknown): void;
}
declare module 'renderer/services/scroll-group.service' {
  import {
    IScrollGroupService,
    ReferenceHistory,
    ReferenceHistoryUpdateInfo,
    ScrollGroupUpdateInfo,
  } from 'shared/services/scroll-group.service-model';
  import { SerializedVerseRef } from '@sillsdev/scripture';
  import { PlatformEvent, ScrollGroupId } from 'platform-bible-utils';
  /**
   * All Scroll Group IDs that are intended to be shown in scroll group selectors. This is a
   * placeholder and will be refactored significantly in
   * https://github.com/paranext/paranext-core/issues/788
   */
  export const availableScrollGroupIds: (number | undefined)[];
  /**
   * Event that emits with information about a changed Scripture Reference for a scroll group. Note it
   * also fires on a source-only change — a same-numbered reference set by a different-versification
   * project (the `sourceProjectId` changes while the verse numbers do not) — so consumers must not
   * assume it fires only when the verse numbers change; use the payload's `sourceProjectId` to tell a
   * frame change from a verse change.
   */
  export const onDidUpdateScrRef: PlatformEvent<ScrollGroupUpdateInfo>;
  /** Event that emits when a scroll group's reference history changes */
  export const onDidChangeReferenceHistory: PlatformEvent<ReferenceHistoryUpdateInfo>;
  /** See {@link IScrollGroupRemoteService.getScrRef} */
  export function getScrRefSync(scrollGroupId?: ScrollGroupId): SerializedVerseRef;
  /**
   * Get the id of the project whose versification the scroll group's `scrRef` is expressed in.
   *
   * @param scrollGroupId Scroll group whose source project id to read. If `undefined`, defaults to 0
   * @returns The source project id, or `undefined` when the source frame is unknown — e.g. the group
   *   was never set with a source, or its ref came from an external writer whose versification is not
   *   known
   */
  export function getScrRefSourceProjectIdSync(scrollGroupId?: ScrollGroupId): string | undefined;
  /** See {@link IScrollGroupRemoteService.getReferenceHistory} */
  export function getReferenceHistorySync(scrollGroupId?: ScrollGroupId): ReferenceHistory;
  /**
   * See {@link IScrollGroupRemoteService.setScrRef}
   *
   * Predicts the host's answer from this window's copy and returns it immediately, so a caller that
   * branches on "did it change" (e.g. `use-scroll-group-scr-ref.hook.ts`) does not have to await. The
   * prediction can only be wrong while a change from another window is still in flight — the same
   * instant-race the single host has always resolved by arrival order — and the loser converges on
   * the host's next event either way.
   *
   * @param sourceProjectId Project whose versification `scrRef` is expressed in. `undefined` =
   *   unknown / canonical English.
   */
  export function setScrRefSync(
    scrollGroupId: ScrollGroupId | undefined,
    scrRef: SerializedVerseRef,
    sourceProjectId?: string,
  ): boolean;
  /**
   * See {@link IScrollGroupRemoteService.navigateReferenceHistory}
   *
   * Predicted from this window's copy of the history the same way {@link setScrRefSync} predicts a
   * reference change, so the back/forward buttons move the moment they are clicked. The host runs the
   * same navigation against the authoritative history and announces the result; if it declines the
   * move — its history is not where this window thought it was — the group is resynced from it.
   */
  export function navigateReferenceHistorySync(
    scrollGroupId: ScrollGroupId | undefined,
    offset: number,
  ): boolean;
  /**
   * Navigate a scroll group's reference history in a PHYSICAL direction (`'left'` / `'right'`),
   * resolving it to a logical back/forward for the current UI layout direction (RTL swaps the pair,
   * via {@link resolveReferenceHistoryDirection}). Backs the top toolbar's history buttons, which know
   * which way the user pointed rather than which way that is through the history.
   *
   * The mapping is made here because layout direction is renderer state: `readDirection` reads the
   * document, which only this process has. The host exposes logical back/forward only. The
   * `platform.navigateLeft/RightInReferenceHistory` commands make the same mapping in the main
   * process, from the layout direction the window reports in its navigation context.
   */
  export function navigateReferenceHistoryPhysicalSync(
    scrollGroupId: ScrollGroupId | undefined,
    physicalDirection: 'left' | 'right',
  ): boolean;
  /**
   * Event that emits when a tracked project's versification changes mid-session (see
   * {@link ensureVersificationSubscribed}). Does NOT emit for the initial subscription load — only for
   * a genuine change.
   */
  export const onDidChangeVersification: PlatformEvent<{
    projectId: string;
  }>;
  /**
   * Synchronous, best-effort companion to {@link getScrRefForProject}: returns the already-computed
   * conversion into `projectId`'s versification if one is cached, otherwise the raw stored reference.
   * Never fires a round-trip. Used for the initial displayed value and when detaching a web view so
   * callers never block on the async conversion. Returns the raw reference when no conversion is
   * needed (source frame unknown or already `projectId`) or when a conversion has not been computed
   * yet.
   *
   * @param scrollGroupId Scroll group whose reference to read. If `undefined`, defaults to 0
   * @param projectId Project into whose versification the reference should be converted
   * @returns The cached converted reference, or the raw reference when none is available
   */
  export function getScrRefForProjectSync(
    scrollGroupId: ScrollGroupId | undefined,
    projectId: string,
  ): SerializedVerseRef;
  /**
   * Get the scroll group's Scripture reference converted into the versification of `projectId`.
   *
   * The group stores its reference in the versification of whichever project last set it (see
   * {@link getScrRefSourceProjectIdSync}); this resolves that frame and converts to `projectId`'s
   * versification via the `platformScripture.mapVerseRefBetweenProjects` command, so every consumer
   * gets a reference it can use directly. Returns the raw reference unchanged when no conversion is
   * needed: the source frame is unknown, or already matches `projectId`. On any conversion failure it
   * falls back to the raw reference (and does not permanently suppress the project — the failure may
   * be transient).
   *
   * Converts the reference this window currently holds, so a conversion started right after a
   * predicted navigation describes the verse actually on screen rather than one the host has not
   * caught up to yet.
   *
   * @param scrollGroupId Scroll group whose reference to convert. If `undefined`, defaults to 0
   * @param projectId Project into whose versification to convert the reference
   * @returns The reference in `projectId`'s versification
   */
  export function getScrRefForProject(
    scrollGroupId: ScrollGroupId | undefined,
    projectId: string,
  ): Promise<SerializedVerseRef>;
  /**
   * Start this window's scroll group service: subscribe to the host's announcements, hand over any
   * state stored before the host existed, then seed from the host.
   *
   * Subscribing first so a change made while the rest is in flight is not lost, and handing over
   * before seeding so the first seed after an upgrade carries the reference the user left off at.
   *
   * Nothing here is allowed to fail this window's startup. The cache is already usable — it was
   * filled from what came with the window before React rendered, and the subscription above keeps it
   * current — so a host that is slow or missing costs freshness, not correctness, and must not take
   * down the unrelated services that start alongside this one. Until the seed succeeds every write is
   * sent to the host regardless of what the cache predicts (see {@link setScrRefSync}), which is what
   * keeps a never-seeded window honest.
   *
   * Call once at renderer startup.
   */
  export function startScrollGroupService(): Promise<void>;
  /**
   * This window's scroll group service — what `papi.scrollGroups` resolves to in the renderer.
   *
   * Deliberately NOT the shared network proxy: inside one window there is one answer about where a
   * scroll group is, and it is this module's. A web view holds both this and the hooks (`window.papi`
   * comes from the window that hosts it), so serving the two from different places would let
   * `papi.scrollGroups.getScrRef` report a verse the same web view's own UI has already moved away
   * from, for as long as a predicted write is in flight. Other processes read the host directly,
   * which is the authority both of these agree with.
   *
   * @experimental
   */
  export const rendererScrollGroupService: IScrollGroupService;
}
declare module 'renderer/hooks/papi-hooks/use-scroll-group-scr-ref.hook' {
  import { ScrollGroupScrRef } from 'shared/services/scroll-group.service-model';
  import { SerializedVerseRef } from '@sillsdev/scripture';
  import { ScrollGroupId } from 'platform-bible-utils';
  /**
   * React hook for working with a {@link ScrollGroupScrRef}. Returns a value and a function to set the
   * value for both the SerializedVerseRef and the {@link ScrollGroupId} for the provided
   * `scrollGroupScrRef`. Use similarly to `useState`.
   *
   * @param scrollGroupScrRef {@link ScrollGroupScrRef} representing a scroll group and/or Scripture
   *   reference. Defaults to 0 meaning synced with scroll group 0 (A in English)
   *
   *   WARNING: MUST BE STABLE - const or wrapped in useState, useMemo, etc. The reference must not be
   *   updated every render
   * @param setScrollGroupScrRef Function to run to set `scrollGroupScrRef`. Should return `true` if
   *   actually updated any properties; `false` otherwise
   *
   *   Note: this parameter is internally assigned to a `ref`, so changing it will not cause any hooks
   *   to re-run with its new value. This means that updating this parameter will not cause a new
   *   callback to be returned. However, because this is just used when needed and doesn't have any
   *   reason to render changes, this has no adverse effect on the functionality of this hook. It will
   *   always set using the latest value of this callback
   * @param projectId Optional project id for the consuming web view. When provided, the returned
   *   `scrRef` is converted into this project's versification for display. `setScrRef` stamps the
   *   scroll group with this project as the source.
   * @returns `[scrRef, setScrRef, scrollGroupId, setScrollGroupId, sourceProjectId]`
   *
   *   - `scrRef`: The current value for the Scripture reference this `scrollGroupScrRef` represents,
   *       converted into `projectId`'s versification when a `projectId` is provided
   *   - `setScrRef`: Function to use to update the Scripture reference this `scrollGroupScrRef`
   *       represents. If it is synced to a scroll group, sets the scroll group's Scripture reference
   *   - `scrollGroupId`: The current value for the scroll group this `scrollGroupScrRef` is synced with.
   *       If not synced to a scroll group, this is `undefined`
   *   - `setScrollGroupId`: Function to use to update the scroll group with which this
   *       `scrollGroupScrRef` is synced
   *   - `sourceProjectId`: The id of the project that last set this scroll group's reference (the source
   *       frame of `scrRef`); this web view's own `projectId` when not synced to a scroll group.
   *       `undefined` when unknown
   */
  export function useScrollGroupScrRef(
    scrollGroupScrRef: ScrollGroupScrRef | undefined,
    setScrollGroupScrRef: (scrollGroupScrRef: ScrollGroupScrRef) => boolean,
    projectId?: string,
  ): [
    scrRef: SerializedVerseRef,
    setScrRef: (newScrRef: SerializedVerseRef) => void,
    scrollGroupId: ScrollGroupId | undefined,
    setScrollGroupId: (newScrollGroupId: ScrollGroupId | undefined) => void,
    sourceProjectId: string | undefined,
  ];
  export default useScrollGroupScrRef;
}
declare module 'shared/log-error.model' {
  /** Error that force logs the error message before throwing. Useful for debugging in some situations. */
  export class LogError extends Error {
    constructor(message?: string);
  }
  export default LogError;
}
declare module 'shared/services/localization.service-model' {
  import { IDataProvider } from 'shared/models/data-provider.interface';
  import {
    DataProviderDataType,
    DataProviderUpdateInstructions,
  } from 'shared/models/data-provider.model';
  import { LanguageInfo } from 'platform-bible-react';
  import {
    LanguageStrings,
    LocalizedStringDataContribution,
    LocalizeKey,
    OnDidDispose,
  } from 'platform-bible-utils';
  export type LocalizationData = LanguageStrings;
  export type LocalizationSelector = {
    localizeKey: LocalizeKey;
    locales?: string[];
  };
  export type LocalizationSelectors = {
    localizeKeys: LocalizeKey[];
    locales?: string[];
  };
  /**
   *
   * This name is used to register the localization data provider on the papi. You can use this name
   * to find the data provider when accessing it using the useData hook
   */
  export const localizationServiceProviderName = 'platform.localizationDataServiceDataProvider';
  export const localizationServiceObjectToProxy: Readonly<{
    /**
     *
     * This name is used to register the localization data provider on the papi. You can use this name
     * to find the data provider when accessing it using the useData hook
     */
    dataProviderName: 'platform.localizationDataServiceDataProvider';
  }>;
  export type LocalizationDataDataTypes = {
    LocalizedString: DataProviderDataType<LocalizationSelector, string, never>;
    LocalizedStrings: DataProviderDataType<LocalizationSelectors, LocalizationData, never>;
    AvailableInterfaceLanguages: DataProviderDataType<
      undefined,
      Record<string, LanguageInfo>,
      never
    >;
    /** @experimental */
    SetupDialogLanguages: DataProviderDataType<undefined, Record<string, LanguageInfo>, never>;
  };
  module 'papi-shared-types' {
    interface DataProviders {
      [localizationServiceProviderName]: ILocalizationService;
    }
  }
  /**
   *
   * Service that allows to get and store localizations
   */
  export type ILocalizationService = {
    /**
     * Look up localized string for specific localizeKey
     *
     * @param selector Made up of a string key that corresponds to a localized value and an array of
     *   BCP 47 language codes
     * @returns Localized string
     */
    getLocalizedString: (selector: LocalizationSelector) => Promise<string>;
    /**
     * Look up localized strings for all localizeKeys provided
     *
     * @param selectors An array of LocalizationSelectors. A LocalizationSelector is made up of a
     *   string key that corresponds to a localized value and an array of BCP 47 language codes
     * @returns Object whose keys are localizeKeys and values are localized strings
     */
    getLocalizedStrings: (selectors: LocalizationSelectors) => Promise<LocalizationData>;
    /**
     * Get the interface languages to list in language pickers: a curated subset of the languages that
     * have a locale file. Any loaded language can still be set in `platform.interfaceLanguage` and
     * renders; it just isn't listed here.
     *
     * @returns The offered user-interface languages, keyed by raw locale tag
     */
    getAvailableInterfaceLanguages: () => Promise<Record<string, LanguageInfo>>;
    /**
     * Get all localized string data currently loaded by the platform
     *
     * @returns All localized string data from all sources formatted a single, combined contribution
     */
    retrieveCurrentLocalizedStringData: () => Promise<LocalizedStringDataContribution>;
    /**
     * Get the interface languages offered in the first-run language picker. A language qualifies when
     * it is offered (see `getAvailableInterfaceLanguages`) and has ≥90% of the English setup-dialog
     * (`%firstRun_*%`) keys.
     *
     * @returns Qualifying user-interface languages, keyed by raw locale tag
     * @experimental
     */
    getSetupDialogLanguages: () => Promise<Record<string, LanguageInfo>>;
    /**
     * This data cannot be changed. Trying to use this setter this will always throw. Extensions can
     * provide localized strings in contributions
     */
    setLocalizedString(): Promise<DataProviderUpdateInstructions<LocalizationDataDataTypes>>;
    /**
     * This data cannot be changed. Trying to use this setter this will always throw. Extensions can
     * provide localized strings in contributions
     */
    setLocalizedStrings(): Promise<DataProviderUpdateInstructions<LocalizationDataDataTypes>>;
    /**
     * This data cannot be changed. Trying to use this setter this will always throw. Extensions can
     * provide new interface languages in contributions
     */
    setAvailableInterfaceLanguages(): Promise<
      DataProviderUpdateInstructions<LocalizationDataDataTypes>
    >;
    /**
     * This data cannot be changed. Trying to use this setter will always throw. It is derived from
     * the loaded localization data.
     *
     * @experimental
     */
    setSetupDialogLanguages(): Promise<DataProviderUpdateInstructions<LocalizationDataDataTypes>>;
  } & OnDidDispose &
    typeof localizationServiceObjectToProxy & {
      /**
       * This function is used to take a book number from a verse ref and return the localized name of
       * the book so that the book name can be displayed in the UI language within the UI
       */
      getLocalizedIdFromBookNumber(bookNum: number, localizationLanguage: string): Promise<string>;
      /**
       * Builds a localized title for something scoped to one project, such as a WebView's tab: looks
       * up the localized format for `localizeKey` and the project's short name (its `platform.name`
       * setting), then replaces `{projectName}` in the format with that name. Use it in a WebView
       * provider's `getWebView` so the tab opens with its final title; in the WebView itself, use the
       * `useLocalizedProjectTitle` hook to keep the title up to date.
       *
       * Never rejects, so a failed lookup cannot keep a WebView from opening:
       *
       * - If the short name cannot be read, or is blank, the project id is shown in its place.
       * - If the format lookup fails, the title is just the project's name (or id).
       *
       * Both failures are logged as warnings. A key with no localization is not a failure: as with
       * `getLocalizedString`, the title is the key itself, so the missing string is noticed.
       *
       * @example
       *
       * ```typescript
       * // With `"%myExtension_tabTitle%": "My Tool: {projectName}"` contributed
       * const title = await papi.localization.getLocalizedProjectTitle({
       *   localizeKey: '%myExtension_tabTitle%',
       *   projectId,
       * });
       * // 'My Tool: WEB'
       * ```
       *
       * @param options What to title; see {@link LocalizedProjectTitleOptions}.
       * @returns The formatted title
       */
      getLocalizedProjectTitle(options: LocalizedProjectTitleOptions): Promise<string>;
    } & IDataProvider<LocalizationDataDataTypes>;
  /** Options for `papi.localization.getLocalizedProjectTitle`. */
  export type LocalizedProjectTitleOptions = {
    /**
     * Key of the localized title format. The format should contain a `{projectName}` placeholder,
     * which is replaced with the project's short name (or its id when the name is unavailable).
     */
    localizeKey: LocalizeKey;
    /** Id of the project the title is for */
    projectId: string;
    /**
     * Values for any other `{key}` placeholders in the format. A `projectName` entry is ignored in
     * favor of the project's name.
     */
    replacements?: {
      [key: string]: unknown;
    };
    /**
     * BCP 47 language codes to look the format up in, as for `getLocalizedString`. Defaults to the
     * interface languages.
     */
    locales?: string[];
  };
}
declare module 'shared/services/localization.service' {
  import { ILocalizationService } from 'shared/services/localization.service-model';
  export const localizationService: ILocalizationService;
  export default localizationService;
}
declare module 'shared/utils/settings-document-combiner-base' {
  import { SettingNames, SettingTypes } from 'papi-shared-types';
  import {
    DocumentCombiner,
    JsonDocumentLike,
    Localized,
    Setting,
    SettingsGroup,
  } from 'platform-bible-utils';
  /**
   * Information about one specific setting. Basically just {@link Setting} but with specific default
   * type info
   */
  type SettingInfo<SettingName extends SettingNames> = Setting & {
    default: SettingTypes[SettingName];
  };
  /** Information about all settings. Keys are setting keys, values are information for that setting */
  type AllSettingsInfo = {
    [SettingName in SettingNames]: SettingInfo<SettingName>;
  };
  export type SettingsContributionInfo = {
    /** Map of extension name to that extension's provided settings groups if provided */
    contributions: {
      [extensionName: string]: SettingsGroup[] | undefined;
    };
    /**
     * Map of setting name to setting definition. For type specificity and ease of accessing settings
     * since they're a bit hard to find in `contributions`
     */
    settings: Partial<AllSettingsInfo>;
  };
  export type LocalizedSettingsContributionInfo = Localized<SettingsContributionInfo>;
  export abstract class SettingsDocumentCombinerBase extends DocumentCombiner {
    /** Name for type of setting to use in error messages */
    protected readonly settingTypeName: string;
    /** Cached promise for getting the localized output */
    private localizedOutputPromise;
    constructor(baseDocument: JsonDocumentLike);
    /**
     * This method is intended to be layered over by a child class to expose the localized setting
     * info.
     *
     * Get the current set of settings contribution info given all the input documents with all
     * localized string keys localized properly.
     *
     * NOTE: If the input documents might have changed since the last time the settings contributions
     * were retrieved, you can call `rebuild` to incorporate those document changes before calling
     * this getter. For example, if one of the input document objects changed and
     * `addOrUpdateContribution` wasn't called explicitly, those document changes will not be seen in
     * the current set of settings contributions. If all the input documents are static, then there is
     * no need to ever rebuild once all the documents have been contributed to this combiner.
     */
    protected getLocalizedOutput(): Promise<LocalizedSettingsContributionInfo | undefined>;
    protected validateBaseDocument(baseDocument: JsonDocumentLike): void;
    protected transformBaseDocumentAfterValidation(
      baseDocument: JsonDocumentLike,
    ): JsonDocumentLike;
    protected validateContribution(documentName: string, document: JsonDocumentLike): void;
    protected transformContributionAfterValidation(
      documentName: string,
      document: JsonDocumentLike,
    ): JsonDocumentLike;
    protected validateOutput(): void;
    /** Validate the base and contribution documents against the JSON schema */
    protected abstract performSchemaValidation(document: JsonDocumentLike, docType: string): void;
  }
  export default SettingsDocumentCombinerBase;
}
declare module 'shared/services/settings.service-model' {
  import { SettingNames, SettingTypes } from 'papi-shared-types';
  import { OnDidDispose, PlatformError, UnsubscriberAsync } from 'platform-bible-utils';
  import { IDataProvider } from 'shared/models/data-provider.interface';
  import {
    DataProviderSubscriberOptions,
    DataProviderUpdateInstructions,
  } from 'shared/models/data-provider.model';
  import { LocalizedSettingsContributionInfo } from 'shared/utils/settings-document-combiner-base';
  /** Name prefix for registered commands that call settings validators */
  export const CATEGORY_EXTENSION_SETTING_VALIDATOR = 'extensionSettingValidator';
  /**
   *
   * This name is used to register the settings service data provider on the papi. You can use this
   * name to find the data provider when accessing it using the useData hook
   */
  export const settingsServiceDataProviderName = 'platform.settingsServiceDataProvider';
  export const settingsServiceObjectToProxy: Readonly<{
    /**
     *
     * This name is used to register the settings service data provider on the papi. You can use this
     * name to find the data provider when accessing it using the useData hook
     */
    dataProviderName: 'platform.settingsServiceDataProvider';
    /**
     *
     * Registers a function that validates whether a new setting value is allowed to be set.
     *
     * @param key The string id of the setting to validate
     * @param validator Function to call to validate the new setting value
     * @returns Unsubscriber that should be called whenever the providing extension is deactivated
     */
    registerValidator: <SettingName extends SettingNames>(
      key: SettingName,
      validator: SettingValidator<SettingName>,
    ) => Promise<UnsubscriberAsync>;
  }>;
  /**
   * SettingDataTypes handles getting and setting Platform.Bible core application and extension
   * settings.
   *
   * Note: the unnamed (`''`) data type is not actually part of `SettingDataTypes` because the methods
   * would not be able to create a generic type extending from `SettingNames` in order to return the
   * specific setting type being requested. As such, `get`, `set`, `reset` and `subscribe` are all
   * specified on {@link ISettingsService} instead. Unfortunately, as a result, using Intellisense with
   * `useData` will not show the unnamed data type (`''`) as an option, but you can use `useSetting`
   * instead. However, do note that the unnamed data type (`''`) is fully functional.
   *
   * The closest possible representation of the unnamed (````) data type follows:
   *
   * ```typescript
   * '': DataProviderDataType<SettingName, SettingTypes[SettingName], SettingTypes[SettingName]>;
   * ```
   */
  export type SettingDataTypes = {};
  export type AllSettingsData = {
    [SettingName in SettingNames]: SettingTypes[SettingName];
  };
  /** Function that validates whether a new setting value should be allowed to be set */
  export type SettingValidator<SettingName extends SettingNames> = (
    newValue: SettingTypes[SettingName],
    currentValue: SettingTypes[SettingName],
    allChanges: Partial<SettingTypes>,
  ) => Promise<boolean>;
  /** Validators for all settings. Keys are setting keys, values are functions to validate new settings */
  export type AllSettingsValidators = {
    [SettingName in SettingNames]: SettingValidator<SettingName>;
  };
  module 'papi-shared-types' {
    interface DataProviders {
      [settingsServiceDataProviderName]: ISettingsService;
    }
  }
  /** */
  export type ISettingsService = {
    /**
     * Retrieves the value of the specified setting
     *
     * @param key The string id of the setting for which the value is being retrieved
     * @returns The value of the specified setting, parsed to an object. Returns default setting if
     *   setting does not exist
     * @throws If no default value is available for the setting.
     */
    get<SettingName extends SettingNames>(key: SettingName): Promise<SettingTypes[SettingName]>;
    /**
     * Validates the setting at the given key with the new value provided
     *
     * @param key The string id of the setting to validate
     * @param newValue The value to validate
     * @param currentValue The value already set to the setting
     * @param allChanges
     */
    validateSetting<SettingName extends SettingNames>(
      key: SettingName,
      newValue: SettingTypes[SettingName],
      currentValue: SettingTypes[SettingName],
      allChanges?: Partial<SettingTypes>,
    ): Promise<boolean>;
    /**
     * Sets the value of the specified setting
     *
     * @param key The string id of the setting for which the value is being set
     * @param newSetting The value that is to be set for the specified key
     * @returns Information that papi uses to interpret whether to send out updates. Defaults to
     *   `true` (meaning send updates only for this data type).
     * @see {@link DataProviderUpdateInstructions} for more info on what to return
     */
    set<SettingName extends SettingNames>(
      key: SettingName,
      newSetting: SettingTypes[SettingName],
    ): Promise<DataProviderUpdateInstructions<SettingDataTypes>>;
    /**
     * Removes the setting from memory and resets it to its default value
     *
     * @param key The string id of the setting for which the value is being removed
     * @returns `true` if successfully reset the project setting. `false` otherwise
     */
    reset<SettingName extends SettingNames>(key: SettingName): Promise<boolean>;
    /**
     * Subscribes to updates of the specified setting. Whenever the value of the setting changes, the
     * callback function is executed.
     *
     * @param key The string id of the setting for which the value is being subscribed to
     * @param callback The function that will be called whenever the specified setting is updated. If
     *   there is an error while retrieving the updated data, the function will run with a
     *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this value
     *   to check if it is an error.
     * @param options Various options to adjust how the subscriber emits updates
     * @returns Unsubscriber that should be called whenever the subscription should be deleted
     */
    subscribe<SettingName extends SettingNames>(
      key: SettingName,
      callback: (newSetting: SettingTypes[SettingName] | PlatformError) => void,
      options?: DataProviderSubscriberOptions,
    ): Promise<UnsubscriberAsync>;
    /**
     *
     * Registers a function that validates whether a new setting value is allowed to be set.
     *
     * @param key The string id of the setting to validate
     * @param validator Function to call to validate the new setting value
     * @returns Unsubscriber that should be called whenever the providing extension is deactivated
     */
    registerValidator<SettingName extends SettingNames>(
      key: SettingName,
      validator: SettingValidator<SettingName>,
    ): Promise<UnsubscriberAsync>;
    /**
     * Get the current set of settings contribution info given all the input documents with all
     * localized string keys localized properly.
     *
     * @returns Localized project settings contribution info or undefined
     */
    getLocalizedSettingsContributionInfo(): Promise<LocalizedSettingsContributionInfo | undefined>;
  } & OnDidDispose &
    IDataProvider<SettingDataTypes> &
    typeof settingsServiceObjectToProxy;
}
declare module 'shared/services/settings.service' {
  import { ISettingsService } from 'shared/services/settings.service-model';
  export const settingsService: ISettingsService;
  export default settingsService;
}
declare module 'renderer/hooks/papi-hooks/use-setting.hook' {
  import { PlatformError } from 'platform-bible-utils';
  import {
    DataProviderSubscriberOptions,
    DataProviderUpdateInstructions,
  } from 'shared/models/data-provider.model';
  import { SettingDataTypes } from 'shared/services/settings.service-model';
  import { SettingNames, SettingTypes } from 'papi-shared-types';
  /**
   * Gets, sets and resets a setting on the PAPI. Also notifies subscribers when the setting changes
   * and gets updated when the setting is changed by others.
   *
   * @param key The string id that is used to identify the setting that will be stored on the PAPI
   *
   *   WARNING: MUST BE STABLE - const or wrapped in useState, useMemo, etc. The reference must not be
   *   updated every render
   * @param defaultState The initial value to return while first awaiting the setting value
   * @param subscriberOptions Various options to adjust how the subscriber emits updates
   *
   *   Note: this parameter is internally assigned to a `ref`, so changing it will not cause any hooks
   *   to re-run with its new value. This means that `subscriberOptions` will be passed to the data
   *   provider's `subscribe<data_type>` method as soon as possible and will not be updated again
   *   until `dataProviderSource` or `selector` changes.
   * @returns `[setting, setSetting, resetSetting]`
   *
   *   - `setting`: The current state of the setting, either `defaultState`, the stored value, or a
   *       `PlatformError` if loading the value fails. Use `isPlatformError()` to check.
   *   - `setSetting`: Function that updates the setting to a new value, or `undefined` while there is
   *       nothing to write through — including while the underlying subscription is throttled, see
   *       {@link useData} for that state.
   *   - `resetSetting`: Function that removes the setting and resets the value to `defaultState`
   *
   * @throws When subscription callback function is called with an update that has an unexpected
   *   message type
   */
  export const useSetting: <SettingName extends SettingNames>(
    key: SettingName,
    defaultState: SettingTypes[SettingName],
    subscriberOptions?: DataProviderSubscriberOptions,
  ) => [
    setting: SettingTypes[SettingName] | PlatformError,
    setSetting:
      | ((
          newData: SettingTypes[SettingName],
        ) => Promise<DataProviderUpdateInstructions<SettingDataTypes>>)
      | undefined,
    resetSetting: () => void,
    isLoading: boolean,
  ];
  export default useSetting;
}
declare module 'renderer/hooks/papi-hooks/use-project-data-provider.hook' {
  import { type NetworkObjectState } from 'renderer/hooks/hook-generators/create-use-network-object-hook.util';
  import { ProjectDataProviderInterfaces, ProjectInterfaces } from 'papi-shared-types';
  /**
   * Gets a project data provider with specified provider name
   *
   * @param projectInterface `projectInterface` that the project to load must support. The TypeScript
   *   type for the returned project data provider will have the project data provider interface type
   *   associated with this `projectInterface`. If the project does not implement this
   *   `projectInterface` (according to its metadata), an error will be thrown.
   * @param projectDataProviderSource String name of the id of the project to get OR
   *   projectDataProvider (result of useProjectDataProvider, if you want this hook to just return the
   *   data provider again)
   * @param pdpFactoryId Optional ID of the PDP factory from which to get the project data provider if
   *   the PDP factory supports this project id and project interface. If not provided, then look in
   *   all available PDP factories for the given project ID.
   * @returns `undefined` if the Project Data Provider has not been retrieved, the requested Project
   *   Data Provider if it has been retrieved and is not disposed, and undefined again if the Project
   *   Data Provider is disposed
   */
  export const useProjectDataProvider: <ProjectInterface extends ProjectInterfaces>(
    projectInterface: ProjectInterface,
    projectDataProviderSource: string | ProjectDataProviderInterfaces[ProjectInterface] | undefined,
    pdpFactoryId?: string,
  ) => ProjectDataProviderInterfaces[ProjectInterface] | undefined;
  /**
   * Gets the state of the project data provider for a project: which of "no project given", "the
   * lookup is in flight", "here it is", and "not available" it is in.
   *
   * Prefer this over {@link useProjectDataProvider} whenever the project can change WITHOUT the
   * consumer remounting — a web view that re-points itself with `updateWebViewDefinition({ projectId
   * })`, or one that follows the active editor. `useProjectDataProvider` answers such a change with
   * the PREVIOUS project's provider and no way to tell, so a consumer reads one project's data under
   * another's id and writes data derived from one into the other's storage. This union makes that
   * window visible, and separates it from a lookup that failed and will not recover on its own.
   *
   * Act only on `ready`. While `loading`, a consumer may keep displaying what it last rendered, but
   * must not write through it — that distinction between what may be shown and what may be written is
   * the point.
   *
   * The returned state keeps its identity across renders that do not change it, so it is safe to key
   * memos and effects on.
   *
   * @param projectInterface `projectInterface` that the project must support. The `networkObject` in
   *   the `ready` state has the project data provider interface type associated with this
   *   `projectInterface`.
   * @param projectDataProviderSource String id of the project to get, or a project data provider to
   *   pass straight through, or `undefined` for `noSource`
   * @param pdpFactoryId Optional ID of the PDP factory to get the project data provider from
   * @returns The {@link NetworkObjectState} of the project data provider
   */
  export const useProjectDataProviderState: <ProjectInterface extends ProjectInterfaces>(
    projectInterface: ProjectInterface,
    projectDataProviderSource: string | ProjectDataProviderInterfaces[ProjectInterface] | undefined,
    pdpFactoryId?: string,
  ) => NetworkObjectState<ProjectDataProviderInterfaces[ProjectInterface]>;
  export default useProjectDataProvider;
}
declare module 'renderer/hooks/papi-hooks/use-project-data.hook' {
  import { PlatformError } from 'platform-bible-utils';
  import {
    DataProviderSubscriberOptions,
    DataProviderUpdateInstructions,
  } from 'shared/models/data-provider.model';
  import {
    ProjectDataProviderInterfaces,
    ProjectInterfaceDataTypes,
    ProjectInterfaces,
  } from 'papi-shared-types';
  /**
   * React hook to use data from a Project Data Provider
   *
   * @example `useProjectData('platformScripture.USFM_Verse', 'project id').VerseUSFM(...);`
   */
  type UseProjectDataHook = {
    <ProjectInterface extends ProjectInterfaces>(
      projectInterface: ProjectInterface,
      projectDataProviderSource:
        | string
        | ProjectDataProviderInterfaces[ProjectInterface]
        | undefined,
    ): {
      [TDataType in keyof ProjectInterfaceDataTypes[ProjectInterface]]: (
        // @ts-ignore TypeScript pretends it can't find `selector`, but it works just fine
        selector: ProjectInterfaceDataTypes[ProjectInterface][TDataType]['selector'],
        // @ts-ignore TypeScript pretends it can't find `getData`, but it works just fine
        defaultValue: ProjectInterfaceDataTypes[ProjectInterface][TDataType]['getData'],
        subscriberOptions?: DataProviderSubscriberOptions,
      ) => [
        // @ts-ignore TypeScript pretends it can't find `getData`, but it works just fine
        ProjectInterfaceDataTypes[ProjectInterface][TDataType]['getData'] | PlatformError,
        (
          | ((
              // @ts-ignore TypeScript pretends it can't find `setData`, but it works just fine
              newData: ProjectInterfaceDataTypes[ProjectInterface][TDataType]['setData'],
            ) => Promise<
              DataProviderUpdateInstructions<ProjectInterfaceDataTypes[ProjectInterface]>
            >)
          | undefined
        ),
        boolean,
      ];
    };
  };
  /**
   * ```typescript
   * useProjectData<ProjectInterface extends ProjectInterfaces>(
   *     projectInterface: ProjectInterface,
   *     projectDataProviderSource: string | ProjectDataProviderInterfaces[ProjectInterface] | undefined,
   *   ).DataType(
   *       selector: ProjectInterfaceDataTypes[ProjectInterface][DataType]['selector'],
   *       defaultValue: ProjectInterfaceDataTypes[ProjectInterface][DataType]['getData'],
   *       subscriberOptions?: DataProviderSubscriberOptions,
   *     ) => [
   *       ProjectInterfaceDataTypes[ProjectInterface][DataType]['getData'] | PlatformError,
   *       (
   *         | ((
   *             newData: ProjectInterfaceDataTypes[ProjectInterface][DataType]['setData'],
   *           ) => Promise<DataProviderUpdateInstructions<ProjectInterfaceDataTypes[ProjectInterface]>>)
   *         | undefined
   *       ),
   *       boolean,
   *     ]
   * ```
   *
   * React hook to use data from a Project Data Provider. Subscribes to run a callback on a Project
   * Data Provider's data with specified selector on the specified data type that the Project Data
   * Provider serves according to its supported `projectInterface`s.
   *
   * Usage: Specify the `projectInterface`, the project id, and the data type on the Project Data
   * Provider with `useProjectData('<projectInterface>', '<project_id>').<data_type>` and use like any
   * other React hook.
   *
   * _＠example_ Subscribing to Verse USFM info at JHN 11:35 on a `platformScripture.USFM_Verse`
   * project with projectId `32664dc3288a28df2e2bb75ded887fc8f17a15fb`:
   *
   * ```typescript
   * const [verse, setVerse, verseIsLoading] = useProjectData(
   *   'platformScripture.USFM_Verse',
   *   '32664dc3288a28df2e2bb75ded887fc8f17a15fb',
   * ).VerseUSFM(
   *   useMemo(() =>
   *    { book: 'JHN', chapterNum: 11, verseNum: 35, versificationStr: ScrVers.English }, []),
   *   'Loading verse ',
   * );
   * ```
   *
   * _＠param_ `projectInterface` `projectInterface` that the project to load must support. The
   * TypeScript type for the returned project data provider will have the project data provider
   * interface type associated with this `projectInterface`. If the project does not implement this
   * `projectInterface` (according to its metadata), an error will be thrown.
   *
   * _＠param_ `projectDataProviderSource` String name of the id of the project to get OR
   * projectDataProvider (result of useProjectDataProvider if you want to consolidate and only get the
   * Project Data Provider once)
   *
   * _＠param_ `selector` tells the provider what data this listener is listening for
   *
   * WARNING: MUST BE STABLE - const or wrapped in useState, useMemo, etc. The reference must not be
   * updated every render
   *
   * _＠param_ `defaultValue` the initial value to return while first awaiting the data
   *
   * _＠param_ `subscriberOptions` various options to adjust how the subscriber emits updates
   *
   * Note: this parameter is internally assigned to a `ref`, so changing it will not cause any hooks
   * to re-run with its new value. This means that `subscriberOptions` will be passed to the Project
   * Data Provider's `subscribe<data_type>` method as soon as possible and will not be updated again
   * until `projectDataProviderSource` or `selector` changes.
   *
   * _＠returns_ `[data, setData, isLoading]`
   *
   * - `data`: the current value for the data from the Project Data Provider with the specified data
   *   type and selector, either the `defaultValue`, the resolved data, or a {@link PlatformError} if
   *   the project data provider throws an error. You can call {@link isPlatformError} on this value to
   *   check if it is an error.
   * - `setData`: asynchronous function to request that the Project Data Provider update the data at
   *   this data type and selector. Returns `true` if successful. Note that this function does not
   *   update the data. The Project Data Provider sends out an update to this subscription if it
   *   successfully updates data.
   * - `isLoading`: whether the data with the data type and selector is awaiting retrieval from the data
   *   provider
   *
   * Subject to the same runaway-loop throttling as {@link useData} — see its docs for what the
   * returned values look like while throttled.
   */
  export const useProjectData: UseProjectDataHook;
  export default useProjectData;
}
declare module 'renderer/hooks/papi-hooks/use-project-setting.hook' {
  import { PlatformError } from 'platform-bible-utils';
  import {
    DataProviderSubscriberOptions,
    DataProviderUpdateInstructions,
  } from 'shared/models/data-provider.model';
  import { ExtractDataProviderDataTypes } from 'shared/models/extract-data-provider-data-types.model';
  import { PROJECT_INTERFACE_PLATFORM_BASE } from 'shared/models/project-data-provider.model';
  import {
    IBaseProjectDataProvider,
    ProjectInterfaceDataTypes,
    ProjectSettingNames,
    ProjectSettingTypes,
  } from 'papi-shared-types';
  /**
   * Gets, sets and resets a project setting on the papi for a specified project. Also notifies
   * subscribers when the project setting changes and gets updated when the project setting is changed
   * by others.
   *
   * @param projectDataProviderSource `projectDataProviderSource` String name of the id of the project
   *   to get OR projectDataProvider (result of `useProjectDataProvider` if you want to consolidate
   *   and only get the Project Data Provider once). If you provide a project id, this hook will use a
   *   PDP for this project that supports the `platform.base` `projectInterface`.
   *
   *   Note: If you provide a projectDataProvider directly, it must be an
   *   {@link IBaseProjectDataProvider}
   * @param key The string id of the project setting to interact with
   *
   *   WARNING: MUST BE STABLE - const or wrapped in useState, useMemo, etc. The reference must not be
   *   updated every render
   * @param defaultValue The initial value to return while first awaiting the project setting value
   * @param subscriberOptions Various options to adjust how the subscriber emits updates
   *
   *   Note: this parameter is internally assigned to a `ref`, so changing it will not cause any hooks
   *   to re-run with its new value. This means that `subscriberOptions` will be passed to the data
   *   provider's `subscribe<data_type>` method as soon as possible and will not be updated again
   *   until `dataProviderSource` or `selector` changes.
   * @returns `[setting, setSetting, resetSetting]`
   *
   *   - `setting`: the current value for the project setting from the Project Data Provider with the
   *       specified key, either the `defaultValue`, the resolved setting value, or a
   *       {@link PlatformError} if the Project Data Provider throws an error. You can call
   *       {@link isPlatformError} on this value to check if it is an error.
   *   - `setSetting`: asynchronous function to request that the Project Data Provider update the project
   *       setting with the specified key. Returns a promise that resolves to the update instructions
   *       once the write completes, and rejects if the write is rejected (e.g. by the Send/Receive
   *       write-gate) — await it (or attach a `.catch`) to observe write failures. Note that this
   *       function does not update the data. The Project Data Provider sends out an update to this
   *       subscription if it successfully updates data.
   *   - `resetSetting`: asynchronous function to request that the Project Data Provider reset the project
   *       setting. Returns a promise that resolves to `true` if successfully reset, and rejects if
   *       the reset is rejected.
   *   - `isLoading`: whether the setting value is awaiting retrieval from the Project Data Provider
   *
   *   Subject to the same runaway-loop throttling as {@link useData} — see its docs for what the
   *   returned values look like while throttled.
   * @throws When subscription callback function is called with an update that has an unexpected
   *   message type
   */
  export const useProjectSetting: <ProjectSettingName extends ProjectSettingNames>(
    projectDataProviderSource: string | IBaseProjectDataProvider<any> | undefined,
    key: ProjectSettingName,
    defaultValue: ProjectSettingTypes[ProjectSettingName],
    subscriberOptions?: DataProviderSubscriberOptions,
  ) => [
    setting: ProjectSettingTypes[ProjectSettingName] | PlatformError,
    setSetting:
      | ((
          newSetting: ProjectSettingTypes[ProjectSettingName],
        ) => Promise<
          DataProviderUpdateInstructions<
            ExtractDataProviderDataTypes<
              ProjectInterfaceDataTypes[typeof PROJECT_INTERFACE_PLATFORM_BASE]
            >
          >
        >)
      | undefined,
    resetSetting: (() => Promise<boolean>) | undefined,
    isLoading: boolean,
  ];
  export default useProjectSetting;
}
declare module 'renderer/hooks/papi-hooks/use-data-provider-multi.hook' {
  import { DataProviderNames, DataProviders } from 'papi-shared-types';
  /**
   * Gets an array of data providers based on an array of input sources
   *
   * @type `T` - The types of data providers to return. Use `IDataProvider<TDataProviderDataTypes>`,
   *   specifying your own types, or provide a custom data provider type for each item in the array.
   *   Note that if you provide more than one data type, each item in the returned array will be
   *   considered to be any of those types. For example, if you call `useDataProviderMulti<Type1,
   *   Type2>`, all items in the returned array will be considered to be of type `Type1 | Type2 |
   *   undefined`. Although you can determine the actual type based on the array index, TypeScript
   *   will not know, so you will need to type assert the array items for later type checking to
   *   work.
   * @param dataProviderSources Array containing string names of the data providers to get OR data
   *   providers themselves (i.e., the results of useDataProvider/useDataProviderMulti) if you want
   *   this hook to return the data providers again. It is fine to have a mix of strings and data
   *   providers in the array.
   *
   *   WARNING: THE ARRAY MUST BE STABLE - const or wrapped in useState, useMemo, etc. It must not be
   *   updated every render.
   * @returns An array of data providers that correspond by index to the values in
   *   `dataProviderSources`. Each item in the array will be (a) undefined if the data provider has
   *   not been retrieved or has been disposed, or (b) a data provider if it has been retrieved and is
   *   not disposed.
   */
  export function useDataProviderMulti<EachDataProviderName extends DataProviderNames[]>(
    dataProviderSources: (
      | EachDataProviderName[number]
      | DataProviders[EachDataProviderName[number]]
      | undefined
    )[],
  ): (DataProviders[EachDataProviderName[number]] | undefined)[];
  export default useDataProviderMulti;
}
declare module 'renderer/hooks/papi-hooks/use-localized-strings-hook' {
  import { DataProviderSubscriberOptions } from 'shared/models/data-provider.model';
  import { LocalizationData } from 'shared/services/localization.service-model';
  import { LocalizeKey } from 'platform-bible-utils';
  /**
   * Gets localizations on the papi.
   *
   * @param localizationKeys Array of keys to get localizations of
   *
   *   WARNING: MUST BE STABLE - const or wrapped in useState, useMemo, etc. The reference must not be
   *   updated every render
   * @param localizationLocales Array of localization languages to look up the keys in
   *
   *   WARNING: MUST BE STABLE - const or wrapped in useState, useMemo, etc. The reference must not be
   *   updated every render
   * @param subscriberOptions Various options to adjust how the subscriber emits updates
   *
   *   Note: this parameter is internally assigned to a `ref`, so changing it will not cause any hooks
   *   to re-run with its new value. This means that `subscriberOptions` will be passed to the data
   *   provider's `subscribe<data_type>` method as soon as possible and will not be updated again
   *   until `dataProviderSource` or `selector` changes.
   * @returns `[localizedStrings]`
   *
   *   - `localizedStrings`: The current state of the localizations, either `defaultState` or the stored
   *       state on the papi, if any
   */
  export const useLocalizedStrings: (
    localizationKeys: LocalizeKey[],
    localizationLocales?: string[],
    subscriberOptions?: DataProviderSubscriberOptions,
  ) => [localizedStrings: LocalizationData, isLoading: boolean];
  export default useLocalizedStrings;
}
declare module 'renderer/hooks/papi-hooks/use-localized-project-title.hook' {
  import type { LocalizedProjectTitleOptions } from 'shared/services/localization.service-model';
  /**
   * Builds a localized title for something scoped to one project, such as a WebView's tab, and keeps
   * it up to date as the project's short name (its `platform.name` setting) or the interface language
   * changes. `{projectName}` in the localized format is replaced with the project's short name, or
   * with the project id when the name cannot be read or is blank.
   *
   * This is the WebView counterpart of `papi.localization.getLocalizedProjectTitle`, which a WebView
   * provider uses to give the tab its title on open. It takes the same options, except `locales` (the
   * title follows the interface languages) and a `projectId` that may be `undefined`. When their
   * lookups succeed, both produce the same title, so the tab does not change when the WebView takes
   * over.
   *
   * @example
   *
   * ```tsx
   * // With `"%myExtension_tabTitle%": "My Tool: {projectName}"` contributed
   * const tabTitle = useLocalizedProjectTitle({
   *   localizeKey: '%myExtension_tabTitle%',
   *   projectId,
   * });
   * useEffect(() => {
   *   if (tabTitle === undefined) return;
   *   updateWebViewDefinition({ title: hasUnsavedChanges ? `${tabTitle} ●` : tabTitle });
   * }, [tabTitle, hasUnsavedChanges, updateWebViewDefinition]);
   * ```
   *
   * @param options What to title; see `LocalizedProjectTitleOptions`. With no `projectId` there is no
   *   title. The options need not be stable: changing `replacements` triggers no lookups.
   * @returns The formatted title, or `undefined` while loading or with no `projectId`; keep the
   *   current title until it is defined.
   */
  export function useLocalizedProjectTitle({
    localizeKey,
    projectId,
    replacements,
  }: Omit<LocalizedProjectTitleOptions, 'projectId' | 'locales'> & {
    projectId: string | undefined;
  }): string | undefined;
  export default useLocalizedProjectTitle;
}
declare module 'renderer/hooks/papi-hooks/use-web-view-controller.hook' {
  import { NetworkObject } from 'shared/models/network-object.model';
  import { WebViewId } from 'shared/models/web-view.model';
  import { WebViewControllerTypes, WebViewControllers } from 'papi-shared-types';
  /**
   * Gets a Web View Controller with specified provider name
   *
   * @param webViewType `webViewType` that the web view controller must support. The TypeScript type
   *   for the returned web view controller will have the web view controller interface type
   *   associated with this `webViewType`. If the web view controller does not implement this
   *   `webViewType` (according to its metadata), an error will be thrown.
   * @param webViewId Id of the web view for which to get the web view controller OR
   *   `webViewController` (result of `useWebViewController`, if you want this hook to just return the
   *   controller again)
   * @param pdpFactoryId Optional ID of the PDP factory from which to get the Web View Controller if
   *   the PDP factory supports this project id and project interface. If not provided, then look in
   *   all available PDP factories for the given project ID.
   * @returns `undefined` if the Web View Controller has not been retrieved, the requested Web View
   *   Controller if it has been retrieved and is not disposed, and undefined again if the Web View
   *   Controller is disposed
   */
  export const useWebViewController: <WebViewType extends WebViewControllerTypes>(
    webViewType: WebViewType,
    webViewId: WebViewId | NetworkObject<WebViewControllers[WebViewType]> | undefined,
  ) => NetworkObject<WebViewControllers[WebViewType]> | undefined;
  export default useWebViewController;
}
declare module 'renderer/hooks/papi-hooks/use-recent-scripture-refs.hook' {
  import { SerializedVerseRef } from '@sillsdev/scripture';
  /**
   * Custom hook that provides synchronized recent scripture references across all components. This
   * hook automatically syncs with localStorage changes from other components.
   */
  export default function useRecentScriptureRefs(): {
    recentScriptureRefs: SerializedVerseRef[];
    addRecentScriptureRef: (newRef: SerializedVerseRef) => void;
  };
}
declare module 'shared/services/context-keys.service-model' {
  import { ContextKeyValue } from 'platform-bible-utils';
  /**
   * Event emitted when a context key's value changes; platform-internal, not part of PAPI
   *
   * @experimental This type is unstable and may change or disappear without notice
   */
  export type ContextKeyChangeEvent = {
    /**
     * The context key that changed (without any internal storage prefix)
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    key: string;
    /**
     * The new value, or `undefined` if the key was removed
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    value: ContextKeyValue | undefined;
  };
  /**
   *
   * Service for reading and writing context keys: named properties that drive dynamic UI state such
   * as menu item visibility (`when`), enablement (`enabledWhen`), and checked state (`checkedWhen`)
   * declared in menus.json contributions.
   *
   * Context keys live in a single flat, in-memory, cross-process store (the platform shared store),
   * so reads are synchronous — no network calls. Values are ephemeral: they are never persisted and
   * producers must re-publish after a restart.
   *
   * Conventions:
   *
   * - Key format: at least two dot-separated segments of word characters or hyphens
   * - Prefix keys with your extension's name; `platform.` is reserved for the platform
   * - Scoping is by key construction, e.g. `myExt.project.<projectId>.isEditable` — menu expressions
   *   reference these with template variables like `{projectId}`
   * - Each key should have exactly one producer. A key first set in one process can only be updated
   *   from that same process until that process removes the key or disconnects
   * - A producer hands a key over by removing it: any process may set a removed key, and a set that was
   *   refused while another process owned the key is applied once the owner removes it
   *
   * @experimental This constant is unstable and may change or disappear without notice
   */
  export interface IContextKeysService {
    /**
     * Sets or updates a context key.
     *
     * Throws if the key is not structurally valid (at least two dot-separated segments of word
     * characters or hyphens) or the value is not a string, number, or boolean.
     *
     * Conventions: prefix keys with your extension's name (`platform.` is reserved); give each key
     * exactly one producer. A key first set in one process can only be updated from that same process
     * until that process removes the key or disconnects, which releases the key for any process to
     * claim (ownership violations are logged, not thrown). A set refused for ownership is held and
     * applied when the owner releases the key, so a producer hands a key over by removing it: a moved
     * tab's new process wins once the old one removes.
     *
     * @param key The context key to set, e.g. `myExtension.project.<projectId>.isEditable`
     * @param value The value to set (string, number, or boolean)
     * @experimental This function is unstable and may change or disappear without notice
     */
    set(key: string, value: ContextKeyValue): void;
    /**
     * Gets the current value of a context key synchronously from the in-process store copy — no
     * network call.
     *
     * @param key The context key to read
     * @returns The current value, or `undefined` if the key has never been set, was removed, or is
     *   not a valid context key (unlike {@link IContextKeysService.set}, this does not throw)
     * @experimental This function is unstable and may change or disappear without notice
     */
    get(key: string): ContextKeyValue | undefined;
    /**
     * Sets a context key's value to `undefined`. A subsequent {@link IContextKeysService.get} for the
     * key returns `undefined`.
     *
     * Throws if the key is not structurally valid. Like {@link IContextKeysService.set}, a key first
     * set in one process can only be removed from that same process (ownership violations are logged,
     * not thrown). Removing a key releases it: any process may set it afterwards, and a set another
     * process had refused while this one owned the key is applied.
     *
     * @param key The context key to remove
     * @experimental This function is unstable and may change or disappear without notice
     */
    remove(key: string): void;
  }
}
declare module 'shared/services/context-keys.service' {
  import { ContextKeyValue } from 'platform-bible-utils';
  import {
    ContextKeyChangeEvent,
    IContextKeysService,
  } from 'shared/services/context-keys.service-model';
  function set(key: string, value: ContextKeyValue): void;
  function get(key: string): ContextKeyValue | undefined;
  function remove(key: string): void;
  function getChangeSequence(): number;
  /**
   *
   * Service for reading and writing context keys: named properties that drive dynamic UI state such
   * as menu item visibility (`when`), enablement (`enabledWhen`), and checked state (`checkedWhen`)
   * declared in menus.json contributions.
   *
   * Context keys live in a single flat, in-memory, cross-process store (the platform shared store),
   * so reads are synchronous — no network calls. Values are ephemeral: they are never persisted and
   * producers must re-publish after a restart.
   *
   * Conventions:
   *
   * - Key format: at least two dot-separated segments of word characters or hyphens
   * - Prefix keys with your extension's name; `platform.` is reserved for the platform
   * - Scoping is by key construction, e.g. `myExt.project.<projectId>.isEditable` — menu expressions
   *   reference these with template variables like `{projectId}`
   * - Each key should have exactly one producer. A key first set in one process can only be updated
   *   from that same process until that process removes the key or disconnects
   * - A producer hands a key over by removing it: any process may set a removed key, and a set that was
   *   refused while another process owned the key is applied once the owner removes it
   *
   * @experimental This constant is unstable and may change or disappear without notice
   */
  export const contextKeysService: {
    set: typeof set;
    get: typeof get;
    remove: typeof remove;
    /**
     * Event that fires when any context key changes (whether changed locally or in another process).
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    onDidChange: import('platform-bible-utils').PlatformEvent<ContextKeyChangeEvent>;
    /**
     * Number of context key changes forwarded so far in this process; a changed value between two
     * reads means at least one key changed in between. Intended for platform-internal use (the
     * renderer's useEvaluatedMenu); not part of papi.contextKeys.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    getChangeSequence: typeof getChangeSequence;
  };
  /**
   * Context keys service exposed on PAPI (both `@papi/backend` and `@papi/frontend`)
   *
   * @experimental This constant is unstable and may change or disappear without notice
   */
  export const papiContextKeysService: IContextKeysService;
}
declare module 'shared/utils/evaluate-menu-recording-reads.util' {
  import {
    ContextKeyValue,
    EvaluatableMenu,
    WhenExpressionErrorHandler,
  } from 'platform-bible-utils';
  /**
   * A menu evaluated against the current context keys, with the keys the evaluation actually read
   *
   * @experimental This type is unstable and may change or disappear without notice
   */
  export type MenuEvaluationWithReads<T extends EvaluatableMenu> = {
    /**
     * The evaluated menu, as {@link evaluateMenu} returns it
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    evaluatedMenu: T;
    /**
     * Every context key the evaluation looked up. A key outside this set cannot change the result
     * until a key inside it changes: unresolved template variables return before any lookup, and
     * `&&`/`||` short-circuit.
     *
     * @experimental This field is unstable and may change or disappear without notice
     */
    readKeys: ReadonlySet<string>;
  };
  /**
   * Evaluates a menu like {@link evaluateMenu} against the current context keys and reports which keys
   * the evaluation read, so a surface can skip re-evaluating when an unrelated key changes.
   *
   * @param menu The menu document to evaluate
   * @param templateVars Values for `{placeholder}` segments in expression property references
   * @param onError Called for each expression that fails to evaluate
   * @param requestContextKeys Context keys supplied by the caller for this evaluation. A key present
   *   here (own property) is answered from it and shadows a shared key of the same name; every other
   *   key comes from the context keys service. Read keys are recorded either way. (Experimental: this
   *   parameter is unstable and may change or disappear without notice)
   * @returns The evaluated menu and the set of keys it read
   * @experimental This function is unstable and may change or disappear without notice
   */
  export function evaluateMenuRecordingReads<T extends EvaluatableMenu>(
    menu: T,
    templateVars: Record<string, string | undefined>,
    onError: WhenExpressionErrorHandler,
    requestContextKeys?: Readonly<Record<string, ContextKeyValue>>,
  ): MenuEvaluationWithReads<T>;
}
declare module 'renderer/hooks/papi-hooks/use-evaluated-menu.hook' {
  import { EvaluatableMenu } from 'platform-bible-utils';
  /**
   * Evaluates the when-expressions (`when`, `enabledWhen`, `checkedWhen`) in a menu document against
   * the current context keys and re-evaluates when a context key it read changes, local or remote.
   * Use it in a web view that renders its own menu and must react to keys it does not own.
   *
   * @param menuData The menu document to evaluate (pass a referentially stable object, e.g. state or
   *   memoized data)
   * @param templateVars Values for `{placeholder}` segments in expression property references.
   *   `templateVars` MUST be referentially stable (memoize in the caller) or the menu re-evaluates on
   *   every render
   * @returns The evaluated menu document (hidden items removed, `disabled`/`checked` decorated), or
   *   `undefined` if `menuData` is `undefined`
   * @experimental This function is unstable and may change or disappear without notice
   */
  export function useEvaluatedMenu<T extends EvaluatableMenu>(
    menuData: T | undefined,
    templateVars: Record<string, string | undefined>,
  ): T | undefined;
  export default useEvaluatedMenu;
}
declare module 'renderer/hooks/papi-hooks/index' {
  export { default as useDataProvider } from 'renderer/hooks/papi-hooks/use-data-provider.hook';
  export { default as useData } from 'renderer/hooks/papi-hooks/use-data.hook';
  export { default as useScrollGroupScrRef } from 'renderer/hooks/papi-hooks/use-scroll-group-scr-ref.hook';
  export { default as useSetting } from 'renderer/hooks/papi-hooks/use-setting.hook';
  export { default as useProjectData } from 'renderer/hooks/papi-hooks/use-project-data.hook';
  export { default as useProjectDataProvider } from 'renderer/hooks/papi-hooks/use-project-data-provider.hook';
  export { useProjectDataProviderState } from 'renderer/hooks/papi-hooks/use-project-data-provider.hook';
  export { default as useProjectSetting } from 'renderer/hooks/papi-hooks/use-project-setting.hook';
  export { default as useDialogCallback } from 'renderer/hooks/papi-hooks/use-dialog-callback.hook';
  export { default as useDataProviderMulti } from 'renderer/hooks/papi-hooks/use-data-provider-multi.hook';
  export { default as useLocalizedProjectTitle } from 'renderer/hooks/papi-hooks/use-localized-project-title.hook';
  export { default as useLocalizedStrings } from 'renderer/hooks/papi-hooks/use-localized-strings-hook';
  export { default as useWebViewController } from 'renderer/hooks/papi-hooks/use-web-view-controller.hook';
  export { default as useRecentScriptureRefs } from 'renderer/hooks/papi-hooks/use-recent-scripture-refs.hook';
  export { default as useEvaluatedMenu } from 'renderer/hooks/papi-hooks/use-evaluated-menu.hook';
}
declare module 'renderer/services/overlays/window-blur-press.util' {
  /**
   * Property key under which the library's `useDismissOnWindowBlur` marks the `pointerdown` it
   * dispatches for a window blur. It must equal the library's key; `window-blur-press.util.test.tsx`
   * fails if the two differ.
   *
   * @experimental This constant is unstable and may change or disappear without notice
   */
  export const WINDOW_BLUR_PRESS_MARKER: unique symbol;
  /**
   * Whether this event is the press `useDismissOnWindowBlur` dispatches for a window blur.
   *
   * @experimental This function is unstable and may change or disappear without notice
   */
  export function isWindowBlurPress(event: Event): boolean;
}
declare module 'renderer/services/overlays/overlay-store' {
  /**
   * Simple overlay store using a Map and listeners pattern. Manages active overlay entries (context
   * menus, modal dialogs, popovers) and notifies subscribers on changes.
   */
  import type { PlatformError } from 'platform-bible-utils';
  import type { OverlayContextMenuItem } from 'renderer/components/overlays/overlay-context-menu.component';
  import {
    OverlayEntry,
    OverlayResolveType,
    PopoverContent,
  } from 'renderer/services/overlays/overlay.service-model';
  /**
   * Add an overlay entry to the store
   *
   * @param entry The overlay entry to add
   * @throws Error if an overlay with the same id already exists
   */
  export function addOverlay(entry: OverlayEntry): void;
  /**
   * Resolves an overlay's promise with the given result and removes it from the store. Returns true
   * if the overlay was found and settled, false if not found.
   *
   * @param id The id of the overlay to resolve and remove
   * @param expectedType The expected type of the overlay (e.g. 'contextMenu', 'popover', 'modal')
   * @param result The value to resolve the overlay's promise with
   * @returns True if the overlay was found and resolved, false if not found
   * @throws Error if the overlay exists but its type does not match `expectedType`
   */
  export function resolveAndRemoveOverlay<T extends keyof OverlayResolveType>(
    id: string,
    expectedType: T,
    result: OverlayResolveType[T],
  ): boolean;
  /**
   * Rejects an overlay's promise with the given error and removes it from the store. Returns true if
   * the overlay was found and settled, false if not found.
   *
   * @param id The id of the overlay to reject and remove
   * @param error The error to reject the overlay's promise with
   * @returns True if the overlay was found and rejected, false if not found
   */
  export function rejectAndRemoveOverlay(id: string, error: PlatformError): boolean;
  /** Get all active overlays as an array */
  export function getOverlays(): OverlayEntry[];
  /**
   * Get all overlays for a specific webViewId
   *
   * @param webViewId The web view id to filter overlays by
   * @returns An array of overlay entries associated with the given web view id
   */
  export function getOverlaysByWebView(webViewId: string): OverlayEntry[];
  /** Subscribe to store changes. Returns an unsubscribe function. */
  export function subscribe(listener: () => void): () => void;
  /** Get a specific overlay by id, or undefined if not found */
  export function getOverlayById(id: string): OverlayEntry | undefined;
  /**
   * Determine whether at least one active overlay has the given type
   *
   * @param type The overlay type to check for (e.g. 'modalDialog')
   * @returns True if an overlay of that type is currently active; false otherwise
   */
  export function hasOverlayOfType(type: OverlayEntry['type']): boolean;
  /**
   * Get the most recently created overlay matching `predicate` — the topmost of the overlays it
   * accepts, since a newer overlay always renders over an older one.
   *
   * @param predicate Which overlays to consider
   * @returns The newest matching overlay, or undefined if none match
   */
  export function getTopmostOverlay(
    predicate: (overlay: OverlayEntry) => boolean,
  ): OverlayEntry | undefined;
  /**
   * Removes all overlays from the store and notifies listeners.
   *
   * WARNING: Test-only. Does not resolve or reject pending overlay promises. Using this in production
   * would cause callers awaiting overlay results to hang indefinitely. @internal
   */
  export function clearAllOverlays(): void;
  /**
   * Updates the content of a popover overlay and notifies subscribers.
   *
   * @param id The overlay id to update
   * @param content The new popover content
   * @returns True if the overlay was found and updated, false otherwise
   */
  export function updateOverlayContent(id: string, content: PopoverContent): boolean;
  /**
   * Replaces the items of an open context menu and notifies subscribers.
   *
   * @param id The overlay id to update
   * @param items The new menu items
   * @returns True if the overlay was found and is a context menu, false otherwise
   * @experimental This function is unstable and may change or disappear without notice
   */
  export function updateContextMenuItems(id: string, items: OverlayContextMenuItem[]): boolean;
  /**
   * Updates the mutable `filterText`/`selectedIndex` state of a command palette overlay and notifies
   * subscribers. `selectedIndex` is always clamped to `[0, itemCount - 1]` (or `0` when `itemCount`
   * is `0`) — both when moved by `selectedIndexDelta` and when left alone, since a `filterText`
   * change can shrink the filtered list out from under the previous index.
   *
   * @param id The overlay id to update
   * @param patch `filterText` replaces the stored filter text (omit to leave it unchanged; the empty
   *   string is normalized to undefined so the entry never stores `''`); `selectedIndex` sets the
   *   highlighted index ABSOLUTELY (the active palette mirrors cmdk's arrow-key highlight this way —
   *   it knows the resulting index, not a delta); `selectedIndexDelta` moves the current index by
   *   this many items; both clamp; `itemCount` is the length of the filtered item list used to clamp
   *   `selectedIndex`
   * @returns True if the overlay was found and updated, false otherwise
   */
  export function updateCommandPaletteState(
    id: string,
    patch: {
      filterText?: string;
      selectedIndex?: number;
      selectedIndexDelta?: number;
      itemCount: number;
    },
  ): boolean;
}
declare module 'renderer/services/overlays/overlay-focus-return.util' {
  /**
   * Marks an overlay's coming close as one that returns focus to the opener, provided focus is inside
   * the overlay's own content when the overlay settles. Call it right before resolving the overlay.
   *
   * @param overlayId Id of the overlay about to close
   * @experimental This function is unstable and may change or disappear without notice
   */
  export function markOverlayFocusReturnIfFocusInside(overlayId: string): void;
  /**
   * Clears every mark. For tests, so one test's mark cannot reach the next.
   *
   * @experimental This function is unstable and may change or disappear without notice
   * @internal
   */
  export function resetOverlayFocusReturnMarks(): void;
  /**
   * Reads and clears an overlay's mark set by {@link markOverlayFocusReturnIfFocusInside}.
   *
   * @param overlayId Id of the overlay that is settling
   * @returns Whether the overlay was marked
   * @experimental This function is unstable and may change or disappear without notice
   */
  export function takeOverlayFocusReturnMark(overlayId: string): boolean;
}
declare module 'renderer/components/overlays/overlay-context-menu-localization.util' {
  import { LanguageStrings, LocalizeKey } from 'platform-bible-utils';
  import type { OverlayContextMenuItem } from 'renderer/components/overlays/overlay-context-menu.component';
  /**
   * Recursively collects every LocalizeKey label in a tree of context menu items.
   *
   * Shared rather than owned by the overlay context menu because the tab menu renders the same item
   * union through its own ContextMenu primitives, and both have to resolve their labels before
   * rendering them — a contributed menu can arrive carrying raw keys.
   *
   * @param items Context menu items to walk, submenus included
   * @returns Every LocalizeKey found, in the order encountered
   * @experimental This function is unstable and may change or disappear without notice
   */
  export function collectContextMenuKeys(items: OverlayContextMenuItem[]): LocalizeKey[];
  /**
   * Recursively resolves LocalizeKey labels in context menu items using localized strings.
   *
   * Used as a pair with {@link collectContextMenuKeys}: collect the keys, resolve them through
   * `useLocalizedStrings`, then map the items through this. A label with no resolution is left as it
   * is, so a missing string shows the key rather than nothing.
   *
   * @param items Context menu items to resolve, submenus included
   * @param localizedStrings Resolved strings, keyed by LocalizeKey
   * @returns The items with their labels resolved
   * @experimental This function is unstable and may change or disappear without notice
   */
  export function localizeContextMenuItems(
    items: OverlayContextMenuItem[],
    localizedStrings: LanguageStrings,
  ): OverlayContextMenuItem[];
}
declare module 'renderer/components/overlays/overlay-context-menu.component' {
  import { OverlayEntry } from 'renderer/services/overlays/overlay.service-model';
  import { LocalizeKey } from 'platform-bible-utils';
  /** Alias for platform icon names. Currently any string; may become a branded type in the future. */
  type PlatformIconName = string;
  /**
   * A single item in an overlay context menu. Discriminated union on `type`:
   *
   * - `'item'` — A clickable menu item that returns its `id` when selected.
   * - `'separator'` — A visual divider between groups of items.
   * - `'submenu'` — A nested menu that expands on hover to show child `items`.
   */
  export type OverlayContextMenuItem =
    | {
        type: 'item';
        id: string;
        label: string | LocalizeKey;
        /**
         * Name of a curated icon drawn before the label. Wins over `iconPath` when it names a known
         * icon.
         *
         * @experimental This field is unstable and may change or disappear without notice
         */
        iconName?: PlatformIconName;
        /**
         * URL of an image drawn before the label, used when `iconName` is absent or not a known icon.
         *
         * @experimental This field is unstable and may change or disappear without notice
         */
        iconPath?: string;
        shortcut?: string;
        disabled?: boolean;
      }
    | {
        type: 'separator';
      }
    | {
        type: 'submenu';
        /**
         * Id of the contributed menu item this submenu was built from, when it came from a
         * contribution. Lets a consumer recognize a particular submenu — for one whose contents are
         * only known at the moment the menu opens, for instance — without matching on its label.
         *
         * @experimental This field is unstable and may change or disappear without notice
         */
        id?: string;
        label: string | LocalizeKey;
        items: OverlayContextMenuItem[];
      };
  /** Result returned when the user selects an item from the context menu */
  export type OverlayContextMenuResult = {
    itemId: string;
  };
  /** Props for the presentational OverlayContextMenuPresentational component */
  export type OverlayContextMenuPresentationalProps = {
    /** Menu items to display */
    items: OverlayContextMenuItem[];
    /** Document-relative position for the menu */
    position: {
      x: number;
      y: number;
    };
    /** Called when the user selects a menu item */
    onSelect: (result: OverlayContextMenuResult) => void;
    /** Called when the menu is dismissed without a selection */
    onDismiss: () => void;
    /**
     * Called when the user presses Escape in the menu or one of its submenus, just before
     * {@link onDismiss}. Lets the owner tell an Escape close apart from a click away.
     *
     * @experimental This property is unstable and may change or disappear without notice
     */
    onEscape?: () => void;
    /**
     * Id of the overlay this renders, written to the content as `data-overlay-id` so the overlay
     * service can tell whether focus is inside this overlay's own content rather than another's.
     *
     * @experimental This property is unstable and may change or disappear without notice
     */
    overlayId?: string;
  };
  /**
   * Pure presentational context menu component. Renders a context menu at a fixed position using
   * Radix DropdownMenu. Supports items, separators, and submenus.
   *
   * This component has no dependency on the overlay store or localization hooks. Use it directly in
   * tests and Storybook stories. For production rendering via the overlay service, use
   * {@link OverlayContextMenu} instead — it handles LocalizeKey resolution and store lifecycle.
   */
  export function OverlayContextMenuPresentational({
    items,
    position,
    onSelect,
    onDismiss,
    onEscape,
    overlayId,
  }: OverlayContextMenuPresentationalProps): import('react/jsx-runtime').JSX.Element;
  type OverlayContextMenuProps = {
    overlay: Extract<
      OverlayEntry,
      {
        type: 'contextMenu';
      }
    >;
  };
  /**
   * Production context menu component. Resolves LocalizeKey values in menu items via
   * `useLocalizedStrings`, manages overlay lifecycle (removing from store and resolving the promise),
   * and delegates rendering to {@link OverlayContextMenuPresentational}.
   *
   * This is the component rendered by `OverlayHost`. Do not use it directly in tests or Storybook —
   * use {@link OverlayContextMenuPresentational} instead, which accepts plain props without requiring
   * an `OverlayEntry`.
   */
  export function OverlayContextMenu({
    overlay,
  }: OverlayContextMenuProps): import('react/jsx-runtime').JSX.Element;
}
declare module 'renderer/services/overlays/overlay.service-model' {
  /**
   * Type definitions for the overlay service, a renderer-only service that manages overlays (context
   * menus, popovers, command palettes) rendered in the renderer's top-level document outside iframe
   * boundaries. Extensions running in sandboxed WebView iframes cannot render UI above other content,
   * so this service provides a way for them to request overlays that the renderer hosts on their
   * behalf.
   */
  import {
    ContextKeyValue,
    Localized,
    LocalizeKey,
    MenuItemContainingCommand,
    MultiColumnMenu,
    PaletteItem,
    PlatformError,
  } from 'platform-bible-utils';
  import type { PaletteKeyForwarding } from 'platform-bible-utils/experimental';
  import type {
    PaletteFilterMode,
    TabMenuOverlayOptions,
    TabMenuTriggerRect,
  } from 'platform-bible-react/experimental';
  import type { ReactElement } from 'react';
  import type { OverlayContextMenuItem } from 'renderer/components/overlays/overlay-context-menu.component';
  /**
   * An action button displayed at the bottom of a `'card'`-type popover. When clicked, the popover
   * resolves with this action's `id` via {@link IOverlayService.onPopoverDismissed}.
   */
  export type PopoverAction = {
    /** Unique identifier returned when this action is clicked */
    id: string;
    /** Button label text */
    label: string | LocalizeKey;
    /** Visual style variant. Defaults to `'default'`. */
    variant?: 'default' | 'destructive' | 'secondary';
  };
  /**
   * The content to display inside a popover. Discriminated union on `type`:
   *
   * - `'text'` — Simple text with an optional title and a plain-text body.
   * - `'markdown'` — Markdown content rendered via `markdown-to-jsx`. Handles its own title via `#`
   *   headings. Replaces the former `list`, `description`, and `richText` types.
   * - `'card'` — A card with title, body text, and one or more {@link PopoverAction} buttons.
   */
  export type PopoverContent =
    | {
        type: 'text';
        /** Optional heading displayed above the body */
        title?: string | LocalizeKey;
        /** Plain-text body content */
        body: string | LocalizeKey;
      }
    | {
        type: 'markdown';
        /** Markdown content. Rendered via markdown-to-jsx. Use `#` headings for titles. */
        markdown: string | LocalizeKey;
      }
    | {
        type: 'card';
        /** Optional heading displayed at the top of the card */
        title?: string | LocalizeKey;
        /** Card body text */
        body: string | LocalizeKey;
        /** Action buttons displayed at the bottom of the card */
        actions: PopoverAction[];
      };
  /**
   * Request payload for {@link IOverlayService.showPopover}. Describes where to anchor the popover,
   * what content to display, and behavioral options.
   */
  export interface PopoverRequest {
    /**
     * Anchor rectangle in pixels relative to the requesting WebView's iframe origin. The popover is
     * positioned adjacent to this rectangle on the specified `side`. If `width`/`height` are
     * provided, the popover aligns to the full rectangle; otherwise it anchors to the point `(x,
     * y)`.
     */
    anchor: {
      x: number;
      y: number;
      width?: number;
      height?: number;
    };
    /** Preferred side of the anchor to place the popover. Defaults to `'bottom'`. */
    side?: 'top' | 'bottom' | 'left' | 'right';
    /** The content to display inside the popover. Can be updated later via `updatePopover`. */
    content: PopoverContent;
    /** Whether clicking outside the popover dismisses it. Defaults to `true`. */
    dismissOnClickOutside?: boolean;
    /**
     * Automatically dismiss the popover after this many milliseconds. Useful for transient
     * notifications. If omitted, the popover stays open until explicitly dismissed. Must be
     * positive.
     */
    dismissAfterMs?: number;
    /** Maximum width of the popover in pixels. If omitted, uses a default max width. */
    maxWidth?: number;
    /**
     * Maximum height of the popover in pixels. Content taller than this scrolls inside the popover.
     * If omitted, uses a default max height.
     */
    maxHeight?: number;
    /** Whether to display an arrow pointing from the popover toward the anchor. Defaults to `true`. */
    showArrow?: boolean;
  }
  /**
   * A single item in a command palette. Items are displayed in a searchable, filterable list. The
   * user types to filter and selects one item.
   *
   * Extends the shared {@link PaletteItem} contract (id/label/description/badge/disabled/muted) with
   * the presentation extras only this overlay renders.
   */
  export type CommandPaletteItem = PaletteItem & {
    /** Optional icon displayed to the left of the label */
    icon?: string;
    /** Optional group key for visual sectioning with group headers */
    group?: string;
  };
  /**
   * A {@link CommandPaletteItem} text field that palette filtering may match against. See
   * {@link CommandPaletteRequest.searchFields}.
   */
  export type PaletteSearchField = 'label' | 'description' | 'badge';
  /** Request payload for {@link IOverlayService.showCommandPalette}. */
  export interface CommandPaletteRequest {
    /** The selectable items to display */
    items: CommandPaletteItem[];
    /**
     * Which item text fields the filter text matches against. Defaults to `['label', 'description',
     * 'badge']` — every text field the palette displays — which suits general command palettes (a
     * command is often found by a word from its description). Palettes whose label is the whole
     * identity opt into `['label']`: for marker palettes the label IS the marker code, and
     * description matching buried exact typed markers under description hits.
     *
     * Matching and ranking: label matches come first, ranked exact-first (see
     * {@link PaletteFilterMode}); items matching only on the OTHER searched fields follow in their
     * original order. Passive palettes prefix-match the label only regardless of this option (PT9
     * marker-dropdown semantics — the passive flavor exists for in-document marker typing).
     */
    searchFields?: readonly PaletteSearchField[];
    /**
     * When `true`, the palette matches by plain CONTAINMENT only (whole-phrase, then all-words),
     * never by cmdk's per-character fuzzy scoring. Defaults to `false`: an ordinary focused palette
     * fuzzy-matches, so `gcb` finds "Git: Create Branch".
     *
     * Set this when an exact, predictable match list matters more than forgiving lookup — marker
     * palettes do, because the rendered list participates in commit semantics (typing a marker and
     * pressing Space must agree byte-for-byte with what is displayed).
     *
     * Some palettes match host-side regardless of this option, because their filtered list is
     * resolved by the HOST — commits and forwarded keys are answered from it, so the host's filter
     * must agree exactly with what is on screen, and cmdk's scorer is not reimplemented host-side.
     * Which rule they get depends on the palette:
     *
     * - `passive`, or {@link CommandPaletteRequest.focusTarget} `'list'` — label PREFIX match, mirroring
     *   PT9's marker dropdown.
     * - {@link CommandPaletteRequest.keyForwarding} WITHOUT `'list'` focus — containment.
     */
    disableFuzzyMatching?: boolean;
    /**
     * Anchor position in pixels relative to the requesting WebView's iframe origin. The palette is
     * positioned adjacent to this point. If omitted, centers in the viewport.
     */
    anchor?: {
      x: number;
      y: number;
      width?: number;
      height?: number;
    };
    /** Preferred side of the anchor to place the palette. Defaults to 'bottom'. */
    side?: 'top' | 'bottom' | 'left' | 'right';
    /** Placeholder text for the search input */
    placeholder?: string | LocalizeKey;
    /** Maximum width in pixels. Defaults to 500. */
    maxWidth?: number;
    /** Maximum height in pixels. Defaults to 400. */
    maxHeight?: number;
    /** Whether clicking outside dismisses the palette. Defaults to true. */
    dismissOnClickOutside?: boolean;
    /**
     * When true, renders without a search input and without stealing focus from the requesting
     * WebView. Filter text and the highlighted selection are driven externally via
     * {@link IOverlayService.updateCommandPalette} and committed via
     * {@link IOverlayService.commitCommandPaletteSelection} instead of the palette's own search box
     * and keyboard handling. Defaults to false (the palette owns its own search input and focus, as
     * today).
     *
     * @remarks
     * Passive-palette filtering and commit resolution match the externally supplied filter text
     * case-insensitively against the PREFIX of each item's `label`: a leading `+` in the filter is
     * stripped first (so `"+w"` matches the same items as `"w"`), and an empty or omitted filter
     * shows every item. `LocalizeKey` labels are resolved to localized text when the palette is
     * shown, so matching always runs against the same label text the palette displays.
     */
    passive?: boolean;
    /**
     * Which element inside the palette takes keyboard focus when it opens. Defaults to `'input'` —
     * the palette's search box, which owns the query and the arrow-key highlight itself.
     *
     * `'list'` focuses the palette's result list instead and renders the search box read-only,
     * showing the host-driven {@link IOverlayService.updateCommandPalette} filter text exactly as
     * {@link CommandPaletteRequest.passive} does. The requester keeps ownership of every key semantic:
     * EVERY keydown the palette receives is handed to {@link PaletteKeyForwarding.onKey}, not only the
     * keys named in {@link PaletteKeyForwarding.keys}, so one table decides what each key means.
     *
     * It also changes how the list MATCHES, for the same reason `passive` does: the host resolves the
     * filtered list, so matching moves host-side and becomes a label PREFIX match rather than cmdk's
     * fuzzy scoring or containment. A consumer adopting `'list'` for the focus behavior alone gets
     * that change too.
     *
     * @remarks
     * Focusing something that cannot be edited is what keeps composed input out: an IME or a dead key
     * starts composing in any focused text box, no matter what the palette cancels, which would put
     * candidate text in the palette and — once a composition is under way — out of reach of per-key
     * rules. With focus on the list, no composition starts and a dead key arrives as an ordinary
     * keydown.
     *
     * Ignored when `passive` is true, which takes no focus at all.
     *
     * `'list'` REQUIRES {@link CommandPaletteRequest.keyForwarding} (unless `passive`), and a request
     * without it is rejected. A list-focused palette drives nothing itself: its filter renders
     * read-only and it handles no key but Escape, so with no requester answering for the keys there
     * is no way to type, navigate or commit.
     */
    focusTarget?: 'input' | 'list';
    /**
     * Keys the REQUESTING session claims while this palette is open, and where to send them.
     *
     * The palette and the session that opened it live in different documents, so whichever holds
     * focus is the only one that sees a keystroke. A palette that takes focus therefore silently
     * takes the session's keys with it: its commit semantics stop running, and a local default (e.g.
     * cmdk's own navigation) answers instead. Declaring the claimed keys closes that — the palette
     * forwards exactly those to {@link PaletteKeyForwarding.onKey} and acts on none of them itself.
     *
     * A focus-stealing (non-passive) palette is what makes this necessary; a passive one never takes
     * focus, so its requester already receives every key and forwarding is inert there. Requesters
     * still declare it for both, so one code path covers a palette that unexpectedly receives a key.
     * Omit it entirely and the palette behaves exactly as it did before forwarding existed.
     *
     * @remarks
     * The handler is called synchronously, in the palette's own document. This is a direct function
     * reference rather than serialized data: the overlay service is renderer-only and a requesting
     * WebView is a same-origin iframe sharing the renderer's `papi`, so no boundary is crossed. The
     * forwarded value is a plain `ForwardedPaletteKeyEvent` rather than a live DOM event, which keeps
     * it free of the requester's realm.
     */
    keyForwarding?: PaletteKeyForwarding;
  }
  /**
   * How `filterPaletteItems` (overlay-palette-filter.util.ts) matches filter text against items — one
   * mode per palette flavor:
   *
   * - `'passive'` — case-insensitive PREFIX match on `label` only, whatever
   *   {@link CommandPaletteRequest.searchFields} says. Passive palettes show bare marker codes (`f`,
   *   `fe`, `fig`) filtered by the marker prefix the user has typed into the document, mirroring
   *   PT9's marker dropdown (`MarkerDropdownControl.UpdateMarkerList`): a leading `+` in the filter
   *   text is stripped before matching, so `"+w"` matches the same items as `"w"`.
   * - `'active'` — case-insensitive CONTAINMENT match over the request's
   *   {@link CommandPaletteRequest.searchFields} (default: label, description, and badge). Label
   *   matches rank first, exact-first, so an exact marker match cannot be buried under items whose
   *   descriptions happen to contain the typed letter; marker palettes additionally opt into
   *   label-only matching.
   *
   * Label matches rank exact-first in both modes — see `filterPaletteItems`.
   *
   * Re-exported from `platform-bible-react`, the home of the `filterAndRankPaletteItems` that
   * `filterPaletteItems` delegates label matching to, so the mode this service accepts and the mode
   * that function implements cannot drift apart.
   */
  export type { PaletteFilterMode };
  /**
   * Re-exported from `platform-bible-react`, whose tab menu trigger builds these options, so what the
   * trigger sends and what {@link IOverlayService.showTabMenu} accepts cannot drift apart.
   */
  export type { TabMenuOverlayOptions, TabMenuTriggerRect };
  /**
   * Options of {@link IOverlayService.showContextMenu}
   *
   * @experimental This type is unstable and may change or disappear without notice
   */
  export type ShowContextMenuOptions = {
    /**
     * Where to draw the menu, relative to the requesting WebView's iframe
     *
     * @experimental This option is unstable and may change or disappear without notice
     */
    position?: {
      x: number;
      y: number;
    };
    /**
     * Whether the service runs the picked command. Defaults to `true`. With `false` the pick only
     * resolves the promise, so the caller decides what to do with it. A caller that runs the command
     * itself should note that an item whose command duplicates another visible item's command cannot
     * be told apart by the resolved value.
     *
     * @experimental This option is unstable and may change or disappear without notice
     */
    shouldRunCommand?: boolean;
    /**
     * Context keys for this request only, evaluated by the menu's `when` and `enabledWhen`
     * expressions as if they were shared context keys. A request key shadows a shared key of the same
     * name and is never written to the shared context key service. An entry the shared service would
     * refuse (a key name that is not a valid context key, or a value that is not a string, number or
     * boolean) is dropped with a warning in the log; the other entries still apply.
     *
     * @experimental This option is unstable and may change or disappear without notice
     */
    contextKeys?: Record<string, ContextKeyValue>;
  };
  /**
   *
   * Service for showing overlays (context menus, tab menus, popovers, command palettes) that render
   * outside iframe boundaries in the renderer's top-level document. Renderer-only service.
   *
   * Extensions in sandboxed WebView iframes cannot render UI above other content or outside their
   * iframe bounds. This service accepts overlay requests from WebViews, translates their
   * iframe-relative coordinates to document-level coordinates, and renders the overlay in the
   * renderer's React tree. Each method returns a promise that resolves when the user interacts with
   * the overlay or it is dismissed.
   *
   * Only one overlay of each type (context menu, tab menu, popover, command palette) can be active
   * per WebView at a time. Requesting a new overlay of the same type from the same WebView replaces
   * the previous one and rejects its promise with a PlatformError with code ABORTED.
   */
  export interface IOverlayService {
    /**
     * Shows a context menu from menu.json contributions registered for the given webViewType. Fetches
     * menu data, renders the menu, and runs the selected command unless `shouldRunCommand` is
     * `false`. Returns the picked command string, or undefined if dismissed.
     *
     * The menu is drawn at interface scale, whatever content zoom the requesting WebView's pane is
     * at.
     *
     * @param webViewType The webViewType to look up in the menu data service
     * @param webViewId The ID of the WebView requesting the context menu. Pass `globalThis.webViewId`
     *   from within a WebView iframe.
     * @param options Optional context including the position for the menu
     * @returns The command string that was picked (and run, unless `shouldRunCommand` is `false`), or
     *   `undefined` if dismissed
     * @throws PlatformError with code ABORTED if replaced by another context menu from the same
     *   WebView
     */
    showContextMenu(
      webViewType: string,
      webViewId: string,
      options?: ShowContextMenuOptions,
    ): Promise<string | undefined>;
    /**
     * Shows one of a WebView's tab toolbar menus over the whole window, so a narrow tab cannot cut it
     * or its submenus off. Laid out as the tab menu is in the WebView.
     *
     * Unlike {@link showContextMenu}, this runs no command: it settles with the item the user picked
     * and the WebView runs it, so a handler that acts inside the WebView (one that needs the click's
     * user activation, for the clipboard) still can. Focus is back in the WebView by the time it
     * settles with a pick.
     *
     * In a WebView, pass `TabToolbar` or `TabFloatingMenu` an `openMenuInOverlay` of `(menu, options)
     * => papi.overlays.showTabMenu(menu, webViewId, options)` rather than calling it yourself.
     *
     * The menu shows the data it was opened with: changes to the menu while it is open (an item's
     * enabled or checked state, for example) appear the next time it opens.
     *
     * The menu is drawn at interface scale, whatever content zoom the requesting WebView's pane is
     * at.
     *
     * @param menu The localized menu to show, as the WebView would show it
     * @param webViewId The ID of the WebView requesting the menu. Pass `globalThis.webViewId` from
     *   within a WebView iframe.
     * @param options Where the menu's trigger is (`anchor`, in pixels relative to the WebView's
     *   iframe; the menu opens below it, aligned with its start edge), and whether it was opened from
     *   the keyboard (`focusFirstItem`, so the menu opens with its first item focused).
     * @returns The item the user picked, or `undefined` if the menu closed without a pick
     * @throws PlatformError with code FAILED_PRECONDITION if the requesting WebView is not visible
     * @throws PlatformError with code RESOURCE_EXHAUSTED if a duplicate request arrives within the
     *   debounce cooldown
     * @throws PlatformError with code INVALID_ARGUMENT if the menu is empty or too large
     * @throws PlatformError with code ABORTED if replaced by another tab menu from the same WebView
     * @experimental This method is unstable and may change or disappear without notice
     */
    showTabMenu(
      menu: Localized<MultiColumnMenu>,
      webViewId: string,
      options: TabMenuOverlayOptions,
    ): Promise<Localized<MenuItemContainingCommand> | undefined>;
    /**
     * Shows a popover anchored to the specified position. Unlike context menus and modals, popovers
     * return immediately with an overlay ID rather than waiting for dismissal. Use
     * {@link onPopoverDismissed} to await the result, {@link updatePopover} to change content, and
     * {@link dismissPopover} to close it programmatically.
     *
     * The popover is drawn at interface scale, whatever content zoom the requesting WebView's pane is
     * at.
     *
     * @param request The popover anchor, content, and behavioral options
     * @param webViewId The ID of the WebView requesting the popover. Pass `globalThis.webViewId` from
     *   within a WebView iframe.
     * @returns The overlay ID string, usable with other popover methods
     * @throws PlatformError with code RESOURCE_EXHAUSTED if a duplicate request arrives within the
     *   debounce cooldown
     * @throws PlatformError with code INVALID_ARGUMENT if the request is invalid
     * @throws PlatformError with code ABORTED if replaced by another popover from the same WebView
     */
    showPopover(request: PopoverRequest, webViewId: string): Promise<string>;
    /**
     * Replaces the content of an existing popover without closing and reopening it. Useful for
     * updating status messages or showing loading progress.
     *
     * @param overlayId The overlay ID returned by {@link showPopover}
     * @param content The new content to display
     * @throws {Error} If no popover with the given ID exists
     */
    updatePopover(overlayId: string, content: PopoverContent): Promise<void>;
    /**
     * Programmatically dismisses a popover, resolving its {@link onPopoverDismissed} promise with
     * `undefined`. No-op if the popover has already been dismissed or does not exist.
     *
     * @param overlayId The overlay ID returned by {@link showPopover}
     */
    dismissPopover(overlayId: string): Promise<void>;
    /**
     * Returns a promise that resolves when the specified popover is dismissed. Resolves with the
     * {@link PopoverAction} `id` if the user clicked an action button, or `undefined` if the popover
     * was dismissed by clicking outside, calling {@link dismissPopover}, or via auto-dismiss timer.
     * Resolves immediately with `undefined` if the overlay ID is not found (already dismissed).
     *
     * @param overlayId The overlay ID returned by {@link showPopover}
     * @returns The action ID that triggered dismissal, or `undefined`
     * @throws PlatformError with code ABORTED if the popover was replaced by a new one from the same
     *   WebView
     */
    onPopoverDismissed(overlayId: string): Promise<string | undefined>;
    /**
     * Shows a command palette with searchable/filterable items. Returns a promise that resolves with
     * the selected item's `id`, or `undefined` if dismissed.
     *
     * `LocalizeKey` item text (`label`/`description`/`badge`) is resolved to localized strings when
     * the palette is shown, so all filtering — the palette's own search box and text forwarded via
     * {@link updateCommandPalette} — matches against the text the user actually sees.
     *
     * The palette is drawn at interface scale, whatever content zoom the requesting WebView's pane is
     * at.
     *
     * @param request The items, optional anchor position, and display options
     * @param webViewId The ID of the WebView requesting the command palette
     * @returns The selected item's ID, or `undefined` if dismissed
     * @throws PlatformError with code INVALID_ARGUMENT if the request is invalid
     * @throws PlatformError with code ABORTED if replaced by another command palette from the same
     *   WebView
     */
    showCommandPalette(
      request: CommandPaletteRequest,
      webViewId: string,
    ): Promise<string | undefined>;
    /**
     * Updates the filter text and/or moves the highlighted selection of the active command palette
     * for the given WebView. No-op if no command palette is active for that WebView.
     *
     * Unlike the popover family above (keyed by the overlay ID returned from `showPopover`), the
     * command palette mutators are keyed by `webViewId` instead. The service enforces one command
     * palette per WebView at a time (see this interface's class docs), so the requesting WebView's
     * own ID is a sufficient handle — passive-mode callers drive the palette without ever seeing an
     * overlay ID.
     *
     * @param webViewId The ID of the WebView whose command palette should be updated
     * @param update `filterText` and/or `moveSelection` (clamped to the filtered list's bounds).
     *   `filterText` drives passive palettes' list directly and, for ACTIVE palettes, the
     *   (controlled) search input — callers forward keystrokes this way when the cross-frame focus
     *   handoff loses and the user's typing lands in their WebView instead of the palette.
     */
    updateCommandPalette(
      webViewId: string,
      update: {
        filterText?: string;
        moveSelection?: number;
      },
    ): Promise<void>;
    /**
     * Commits the currently highlighted item of the active command palette for the given WebView,
     * resolving its `showCommandPalette` promise with that item's `id` (mirrors how a click on a
     * command palette item resolves the promise). If the highlighted item is `disabled`, moves
     * forward to the next enabled item in the filtered list; if none are enabled, no-ops. No-op if no
     * command palette is active for that WebView.
     *
     * Keyed by `webViewId` for the same reason as {@link updateCommandPalette}.
     *
     * @param webViewId The ID of the WebView whose command palette selection should be committed
     */
    commitCommandPaletteSelection(webViewId: string): Promise<void>;
    /**
     * Dismisses the active command palette for the given WebView, resolving its `showCommandPalette`
     * promise with `undefined`. Works for both active and passive palettes. No-op if no command
     * palette is active for that WebView.
     *
     * Keyed by `webViewId` for the same reason as {@link updateCommandPalette}.
     *
     * @param webViewId The ID of the WebView whose command palette should be dismissed
     */
    dismissCommandPalette(webViewId: string): Promise<void>;
    /**
     * Dismisses the open context menu for the given WebView, resolving its `showContextMenu` promise
     * with `undefined`; no command runs. It also cancels a context menu of that WebView that is still
     * being prepared, so that menu never opens. No-op if the WebView has no context menu open or
     * being prepared.
     *
     * Keyed by `webViewId` for the same reason as {@link updateCommandPalette}.
     *
     * @param webViewId The ID of the WebView whose context menu should be dismissed
     * @experimental This method is unstable and may change or disappear without notice
     */
    dismissContextMenu(webViewId: string): Promise<void>;
  }
  /**
   * Internal representation of an active overlay stored in the overlay store. Each entry holds the
   * data needed to render the overlay plus `resolve`/`reject` callbacks that settle the promise
   * returned to the caller of the service method.
   *
   * Discriminated union on `type`:
   *
   * - `'contextMenu'` — An active context menu with translated position and menu items.
   * - `'tabMenu'` — An active tab menu with its menu data and the translated trigger rectangle.
   * - `'modalDialog'` — An active modal dialog with its type-specific options.
   * - `'popover'` — An active popover with mutable `content` (updatable via `updatePopover`).
   * - `'commandPalette'` — An active command palette with searchable/filterable items.
   *
   * UI components read entries from the overlay store to render overlays, then call `resolve` or
   * `reject` when the user interacts with or dismisses them.
   */
  export type OverlayEntry =
    | {
        type: 'contextMenu';
        /** Unique overlay identifier generated by the service */
        id: string;
        /** The WebView that requested this overlay. Used to enforce one-per-type-per-WebView. */
        webViewId: string;
        /** Menu items to render */
        items: OverlayContextMenuItem[];
        /**
         * Keys for every item the menu can show, collected from the unevaluated menu so that an item
         * that appears while the menu is open already has its label localized.
         *
         * @experimental This field is unstable and may change or disappear without notice
         */
        localizeKeys?: LocalizeKey[];
        /** Document-relative position (already translated from iframe coordinates and clamped) */
        position: {
          x: number;
          y: number;
        };
        /** Settles the caller's promise with the selected command string, or `undefined` if dismissed */
        resolve: (result: string | undefined) => void;
        /** Rejects the caller's promise (e.g., with a PlatformError with code ABORTED) */
        reject: (error: PlatformError) => void;
      }
    | {
        type: 'tabMenu';
        /** Unique overlay identifier generated by the service */
        id: string;
        /** The WebView that requested this overlay. Used to enforce one-per-type-per-WebView. */
        webViewId: string;
        /** The localized menu to render */
        menu: Localized<MultiColumnMenu>;
        /** The trigger's rectangle in the document (translated from iframe coordinates) */
        anchor: TabMenuTriggerRect;
        /** Whether the menu opens with its first item focused, because the keyboard opened it */
        focusFirstItem: boolean;
        /** Settles the caller's promise with the picked item, or `undefined` if dismissed */
        resolve: (item: Localized<MenuItemContainingCommand> | undefined) => void;
        /** Rejects the caller's promise (e.g., with a PlatformError with code ABORTED) */
        reject: (error: PlatformError) => void;
      }
    | {
        type: 'modalDialog';
        /** Unique overlay identifier generated by the service */
        id: string;
        /** The WebView that requested this overlay. Used to enforce one-per-type-per-WebView. */
        webViewId: string;
        /** The dialog React component to render inside the modal shell */
        Component: (props: Record<string, unknown>) => ReactElement;
        /** Pre-built props for the component (DialogProps + dialog options, already localized) */
        props: Record<string, unknown>;
        /**
         * Settles the caller's promise with the dialog result. Typed as `unknown` because the generic
         * return type is not preserved in the store entry.
         */
        resolve: (result: unknown) => void;
        /** Rejects the caller's promise (e.g., with a PlatformError with code ABORTED) */
        reject: (error: PlatformError) => void;
      }
    | {
        type: 'popover';
        /** Unique overlay identifier generated by the service */
        id: string;
        /** The WebView that requested this overlay. Used to enforce one-per-type-per-WebView. */
        webViewId: string;
        /** The original request, retained for reference (e.g., `dismissAfterMs`, `side`) */
        request: PopoverRequest;
        /** Current popover content. Mutable — updated in place by `updateOverlayContent`. */
        content: PopoverContent;
        /** Document-relative position (already translated from iframe coordinates and clamped) */
        position: {
          x: number;
          y: number;
        };
        /**
         * Settles the popover's internal promise and the `onPopoverDismissed` promise. Called with
         * the {@link PopoverAction} `id` if the user clicked an action, or `undefined` if dismissed.
         */
        resolve: (actionId: string | undefined) => void;
        /** Rejects the caller's promise (e.g., with a PlatformError with code ABORTED) */
        reject: (error: PlatformError) => void;
      }
    | {
        type: 'commandPalette';
        /** Unique overlay identifier generated by the service */
        id: string;
        /** The WebView that requested this overlay */
        webViewId: string;
        /** The original request */
        request: CommandPaletteRequest;
        /**
         * Items to render, with any `LocalizeKey` `label`/`description`/`badge` text already resolved
         * to localized strings at show time — filtering, commit resolution, and rendering all read
         * from here so they always agree on each item's text.
         */
        items: CommandPaletteItem[];
        /**
         * Current filter text. Mutable — updated in place by `updateCommandPalette` for BOTH passive
         * and active palettes: a passive palette's list is driven by this filter text directly, while
         * an active palette uses it to drive its controlled cmdk input from forwarded keystrokes.
         * Undefined when unset or cleared — never the empty string (the store normalizes `''` to
         * undefined).
         */
        filterText?: string;
        /**
         * Index of the highlighted item within `filterPaletteItems(items, filterText)`. Mutable —
         * updated in place by `updateCommandPalette`'s `moveSelection`, clamped to the filtered
         * list's bounds. Defaults to 0 at creation.
         */
        selectedIndex: number;
        /** Document-relative position (translated + clamped), or undefined for centered */
        position?: {
          x: number;
          y: number;
        };
        /** Settles the caller's promise with the selected item ID, or undefined if dismissed */
        resolve: (selectedId: string | undefined) => void;
        /** Rejects the caller's promise (e.g., with a PlatformError with code ABORTED) */
        reject: (error: PlatformError) => void;
      };
  /**
   * Maps each overlay type to the type its resolve callback accepts. Used by
   * {@link resolveAndRemoveOverlay} to provide compile-time type safety on the result parameter.
   */
  export type OverlayResolveType = {
    contextMenu: string | undefined;
    tabMenu: Localized<MenuItemContainingCommand> | undefined;
    modalDialog: unknown;
    popover: string | undefined;
    commandPalette: string | undefined;
  };
}
declare module 'shared/services/app.service-model' {
  /**
   * Information about the app that is currently running.
   *
   * All of the information in this object is static and is determined at build time. It will not
   * change throughout the lifetime of the app or across runs of the same build.
   */
  export type AppInfo = Readonly<{
    /**
     * Programmatic name of the application
     *
     * @example `platform-bible`.
     *
     * Note: this is an identifier for the application, not this application's executable file name
     */
    name: string;
    /**
     * Version of the app. This is in [semver](https://semver.org/) format.
     *
     * @example `0.3.0`
     *
     * @example `1.2.3-ordered.info.here+additional.unordered.info.here123`
     */
    version: string;
    /**
     * URI scheme that this application handles. Navigating to a URI with this scheme will open this
     * application. This application will handle the URI as it sees fit. For example, the URI may be
     * handled by an extension - see {@link ElevatedPrivileges.handleUri } for more information.
     *
     * This is the same as {@link AppInfo.name}.
     */
    uriScheme: string;
  }>;
  export type MarketingInfo = Readonly<{
    marketingVersion: string;
    marketingVersionMoniker: string;
  }>;
  /**
   *
   * Provides information about this app like name and version.
   */
  export interface IAppService {
    /** Retrieve information about the application that is currently running like name and version. */
    getAppInfo(): Promise<AppInfo>;
    getMarketingInfo(): Promise<MarketingInfo>;
  }
  export const appServiceNetworkObjectName = 'AppService';
}
declare module 'shared/services/database.service-model' {
  export const databaseServiceNetworkObjectName = 'DatabaseService';
  export const databaseServiceObjectToProxy: Readonly<{}>;
  /**
   * Options for opening a SQLite database connection. These options are passed to the SQLite `open`
   * method.
   *
   * See more information about these options in [the SQLite
   * documentation](https://www.sqlite.org/c3ref/open.html)
   */
  export interface OpenDatabaseOptions {
    /**
     * Whether the database connection should be read-only and prevent writing. Defaults to `false`
     * for non-extension asset files. However, extension asset files are always read-only and cannot
     * be edited.
     */
    readOnly?: boolean;
    /**
     * Whether the database should only allow one database connection to access it at one time.
     * Defaults to `false`.
     *
     * See more information about this option in [the SQLite
     * documentation](https://www.sqlite.org/c3ref/open.html)
     *
     * @deprecated 10 March 2026 - All SQLite calls are now executed sequentially in a single worker
     *   thread, which provides mutual exclusion semantics regardless of this flag.
     */
    fullMutex?: boolean;
  }
  /** A value that can be bound to a SQLite query parameter or returned from a query. */
  export type SqlValue = undefined | null | number | string;
  /** A record of named SQL parameters for a SQLite query. */
  export type NamedSqlParameters = Record<string, SqlValue>;
  /**
   * A record of SQL output values for each column for a single row output from a SQLite query. The
   * keys of the object are the column names, and the values are the corresponding SQL values in this
   * row.
   */
  export type SqlOutputRow = Record<string, SqlValue>;
  /**
   * Information about the result of a query execution. This is the result of a query that modifies
   * the database such as `INSERT`, `UPDATE`, `DELETE`, and some `PRAGMA` queries.
   */
  export interface RunResult {
    /** The last row id that was inserted by the query. This is only available for `INSERT` queries. */
    lastId: number;
    /**
     * The number of rows that were changed or deleted by `UPDATE` or `DELETE` queries. This does not
     * include inserted rows
     */
    changes: number;
  }
  /**
   *
   * Service that allows to interact with SQLite databases. You can create an instance of a SQLite
   * database connection using `openDatabase`, and then run queries on it using `run` or `select`. You
   * can also attach and detach databases to the current database connection instance using
   * `attachDatabase` and `detachDatabase`.
   *
   * [A database connection](https://www.sqlite.org/c3ref/open.html) is an instance of SQLite pointed
   * to a database file. There may be multiple instances of database connections pointing to the same
   * file, and one instance of a database connection may have additional database files attached to
   * it.
   *
   * Make sure to call `closeDatabase` on any database connection you open with `openDatabase` to
   * avoid memory leaks.
   */
  export type IDatabaseService = {
    /**
     * Open a database file into a new database connection instance. Only those who have the returned
     * `nonce` can access this database connection, so only share it with those you trust.
     *
     * WARNING: You must call `closeDatabase` on any database you open with this method. If you do
     * not, you will leak memory, and indeterminate behavior may occur. Read more from [SQLite
     * documentation](https://www.sqlite.org/c3ref/close.html)
     *
     * @param extensionFileUri - The file URL of the SQLite database. This can only be an extension
     *   asset URI like `papi-extension://<extension-name>/assets/<path-to-asset>`.
     * @param options - Options for opening the database
     * @returns A nonce that must be used to access this newly opened database connection with other
     *   methods.
     */
    openDatabase(extensionFileUri: string, options?: OpenDatabaseOptions): Promise<string>;
    /**
     * Close an instance of a database connection.
     *
     * WARNING: You must call this method to close every instance of a database connection you open
     * with `openDatabase`.
     *
     * @param databaseNonce - The nonce of the database connection to close. You get this nonce from
     *   `openDatabase`.
     */
    closeDatabase(databaseNonce: string): Promise<void>;
    /**
     * Attach a database file to an existing open database connection instance.
     *
     * Runs the SQLite [`ATTACH DATABASE`](https://sqlite.org/lang_attach.html) command on the
     * database connection associated with the provided nonce.
     *
     * WARNING: Each database connection instance can have at most 10 attached databases.
     *
     * @param databaseNonce - The nonce of the database connection to attach to. You get this nonce
     *   from `openDatabase`.
     * @param extensionFileUri - The file URI of the SQLite database to attach. This can only be an
     *   extension asset URI like `papi-extension://<extension-name>/assets/<path-to-asset>`.
     * @param schemaName - The schema name to associate with the attached database. Must start with a
     *   letter or underscore and contain only letters, digits, and underscores
     *   (`[a-zA-Z_][a-zA-Z0-9_]*`). SQLite reserved words (e.g. `main`, `temp`) are not allowed.
     * @returns A promise that resolves when the database file is successfully attached.
     */
    attachDatabase(
      databaseNonce: string,
      extensionFileUri: string,
      schemaName: string,
    ): Promise<void>;
    /**
     * Detach a database file from an existing open database connection instance.
     *
     * Runs the SQLite [`DETACH DATABASE`](https://sqlite.org/lang_detach.html) command on the
     * database associated with the provided nonce.
     *
     * @param databaseNonce - The nonce of the database connection to detach from. You get this nonce
     *   from `openDatabase`.
     * @param schemaName - The schema name of the attached database to detach. Must start with a
     *   letter or underscore and contain only letters, digits, and underscores
     *   (`[a-zA-Z_][a-zA-Z0-9_]*`). SQLite reserved words (e.g. `main`, `temp`) are not allowed.
     * @returns A promise that resolves when the database file is successfully detached.
     */
    detachDatabase(databaseNonce: string, schemaName: string): Promise<void>;
    /**
     *
     * Execute a query on a specific database connection instance and receive some information about
     * changes you made.
     *
     * This method is used for queries that modify the database such as `INSERT`, `UPDATE`, `DELETE`,
     * and some `PRAGMA` queries. For queries that return data like `SELECT`, use `select`.
     *
     * @example Using anonymous parameters:
     *
     * ```ts
     * const { lastId, changes } = await databaseService.run(
     *   databaseNonce,
     *   'INSERT INTO users (name, age) VALUES (?, ?)',
     *   'John Doe',
     *   30,
     * );
     * ```
     *
     * @example Using named parameters:
     *
     * ```ts
     * const { lastId, changes } = await databaseService.run(
     *   databaseNonce,
     *   'INSERT INTO users (name, age) VALUES ($name, $age)',
     *   { $name: 'John Doe', $age: 30 },
     * );
     * ```
     *
     * @param databaseNonce - The nonce of the database connection to query. You get this nonce from
     *   `openDatabase`.
     * @param query - The SQL query to execute.
     * @param namedParameters - An optional object whose keys match named parameters in the query
     *   (e.g. `$id`) and whose values are the argument values you would like to pass into the
     *   corresponding named parameters. Parameters are not allowed to be used for table or column
     *   names. See [`SQLite`'s documentation on binding values
     *   parameters](https://www.sqlite.org/c3ref/bind_blob.html) for more information about various
     *   ways to pass in arguments.
     * @param anonymousParameters - Zero or more argument values to bind to `?` positional parameters.
     * @returns A promise that resolves to the result of the query execution.
     */
    run(
      databaseNonce: string,
      query: string,
      ...anonymousParameters: SqlValue[]
    ): Promise<RunResult>;
    /**
     *
     * Execute a query on a specific database connection instance and receive some information about
     * changes you made.
     *
     * This method is used for queries that modify the database such as `INSERT`, `UPDATE`, `DELETE`,
     * and some `PRAGMA` queries. For queries that return data like `SELECT`, use `select`.
     *
     * @example Using anonymous parameters:
     *
     * ```ts
     * const { lastId, changes } = await databaseService.run(
     *   databaseNonce,
     *   'INSERT INTO users (name, age) VALUES (?, ?)',
     *   'John Doe',
     *   30,
     * );
     * ```
     *
     * @example Using named parameters:
     *
     * ```ts
     * const { lastId, changes } = await databaseService.run(
     *   databaseNonce,
     *   'INSERT INTO users (name, age) VALUES ($name, $age)',
     *   { $name: 'John Doe', $age: 30 },
     * );
     * ```
     *
     * @param databaseNonce - The nonce of the database connection to query. You get this nonce from
     *   `openDatabase`.
     * @param query - The SQL query to execute.
     * @param namedParameters - An optional object whose keys match named parameters in the query
     *   (e.g. `$id`) and whose values are the argument values you would like to pass into the
     *   corresponding named parameters. Parameters are not allowed to be used for table or column
     *   names. See [`SQLite`'s documentation on binding values
     *   parameters](https://www.sqlite.org/c3ref/bind_blob.html) for more information about various
     *   ways to pass in arguments.
     * @param anonymousParameters - Zero or more argument values to bind to `?` positional parameters.
     * @returns A promise that resolves to the result of the query execution.
     */
    run(
      databaseNonce: string,
      query: string,
      namedParameters: NamedSqlParameters,
      ...anonymousParameters: SqlValue[]
    ): Promise<RunResult>;
    /**
     *
     * Execute a query on a specific database connection instance and receive all rows returned from
     * the query.
     *
     * This method is used for queries that return data like `SELECT` and some `PRAGMA` queries. For
     * queries that modify the database such as `INSERT`, `UPDATE`, and `DELETE`, use `run`.
     *
     * Note: This method is not only for `SELECT` queries but is for any queries that return data. It
     * is named `select` for ease of association.
     *
     * @example Using anonymous parameters:
     *
     * ```ts
     * const rows = await databaseService.select(
     *   databaseNonce,
     *   'SELECT name, age FROM users WHERE age > ?',
     *   18,
     * );
     * // rows is of type SqlOutputRow[], where each row has the shape { name: string, age: number }
     * ```
     *
     * @example Using named parameters:
     *
     * ```ts
     * const rows = await databaseService.select(
     *   databaseNonce,
     *   'SELECT name, age FROM users WHERE age > $minAge',
     *   { $minAge: 18 },
     * );
     * // rows is of type SqlOutputRow[], where each row has the shape { name: string, age: number }
     * ```
     *
     * @param databaseNonce - The nonce of the database connection to query. You get this nonce from
     *   `openDatabase`.
     * @param query - The SQL query to execute.
     * @param namedParameters - An optional object whose keys match named parameters in the query
     *   (e.g. `$id`) and whose values are the argument values you would like to pass into the
     *   corresponding named parameters. Parameters are not allowed to be used for table or column
     *   names. See [`SQLite`'s documentation on binding values
     *   parameters](https://www.sqlite.org/c3ref/bind_blob.html) for more information about various
     *   ways to pass in arguments.
     * @param anonymousParameters - Zero or more argument values to bind to `?` positional parameters.
     * @returns A promise that resolves to an array of rows retrieved by the query.
     */
    select(
      databaseNonce: string,
      query: string,
      ...anonymousParameters: SqlValue[]
    ): Promise<SqlOutputRow[]>;
    /**
     *
     * Execute a query on a specific database connection instance and receive all rows returned from
     * the query.
     *
     * This method is used for queries that return data like `SELECT` and some `PRAGMA` queries. For
     * queries that modify the database such as `INSERT`, `UPDATE`, and `DELETE`, use `run`.
     *
     * Note: This method is not only for `SELECT` queries but is for any queries that return data. It
     * is named `select` for ease of association.
     *
     * @example Using anonymous parameters:
     *
     * ```ts
     * const rows = await databaseService.select(
     *   databaseNonce,
     *   'SELECT name, age FROM users WHERE age > ?',
     *   18,
     * );
     * // rows is of type SqlOutputRow[], where each row has the shape { name: string, age: number }
     * ```
     *
     * @example Using named parameters:
     *
     * ```ts
     * const rows = await databaseService.select(
     *   databaseNonce,
     *   'SELECT name, age FROM users WHERE age > $minAge',
     *   { $minAge: 18 },
     * );
     * // rows is of type SqlOutputRow[], where each row has the shape { name: string, age: number }
     * ```
     *
     * @param databaseNonce - The nonce of the database connection to query. You get this nonce from
     *   `openDatabase`.
     * @param query - The SQL query to execute.
     * @param namedParameters - An optional object whose keys match named parameters in the query
     *   (e.g. `$id`) and whose values are the argument values you would like to pass into the
     *   corresponding named parameters. Parameters are not allowed to be used for table or column
     *   names. See [`SQLite`'s documentation on binding values
     *   parameters](https://www.sqlite.org/c3ref/bind_blob.html) for more information about various
     *   ways to pass in arguments.
     * @param anonymousParameters - Zero or more argument values to bind to `?` positional parameters.
     * @returns A promise that resolves to an array of rows retrieved by the query.
     */
    select(
      databaseNonce: string,
      query: string,
      namedParameters: NamedSqlParameters,
      ...anonymousParameters: SqlValue[]
    ): Promise<SqlOutputRow[]>;
  } & typeof databaseServiceObjectToProxy;
}
declare module 'shared/utils/project-settings-document-combiner' {
  import { ProjectSettingNames, ProjectSettingTypes } from 'papi-shared-types';
  import {
    JsonDocumentLike,
    Localized,
    ProjectSetting,
    ProjectSettingsGroup,
  } from 'platform-bible-utils';
  import { SettingsDocumentCombinerBase } from 'shared/utils/settings-document-combiner-base';
  /**
   * Information about one specific setting. Basically just {@link Setting} but with specific default
   * type info
   */
  type ProjectSettingInfo<ProjectSettingName extends ProjectSettingNames> = ProjectSetting & {
    default: ProjectSettingTypes[ProjectSettingName];
  };
  /** Information about all settings. Keys are setting keys, values are information for that setting */
  type AllProjectSettingsInfo = {
    [ProjectSettingName in ProjectSettingNames]: ProjectSettingInfo<ProjectSettingName>;
  };
  export type ProjectSettingsContributionInfo = {
    /** Map of extension name to that extension's provided settings groups if provided */
    contributions: {
      [extensionName: string]: ProjectSettingsGroup[] | undefined;
    };
    /**
     * Map of setting name to setting definition. For type specificity and ease of accessing settings
     * since they're a bit hard to find in `contributions`
     */
    settings: Partial<AllProjectSettingsInfo>;
  };
  export type LocalizedProjectSettingsContributionInfo = Localized<ProjectSettingsContributionInfo>;
  export class ProjectSettingsDocumentCombiner extends SettingsDocumentCombinerBase {
    protected readonly settingTypeName = 'Project Setting';
    /**
     * Get the current set of project settings contribution info given all the input documents.
     * Localized string keys have not been localized to corresponding strings.
     *
     * NOTE: If the input documents might have changed since the last time the project settings
     * contributions were retrieved, you can call `rebuild` to incorporate those document changes
     * before calling this getter. For example, if one of the input document objects changed and
     * `addOrUpdateContribution` wasn't called explicitly, those document changes will not be seen in
     * the current set of project settings contributions. If all the input documents are static, then
     * there is no need to ever rebuild once all the documents have been contributed to this
     * combiner.
     */
    getProjectSettingsContributionInfo(): ProjectSettingsContributionInfo | undefined;
    /**
     * Get the current set of settings contribution info given all the input documents with all
     * localized string keys localized properly.
     *
     * NOTE: If the input documents might have changed since the last time the settings contributions
     * were retrieved, you can call `rebuild` to incorporate those document changes before calling
     * this getter. For example, if one of the input document objects changed and
     * `addOrUpdateContribution` wasn't called explicitly, those document changes will not be seen in
     * the current set of settings contributions. If all the input documents are static, then there is
     * no need to ever rebuild once all the documents have been contributed to this combiner.
     */
    getLocalizedProjectSettingsContributionInfo(): Promise<
      LocalizedProjectSettingsContributionInfo | undefined
    >;
    protected performSchemaValidation(document: JsonDocumentLike, docType: string): void;
  }
  export default ProjectSettingsDocumentCombiner;
}
declare module 'shared/services/project-settings.service-model' {
  import { ProjectSettingNames, ProjectSettingTypes } from 'papi-shared-types';
  import { UnsubscriberAsync } from 'platform-bible-utils';
  import { LocalizedProjectSettingsContributionInfo } from 'shared/utils/project-settings-document-combiner';
  /** Name prefix for registered commands that call project settings validators */
  export const CATEGORY_EXTENSION_PROJECT_SETTING_VALIDATOR = 'extensionProjectSettingValidator';
  export const projectSettingsServiceNetworkObjectName = 'ProjectSettingsService';
  export const projectSettingsServiceObjectToProxy: Readonly<{
    /**
     *
     * Registers a function that validates whether a new project setting value is allowed to be set.
     *
     * @param key The string id of the setting to validate
     * @param validator Function to call to validate the new setting value
     * @returns Unsubscriber that should be called whenever the providing extension is deactivated
     */
    registerValidator: <ProjectSettingName extends ProjectSettingNames>(
      key: ProjectSettingName,
      validator: ProjectSettingValidator<ProjectSettingName>,
    ) => Promise<UnsubscriberAsync>;
  }>;
  /**
   *
   * Provides utility functions that project data providers should call when handling project settings
   */
  export interface IProjectSettingsService {
    /**
     * Calls registered project settings validators to determine whether or not a project setting
     * change is valid.
     *
     * Every Project Data Provider **must** run this function when it receives a request to set a
     * project setting before changing the value of the setting.
     *
     * @param newValue The new value requested to set the project setting value to
     * @param currentValue The current project setting value
     * @param key The project setting key being set
     * @param projectInterfaces The `projectInterface`s supported by the calling PDP for the project
     *   whose setting is being changed
     * @param allChanges All project settings changes being set in one batch
     * @returns `true` if change is valid, `false` otherwise
     */
    isValid<ProjectSettingName extends ProjectSettingNames>(
      key: ProjectSettingName,
      newValue: ProjectSettingTypes[ProjectSettingName],
      currentValue: ProjectSettingTypes[ProjectSettingName],
      allChanges?: SimultaneousProjectSettingsChanges,
    ): Promise<boolean>;
    /**
     * Gets default value for a project setting
     *
     * Every Project Data Providers **must** run this function when it receives a request to get a
     * project setting if the project does not have a value for the project setting requested. It
     * should return the response from this function directly, either the returned default value or
     * throw.
     *
     * @param key The project setting key for which to get the default value
     * @returns The default value for the setting if a default value is registered
     * @throws If a default value is not registered for the setting
     */
    getDefault<ProjectSettingName extends ProjectSettingNames>(
      key: ProjectSettingName,
    ): Promise<ProjectSettingTypes[ProjectSettingName]>;
    /**
     *
     * Registers a function that validates whether a new project setting value is allowed to be set.
     *
     * @param key The string id of the setting to validate
     * @param validator Function to call to validate the new setting value
     * @returns Unsubscriber that should be called whenever the providing extension is deactivated
     */
    registerValidator<ProjectSettingName extends ProjectSettingNames>(
      key: ProjectSettingName,
      validatorCallback: ProjectSettingValidator<ProjectSettingName>,
    ): Promise<UnsubscriberAsync>;
    /**
     * Get the current set of project settings contribution info given all the input documents with
     * all localized string keys localized properly.
     *
     * @returns Localized project settings contribution info or undefined
     */
    getLocalizedContributionInfo(): Promise<LocalizedProjectSettingsContributionInfo | undefined>;
  }
  /**
   * All project settings changes being set in one batch
   *
   * Project settings may be circularly dependent on one another, so multiple project settings may
   * need to be changed at once in some cases
   */
  export type SimultaneousProjectSettingsChanges = {
    [ProjectSettingName in ProjectSettingNames]?: {
      /** The new value requested to set the project setting value to */
      newValue: ProjectSettingTypes[ProjectSettingName];
      /** The current project setting value */
      currentValue: ProjectSettingTypes[ProjectSettingName];
    };
  };
  /**
   * Function that validates whether a new project setting value should be allowed to be set
   *
   * @param newValue The new value requested to set the project setting value to
   * @param currentValue The current project setting value
   * @param allChanges All project settings changes being set in one batch
   */
  export type ProjectSettingValidator<ProjectSettingName extends ProjectSettingNames> = (
    newValue: ProjectSettingTypes[ProjectSettingName],
    currentValue: ProjectSettingTypes[ProjectSettingName],
    allChanges: SimultaneousProjectSettingsChanges,
  ) => Promise<boolean>;
  /**
   * Validators for all project settings. Keys are setting keys, values are functions to validate new
   * settings
   */
  export type AllProjectSettingsValidators = {
    [ProjectSettingName in ProjectSettingNames]: ProjectSettingValidator<ProjectSettingName>;
  };
}
declare module 'shared/services/theme-data.service-model' {
  import {
    OnDidDispose,
    UnsubscriberAsync,
    PlatformError,
    ThemeFamiliesByIdExpanded,
  } from 'platform-bible-utils';
  import {
    DataProviderDataType,
    DataProviderSubscriberOptions,
    DataProviderUpdateInstructions,
  } from 'shared/models/data-provider.model';
  import { IDataProvider } from 'shared/models/data-provider.interface';
  /**
   *
   * This name is used to register the theme data data provider on the papi. You can use this name
   * to find the data provider when accessing it using the useData hook
   */
  export const themeDataServiceProviderName = 'platform.themeDataServiceDataProvider';
  export const themeDataServiceObjectToProxy: Readonly<{
    /**
     *
     * This name is used to register the theme data data provider on the papi. You can use this name
     * to find the data provider when accessing it using the useData hook
     */
    dataProviderName: 'platform.themeDataServiceDataProvider';
  }>;
  /**
   * Data types this data provider serves
   *
   * @experimental
   */
  export type ThemeDataDataTypes = {
    AllThemes: DataProviderDataType<undefined, ThemeFamiliesByIdExpanded, never>;
  };
  module 'papi-shared-types' {
    interface DataProviders {
      [themeDataServiceProviderName]: IThemeDataService;
    }
  }
  /**
   * Service that provides aggregated theme contributions from the platform and extensions. Serves
   * theme contribution info to the theme service
   *
   * @experimental
   */
  export type IThemeDataService = {
    /**
     *
     * Retrieves information about all themes (including theme families) available in the app. These
     * are provided by the platform and by extensions.
     *
     * @param selector `undefined`. Does not have to be provided
     * @returns Information about the currently selected theme
     */
    getAllThemes(selector: undefined): Promise<ThemeFamiliesByIdExpanded>;
    /**
     *
     * Retrieves information about all themes (including theme families) available in the app. These
     * are provided by the platform and by extensions.
     *
     * @param selector `undefined`. Does not have to be provided
     * @returns Information about the currently selected theme
     */
    getAllThemes(): Promise<ThemeFamiliesByIdExpanded>;
    /**
     * This data cannot be changed. Trying to use this setter this will always throw. Extensions can
     * provide themes in contributions
     */
    setAllThemes(
      selector: undefined,
      value: never,
    ): Promise<DataProviderUpdateInstructions<ThemeDataDataTypes>>;
    /**
     * Subscribes to updates of all themes available in the app. Whenever any theme data changes, the
     * callback function is executed.
     *
     * @param selector `undefined`
     * @param callback The function that will be called when a theme is added/updated/removed. If
     *   there is an error while retrieving the updated data, the function will run with a
     *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this value
     *   to check if it is an error.
     * @param options Various options to adjust how the subscriber emits updates
     * @returns Unsubscriber that should be called whenever the subscription should be deleted
     */
    subscribeAllThemes(
      selector: undefined,
      callback: (allThemes: ThemeFamiliesByIdExpanded | PlatformError) => void,
      options?: DataProviderSubscriberOptions,
    ): Promise<UnsubscriberAsync>;
  } & OnDidDispose &
    typeof themeDataServiceObjectToProxy &
    IDataProvider<ThemeDataDataTypes>;
}
declare module '@papi/core' {
  /** Exporting empty object so people don't have to put 'type' in their import statements */
  const core: {};
  export default core;
  export type { ExecutionActivationContext } from 'extension-host/extension-types/extension-activation-context.model';
  export type { ExecutionToken } from 'node/models/execution-token.model';
  export type { DialogTypes } from 'renderer/components/dialogs/dialog-definition.model';
  export type { NetworkObjectState } from 'renderer/hooks/hook-generators/create-use-network-object-hook.util';
  export type { UseDialogCallbackOptions } from 'renderer/hooks/papi-hooks/use-dialog-callback.hook';
  export type {
    CommandPaletteItem,
    CommandPaletteRequest,
    IOverlayService,
    PopoverAction,
    PopoverContent,
    PopoverRequest,
    ShowContextMenuOptions,
    TabMenuOverlayOptions,
    TabMenuTriggerRect,
  } from 'renderer/services/overlays/overlay.service-model';
  export type { IBaseProjectDataProviderEngine } from 'shared/models/base-project-data-provider-engine.model';
  export type {
    IDataProvider,
    IDisposableDataProvider,
  } from 'shared/models/data-provider.interface';
  export type {
    DataProviderUpdateInstructions,
    DataProviderDataType,
    DataProviderSubscriberOptions,
  } from 'shared/models/data-provider.model';
  export type { WithNotifyUpdate } from 'shared/models/data-provider-engine.model';
  export type { IDataProviderEngine } from 'shared/models/data-provider-engine.model';
  export type { DialogOptions } from 'shared/models/dialog-options.model';
  export type {
    DirectionFromTab,
    DirectionFromTabAdjacent,
    FloatLayout,
    Layout,
    WindowLayout,
  } from 'shared/models/docking-framework.model';
  export type { ElevatedPrivileges } from 'shared/models/elevated-privileges.model';
  export type {
    ExtensionHostStoppedEvent,
    ExtensionHostStopReason,
  } from 'shared/models/extension-host-lifecycle.model';
  export type { FeedbackLogs, FeedbackSystemDetails } from 'shared/models/feedback-report.model';
  export type {
    HandleUri,
    RegisterUriHandler,
    UriHandler,
  } from 'shared/models/handle-uri-privilege.model';
  export type {
    ExtensionIdentifier,
    HashValues,
    InstalledExtensions,
    ManageExtensions,
  } from 'shared/models/manage-extensions-privilege.model';
  export type {
    NetworkMethodHandlerOptions,
    RequestCallerProcess,
  } from 'shared/models/network.model';
  export type {
    NetworkableObject,
    NetworkObject,
    NetworkObjectDetails,
  } from 'shared/models/network-object.model';
  export type {
    NotificationClickCommandHandler,
    PlatformNotification,
  } from 'shared/models/notification.service-model';
  export type {
    Components as ComponentsDocumentation,
    MethodDocumentationWithoutName,
    NetworkObjectDocumentation,
    SingleMethodDocumentation,
    SingleNotificationDocumentation,
  } from 'shared/models/openrpc.model';
  export type {
    RequestRegistryTokens,
    RegistryAccessToken,
    RegistryAccessTokenRequest,
    RegistryReadScope,
  } from 'shared/models/request-registry-tokens-privilege.model';
  export type {
    ExtensionDataEnumerationProjectDataTypes,
    ExtensionDataListScope,
    ExtensionDataScope,
    MandatoryProjectDataTypes,
    WithProjectDataProviderEngineExtensionDataEnumerationMethods,
  } from 'shared/models/project-data-provider.model';
  export type { IProjectDataProviderEngine } from 'shared/models/project-data-provider-engine.model';
  export type {
    IProjectDataProviderEngineFactory,
    ProjectDataProviderEngineEnvelope,
  } from 'shared/models/project-data-provider-engine-factory.model';
  export type {
    IProjectDataProviderFactory,
    ProjectMetadataFilterOptions,
  } from 'shared/models/project-data-provider-factory.interface';
  export type {
    ProjectDataProviderFactoryMetadataInfo,
    ProjectMetadata,
    ProjectMetadataWithoutFactoryInfo,
  } from 'shared/models/project-metadata.model';
  export type {
    ContentZoomAreaId,
    GetWebViewOptions,
    OpenWebViewOptions,
    SavedWebViewDefinition,
    UseWebViewStateHook,
    UseWebViewScrollGroupScrRefHook,
    WebViewContentType,
    WebViewDefinition,
    WebViewProps,
  } from 'shared/models/web-view.model';
  export type {
    IDisposableWebViewProvider,
    IWebViewProvider,
  } from 'shared/models/web-view-provider.model';
  export type {
    CloseWebViewEvent,
    OpenWebViewEvent,
    UpdateWebViewEvent,
  } from 'shared/services/web-view.service-model';
  export type { AppInfo } from 'shared/services/app.service-model';
  export type { IContextKeysService } from 'shared/services/context-keys.service-model';
  export type {
    NamedSqlParameters,
    SqlOutputRow,
    SqlValue,
  } from 'shared/services/database.service-model';
  export type {
    LocalizationData,
    LocalizationSelector,
    LocalizationSelectors,
    LocalizedProjectTitleOptions,
  } from 'shared/services/localization.service-model';
  export type {
    SimultaneousProjectSettingsChanges,
    ProjectSettingValidator,
  } from 'shared/services/project-settings.service-model';
  export type {
    ReferenceHistory,
    ReferenceHistoryEntry,
    ReferenceHistoryUpdateInfo,
    ScrollGroupScrRef,
    ScrollGroupUpdateInfo,
  } from 'shared/services/scroll-group.service-model';
  export type { SettingValidator } from 'shared/services/settings.service-model';
  export type {
    IThemeDataService,
    ThemeDataDataTypes,
  } from 'shared/services/theme-data.service-model';
  export type {
    AppWindowInputEvent,
    AppWindowInputKind,
    FocusedWindowIdEvent,
    FocusSubject,
    SetFocusSubject,
    SetFocusSpecifier,
    WindowSummary,
  } from 'shared/services/window.service-model';
}
declare module 'shared/services/menu-data.service-model' {
  import {
    OnDidDispose,
    UnsubscriberAsync,
    MultiColumnMenu,
    ReferencedItem,
    WebViewMenu,
    Localized,
    PlatformError,
  } from 'platform-bible-utils';
  import {
    DataProviderDataType,
    DataProviderSubscriberOptions,
    DataProviderUpdateInstructions,
  } from 'shared/models/data-provider.model';
  import { IDataProvider } from '@papi/core';
  /**
   *
   * This name is used to register the menu data data provider on the papi. You can use this name to
   * find the data provider when accessing it using the useData hook
   */
  export const menuDataServiceProviderName = 'platform.menuDataServiceDataProvider';
  export const menuDataServiceObjectToProxy: Readonly<{
    /**
     *
     * This name is used to register the menu data data provider on the papi. You can use this name to
     * find the data provider when accessing it using the useData hook
     */
    dataProviderName: 'platform.menuDataServiceDataProvider';
  }>;
  export type MenuDataDataTypes = {
    MainMenu: DataProviderDataType<undefined, Localized<MultiColumnMenu>, never>;
    UnlocalizedMainMenu: DataProviderDataType<undefined, MultiColumnMenu, never>;
    WebViewMenu: DataProviderDataType<ReferencedItem, Localized<WebViewMenu>, never>;
  };
  module 'papi-shared-types' {
    interface DataProviders {
      [menuDataServiceProviderName]: IMenuDataService;
    }
  }
  /**
   *
   * Service that allows to get and store menu data
   */
  export type IMenuDataService = {
    /** Rebuild the menus with the latest inputs from all extensions. */
    rebuildMenus(): Promise<void>;
    /**
     *
     * Get localized menu content for the main menu. Items hidden in the current interface mode are
     * left out, and command items whose command has a catalogued keyboard shortcut carry `shortcut`.
     *
     * @param mainMenuType Does not have to be defined
     * @returns MultiColumnMenu object of localized main menu content
     */
    getMainMenu(mainMenuType: undefined): Promise<Localized<MultiColumnMenu>>;
    /**
     *
     * Get localized menu content for the main menu. Items hidden in the current interface mode are
     * left out, and command items whose command has a catalogued keyboard shortcut carry `shortcut`.
     *
     * @param mainMenuType Does not have to be defined
     * @returns MultiColumnMenu object of localized main menu content
     */
    getMainMenu(): Promise<Localized<MultiColumnMenu>>;
    /**
     * This data cannot be changed. Trying to use this setter this will always throw. Extensions can
     * provide menu items in contributions
     */
    setMainMenu(
      mainMenuType: undefined,
      value: never,
    ): Promise<DataProviderUpdateInstructions<MenuDataDataTypes>>;
    /**
     * Subscribe to run a callback function when the localized main menu data is changed
     *
     * @param mainMenuType Does not have to be defined
     * @param callback Function to run with the updated localized menuContent for this selector. If
     *   there is an error while retrieving the updated data, the function will run with a
     *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this value
     *   to check if it is an error.
     * @param options Various options to adjust how the subscriber emits updates
     * @returns Unsubscriber function (run to unsubscribe from listening for updates)
     */
    subscribeMainMenu(
      mainMenuType: undefined,
      callback: (menuContent: Localized<MultiColumnMenu> | PlatformError) => void,
      options?: DataProviderSubscriberOptions,
    ): Promise<UnsubscriberAsync>;
    /**
     *
     * Get unlocalized menu content for the main menu. Items hidden in the current interface mode are
     * left out. Items never carry `shortcut`.
     *
     * @param mainMenuType Does not have to be defined
     * @returns MultiColumnMenu object of unlocalized main menu content
     */
    getUnlocalizedMainMenu(mainMenuType: undefined): Promise<MultiColumnMenu>;
    /**
     *
     * Get unlocalized menu content for the main menu. Items hidden in the current interface mode are
     * left out. Items never carry `shortcut`.
     *
     * @param mainMenuType Does not have to be defined
     * @returns MultiColumnMenu object of unlocalized main menu content
     */
    getUnlocalizedMainMenu(): Promise<MultiColumnMenu>;
    /**
     * This data cannot be changed. Trying to use this setter this will always throw. Extensions can
     * provide menu items in contributions
     */
    setUnlocalizedMainMenu(
      mainMenuType: undefined,
      value: never,
    ): Promise<DataProviderUpdateInstructions<MenuDataDataTypes>>;
    /**
     * Subscribe to run a callback function when the unlocalized main menu data is changed
     *
     * @param mainMenuType Does not have to be defined
     * @param callback Function to run with the updated unlocalized menuContent for this selector. If
     *   there is an error while retrieving the updated data, the function will run with a
     *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this value
     *   to check if it is an error.
     * @param options Various options to adjust how the subscriber emits updates
     * @returns Unsubscriber function (run to unsubscribe from listening for updates)
     */
    subscribeUnlocalizedMainMenu(
      mainMenuType: undefined,
      callback: (menuContent: MultiColumnMenu | PlatformError) => void,
      options?: DataProviderSubscriberOptions,
    ): Promise<UnsubscriberAsync>;
    /**
     * Get localized menu content for a web view. Items hidden in the current interface mode are left
     * out, and command items whose command has a catalogued keyboard shortcut carry `shortcut`.
     *
     * @param webViewType The type of webview for which a menu should be retrieved
     * @returns WebViewMenu object of web view menu content
     */
    getWebViewMenu(webViewType: ReferencedItem): Promise<Localized<WebViewMenu>>;
    /**
     * This data cannot be changed. Trying to use this setter this will always throw. Extensions can
     * provide menu items in contributions
     */
    setWebViewMenu(
      webViewType: ReferencedItem,
      value: never,
    ): Promise<DataProviderUpdateInstructions<MenuDataDataTypes>>;
    /**
     * Subscribe to run a callback function when the localized web view menu data is changed
     *
     * @param webViewType The type of webview for which a menu should be subscribed
     * @param callback Function to run with the updated menuContent for this selector. If there is an
     *   error while retrieving the updated data, the function will run with a {@link PlatformError}
     *   instead of the data. You can call {@link isPlatformError} on this value to check if it is an
     *   error.
     * @param options Various options to adjust how the subscriber emits updates
     * @returns Unsubscriber function (run to unsubscribe from listening for updates)
     */
    subscribeWebViewMenu(
      webViewType: ReferencedItem,
      callback: (menuContent: Localized<WebViewMenu> | PlatformError) => void,
      options?: DataProviderSubscriberOptions,
    ): Promise<UnsubscriberAsync>;
  } & OnDidDispose &
    typeof menuDataServiceObjectToProxy &
    IDataProvider<MenuDataDataTypes>;
}
declare module 'shared/services/menu-data.service' {
  import { IMenuDataService } from 'shared/services/menu-data.service-model';
  export const menuDataService: IMenuDataService;
  export default menuDataService;
}
declare module 'shared/services/database.service' {
  import { IDatabaseService } from 'shared/services/database.service-model';
  export const databaseService: IDatabaseService;
  export default databaseService;
}
declare module 'shared/services/scroll-group.service' {
  import { IScrollGroupService } from 'shared/services/scroll-group.service-model';
  /**
   *
   * Provides functions related to scroll groups and Scripture references at those scroll groups
   */
  export const scrollGroupService: IScrollGroupService;
  export default scrollGroupService;
}
declare module 'shared/services/window.service' {
  import { IWindowService } from 'shared/services/window.service-model';
  export const windowService: IWindowService;
}
declare module 'shared/services/theme.service-model' {
  import {
    OnDidDispose,
    PlatformError,
    UnsubscriberAsync,
    ThemeDefinitionExpanded,
    ThemeFamiliesByIdExpanded,
    ThemeFamiliesById,
  } from 'platform-bible-utils';
  import { IDataProvider } from 'shared/models/data-provider.interface';
  import {
    DataProviderDataType,
    DataProviderSubscriberOptions,
    DataProviderUpdateInstructions,
  } from 'shared/models/data-provider.model';
  /**
   *
   * Prefix on theme families that are specifically user-defined theme families that can be edited
   * live instead of being provided by an extension
   */
  export const USER_THEME_FAMILY_PREFIX = 'user-';
  /**
   * `localStorage` key the current application theme is persisted under.
   *
   * Named here rather than in the host because two processes spell it: main's host, which owns the
   * store, and the renderer, whose one-time handover reads the copy left in its own `localStorage`
   * from when a renderer held this state. Those are two different stores under one key name, and the
   * handover only finds anything if the name stays identical in both.
   *
   * @experimental
   */
  export const CURRENT_THEME_STORAGE_KEY = 'theme.service-host.currentTheme';
  /**
   * `localStorage` key the setting for matching the system-wide light/dark theme is persisted under.
   * Spelled in two processes for the same reason as {@link CURRENT_THEME_STORAGE_KEY}.
   *
   * @experimental
   */
  export const SHOULD_MATCH_SYSTEM_STORAGE_KEY = 'theme.service-host.shouldMatchSystem';
  /**
   * `localStorage` key the user-defined theme families are persisted under. Spelled in two processes
   * for the same reason as {@link CURRENT_THEME_STORAGE_KEY}.
   *
   * @experimental
   */
  export const USER_THEMES_STORAGE_KEY = 'theme.service-host.userThemes';
  /**
   *
   * This name is used to register the theme service data provider on the papi. You can use this
   * name to find the data provider when accessing it using the useData hook
   */
  export const themeServiceDataProviderName = 'platform.themeServiceDataProvider';
  export const themeServiceObjectToProxy: Readonly<{
    /**
     *
     * This name is used to register the theme service data provider on the papi. You can use this
     * name to find the data provider when accessing it using the useData hook
     */
    dataProviderName: 'platform.themeServiceDataProvider';
    /**
     *
     * Prefix on theme families that are specifically user-defined theme families that can be edited
     * live instead of being provided by an extension
     */
    USER_THEME_FAMILY_PREFIX: 'user-';
  }>;
  /**
   * Object containing any/all of the identifying information for a theme.
   *
   * Use this when setting the current theme. Can set just theme family, just theme type, or both
   */
  export type CurrentThemeSpecifier = {
    /** Which theme family to change to. Does not change `shouldMatchSystem` */
    themeFamilyId?: string;
    /**
     * Which theme type to change to (e.g. 'light', 'dark'). If this does not match system theme, sets
     * `shouldMatchSystem` to false
     */
    type?: string;
  };
  /**
   * The theme state that survives an app restart: the current theme, whether the theme type follows
   * the system-wide light/dark setting, and the user-defined theme families. Every member is optional
   * because this describes what a store happened to hold, and a store that predates the theme service
   * host can be missing any of them.
   *
   * @experimental
   */
  export type PersistedThemeState = {
    /** The current application theme, or `undefined` if none was stored */
    currentTheme?: ThemeDefinitionExpanded;
    /** Whether the theme type follows the system-wide theme, or `undefined` if none was stored */
    shouldMatchSystem?: boolean;
    /** The user-defined theme families, or `undefined` if none were stored */
    userThemes?: ThemeFamiliesById;
  };
  /** ThemeDataTypes handles getting and setting the application theme. */
  export type ThemeDataTypes = {
    CurrentTheme: DataProviderDataType<undefined, ThemeDefinitionExpanded, CurrentThemeSpecifier>;
    ShouldMatchSystem: DataProviderDataType<undefined, boolean, boolean>;
    AllThemes: DataProviderDataType<
      undefined,
      ThemeFamiliesByIdExpanded,
      Partial<ThemeFamiliesById>
    >;
  };
  module 'papi-shared-types' {
    interface DataProviders {
      [themeServiceDataProviderName]: IThemeService;
    }
  }
  /**
   *
   * Service that allows to interact with the application theme.
   *
   * When accessing `papi.themes` from a WebView, it will have additional functionality. See
   * {@link IThemeServiceLocal}
   */
  export type IThemeService = {
    /**
     *
     * Retrieves the current theme information
     *
     * @param selector `undefined`. Does not have to be provided
     * @returns Information about the currently selected theme
     */
    getCurrentTheme(selector: undefined): Promise<ThemeDefinitionExpanded>;
    /**
     *
     * Retrieves the current theme information
     *
     * @param selector `undefined`. Does not have to be provided
     * @returns Information about the currently selected theme
     */
    getCurrentTheme(): Promise<ThemeDefinitionExpanded>;
    /**
     * Sets the current theme family and/or type.
     *
     * @param newThemeSpecifier Which theme family and/or type to set to. See
     *   {@link CurrentThemeSpecifier} for more info
     * @returns `true` or an array of strings if the theme successfully updated; `false` otherwise
     * @throws If `newThemeSpecifier` specified theme family or type that do not exist
     * @see {@link DataProviderUpdateInstructions} for more info on what to return
     */
    setCurrentTheme(
      newThemeSpecifier: CurrentThemeSpecifier,
    ): Promise<DataProviderUpdateInstructions<ThemeDataTypes>>;
    /**
     * Sets the current theme family and/or type.
     *
     * @param selector `undefined`. Does not have to be provided
     * @param newThemeSpecifier Which theme family and/or type to set to. See
     *   {@link CurrentThemeSpecifier} for more info
     * @returns `true` or an array of strings if the theme successfully updated; `false` otherwise
     * @throws If `newThemeSpecifier` specified theme family or type that do not exist
     * @see {@link DataProviderUpdateInstructions} for more info on what to return
     */
    setCurrentTheme(
      selector: undefined,
      newThemeSpecifier: CurrentThemeSpecifier,
    ): Promise<DataProviderUpdateInstructions<ThemeDataTypes>>;
    /**
     * Subscribes to updates of the current theme. Whenever the current theme changes, the callback
     * function is executed.
     *
     * @param selector `undefined`
     * @param callback The function that will be called whenever the current theme is updated. If
     *   there is an error while retrieving the updated data, the function will run with a
     *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this value
     *   to check if it is an error.
     * @param options Various options to adjust how the subscriber emits updates
     * @returns Unsubscriber that should be called whenever the subscription should be deleted
     */
    subscribeCurrentTheme(
      selector: undefined,
      callback: (currentTheme: ThemeDefinitionExpanded | PlatformError) => void,
      options?: DataProviderSubscriberOptions,
    ): Promise<UnsubscriberAsync>;
    /**
     *
     * Retrieves whether the theme type should follow the system-wide theme (dark/light). If so, the
     * current theme will match the system-wide theme where possible.
     *
     * If the system theme changes, the current theme will automatically change to match it if there
     * is a theme with the matching type in the currently selected theme family.
     *
     * @param selector `undefined`. Does not have to be provided
     * @returns Information about the currently selected theme
     */
    getShouldMatchSystem(selector: undefined): Promise<boolean>;
    /**
     *
     * Retrieves whether the theme type should follow the system-wide theme (dark/light). If so, the
     * current theme will match the system-wide theme where possible.
     *
     * If the system theme changes, the current theme will automatically change to match it if there
     * is a theme with the matching type in the currently selected theme family.
     *
     * @param selector `undefined`. Does not have to be provided
     * @returns Information about the currently selected theme
     */
    getShouldMatchSystem(): Promise<boolean>;
    /**
     * Sets whether the theme type should follow the system-wide theme (dark/light).
     *
     * @param shouldMatchSystem Whether the theme type should follow the system-wide theme
     * @returns `true` or an array of strings if the theme successfully updated; `false` otherwise
     * @see {@link DataProviderUpdateInstructions} for more info on what to return
     */
    setShouldMatchSystem(
      shouldMatchSystem: boolean,
    ): Promise<DataProviderUpdateInstructions<ThemeDataTypes>>;
    /**
     * Sets whether the theme type should follow the system-wide theme (dark/light).
     *
     * @param selector `undefined`. Does not have to be provided
     * @param shouldMatchSystem Whether the theme type should follow the system-wide theme
     * @returns `true` or an array of strings if the theme successfully updated; `false` otherwise
     * @see {@link DataProviderUpdateInstructions} for more info on what to return
     */
    setShouldMatchSystem(
      selector: undefined,
      shouldMatchSystem: boolean,
    ): Promise<DataProviderUpdateInstructions<ThemeDataTypes>>;
    /**
     * Subscribes to updates of whether the theme type should follow the system-wide theme
     * (dark/light). Whenever `shouldMatchSystem` changes, the callback function is executed.
     *
     * @param selector `undefined`
     * @param callback The function that will be called whenever `shouldMatchSystem` is updated. If
     *   there is an error while retrieving the updated data, the function will run with a
     *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this value
     *   to check if it is an error.
     * @param options Various options to adjust how the subscriber emits updates
     * @returns Unsubscriber that should be called whenever the subscription should be deleted
     */
    subscribeShouldMatchSystem(
      selector: undefined,
      callback: (shouldMatchSystem: boolean | PlatformError) => void,
      options?: DataProviderSubscriberOptions,
    ): Promise<UnsubscriberAsync>;
    /**
     *
     * Retrieves information about all themes (including theme families) available in the app. These
     * are provided by the platform and by extensions.
     *
     * @param selector `undefined`. Does not have to be provided
     * @returns Information about the currently selected theme
     */
    getAllThemes(selector: undefined): Promise<ThemeFamiliesByIdExpanded>;
    /**
     *
     * Retrieves information about all themes (including theme families) available in the app. These
     * are provided by the platform and by extensions.
     *
     * @param selector `undefined`. Does not have to be provided
     * @returns Information about the currently selected theme
     */
    getAllThemes(): Promise<ThemeFamiliesByIdExpanded>;
    /**
     * Sets partial theme definition information (can only provide `cssVariables`). Only allowed to
     * set user-defined themes (themes whose family id starts with {@link USER_THEME_FAMILY_PREFIX}).
     * Extensions can provide their own themes in contributions
     *
     * @param updatedUserThemeFamilies Partial {@link ThemeFamiliesById} consisting of any desired
     *   updates to user-defined themes.
     * @returns `true` or an array of strings if the theme successfully updated; `false` otherwise
     * @throws If theme families not starting with {@link USER_THEME_FAMILY_PREFIX} are passed in
     * @see {@link DataProviderUpdateInstructions} for more info on what to return
     */
    setAllThemes(
      updatedUserThemeFamilies: Partial<ThemeFamiliesById>,
    ): Promise<DataProviderUpdateInstructions<ThemeDataTypes>>;
    /**
     * Sets partial theme definition information (can only provide `cssVariables`). Only allowed to
     * set user-defined themes (themes whose family id starts with {@link USER_THEME_FAMILY_PREFIX}).
     * Extensions can provide their own themes in contributions
     *
     * @param selector `undefined`. Does not have to be provided
     * @param updatedUserThemeFamilies Partial {@link ThemeFamiliesById} consisting of any desired
     *   updates to user-defined themes.
     * @returns `true` or an array of strings if the theme successfully updated; `false` otherwise
     * @throws If theme families not starting with {@link USER_THEME_FAMILY_PREFIX} are passed in
     * @see {@link DataProviderUpdateInstructions} for more info on what to return
     */
    setAllThemes(
      selector: undefined,
      updatedUserThemeFamilies: Partial<ThemeFamiliesById>,
    ): Promise<DataProviderUpdateInstructions<ThemeDataTypes>>;
    /**
     * Subscribes to updates of all themes available in the app. Whenever any theme data changes, the
     * callback function is executed.
     *
     * @param selector `undefined`
     * @param callback The function that will be called when a theme is added/updated/removed. If
     *   there is an error while retrieving the updated data, the function will run with a
     *   {@link PlatformError} instead of the data. You can call {@link isPlatformError} on this value
     *   to check if it is an error.
     * @param options Various options to adjust how the subscriber emits updates
     * @returns Unsubscriber that should be called whenever the subscription should be deleted
     */
    subscribeAllThemes(
      selector: undefined,
      callback: (allThemes: ThemeFamiliesByIdExpanded | PlatformError) => void,
      options?: DataProviderSubscriberOptions,
    ): Promise<UnsubscriberAsync>;
  } & OnDidDispose &
    IDataProvider<ThemeDataTypes> &
    typeof themeServiceObjectToProxy;
  /**
   *
   * Service that allows to interact with the application theme.
   *
   * When accessing `papi.themes` from a WebView, it will have additional functionality. See
   * {@link IThemeServiceLocal}
   */
  export type IThemeServiceLocal = IThemeService & {
    /**
     *
     * Retrieves the current theme information
     *
     * @param selector `undefined`. Does not have to be provided
     * @returns Information about the currently selected theme
     */
    getCurrentThemeSync(): ThemeDefinitionExpanded;
  };
  /**
   * Theme operations that exist for the platform's own state-keeping rather than for consumers. They
   * are deliberately kept off {@link IThemeService}, so `papi.themes` does not offer them.
   *
   * That is the whole guarantee, and it is a discoverability one rather than a privacy one: these
   * ride on the same data provider as {@link IThemeService} under the same name, so any process that
   * resolves the provider itself can call them. That reachability is why they are `@experimental` on
   * both surfaces (TSDoc here, `x-experimental` in the registration's OpenRPC document) rather than
   * pretending to be private.
   *
   * @experimental
   */
  export interface IThemeServiceInternal {
    /**
     * Hand over theme state persisted somewhere the host cannot read, so the host can adopt it into
     * its own store. Idempotent: the first offer to be adopted wins and every later one is refused,
     * so several callers offering their own copies cannot interleave into a mixture of them.
     *
     * Resolving is terminal for the caller either way: `true` means the state now lives in the host's
     * store, `false` means the host already has state that beats the offer (or the offer carried
     * nothing usable). In both cases the caller's copy is dead and should be discarded. A rejection
     * means neither — the offer can be made again.
     *
     * @param state Previously persisted theme state
     * @returns `true` if the offer was adopted, `false` if it was refused
     * @experimental
     */
    migrateStoredThemeState(state: PersistedThemeState): Promise<boolean>;
  }
  /**
   * Everything the theme service host registers on its data provider: what consumers call plus the
   * platform's own state-keeping operations.
   *
   * @experimental
   */
  export type IThemeHostService = IThemeService & IThemeServiceInternal;
}
declare module 'shared/services/theme.service' {
  import { IThemeService } from 'shared/services/theme.service-model';
  export const themeService: IThemeService;
}
declare module 'shared/services/project-settings.service' {
  import { IProjectSettingsService } from 'shared/services/project-settings.service-model';
  import { Localized } from 'platform-bible-utils';
  import { ProjectSettingsContributionInfo } from 'shared/utils/project-settings-document-combiner';
  import { ProjectDataProviderInterfaces } from 'papi-shared-types';
  /**
   * Filters project settings contributions based on the provided project interfaces.
   *
   * This function iterates over a set of project settings contributions and filters their properties
   * based on whether the project's interfaces match the specified inclusion and exclusion criteria.
   *
   * @param contributions - An object containing project settings contributions, which may be
   *   localized.
   * @param projectInterfaces - An array of keys representing the project interfaces to filter the
   *   contributions by.
   * @returns A filtered set of contributions, or `undefined` if no contributions match the project
   *   interfaces.
   */
  export function filterProjectSettingsContributionsByProjectInterfaces(
    contributions: Localized<ProjectSettingsContributionInfo['contributions']> | undefined,
    projectInterfaces: (keyof ProjectDataProviderInterfaces)[],
  ): Localized<ProjectSettingsContributionInfo['contributions']> | undefined;
  export const projectSettingsService: IProjectSettingsService;
  export default projectSettingsService;
}
declare module 'shared/models/data-protection.service-model' {
  /**
   *
   * Provides functions related to encrypting and decrypting strings like user data, secrets, etc.
   *
   * Uses Electron's [`safeStorage`](https://www.electronjs.org/docs/latest/api/safe-storage) API.
   *
   * Note that these encryption mechanisms are not transferrable between computers. We recommend using
   * them with `papi.storage` methods to store data safely.
   *
   * WARNING: The primary purpose of this service is to enable extensions to encrypt and decrypt data
   * to be stored securely in local files. It is not intended to protect data passed over a network
   * connection. Please note that using this service passes the unencrypted string between local
   * processes using the PAPI WebSocket.
   */
  export interface IDataProtectionService {
    /**
     * Encrypts a string using Electron's
     * [`safeStorage`](https://www.electronjs.org/docs/latest/api/safe-storage) API. Transforms the
     * returned buffer to a base64-encoded string using
     * [`buffer.toString('base64')`](https://nodejs.org/api/buffer.html#buftostringencoding-start-end).
     *
     * This method throws if the encryption mechanism is not available such as on Linux without a
     * supported package installed. See
     * [`safeStorage`](https://www.electronjs.org/docs/latest/api/safe-storage) for more information.
     *
     * Note that this encryption mechanism is not transferrable between computers. We recommend using
     * it with `papi.storage` methods to store data safely.
     *
     * WARNING: The primary purpose of this service is to enable extensions to encrypt and decrypt
     * data to be stored securely in local files. It is not intended to protect data passed over a
     * network connection. Please note that using this service passes the unencrypted string between
     * local processes using the PAPI WebSocket.
     *
     * @param text String to encrypt
     * @returns Encrypted string. Use `papi.dataProtection.decryptString` to decrypt
     */
    encryptString(text: string): Promise<string>;
    /**
     * Decrypts a string using Electron's
     * [`safeStorage`](https://www.electronjs.org/docs/latest/api/safe-storage) API. Transforms the
     * input base64-encoded string to a buffer using [`Buffer.from(text,
     * 'base64')`](https://nodejs.org/api/buffer.html#static-method-bufferfromstring-encoding).
     *
     * This method throws if the decryption mechanism is not available such as on Linux without a
     * supported package installed. See
     * [`safeStorage`](https://www.electronjs.org/docs/latest/api/safe-storage) for more information.
     *
     * Note that this encryption mechanism is not transferrable between computers. We recommend using
     * it with `papi.storage` methods to store data safely.
     *
     * WARNING: The primary purpose of this service is to enable extensions to encrypt and decrypt
     * data to be stored securely in local files. It is not intended to protect data passed over a
     * network connection. Please note that using this service passes the unencrypted string between
     * local processes using the PAPI WebSocket.
     *
     * @param encryptedText String to decrypt. This string should have been encrypted by
     *   `papi.dataProtection.encryptString`
     * @returns Decrypted string
     */
    decryptString(encryptedText: string): Promise<string>;
    /**
     * Returns `true` if encryption is currently available. Returns `false` if the decryption
     * mechanism is not available such as on Linux without a supported package installed. See
     * Electron's [`safeStorage`](https://www.electronjs.org/docs/latest/api/safe-storage) API for
     * more information.
     *
     * WARNING: The primary purpose of this service is to enable extensions to encrypt and decrypt
     * data to be stored securely in local files. It is not intended to protect data passed over a
     * network connection. Please note that using this service passes the unencrypted string between
     * local processes using the PAPI WebSocket.
     *
     * @returns `true` if encryption is currently available; `false` otherwise
     */
    isEncryptionAvailable(): Promise<boolean>;
  }
  export const dataProtectionServiceNetworkObjectName = 'DataProtectionService';
}
declare module 'shared/services/data-protection.service' {
  import { IDataProtectionService } from 'shared/models/data-protection.service-model';
  /**
   *
   * Provides functions related to encrypting and decrypting strings like user data, secrets, etc.
   *
   * Uses Electron's [`safeStorage`](https://www.electronjs.org/docs/latest/api/safe-storage) API.
   *
   * Note that these encryption mechanisms are not transferrable between computers. We recommend using
   * them with `papi.storage` methods to store data safely.
   *
   * WARNING: The primary purpose of this service is to enable extensions to encrypt and decrypt data
   * to be stored securely in local files. It is not intended to protect data passed over a network
   * connection. Please note that using this service passes the unencrypted string between local
   * processes using the PAPI WebSocket.
   */
  export const dataProtectionService: IDataProtectionService;
  export default dataProtectionService;
}
declare module 'shared/services/app.service' {
  import { IAppService } from 'shared/services/app.service-model';
  /**
   *
   * Provides information about this app like name and version.
   */
  export const appService: IAppService;
}
declare module '@papi/backend' {
  /**
   * Unified module for accessing API features in the extension host.
   *
   * WARNING: DO NOT IMPORT papi IN ANY FILE THAT papi IMPORTS AND EXPOSES.
   */
  import * as commandService from 'shared/services/command.service';
  import { PapiNetworkService } from 'shared/services/network.service';
  import { WebViewServiceType } from 'shared/services/web-view.service-model';
  import { PapiWebViewProviderService } from 'shared/services/web-view-provider.service';
  import { InternetService } from 'shared/services/internet.service';
  import { DataProviderService } from 'shared/services/data-provider.service';
  import { DataProviderEngine as PapiDataProviderEngine } from 'shared/models/data-provider-engine.model';
  import { ProjectDataProviderEngine as PapiProjectDataProviderEngine } from 'shared/models/project-data-provider-engine.model';
  import { BaseProjectDataProviderEngine as PapiBaseProjectDataProviderEngine } from 'shared/models/base-project-data-provider-engine.model';
  import { LayeringProjectDataProviderEngineFactory as PapiLayeringProjectDataProviderEngineFactory } from 'shared/models/project-data-provider-engine-factory.model';
  import { PapiBackendProjectDataProviderService } from 'shared/services/project-data-provider.service';
  import { ExtensionStorageService } from 'extension-host/services/extension-storage.service';
  import { ProjectLookupServiceType } from 'shared/models/project-lookup.service-model';
  import { DialogService } from 'shared/services/dialog.service-model';
  import { IMenuDataService } from 'shared/services/menu-data.service-model';
  import { IDatabaseService } from 'shared/services/database.service-model';
  import { IContextKeysService } from 'shared/services/context-keys.service-model';
  import { IScrollGroupService } from 'shared/services/scroll-group.service-model';
  import { ILocalizationService } from 'shared/services/localization.service-model';
  import { BackendNetworkObjectService } from 'shared/services/network-object.service';
  import { NetworkObjectStatusServiceType } from 'shared/models/network-object-status.service-model';
  import { ISettingsService } from 'shared/services/settings.service-model';
  import { IWindowService } from 'shared/services/window.service-model';
  import { IThemeService } from 'shared/services/theme.service-model';
  import { IProjectSettingsService } from 'shared/services/project-settings.service-model';
  import { WebViewFactory as PapiWebViewFactory } from 'shared/models/web-view-factory.model';
  import { INotificationService } from 'shared/models/notification.service-model';
  const papi: {
    /**
     *
     * Abstract class that provides a placeholder `notifyUpdate` for data provider engine classes. If a
     * data provider engine class extends this class, it doesn't have to specify its own `notifyUpdate`
     * function in order to use `notifyUpdate`.
     *
     * @see {@link IDataProviderEngine} for more information on extending this class.
     */
    DataProviderEngine: typeof PapiDataProviderEngine;
    /**
     *
     * Abstract class that provides a placeholder `notifyUpdate` for Project Data Provider Engine
     * classes. If a Project Data Provider Engine class extends this class, it doesn't have to specify
     * its own `notifyUpdate` function in order to use `notifyUpdate`.
     *
     * Additionally, extending this class informs Intellisense that you can run `notifyUpdate` with the
     * `Setting` data type if needed like so:
     *
     * ```typescript
     * this.notifyUpdate('Setting');
     * ```
     *
     * @see {@link IProjectDataProviderEngine} for more information on extending this class.
     */
    ProjectDataProviderEngine: typeof PapiProjectDataProviderEngine;
    /**
     *
     * Abstract class that provides a placeholder `notifyUpdate` for Base Project Data Provider Engine
     * classes. If a Base Project Data Provider Engine class extends this class, it doesn't have to
     * specify its own `notifyUpdate` function in order to use `notifyUpdate`.
     *
     * Additionally, extending this class informs Intellisense that you can run `notifyUpdate` with the
     * `Setting` data type if needed like so:
     *
     * ```typescript
     * this.notifyUpdate('Setting');
     * ```
     *
     * @see {@link IBaseProjectDataProviderEngine} for more information on extending this class.
     */
    BaseProjectDataProviderEngine: typeof PapiBaseProjectDataProviderEngine;
    /**
     *
     * Abstract class with partial implementation of {@link IProjectDataProviderEngineFactory}
     * specifically for Layering PDPFs. You can extend this class to make creating a Layering PDPF
     * easier.
     *
     * Extending this class automatically fulfills the special requirements for Layering PDPfs, so we
     * highly recommend extending this class. Please see
     * {@link IProjectDataProviderEngineFactory.getAvailableProjects} for more information on the
     * requirements.
     */
    LayeringProjectDataProviderEngineFactory: typeof PapiLayeringProjectDataProviderEngineFactory;
    /**
     *
     * A partial implementation of {@link IWebViewProvider} that includes creating
     * {@link WebViewControllers} for each web view served by the web view provider. This class handles
     * registering, disposing, and making sure there is only one web view controller for each web view
     * for you.
     *
     * You can create a new class extending this abstract class to create a web view provider that
     * serves web views and web view controllers of a specific `webViewType` to facilitate interaction
     * between those web views and other extensions. You can register it with the PAPI using
     * `papi.webViewProviders.register`.
     *
     * If you want to change your existing `IWebViewProvider` from a plain object to extending this
     * class, you will need to change your object's existing method named `getWebView`
     * ({@link IWebViewProvider.getWebView}) to be named `getWebViewDefinition`
     * ({@link WebViewFactory.getWebViewDefinition}), which is a drop-in replacement. You likely do NOT
     * want to overwrite this class's `getWebView` because that will eliminate most of the benefits
     * associated with using this class.
     *
     * @see {@link IWebViewProvider} for more information on extending this class.
     */
    WebViewFactory: typeof PapiWebViewFactory;
    /** This is just an alias for internet.fetch */
    fetch: typeof globalThis.fetch;
    /**
     *
     * Provides information about this app like name and version.
     */
    app: import('shared/services/app.service-model').IAppService;
    /**
     *
     * The command service allows you to exchange messages with other components in the platform. You
     * can register a command that other services and extensions can send you. You can send commands to
     * other services and extensions that have registered commands.
     */
    commands: typeof commandService;
    /**
     *
     * Service for reading and writing context keys: named properties that drive dynamic UI state such
     * as menu item visibility (`when`), enablement (`enabledWhen`), and checked state (`checkedWhen`)
     * declared in menus.json contributions.
     *
     * Context keys live in a single flat, in-memory, cross-process store (the platform shared store),
     * so reads are synchronous — no network calls. Values are ephemeral: they are never persisted and
     * producers must re-publish after a restart.
     *
     * Conventions:
     *
     * - Key format: at least two dot-separated segments of word characters or hyphens
     * - Prefix keys with your extension's name; `platform.` is reserved for the platform
     * - Scoping is by key construction, e.g. `myExt.project.<projectId>.isEditable` — menu expressions
     *   reference these with template variables like `{projectId}`
     * - Each key should have exactly one producer. A key first set in one process can only be updated
     *   from that same process until that process removes the key or disconnects
     * - A producer hands a key over by removing it: any process may set a removed key, and a set that was
     *   refused while another process owned the key is applied once the owner removes it
     *
     * @experimental This constant is unstable and may change or disappear without notice
     */
    contextKeys: IContextKeysService;
    /**
     *
     * Provides functions related to encrypting and decrypting strings like user data, secrets, etc.
     *
     * Uses Electron's [`safeStorage`](https://www.electronjs.org/docs/latest/api/safe-storage) API.
     *
     * Note that these encryption mechanisms are not transferrable between computers. We recommend using
     * them with `papi.storage` methods to store data safely.
     *
     * WARNING: The primary purpose of this service is to enable extensions to encrypt and decrypt data
     * to be stored securely in local files. It is not intended to protect data passed over a network
     * connection. Please note that using this service passes the unencrypted string between local
     * processes using the PAPI WebSocket.
     */
    dataProtection: import('shared/models/data-protection.service-model').IDataProtectionService;
    /**
     *
     * Service exposing various functions related to using webViews
     *
     * WebViews are iframes in the Platform.Bible UI into which extensions load frontend code, either
     * HTML or React components.
     */
    webViews: WebViewServiceType;
    /**
     *
     * Interface for registering webView providers, registering webView controllers, and performing
     * privileged interactions with web views
     */
    webViewProviders: PapiWebViewProviderService;
    /**
     *
     * Prompt the user for responses with dialogs
     */
    dialogs: DialogService;
    /**
     *
     * Service that provides a way to send and receive network events
     */
    network: PapiNetworkService;
    /**
     *
     * Network objects are distributed objects within PAPI for TS/JS objects. @see
     * https://en.wikipedia.org/wiki/Distributed_object
     *
     * Objects registered via {@link networkObjectService.set} are retrievable using
     * {@link networkObjectService.get}.
     *
     * Function calls made on network objects retrieved via {@link networkObjectService.get} are proxied
     * and sent to the original objects registered via {@link networkObjectService.set}. All functions on
     * the registered object are proxied except for constructors, `dispose`, and functions starting with
     * `on` since those should be events (which are not intended to be proxied) based on our naming
     * convention. If you don't want a function to be proxied, don't make it a property of the
     * registered object.
     *
     * Functions on a network object will be called asynchronously by other processes regardless of
     * whether the functions are synchronous or asynchronous, so it is best to make them all
     * asynchronous. All shared functions' arguments and return values must be serializable to be called
     * across processes.
     *
     * When a service registers an object via {@link networkObjectService.set}, it is the responsibility
     * of that service, and only that service, to call `dispose` on that object when it is no longer
     * intended to be shared with other services.
     *
     * When an object is disposed by calling `dispose`, all functions registered with the `onDidDispose`
     * event handler will be called. After an object is disposed, calls to its functions will no longer
     * be proxied to the original object.
     */
    networkObjects: BackendNetworkObjectService;
    /**
     *
     * Provides functions related to the set of available network objects
     */
    networkObjectStatus: NetworkObjectStatusServiceType;
    /**
     *
     * All extensions and services should use this logger to provide a unified output of logs
     */
    logger: Readonly<
      Pick<
        import('electron-log').MainLogger,
        'error' | 'log' | 'warn' | 'info' | 'verbose' | 'debug' | 'silly'
      >
    >;
    /**
     *
     * Service that provides a way to call `fetch` since the original function is not available
     */
    internet: InternetService;
    /**
     *
     * Service that allows extensions to send and receive data to/from other extensions
     */
    dataProviders: DataProviderService;
    /**
     *
     * Service that registers and gets project data providers
     */
    projectDataProviders: PapiBackendProjectDataProviderService;
    /**
     *
     * Provides metadata for projects known by the platform
     *
     * Note: this service runs locally everywhere in the TypeScript processes. It is also exposed on the
     * PAPI websocket. Note these functions are all asynchronous on the PAPI websocket regardless of if
     * their types are synchronous locally.
     */
    projectLookup: ProjectLookupServiceType;
    /**
     *
     * Provides utility functions that project data providers should call when handling project settings
     */
    projectSettings: IProjectSettingsService;
    /**
     *
     * This service provides extensions in the extension host the ability to read/write data based on
     * the extension identity and current user (as identified by the OS). This service will not work
     * within the renderer.
     */
    storage: ExtensionStorageService;
    /** */
    settings: ISettingsService;
    /**
     *
     * Service that allows to interact with the application theme.
     *
     * When accessing `papi.themes` from a WebView, it will have additional functionality. See
     * {@link IThemeServiceLocal}
     */
    themes: IThemeService;
    /**
     *
     * Service that allows to get and store menu data
     */
    menuData: IMenuDataService;
    /**
     *
     * Service that allows to interact with SQLite databases. You can create an instance of a SQLite
     * database connection using `openDatabase`, and then run queries on it using `run` or `select`. You
     * can also attach and detach databases to the current database connection instance using
     * `attachDatabase` and `detachDatabase`.
     *
     * [A database connection](https://www.sqlite.org/c3ref/open.html) is an instance of SQLite pointed
     * to a database file. There may be multiple instances of database connections pointing to the same
     * file, and one instance of a database connection may have additional database files attached to
     * it.
     *
     * Make sure to call `closeDatabase` on any database connection you open with `openDatabase` to
     * avoid memory leaks.
     */
    database: IDatabaseService;
    /**
     *
     * Provides functions related to scroll groups and Scripture references at those scroll groups
     */
    scrollGroups: IScrollGroupService;
    /**
     *
     * Service that allows to get and store localizations
     */
    localization: ILocalizationService;
    /**
     *
     * Service that sends notifications to users in the UI
     */
    notifications: INotificationService;
    /**
     *
     * Service for interacting with an application window. Every window hosts its own, so a call from a
     * renderer acts on the window it runs in.
     *
     * The extension host is in no window, so a call made there acts on the window that most recently
     * had focus — `platform.getFocusedWindowId`, which stays set while the application is in the
     * background. Two calls can answer for different windows, and a subscription binds to the window
     * focused when it was made rather than following focus afterwards. If there is no focused window,
     * or the focused window has not registered its window service — either because it is still starting
     * or because it has just gone away — the call throws rather than falling back to another window.
     *
     * This is a different resolver from the one the `windowServiceProviderName` doc describes: the bare
     * unscoped name goes through the router; `papi.window` does not.
     */
    window: IWindowService;
  };
  export default papi;
  /**
   *
   * Abstract class that provides a placeholder `notifyUpdate` for data provider engine classes. If a
   * data provider engine class extends this class, it doesn't have to specify its own `notifyUpdate`
   * function in order to use `notifyUpdate`.
   *
   * @see {@link IDataProviderEngine} for more information on extending this class.
   */
  export const DataProviderEngine: typeof PapiDataProviderEngine;
  /**
   *
   * Abstract class that provides a placeholder `notifyUpdate` for Project Data Provider Engine
   * classes. If a Project Data Provider Engine class extends this class, it doesn't have to specify
   * its own `notifyUpdate` function in order to use `notifyUpdate`.
   *
   * Additionally, extending this class informs Intellisense that you can run `notifyUpdate` with the
   * `Setting` data type if needed like so:
   *
   * ```typescript
   * this.notifyUpdate('Setting');
   * ```
   *
   * @see {@link IProjectDataProviderEngine} for more information on extending this class.
   */
  export const ProjectDataProviderEngine: typeof PapiProjectDataProviderEngine;
  /**
   *
   * Abstract class that provides a placeholder `notifyUpdate` for Base Project Data Provider Engine
   * classes. If a Base Project Data Provider Engine class extends this class, it doesn't have to
   * specify its own `notifyUpdate` function in order to use `notifyUpdate`.
   *
   * Additionally, extending this class informs Intellisense that you can run `notifyUpdate` with the
   * `Setting` data type if needed like so:
   *
   * ```typescript
   * this.notifyUpdate('Setting');
   * ```
   *
   * @see {@link IBaseProjectDataProviderEngine} for more information on extending this class.
   */
  export const BaseProjectDataProviderEngine: typeof PapiBaseProjectDataProviderEngine;
  /**
   *
   * Abstract class with partial implementation of {@link IProjectDataProviderEngineFactory}
   * specifically for Layering PDPFs. You can extend this class to make creating a Layering PDPF
   * easier.
   *
   * Extending this class automatically fulfills the special requirements for Layering PDPfs, so we
   * highly recommend extending this class. Please see
   * {@link IProjectDataProviderEngineFactory.getAvailableProjects} for more information on the
   * requirements.
   */
  export const LayeringProjectDataProviderEngineFactory: typeof PapiLayeringProjectDataProviderEngineFactory;
  /**
   *
   * A partial implementation of {@link IWebViewProvider} that includes creating
   * {@link WebViewControllers} for each web view served by the web view provider. This class handles
   * registering, disposing, and making sure there is only one web view controller for each web view
   * for you.
   *
   * You can create a new class extending this abstract class to create a web view provider that
   * serves web views and web view controllers of a specific `webViewType` to facilitate interaction
   * between those web views and other extensions. You can register it with the PAPI using
   * `papi.webViewProviders.register`.
   *
   * If you want to change your existing `IWebViewProvider` from a plain object to extending this
   * class, you will need to change your object's existing method named `getWebView`
   * ({@link IWebViewProvider.getWebView}) to be named `getWebViewDefinition`
   * ({@link WebViewFactory.getWebViewDefinition}), which is a drop-in replacement. You likely do NOT
   * want to overwrite this class's `getWebView` because that will eliminate most of the benefits
   * associated with using this class.
   *
   * @see {@link IWebViewProvider} for more information on extending this class.
   */
  export const WebViewFactory: typeof PapiWebViewFactory;
  /** This is just an alias for internet.fetch */
  export const fetch: typeof globalThis.fetch;
  /**
   *
   * Provides information about this app like name and version.
   */
  export const app: import('shared/services/app.service-model').IAppService;
  /**
   *
   * The command service allows you to exchange messages with other components in the platform. You
   * can register a command that other services and extensions can send you. You can send commands to
   * other services and extensions that have registered commands.
   */
  export const commands: typeof commandService;
  /**
   *
   * Service for reading and writing context keys: named properties that drive dynamic UI state such
   * as menu item visibility (`when`), enablement (`enabledWhen`), and checked state (`checkedWhen`)
   * declared in menus.json contributions.
   *
   * Context keys live in a single flat, in-memory, cross-process store (the platform shared store),
   * so reads are synchronous — no network calls. Values are ephemeral: they are never persisted and
   * producers must re-publish after a restart.
   *
   * Conventions:
   *
   * - Key format: at least two dot-separated segments of word characters or hyphens
   * - Prefix keys with your extension's name; `platform.` is reserved for the platform
   * - Scoping is by key construction, e.g. `myExt.project.<projectId>.isEditable` — menu expressions
   *   reference these with template variables like `{projectId}`
   * - Each key should have exactly one producer. A key first set in one process can only be updated
   *   from that same process until that process removes the key or disconnects
   * - A producer hands a key over by removing it: any process may set a removed key, and a set that was
   *   refused while another process owned the key is applied once the owner removes it
   *
   * @experimental This constant is unstable and may change or disappear without notice
   */
  export const contextKeys: IContextKeysService;
  /**
   *
   * Provides functions related to encrypting and decrypting strings like user data, secrets, etc.
   *
   * Uses Electron's [`safeStorage`](https://www.electronjs.org/docs/latest/api/safe-storage) API.
   *
   * Note that these encryption mechanisms are not transferrable between computers. We recommend using
   * them with `papi.storage` methods to store data safely.
   *
   * WARNING: The primary purpose of this service is to enable extensions to encrypt and decrypt data
   * to be stored securely in local files. It is not intended to protect data passed over a network
   * connection. Please note that using this service passes the unencrypted string between local
   * processes using the PAPI WebSocket.
   */
  export const dataProtection: import('shared/models/data-protection.service-model').IDataProtectionService;
  /**
   *
   * Service exposing various functions related to using webViews
   *
   * WebViews are iframes in the Platform.Bible UI into which extensions load frontend code, either
   * HTML or React components.
   */
  export const webViews: WebViewServiceType;
  /**
   *
   * Interface for registering webView providers, registering webView controllers, and performing
   * privileged interactions with web views
   */
  export const webViewProviders: PapiWebViewProviderService;
  /**
   *
   * Prompt the user for responses with dialogs
   */
  export const dialogs: DialogService;
  /**
   *
   * Service that provides a way to send and receive network events
   */
  export const network: PapiNetworkService;
  /**
   *
   * Network objects are distributed objects within PAPI for TS/JS objects. @see
   * https://en.wikipedia.org/wiki/Distributed_object
   *
   * Objects registered via {@link networkObjectService.set} are retrievable using
   * {@link networkObjectService.get}.
   *
   * Function calls made on network objects retrieved via {@link networkObjectService.get} are proxied
   * and sent to the original objects registered via {@link networkObjectService.set}. All functions on
   * the registered object are proxied except for constructors, `dispose`, and functions starting with
   * `on` since those should be events (which are not intended to be proxied) based on our naming
   * convention. If you don't want a function to be proxied, don't make it a property of the
   * registered object.
   *
   * Functions on a network object will be called asynchronously by other processes regardless of
   * whether the functions are synchronous or asynchronous, so it is best to make them all
   * asynchronous. All shared functions' arguments and return values must be serializable to be called
   * across processes.
   *
   * When a service registers an object via {@link networkObjectService.set}, it is the responsibility
   * of that service, and only that service, to call `dispose` on that object when it is no longer
   * intended to be shared with other services.
   *
   * When an object is disposed by calling `dispose`, all functions registered with the `onDidDispose`
   * event handler will be called. After an object is disposed, calls to its functions will no longer
   * be proxied to the original object.
   */
  export const networkObjects: BackendNetworkObjectService;
  /**
   *
   * Provides functions related to the set of available network objects
   */
  export const networkObjectStatus: NetworkObjectStatusServiceType;
  /**
   *
   * All extensions and services should use this logger to provide a unified output of logs
   */
  export const logger: Readonly<
    Pick<
      import('electron-log').MainLogger,
      'error' | 'log' | 'warn' | 'info' | 'verbose' | 'debug' | 'silly'
    >
  >;
  /**
   *
   * Service that provides a way to call `fetch` since the original function is not available
   */
  export const internet: InternetService;
  /**
   *
   * Service that allows extensions to send and receive data to/from other extensions
   */
  export const dataProviders: DataProviderService;
  /**
   *
   * Service that registers and gets project data providers
   */
  export const projectDataProviders: PapiBackendProjectDataProviderService;
  /**
   *
   * Provides metadata for projects known by the platform
   *
   * Note: this service runs locally everywhere in the TypeScript processes. It is also exposed on the
   * PAPI websocket. Note these functions are all asynchronous on the PAPI websocket regardless of if
   * their types are synchronous locally.
   */
  export const projectLookup: ProjectLookupServiceType;
  /**
   *
   * Provides utility functions that project data providers should call when handling project settings
   */
  export const projectSettings: IProjectSettingsService;
  /**
   *
   * This service provides extensions in the extension host the ability to read/write data based on
   * the extension identity and current user (as identified by the OS). This service will not work
   * within the renderer.
   */
  export const storage: ExtensionStorageService;
  /** */
  export const settings: ISettingsService;
  /**
   *
   * Service that allows to interact with the application theme.
   *
   * When accessing `papi.themes` from a WebView, it will have additional functionality. See
   * {@link IThemeServiceLocal}
   */
  export const themes: IThemeService;
  /**
   *
   * Service that allows to get and store menu data
   */
  export const menuData: IMenuDataService;
  /**
   *
   * Service that allows to interact with SQLite databases. You can create an instance of a SQLite
   * database connection using `openDatabase`, and then run queries on it using `run` or `select`. You
   * can also attach and detach databases to the current database connection instance using
   * `attachDatabase` and `detachDatabase`.
   *
   * [A database connection](https://www.sqlite.org/c3ref/open.html) is an instance of SQLite pointed
   * to a database file. There may be multiple instances of database connections pointing to the same
   * file, and one instance of a database connection may have additional database files attached to
   * it.
   *
   * Make sure to call `closeDatabase` on any database connection you open with `openDatabase` to
   * avoid memory leaks.
   */
  export const database: IDatabaseService;
  /**
   *
   * Provides functions related to scroll groups and Scripture references at those scroll groups
   */
  export const scrollGroups: IScrollGroupService;
  /**
   *
   * Service that allows to get and store localizations
   */
  export const localization: ILocalizationService;
  /**
   *
   * Service that sends notifications to users in the UI
   */
  export const notifications: INotificationService;
  /**
   *
   * Service for interacting with an application window. Every window hosts its own, so a call from a
   * renderer acts on the window it runs in.
   *
   * The extension host is in no window, so a call made there acts on the window that most recently
   * had focus — `platform.getFocusedWindowId`, which stays set while the application is in the
   * background. Two calls can answer for different windows, and a subscription binds to the window
   * focused when it was made rather than following focus afterwards. If there is no focused window,
   * or the focused window has not registered its window service — either because it is still starting
   * or because it has just gone away — the call throws rather than falling back to another window.
   *
   * This is a different resolver from the one the `windowServiceProviderName` doc describes: the bare
   * unscoped name goes through the router; `papi.window` does not.
   */
  export const window: IWindowService;
}
declare module 'extension-host/extension-types/extension.interface' {
  import { UnsubscriberAsync } from 'platform-bible-utils';
  import { ExecutionActivationContext } from 'extension-host/extension-types/extension-activation-context.model';
  /** Interface for all extensions to implement */
  export interface IExtension {
    /**
     * Sets up this extension! Runs when paranext wants this extension to activate. For example,
     * activate() should register commands for this extension
     *
     * @param context Data and utilities that are specific to this particular extension
     */
    activate: (context: ExecutionActivationContext) => Promise<void>;
    /**
     * Deactivate anything in this extension that is not covered by the registrations in the context
     * object given to activate().
     *
     * @returns Promise that resolves to true if successfully deactivated
     */
    deactivate?: UnsubscriberAsync;
  }
}
declare module '@papi/frontend/react' {
  export * from 'renderer/hooks/papi-hooks/index';
}
declare module 'renderer/components/web-view-iframe.util' {
  /**
   * Finds a WebView's iframe element by its `data-web-view-id` attribute. Only an `iframe` counts:
   * other elements carry the same attribute (a WebView tab's header does, for tests to find it) and
   * can come first in the document.
   *
   * @param webViewId The webViewId to search for
   * @returns The iframe element, or null if not found
   */
  export function getWebViewIframe(webViewId: string): HTMLIFrameElement | null;
}
declare module 'renderer/services/overlays/overlay-palette-filter.util' {
  /**
   * Renderer-side palette filtering for the overlay service — the IMPLEMENTATION half that
   * `overlay.service-model.ts` must not carry: the service model is a cross-process CONTRACT, and a
   * runtime value import from `platform-bible-react` there pulled the component library into every
   * consumer of the contract's types.
   */
  import { type PaletteFilterMode } from 'platform-bible-react/experimental';
  import type {
    CommandPaletteItem,
    CommandPaletteRequest,
    PaletteSearchField,
  } from 'renderer/services/overlays/overlay.service-model';
  /**
   * The fields searched when a request declares no `searchFields` of its own: every text field a
   * palette item displays. This is the historical behavior general command palettes rely on (a
   * command is often found by a word from its description); palettes whose label is the whole
   * identity (marker palettes) opt into `['label']` per request instead.
   */
  export const DEFAULT_PALETTE_SEARCH_FIELDS: readonly PaletteSearchField[];
  /**
   * Whether the REQUESTER resolves this palette's filtered list rather than the palette resolving it
   * itself — true for a passive palette and for one that focuses its list.
   *
   * Both render a read-only search box over a host-supplied filter and answer commits from the
   * requester's own list, so both must match HOST-SIDE rather than through cmdk: reimplementing
   * cmdk's fuzzy scorer is the only way the two lists could otherwise agree, and a disagreement
   * commits an item the user cannot see. That host-side rule is {@link PaletteFilterMode} `'passive'`
   * — a label PREFIX match, mirroring PT9's marker dropdown. Derived in one place so the palette's
   * display and the host's commit resolution can never drift apart.
   */
  export function isHostDrivenPalette(
    request: Pick<CommandPaletteRequest, 'passive' | 'focusTarget'>,
  ): boolean;
  /** The {@link PaletteFilterMode} a request's palette filters by. */
  export function getPaletteFilterMode(
    request: Pick<CommandPaletteRequest, 'passive' | 'focusTarget'>,
  ): PaletteFilterMode;
  /**
   * Filters command palette items by matching `filterText` against each item's text, with
   * per-{@link PaletteFilterMode} semantics and the request's `searchFields` deciding which fields
   * participate. Every leg — including the label leg — runs only when the effective search fields
   * include its field, so a request declaring e.g. `searchFields: ['description']` gets no label
   * matches.
   *
   * - `'passive'` prefix-matches the `label` and never searches the other fields — PT9 marker-dropdown
   *   semantics for in-document marker typing.
   * - `'active'` containment-matches over `searchFields` (default
   *   {@link DEFAULT_PALETTE_SEARCH_FIELDS}): label matches come FIRST, ranked exact-first (exact
   *   label match, then prefix matches, then containment matches, ties keeping their original context
   *   order); items matching only on the other searched fields follow in their original order, so an
   *   exact label match can never be buried under description/badge hits. A MULTI-WORD query
   *   additionally matches items where every whitespace-separated token is contained in SOME searched
   *   field ("insert foot" finds an "Insert footnote" whose phrase appears in no single field); those
   *   token matches follow the whole-phrase matches in their original order.
   *
   * Matching is case-insensitive (custom USFM markers may be capitalized, and search-box input should
   * never be case-picky), and every leg strips the `+` marker-nesting prefix from the filter before
   * comparing (the label leg strips it from labels too — see `stripMarkerNestingPrefix`), so the legs
   * all match the same typed text. Returns `items` unchanged when `filterText` is empty or
   * undefined.
   *
   * Label matching delegates to `filterAndRankPaletteItems` (platform-bible-react), which wraps the
   * editor package's own `filterAndRankItems` — the exact ranking behind the in-editor `\` palette —
   * so the host palette and the editor palette can never disagree about label ordering, and the
   * marker-palette keydown table's zero-match detection counts with the same semantics.
   *
   * This is the single filtering implementation shared by the host-side
   * `commitCommandPaletteSelection` (to resolve the highlighted item) and the command palette
   * component (to render the filtered list) — using one function for both keeps host-side selection
   * and on-screen rendering from disagreeing about which items are visible. Callers thread the
   * request's `searchFields` through so those sites also agree on WHICH fields match.
   *
   * @remarks
   * Matching operates directly on the strings in `items` with no localization of its own. Both
   * callers pass items whose `LocalizeKey` text was already resolved to localized strings when the
   * palette was shown (see `IOverlayService.showCommandPalette`), so host-side filtering, commit
   * resolution, and the rendered list all match against the same display text.
   * @param items The full, unfiltered list of command palette items
   * @param filterText The current filter text, or undefined/empty for no filtering
   * @param mode Which palette flavor's matching semantics to apply
   * @param searchFields Which item text fields to match against; defaults to
   *   {@link DEFAULT_PALETTE_SEARCH_FIELDS}
   * @returns The items matching the filter text under the given mode, label matches ranked
   *   exact-first ahead of other-field matches
   */
  export function filterPaletteItems(
    items: CommandPaletteItem[],
    filterText: string | undefined,
    mode: PaletteFilterMode,
    searchFields?: readonly PaletteSearchField[],
  ): CommandPaletteItem[];
}
declare module 'renderer/services/overlays/overlay-menu-converter' {
  /**
   * Converts menu data service contributions (SingleColumnMenu) into the overlay service's
   * ContextMenuItem[] format for rendering context menus.
   */
  import type { Localized, SingleColumnMenu } from 'platform-bible-utils';
  import type { OverlayContextMenuItem } from 'renderer/components/overlays/overlay-context-menu.component';
  /**
   * Converts a localized SingleColumnMenu from the menu data service into an array of
   * OverlayContextMenuItem objects suitable for the overlay service's context menu rendering.
   *
   * @param menu The localized SingleColumnMenu to convert
   * @returns An array of OverlayContextMenuItem objects
   */
  export function convertContributionToContextMenuItems(
    menu: Localized<SingleColumnMenu>,
  ): OverlayContextMenuItem[];
}
declare module 'renderer/services/overlays/overlay-validation' {
  /**
   * Validation functions for overlay service requests. Validates context menu items count, nesting
   * depth, and label lengths.
   */
  import { type Localized, type MultiColumnMenu } from 'platform-bible-utils';
  import type { OverlayContextMenuItem } from 'renderer/components/overlays/overlay-context-menu.component';
  import {
    CommandPaletteRequest,
    PopoverRequest,
  } from 'renderer/services/overlays/overlay.service-model';
  /**
   * Validates an array of context menu items' count, nesting depth, and label lengths.
   *
   * @param items The context menu items to validate
   * @throws PlatformError with code INVALID_ARGUMENT if validation fails
   */
  export function validateContextMenuItems(items: OverlayContextMenuItem[]): void;
  /**
   * Validates a tab menu and the anchor it opens at: the menu's shape (columns, groups and items as
   * the tab menu reads them), its item count and label lengths, that no submenu contains itself, and
   * that the anchor is a rectangle of finite numbers. The menu comes from a WebView but renders in
   * the window, so anything here that would throw while rendering must be refused up front.
   *
   * @param menu The tab menu to validate
   * @param anchor The rectangle of the menu's trigger
   * @throws PlatformError with code INVALID_ARGUMENT if validation fails
   */
  export function validateTabMenu(menu: Localized<MultiColumnMenu>, anchor: unknown): void;
  /**
   * Recursively validates menu items at a given depth.
   *
   * @param items The menu items to validate
   * @param depth The current nesting depth (0-based)
   * @throws PlatformError with code INVALID_ARGUMENT if validation fails
   */
  export function validateMenuItems(items: OverlayContextMenuItem[], depth: number): void;
  /**
   * Validates a popover request's anchor, content, and options.
   *
   * @param request The popover request to validate
   * @throws PlatformError with code INVALID_ARGUMENT if validation fails
   */
  export function validatePopoverRequest(request: PopoverRequest): void;
  /**
   * Validates a command palette request's items, anchor, and options.
   *
   * @param request The command palette request to validate
   * @throws PlatformError with code INVALID_ARGUMENT if validation fails
   */
  export function validateCommandPaletteRequest(request: CommandPaletteRequest): void;
}
declare module 'renderer/services/overlays/overlay-coordinates' {
  /**
   * Translates iframe-relative coordinates to document-relative coordinates using
   * getBoundingClientRect of the WebView iframe. The platform never scales the iframe element itself
   * (content zoom scales marked areas inside it), so an inner pixel is an outer pixel.
   *
   * @param webViewId The webViewId of the iframe
   * @param position The iframe-relative position
   * @returns The document-relative position
   */
  export function translateCoordinates(
    webViewId: string,
    position: {
      x: number;
      y: number;
    },
  ): {
    x: number;
    y: number;
  };
  /**
   * Clamps a position to the visible viewport with optional padding.
   *
   * @param position The position to clamp
   * @param padding Optional padding from the viewport edges (default 0)
   * @returns The clamped position
   */
  export function clampToViewport(
    position: {
      x: number;
      y: number;
    },
    padding?: number,
  ): {
    x: number;
    y: number;
  };
  /**
   * Checks whether a WebView iframe is currently visible in the viewport (i.e., it is in an active
   * tab and has non-zero dimensions).
   *
   * @param webViewId The webViewId to check
   * @returns True if the iframe is found and visible, false otherwise
   */
  export function isWebViewVisible(webViewId: string): boolean;
  /**
   * Checks whether a document-relative position is currently within the visible viewport. Used to
   * detect when a popover anchor has scrolled out of view.
   *
   * @param position The document-relative position to check
   * @param margin Extra margin outside the viewport to tolerate (default 50px)
   * @returns True if the position is within the viewport (plus margin)
   */
  export function isPositionInViewport(
    position: {
      x: number;
      y: number;
    },
    margin?: number,
  ): boolean;
}
declare module 'renderer/services/overlays/overlay.service-host' {
  import type { ReactElement } from 'react';
  import { IOverlayService } from 'renderer/services/overlays/overlay.service-model';
  /** Resets debounce tracking state. Exported for use in tests only. @internal */
  export function resetDebounceState(): void;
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
  export function showModalDialogOverlay<TReturn>(
    Component: (props: Record<string, unknown>) => ReactElement,
    props: Record<string, unknown>,
    onOverlayCreated?: (overlayId: string) => void,
    webViewId?: string,
  ): Promise<TReturn | undefined>;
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
  export function rejectModalDialogOverlaysOnShutdown(reason: string): void;
  /** The overlay service instance exposed on papi */
  export const overlayService: IOverlayService;
  /**
   * Resets the parent-document pointerdown record and the focus-return state (open overlays' focus
   * records and the last focused tab). Exported for use in tests only, so one test's recorded click
   * cannot correlate with the next test's input signal and no test inherits another's focus state.
   *
   * @internal
   */
  export function resetAppWindowInputState(): void;
  /** Initialize the overlay service. Called during renderer startup. */
  export function startOverlayService(): Promise<void>;
}
declare module 'shared/utils/built-in-themes.util' {
  import {
    ThemeDefinitionExpanded,
    ThemeFamiliesById,
    ThemeFamiliesByIdExpanded,
    ThemeFamily,
  } from 'platform-bible-utils';
  /**
   * Raw un-expanded themes that are built into the software
   *
   * @experimental
   */
  export const THEMES_DATA_OBJECT: ThemeFamiliesById;
  /**
   * Runs {@link expandThemeContribution} on the provided theme families to expand them. Uses the
   * default built-in theme family to back up the `cssVariables` of the provided theme families
   *
   * @param themeFamiliesById Theme families to expand
   * @returns Expanded theme families
   * @experimental
   */
  export function expandThemeFamiliesByIdWithDefault(
    themeFamiliesById: ThemeFamiliesById,
  ): ThemeFamiliesByIdExpanded;
  /**
   * The theme to fall back on when nothing else is known — a profile that has never chosen one, or a
   * stored choice that could not be read
   *
   * @experimental
   */
  export const DEFAULT_THEME: ThemeDefinitionExpanded;
  /**
   * The user-defined theme family every other user-defined family is filled in from
   *
   * @experimental
   */
  export const DEFAULT_USER_THEME_FAMILY: ThemeFamily;
}
declare module 'renderer/services/theme.service' {
  import { IThemeServiceLocal } from 'shared/services/theme.service-model';
  import { PlatformEvent, ThemeDefinitionExpanded } from 'platform-bible-utils';
  /**
   * Event that emits with the new current theme whenever it changes.
   *
   * For this window's own consumers — the document's theme stylesheet — which need the cache to have
   * been updated by the time they react, so subscribing to the host separately would be a race
   * between two deliveries of the same change.
   *
   * @experimental
   */
  export const onDidChangeCurrentTheme: PlatformEvent<ThemeDefinitionExpanded>;
  /**
   * The current application theme, synchronously, for the UI that cannot await a round trip: the
   * document's stylesheet on first load and the stylesheet baked into a new web view's `srcdoc`.
   *
   * @experimental
   */
  export function getCurrentThemeSync(): ThemeDefinitionExpanded;
  /**
   * Start this window's theme service: hand over any theme state stored before the host existed, then
   * subscribe to the host so this window's copy stays current.
   *
   * Handing over first so the subscription's immediate delivery already carries whatever was adopted,
   * rather than the state main had a moment before. A handover that fails must not cost this window
   * the subscription — that would cost it every theme change for the rest of the session, where the
   * failed handover only costs it the theme the user left off at.
   *
   * Neither half is allowed to fail this window's startup. The cache is already usable — it was
   * filled before React rendered — so a host that is slow or missing costs freshness, not
   * correctness, and must not take down the unrelated services that start alongside this one.
   *
   * Only the FIRST subscribe attempt is awaited. This is one of the promises the renderer's startup
   * batch waits on (see `index.tsx`), and the retries back off over several seconds — so awaiting
   * them would put that whole backoff in front of the dock layout in exactly the case where the app
   * is already slow. Nothing downstream depends on the subscription being live.
   *
   * Call once at renderer startup.
   *
   * @experimental
   */
  export function startThemeService(): Promise<void>;
  /**
   * Theme service that is available locally in the renderer only and can perform synchronous
   * operations
   */
  export const localThemeService: IThemeServiceLocal;
}
declare module 'renderer/services/renderer-xml-http-request.service' {
  /** This wraps the browser's XMLHttpRequest implementation to
   * provide better control over internet access. It is isomorphic with the standard XMLHttpRequest,
   * so it should act as a drop-in replacement.
   *
   * Note that Node doesn't have a native implementation, so this is only for the renderer.
   */
  export class PapiRendererXMLHttpRequest implements XMLHttpRequest {
    readonly DONE: 4;
    readonly HEADERS_RECEIVED: 2;
    readonly LOADING: 3;
    readonly OPENED: 1;
    readonly UNSENT: 0;
    abort: () => void;
    addEventListener: <K extends keyof XMLHttpRequestEventMap>(
      type: K,
      listener: (this: XMLHttpRequest, ev: XMLHttpRequestEventMap[K]) => any,
      options?: boolean | AddEventListenerOptions,
    ) => void;
    dispatchEvent: (event: Event) => boolean;
    getAllResponseHeaders: () => string;
    getResponseHeader: (name: string) => string | null;
    open: (
      method: string,
      url: string,
      async?: boolean,
      username?: string | null,
      password?: string | null,
    ) => void;
    onabort: ((this: XMLHttpRequest, ev: ProgressEvent) => any) | null;
    onerror: ((this: XMLHttpRequest, ev: ProgressEvent) => any) | null;
    onload: ((this: XMLHttpRequest, ev: ProgressEvent) => any) | null;
    onloadend: ((this: XMLHttpRequest, ev: ProgressEvent) => any) | null;
    onloadstart: ((this: XMLHttpRequest, ev: ProgressEvent) => any) | null;
    onprogress: ((this: XMLHttpRequest, ev: ProgressEvent) => any) | null;
    onreadystatechange: ((this: XMLHttpRequest, ev: Event) => any) | null;
    ontimeout: ((this: XMLHttpRequest, ev: ProgressEvent) => any) | null;
    overrideMimeType: (mime: string) => void;
    readyState: number;
    removeEventListener: <K extends keyof XMLHttpRequestEventMap>(
      type: K,
      listener: (this: XMLHttpRequest, ev: XMLHttpRequestEventMap[K]) => any,
      options?: boolean | EventListenerOptions,
    ) => void;
    response: any;
    responseText: string;
    responseType: XMLHttpRequestResponseType;
    responseURL: string;
    responseXML: Document | null;
    send: (body?: Document | XMLHttpRequestBodyInit | null) => void;
    setRequestHeader: (name: string, value: string) => void;
    status: number;
    statusText: string;
    timeout: number;
    upload: XMLHttpRequestUpload;
    withCredentials: boolean;
    constructor();
  }
  export default PapiRendererXMLHttpRequest;
}
declare module '@papi/frontend' {
  /**
   * Unified module for accessing API features in the renderer.
   *
   * WARNING: DO NOT IMPORT papi IN ANY FILE THAT papi IMPORTS AND EXPOSES.
   */
  import * as papiReact from '@papi/frontend/react';
  import { PapiRendererWebSocket } from 'renderer/services/renderer-web-socket.service';
  import { INotificationService } from 'shared/models/notification.service-model';
  import { ProjectLookupServiceType } from 'shared/models/project-lookup.service-model';
  import * as commandService from 'shared/services/command.service';
  import { IContextKeysService } from 'shared/services/context-keys.service-model';
  import { DataProviderService } from 'shared/services/data-provider.service';
  import { DialogService } from 'shared/services/dialog.service-model';
  import { InternetService } from 'shared/services/internet.service';
  import { ILocalizationService } from 'shared/services/localization.service-model';
  import { IMenuDataService } from 'shared/services/menu-data.service-model';
  import { PapiNetworkService } from 'shared/services/network.service';
  import { PapiFrontendProjectDataProviderService } from 'shared/services/project-data-provider.service';
  import { IScrollGroupService } from 'shared/services/scroll-group.service-model';
  import { ISettingsService } from 'shared/services/settings.service-model';
  import { IWindowService } from 'shared/services/window.service-model';
  import { IOverlayService } from 'renderer/services/overlays/overlay.service-model';
  import { IThemeServiceLocal } from 'shared/services/theme.service-model';
  import { WebViewServiceType } from 'shared/services/web-view.service-model';
  import { PapiRendererXMLHttpRequest } from 'renderer/services/renderer-xml-http-request.service';
  import { FrontendNetworkObjectService } from 'shared/services/network-object.service';
  import { NetworkObjectStatusServiceType } from 'shared/models/network-object-status.service-model';
  const papi: {
    /** This is just an alias for internet.fetch */
    fetch: typeof globalThis.fetch;
    /** This wraps the browser's WebSocket implementation to provide
     * better control over internet access. It is isomorphic with the standard WebSocket, so it should
     * act as a drop-in replacement.
     *
     * Note that the Node WebSocket implementation is different and not wrapped here.
     */
    WebSocket: typeof PapiRendererWebSocket;
    /** This wraps the browser's XMLHttpRequest implementation to
     * provide better control over internet access. It is isomorphic with the standard XMLHttpRequest,
     * so it should act as a drop-in replacement.
     *
     * Note that Node doesn't have a native implementation, so this is only for the renderer.
     */
    XMLHttpRequest: typeof PapiRendererXMLHttpRequest;
    /**
     *
     * Provides information about this app like name and version.
     */
    app: import('shared/services/app.service-model').IAppService;
    /**
     *
     * The command service allows you to exchange messages with other components in the platform. You
     * can register a command that other services and extensions can send you. You can send commands to
     * other services and extensions that have registered commands.
     */
    commands: typeof commandService;
    /**
     *
     * Service for reading and writing context keys: named properties that drive dynamic UI state such
     * as menu item visibility (`when`), enablement (`enabledWhen`), and checked state (`checkedWhen`)
     * declared in menus.json contributions.
     *
     * Context keys live in a single flat, in-memory, cross-process store (the platform shared store),
     * so reads are synchronous — no network calls. Values are ephemeral: they are never persisted and
     * producers must re-publish after a restart.
     *
     * Conventions:
     *
     * - Key format: at least two dot-separated segments of word characters or hyphens
     * - Prefix keys with your extension's name; `platform.` is reserved for the platform
     * - Scoping is by key construction, e.g. `myExt.project.<projectId>.isEditable` — menu expressions
     *   reference these with template variables like `{projectId}`
     * - Each key should have exactly one producer. A key first set in one process can only be updated
     *   from that same process until that process removes the key or disconnects
     * - A producer hands a key over by removing it: any process may set a removed key, and a set that was
     *   refused while another process owned the key is applied once the owner removes it
     *
     * @experimental This constant is unstable and may change or disappear without notice
     */
    contextKeys: IContextKeysService;
    /**
     *
     * Service exposing various functions related to using webViews
     *
     * WebViews are iframes in the Platform.Bible UI into which extensions load frontend code, either
     * HTML or React components.
     */
    webViews: WebViewServiceType;
    /**
     *
     * Prompt the user for responses with dialogs
     */
    dialogs: DialogService;
    /**
     *
     * Service that provides a way to send and receive network events
     */
    network: PapiNetworkService;
    /**
     *
     * Network objects are distributed objects within PAPI for TS/JS objects. @see
     * https://en.wikipedia.org/wiki/Distributed_object
     *
     * Objects registered via {@link networkObjectService.set} are retrievable using
     * {@link networkObjectService.get}.
     *
     * Function calls made on network objects retrieved via {@link networkObjectService.get} are proxied
     * and sent to the original objects registered via {@link networkObjectService.set}. All functions on
     * the registered object are proxied except for constructors, `dispose`, and functions starting with
     * `on` since those should be events (which are not intended to be proxied) based on our naming
     * convention. If you don't want a function to be proxied, don't make it a property of the
     * registered object.
     *
     * Functions on a network object will be called asynchronously by other processes regardless of
     * whether the functions are synchronous or asynchronous, so it is best to make them all
     * asynchronous. All shared functions' arguments and return values must be serializable to be called
     * across processes.
     *
     * When a service registers an object via {@link networkObjectService.set}, it is the responsibility
     * of that service, and only that service, to call `dispose` on that object when it is no longer
     * intended to be shared with other services.
     *
     * When an object is disposed by calling `dispose`, all functions registered with the `onDidDispose`
     * event handler will be called. After an object is disposed, calls to its functions will no longer
     * be proxied to the original object.
     */
    networkObjects: FrontendNetworkObjectService;
    /**
     *
     * Provides functions related to the set of available network objects
     */
    networkObjectStatus: NetworkObjectStatusServiceType;
    /**
     *
     * All extensions and services should use this logger to provide a unified output of logs
     */
    logger: import('electron-log').MainLogger & {
      default: import('electron-log').MainLogger;
    };
    /**
     *
     * Service that provides a way to call `fetch` since the original function is not available
     */
    internet: InternetService;
    /**
     *
     * Service that allows extensions to send and receive data to/from other extensions
     */
    dataProviders: DataProviderService;
    /**
     *
     * Service that gets project data providers
     */
    projectDataProviders: PapiFrontendProjectDataProviderService;
    /**
     *
     * Provides metadata for projects known by the platform
     *
     * Note: this service runs locally everywhere in the TypeScript processes. It is also exposed on the
     * PAPI websocket. Note these functions are all asynchronous on the PAPI websocket regardless of if
     * their types are synchronous locally.
     */
    projectLookup: ProjectLookupServiceType;
    /**
     *
     * React hooks that enable interacting with the `papi` in React components more easily.
     */
    react: typeof papiReact;
    /** */
    settings: ISettingsService;
    /**
     *
     * Service that allows to interact with the application theme.
     *
     * When accessing `papi.themes` from a WebView, it will have additional functionality. See
     * {@link IThemeServiceLocal}
     */
    themes: IThemeServiceLocal;
    /**
     *
     * Service that allows to get and store menu data
     */
    menuData: IMenuDataService;
    /**
     *
     * Provides functions related to scroll groups and Scripture references at those scroll groups
     */
    scrollGroups: IScrollGroupService;
    /**
     *
     * Service that allows to get and store localizations
     */
    localization: ILocalizationService;
    /**
     *
     * Service that sends notifications to users in the UI
     */
    notifications: INotificationService;
    /**
     *
     * Service for interacting with an application window. Every window hosts its own, so a call from a
     * renderer acts on the window it runs in.
     *
     * The extension host is in no window, so a call made there acts on the window that most recently
     * had focus — `platform.getFocusedWindowId`, which stays set while the application is in the
     * background. Two calls can answer for different windows, and a subscription binds to the window
     * focused when it was made rather than following focus afterwards. If there is no focused window,
     * or the focused window has not registered its window service — either because it is still starting
     * or because it has just gone away — the call throws rather than falling back to another window.
     *
     * This is a different resolver from the one the `windowServiceProviderName` doc describes: the bare
     * unscoped name goes through the router; `papi.window` does not.
     */
    window: IWindowService;
    /**
     *
     * Service for showing overlays (context menus, tab menus, popovers, command palettes) that render
     * outside iframe boundaries in the renderer's top-level document. Renderer-only service.
     *
     * Extensions in sandboxed WebView iframes cannot render UI above other content or outside their
     * iframe bounds. This service accepts overlay requests from WebViews, translates their
     * iframe-relative coordinates to document-level coordinates, and renders the overlay in the
     * renderer's React tree. Each method returns a promise that resolves when the user interacts with
     * the overlay or it is dismissed.
     *
     * Only one overlay of each type (context menu, tab menu, popover, command palette) can be active
     * per WebView at a time. Requesting a new overlay of the same type from the same WebView replaces
     * the previous one and rejects its promise with a PlatformError with code ABORTED.
     */
    overlays: IOverlayService;
  };
  export default papi;
  /** This is just an alias for internet.fetch */
  export const fetch: typeof globalThis.fetch;
  /** This wraps the browser's WebSocket implementation to provide
   * better control over internet access. It is isomorphic with the standard WebSocket, so it should
   * act as a drop-in replacement.
   *
   * Note that the Node WebSocket implementation is different and not wrapped here.
   */
  export const WebSocket: typeof PapiRendererWebSocket;
  /** This wraps the browser's XMLHttpRequest implementation to
   * provide better control over internet access. It is isomorphic with the standard XMLHttpRequest,
   * so it should act as a drop-in replacement.
   *
   * Note that Node doesn't have a native implementation, so this is only for the renderer.
   */
  export const XMLHttpRequest: typeof PapiRendererXMLHttpRequest;
  /**
   *
   * Provides information about this app like name and version.
   */
  export const app: import('shared/services/app.service-model').IAppService;
  /**
   *
   * The command service allows you to exchange messages with other components in the platform. You
   * can register a command that other services and extensions can send you. You can send commands to
   * other services and extensions that have registered commands.
   */
  export const commands: typeof commandService;
  /**
   *
   * Service for reading and writing context keys: named properties that drive dynamic UI state such
   * as menu item visibility (`when`), enablement (`enabledWhen`), and checked state (`checkedWhen`)
   * declared in menus.json contributions.
   *
   * Context keys live in a single flat, in-memory, cross-process store (the platform shared store),
   * so reads are synchronous — no network calls. Values are ephemeral: they are never persisted and
   * producers must re-publish after a restart.
   *
   * Conventions:
   *
   * - Key format: at least two dot-separated segments of word characters or hyphens
   * - Prefix keys with your extension's name; `platform.` is reserved for the platform
   * - Scoping is by key construction, e.g. `myExt.project.<projectId>.isEditable` — menu expressions
   *   reference these with template variables like `{projectId}`
   * - Each key should have exactly one producer. A key first set in one process can only be updated
   *   from that same process until that process removes the key or disconnects
   * - A producer hands a key over by removing it: any process may set a removed key, and a set that was
   *   refused while another process owned the key is applied once the owner removes it
   *
   * @experimental This constant is unstable and may change or disappear without notice
   */
  export const contextKeys: IContextKeysService;
  /**
   *
   * Service exposing various functions related to using webViews
   *
   * WebViews are iframes in the Platform.Bible UI into which extensions load frontend code, either
   * HTML or React components.
   */
  export const webViews: WebViewServiceType;
  /**
   *
   * Prompt the user for responses with dialogs
   */
  export const dialogs: DialogService;
  /**
   *
   * Service that provides a way to send and receive network events
   */
  export const network: PapiNetworkService;
  /**
   *
   * Network objects are distributed objects within PAPI for TS/JS objects. @see
   * https://en.wikipedia.org/wiki/Distributed_object
   *
   * Objects registered via {@link networkObjectService.set} are retrievable using
   * {@link networkObjectService.get}.
   *
   * Function calls made on network objects retrieved via {@link networkObjectService.get} are proxied
   * and sent to the original objects registered via {@link networkObjectService.set}. All functions on
   * the registered object are proxied except for constructors, `dispose`, and functions starting with
   * `on` since those should be events (which are not intended to be proxied) based on our naming
   * convention. If you don't want a function to be proxied, don't make it a property of the
   * registered object.
   *
   * Functions on a network object will be called asynchronously by other processes regardless of
   * whether the functions are synchronous or asynchronous, so it is best to make them all
   * asynchronous. All shared functions' arguments and return values must be serializable to be called
   * across processes.
   *
   * When a service registers an object via {@link networkObjectService.set}, it is the responsibility
   * of that service, and only that service, to call `dispose` on that object when it is no longer
   * intended to be shared with other services.
   *
   * When an object is disposed by calling `dispose`, all functions registered with the `onDidDispose`
   * event handler will be called. After an object is disposed, calls to its functions will no longer
   * be proxied to the original object.
   */
  export const networkObjects: FrontendNetworkObjectService;
  /**
   *
   * Provides functions related to the set of available network objects
   */
  export const networkObjectStatus: NetworkObjectStatusServiceType;
  /**
   *
   * All extensions and services should use this logger to provide a unified output of logs
   */
  export const logger: import('electron-log').MainLogger & {
    default: import('electron-log').MainLogger;
  };
  /**
   *
   * Service that provides a way to call `fetch` since the original function is not available
   */
  export const internet: InternetService;
  /**
   *
   * Service that allows extensions to send and receive data to/from other extensions
   */
  export const dataProviders: DataProviderService;
  /**
   *
   * Service that registers and gets project data providers
   */
  export const projectDataProviders: PapiFrontendProjectDataProviderService;
  /**
   *
   * Provides metadata for projects known by the platform
   *
   * Note: this service runs locally everywhere in the TypeScript processes. It is also exposed on the
   * PAPI websocket. Note these functions are all asynchronous on the PAPI websocket regardless of if
   * their types are synchronous locally.
   */
  export const projectLookup: ProjectLookupServiceType;
  /**
   *
   * React hooks that enable interacting with the `papi` in React components more easily.
   */
  export const react: typeof papiReact;
  /** */
  export const settings: ISettingsService;
  /**
   *
   * Service that allows to interact with the application theme.
   *
   * When accessing `papi.themes` from a WebView, it will have additional functionality. See
   * {@link IThemeServiceLocal}
   */
  export const themes: IThemeServiceLocal;
  /**
   *
   * Service that allows to get and store menu data
   */
  export const menuData: IMenuDataService;
  /**
   *
   * Provides functions related to scroll groups and Scripture references at those scroll groups
   */
  export const scrollGroups: IScrollGroupService;
  /**
   *
   * Service that allows to get and store localizations
   */
  export const localization: ILocalizationService;
  /**
   *
   * Service that sends notifications to users in the UI
   */
  export const notifications: INotificationService;
  /**
   *
   * Service for interacting with an application window. Every window hosts its own, so a call from a
   * renderer acts on the window it runs in.
   *
   * The extension host is in no window, so a call made there acts on the window that most recently
   * had focus — `platform.getFocusedWindowId`, which stays set while the application is in the
   * background. Two calls can answer for different windows, and a subscription binds to the window
   * focused when it was made rather than following focus afterwards. If there is no focused window,
   * or the focused window has not registered its window service — either because it is still starting
   * or because it has just gone away — the call throws rather than falling back to another window.
   *
   * This is a different resolver from the one the `windowServiceProviderName` doc describes: the bare
   * unscoped name goes through the router; `papi.window` does not.
   */
  export const window: IWindowService;
  /**
   *
   * Service for showing overlays (context menus, tab menus, popovers, command palettes) that render
   * outside iframe boundaries in the renderer's top-level document. Renderer-only service.
   *
   * Extensions in sandboxed WebView iframes cannot render UI above other content or outside their
   * iframe bounds. This service accepts overlay requests from WebViews, translates their
   * iframe-relative coordinates to document-level coordinates, and renders the overlay in the
   * renderer's React tree. Each method returns a promise that resolves when the user interacts with
   * the overlay or it is dismissed.
   *
   * Only one overlay of each type (context menu, tab menu, popover, command palette) can be active
   * per WebView at a time. Requesting a new overlay of the same type from the same WebView replaces
   * the previous one and rejects its promise with a PlatformError with code ABORTED.
   */
  export const overlays: IOverlayService;
  export type Papi = typeof papi;
}
