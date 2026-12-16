/**
 * Headless driver that translates the auto-sync-blocking store's visible blocked-project set into a
 * per-web-view `isSyncBlocked` flag on the open edit-blockable web views whose project is syncing —
 * the Scripture editor plus the legacy-comment-manager comment views (the editor-anchored comment
 * list and the fixed Column 3 comment panel).
 *
 * This replaces the earlier full-workspace blocking overlay: instead of covering the whole
 * workspace and trapping focus, an automatic (scheduled or session) Send/Receive now blocks only
 * _editing_, and only of the projects actually being synced. Each edit-blockable web view reads
 * `isSyncBlocked` from its own web view state (via `useWebViewState`), folds it into its read-only
 * computation, and shows a slim non-covering notice — the rest of the UI (menus, dialogs,
 * navigation) and every web view of a project that is NOT syncing stays fully usable.
 *
 * A web view is flagged iff its `projectId` is in the store's blocked set; web views with no
 * `projectId` are never flagged. The driver reacts to SET CHANGES (backend snapshots), not a
 * boolean raise/clear: on each store notification it re-applies the current blocked set to every
 * open web view. The store (see auto-sync-blocking-store.ts) provides the show and hide graces, so
 * this driver just mirrors the store's derived visible set onto the web views.
 *
 * While a set is blocking it also flags web views opened mid-block (via `onDidOpenWebView`) and
 * re-flags web views rebuilt mid-block (via `onDidUpdateWebView`) whose project is in the blocked
 * set — both the Scripture editor factory and the comment-view providers force `isSyncBlocked:
 * false` on every rebuild (e.g. `reloadWebView`, an interface-mode switch, or `loadLayout`), so
 * without this a rebuild during a sustained block would come back editable with the notice gone.
 */

import { logger } from '@shared/services/logger.service';
import {
  SavedWebViewDefinition,
  SCRIPTURE_EDITOR_WEBVIEW_TYPE,
} from '@shared/models/web-view.model';
import { deepEqual, getErrorMessage } from 'platform-bible-utils';
import {
  getBlockedProjectIds,
  subscribeToAutoSyncBlocking,
} from '@renderer/services/auto-sync-blocking-store';
import {
  getAllOpenWebViewDefinitionsSync,
  onDidOpenWebView,
  onDidUpdateWebView,
  updateWebViewDefinitionSync,
} from '@renderer/services/web-view.service-shard';

/**
 * Web view types this driver edit-blocks while their project is syncing.
 * `SCRIPTURE_EDITOR_WEBVIEW_TYPE` is a core shared-model constant; the two legacy-comment-manager
 * comment views are hard-coded string literals because core must NOT import from an extension. This
 * intentionally duplicates the type strings the way each extension duplicates its own
 * sync-edit-blocked handling (no cross-boundary imports); if those extension web-view types are
 * ever renamed, update them here to match. Each of these web views reads `isSyncBlocked` from its
 * own web view state and folds it into a read-only / write-disabled mode.
 *
 * Known gap, tracked by PT-4404: `platformScripture.find` is absent. Its Replace / Replace All
 * controls write scripture through the replace PDP, so during an automatic Send/Receive they hit
 * the armed `SendReceiveWriteLock` and are refused with the `(SR_EDIT_BLOCKED)` sentinel. Find
 * shows the "editing is paused" notice when a refusal changed nothing, but its replace controls are
 * not disabled during a sync. Adding it here is only the first of four steps — the provider must
 * scrub the flag on rebuild and the web view must read it and disable its replace controls, the way
 * the comment views do. Note this is reachable in Power mode only: Simple-mode Find hides the
 * replace UI entirely (`hideModeToggle` in find.web-view.tsx), so the always-visible Column 3 Find
 * tab cannot write.
 */
const EDIT_BLOCKABLE_WEB_VIEW_TYPES: ReadonlySet<string> = new Set([
  SCRIPTURE_EDITOR_WEBVIEW_TYPE,
  // legacy-comment-manager `commentListWebViewType` (editor-anchored comment list).
  'legacyCommentManager.commentList',
  // legacy-comment-manager `COMMENT_LIST_PANEL_WEB_VIEW_TYPE` (fixed Column 3 comment panel).
  'legacyCommentManager.commentListPanel',
]);

/**
 * Web view state key edit-blockable web views read to know they are edit-blocked by an automatic
 * sync.
 */
const IS_SYNC_BLOCKED_STATE_KEY = 'isSyncBlocked';

/** True when an edit-blockable web view's project is in the blocked set. No project → never. */
function isWebViewBlocked(
  definition: SavedWebViewDefinition,
  blockedProjectIds: ReadonlySet<string>,
): boolean {
  // Upper-case to match the store's canonical form (setBlockedProjects canonicalizes to upper at
  // ingestion; canonical project ids are upper — ProjectMetadata.Id = id.ToUpperInvariant()), so a
  // casing skew between the editor's projectId and the blocked set can never miss a real block.
  return (
    definition.projectId !== undefined && blockedProjectIds.has(definition.projectId.toUpperCase())
  );
}

/**
 * Sets `isSyncBlocked` on a single edit-blockable web view's saved definition, but only when it
 * differs from the current value — `updateWebViewDefinitionSync` always emits an update event when
 * `state` is present (it is compared by reference), so the equality guard keeps a no-op from
 * rippling through every web view's update subscribers.
 */
function setWebViewSyncBlocked(definition: SavedWebViewDefinition, isBlocked: boolean): void {
  const currentState = definition.state ?? {};
  // Normalize a missing flag to false so init and unblock never write false onto a web view that
  // is already (implicitly) unblocked.
  if (Boolean(currentState[IS_SYNC_BLOCKED_STATE_KEY]) === isBlocked) return;
  try {
    updateWebViewDefinitionSync(definition.id, {
      state: { ...currentState, [IS_SYNC_BLOCKED_STATE_KEY]: isBlocked },
    });
  } catch (e) {
    logger.warn(
      `auto-sync edit-block driver failed to update web view ${definition.id}: ${getErrorMessage(e)}`,
    );
  }
}

/**
 * Applies the blocked set to every currently open edit-blockable web view: each one whose project
 * is in the set is flagged, every other is unflagged. The per-web-view equality guard turns this
 * into a diff — unchanged web views get no write (and thus emit no update event).
 *
 * Returns `true` when the enumeration succeeded and the set was applied, `false` when
 * `getAllOpenWebViewDefinitionsSync` threw and nothing was applied. The caller uses this to avoid
 * recording a set it did not actually apply (see `syncState`): an open-but-unenumerable web view
 * must not be treated as flagged, or the equality guard would short-circuit and leave it
 * unflagged.
 */
function applyBlockedSetToAllWebViews(blockedProjectIds: ReadonlySet<string>): boolean {
  let definitions: SavedWebViewDefinition[];
  try {
    definitions = getAllOpenWebViewDefinitionsSync();
  } catch (e) {
    // The dock layout may not be registered yet at startup; nothing is blocked then, so this is a
    // benign no-op. Logged at debug so a normal startup does not warn.
    logger.debug(
      `auto-sync edit-block driver could not enumerate web views: ${getErrorMessage(e)}`,
    );
    return false;
  }
  definitions.forEach((definition) => {
    if (EDIT_BLOCKABLE_WEB_VIEW_TYPES.has(definition.webViewType))
      setWebViewSyncBlocked(definition, isWebViewBlocked(definition, blockedProjectIds));
  });
  return true;
}

/**
 * Starts the driver: mirrors the auto-sync-blocking store's visible blocked-project set onto every
 * open edit-blockable web view's `isSyncBlocked` state, and — while a set is blocking — onto web
 * views opened or rebuilt mid-block whose project is in the set. Call once at app startup. Returns
 * a cleanup function that stops the driver (it does NOT clear any flags it set; the store clearing
 * to empty is what unblocks the web views).
 */
export function initAutoSyncEditBlockDriver(): () => void {
  let unsubscribeOpen: (() => void) | undefined;
  let unsubscribeUpdate: (() => void) | undefined;
  /** The blocked set we last applied to the web views; lets us skip a no-op notification. */
  let appliedBlockedProjectIds: ReadonlySet<string> = new Set();

  const teardownHandlers = () => {
    if (unsubscribeOpen) {
      unsubscribeOpen();
      unsubscribeOpen = undefined;
    }
    if (unsubscribeUpdate) {
      unsubscribeUpdate();
      unsubscribeUpdate = undefined;
    }
  };

  // Subscribe the mid-block handlers, each closing over the CURRENT blocked set. Because syncState
  // tears the handlers down and rebuilds them on every real transition, the closures always see the
  // latest set — which is what makes partial transitions ({A,B} → {A}) correct.
  const setupHandlers = (blockedProjectIds: ReadonlySet<string>) => {
    const openUnsub = onDidOpenWebView(({ webView }) => {
      if (
        EDIT_BLOCKABLE_WEB_VIEW_TYPES.has(webView.webViewType) &&
        isWebViewBlocked(webView, blockedProjectIds)
      )
        setWebViewSyncBlocked(webView, true);
    });
    // Wrapped because a network-event unsubscriber returns a boolean; keep our own type void.
    unsubscribeOpen = () => {
      openUnsub();
    };

    const updateUnsub = onDidUpdateWebView(({ webView }) => {
      if (!EDIT_BLOCKABLE_WEB_VIEW_TYPES.has(webView.webViewType)) return;
      // Only re-flag web views whose project is blocked; a rebuilt web view of a non-synced project
      // must stay editable.
      if (!isWebViewBlocked(webView, blockedProjectIds)) return;
      // Guard against self-triggering: our own re-flag below calls updateWebViewDefinitionSync, which
      // fires another onDidUpdateWebView. Only act when the definition came back unblocked; once we
      // set it back to true the next event is a no-op, so this cannot loop.
      if (webView.state?.[IS_SYNC_BLOCKED_STATE_KEY]) return;
      setWebViewSyncBlocked(webView, true);
    });
    unsubscribeUpdate = () => {
      updateUnsub();
    };
  };

  const syncState = () => {
    const next = getBlockedProjectIds();
    // No content change → nothing to do. This keeps overlapping identical notifications from
    // needlessly rewriting web views or re-subscribing the handlers.
    if (deepEqual(appliedBlockedProjectIds, next)) return;

    // ORDERING IS LOAD-BEARING: tear the mid-block handlers down BEFORE applying the diff below.
    // Applying the diff issues unflag writes (isSyncBlocked: false) for projects no longer in the
    // blocked set, and `updateWebViewDefinitionSync` fires `onDidUpdateWebView` SYNCHRONOUSLY (the
    // buffered emitter and this subscription resolve to the same underlying PapiNetworkEventEmitter,
    // so a local emit dispatches inline, not on a later tick). A still-live re-flag handler would
    // observe its own unflag write, pass its "came back unblocked" guard, and set the web view
    // straight back to `true` — permanently blocking it. Tearing down first also drops handlers that closed
    // over the STALE set, so the rebuild below re-subscribes over the new one. This is correct for
    // PARTIAL transitions too: on {A,B} → {A}, B's web views unflag with no live handler to bounce
    // them, A's web views keep their flag (the equality guard skips them), and the rebuilt {A}
    // handlers still protect A.
    teardownHandlers();

    // Only advance the applied-set snapshot when the apply actually succeeded. If enumeration threw
    // (open-but-unenumerable web views), applyBlockedSetToAllWebViews returns false having applied
    // nothing; recording `next` anyway would let the equality guard above short-circuit the next
    // notification and leave those web views unflagged for the rest of this block. Leaving the snapshot
    // unchanged lets the next real transition (or the open/update handlers) re-apply.
    if (applyBlockedSetToAllWebViews(next))
      // Snapshot a copy so a later store reassignment can never alias what we think we applied.
      appliedBlockedProjectIds = new Set(next);

    // Re-arm the mid-block handlers over the new set, unless nothing is blocked anymore.
    if (next.size > 0) setupHandlers(next);
  };

  // Reflect the current state immediately (in case a set is already blocking on init), then track.
  syncState();
  const unsubscribeStore = subscribeToAutoSyncBlocking(syncState);

  return () => {
    unsubscribeStore();
    teardownHandlers();
  };
}
