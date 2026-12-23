/**
 * Resolving the shard a routed call should currently run in.
 *
 * Shared by the service routers that forward to "whichever window the user is working in" rather
 * than to a window they were handed, which is every plain forward a router does. See
 * `.context/standards/Architecture.md` § "Service router and service shard".
 */

import { ServiceShardIndex } from '@main/services/service-shard-index';
import {
  getTargetWindowId,
  isWindowAbandoned,
  isWindowClosing,
  isWindowReady,
  isWindowTracked,
} from '@main/services/window-state.service';
import { logger } from '@shared/services/logger.service';
import { Unsubscriber } from 'platform-bible-utils';

/**
 * How long to keep waiting for the shard of a window that routing has already picked.
 *
 * A window becomes routable the moment it registers its WINDOW service, and a renderer starts every
 * one of its shards together in one batch — so what this covers is the scheduling skew between
 * registrations that were all begun at the same moment, not the seconds a renderer takes to start.
 * The wait ends as soon as the announcement arrives, so the bound only ever elapses for a shard
 * that is not coming at all because its own start failed. Long enough that a busy startup does not
 * trip it, short enough that such a window fails visibly instead of hanging.
 *
 * A window whose renderer has not started yet is a different wait: see
 * {@link WINDOW_START_TIMEOUT_MS}.
 */
const SHARD_ANNOUNCEMENT_GRACE_MS = 5000;

/**
 * How long to wait for a shard of a window whose renderer has not started yet.
 *
 * Unlike a window that is already running, such a window has to load the renderer bundle and
 * connect to the network service before it registers anything, which takes several seconds and
 * longer on a slow or busy machine. The wait ends as soon as the shard is announced, so this bound
 * costs time only for a window that never starts. It is kept well under the 30-second default
 * request timeout (the `platform.requestTimeout` setting) so that a caller waiting on a move or an
 * open into such a window normally hears this wait's own error rather than a transport timeout. The
 * caller's clock also covers the steps before this wait, such as creating the window, so a slow
 * creation can still use up the rest of that budget.
 */
export const WINDOW_START_TIMEOUT_MS = 20000;

/**
 * How long {@link resolveShardForWindow} should wait for the shard of a window a caller named.
 *
 * A window that is not answering right now has a whole renderer start ahead of it, so it gets
 * {@link WINDOW_START_TIMEOUT_MS}: one that has never started, and equally one reloading after its
 * renderer died, since a reload loads the bundle and reconnects exactly as a first start does. One
 * that is answering only has registration skew to wait out, the default.
 *
 * The long bound is not proof the window is coming. Nothing ends the wait early for a window whose
 * reload fails, or that is given up on or closed during it: the caller gets the usual "not
 * available" error once the whole bound has run out. And a crashed page's shard can still be listed
 * in the index until it is evicted; a call in that gap is resolved against the listed shard without
 * any wait, whatever this returns.
 *
 * @param windowId The window the caller named
 */
export function getShardAnnouncementTimeoutForWindow(windowId: string): number {
  return isWindowReady(windowId) ? SHARD_ANNOUNCEMENT_GRACE_MS : WINDOW_START_TIMEOUT_MS;
}

/**
 * Start watching for the given window's announcement of its shard of this service.
 *
 * Driven by the index's own announcement rather than by re-checking on a timer: an announcement is
 * the only moment anything learns a shard exists, so this costs nothing while none has arrived and
 * finishes the instant one does.
 *
 * Started BEFORE the first lookup, deliberately. An announcement that lands while that lookup is in
 * flight would otherwise be missed, and the call would then wait out its whole bound for news it
 * had already been given.
 */
function watchForShardAnnouncement<T>(
  shardIndex: ServiceShardIndex<T>,
  windowId: string,
  announcementTimeoutMs: number,
) {
  let settle: (() => void) | undefined;
  const announced = new Promise<void>((resolve) => {
    settle = resolve;
  });
  const unsubscribe: Unsubscriber = shardIndex.onDidAddShard((announcedWindowId) => {
    if (announcedWindowId === windowId) settle?.();
  });
  const announcementTimeout = setTimeout(() => settle?.(), announcementTimeoutMs);
  return {
    /** Resolves when the window announces its shard, or when the wait's bound runs out */
    announced,
    /** Stop watching. Safe whether or not {@link announced} was ever awaited */
    stopWatching() {
      clearTimeout(announcementTimeout);
      unsubscribe();
    },
  };
}

/** The shard a routed call should run in, and the window serving it */
export type TargetWindowShard<T> = {
  /**
   * The window that answered. Travels with the shard because a caller that acts on what one window
   * said has to come back to that same window: the routing target can move between the two calls,
   * and re-deriving it would send the second one somewhere else.
   */
  windowId: string;
  /** That window's shard of the service */
  shard: T;
};

/**
 * Resolve the shard of one specific window, waiting out registration skew the same way routed calls
 * do. For callers that already know which window must answer — a window they just created, or one a
 * caller named — rather than "whichever window the user is working in".
 *
 * @param serviceName Name the service is known by, for the errors this raises
 * @param shardIndex The router's index of the service's shards
 * @param windowId The window whose shard to resolve
 * @param announcementTimeoutMs How long to wait for a shard that has not been announced yet. The
 *   default covers registration skew in a window whose renderer is already running (see
 *   {@link SHARD_ANNOUNCEMENT_GRACE_MS}); a caller whose window may still be starting passes
 *   {@link WINDOW_START_TIMEOUT_MS} or {@link getShardAnnouncementTimeoutForWindow}. The wait ends as
 *   soon as the shard is announced, so a longer bound costs time only when the shard never comes.
 * @throws When the window's shard is not available and is not announced within that time
 */
export async function resolveShardForWindow<T>(
  serviceName: string,
  shardIndex: ServiceShardIndex<T>,
  windowId: string,
  announcementTimeoutMs: number = SHARD_ANNOUNCEMENT_GRACE_MS,
): Promise<T> {
  // Read before resolving rather than after: an entry evicted while the resolve was in flight was
  // still a registration that failed to resolve, not a window that never registered one
  const isIndexed = shardIndex.getShardWindowIds().includes(windowId);
  // Routing picked this window because it registered its WINDOW service, and a renderer starts
  // its shards together in one batch — so a window can be routable while the shard this call
  // needs is a moment behind. Failing on first look would turn that ordinary skew into an error
  // for anything fired at a window in its first instants, which is exactly when a keyboard
  // shortcut or an activating extension is most likely to fire one.
  const shardAnnouncement = isIndexed
    ? undefined
    : watchForShardAnnouncement(shardIndex, windowId, announcementTimeoutMs);

  try {
    let shard = await shardIndex.getShard(windowId);

    if (!shard && shardAnnouncement) {
      logger.debug(
        `${serviceName} for window ${windowId} has not been announced yet; waiting for it before giving up`,
      );
      await shardAnnouncement.announced;
      shard = await shardIndex.getShard(windowId);
    }

    if (shard) return shard;

    if (!isIndexed)
      throw new Error(
        `${serviceName} for window ${windowId} is not available. The renderer may not have started yet.`,
      );

    // The window did register a shard, so "the renderer has not started yet" is the one thing
    // this is not. `networkObjectService.get` reports a genuinely absent object, a request that
    // timed out, and a handler that threw as the same `undefined`, so which of those happened
    // cannot be told from here — but a registered shard failing to resolve means something is
    // wrong beyond startup timing, and nothing else on this path says so.
    logger.warn(
      `The ${serviceName} shard registered by window ${windowId} could not be resolved. The window may have stopped answering, or its shard may have gone away between being found and being called.`,
    );
    throw new Error(
      `${serviceName} for window ${windowId} is registered but could not be resolved.`,
    );
  } finally {
    shardAnnouncement?.stopWatching();
  }
}

/**
 * Why a window a caller named cannot take new content right now, or `undefined` when it can.
 *
 * @param windowId The window the caller named
 * @param isAbandonmentRelevant Whether a window that was given up on counts. Only before the wait:
 *   a window that announced its shard has a page running, and the mark is cleared by a different
 *   shard's registration, so asking afterwards could refuse a window that is coming back.
 */
function getNamedWindowRefusalReason(
  windowId: string,
  isAbandonmentRelevant: boolean,
): string | undefined {
  // A window whose close has been decided is a stale target the caller cannot know about: content
  // put into it would be reported as delivered and then lost when the close lands
  if (isWindowClosing(windowId)) return 'that window is closing';
  // A close that has completed clears the closing mark along with the window, so it is asked apart
  if (!isWindowTracked(windowId)) return 'that window has closed';
  // A window that was given up on will never register anything, so waiting for it only delays the
  // same failure
  if (isAbandonmentRelevant && isWindowAbandoned(windowId))
    return 'that window stopped working and was given up on';
  return undefined;
}

/**
 * Resolve the shard of a window a caller named, for putting content into it: refuse a window that
 * cannot take it, wait for one still starting (see {@link getShardAnnouncementTimeoutForWindow}),
 * and refuse it again if its close was decided, or it went away, during that wait.
 *
 * The check after the wait holds only at the instant it runs. A caller that does further
 * cross-process work before using the shard has to check the window again just before it does.
 *
 * @param serviceName Name the service is known by, for the errors this raises
 * @param shardIndex The router's index of the service's shards
 * @param windowId The window the caller named
 * @param refusal How the caller's refusal message starts, for example `Cannot open X in window 2`;
 *   the reason is appended after a colon
 * @throws When the window cannot take content, or its shard is not available in time
 */
export async function resolveShardForNamedWindow<T>(
  serviceName: string,
  shardIndex: ServiceShardIndex<T>,
  windowId: string,
  refusal: string,
): Promise<T> {
  const reasonBefore = getNamedWindowRefusalReason(windowId, true);
  if (reasonBefore) throw new Error(`${refusal}: ${reasonBefore}.`);

  const shard = await resolveShardForWindow(
    serviceName,
    shardIndex,
    windowId,
    getShardAnnouncementTimeoutForWindow(windowId),
  );

  const reasonAfter = getNamedWindowRefusalReason(windowId, false);
  if (reasonAfter) throw new Error(`${refusal}: ${reasonAfter}.`);
  return shard;
}

/**
 * Resolve the shard of the window a routed call should currently run in, along with the window that
 * serves it.
 *
 * Nothing is cached: the answer changes as the user moves between windows and as windows finish
 * starting, and re-resolving per call is what keeps a router following that without a cache to
 * invalidate.
 *
 * Every way of having no shard throws, rather than answering with nothing. A resolved promise
 * carrying "there was no window" is indistinguishable to a caller from the call having run, and the
 * caller is the only one positioned to retry it or tell a user it did not happen.
 *
 * @param serviceName Name the service is known by, for the errors this raises
 * @param shardIndex The router's index of the service's shards
 * @returns A resolver that answers with the target window's shard or explains why there isn't one
 */
export function createTargetWindowShardResolver<T>(
  serviceName: string,
  shardIndex: ServiceShardIndex<T>,
): () => Promise<TargetWindowShard<T>> {
  return async () => {
    const targetWindowId = getTargetWindowId();
    if (targetWindowId === undefined)
      throw new Error(`No windows available to route ${serviceName} call`);
    return {
      windowId: targetWindowId,
      shard: await resolveShardForWindow(serviceName, shardIndex, targetWindowId),
    };
  };
}

/**
 * Resolve the shard of the window a routed call should currently run in.
 *
 * {@link createTargetWindowShardResolver} without the window id, for the routers that forward one
 * call and never have to come back to the window that served it.
 *
 * @param serviceName Name the service is known by, for the errors this raises
 * @param shardIndex The router's index of the service's shards
 * @returns A resolver that answers with the target window's shard or explains why there isn't one
 */
export function createTargetShardResolver<T>(
  serviceName: string,
  shardIndex: ServiceShardIndex<T>,
): () => Promise<T> {
  const resolveTargetWindowShard = createTargetWindowShardResolver(serviceName, shardIndex);
  return async () => (await resolveTargetWindowShard()).shard;
}
