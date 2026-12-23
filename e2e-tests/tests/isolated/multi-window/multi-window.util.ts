/**
 * Shared helpers for the multi-window e2e specs (`multi-window.spec.ts` and
 * `window-layout-persistence.spec.ts`): Electron process output capture, PAPI wrappers for creating
 * windows and waiting for renderer registration, dock-content probes, and the graceful-quit pattern
 * that watches the OS process itself.
 *
 * Everything here follows the suites' shared philosophy: assert only what an outside observer can
 * see — PAPI responses over the WebSocket, page content, process exits, and log lines describing
 * user-visible outcomes — so the implementation underneath can be refactored while the tests keep
 * guarding the behaviour.
 */
import { ElectronApplication, Page, expect } from '@playwright/test';
import {
  killProcessTree,
  sendPapiRequestOnce,
  waitForDockLayoutLoaded,
  waitForOverlayGone,
  waitForPapiMethodRegistered,
} from '../../../fixtures/helpers';

export const WEBSOCKET_PORT = 8876;

/**
 * Baked web view id of the Home tab slot in the non-noisy dev layout — its identity in the data
 * file (`src/renderer/testing/test-layout.data.ts`, the `DEV_NOISY=false` branch), not a runtime
 * id. Every materialization of a baked layout mints a fresh id for its web views (see
 * `mintFreshWebViewIds` in `src/renderer/components/docking/mint-web-view-ids.util.ts`), so this
 * value never appears in a live `data-web-view-id` — read a window's actual Home tab id off the DOM
 * with {@link getHomeTabWebViewId} instead. No code in these suites reads this constant; it stays
 * here as the documented identity of the slot the other helpers' doc comments point back to.
 */
export const HOME_TAB_UUID = '7fc0e34a-d601-4995-fadc-92daa9ef713f';

// #region log markers shared by both specs

/**
 * Faults that must never appear during any of the exercised flows: an unhandled rejection or
 * exception surfacing in the main process (`src/main/main.ts` process-level handlers), or an event
 * being emitted through an already-disposed emitter (`platform-bible-utils`), which multi-window
 * handover defects surface as.
 */
export const FAULT_MARKERS = [
  'Unhandled promise rejection',
  'Unhandled exception in main process',
  'Emitter is disposed',
];

/**
 * A warn/error-severity line reporting a name collision in the central registry: a window failing
 * to scope its per-window services.
 *
 * Severity is part of the pattern because these phrases reach the captured output two different
 * ways. They are LOGGED, at warn, by `rpc-client.ts` (`registerMethod`, when a client already has
 * the method) and by `rpc-websocket-listener.ts` (a method and a network event colliding on one
 * name) — a logger line is the registry reporting a collision, which is the fault this hunts. They
 * are also THROWN, inside error messages built by `network-object.service.ts`,
 * `data-provider.service.ts`, `web-view-provider.service.ts` and `network.service.ts`, and thrown
 * text reaches this capture at whatever severity its catcher chooses to print it, or untagged
 * inside a stack trace. Bounding the match to warn/error keeps it on the lines that REPORT a
 * collision rather than on the same words quoted in passing.
 */
export const DUPLICATE_REGISTRATION_PATTERN =
  /\[(warn|error)\][^\n]*(already registered|rejected by the central registry)/;

/**
 * Logged by `main.ts` on the way down — the positive control for a collision sweep that runs after
 * a quit.
 *
 * `expect(log).not.toMatch(...)` passes just as happily against output that never arrived, so each
 * sweep asserts something present first, to prove it examined a real corpus.
 *
 * A control must be emitted AFTER {@link captureAppOutput} attaches, not merely be certain to
 * happen. The capture hooks `electronApp.process().stdout` once the app is already running, so
 * every main-process startup line — service registrations included — is emitted before it and is
 * never in the corpus at all. This line is not: {@link quitAndExpectCleanExit} performs the quit
 * that produces it, so it always lands mid-capture.
 */
export const APP_QUITTING_LOG = 'Main process is quitting';

/**
 * The first thing any renderer logs (`src/renderer/index.tsx`) — the positive control for any sweep
 * whose corpus begins before a window is created during the test, whether that corpus is a slice
 * taken from a mark or the whole log of a test that has not quit.
 *
 * {@link APP_QUITTING_LOG} controls sweeps taken after a quit; this one controls the sweeps where
 * the quit has not happened yet. A mark taken a moment too late would otherwise yield an empty
 * slice and a passing assertion.
 *
 * Note the window this refers to is created DURING the test, so its renderer's first line lands
 * well after the capture attached — which is what makes it usable as a control at all.
 */
export const RENDERER_STARTING_LOG = 'Starting renderer';

// #endregion

// #region app output capture

/** Accumulated stdout+stderr of the Electron process, with offset-based slicing. */
export interface AppOutputCapture {
  /** Everything captured so far (ANSI color codes stripped). */
  text(): string;
  /** Opaque offset marking "now"; pass to {@link textFrom} to read only later output. */
  mark(): number;
  /** Everything captured after the given {@link mark} (ANSI color codes stripped). */
  textFrom(offset: number): string;
}

/**
 * Start capturing the Electron process's stdout and stderr. Captures from the moment of the call —
 * output that was already flushed before (early startup) is not included, which every assertion in
 * these suites accounts for by marking an offset before triggering the behaviour it asserts on.
 *
 * Listeners are intentionally not detached: the process (and its stdio streams) is torn down with
 * its Electron instance right after the assertions that read the capture, so there is nothing to
 * leak into.
 */
export function captureAppOutput(electronApp: ElectronApplication): AppOutputCapture {
  let buffer = '';
  const append = (chunk: Buffer | string) => {
    buffer += chunk.toString();
  };
  const proc = electronApp.process();
  proc.stdout?.on('data', append);
  proc.stderr?.on('data', append);
  const stripAnsi = (raw: string) =>
    // Terminal color escape sequences (from chalk in the app's console log transport) would break
    // plain-substring matching, so strip them. The escape character is the point of the pattern.
    // eslint-disable-next-line no-control-regex
    raw.replace(/\u001b\[[0-9;]*m/g, '');
  return {
    text: () => stripAnsi(buffer),
    mark: () => buffer.length,
    textFrom: (offset: number) => stripAnsi(buffer.slice(offset)),
  };
}

/** Number of times `needle` occurs in `haystack` (non-overlapping). */
export function countOccurrences(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

/**
 * Per-test elapsed-time step logger, so the runner output records how long each phase actually took
 * — the evidence for judging whether a pass exercised the intended waits (e.g. a second window's
 * services genuinely coming up) or short-circuited.
 */
export function createStepLogger(prefix: string): (label: string) => void {
  const start = Date.now();
  return (label: string) =>
    console.log(`[${prefix} +${((Date.now() - start) / 1000).toFixed(1)}s] ${label}`);
}

// #endregion

// #region polling

/**
 * Repeatedly run `attempt` until `isAcceptable` accepts its value or `deadlineMs` elapses.
 * Rejections from `attempt` count as "not yet" (the service may legitimately be unreachable
 * mid-handover), so the last error is folded into the timeout message for diagnosis.
 */
export async function pollUntil<T>(
  attempt: () => Promise<T>,
  isAcceptable: (value: T) => boolean,
  deadlineMs: number,
  label: string,
  intervalMs = 1_000,
): Promise<T> {
  const deadline = Date.now() + deadlineMs;
  let lastFailure = 'no attempt settled';
  for (;;) {
    try {
      // Sequential polling: each attempt must settle before the next; parallel attempts would
      // hammer a service that is mid-handover.
      // eslint-disable-next-line no-await-in-loop
      const value = await attempt();
      if (isAcceptable(value)) return value;
      lastFailure = `last value was not acceptable: ${JSON.stringify(value)}`;
    } catch (e) {
      lastFailure = `last attempt rejected: ${e instanceof Error ? e.message : String(e)}`;
    }
    if (Date.now() >= deadline)
      throw new Error(`Timed out after ${deadlineMs} ms waiting for ${label}; ${lastFailure}`);
    // Sequential polling: wait between attempts (see above).
    // eslint-disable-next-line no-await-in-loop
    await new Promise<void>((resolve) => {
      setTimeout(resolve, intervalMs);
    });
  }
}

// #endregion

// #region focused-window routing

/**
 * Per-attempt timeout for one-shot routed PAPI calls. While a routed service's target window is not
 * ready yet, the main process retries its handler lookup for up to ~9 seconds (10 attempts, 1
 * second apart — see `requestWithRetry` in `src/shared/data/rpc.model.ts`) before answering
 * method-not-found, so each attempt needs a budget above that to distinguish "not ready yet" from a
 * transport failure.
 */
const ROUTED_CALL_TIMEOUT_MS = 15_000;

/** Ask the main process which window id it currently routes to. */
export async function getFocusedWindowId(): Promise<string | undefined> {
  return sendPapiRequestOnce<string | undefined>(
    'command:platform.getFocusedWindowId',
    [],
    WEBSOCKET_PORT,
    ROUTED_CALL_TIMEOUT_MS,
  );
}

/**
 * How long {@link focusWindowAndWaitForRouting} keeps asking the display server to activate the
 * window before falling back to delivering the focus notification at the Electron boundary itself.
 * Activation requests that a compositor honors at all are honored within a second or two, so ten
 * seconds of retries means it will not cooperate.
 *
 * Deliberately NOT shared with {@link RAISE_FOCUS_SYNTHESIS_BUDGET_MS} below, though the two do the
 * same thing. The synthetic event satisfies `getFocusedWindowId()` but leaves `win.isFocused()`
 * false, so every second spent synthesizing is a second in which a caller that goes on to assert
 * REAL OS focus cannot be satisfied — and callers do assert exactly that, e.g. the
 * foreground-withholding test in `web-view-move-between-windows.spec.ts`. This budget stays long
 * enough to give a slow-but-cooperating compositor its chance.
 */
const OS_FOCUS_COOPERATION_BUDGET_MS = 10_000;

/**
 * The same fallback for {@link waitForWindowToBeRaised}, which cannot use the budget above.
 *
 * That helper waits on a raise the APP asked for, and the renderer only honors the note such a
 * raise leaves behind for `CROSS_WINDOW_RAISE_FOCUS_CATCH_UP_BOUND_MS` (5000ms,
 * `src/renderer/services/window-activation.util.ts`). A synthetic focus event delivered after that
 * bound finds the note already stale, the catch-up declines it, and the assertion the caller is
 * waiting on can never be satisfied. So this has to stay clearly under that bound — nothing
 * enforces the relationship, which is why it is written down here.
 */
const RAISE_FOCUS_SYNTHESIS_BUDGET_MS = 3000;

/**
 * Give a window focus and wait until the main process routes to it.
 *
 * Two escalation stages, re-issued on every poll attempt:
 *
 * 1. Ask the display server: minimize every other window (a covering window need not be re-raised by a
 *    bare `focus()` call) and request activation of the target.
 * 2. If the display server has not cooperated within {@link OS_FOCUS_COOPERATION_BUDGET_MS}, also emit
 *    the window's `focus` notification directly. Headless/CI compositors (observed on WSLg/Weston)
 *    honor the activation a window gets when it is first shown but ignore programmatic
 *    re-activation of an existing window, so no amount of asking produces the event a real user's
 *    window switch produces. Emitting it simulates the compositor's delivery at the app boundary;
 *    everything the app does with the event — focus tracking, routing target re-resolution, relay
 *    re-pointing — still runs for real, so a break anywhere in that chain still fails the wait.
 *
 * A previously minimized target is restored, so alternating focus between windows is self-healing.
 *
 * @param electronApp The app under test
 * @param windowId Platform id of the window to focus
 * @param options.minimizeOthers Whether stage 1 minimizes every other window. Defaults to `true`.
 *   Pass `false` when the test needs the other windows to stay shown, for example as drop targets
 *   (a minimized window is none). Without the minimizing, a compositor that needs it (Linux CI)
 *   leaves the activation to the stage 2 fallback, so expect the full cooperation budget there.
 */
export async function focusWindowAndWaitForRouting(
  electronApp: ElectronApplication,
  windowId: string,
  { minimizeOthers = true }: { minimizeOthers?: boolean } = {},
): Promise<void> {
  const startTime = Date.now();
  await pollUntil(
    async () => {
      const shouldSimulateFocusDelivery = Date.now() - startTime >= OS_FOCUS_COOPERATION_BUDGET_MS;
      await withPlatformWindow(
        electronApp,
        windowId,
        (win, { BrowserWindow }, { simulateFocusDelivery, shouldMinimizeOthers }) => {
          // Every other window steps aside so the compositor has one candidate to activate
          if (shouldMinimizeOthers)
            BrowserWindow.getAllWindows().forEach((otherWindow) => {
              if (otherWindow !== win && !otherWindow.isMinimized()) otherWindow.minimize();
            });
          if (win.isMinimized()) win.restore();
          win.show();
          win.focus();
          if (simulateFocusDelivery) win.emit('focus');
        },
        {
          simulateFocusDelivery: shouldSimulateFocusDelivery,
          shouldMinimizeOthers: minimizeOthers,
        },
      );
      return getFocusedWindowId();
    },
    (focusedId) => focusedId === windowId,
    30_000,
    `main process to route to window ${windowId}`,
  );
}

/**
 * Wait for the main process to route to `windowId` after something INSIDE THE APP already asked the
 * OS to raise it (`web-view.service-router.ts`'s cross-window reveal calling `focusWindow`) —
 * deliberately never drives focus itself the way {@link focusWindowAndWaitForRouting} does, since
 * doing so would prove this test's own focus-forcing worked rather than the app's raise. Simulates
 * the compositor's own focus delivery only once a cooperation budget elapses without it, for the
 * same reason {@link focusWindowAndWaitForRouting} does: this suite's WSLg/Weston compositor is
 * known to sometimes ignore programmatic re-activation of an already-shown window, regardless of
 * which code inside the app asked for it.
 */
export async function waitForWindowToBeRaised(
  electronApp: ElectronApplication,
  windowId: string,
  timeoutMs: number,
): Promise<void> {
  const startTime = Date.now();
  await pollUntil(
    async () => {
      if (Date.now() - startTime >= RAISE_FOCUS_SYNTHESIS_BUDGET_MS) {
        await withPlatformWindow(electronApp, windowId, (win) => win.emit('focus'));
      }
      return getFocusedWindowId();
    },
    (focusedId) => focusedId === windowId,
    timeoutMs,
    `main process to route to window ${windowId} after it was asked to be raised`,
  );
}

// #endregion

// #region window helpers

/**
 * What an action against a resolved window may use from the main process.
 *
 * Deliberately not the whole `electron` module: a body is serialised and re-instantiated in the
 * main process, so what it can reach is exactly what is handed to it here.
 */
export type PlatformWindowActionContext = {
  BrowserWindow: typeof import('electron').BrowserWindow;
  screen: typeof import('electron').screen;
};

/**
 * Run `action` in the main process against the window carrying the given platform id.
 *
 * Every window is matched on the `windowId` query parameter the main process puts in its renderer
 * URL — the id `getWindowIdOfPage` reads — rather than looked up with `BrowserWindow.fromId`.
 * `fromId` takes Electron's ids, and the platform's id is a durable GUID with no relationship to
 * Electron's numeric `BrowserWindow.id` at all — it does not merely diverge after a relaunch, so
 * `fromId` would answer `undefined` or, worse, a different window. A window whose URL is not yet
 * parseable (one still loading, with an empty URL) is skipped rather than aborting the lookup with
 * an opaque `TypeError`.
 *
 * `action` is sent to the main process as source text, so it must be self-contained: it may use its
 * parameters and nothing from the enclosing scope. Anything it needs from the test goes in `arg`.
 *
 * @param electronApp The app under test
 * @param windowId Platform id of the window to act on
 * @param action What to do with the resolved window. Receives the window, the main-process context,
 *   and `arg`.
 * @param arg A JSON-serialisable value forwarded to `action`
 * @returns Whatever `action` returns
 * @throws If no open window carries `windowId`
 */
export async function withPlatformWindow<TArg, TResult>(
  electronApp: ElectronApplication,
  windowId: string,
  action: (
    win: import('electron').BrowserWindow,
    context: PlatformWindowActionContext,
    arg: TArg,
  ) => TResult,
  arg?: TArg,
): Promise<TResult> {
  return electronApp.evaluate(
    ({ BrowserWindow, screen }, { id, actionSource, actionArg }) => {
      const platformIdOf = (someWindow: { webContents: { getURL: () => string } }) => {
        try {
          return new URL(someWindow.webContents.getURL()).searchParams.get('windowId') ?? undefined;
        } catch {
          return undefined;
        }
      };
      const win = BrowserWindow.getAllWindows().find(
        (someWindow) => platformIdOf(someWindow) === id,
      );
      if (!win) throw new Error(`No window with platform id ${id}`);
      // Re-instantiated from source here because a function cannot cross the evaluate boundary.
      // The surrounding `new Function` gives the body a name to be called by.
      // eslint-disable-next-line no-new-func
      const runAction = new Function(`return (${actionSource});`)();
      return runAction(win, { BrowserWindow, screen }, actionArg);
    },
    { id: windowId, actionSource: action.toString(), actionArg: arg },
  );
}

/**
 * The window's platform id, read from the `windowId` query parameter the main process puts in every
 * renderer URL (`WINDOW_ID` in `src/shared/data/platform.data.ts`).
 *
 * Not Electron's `BrowserWindow.id`, which the platform stopped exporting — anything resolving a
 * window from this value has to match on the same query parameter rather than call
 * `BrowserWindow.fromId`.
 */
export function getWindowIdOfPage(page: Page): string {
  const rawId = new URL(page.url()).searchParams.get('windowId');
  if (!rawId) throw new Error(`Page URL ${page.url()} has no usable windowId query parameter`);
  return rawId;
}

/**
 * The app's renderer pages (windows), in creation order. Filters out any non-app page (e.g. a
 * detached devtools window) by requiring the renderer URL's `windowId` query parameter.
 *
 * Creation order falls out of Playwright's own bookkeeping rather than anything sorted here:
 * `ElectronApplication` keeps its windows in a `Set`, appending each as its `window` event fires,
 * and `windows()` returns them spread from that `Set` — `[...this._windows]` — so the array comes
 * back in insertion (i.e. creation) order already (see
 * `node_modules/playwright-core/lib/client/electron.js`). That is also why `firstWindow()` can take
 * `values().next()`. Platform window ids are durable GUIDs with no ordering relationship to
 * creation, so there is nothing to sort by even if a sort were wanted.
 */
export function getAppPages(electronApp: ElectronApplication): Page[] {
  return electronApp
    .windows()
    .filter((page) => !page.isClosed() && page.url().includes('windowId='));
}

/** What `platform.getWindows` reports for one window (`WindowSummary` in the app's window service). */
export interface ReportedWindow {
  windowId: string;
  label: string;
  isMain: boolean;
}

/**
 * The window list the main process reports over PAPI (`platform.getWindows`). It leaves out a
 * window whose close has begun, so it reflects a closing window before Electron has destroyed it,
 * and it already includes a window that is still starting up.
 */
export async function getReportedWindows(): Promise<ReportedWindow[]> {
  return sendPapiRequestOnce<ReportedWindow[]>(
    'command:platform.getWindows',
    [],
    WEBSOCKET_PORT,
    ROUTED_CALL_TIMEOUT_MS,
  );
}

/**
 * How long a count that must NOT change has to hold, for {@link waitForAppWindowCount}'s
 * `stableForMs`. Whatever would change the count — a close or a new window — starts within main's
 * handling of the command that came just before the check, so two seconds covers the gap between
 * that handling and the first poll with room to spare.
 */
export const WINDOW_COUNT_STABLE_MS = 2_000;

/**
 * Wait until the app has exactly `expectedCount` windows, as BOTH views of the window set agree:
 * Playwright's pages ({@link getAppPages}) and the main process's own window list
 * ({@link getReportedWindows}).
 *
 * The two only agree once a window has really finished arriving or leaving: a window that is on its
 * way out drops out of the reported list the moment its close begins but stays a page until it is
 * destroyed, and a window that is being created is reported before its page is attached. So
 * agreement on the expected count is the positive signal that a window arrived or left.
 *
 * Agreement on the first poll cannot show that nothing is ABOUT to change, so a caller asserting
 * that a count must not change passes `stableForMs`: the agreeing count must then hold on every
 * poll for that long, and any poll that disagrees restarts the clock — so does a poll that cannot
 * read the reported window list, since it observed nothing and cannot vouch for the count.
 * `timeoutMs` bounds the whole wait, stability included.
 */
export async function waitForAppWindowCount(
  electronApp: ElectronApplication,
  expectedCount: number,
  timeoutMs: number,
  label: string,
  { stableForMs = 0 }: { stableForMs?: number } = {},
): Promise<void> {
  let agreedSince: number | undefined;
  await pollUntil(
    async () => {
      const pages = getAppPages(electronApp).length;
      let reported: number;
      try {
        reported = (await getReportedWindows()).length;
      } catch (error) {
        // A poll that observed nothing cannot count towards the hold: a close or a new window may
        // have come and gone in the gap
        agreedSince = undefined;
        throw error;
      }
      const now = Date.now();
      if (pages === expectedCount && reported === expectedCount) agreedSince ??= now;
      else agreedSince = undefined;
      return { pages, reported, heldMs: agreedSince === undefined ? -1 : now - agreedSince };
    },
    ({ heldMs }) => heldMs >= stableForMs,
    timeoutMs,
    label,
    500,
  );
}

/**
 * Wait until the settings service answers the interface-mode read that main's startup window
 * restore is blocked on. The restore creates the main window first and then blocks on reading
 * `platform.interfaceMode` (which waits on the extension host) before deciding whether to restore
 * the other saved windows (`restoreWindows` in `src/main/main.ts`), so once this answers, the
 * restore is about to create its secondary windows. Nothing observable says when it has finished,
 * so callers asserting "no extra window came back" follow this with {@link waitForAppWindowCount}
 * and `stableForMs`.
 */
export async function waitForInterfaceModeRead(): Promise<void> {
  await pollUntil(
    async () =>
      sendPapiRequestOnce<string | undefined>(
        'object:platform.settingsServiceDataProvider-data.get',
        ['platform.interfaceMode'],
        WEBSOCKET_PORT,
        ROUTED_CALL_TIMEOUT_MS,
      ),
    (mode) => typeof mode === 'string',
    120_000,
    'the settings service to report the interface mode',
  );
}

/**
 * Wait until the app has at least `count` open windows (renderer pages), then return them in
 * creation order (see {@link getAppPages}), each with its React root attached. For asserting
 * "exactly N windows", follow this with a settle period and a {@link getAppPages} length check —
 * this only waits for the count to be reached.
 */
export async function waitForAppPages(
  electronApp: ElectronApplication,
  count: number,
  timeoutMs: number,
): Promise<Page[]> {
  const pages = await pollUntil(
    async () => getAppPages(electronApp),
    (candidate) => candidate.length >= count,
    timeoutMs,
    `${count} app window(s) to be open`,
  );
  await Promise.all(
    pages.map(async (page) => {
      await page.waitForLoadState('domcontentloaded');
      await page.waitForSelector('#root', { state: 'attached', timeout: 60_000 });
    }),
  );
  return pages;
}

/**
 * Create a second application window through the public `platform.createWindow` command and return
 * its Page. The window event listener is armed BEFORE the command is sent, so the new window cannot
 * be missed. The predicate skips any non-app page (e.g. a detached devtools window) by requiring
 * the renderer URL's `windowId` query parameter.
 */
export async function createSecondWindow(electronApp: ElectronApplication): Promise<Page> {
  const windowPromise = electronApp.waitForEvent('window', {
    predicate: (page: Page) => page.url().includes('windowId='),
    timeout: 60_000,
  });
  await sendPapiRequestOnce('command:platform.createWindow', [], WEBSOCKET_PORT, 30_000);
  const page = await windowPromise;
  await page.waitForLoadState('domcontentloaded');
  await page.waitForSelector('#root', { state: 'attached', timeout: 60_000 });
  return page;
}

/**
 * Renderer width, in CSS pixels, at or above which a window's toolbar still renders the chapter and
 * verse of a reference.
 *
 * The toolbar walks a shrink ladder as its content row narrows (`APP_TOOLBAR_SHRINK_THRESHOLDS_PX`
 * in `lib/platform-bible-react/src/components/advanced/toolbar.component.tsx`), and at the ladder's
 * narrowest rung it drops the chapter and verse entirely, leaving the book alone. This sits above
 * that rung's threshold rather than on it, because the observed content row is narrower than the
 * window by its own padding.
 */
const TOOLBAR_REFERENCE_MIN_CSS_PX = 800;

/**
 * Close a window the way the user's ✕ does, and wait for it to go.
 *
 * Deliberately not `window.close()` from the renderer. That destroys the web contents and fires
 * only the past-tense `closed`, so the cancellable `close` never reaches main — and with it none of
 * main's close handler runs: not the shutdown work, not the layout flush, not the close-all
 * question. A test closing that way looks like a user close and exercises none of one.
 *
 * @param electronApp The running app
 * @param page The window to close
 */
export async function closeWindowLikeAUser(
  electronApp: ElectronApplication,
  page: Page,
): Promise<void> {
  const windowId = getWindowIdOfPage(page);
  const pageClosed = page.waitForEvent('close', { timeout: 30_000 });
  await withPlatformWindow(electronApp, windowId, (win) => win.close());
  await pageClosed;
}

/**
 * Widen a window until its toolbar has room to show a reference in full, and return the renderer
 * width that achieved it.
 *
 * A window narrow enough to reach the shrink ladder's narrowest rung shows the book alone, so a
 * spec reading a reference off that toolbar cannot see a chapter or verse there however correctly
 * the navigation reached the window. Every window whose toolbar text is asserted needs this first.
 *
 * Sized to the work area rather than to a fixed number, and size only: this compositor honors sizes
 * exactly but assigns positions itself, and the display is not guaranteed to be any given size.
 */
export async function widenWindowForToolbarReference(
  electronApp: ElectronApplication,
  page: Page,
): Promise<number> {
  const windowId = getWindowIdOfPage(page);
  await withPlatformWindow(electronApp, windowId, (win, { screen }) => {
    // An unmapped window reports stale bounds and ignores the resize.
    if (win.isMinimized()) win.restore();
    const { height, y } = win.getBounds();
    const { workArea } = screen.getDisplayMatching(win.getBounds());
    win.setBounds({ x: workArea.x, y, width: workArea.width, height });
  });
  // The shrink step comes from a `ResizeObserver`, so the label re-renders after the resize lands
  // rather than with it.
  let rendererWidth = 0;
  await expect(async () => {
    rendererWidth = await page.evaluate(() => window.innerWidth);
    expect(rendererWidth).toBeGreaterThanOrEqual(TOOLBAR_REFERENCE_MIN_CSS_PX);
  }).toPass({ timeout: 30_000, intervals: [500] });
  return rendererWidth;
}

/**
 * The window-scoped shard methods a renderer registers, as patterns taking the window id.
 *
 * One per service the main process's routers forward a command or request to. A renderer starts
 * them together, so any one of them proves only that the batch is under way — a spec that drives a
 * command at this window right after the gate needs the shard behind THAT command to have arrived.
 */
const SCOPED_SHARD_METHOD_PATTERNS = [
  (windowId: string) => `^object:DialogService-${windowId}\\.showDialog$`,
  (windowId: string) => `^object:UsersnapService-${windowId}\\.submitIdea$`,
  (windowId: string) => `^object:BookChapterControlService-${windowId}\\.open$`,
  (windowId: string) => `^object:WebViewService-${windowId}\\.openSettingsTab$`,
  (windowId: string) => `^object:platform\\.windowServiceDataProvider-${windowId}-data\\.`,
];

/**
 * Wait until a window's renderer has registered every window-scoped service the main process's
 * routers forward to. Only then can generic-name calls be routed to this window.
 */
export async function waitForRendererRegistered(
  windowId: string,
  timeoutMs: number,
): Promise<void> {
  // Waited on together: the renderer starts them together too, so they arrive within a poll of one
  // another and waiting one after another would spend the timeout budget several times over
  await Promise.all(
    SCOPED_SHARD_METHOD_PATTERNS.map((buildPattern) =>
      waitForPapiMethodRegistered(new RegExp(buildPattern(windowId)), WEBSOCKET_PORT, timeoutMs),
    ),
  );
}

/**
 * Locator for a window's Home tab title, BY ITS TAB TEXT. Every Home tab renders the same title
 * ("Home") whatever id it was minted with, so title text is what identifies it whether it came from
 * the first window's fallback layout or was docked on the fly (see
 * {@link expectWindowDockHasOnlyHomeTab}) — no fixed id survives to key on (see
 * {@link HOME_TAB_UUID}). Locale-independent in these suites because they pin
 * `platform.interfaceLanguage` to English.
 *
 * Scoped to `page` already identifies THAT window's Home tab: each `BrowserWindow` gets its own
 * Playwright `Page`, so page-scoping is the identity boundary, not the tab's id. Matches more than
 * one element only in a window deliberately holding two Home-titled tabs at once (a legacy-layout
 * clone, for instance) — such a site must not use this locator unmodified; see its caller in
 * `window-layout-persistence.spec.ts`'s upgrade test for the pattern that excludes the clone.
 */
export function homeTabTitle(page: Page) {
  return page.locator('.platform-tab-title', { hasText: 'Home' });
}

/**
 * Read the web view id a window's Home tab is CURRENTLY rendering under. Every materialization of
 * the Home tab mints a fresh id (see {@link HOME_TAB_UUID}'s doc), so no fixed constant identifies
 * it — callers that need the id (to prove focus, a persisted layout, or a move tracks THIS Home tab
 * and not some other one) must read it off the live DOM once and compare against the captured value
 * from then on.
 *
 * Resolves through {@link homeTabTitle}, so it carries the same single-match precondition: a page
 * holding more than one Home-titled tab needs its own narrower locator instead of this helper.
 */
export async function getHomeTabWebViewId(page: Page): Promise<string> {
  const title = homeTabTitle(page);
  await expect(title).toBeAttached({ timeout: 60_000 });
  const id = await title.getAttribute('data-web-view-id');
  if (!id) throw new Error('Home tab title has no data-web-view-id attribute');
  return id;
}

/**
 * The tab title element for a web view, by its id.
 *
 * The one place this selector is spelled, so the id is the only thing a caller can get wrong —
 * which matters because a wrong id yields a zero-element locator that blocks until the test times
 * out rather than failing with something that names the cause. Note {@link homeTabTitle} builds the
 * FIXED fallback-layout id, which only the first window's Home tab carries; a window that docks
 * Home on the fly mints its own, and must be looked up by that.
 */
export function webViewTabTitle(page: Page, webViewId: string) {
  return page.locator(`.platform-tab-title[data-web-view-id="${webViewId}"]`);
}

/**
 * The web view ids a window is holding, read off its dock's tab titles
 * (`platform-tab-title.component.tsx` stamps each web view tab with `data-web-view-id`;
 * non-web-view tabs carry no such attribute and are therefore not matched).
 *
 * Tab titles rather than iframes: every tab in the tab bar renders its title whether or not it has
 * ever been the active tab, while rc-dock mounts a tab's pane — and with it the web view's iframe —
 * lazily. A window holding a tab the user has not looked at yet must still count as holding it.
 */
export async function getHeldWebViewIds(page: Page): Promise<string[]> {
  return page
    .locator('.platform-tab-title[data-web-view-id]')
    .evaluateAll((titles) => titles.map((title) => title.getAttribute('data-web-view-id') ?? ''));
}

/**
 * Per-request timeout for a move (`platform.moveWebViewToWindow` /
 * `platform.moveWebViewToNewWindow` — see `src/declarations/papi-shared-types.ts`). A move to a new
 * window pays a whole cold renderer start before it touches the web view — deliberately, so a
 * window that never comes up costs a wait and an error rather than a web view open in no window —
 * and a cold start on a loaded machine can take a minute. A budget shorter than that would report a
 * transport timeout for a move that was still legitimately under way, even for a move whose target
 * is already open and so pays no cold start of its own: it inherits the same CI machines as the
 * moves that do.
 */
export const MOVE_COMMAND_TIMEOUT_MS = 180_000;

/**
 * How long {@link expectWindowDockHasOnlyHomeTab} requires the dock to hold exactly the Home tab
 * before it passes. Anything the window's own layout load brings is already in the DOM by then (the
 * helper waits for that load first), so what this leaves time for is a tab the main process routes
 * in alongside Home. The dock-Home decision and a wrongly-routed extra would both start in main's
 * handling of the same emptiness report, so they arrive close together. Two seconds covers that
 * gap, as {@link WINDOW_COUNT_STABLE_MS} does for a window starting or closing.
 */
const HOME_ONLY_STABLE_MS = 2_000;

/**
 * Assert that a window's dock UI is genuinely up and renders EXACTLY the Home tab: one dock tab,
 * one tab title, one web view iframe, and that tab/iframe is Home. This is the observable shape of
 * a window that starts (or is restored) with nothing of its own to show — see
 * `src/main/services/window-emptiness.util.ts`: a window born empty, or emptied down to nothing,
 * docks Home instead of staying empty.
 *
 * A freshly docked Home tab is not restored from any saved layout, so it gets a new web view id
 * each time — identity here is asserted by title text ("Home"), the same way {@link homeTabTitle}
 * locates any window's Home tab.
 *
 * Fails if the window renders zero tabs (Home never got docked) or more than one tab (something
 * besides Home is also present) — which is exactly what a regression to failing the dock-Home
 * decision, or to loading a default/cloned layout alongside it, would produce.
 */
export async function expectWindowDockHasOnlyHomeTab(page: Page): Promise<void> {
  // The dock container itself must render — "no tabs because the UI never came up" must fail, not
  // pass. Then the startup overlay must clear, signalling async initialization (settings, theme)
  // finished.
  await expect(page.locator('div[class*="dock-layout"]')).toBeAttached({ timeout: 120_000 });
  await waitForOverlayGone(page, 120_000);
  // The window's own layout load is where a default or cloned layout would come from, and it can
  // land after the overlay clears. Once it has finished, everything it brought is in the DOM.
  await waitForDockLayoutLoaded(page, 120_000);
  // Wait for Home itself as the readiness signal, rather than a blind settle before asserting
  // content: the dock-Home decision and the tab's own load both happen asynchronously after the
  // dock container first renders.
  await expect(page.locator('.dock-tab', { hasText: 'Home' })).toHaveCount(1, {
    timeout: 60_000,
  });
  // A tab routed in alongside Home can arrive just after it, so Home must hold the dock alone for a
  // while — on every poll, since any poll that sees more restarts the clock
  let homeAloneSince: number | undefined;
  await pollUntil(
    async () => {
      try {
        const counts = {
          tabs: await page.locator('.dock-tab').count(),
          titles: await page.locator('.platform-tab-title').count(),
          iframes: await page.locator('iframe[data-web-view-id]').count(),
        };
        const now = Date.now();
        if (counts.tabs === 1 && counts.titles === 1 && counts.iframes === 1)
          homeAloneSince ??= now;
        else homeAloneSince = undefined;
        return { ...counts, heldMs: homeAloneSince === undefined ? -1 : now - homeAloneSince };
      } catch (error) {
        // A poll that observed nothing cannot count towards the hold: a second tab may have come
        // and gone in the gap
        homeAloneSince = undefined;
        throw error;
      }
    },
    ({ heldMs }) => heldMs >= HOME_ONLY_STABLE_MS,
    60_000,
    'the dock to hold exactly one tab, one title and one web view iframe',
    250,
  );
  await expect(page.locator('.dock-tab')).toHaveCount(1);
  await expect(page.locator('.platform-tab-title')).toHaveCount(1);
  await expect(page.locator('iframe[data-web-view-id]')).toHaveCount(1);
  await expect(page.locator('iframe[title="Home"]')).toHaveCount(1);
}

// #endregion

// #region graceful quit

/** Exit report of the Electron OS process. */
export interface AppExitResult {
  code: number | undefined;
  signal: string | undefined;
}

/**
 * Bring the app down — a real quit, exactly what File > Exit or Cmd+Q does, or a caller-supplied
 * trigger (see `triggerExit`) — and wait for the Electron OS process to exit, then reap the
 * leftover process group. Returns the exit code/signal for the caller to assert on (a clean quit
 * exits with code 0 and no signal).
 *
 * Watches the OS process itself, not Playwright's ElectronApplication `close` event. That event
 * additionally waits for the process's stdio streams to close, and a graceful dev-mode quit leaves
 * the .NET data provider watcher child alive holding the inherited pipe write-ends — so the event
 * can stay unfired long after Electron has exited cleanly. The child process `exit` event fires on
 * the exit itself, which is the behaviour under test. Armed before quitting.
 *
 * `app.quit()` is scheduled rather than called inline so the evaluate round-trip completes before
 * teardown begins.
 *
 * Pass `triggerExit` to bring the app down some other way — closing a window through its ✕, say. It
 * runs after the exit listener is armed, raced against that listener rather than plain-awaited: a
 * trigger that brings the process down itself can have its own round trip rejected once that
 * process is already gone, and that rejection must not skip the wait below or the reap that follows
 * it.
 *
 * Budget: the quit path is a bounded shutdown-sync attempt (which rejects immediately in this
 * suite's configuration, since no S/R extension is registered) plus bounded child-process waits of
 * a few seconds, so a healthy quit lands well under a minute — but only in that configuration: with
 * an S/R extension registered, the sync's own bound (`AUTO_SYNC_MAX_DURATION_MS`, 600 s) exceeds
 * this whole budget. 120 seconds is slow-machine headroom. A quit that exceeds it means shutdown
 * hung, which is exactly a failure of the behaviour under test. When it does, the tail of `output`
 * (if given) is folded into the timeout error — the captured app output is what can name the
 * statement shutdown is stuck on.
 *
 * Reaping: in dev mode the .NET watcher child survives its Electron parent, holding the inherited
 * stdio pipes open. Killing the leftover process group means nothing leaks into later launches and
 * the runner's own cleanup (which waits on those pipes) cannot stall on it. The group leader is
 * already gone, so any error just means the group is fully dead — the desired state.
 */
export async function quitAppAndWaitForExit(
  electronApp: ElectronApplication,
  output?: AppOutputCapture,
  triggerExit?: () => Promise<void>,
): Promise<AppExitResult> {
  const electronProcess = electronApp.process();
  const processExit = new Promise<AppExitResult>((resolve) => {
    electronProcess.once('exit', (code, signal) =>
      resolve({ code: code ?? undefined, signal: signal ?? undefined }),
    );
  });

  // Armed before the trigger, never after: a trigger whose own round trip outlives the exit would
  // otherwise land the exit before anything is listening, and the wait below would burn its whole
  // budget on an event that already fired.
  //
  // Raced against the exit rather than bare-awaited: a trigger that brings the process down itself
  // (closing the primary through its ✕, say) can have its own round trip rejected with "Target
  // page, context or browser has been closed" once that process is gone — before it ever resolves.
  // The rejection is caught rather than left to settle the race: `Promise.race` resolves OR rejects
  // on whichever promise settles first, so an uncaught rejection here would still be able to win
  // against `processExit` and throw out of this function on a run where the CDP round trip is cut
  // before libuv reaps the child — skipping both the wait below and the process-group reap that
  // follows it. Catching it means this race can only ever resolve — whichever of the two settles
  // first — so the wait and the reap below always run, and the error is kept to report if the
  // trigger failed for a reason unrelated to the exit it caused.
  let triggerError: unknown;
  if (triggerExit)
    await Promise.race([
      triggerExit().catch((e: unknown) => {
        triggerError = e;
      }),
      processExit,
    ]);
  else
    await electronApp.evaluate(({ app }) => {
      setTimeout(() => app.quit(), 0);
    });

  const exitTriggerDescription = triggerExit ? 'the trigger' : 'app.quit()';
  const exitResult = await Promise.race([
    processExit,
    new Promise<never>((_resolve, reject) => {
      setTimeout(() => {
        const outputTail = output?.text().split('\n').slice(-60).join('\n');
        const triggerErrorNote = triggerError
          ? `; trigger failed with: ${triggerError instanceof Error ? triggerError.message : String(triggerError)}`
          : '';
        reject(
          new Error(
            `Electron process did not exit within 120 s of ${exitTriggerDescription}${triggerErrorNote}${
              outputTail ? `; last app output:\n${outputTail}` : ''
            }`,
          ),
        );
      }, 120_000);
    }),
  ]);

  if (electronProcess.pid) killProcessTree(electronProcess.pid, 'SIGKILL');

  return exitResult;
}

/**
 * Sweep a still-running app's output for faults and duplicate registrations.
 *
 * The counterpart to {@link quitAndExpectCleanExit} for a test that never quits.
 * {@link RENDERER_STARTING_LOG} is the positive control: every caller creates a window during the
 * test, so that line lands after the capture attached — without it an empty capture would satisfy
 * both negative assertions and the sweep would examine nothing.
 *
 * @param output The capture taken at the start of the test
 */
export function expectNoFaultsWhileRunning(output: AppOutputCapture): void {
  const log = output.text();
  expect(log).toContain(RENDERER_STARTING_LOG);
  FAULT_MARKERS.forEach((marker) => expect(log).not.toContain(marker));
  expect(log).not.toMatch(DUPLICATE_REGISTRATION_PATTERN);
}

/**
 * The graceful-quit epilogue shared by the multi-window suites: trigger a real quit and wait for
 * the OS process to exit (see {@link quitAppAndWaitForExit}), assert the exit was clean (code 0, no
 * signal), assert the capture actually saw the quit ({@link APP_QUITTING_LOG}, so the sweeps that
 * follow cannot pass vacuously against an empty corpus), then sweep everything the given capture
 * recorded for {@link FAULT_MARKERS} and for warn/error-severity duplicate registrations
 * ({@link DUPLICATE_REGISTRATION_PATTERN}).
 *
 * @param label Prefix for the step-log line recording the exit (e.g. `'phase 1'`).
 */
export async function quitAndExpectCleanExit(
  electronApp: ElectronApplication,
  output: AppOutputCapture,
  logStep: (label: string) => void,
  label: string,
): Promise<void> {
  const exitResult = await quitAppAndWaitForExit(electronApp, output);
  logStep(`${label}: exited with code ${exitResult.code} signal ${exitResult.signal}`);
  expect(exitResult.signal).toBeUndefined();
  expect(exitResult.code).toBe(0);

  const log = output.text();
  // Positive control before BOTH negative sweeps: the quit above produces this line, so its
  // absence means the capture holds nothing and everything below would pass without examining
  // anything. It has to precede the fault sweep too — that sweep is a negative assertion this
  // control backs, not an exception to it.
  expect(log).toContain(APP_QUITTING_LOG);
  FAULT_MARKERS.forEach((marker) => expect(log).not.toContain(marker));
  expect(log).not.toMatch(DUPLICATE_REGISTRATION_PATTERN);
}

// #endregion
