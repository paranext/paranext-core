import {
  _electron as electron,
  ElectronApplication,
  expect,
  Frame,
  FrameLocator,
  Locator,
  Page,
} from '@playwright/test';
import { execFileSync, type ExecFileSyncOptions } from 'node:child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import WebSocket from 'ws';
import { suppressOnboardingTour } from './onboarding-tour.page';
import { WINDOW_ID_SHAPE_SOURCE } from './window-id-shape';

export const DEFAULT_WEBSOCKET_PORT = 8876;

// Re-exported so the matchers below and the specs that build their own read one shape from one
// place. It is defined in its own import-free module so the drift guard can read it without pulling
// Playwright into the unit suite.
export { WINDOW_ID_SHAPE_SOURCE } from './window-id-shape';

/**
 * Fixed GUID of the bundled sample WEB project (`c-sharp/assets/WEB/Settings.xml` `<Guid>`).
 *
 * Exported because it is a fixture identity, not a per-spec choice: every suite launching with
 * `isolatedProjectRoot` opens this same project, and a copy that drifts from the bundle fails as an
 * opaque `openScriptureEditorForProject` timeout rather than as a wrong-id error.
 */
export const SAMPLE_WEB_PROJECT_ID = '32664dc3288a28df2e2bb75ded887fc8f17a15fb';

/**
 * The window-scoped shard methods a renderer registers, one per service the main process's routers
 * forward a command or request to (see the `*.service-shard.ts` modules).
 *
 * Each gate matches a SCOPED name rather than the generic `dialog:showDialog` or
 * `command:platform.openBookChapterControl`: the main process registers those before it creates any
 * window, so they appear in `rpc.discover` while no renderer exists to serve them. A scoped shard
 * method can only come from a live renderer that finished registering its services. The window id
 * is a durable GUID minted per window, so it is matched as a pattern rather than a fixed string.
 * The `i` flag tolerates either case in the GUID's hex digits.
 *
 * All of them, not just one: a renderer starts its shards together, so any one of them proves only
 * that the batch is under way. A spec that drives a command right after the gate — Ctrl+B, a
 * feedback form, a settings tab — needs the shard behind THAT command to have registered.
 */
const SCOPED_SHARD_METHODS = [
  new RegExp(`^object:DialogService-${WINDOW_ID_SHAPE_SOURCE}\\.showDialog$`, 'i'),
  new RegExp(`^object:UsersnapService-${WINDOW_ID_SHAPE_SOURCE}\\.submitIdea$`, 'i'),
  new RegExp(`^object:BookChapterControlService-${WINDOW_ID_SHAPE_SOURCE}\\.open$`, 'i'),
  new RegExp(`^object:WebViewService-${WINDOW_ID_SHAPE_SOURCE}\\.openSettingsTab$`, 'i'),
];

const RPC_DISCOVER_POLL_INTERVAL_MS = 250;
/** Poll interval of {@link waitForPapiMethodsRegistered}: one `rpc.discover` fetch per round. */
const RPC_DISCOVER_SET_POLL_INTERVAL_MS = 100;
export const PROCESS_READY_TIMEOUT = 120_000;

/**
 * Keep in sync with GET_METHODS from @shared/data/rpc.model Get all methods that are currently
 * registered on the network. Required to be 'rpc.discover' by the OpenRPC specification.
 */
const GET_METHODS = 'rpc.discover';

/**
 * The settings service is exposed as a data-provider network object — data providers append a
 * `-data` suffix to the provider name, so the JSON-RPC method is `object:<providerName>-data.get`.
 */
const SETTINGS_GET_METHOD = 'object:platform.settingsServiceDataProvider-data.get';

/**
 * Subset of the OpenRPC `rpc.discover` result shape used by E2E helpers (see
 * `src/shared/models/openrpc.model` for the full type).
 */
type RpcDiscoverResult = {
  methods?: Array<{ name: string }>;
};

/** Return value from {@link launchElectronApp}. */
export interface ElectronAppContext {
  electronApp: ElectronApplication;
  userDataDir: string;
  /** Resolves when the Electron process closes (registered before yielding to tests). */
  appClosed: Promise<void>;
  /**
   * OS pid of the Electron process, captured at launch time while `electronApp.process()` is
   * guaranteed to work. Teardown falls back to it when Playwright has already disposed the
   * ElectronApplication (where `process()` throws) — disposal usually means the process exited, but
   * that must be verified against the OS rather than assumed.
   */
  appPid?: number;
  /**
   * When true, {@link teardownElectronApp} leaves {@link userDataDir} on disk so a later launch can
   * reuse it. Carried over from {@link LaunchElectronAppOptions.preserveUserDataDir}.
   */
  preserveUserDataDir?: boolean;
}

/**
 * Log tag with the milliseconds elapsed since `startMs`, e.g. `[setup +3412ms]`, so one run's
 * output shows how long each phase of a launch or teardown took. The tag name stays first so a
 * search for `[setup` or `[teardown` still finds every line.
 */
function elapsedTag(tag: string, startMs: number): string {
  return `[${tag} +${Date.now() - startMs}ms]`;
}

/**
 * Resolves after `ms` milliseconds. The one function every inline `setTimeout`-backed delay in this
 * file goes through, so a caller that wants to fake or inject the wait has a single seam instead of
 * a `new Promise((resolve) => setTimeout(resolve, ms))` to spot and swap at each site.
 */
export function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** How many times {@link withMainProcessLinkRetry} tries a call that hit a debugger-link error. */
const MAIN_PROCESS_LINK_ATTEMPTS = 3;

/**
 * Runs `evaluate` — an `electronApp.evaluate(...)` call — and tries it again when Playwright's link
 * to the Electron main process drops it. Playwright reports ANY protocol error on that debugger
 * link as "Execution context was destroyed, most likely because of a navigation." — including one
 * where nothing was destroyed and the app is still running. Only that error, and only while the app
 * process is still running, is tried again; anything else, or an app that has exited, is thrown as
 * is. Use it for calls that can safely run twice, such as reading or writing the clipboard.
 */
export async function withMainProcessLinkRetry<R>(
  electronApp: ElectronApplication,
  evaluate: () => Promise<R>,
  /** Waits between attempts; a unit test passes one that resolves at once. */
  waitBetweenAttempts: (ms: number) => Promise<void> = sleep,
): Promise<R> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      // Sequential retries of one call
      // eslint-disable-next-line no-await-in-loop
      return await evaluate();
    } catch (error) {
      let isAppRunning: boolean;
      try {
        const appProcess = electronApp.process();
        // Node.js ChildProcess.exitCode/signalCode are null until the process exits
        // eslint-disable-next-line no-null/no-null
        isAppRunning = appProcess.exitCode === null && appProcess.signalCode === null;
      } catch {
        // A disposed application throws from process(): it is not running, so surface the
        // original error rather than the one from asking.
        throw error;
      }
      const isLinkError = String(error).includes('Execution context was destroyed');
      if (!isLinkError || !isAppRunning || attempt >= MAIN_PROCESS_LINK_ATTEMPTS) throw error;
      // Sequential retries of one call
      // eslint-disable-next-line no-await-in-loop
      await waitBetweenAttempts(100);
    }
  }
}

/**
 * Puts `text` on the real OS clipboard as plain text, from the Electron main process, retrying when
 * Playwright's link to it drops the call (see {@link withMainProcessLinkRetry}).
 */
export function writeClipboardText(electronApp: ElectronApplication, text: string): Promise<void> {
  return withMainProcessLinkRetry(electronApp, () =>
    electronApp.evaluate(({ clipboard }, plain) => clipboard.writeText(plain), text),
  );
}

/** Reads the plain text on the real OS clipboard from the Electron main process, with link retry. */
export function readClipboardText(electronApp: ElectronApplication): Promise<string> {
  return withMainProcessLinkRetry(electronApp, () =>
    electronApp.evaluate(({ clipboard }) => clipboard.readText()),
  );
}

/** Reads the HTML on the real OS clipboard from the Electron main process, with link retry. */
export function readClipboardHtml(electronApp: ElectronApplication): Promise<string> {
  return withMainProcessLinkRetry(electronApp, () =>
    electronApp.evaluate(async ({ clipboard }) => {
      const [item] = await clipboard.read();
      if (!item?.types.includes('text/html')) return '';
      return (await item.getType('text/html')).text();
    }),
  );
}

/**
 * Reads the plain text and the HTML on the real OS clipboard in ONE main-process call, with link
 * retry, so both flavours come from the same clipboard contents. Use it when the two are asserted
 * together: two separate reads can straddle a clipboard change.
 */
export function readClipboardTextAndHtml(
  electronApp: ElectronApplication,
): Promise<{ text: string; html: string }> {
  return withMainProcessLinkRetry(electronApp, () =>
    electronApp.evaluate(async ({ clipboard }) => {
      const [item] = await clipboard.read();
      const htmlBlob = item?.types.includes('text/html')
        ? await item.getType('text/html')
        : undefined;
      return { text: await clipboard.readText(), html: htmlBlob ? await htmlBlob.text() : '' };
    }),
  );
}

/**
 * Replaces the real OS clipboard's contents with `data` (`clipboard.write` with one
 * `ClipboardItem`: each flavour given is set, the others are cleared), from the Electron main
 * process, with link retry.
 */
export function writeClipboard(
  electronApp: ElectronApplication,
  data: { text?: string; html?: string },
): Promise<void> {
  return withMainProcessLinkRetry(electronApp, () =>
    electronApp.evaluate(
      ({ clipboard, ClipboardItem }, payload) =>
        clipboard.write([
          new ClipboardItem({
            ...(payload.text !== undefined ? { 'text/plain': payload.text } : {}),
            ...(payload.html !== undefined ? { 'text/html': payload.html } : {}),
          }),
        ]),
      data,
    ),
  );
}

/**
 * Wait for the given port to stop accepting connections (i.e., be free). Used after teardown to
 * ensure the previous Electron's extension-host WebSocket server has released port 8876 before the
 * next test launches. Even after {@link killProcessTree} has reached the whole tree, the
 * extension-host child process does not always release the port immediately; without this wait, the
 * next `waitForWebSocketReady` connects to the dying extension host rather than the new one,
 * causing "Settings service undefined" errors.
 */
async function waitForPortFree(
  port: number,
  timeout: number,
  pollIntervalMs = 250,
): Promise<boolean> {
  const startTime = Date.now();
  while (Date.now() - startTime < timeout) {
    // Sequential polling: each probe must finish before starting the next.
    // eslint-disable-next-line no-await-in-loop
    const isFree = await new Promise<boolean>((resolve) => {
      const ws = new WebSocket(`ws://localhost:${port}`);
      const timer = setTimeout(() => {
        ws.close();
        // Connect neither succeeded nor was refused within the probe window. A dying-but-still-
        // listening extension host that is slow to complete the handshake looks exactly like
        // this, and it is the case this helper exists to catch — so treat a timeout as "still in
        // use" and keep polling. Only a refused connection is evidence the port is free.
        resolve(false);
      }, 500);
      ws.on('open', () => {
        clearTimeout(timer);
        ws.close();
        resolve(false); // Connection succeeded → port is still in use
      });
      ws.on('error', () => {
        clearTimeout(timer);
        resolve(true); // Connection refused → port is free
      });
    });
    if (isFree) return true;
    // Sequential polling: each probe must complete before the next starts.
    // eslint-disable-next-line no-await-in-loop
    await sleep(pollIntervalMs);
  }
  // Do not throw — if the port is never freed within the window, log and proceed; the next
  // launch will fail its own waitForWebSocketReady with a clearer error.
  console.warn(`[teardown] Port ${port} still in use after ${timeout}ms — proceeding anyway`);
  return false;
}

/**
 * Resolves as soon as the launched process has exited or Playwright reports the app closed,
 * whichever comes first, or after `capMs` if neither does. Never rejects.
 *
 * With a live ChildProcess handle the `exit` event is the signal; that matters on Windows, where
 * the launched pid is a `cmd.exe` wrapper that `taskkill /t` takes down with the rest of the tree.
 * Without a handle (Playwright disposed it) and with a `pid`, the pid is polled every 100 ms until
 * the OS reports it dead. `appClosed` is Playwright's own `close` event. The cap only bounds a
 * process that reports none of these (the port poll that follows is the real readiness check). The
 * cap timer, the poll and the `exit` listener are all cleaned up when the wait ends.
 */
export async function waitForProcessGone(
  proc: ReturnType<ElectronApplication['process']> | undefined,
  appClosed: Promise<void>,
  capMs: number,
  pid?: number,
): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  let exitHandler: (() => void) | undefined;
  let polling = true;
  const exited = new Promise<void>((resolve) => {
    if (proc) {
      // Node.js ChildProcess.exitCode/signalCode are null until the process exits
      // eslint-disable-next-line no-null/no-null
      if (proc.exitCode !== null || proc.signalCode !== null) {
        resolve();
        return;
      }
      exitHandler = () => resolve();
      proc.once('exit', exitHandler);
    } else if (pid === undefined) {
      resolve();
    } else {
      const poll = async () => {
        while (polling && isPidAlive(pid)) {
          // Sequential polling: each probe follows the previous interval.
          // eslint-disable-next-line no-await-in-loop
          await sleep(100);
        }
        resolve();
      };
      // Never rejects out of this fire-and-forget loop: a throwing probe ends the wait instead of
      // leaving `exited` pending until the cap.
      poll().catch(() => resolve());
    }
  });
  const capped = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, capMs);
  });
  try {
    await Promise.race([appClosed, exited, capped]);
  } finally {
    clearTimeout(timer);
    polling = false;
    if (proc && exitHandler) proc.off('exit', exitHandler);
  }
}

/** Delay between failed connects in {@link waitForWebSocketReady}. */
const WEBSOCKET_READY_RETRY_MS = 100;

/**
 * Wait for the WebSocket server to be ready on the specified port. Each attempt is capped at 2 s: a
 * refused connect returns at once, so the cap only bounds a server that accepts the TCP connection
 * but is slow to finish the handshake.
 */
async function waitForWebSocketReady(port: number, timeout: number): Promise<void> {
  const startTime = Date.now();

  while (Date.now() - startTime < timeout) {
    try {
      // Sequential polling: each attempt must finish (or time out) before the next;
      // parallelizing would defeat the retry/backoff.
      // eslint-disable-next-line no-await-in-loop
      await new Promise<void>((resolve, reject) => {
        const ws = new WebSocket(`ws://localhost:${port}`);
        const timer = setTimeout(() => {
          ws.close();
          reject(new Error('Connection timeout'));
        }, 2000);

        ws.on('open', () => {
          clearTimeout(timer);
          ws.close();
          resolve();
        });
        ws.on('error', (err) => {
          clearTimeout(timer);
          ws.close();
          reject(err);
        });
      });
      return;
    } catch {
      // Sequential polling: each attempt must finish (or time out) before the next;
      // parallelizing would defeat the retry/backoff.
      // A refused connect fails immediately, so this is the real retry cadence while the app boots.
      // eslint-disable-next-line no-await-in-loop
      await sleep(WEBSOCKET_READY_RETRY_MS);
    }
  }
  throw new Error(`WebSocket server not ready on port ${port} after ${timeout}ms`);
}

/** Options accepted by {@link launchElectronApp}. */
export interface LaunchElectronAppOptions {
  /**
   * Additional environment variables to merge into the child process environment, applied after the
   * defaults. Keys present here override the defaults (e.g. `{ DEV_NOISY: 'true' }`). A `DEV_NOISY`
   * exported in the shell is ignored, so `envOverrides: { DEV_NOISY: 'true' }` is how a spec loads
   * the test extensions.
   */
  envOverrides?: Record<string, string>;
  /**
   * When true, point the app's Paratext project root at an empty temp folder inside the isolated
   * user-data dir (via the PLATFORM_BIBLE_PROJECT_ROOT_FOLDER env var). The C# backend installs the
   * bundled sample WEB project into an empty root (the launch always sets
   * PLATFORM_BIBLE_INSTALL_SAMPLE_PROJECT), so tests get an identical project on any developer's
   * machine and never read or write the developer's real projects.
   */
  isolatedProjectRoot?: boolean;
  /**
   * Runs once the isolated project root's path is known and before Electron launches, so a test can
   * put a project on disk that the backend then loads instead of installing the bundled sample (the
   * sample is installed only into an empty root). The folder may not exist yet; create it. Requires
   * {@link LaunchElectronAppOptions.isolatedProjectRoot}.
   */
  prepareProjectRoot?: (projectRoot: string) => void;
  /**
   * Absolute path of an existing user-data directory to launch into, instead of creating a fresh
   * temp one. For relaunch tests: pass the `userDataDir` a previous {@link launchElectronApp}
   * returned (launched with {@link LaunchElectronAppOptions.preserveUserDataDir}) so the new
   * instance starts from the profile state the previous one persisted. Launches must be sequential
   * — the fixed WebSocket port and Electron's per-profile singleton lock forbid overlapping
   * instances — so only pass this after the previous instance's process has fully exited.
   */
  userDataDir?: string;
  /**
   * When true, {@link teardownElectronApp} (and the cleanup that runs when the launch itself fails)
   * leaves the user-data directory on disk so a later launch can reuse it via
   * {@link LaunchElectronAppOptions.userDataDir}. The LAST launch of a relaunch chain must leave
   * this unset so its teardown deletes the directory — otherwise the temp directory leaks.
   */
  preserveUserDataDir?: boolean;
}

/** The window size a spec's layout is written against. */
export type WindowSize = { width: number; height: number };

/**
 * Default window every e2e spec gets unless it declares otherwise with `test.use({ windowSize: ...
 * })`.
 *
 * 1280x800 because that is what the launch fixtures have always applied, so it is the layout the
 * existing specs were written against. It is deliberately NOT the Full HD minimum used for
 * screenshot evidence: window size decides layout, and screenshot quality is enforced separately
 * where screenshots are written (`assertFullHdScreenshot`). Conflating the two meant a spec's
 * result depended on which fixture happened to own the window.
 */
export const DEFAULT_WINDOW_SIZE: WindowSize = { width: 1280, height: 800 };

/**
 * A window asked for NxM under a bare Xvfb comes back as (N-1)x(M-1) — there is no window manager
 * to grant the last pixel. Tolerate that; the failures worth catching are an order of magnitude
 * larger (a default-sized or DevTools-squeezed window reports 469 or 725).
 */
export const WINDOW_SIZE_TOLERANCE_PX = 8;

/**
 * Fail loudly when the real OS window is SMALLER than what the spec declared.
 *
 * Reads `outerWidth`/`outerHeight`, never `innerWidth`/`innerHeight`: `setViewportSize()` on a
 * CDP-attached page applies an emulation override that sets `innerWidth`, so an inner-based check
 * reads back its own request and can never fail. Measured: a 1024px window reports `innerWidth` 469
 * before such a call and 1280 after, while `outerWidth` stays 1024.
 *
 * Takes only `evaluate`, not the full `Page`, so the decision can be unit tested directly against a
 * stub instead of a real browser connection.
 */
export async function assertDeclaredWindowSize(
  page: Pick<Page, 'evaluate'>,
  declared: WindowSize,
  howToFix: string,
): Promise<void> {
  const actual = await page.evaluate(() => ({
    width: window.outerWidth,
    height: window.outerHeight,
  }));
  if (
    actual.width < declared.width - WINDOW_SIZE_TOLERANCE_PX ||
    actual.height < declared.height - WINDOW_SIZE_TOLERANCE_PX
  ) {
    throw new Error(
      `e2e precondition: this spec declares a ${declared.width}x${declared.height} window but the ` +
        `Electron window is ${actual.width}x${actual.height}. Layout-sensitive assertions would run ` +
        `against a window the spec was not written for, and screenshots would be cropped. ${howToFix}`,
    );
  }
}

/**
 * Resize the first window of a freshly launched Electron app and confirm the OS honoured it.
 *
 * Retried: `BrowserWindow.setSize` returns before the renderer's `outerWidth`/`outerHeight` reflect
 * the new size, so a single read after it can race the resize and report a size that has not
 * settled yet.
 */
export async function applyDeclaredWindowSize(
  electronApp: ElectronApplication,
  page: Page,
  size: WindowSize,
  howToFix: string,
): Promise<void> {
  await withMainProcessLinkRetry(electronApp, () =>
    electronApp.evaluate(({ BrowserWindow }, declared) => {
      const win = BrowserWindow.getAllWindows()[0];
      if (win) {
        if (win.isMaximized()) win.unmaximize();
        win.setSize(declared.width, declared.height);
      }
    }, size),
  );
  await expect(async () => {
    await assertDeclaredWindowSize(page, size, howToFix);
  }).toPass({ timeout: 15_000 });
}

/** Sub-pixel layout rounding shows up as a 1px difference that is not a real width mismatch. */
const WINDOW_WIDTH_SETTLE_TOLERANCE_PX = 1;

/** Budget for the renderer to lay out at a width the OS has already granted. */
const WINDOW_WIDTH_SETTLE_TIMEOUT_MS = 20_000;

/**
 * Budget for the double-rAF wait after the width itself has settled — not the pixel tolerance
 * above, and much shorter than {@link WINDOW_WIDTH_SETTLE_TIMEOUT_MS}, since a healthy window paints
 * within a frame or two. Chromium's `backgroundThrottling`, on by default and never overridden for
 * this app's windows, stops `requestAnimationFrame` entirely for a hidden or occluded window, and
 * `page.evaluate` carries no timeout of its own, so this wait needs its own bound rather than
 * relying on the test's overall timeout to end it. Mirrors how `waitForNextPaint`
 * (`src/renderer/services/web-view.service-shard.ts`) bounds the same double-rAF idiom.
 */
const WINDOW_WIDTH_RAF_SETTLE_TIMEOUT_MS = 2_000;

/**
 * Closes the docked DevTools that a dev-mode launch opens.
 *
 * Not cosmetic for any spec that measures. Docked DevTools takes its width out of the renderer's
 * layout viewport (measured: a constant 555px), so an 800px window lays its content out in 245px
 * and every control genuinely overflows — the spec then reports "clipped" for a layout that is fine
 * at the width a user would actually see.
 */
export async function closeDevTools(electronApp: ElectronApplication): Promise<void> {
  await withMainProcessLinkRetry(electronApp, () =>
    electronApp.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows().forEach((win) => {
        if (win.webContents.isDevToolsOpened()) win.webContents.closeDevTools();
      });
    }),
  );
}

/**
 * Narrows the real OS window and waits until the renderer has actually laid out at the new width.
 *
 * Use this, never `page.setViewportSize()`. On a CDP-attached page `setViewportSize` applies an
 * emulation override rather than resizing the window: it sets `innerWidth` to whatever was asked
 * for, so it bypasses the `minWidth` Electron enforces in `main.ts` and a spec can silently assert
 * against a width the app would never let a user reach. See {@link assertDeclaredWindowSize} for the
 * measurements behind that.
 *
 * The counterpart to {@link applyDeclaredWindowSize}, which grows a freshly launched window to the
 * size a spec declared; this one is for narrowing an already-running window mid-spec.
 *
 * Returns nothing useful to assert on by design — the point is the wait. Electron clamps the
 * request to `minWidth`, so the settled width is read back from the window rather than assumed, and
 * the poll compares against THAT. Polling for something already true before the resize waits for
 * nothing, and the spec then samples boxes from two different layout passes and reports phantom
 * clipping.
 */
export async function setWindowWidth(
  electronApp: ElectronApplication,
  page: Page,
  width: number,
): Promise<void> {
  await closeDevTools(electronApp);

  const settledWidth = await withMainProcessLinkRetry(electronApp, () =>
    electronApp.evaluate(({ BrowserWindow }, requestedWidth) => {
      const win = BrowserWindow.getAllWindows()[0];
      // Throw rather than returning a sentinel: a 0 here would send the poll below into its full
      // timeout and then fail with a width mismatch, hiding the actual cause.
      if (!win) throw new Error('No Electron window to resize');
      if (win.isMaximized()) win.unmaximize();

      const [outerWidth, height] = win.getSize();
      // Everything the target depends on is read BEFORE `setSize`, because `setSize` is asynchronous:
      // reading the size back immediately after it returns the width the window still has, not the one
      // it is moving to. The target is derived instead — the request clamped by the window's own
      // `minWidth` (main.ts), converted from outer to content width by the frame delta, since the
      // renderer's `innerWidth` measures the content box.
      const frameDelta = outerWidth - win.getContentSize()[0];
      const target = Math.max(requestedWidth, win.getMinimumSize()[0]) - frameDelta;

      win.setSize(requestedWidth, height);
      return target;
    }, width),
  );

  await expect
    .poll(async () => Math.abs((await page.evaluate(() => window.innerWidth)) - settledWidth), {
      timeout: WINDOW_WIDTH_SETTLE_TIMEOUT_MS,
    })
    .toBeLessThanOrEqual(WINDOW_WIDTH_SETTLE_TOLERANCE_PX);

  // `window.innerWidth` settling is not the toolbar re-rendering: its `useShrinkStep`
  // ResizeObserver callback runs a frame later, so a caller that measures right after the poll
  // above can still catch a pre-shrink `scrollWidth` against a post-shrink `clientWidth`. Two rAFs
  // guarantee that callback (which runs before the next frame's paint) has landed before this
  // returns.
  //
  // Raced against a bounded sleep rather than awaited outright: a hidden/occluded window suspends
  // requestAnimationFrame indefinitely (see WINDOW_WIDTH_RAF_SETTLE_TIMEOUT_MS), so this must fail
  // fast instead of hanging. `Promise.race` never cancels its loser, so the `.catch(() => {})` keeps
  // the abandoned `evaluate` call from surfacing as an unhandled rejection once the window becomes
  // visible again after the race has already settled via the sleep.
  await Promise.race([
    page
      .evaluate(
        () =>
          new Promise<void>((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
          }),
      )
      .catch(() => {}),
    sleep(WINDOW_WIDTH_RAF_SETTLE_TIMEOUT_MS),
  ]);
}

/** Sub-pixel layout rounding shows up as a 1px difference that is not a real height mismatch. */
const WINDOW_HEIGHT_SETTLE_TOLERANCE_PX = 1;

/** Budget for the renderer to lay out at a height the OS has already granted. */
const WINDOW_HEIGHT_SETTLE_TIMEOUT_MS = 20_000;

/**
 * Shortens (or grows) the real OS window's height and waits until the renderer has actually laid
 * out at the new height.
 *
 * The height counterpart to {@link setWindowWidth} — see its doc comment for why a real OS resize
 * (never `page.setViewportSize()`) is required: that call applies a CDP emulation override that
 * sets `innerHeight` directly, bypassing whatever floor Electron would otherwise enforce and
 * letting a spec assert against a height a user could never reach.
 *
 * Electron clamps the request to the window's `minimumSize` height, so the settled height is read
 * back from the window rather than assumed, and the poll compares against THAT.
 */
export async function setWindowHeight(
  electronApp: ElectronApplication,
  page: Page,
  height: number,
): Promise<void> {
  await closeDevTools(electronApp);

  const settledHeight = await withMainProcessLinkRetry(electronApp, () =>
    electronApp.evaluate(({ BrowserWindow }, requestedHeight) => {
      const win = BrowserWindow.getAllWindows()[0];
      // Throw rather than returning a sentinel: a 0 here would send the poll below into its full
      // timeout and then fail with a height mismatch, hiding the actual cause.
      if (!win) throw new Error('No Electron window to resize');
      if (win.isMaximized()) win.unmaximize();

      const [width, outerHeight] = win.getSize();
      // Everything the target depends on is read BEFORE `setSize`, because `setSize` is asynchronous:
      // reading the size back immediately after it returns the height the window still has, not the
      // one it is moving to. The target is derived instead — the request clamped by the window's own
      // minimum height (main.ts sets no explicit `minHeight`, so this is Electron's own default),
      // converted from outer to content height by the frame delta, since the renderer's `innerHeight`
      // measures the content box.
      const frameDelta = outerHeight - win.getContentSize()[1];
      const target = Math.max(requestedHeight, win.getMinimumSize()[1]) - frameDelta;

      win.setSize(width, requestedHeight);
      return target;
    }, height),
  );

  await expect
    .poll(async () => Math.abs((await page.evaluate(() => window.innerHeight)) - settledHeight), {
      timeout: WINDOW_HEIGHT_SETTLE_TIMEOUT_MS,
    })
    .toBeLessThanOrEqual(WINDOW_HEIGHT_SETTLE_TOLERANCE_PX);
}

/**
 * Budget for a wait that gates on a cold app launch — extension host activation, PDP factory
 * registration, the settings data provider's first read.
 *
 * On the coldest first Electron launch after a fresh dev-server start — ts-node transpiling the
 * extension host, the C# data provider booting, extensions activating — a factory has been observed
 * taking over 60s to appear in `rpc.discover`, so 60s budgets lose the race and fail runs that
 * would have passed moments later. Pure patience: these are polling waits, so warm launches return
 * in seconds and a generous budget costs green runs nothing.
 */
export const LAUNCH_PHASE_TIMEOUT_MS = 120_000;

/**
 * Budget for polling `rpc.discover` for one PAPI method's registration — the shared default for
 * {@link waitForPapiMethodRegistered} and every helper built on it. Named rather than repeated as a
 * literal so every call site moves together the next time the cold-boot number above changes.
 */
export const PAPI_METHOD_REGISTRATION_TIMEOUT_MS = 60_000;

/**
 * Budget for {@link assertInterfaceMode}'s own poll, deliberately smaller than
 * LAUNCH_PHASE_TIMEOUT_MS. Both playwright configs set the whole-test timeout to
 * LAUNCH_PHASE_TIMEOUT_MS, and assertInterfaceMode runs LAST in a launch's fixture setup, after
 * phases (firstWindow, the root selector) that can themselves each take a share of that same
 * budget. If its own poll were allowed the full LAUNCH_PHASE_TIMEOUT_MS, Playwright's generic "test
 * timeout exceeded" would always fire at or before its internal deadline on a genuine mode
 * mismatch, burying the specific `howToFix` diagnostic under a message that does not name it. This
 * constant must stay comfortably below LAUNCH_PHASE_TIMEOUT_MS — see the inequality assertion in
 * `helpers.test.ts` that keeps the two from drifting back together.
 */
export const ASSERT_INTERFACE_MODE_TIMEOUT_MS = 45_000;

/**
 * How long ONE attempt inside a polling wait may take, given the budget the whole wait has left.
 *
 * A poll that hands its entire remaining budget to each request stops being a poll: one request
 * that hangs consumes everything and the loop takes exactly one sample, which is the case the retry
 * was written for. Capped well below any realistic total so the loop always gets more attempts, and
 * floored so a nearly-spent budget still makes a request worth making rather than one that reports
 * a timeout it was never given the chance to beat.
 */
export function singleAttemptBudgetMs(remainingMs: number): number {
  return Math.min(10_000, Math.max(1000, remainingMs));
}

/**
 * Whether a Radix trigger reports itself expanded, given its `aria-expanded` attribute.
 *
 * Some triggers in the app compose a `TooltipTrigger` wrapping another Radix trigger (a
 * `PopoverTrigger` or `DropdownMenuTrigger`), both `asChild`. That nesting leaves the rendered
 * element's `data-state` reflecting the Tooltip's own open/closed/delayed-open state, not the inner
 * trigger's — reading it as the inner trigger's open state picks up hover state instead.
 * `aria-expanded` is set by the inner trigger alone (Tooltip has no "expanded" concept), so it
 * names that trigger's state unambiguously regardless of what wraps it.
 */
export function isPopoverTriggerExpanded(ariaExpanded: string | null): boolean {
  return ariaExpanded === 'true';
}

/**
 * Run a recovery action (e.g. a re-click) inside a polling loop, tolerating ONLY the kind of
 * failure the loop exists to work around.
 *
 * A recovery attempt can be intercepted by the very instability the loop is polling through — an
 * overlapping element, a pane that has not settled yet — which Playwright reports as a
 * `TimeoutError` once the action's own timeout elapses. That is expected, and safe to retry past.
 * Any OTHER failure is not expected: it says something is wrong beyond the instability this loop
 * tolerates, and swallowing it here would bury a real bug behind the loop's own later, unrelated
 * deadline message. Only a `TimeoutError` is caught; anything else propagates uncaught, the same as
 * if this wrapper were not here at all.
 *
 * @returns The caught error, so a caller accumulating a diagnostic across attempts can attach the
 *   most recent one as `cause` on whatever it eventually throws — `onFailure` alone only logs, so
 *   without this the cause is visible in the console and nowhere else.
 */
export async function attemptRecovery(
  action: () => Promise<void>,
  onFailure: (error: Error) => void,
): Promise<Error | undefined> {
  try {
    await action();
    return undefined;
  } catch (error) {
    if (!(error instanceof Error) || error.name !== 'TimeoutError') throw error;
    onFailure(error);
    return error;
  }
}

/** The two interface modes a spec can require. Mirrors `SettingTypes['platform.interfaceMode']`. */
export type RequiredInterfaceMode = 'simple' | 'power';

/**
 * Fail loudly when the running app is not in the interface mode the spec was written for.
 *
 * What this asserts is that the app IS in the requested mode — which is what a spec's layout
 * depends on — and NOT that any particular pin is what put it there. For `'power'` the two amount
 * to the same thing, since nothing else produces it. For `'simple'` they do not: `get()` falls back
 * to the contributed default when the key is absent (`core-settings-info.data.ts`), and that
 * default is `'simple'`, so an app that was never pinned at all satisfies this check. That is the
 * right answer to "can this suite's layout work here", and the wrong one to "did my seed land" — do
 * not read a passing `'simple'` assertion as proof of the latter.
 *
 * A launch-mode spec pins the mode before starting its own app. An attach-mode spec cannot: it
 * drives an app someone else started, whose mode is whatever the shared
 * `dev-appdata/data/settings.json` last held — and that file keeps a pin from any run that was
 * killed before its teardown restored it. The two modes render genuinely different layouts (Simple
 * has no Home tab and locks three columns; Power tabs everything), so a spec run in the wrong one
 * does not fail at the assertion it cares about. It fails much later, waiting for an element the
 * mode never renders, and reads as a timeout rather than as a setup problem.
 *
 * Reads `platform.interfaceMode` from the settings service directly over PAPI, not from
 * `document.body[data-interface-mode]` (the renderer's own reflection of the same setting). That
 * attribute has a seeded phase: `useInterfaceMode()` renders `readCachedInterfaceMode() ??
 * 'simple'` synchronously, before its own async settings round-trip resolves — so polling it for
 * `'simple'` can pass on the seed alone, before the pin could possibly have been read yet, and
 * never actually exercises the check. The `'power'` branch is not affected, because the seed only
 * ever reads `'simple'`. The settings service has no equivalent seeded phase to race: its data
 * provider is registered (and thus reachable at all) only once its own settings-file read has
 * already resolved (`settings.service-host.ts`'s `initialize()` constructs the engine from an
 * already-awaited file read), so `get()` is always either unreachable — handled by the same
 * registration poll every other PAPI helper here uses — or already authoritative. It is also still
 * live, not a launch-time snapshot: `set()` updates the same in-memory value `get()` reads, so a
 * mode changed at runtime is reflected too, same as the attribute was.
 *
 * Takes no `page`: `platform.interfaceMode` is one app-wide setting, not per-window, so which
 * window's PAPI connection asks is irrelevant — every one of them would get the same answer.
 *
 * Called from fixture setup, BEFORE any `waitForAppReady` — the fixtures do not call that; the
 * specs do. So this is waiting on the settings data provider in the extension host at the slowest
 * point of a launch, which is why its default budget is sized against the other readiness waits
 * rather than against a normal PAPI round trip. A caller that knows its machine is slow should pass
 * a larger one rather than let this be the tightest wait in the sequence.
 */
export async function assertInterfaceMode(
  required: RequiredInterfaceMode,
  howToFix: string,
  timeoutMs = ASSERT_INTERFACE_MODE_TIMEOUT_MS,
): Promise<void> {
  const start = Date.now();
  let actual: string | undefined;
  let lastReadError: unknown;
  try {
    const remainingForRegistration = Math.max(1000, timeoutMs - (Date.now() - start));
    await waitForPapiMethodsRegistered([SETTINGS_GET_METHOD], undefined, remainingForRegistration);
    // Polled, not read once: `set()` calls (including our own pin) are async too, so a single read
    // right as the provider registers can still race a write that landed a moment later.
    await expect
      .poll(
        async () => {
          const remainingForGet = singleAttemptBudgetMs(timeoutMs - (Date.now() - start));
          try {
            actual = await sendPapiRequestOnce<string | undefined>(
              SETTINGS_GET_METHOD,
              ['platform.interfaceMode'],
              undefined,
              remainingForGet,
            );
          } catch (error) {
            // Playwright evaluates this generator OUTSIDE the try/catch that retries a failed
            // match, so letting a rejection escape ends the poll on its first attempt instead of
            // polling. A transient socket error or a request that outran its own share of the
            // budget would then fail every test in the suite at fixture setup, reporting that the
            // settings service was never reachable moments after it was proved reachable.
            lastReadError = error;
            actual = undefined;
          }
          return actual;
        },
        { timeout: Math.max(1000, timeoutMs - (Date.now() - start)) },
      )
      .toBe(required);
  } catch (err) {
    // Rethrown rather than left as the poll's own assertion error, which reports the mismatch but
    // none of the context that makes it actionable. `cause` keeps whatever the poll actually threw
    // (e.g. a PAPI request timeout) attached, rather than replacing it wholesale with a mismatch
    // message that may not be what happened.
    throw new Error(
      `e2e precondition: this spec requires '${required}' interface mode, but the running app is in ` +
        `'${actual ?? unreachableDescription(lastReadError)}'. ` +
        `${howToFix} If you did not choose this mode, a killed e2e run probably left it behind: ` +
        `preConfigureSettings merges into the shared settings file and only restores in teardown.`,
      { cause: lastReadError ?? err },
    );
  }
}

/** How to describe a mode that could not be read, naming the last failure when there was one. */
function unreachableDescription(lastReadError: unknown): string {
  if (lastReadError === undefined)
    return 'unknown (the settings service never became reachable — the renderer may not have finished mounting)';
  const reason = lastReadError instanceof Error ? lastReadError.message : String(lastReadError);
  return `unknown (every read of the settings service failed; the last said: ${reason})`;
}

/** Seams {@link killProcessTree} calls through, so a test can watch or fake them. */
export interface KillProcessTreeDeps {
  isPidAlive: (pid: number) => boolean;
  execFileSync: (file: string, args: readonly string[], options: ExecFileSyncOptions) => unknown;
  kill: (pid: number, signal: NodeJS.Signals) => boolean;
}

const defaultKillProcessTreeDeps: KillProcessTreeDeps = {
  isPidAlive,
  execFileSync,
  kill: (pid, signal) => process.kill(pid, signal),
};

/**
 * Kill an OS process AND everything it spawned, addressed the way the platform actually makes that
 * possible.
 *
 * On POSIX, `-pid` signals the whole process group a `detached: true` launch put the process in;
 * `pid` alone is the fallback for whatever that misses. Windows has no process groups, so `-pid`
 * throws there and a plain `process.kill(pid, …)` reaches exactly one process — and for an Electron
 * app launched by Playwright that process is not even the app: on Windows Playwright starts
 * Electron through `shell: true` (`playwright-core/lib/server/electron/electron.js`), so
 * `electronApp.process().pid` names a `cmd.exe` wrapper, and killing it leaves `electron.exe` and
 * its whole tree — renderer and utility processes, the extension host, the `dotnet watch` .NET data
 * provider with its own descendants — running as if nothing happened. The orphaned app keeps the
 * fixed WebSocket port bound, so the next launch's server fails with EADDRINUSE and its renderer
 * connects to the leftover app instead of its own, and it holds the Chromium cache files the
 * profile cleanup then cannot delete. `taskkill /pid <pid> /t /f` asks Windows to walk the tree
 * down from that wrapper instead of signalling one pid.
 *
 * `deps` lets a test substitute every OS call this makes without touching a real process.
 *
 * On win32, `signal` is not used: `taskkill /f` is always a forced kill, so passing `'SIGTERM'`
 * there does not ask for — or get — a graceful stop.
 */
export function killProcessTree(
  pid: number,
  signal: NodeJS.Signals,
  platform: NodeJS.Platform = process.platform,
  deps: KillProcessTreeDeps = defaultKillProcessTreeDeps,
): void {
  if (platform === 'win32') {
    if (!deps.isPidAlive(pid)) return;
    try {
      deps.execFileSync('taskkill', ['/pid', String(pid), '/t', '/f'], {
        stdio: 'pipe',
        timeout: 10_000,
      });
    } catch (error) {
      console.warn(
        `taskkill for pid ${pid} did not complete cleanly: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
    return;
  }
  try {
    deps.kill(-pid, signal);
  } catch {
    // Process group may already be gone — fall back to single-process kill
    try {
      deps.kill(pid, signal);
    } catch {
      /* already dead */
    }
  }
}

/**
 * The project root the most recent {@link launchElectronApp} pointed the app at through
 * `PLATFORM_BIBLE_PROJECT_ROOT_FOLDER`, or `undefined` when that launch did not ask for one. Set
 * per launch, so a later launch without `isolatedProjectRoot` clears it.
 */
let isolatedProjectRootDir: string | undefined;

/**
 * Throws unless the most recent launch used `isolatedProjectRoot: true`, returning that root. Call
 * it before any PAPI write that mutates project data (a setting, a chapter's USFM): the helpers
 * address the sample project by its fixed id and the app on the fixed PAPI port, so without an
 * isolated root the same call would rewrite the developer's own copy of the sample project, with no
 * restore.
 */
export function requireIsolatedProjectRoot(): string {
  if (!isolatedProjectRootDir || !isolatedProjectRootDir.startsWith(os.tmpdir()))
    throw new Error(
      'This helper writes project data and may only run against an app launched with ' +
        '`isolatedProjectRoot: true` (electronLaunchOptions); the current launch was not.',
    );
  return isolatedProjectRootDir;
}

/**
 * Launch a fresh Electron instance with an isolated user-data directory (or, for relaunch tests, an
 * existing one via {@link LaunchElectronAppOptions.userDataDir}). Returns the app handle, the
 * user-data directory path, and a promise that resolves when the app closes.
 */
export async function launchElectronApp(
  opts: LaunchElectronAppOptions = {},
): Promise<ElectronAppContext> {
  const rootDir = path.resolve(__dirname, '../..');
  const launchStart = Date.now();

  console.log(`[setup +0ms] Launching Electron app from project root: ${rootDir}`);

  // Use an isolated user-data directory so the singleton instance lock does not
  // conflict with any already-running Platform.Bible instance. A caller-supplied directory (a
  // relaunch into a preserved profile) is used as-is.
  const userDataDir = opts.userDataDir ?? fs.mkdtempSync(path.join(os.tmpdir(), 'paranext-e2e-'));

  // Only for a FRESH profile. A relaunch into a preserved profile is deliberately continuing the
  // state its own earlier launch wrote — including whatever reference that launch ended on — so
  // re-pinning here would erase the very thing such a test exists to check. The launch-failure
  // paths below restore unconditionally regardless of this — see their own comment for why.
  const pinnedAppGlobalState = !opts.userDataDir;
  if (pinnedAppGlobalState) pinAppGlobalState();

  // Strip PLATFORM_BIBLE_PROJECT_ROOT_FOLDER as well as what electronChildEnv always omits: the C#
  // backend honors it, so an ambient value from the dev/CI shell would silently redirect the project
  // root of suites that did not opt into isolatedProjectRoot. Only the isolatedProjectRoot branch (or
  // an explicit envOverride) below sets it. PLATFORM_BIBLE_INSTALL_SAMPLE_PROJECT is stripped and
  // pinned below for the same reason: the specs rely on the sample project.
  const restEnv = electronChildEnv(
    'PLATFORM_BIBLE_PROJECT_ROOT_FOLDER',
    'PLATFORM_BIBLE_INSTALL_SAMPLE_PROJECT',
  );
  isolatedProjectRootDir = opts.isolatedProjectRoot
    ? path.join(userDataDir, 'projects')
    : undefined;
  if (opts.prepareProjectRoot) {
    if (!isolatedProjectRootDir)
      throw new Error('`prepareProjectRoot` requires `isolatedProjectRoot: true`.');
    opts.prepareProjectRoot(isolatedProjectRootDir);
  }
  const env = buildLaunchEnv(restEnv, userDataDir, opts);

  let electronApp: ElectronApplication;
  try {
    electronApp = await electron.launch({
      args: [`--user-data-dir=${userDataDir}`, rootDir],
      cwd: rootDir,
      env,
      timeout: PROCESS_READY_TIMEOUT,
    });
  } catch (error) {
    console.error('Failed to launch Electron:', error);
    // Clean up the temp directory created above — launch never succeeded. Preserved profiles are
    // kept even here so a failed relaunch does not destroy the state under investigation.
    // removeUserDataDirBestEffort never throws, so a lingering Windows lock here can only warn — it
    // cannot replace `error` below or skip the restore that follows.
    if (!opts.preserveUserDataDir) removeUserDataDirBestEffort(userDataDir);
    // Unconditional, not gated on whether THIS call pinned: restoreAppGlobalState() is a safe
    // no-op when nothing is pinned, and a relaunch chain's LATER launch failing must still restore
    // the EARLIER launch's still-active pin — nothing else ever will, since that responsibility
    // was riding on a successful teardown this failure just prevented.
    restoreAppGlobalState();
    throw error;
  }

  // Wait for WebSocket server to be ready (port 8876)
  console.log(
    `${elapsedTag('setup', launchStart)} Electron launched; waiting for WebSocket server on port 8876...`,
  );
  try {
    await waitForWebSocketReady(DEFAULT_WEBSOCKET_PORT, PROCESS_READY_TIMEOUT);
  } catch (error) {
    // Launch succeeded but WebSocket never became ready — kill the orphaned Electron tree (not just
    // the pid Playwright hands back; see killProcessTree) and clean up the temp directory before
    // propagating.
    console.error('WebSocket readiness check failed after Electron launch:', error);
    const proc = electronApp.process();
    if (proc?.pid) killProcessTree(proc.pid, 'SIGKILL');
    // See the matching comment above: removeUserDataDirBestEffort cannot throw here either.
    if (!opts.preserveUserDataDir) removeUserDataDirBestEffort(userDataDir);
    // See the matching comment above: unconditional and safe either way.
    restoreAppGlobalState();
    throw error;
  }
  console.log(`${elapsedTag('setup', launchStart)} WebSocket server is ready`);

  // Register the close listener BEFORE yielding to tests. The 'close' event
  // fires once — if we registered it after use(), it could already be gone by
  // the time teardown runs.
  const appClosed = new Promise<void>((resolve) => {
    electronApp.once('close', () => {
      resolve();
    });
  });

  return {
    electronApp,
    userDataDir,
    appClosed,
    appPid: electronApp.process().pid,
    preserveUserDataDir: opts.preserveUserDataDir,
  };
}

/**
 * The environment an Electron app launches with: the shell's variables (`childEnv`), then the
 * pinned test defaults, then the caller's `envOverrides`, which win over everything. One default
 * yields to the shell: `PT_NO_DEVTOOLS` is `'true'` only when `childEnv` does not set it, so a
 * developer can still open DevTools while debugging.
 *
 * @param childEnv The shell variables to start from, as {@link electronChildEnv} returns them
 * @param userDataDir The launch's user-data directory; `isolatedProjectRoot` places the project
 *   root inside it
 * @param opts The launch options; only `isolatedProjectRoot` and `envOverrides` are read
 */
export function buildLaunchEnv(
  childEnv: Record<string, string>,
  userDataDir: string,
  opts: Pick<LaunchElectronAppOptions, 'isolatedProjectRoot' | 'envOverrides'> = {},
): Record<string, string> {
  return {
    ...childEnv,
    // NODE_ENV=development so the renderer loads from the webpack dev server.
    NODE_ENV: 'development',
    // Quiet dev mode: the test extensions (helloRock3, helloSomeone, etc.) stay unloaded, so the
    // window opens on the normal layout and no test-only web views shift iframe order or slow the
    // launch. A `DEV_NOISY` exported in the developer's shell is deliberately ignored, so it cannot
    // change the layout a spec expects. A suite that drives a test extension turns it on with
    // `envOverrides: { DEV_NOISY: 'true' }`, which is spread last below.
    DEV_NOISY: 'false',
    // Keep DevTools out of the window so the renderer is the size the test asked for.
    // Docked DevTools eats ~555px of a 1280px window, leaving specs interacting with a dock
    // they were never sized for. Honored in src/main/main.ts. The shell value is honored on
    // purpose, so a developer can export `PT_NO_DEVTOOLS=false` to see DevTools while debugging;
    // `envOverrides` still wins.
    PT_NO_DEVTOOLS: childEnv.PT_NO_DEVTOOLS ?? 'true',
    // An empty project root gets the sample WEB project the specs open by SAMPLE_WEB_PROJECT_ID
    PLATFORM_BIBLE_INSTALL_SAMPLE_PROJECT: 'true',
    // Placing the project root inside userDataDir means the existing teardown rmSync cleans it up.
    ...(opts.isolatedProjectRoot
      ? { PLATFORM_BIBLE_PROJECT_ROOT_FOLDER: path.join(userDataDir, 'projects') }
      : {}),
    // Caller-supplied overrides take precedence over all defaults above.
    ...opts.envOverrides,
  };
}

/**
 * `process.env` for an Electron child launched through Playwright: string-valued, as Playwright's
 * `env` requires, and without `ELECTRON_RUN_AS_NODE`, which VS Code and Claude Code set and which
 * would start the Electron binary as plain Node.js.
 *
 * @param alsoOmit Further variables to leave out
 */
export function electronChildEnv(...alsoOmit: string[]): Record<string, string> {
  const omitted = new Set(['ELECTRON_RUN_AS_NODE', ...alsoOmit]);
  return Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] => !omitted.has(entry[0]) && entry[1] !== undefined,
    ),
  );
}

/**
 * Best-effort removal of a user-data directory: never throws, so a stuck removal only warns instead
 * of replacing — or, called from a launch failure path, being the only thing that ran after — an
 * error that already sent the caller here.
 *
 * The retry is `fs.rmSync`'s own `maxRetries`/`retryDelay` (linear backoff: `retryDelay * attempt`,
 * ~5s total across 6 retries), which already covers EBUSY/EMFILE/ENFILE/ENOTEMPTY/EPERM. It exists
 * because a file lock here can outlive {@link killProcessTree} by a fraction of a second, not by
 * seconds: on Windows, Chromium's utility process releases its cache journal (e.g.
 * `Cache\No_Vary_Search\journal.baj`) moments after the tree is killed, not the instant it is.
 */
export function removeUserDataDirBestEffort(userDataDir: string): void {
  try {
    fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 250 });
  } catch (error) {
    console.warn(`[teardown] Could not remove ${userDataDir}: ${error}`);
  }
}

/**
 * Tear down an Electron instance: kill the process group, wait for close, and clean up the isolated
 * user-data directory.
 */
export async function teardownElectronApp(ctx: ElectronAppContext): Promise<void> {
  const { electronApp, userDataDir, appClosed, appPid, preserveUserDataDir } = ctx;
  const teardownStart = Date.now();

  // Teardown: kill the OS process and wait for Playwright to passively detect
  // the disconnection via the 'close' event registered above.
  // After a graceful quit, Playwright may have fully disposed the ElectronApplication by the time
  // teardown runs — on Windows its stdio closes promptly (no .NET watcher child holds the pipe
  // write-ends open, unlike Linux), and `process()` on the disposed object throws. Disposal
  // usually means the process exited, but not always — so fall back to the pid captured at launch
  // and ask the OS whether the process is still alive rather than assuming.
  let electronProcess: ReturnType<ElectronApplication['process']> | undefined;
  try {
    electronProcess = electronApp.process();
  } catch {
    electronProcess = undefined;
  }
  const pid = electronProcess?.pid ?? appPid;
  console.log(
    `${elapsedTag('teardown', teardownStart)} Closing Electron app... pid=${pid} exitCode=${electronProcess?.exitCode} signalCode=${electronProcess?.signalCode}`,
  );

  // On Linux, processLauncher.js spawns Electron with `detached: true`, making Electron the leader
  // of its own process group; its .NET data-provider and extension-host children inherit the
  // write-ends of Electron's stdout/stderr pipes, so signalling only that one pid leaves those
  // write-ends open. On Windows `pid` above is not even Electron's — Playwright launches it through
  // a `cmd.exe` wrapper there — so a plain kill of it leaves the wrapper's whole child tree running.
  // See {@link killProcessTree} for how each platform reaches the rest of the tree.

  /** Whether the Electron OS process is still running, per the best signal available. */
  const isProcessAlive = (): boolean => {
    if (electronProcess)
      // Node.js ChildProcess.exitCode/signalCode are null until the process exits
      // eslint-disable-next-line no-null/no-null
      return electronProcess.exitCode === null && electronProcess.signalCode === null;
    if (pid === undefined) return false;
    // No child-process handle (Playwright disposed it) — probe the OS directly. Shared with the
    // backup-ownership checks so both answer EPERM the same way: a refused signal means the process
    // exists, and reading it as dead here would leak an Electron holding the fixed debug port.
    return isPidAlive(pid);
  };

  if (isProcessAlive()) {
    if (!electronProcess)
      console.log(
        `${elapsedTag('teardown', teardownStart)} Playwright handle already disposed but pid ${pid} is still alive — killing anyway...`,
      );
    console.log(`${elapsedTag('teardown', teardownStart)} Sending SIGKILL to process group...`);
    if (pid) killProcessTree(pid, 'SIGKILL');
    console.log(
      `${elapsedTag('teardown', teardownStart)} Waiting for the process to exit after SIGKILL (up to 3s)...`,
    );
    await waitForProcessGone(electronProcess, appClosed, 3_000, pid);
    console.log(`${elapsedTag('teardown', teardownStart)} Done waiting after SIGKILL`);
  } else if (!electronProcess) {
    console.log(
      `${elapsedTag('teardown', teardownStart)} Playwright handle already disposed and the OS process has exited.`,
    );
  }

  // Wait for the extension-host's WebSocket server (port 8876) to release the port before the next
  // launch. Even a full-tree kill does not free it instantly — the extension host can take a moment
  // to unbind after being signalled, and keep port 8876 bound in the meantime, causing the next
  // test's waitForWebSocketReady to connect to the wrong (dying) server. Runs before the
  // preserve-and-return path too, since a relaunch reuses the same fixed port 8876.
  console.log(`${elapsedTag('teardown', teardownStart)} Waiting for port 8876 to be free...`);
  const portFreed = await waitForPortFree(DEFAULT_WEBSOCKET_PORT, 15_000, 100);
  if (portFreed) console.log(`${elapsedTag('teardown', teardownStart)} Port 8876 is free`);

  // A preserved profile stays on disk so a later launch can relaunch into it (see
  // LaunchElectronAppOptions.preserveUserDataDir). The last teardown of a relaunch chain runs with
  // the flag unset and deletes the directory below.
  if (preserveUserDataDir) {
    console.log(
      `${elapsedTag('teardown', teardownStart)} Preserving user data dir for relaunch: ${userDataDir}`,
    );
    console.log(`${elapsedTag('teardown', teardownStart)} Complete`);
    return;
  }

  console.log(`${elapsedTag('teardown', teardownStart)} Cleaning up user data dir...`);

  // Clean up the isolated user-data directory. See removeUserDataDirBestEffort for why this retries
  // rather than trusting the first attempt.
  removeUserDataDirBestEffort(userDataDir);

  // After the app has closed, so its own shutdown writes cannot land on top of what is restored.
  // Not reached when preserveUserDataDir returned above (an intermediate teardown of a relaunch
  // chain): that pin is left standing for the chain's next launch to inherit, or — if the chain
  // never reaches its final, non-preserving teardown — for global teardown's
  // restoreAppGlobalState()/restoreLeakedSettings() call to recover as a safety net.
  restoreAppGlobalState();
  console.log(`${elapsedTag('teardown', teardownStart)} Complete`);
}

/**
 * One JSON-RPC 2.0 request over WebSocket: open, send, wait for response id `1`, close. Ignores
 * unrelated messages until the matching response arrives.
 *
 * @param timeoutErrorMessage — optional; defaults to a `PAPI request "…" timed out …` message.
 */
async function sendPapiJsonRpcOnce<T>(
  method: string,
  timeoutErrorMessage?: string,
  params: unknown[] = [],
  port: number = DEFAULT_WEBSOCKET_PORT,
  perRequestTimeoutMs = 10_000,
): Promise<T> {
  const timeoutMessage =
    timeoutErrorMessage ?? `PAPI request "${method}" timed out after ${perRequestTimeoutMs}ms`;

  return new Promise<T>((resolve, reject) => {
    const ws = new WebSocket(`ws://localhost:${port}`);
    const timeout = setTimeout(() => {
      ws.close();
      reject(new Error(timeoutMessage));
    }, perRequestTimeoutMs);

    ws.on('open', () => {
      ws.send(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method,
          params,
        }),
      );
    });

    ws.on('message', (data) => {
      let parsed: { id?: number; error?: unknown; result?: unknown };
      try {
        parsed = JSON.parse(data.toString());
      } catch (err) {
        clearTimeout(timeout);
        ws.close();
        reject(err);
        return;
      }
      // Ignore unsolicited messages (notifications, events) that don't match our request id.
      if (parsed.id !== 1) return;
      clearTimeout(timeout);
      ws.close();
      if (parsed.error) {
        reject(new Error(`PAPI error: ${JSON.stringify(parsed.error)}`));
      } else {
        // JSON-RPC `result` is untyped; caller supplies T (e.g. RpcDiscoverResult for rpc.discover).
        // eslint-disable-next-line no-type-assertion/no-type-assertion
        resolve(parsed.result as T);
      }
    });

    ws.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
}

/**
 * @deprecated For CI smoke tests / app.fixture teardown only. Per-feature E2E tests must navigate
 *   through visible UI using cdp.fixture, not PAPI commands.
 *
 *   Send a PAPI command over WebSocket (`method` = `command:` + `command`). Opens a connection, sends
 *   the request, waits for the response, then closes.
 */
export async function sendPapiCommand<T = unknown>(
  command: string,
  args: unknown[] = [],
  port: number = DEFAULT_WEBSOCKET_PORT,
): Promise<T> {
  return sendPapiJsonRpcOnce<T>(
    `command:${command}`,
    `PAPI command "${command}" timed out after 10s`,
    args,
    port,
    10_000,
  );
}

/**
 * Send a single JSON-RPC request where `method` is a PAPI request type (e.g. `rpc.discover`). Opens
 * a connection, sends one request, waits for the matching response id, then closes.
 */
export async function sendPapiRequestOnce<T>(
  method: string,
  params: unknown[] = [],
  port: number = DEFAULT_WEBSOCKET_PORT,
  perRequestTimeoutMs = 10_000,
): Promise<T> {
  return sendPapiJsonRpcOnce<T>(method, undefined, params, port, perRequestTimeoutMs);
}

/**
 * Poll `rpc.discover` until a method matching `methodName` appears in `result.methods` or
 * `timeoutMs` elapses. Uses the same registration map as the live PAPI server (renderer-registered
 * commands included).
 *
 * @param methodName Exact method name, or a pattern to match against every registered name (for
 *   names that carry a runtime-assigned suffix, e.g. a window-scoped command).
 */
export async function waitForPapiMethodRegistered(
  methodName: string | RegExp,
  port: number = DEFAULT_WEBSOCKET_PORT,
  timeoutMs = PAPI_METHOD_REGISTRATION_TIMEOUT_MS,
): Promise<void> {
  await waitForPapiMethodsRegistered([methodName], port, timeoutMs, RPC_DISCOVER_POLL_INTERVAL_MS);
}

/**
 * Poll `rpc.discover` until EVERY entry of `methodNames` has a matching registered method, or
 * `timeoutMs` elapses. One `rpc.discover` fetch per round serves the whole set, so waiting for
 * several methods costs no more requests than waiting for one. The timeout error names the entries
 * still missing at the last successful fetch.
 *
 * @param methodNames Exact method names or patterns (see {@link waitForPapiMethodRegistered})
 * @param pollIntervalMs Pause between rounds
 */
export async function waitForPapiMethodsRegistered(
  methodNames: ReadonlyArray<string | RegExp>,
  port: number = DEFAULT_WEBSOCKET_PORT,
  timeoutMs = PAPI_METHOD_REGISTRATION_TIMEOUT_MS,
  pollIntervalMs = RPC_DISCOVER_SET_POLL_INTERVAL_MS,
): Promise<void> {
  const isMatch = (methodName: string | RegExp, name: string) =>
    typeof methodName === 'string' ? name === methodName : methodName.test(name);
  const start = Date.now();
  let missing: ReadonlyArray<string | RegExp> = methodNames;
  while (Date.now() - start < timeoutMs) {
    const remaining = timeoutMs - (Date.now() - start);
    try {
      // Sequential polling: each attempt must finish (or time out) before the next;
      // parallelizing would defeat the retry/backoff.
      // eslint-disable-next-line no-await-in-loop
      const result = await sendPapiRequestOnce<RpcDiscoverResult>(
        GET_METHODS,
        [],
        port,
        singleAttemptBudgetMs(remaining),
      );
      const registered = result.methods ?? [];
      missing = methodNames.filter(
        (methodName) => !registered.some((m) => isMatch(methodName, m.name)),
      );
      if (missing.length === 0) return;
    } catch {
      /* next poll */
    }
    const sleepMs = Math.min(pollIntervalMs, timeoutMs - (Date.now() - start));
    if (sleepMs <= 0) break;
    // Sequential polling: each attempt must finish (or time out) before the next;
    // parallelizing would defeat the retry/backoff.
    // eslint-disable-next-line no-await-in-loop
    await sleep(sleepMs);
  }
  throw new Error(
    `PAPI method(s) ${missing.map((m) => (typeof m === 'string' ? `"${m}"` : String(m))).join(', ')} not listed in rpc.discover within ${timeoutMs}ms`,
  );
}

/**
 * Serialized PAPI request for `ProjectLookupService.getMetadataForAllProjects` (see
 * `network-object.service.ts` `getNetworkObjectRequestType`).
 */
const PROJECT_LOOKUP_GET_ALL_PROJECTS_METHOD =
  'object:ProjectLookupService.getMetadataForAllProjects';

/**
 * Poll until project lookup returns at least one project. PDP factories can register after the dock
 * is visible; select-project dialogs need metadata before they render `.project-list` buttons.
 */
export async function waitForAtLeastOneProjectMetadata(
  port: number = DEFAULT_WEBSOCKET_PORT,
  timeoutMs = PAPI_METHOD_REGISTRATION_TIMEOUT_MS,
): Promise<void> {
  return waitForProjectMetadata(() => true, 'any project', port, timeoutMs);
}

/**
 * Wait until project lookup reports a project the caller can name.
 *
 * "At least one project" is not the same precondition as "the project this spec is about". Projects
 * register in whatever order their PDP factories come up, and a non-scripture project routinely
 * registers first — so a spec that waits for a non-empty list and then opens a SPECIFIC project by
 * id can proceed before that project exists, and fails later on something that looks unrelated.
 *
 * @param matches Predicate identifying the project the caller needs.
 * @param description How to name that project if it never arrives, e.g. "the sample WEB project".
 */
export async function waitForProjectMetadata(
  matches: (project: { id?: string }) => boolean,
  description: string,
  port: number = DEFAULT_WEBSOCKET_PORT,
  timeoutMs = PAPI_METHOD_REGISTRATION_TIMEOUT_MS,
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const remaining = timeoutMs - (Date.now() - start);
    try {
      // Sequential polling: each attempt must finish (or time out) before the next;
      // parallelizing would defeat the retry/backoff.
      // eslint-disable-next-line no-await-in-loop
      const result = await sendPapiRequestOnce<({ id?: string } | undefined)[]>(
        PROJECT_LOOKUP_GET_ALL_PROJECTS_METHOD,
        [],
        port,
        singleAttemptBudgetMs(remaining),
      );
      if (Array.isArray(result) && result.some((project) => matches(project ?? {}))) return;
    } catch {
      /* PDP factories or network object not ready yet */
    }
    const sleepMs = Math.min(RPC_DISCOVER_POLL_INTERVAL_MS, timeoutMs - (Date.now() - start));
    if (sleepMs <= 0) break;
    // Sequential polling: each attempt must finish (or time out) before the next;
    // parallelizing would defeat the retry/backoff.
    // eslint-disable-next-line no-await-in-loop
    await sleep(sleepMs);
  }
  throw new Error(
    `Project lookup did not report ${description} within ${timeoutMs}ms (PDP factories may not be registered).`,
  );
}

/**
 * JSON-RPC method for the menu data provider's `getMainMenu` (see `menu-data.service-model.ts`'s
 * `menuDataServiceProviderName`) — same `object:<providerName>-data.<method>` convention as
 * SETTINGS_GET_METHOD above.
 */
const MENU_DATA_GET_MAIN_MENU_METHOD =
  'object:platform.menuDataServiceDataProvider-data.getMainMenu';

/** Main menu item shape {@link isLocalizedAboutMenuItem} and {@link waitForMainMenuItem} read. */
export type PolledMainMenuItem = { command?: string; label?: string };

/**
 * Whether `item` is the main menu's "About Platform.Bible" entry with its label already replaced by
 * localized text, rather than still showing `menu.data.json`'s raw `%mainMenu_about%` placeholder.
 */
export function isLocalizedAboutMenuItem(item: PolledMainMenuItem): boolean {
  return item.command === 'platform.about' && /About Platform\.Bible/i.test(item.label ?? '');
}

/**
 * Wait until the main menu reports an item matching `matches` — used to confirm the extension host
 * has replaced a placeholder with real text, not merely that the item exists.
 *
 * `menu-data.service-host.ts` registers this data provider from the extension host's own startup
 * `Promise.all`, which runs BEFORE `extensionService.initialize()` — so it answers requests from
 * the moment it registers, but its very first snapshot is seeded straight from the raw, unlocalized
 * `menu.data.json`: every label is still its literal `%localize_key%` placeholder. The engine only
 * replaces that snapshot — and notifies the renderer's subscription — once the extension host's
 * first contribution resync completes and calls the engine's `rebuildMenus()`. None of
 * `waitForAppReady`'s own signals (the dock layout, the renderer's window-scoped shards, the
 * first-run gate, the overlay) observe this, because they are all renderer-only: the menubar's
 * items arrive from the extension host, not the renderer, so a spec that drives the menubar by name
 * (clicking a trigger, matching an item's text) needs this extension-host signal too, or it can
 * open a menu whose data is still mid-replacement underneath it.
 *
 * Re-requests the provider's live state on every attempt rather than trusting one snapshot (same
 * reason {@link waitForProjectMetadata} does), so it cannot report ready before the data has
 * genuinely turned over — unlike gating on `waitForResyncContributions()` (or anything built on it,
 * e.g. the settings data provider's `getLocalizedSettingsContributionInfo`): that promise resolves
 * on the extension-host side BEFORE the resync's own subscribers — including this same menu rebuild
 * — are awaited, so it settles too early to prove the menu data itself has changed.
 *
 * @param matches Predicate identifying the item this caller needs (e.g.
 *   {@link isLocalizedAboutMenuItem}).
 * @param description How to name that item if it never arrives, for the timeout error.
 */
export async function waitForMainMenuItem(
  matches: (item: PolledMainMenuItem) => boolean,
  description: string,
  port: number = DEFAULT_WEBSOCKET_PORT,
  timeoutMs = PAPI_METHOD_REGISTRATION_TIMEOUT_MS,
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const remaining = timeoutMs - (Date.now() - start);
    try {
      // Sequential polling: each attempt must finish (or time out) before the next;
      // parallelizing would defeat the retry/backoff.
      // eslint-disable-next-line no-await-in-loop
      const mainMenu = await sendPapiRequestOnce<{ items?: PolledMainMenuItem[] }>(
        MENU_DATA_GET_MAIN_MENU_METHOD,
        [],
        port,
        singleAttemptBudgetMs(remaining),
      );
      if (mainMenu.items?.some(matches)) return;
    } catch {
      /* provider not registered yet, or a transient request failure; next poll */
    }
    const sleepMs = Math.min(RPC_DISCOVER_POLL_INTERVAL_MS, timeoutMs - (Date.now() - start));
    if (sleepMs <= 0) break;
    // Sequential polling: each attempt must finish (or time out) before the next;
    // parallelizing would defeat the retry/backoff.
    // eslint-disable-next-line no-await-in-loop
    await sleep(sleepMs);
  }
  throw new Error(`Main menu never reported ${description} within ${timeoutMs}ms.`);
}

/** Who wrote a backup, from this process's point of view. */
type BackupOwner = 'ours' | 'orphaned' | 'live';

/**
 * Whether a process is still running.
 *
 * EPERM counts as ALIVE. The signal was refused, which only happens for a process that exists — on
 * Windows, and for a pid owned by another user. Reading that as dead is the dangerous direction,
 * because every caller uses this to decide whether destroying a developer's files is safe.
 */
export function isPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // `catch` binds `unknown`; reading `.code` is the only way to tell EPERM from ESRCH
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    return (error as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/**
 * Who owns a backup: this process, nobody (the run that wrote it is gone), or a run still going.
 *
 * Recovery is deliberately best-effort. A pid is the only ownership signal Node can read portably,
 * and pids are recycled, so a backup whose owner's pid has since been reused reads as `live` and is
 * left alone. That is the fail-closed direction: the cost is a backup the developer restores by
 * hand, never files destroyed underneath a running app.
 */
export function classifyBackupOwner(ownerPid: number): BackupOwner {
  if (ownerPid === process.pid) return 'ours';
  return isPidAlive(ownerPid) ? 'live' : 'orphaned';
}

/**
 * Distinguishes quarantine destinations computed within the same millisecond, in the same process —
 * the app-global backup's directory and its manifest are quarantined together under one
 * caller-supplied `stamp` (see {@link quarantineUnreadableBackup}), which would otherwise collide.
 */
let quarantineCallCount = 0;

/**
 * How many colliding destinations {@link quarantineUnreadableBackup} will retry past before giving
 * up.
 */
const MAX_QUARANTINE_ATTEMPTS = 10;

/** What one candidate destination told {@link quarantineUnreadableBackup} to do next. */
type QuarantineAttemptOutcome = 'moved' | 'nothing-to-quarantine' | 'collision';

/**
 * Try moving `target` to exactly `quarantined`, reporting what happened rather than deciding what
 * to do about it — that decision needs the caller's attempt count and its own `target`, neither of
 * which this needs to know.
 */
function attemptQuarantineMove(target: string, quarantined: string): QuarantineAttemptOutcome {
  // Never overwrite an earlier quarantine — it holds some other run's only copy.
  if (fs.existsSync(quarantined)) return 'collision';
  try {
    fs.renameSync(target, quarantined);
    return 'moved';
  } catch (error) {
    // `catch` binds `unknown`; reading `.code` is the only way to tell these apart
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    const errnoError = error as NodeJS.ErrnoException;
    // Nothing at `target` (any more) — there is nothing to quarantine, which is not a failure.
    if (errnoError.code === 'ENOENT') return 'nothing-to-quarantine';
    // Another process won the race between the existence check above and this rename — report a
    // collision so the caller tries the next destination, rather than either overwriting it or
    // giving up.
    if (errnoError.code === 'EEXIST' || errnoError.code === 'ENOTEMPTY') return 'collision';
    // A permission problem or a lock (EPERM/EBUSY) is not a condition this function invented the
    // target's unreadable-ness to explain — it says nothing about whether `target` itself is
    // usable, and quarantining a backup this run merely could not move right now would discard
    // something that may still be perfectly good. Surface it instead of guessing.
    console.warn(`Could not quarantine ${target} to ${quarantined}: ${errnoError.message}`);
    throw new Error(`Failed to quarantine ${target} to ${quarantined}`, { cause: errnoError });
  }
}

/**
 * Move a backup this run cannot make sense of out of the way, and report where it went.
 *
 * Renamed rather than deleted: an unreadable backup is still the only surviving record of what the
 * run that wrote it parked, and discarding that is a decision for whoever comes to look. Leaving it
 * where it is, though, is not the conservative choice it looks like — the pin paths refuse to act
 * while one stands, so a backup nothing ever moves stops every later run, on every worker, until a
 * human deletes a gitignored file by hand.
 *
 * The destination is checked for existence explicitly, rather than left to `renameSync` itself,
 * because the two kinds of target this moves — a settings file and an app-global backup directory —
 * disagree about what happens when the destination is already taken: POSIX `rename(2)` silently
 * REPLACES an existing regular-file destination instead of failing, so relying on the OS call alone
 * to detect a collision fails open for a file target while failing closed (`ENOTEMPTY`) for a
 * directory one. Checking first, and retrying under a fresh destination on any collision either
 * check misses, treats both the same way: neither ever overwrites another run's only copy.
 *
 * @param stamp Shared by the parts of one backup — the app-global directory and its manifest are
 *   moved together, and a reader can only pair them up again if their names agree. Combined with
 *   this process's pid and a monotonically increasing per-call counter, so two quarantine calls
 *   sharing one `stamp` still land on distinct destinations.
 * @returns Where it was moved to, or undefined when there was nothing at `target` to move. Callers
 *   phrase both outcomes: this one is silent so a recovery path reports its own state once.
 */
function quarantineUnreadableBackup(
  target: string,
  stamp: number = Date.now(),
): string | undefined {
  for (let attempt = 0; attempt < MAX_QUARANTINE_ATTEMPTS; attempt += 1) {
    // Epoch milliseconds rather than an ISO timestamp: `:` is not a legal filename character on
    // Windows, and these files are written on all three platforms.
    const quarantined = `${target}.unreadable-${stamp}-${process.pid}-${quarantineCallCount}`;
    quarantineCallCount += 1;
    const outcome = attemptQuarantineMove(target, quarantined);
    if (outcome === 'moved') return quarantined;
    if (outcome === 'nothing-to-quarantine') return undefined;
    // 'collision': fall through and try the next candidate destination.
  }
  throw new Error(
    `Failed to quarantine ${target}: ${MAX_QUARANTINE_ATTEMPTS} candidate destinations in a row ` +
      'were already taken.',
  );
}

/**
 * Write a file so no reader can ever observe it half-written.
 *
 * `writeFileSync` truncates before it writes, so an interrupt inside that window leaves a zero-byte
 * or partial file behind. Renaming a fully-written temporary file over the target is atomic within
 * a filesystem, so a reader sees either the previous contents or the complete new ones.
 *
 * The temp path carries the writing process's pid. A shared `${filePath}.tmp` would let two
 * processes writing the same target each overwrite the other's temp file before either renames, so
 * one rename could install the other's contents under a path it believes is its own. Within a
 * process the writes are synchronous, so the pid alone is enough to keep them apart.
 */
function writeFileAtomic(filePath: string, contents: string): void {
  const tempPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tempPath, contents);
  fs.renameSync(tempPath, filePath);
}

/**
 * The settings file the app reads at startup in development.
 *
 * Resolved on each call rather than captured once, so the unit tests covering the crash-recovery
 * logic below can point it at a temp directory. Without that they would have to exercise it against
 * the developer's real settings file — and a test that can eat your settings while proving settings
 * are not eaten is not worth the coverage.
 */
function settingsPath(): string {
  return (
    process.env.PT_E2E_SETTINGS_PATH ??
    path.resolve(__dirname, '../../dev-appdata/data/settings.json')
  );
}

/**
 * Where {@link preConfigureSettings} parks the developer's real settings while a test's overrides
 * are in place, so a run that dies before its restore can be undone by the NEXT run's global setup
 * rather than leaving test values on disk forever.
 */
function settingsBackupPath(): string {
  return `${settingsPath()}.e2e-backup`;
}

/**
 * Directory backing the MAIN process's `localStorage`.
 *
 * The main process has no browser `localStorage`, so it uses a polyfill
 * (`src/node/polyfills/local-storage.polyfill.ts`) that writes one file per key under `getAppDir()`
 * — the shared, gitignored `dev-appdata`. A renderer's `localStorage`, by contrast, lives inside
 * Electron's `--user-data-dir`, which every isolated launch creates fresh.
 *
 * That difference is the whole reason this pin exists: app-global state held in main (the scroll
 * group's reference, the theme) survives an app launch, so without a reset each test inherits
 * whatever reference the previous test — or the developer's own last session — left behind.
 *
 * Resolved per call so the tests covering this logic can point it at a temp directory.
 */
function mainLocalStorageDir(): string {
  return (
    process.env.PT_E2E_MAIN_LOCAL_STORAGE_DIR ??
    path.resolve(__dirname, '../../dev-appdata/local-storage/main')
  );
}

/** Where {@link pinAppGlobalState} parks the developer's real app-global state. */
function mainLocalStorageBackupDir(): string {
  return `${mainLocalStorageDir()}.e2e-backup`;
}

/**
 * Names of the keys currently stored, or an empty array when the store does not exist yet.
 *
 * Files only. A directory here would make `copyFileSync` throw part-way through a backup that has
 * already been created, and every later run would then treat that half-copied backup as complete.
 */
function storedKeyNames(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name);
}

/** Where {@link pinAppGlobalState} records who took the pin and what it parked. */
function mainLocalStorageBackupManifestPath(): string {
  return `${mainLocalStorageDir()}.e2e-backup.json`;
}

/**
 * What the app-global backup records. Kept beside the backup directory rather than inside it, so
 * the directory holds nothing but parked keys.
 */
interface AppGlobalBackup {
  ownerPid: number;
  createdAt: string;
  /** The keys parked. Empty is meaningful: it says the store was empty when the pin was taken. */
  pinnedKeys: string[];
  /**
   * Whether the copy loop that fills the backup directory has finished. Written `false` before that
   * loop starts and rewritten `true` only once every parked key has copied, so a manifest left
   * behind by a kill or a throw mid-copy is distinguishable from one whose directory can actually
   * be trusted to hold what `pinnedKeys` promises.
   */
  complete: boolean;
}

/** Read the manifest, or `undefined` when it is absent, unreadable, or predates this format. */
function readAppGlobalBackup(): AppGlobalBackup | undefined {
  if (!fs.existsSync(mainLocalStorageBackupManifestPath())) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(mainLocalStorageBackupManifestPath(), 'utf-8'));
  } catch {
    return undefined;
  }
  // JSON.parse returns `any`; this narrows the shape this file's own writer produces
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  const manifest = parsed as Partial<AppGlobalBackup> | null;
  if (typeof manifest?.ownerPid !== 'number') return undefined;
  if (!Array.isArray(manifest.pinnedKeys)) return undefined;
  return {
    ownerPid: manifest.ownerPid,
    createdAt: manifest.createdAt ?? '',
    pinnedKeys: manifest.pinnedKeys,
    // A manifest written before this field existed, or one whose loop never got the chance to
    // flip it, is exactly the shape that must NOT be trusted as restorable.
    complete: manifest.complete === true,
  };
}

/**
 * Empty the main process's app-global storage for the duration of a run, parking the developer's
 * own values so they can be put back.
 *
 * Every entry {@link storedKeyNames} enumerates, rather than a fixed list of keys: what must not
 * carry over is "app-global state the main process persists outside the isolated user-data
 * directory", and a fixed list would silently stop covering that the next time a service starts
 * persisting something. Parking and emptying every enumerated entry means a future spec that seeds
 * main-side storage before launch fails visibly instead of leaking quietly.
 *
 * Only the FIRST pin writes a backup, so a relaunch chain (which pins once and reads the state its
 * own earlier launch wrote) cannot overwrite the developer's values with test ones.
 *
 * @returns A function that restores what was parked. Safe to call when nothing was pinned.
 */
export function pinAppGlobalState(): () => void {
  const liveDir = mainLocalStorageDir();
  const backupDir = mainLocalStorageBackupDir();

  // A backup a previous pin in this worker left incomplete — killed or thrown out of mid-copy — is
  // unusable: its directory holds only whichever keys the loop reached, but its manifest names the
  // same pid as this call (a worker reuses one process across tests), so nothing downstream can
  // tell it apart from a backup that finished. Move it aside before deciding anything else, so this
  // call starts from either a complete backup or none — never from one it would otherwise trust by
  // pid alone.
  //
  // An incomplete backup owned by a *different, still-live* process is not this worker's own stale
  // leftover — it is another run's copy loop still in flight. Quarantining it out from under that
  // run would let this call believe it created the backup and go on to empty the live store while
  // the other run's app is still using it, so liveness is checked before completeness here too (the
  // same ordering `restoreAppGlobalState` uses).
  const standingBeforeQuarantine = readAppGlobalBackup();
  if (
    fs.existsSync(backupDir) &&
    standingBeforeQuarantine?.complete !== true &&
    (standingBeforeQuarantine === undefined ||
      classifyBackupOwner(standingBeforeQuarantine.ownerPid) !== 'live')
  ) {
    const stamp = Date.now();
    const movedDir = quarantineUnreadableBackup(backupDir, stamp);
    const movedManifest = fs.existsSync(mainLocalStorageBackupManifestPath())
      ? quarantineUnreadableBackup(mainLocalStorageBackupManifestPath(), stamp)
      : undefined;
    console.warn(
      `Quarantined an incomplete app-global backup${movedDir ? ` (directory to ${movedDir})` : ''}` +
        `${movedManifest ? ` (manifest to ${movedManifest})` : ''}: a previous pin did not finish ` +
        'copying, so its directory cannot be trusted to hold what it promised. Pinning fresh instead.',
    );
  }

  const createdBackup = !fs.existsSync(backupDir);
  if (createdBackup) {
    fs.mkdirSync(backupDir, { recursive: true });
    const parked = storedKeyNames(liveDir);
    // The manifest is what makes an empty backup meaningful. Without it, "the store was empty when
    // we pinned" and "there is no backup" are the same empty directory, and the second reading
    // empties the store for real.
    //
    // Written BEFORE the copy loop with complete:false, then rewritten atomically with
    // complete:true once every key has copied. A run killed or thrown out of mid-copy leaves the
    // false version standing, which the quarantine check above catches on the next call in this
    // worker instead of treating the partial directory as restorable.
    writeFileAtomic(
      mainLocalStorageBackupManifestPath(),
      JSON.stringify({
        ownerPid: process.pid,
        createdAt: new Date().toISOString(),
        pinnedKeys: parked,
        complete: false,
      }),
    );
    parked.forEach((key) => {
      fs.copyFileSync(path.join(liveDir, key), path.join(backupDir, key));
    });
    writeFileAtomic(
      mainLocalStorageBackupManifestPath(),
      JSON.stringify({
        ownerPid: process.pid,
        createdAt: new Date().toISOString(),
        pinnedKeys: parked,
        complete: true,
      }),
    );
  }
  // Empty the store ONLY when something can put it back: either this call just parked it, or the
  // standing backup is one this process took, finished copying, and can still restore. A backup
  // directory left by a run that died before writing its manifest exists but says nothing, so every
  // later pin would park nothing and — without this guard — empty the store anyway, permanently, on
  // every run. Same for a backup another live run owns: we can neither park nor restore, so emptying
  // is pure loss.
  const standing = readAppGlobalBackup();
  const canRestoreWhatWeEmpty =
    createdBackup ||
    (standing !== undefined &&
      standing.complete &&
      classifyBackupOwner(standing.ownerPid) === 'ours');
  if (canRestoreWhatWeEmpty)
    storedKeyNames(liveDir).forEach((key) => fs.rmSync(path.join(liveDir, key), { force: true }));
  else
    console.warn(
      `Leaving ${liveDir} as it is: ${mainLocalStorageBackupDir()} stands but this run cannot ` +
        'restore it, so emptying the store would discard state nothing could put back. A launch ' +
        'may therefore inherit app-global state from the developer or from an earlier run. An ' +
        `unreadable backup clears itself: the next run's global setup moves it aside as ` +
        `${mainLocalStorageBackupDir()}.unreadable-<epoch ms>-<pid>-<counter>, keeping its ` +
        `contents. One a live ` +
        'run owns is left alone on purpose until that run ends.',
    );

  return () => {
    // Only the call that wrote the backup may undo it. A relaunch chain pins more than once, and a
    // later launch's teardown restoring the standing pin would hand the chain's next launch a
    // restored store with nothing left to undo what it writes.
    if (createdBackup) restoreAppGlobalState();
  };
}

/**
 * Put back app-global state a previous run parked and never restored, and report which keys were
 * recovered.
 *
 * Called both at teardown and from global setup, because a run killed mid-flight leaves the
 * developer's scroll position and theme emptied out until something puts them back.
 *
 * An absent store and an empty one are treated alike: the polyfill recreates the directory on
 * demand, so leaving an empty one behind changes nothing.
 *
 * @returns The recovered key names, or undefined when there was nothing to restore. Names only —
 *   the values are the developer's own state, not something to print.
 */
export function restoreAppGlobalState(): string[] | undefined {
  const liveDir = mainLocalStorageDir();
  const backupDir = mainLocalStorageBackupDir();
  if (!fs.existsSync(backupDir) && !fs.existsSync(mainLocalStorageBackupManifestPath()))
    return undefined;

  const manifest = readAppGlobalBackup();
  if (manifest === undefined) {
    // One stamp for both halves: the directory holds the keys and the manifest says who parked
    // them, so whoever inspects them has to be able to see which belongs to which.
    const stamp = Date.now();
    const movedDir = fs.existsSync(backupDir)
      ? quarantineUnreadableBackup(backupDir, stamp)
      : undefined;
    const movedManifest = fs.existsSync(mainLocalStorageBackupManifestPath())
      ? quarantineUnreadableBackup(mainLocalStorageBackupManifestPath(), stamp)
      : undefined;
    console.warn(
      movedDir === undefined && movedManifest === undefined
        ? `Leaving ${backupDir} alone: it has no readable record of which run took it, and it ` +
            'could not be moved aside. Nothing was restored and nothing was deleted, but app-global ' +
            'state will not be isolated while it stands — inspect it by hand.'
        : `Moved the app-global backup aside to ${[movedDir, movedManifest]
            .filter((moved) => moved !== undefined)
            .join(
              ' and ',
            )}: it has no readable record of which run took it. Nothing was restored ` +
            'and nothing was deleted — what moved holds app-global state an earlier run parked, ' +
            'which may be yours, so look before removing it.',
    );
    return undefined;
  }
  if (classifyBackupOwner(manifest.ownerPid) === 'live') {
    console.warn(
      `Leaving ${backupDir} alone: process ${manifest.ownerPid} still owns it, so another run is ` +
        'using these files. To recover by hand once that run has ended, move the files in that ' +
        'directory back beside it and delete the directory.',
    );
    return undefined;
  }
  if (!manifest.complete) {
    // The manifest is readable, but the copy loop that fills the directory never finished — a kill
    // or a throw mid-copy. Trusting `parked` here would restore only whichever keys happened to
    // land and then report the manifest's full `pinnedKeys` list as recovered, telling a caller a
    // complete recovery happened when part of it was silently lost. Quarantine it instead, the same
    // way an unreadable one is handled, and report nothing restored.
    const stamp = Date.now();
    const movedDir = fs.existsSync(backupDir)
      ? quarantineUnreadableBackup(backupDir, stamp)
      : undefined;
    const movedManifest = quarantineUnreadableBackup(mainLocalStorageBackupManifestPath(), stamp);
    console.warn(
      movedDir === undefined && movedManifest === undefined
        ? `Leaving ${backupDir} alone: its manifest is readable but never finished copying, and it ` +
            'could not be moved aside. Nothing was restored and nothing was deleted, but app-global ' +
            'state will not be isolated while it stands — inspect it by hand.'
        : `Moved the incomplete app-global backup aside to ${[movedDir, movedManifest]
            .filter((moved) => moved !== undefined)
            .join(
              ' and ',
            )}: its manifest never finished copying, so it cannot be trusted to hold ` +
            'what it promised. Nothing was restored and nothing was deleted — what moved may hold ' +
            'some of your state; look before removing it.',
    );
    return undefined;
  }

  // Read what goes back BEFORE emptying anything, so a backup that turns out to hold nothing cannot
  // cost the developer the store it was supposed to protect.
  const parked = storedKeyNames(backupDir);

  // Clearing what is live is only safe when THIS process pinned: then the extra keys are its own
  // run's output. For a backup recovered from a run that has died, keys accumulated since cannot be
  // told from run output, and the developer's are the ones at stake — so restore over the top and
  // leave the rest, which is untidy but never destructive.
  //
  // It also requires the directory the keys came from to still be there. This function removes that
  // directory and THEN the manifest, so a run killed between the two leaves a manifest naming this
  // process with nothing behind it; clearing then would delete the developer's keys with nothing to
  // put back. An empty pin is different and still clears: its directory exists and is legitimately
  // empty, which is a store that was empty when it was taken.
  if (classifyBackupOwner(manifest.ownerPid) === 'ours' && fs.existsSync(backupDir))
    storedKeyNames(liveDir).forEach((key) => fs.rmSync(path.join(liveDir, key), { force: true }));

  if (parked.length > 0) fs.mkdirSync(liveDir, { recursive: true });
  parked.forEach((key) => {
    fs.copyFileSync(path.join(backupDir, key), path.join(liveDir, key));
  });
  const backupDirWasThere = fs.existsSync(backupDir);
  fs.rmSync(backupDir, { recursive: true, force: true });
  fs.rmSync(mainLocalStorageBackupManifestPath(), { force: true });

  // Nothing was restored when the directory holding the parked keys had already gone: the manifest
  // still lists them, but they were put back by whichever run removed it. Reporting its list here
  // would have callers announce a recovery that did not happen.
  if (!backupDirWasThere) return [];
  // The parked names, even when empty: an empty pin is a recovery that restored nothing, which is a
  // different thing from having found no backup, and global setup reports them differently.
  return manifest.pinnedKeys;
}

/**
 * What the backup file holds: whether a settings file existed before the first pin, and its exact
 * bytes if it did.
 *
 * Recorded as a shape rather than a sentinel because "no settings file" and "an empty settings
 * file" are different states that must restore differently, and any string sentinel conflates
 * them.
 */
interface SettingsBackup {
  /** The process that took the pin. See {@link classifyBackupOwner}. */
  ownerPid: number;
  createdAt: string;
  existed: boolean;
  contents?: string;
  /** The keys the pin wrote, so a restore can undo exactly those and nothing else. */
  pinnedKeys: string[];
}

/**
 * Parse a settings-shaped JSON object, or an empty object when it is absent or unreadable.
 *
 * Unreadable maps to empty rather than throwing: the callers below are recovery paths, and a
 * recovery that dies on a corrupt file leaves the developer worse off than one that treats it as
 * having nothing to preserve.
 */
function parseSettingsObject(raw: string | undefined): Record<string, unknown> {
  if (raw === undefined) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || !parsed || Array.isArray(parsed)) return {};
    // Narrowed directly above to a non-null, non-array object, which is the settings file's shape
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    return parsed as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** Whether two settings objects hold the same keys with the same values, regardless of key order. */
function sameSettings(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const aKeys = Object.keys(a).sort();
  const bKeys = Object.keys(b).sort();
  if (aKeys.length !== bKeys.length) return false;
  return aKeys.every(
    (key, index) => bKeys[index] === key && JSON.stringify(a[key]) === JSON.stringify(b[key]),
  );
}

/**
 * Read the backup, or `undefined` when it cannot be trusted.
 *
 * All-or-nothing on purpose. A backup that does not parse, or that carries no owner, is a backup we
 * cannot reason about — a torn write, or one written before backups recorded who took them. The
 * only safe reading of "I do not understand this file" is to change nothing: guessing at its
 * meaning is how a truncated backup ends up written into the developer's settings verbatim.
 *
 * That reading applies only to a MISSING or CORRUPT backup — `undefined` is also what tells a
 * caller to quarantine it. A backup this run merely could not read right NOW, because something
 * else holds it open or has denied permission (`EPERM`/`EBUSY`), is a different condition: nothing
 * says the file itself is bad, so folding it into the same `undefined` would quarantine — and
 * thereby discard from the normal recovery path — a backup that might read perfectly well a moment
 * later. That case is thrown instead, with the original error attached as `cause`.
 */
function readSettingsBackup(): SettingsBackup | undefined {
  let raw: string;
  try {
    raw = fs.readFileSync(settingsBackupPath(), 'utf-8');
  } catch (error) {
    // `catch` binds `unknown`; reading `.code` is the only way to tell ENOENT from a lock/permission
    // error
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    const errnoError = error as NodeJS.ErrnoException;
    // No backup at all — nothing to trust or distrust.
    if (errnoError.code === 'ENOENT') return undefined;
    throw new Error(`Could not read ${settingsBackupPath()}`, { cause: errnoError });
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return undefined;
  }
  // JSON.parse returns `any`; this narrows the shape this function's own writer produces
  // eslint-disable-next-line no-type-assertion/no-type-assertion
  const backup = parsed as Partial<SettingsBackup> | null;
  if (typeof backup?.ownerPid !== 'number') return undefined;
  if (typeof backup.existed !== 'boolean') return undefined;
  if (!Array.isArray(backup.pinnedKeys)) return undefined;
  // Rebuilt field by field rather than asserted: the checks above narrow each one, and building the
  // result is what makes that narrowing something the compiler can see.
  return {
    ownerPid: backup.ownerPid,
    createdAt: backup.createdAt ?? '',
    existed: backup.existed,
    ...(backup.contents !== undefined ? { contents: backup.contents } : {}),
    pinnedKeys: backup.pinnedKeys,
  };
}

/**
 * Undo a settings pin left behind by a run that never reached its teardown, and report which
 * settings it found. Safe to call when there is nothing to restore.
 *
 * The restore returned by `preConfigureSettings` is normally called from a launch fixture's own
 * teardown, not a test-framework `afterAll` (the one exception,
 * `window-layout-persistence.spec.ts`, manages its own launches by hand and does use
 * `test.afterAll`), so Ctrl+C, a killed worker, or a crashed run all leave the pinned values in the
 * shared settings file. The four multi-window specs pin `interfaceMode: 'power'`, so the usual
 * symptom is an unrelated suite silently running in the wrong interface mode days later. CI never
 * sees any of this — it starts from a fresh checkout with no `dev-appdata/` at all — which is what
 * makes it present as "green in CI, red for me".
 *
 * @returns The top-level keys of the file that was left behind, or `undefined` when there was
 *   nothing to undo. Keys rather than contents: that file holds the developer's real settings too,
 *   including registration details, and the diagnostic question is only ever WHICH settings
 *   leaked.
 */
export function restoreLeakedSettings(): string[] | undefined {
  if (!fs.existsSync(settingsBackupPath())) return undefined;

  const backup = readSettingsBackup();
  if (backup === undefined) {
    // A baseline whose backup cannot be read cannot be trusted as the developer's own: whatever
    // wrote a backup this run cannot make sense of may have already merged pinned overrides into
    // the live file before dying, and an unreadable backup is exactly the case where this run
    // cannot tell a clean baseline from a polluted one. Quarantine the live file alongside the
    // backup, under the same stamp, so the next `preConfigureSettings` starts from "no settings"
    // instead of laundering a leak as though it were legitimate.
    const stamp = Date.now();
    const movedBackup = quarantineUnreadableBackup(settingsBackupPath(), stamp);
    const movedSettings = fs.existsSync(settingsPath())
      ? quarantineUnreadableBackup(settingsPath(), stamp)
      : undefined;
    console.warn(
      movedBackup === undefined && movedSettings === undefined
        ? `Leaving ${settingsBackupPath()} alone: it is unreadable, or predates backups recording ` +
            'which run took them, and it could not be moved aside. Nothing was restored and nothing ' +
            'was deleted, but settings pins will refuse to run until it is gone — inspect it by hand.'
        : // Listing only the path(s) that actually moved, rather than naming both files outright:
          // `movedSettings` is `undefined` whenever the live settings file does not exist at all
          // (nothing to quarantine there), and `movedBackup` can be `undefined` if the backup itself
          // vanishes in the race between the `existsSync` check above and this quarantine attempt —
          // neither is a failure, but a message naming both files unconditionally would claim a path
          // moved when it did not.
          `Moved ${[movedBackup, movedSettings]
            .filter((moved) => moved !== undefined)
            .join(' and ')} aside: the backup is unreadable, or predates backups recording which ` +
            'run took them, so it cannot be trusted, and anything next to it moved for the same ' +
            'reason. Nothing was restored and nothing was deleted — those bytes are at those paths ' +
            'if any of it is yours. Runs are no longer blocked.',
    );
    return undefined;
  }
  if (classifyBackupOwner(backup.ownerPid) === 'live') {
    console.warn(
      `Leaving ${settingsBackupPath()} alone: process ${backup.ownerPid} still owns it, so another ` +
        'run is using these files. To recover by hand once that run has ended, delete the backup ' +
        'file and restore its `contents` into the settings file.',
    );
    return undefined;
  }
  // Undo the keys the pin wrote, and nothing else. The file on disk is not necessarily test
  // residue: a run can die and then sit unrecovered for days while the developer keeps using the
  // app, so anything outside the pinned keys is theirs and has to survive this.
  const reconciled = parseSettingsObject(
    fs.existsSync(settingsPath()) ? fs.readFileSync(settingsPath(), 'utf-8') : undefined,
  );
  const original = backup.existed ? parseSettingsObject(backup.contents) : {};
  backup.pinnedKeys.forEach((key) => {
    if (key in original) reconciled[key] = original[key];
    else delete reconciled[key];
  });

  // Only remove the file if this pin is what brought it into existence and undoing the pin has left
  // nothing behind — otherwise writing it back is what preserves the developer's own settings.
  if (!backup.existed && Object.keys(reconciled).length === 0)
    fs.rmSync(settingsPath(), { force: true });
  // When undoing the pin lands exactly on what was there before, put the original bytes back rather
  // than a re-serialized equivalent: an empty file and `{}` are different states, and re-encoding
  // would also churn the developer's formatting for no reason.
  else if (backup.existed && sameSettings(reconciled, original))
    fs.writeFileSync(settingsPath(), backup.contents ?? '');
  else fs.writeFileSync(settingsPath(), JSON.stringify(reconciled));

  fs.rmSync(settingsBackupPath(), { force: true });
  // The keys the killed run PINNED, not every key in the file. The file also holds the developer's
  // own settings — registration details among them — and naming those as settings a test "left
  // behind" is both wrong and alarming to read.
  return backup.pinnedKeys;
}

/**
 * The dev-appdata settings `app.fixture`'s worker-scoped Electron app pins before launch, for
 * `interfaceMode` seeded at that value.
 *
 * `platform.showRegistrationReminderOnStartup: false` is pinned alongside `firstRunComplete`, not
 * just at startup but for the app's whole lifetime: `first-run-store.ts`'s
 * `startBackgroundRegistrationRecheck` runs unconditionally after a `firstRunComplete: true` boot,
 * independent of and later than the pin above, and — unless suppressed — replaces a fully-loaded
 * app with the first-run wizard's re-registration step as soon as it resolves the machine's
 * Paratext registration as invalid, which every CI runner's is. The smoke suite has no valid
 * registration to give it and nothing under test that exercises that reminder, so this keeps the
 * recheck from ever firing rather than leaving the suite to race its async resolution.
 *
 * `platform.internetUseChoiceAsked: true` is pinned so a Power-mode launch does not open the
 * Internet & connectivity settings on its own: `internet-use-choice-store.ts`'s
 * `askForInternetUseChoiceIfNeeded` opens them once when the saved internet setting turns off sync
 * and the Digital Bible Library, which ParatextData's default does.
 *
 * Exported as a plain function, separate from the fixture that calls it, so its exact contents can
 * be pinned by a unit test without booting Electron.
 */
export function smokeAppSettingsOverrides(
  interfaceMode: RequiredInterfaceMode,
): Record<string, unknown> {
  return {
    'platform.firstRunComplete': true,
    'platform.interfaceMode': interfaceMode,
    'platform.interfaceLanguage': ['en'],
    'platform.showRegistrationReminderOnStartup': false,
    'platform.internetUseChoiceAsked': true,
  };
}

/**
 * The dev-appdata settings `isolated.fixture`'s `electronApp` pins before every test-scoped launch,
 * before the spec's own `seedSettings` is spread over them.
 *
 * `platform.showRegistrationReminderOnStartup: false` is pinned for the same reason as
 * {@link smokeAppSettingsOverrides}: whenever a spec's `seedSettings` sets
 * `platform.firstRunComplete: true`, `first-run-store.ts`'s `startBackgroundRegistrationRecheck`
 * fires, and — unless suppressed — can still replace an already-loaded app with the first-run
 * wizard's re-registration step once it resolves the machine's Paratext registration as invalid,
 * which every CI-like runner's is. `firstRunComplete` itself stays out of this base (unlike
 * {@link smokeAppSettingsOverrides}): it is each spec's own `seedSettings` choice, since the
 * first-run-wizard specs deliberately seed it `false` to exercise the wizard, and the recheck this
 * suppresses only ever runs once it is `true`.
 *
 * `platform.internetUseChoiceAsked: true` is pinned for the same reason as
 * {@link smokeAppSettingsOverrides}.
 *
 * Exported as a plain function, separate from the fixture that calls it, so its exact contents can
 * be pinned by a unit test without booting Electron.
 */
export function isolatedFixtureBaseSettings(
  interfaceMode: RequiredInterfaceMode,
): Record<string, unknown> {
  return {
    'platform.interfaceMode': interfaceMode,
    'platform.interfaceLanguage': ['en'],
    'platform.showRegistrationReminderOnStartup': false,
    'platform.internetUseChoiceAsked': true,
  };
}

/**
 * Merge the given key-value pairs into the dev-appdata settings file before launching the app.
 * Preserves any existing settings (e.g. `platform.verseRef`) so the app session starts from the
 * developer's saved state plus the overrides.
 *
 * Must be called BEFORE `launchElectronApp` so the app reads the correct values at startup. That is
 * also why this is the right way to pre-configure locale and interface mode: setting them at
 * startup avoids the mid-session locale reload path, which sequentially reloads every open
 * WebView.
 *
 * @returns A restore function that writes the settings file back to its exact pre-call contents (or
 *   deletes it if it did not exist). Call it in worker teardown, AFTER the app has closed, so the
 *   developer's saved settings are not permanently replaced by test values.
 */
export function preConfigureSettings(overrides: Record<string, unknown>): () => void {
  const settingsDir = path.dirname(settingsPath());
  let originalContents: string | undefined;
  let existing: Record<string, unknown> = {};
  if (fs.existsSync(settingsPath())) {
    originalContents = fs.readFileSync(settingsPath(), 'utf-8');
    try {
      // JSON.parse returns `any`; asserting the known shape of the settings file
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      existing = JSON.parse(originalContents) as Record<string, unknown>;
    } catch {
      // Corrupt file — start fresh with only the overrides
    }
  }
  fs.mkdirSync(settingsDir, { recursive: true });
  // Park the original on disk BEFORE overwriting it. The returned restore normally runs from a
  // launch fixture's own teardown (one caller instead uses `test.afterAll` directly — see
  // restoreLeakedSettings above), so anything that kills the run first would otherwise leave the
  // overrides in the developer's file permanently. With the backup present, the next run's global
  // setup undoes it.
  //
  // Only the FIRST pin writes it. A second pin taken while the first is still active would
  // otherwise back up the already-pinned file, and a crash after that would "recover" the first
  // pin's values as though they were the developer's own — laundering the very leak this exists to
  // close, under a reassuring recovery message. The earliest original is the only correct one, so
  // whoever wrote the backup is also the only one allowed to remove it.
  const createdBackup = !fs.existsSync(settingsBackupPath());
  if (createdBackup) {
    const backup: SettingsBackup = {
      ownerPid: process.pid,
      createdAt: new Date().toISOString(),
      existed: originalContents !== undefined,
      ...(originalContents !== undefined ? { contents: originalContents } : {}),
      pinnedKeys: Object.keys(overrides),
    };
    writeFileAtomic(settingsBackupPath(), JSON.stringify(backup));
  } else {
    // A pin taken while an earlier one still stands writes keys the earlier backup never recorded.
    // The earliest original stays the only correct one, but the record of WHICH keys the run wrote
    // has to grow, or the restore below leaves this pin's keys behind as though they were the
    // developer's.
    const standing = readSettingsBackup();
    if (standing === undefined)
      // Refuse rather than pin. The standing backup cannot be read, so recovery will decline to act
      // on it — and anything pinned now would sit in the developer's real settings until they
      // intervened by hand. Failing here costs a run; pinning anyway costs them their settings.
      throw new Error(
        `Refusing to pin settings: the backup at ${settingsBackupPath()} cannot be read, so this ` +
          'pin could not be undone by this run or recovered by the next. This does not need a ' +
          "manual cleanup to clear: the next run's global setup moves that file aside as " +
          `${settingsBackupPath()}.unreadable-<epoch ms>-<pid>-<counter> and pins normally. Read ` +
          'it there if any of it is yours; nothing deletes it.',
      );
    const pinnedKeys = [...new Set([...standing.pinnedKeys, ...Object.keys(overrides)])];
    writeFileAtomic(settingsBackupPath(), JSON.stringify({ ...standing, pinnedKeys }));
  }
  fs.writeFileSync(settingsPath(), JSON.stringify({ ...existing, ...overrides }));

  return () => {
    if (originalContents !== undefined) fs.writeFileSync(settingsPath(), originalContents);
    else fs.rmSync(settingsPath(), { force: true });
    if (createdBackup) fs.rmSync(settingsBackupPath(), { force: true });
  };
}

/**
 * Path to the platform-scripture extension's persisted recently-opened-projects list.
 * `papi.storage`'s user-data files are named for the base64 of the storage key with padding
 * stripped, so this is `recentlyOpenedProjects` encoded — see
 * `RECENTLY_OPENED_PROJECTS_STORAGE_KEY` in
 * `extensions/src/platform-scripture/src/recently-opened-projects.service.ts`.
 */
const DEV_APPDATA_RECENT_PROJECTS_PATH = path.resolve(
  __dirname,
  '../../dev-appdata/extensions/platformScripture/user-data/cmVjZW50bHlPcGVuZWRQcm9qZWN0cw',
);

/**
 * Replaces the persisted recently-opened-projects list before the app launches.
 *
 * SIMPLE-MODE TESTS NEED THIS. Simple mode auto-fills its empty Scripture editor slot with the
 * first project from this list that will open (`openDefaultActiveProjectIfApplicable` in
 * `extensions/src/platform-scripture-editor/src/platform-scripture-editor.utils.ts`). That open is
 * asynchronous and slow — it can land AFTER a test has opened its own project, replacing the editor
 * tab and re-pointing every Column 3 panel at the auto-opened project. Left alone the list holds
 * whatever the developer last opened, so which project wins is a coin flip. Naming the project the
 * test wants makes the auto-open agree with the test's own open, so it no longer matters which
 * lands first.
 *
 * Must be called BEFORE `launchElectronApp`.
 *
 * @param projectIds Project ids, most recent first. An empty list leaves the picker nothing to open
 *   from recents, so it falls through to Send/Receive's shared projects.
 * @returns A restore function that writes the file back to its exact pre-call contents (or deletes
 *   it if it did not exist). Call it AFTER the app has closed — the app rewrites this file whenever
 *   a project is opened.
 */
export function preConfigureRecentlyOpenedProjects(projectIds: string[]): () => void {
  let originalContents: string | undefined;
  if (fs.existsSync(DEV_APPDATA_RECENT_PROJECTS_PATH))
    originalContents = fs.readFileSync(DEV_APPDATA_RECENT_PROJECTS_PATH, 'utf-8');

  fs.mkdirSync(path.dirname(DEV_APPDATA_RECENT_PROJECTS_PATH), { recursive: true });
  fs.writeFileSync(DEV_APPDATA_RECENT_PROJECTS_PATH, JSON.stringify(projectIds));

  return () => {
    if (originalContents !== undefined)
      fs.writeFileSync(DEV_APPDATA_RECENT_PROJECTS_PATH, originalContents);
    else fs.rmSync(DEV_APPDATA_RECENT_PROJECTS_PATH, { force: true });
  };
}

/**
 * Escape a value for safe use inside XML, either as an attribute value or as element text content.
 *
 * Covers the full attribute-value set (`&`, `<`, `>`, `"`, `'`) — escaping the quote characters is
 * unnecessary in a text node, but harmless there, so this one escaper serves both call shapes
 * instead of each needing its own narrower version.
 *
 * Needed because one caller feeds in the machine's registered Paratext display name, which is free
 * text a person chose. ParatextData parses the result with `XmlSerializer`, which throws on
 * malformed XML rather than degrading — so an unescaped quote or ampersand in a real name would
 * fail every comment spec on that machine with a corrupt-XML error naming nothing relevant.
 */
export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Adds the given usernames as team members of the specified Paratext project so they appear in the
 * "Assign to" dropdown.
 *
 * Writes a `ProjectUserAccess.xml` file into the project directory. The Paratext Data library
 * (`CommentThread.GetAssignToUsers`) reads this file to determine assignable users. Call this
 * before the data provider opens the project (i.e., during project setup) to avoid caching issues.
 *
 * @param projectDir Absolute path to the project directory
 * @param users Usernames to add as project team members
 */
export function addUsersToProject(projectDir: string, users: string[]): void {
  const userEntries = users
    .map(
      (name) =>
        `  <User UserName="${escapeXml(name)}" FirstUser="false" UnregisteredUser="false">
    <Role>TeamMember</Role>
    <AllBooks>true</AllBooks>
    <Books/>
    <Permissions>
      <Permission Type="TermsList" Granted="false"/>
      <Permission Type="Renderings" Granted="true"/>
      <Permission Type="Spellings" Granted="true"/>
      <Permission Type="Passages" Granted="true"/>
      <Permission Type="Progress" Granted="false"/>
    </Permissions>
    <AutomaticBooks/>
    <AutomaticPermissions/>
  </User>`,
    )
    .join('\n');

  const xml = `<ProjectUserAccess PeerSharing="false">\n${userEntries}\n</ProjectUserAccess>\n`;
  fs.writeFileSync(path.join(projectDir, 'ProjectUserAccess.xml'), xml, 'utf8');
}

/**
 * Wait for the full-screen workspace-updating overlay to be gone. The overlay (`<div role="status"
 * class="tw:fixed tw:inset-0 …">`) intercepts pointer events while it is visible; it appears during
 * app initialization and during dock rebuilds (e.g. project switches in simple mode). Clicks and
 * iframe loads fail while it is up.
 */
export async function waitForOverlayGone(page: Page, timeout: number): Promise<void> {
  await expect(page.locator('.pr-twp [role="status"]')).not.toBeVisible({ timeout });
}

/**
 * A window's dock once its initial layout load has finished and React has rendered the result:
 * `PlatformDockLayout` then sets `data-layout-loaded="true"` on rc-dock's root element
 * (`LAYOUT_LOADED_ATTRIBUTE` in
 * `src/renderer/components/docking/platform-dock-layout.component.tsx`). Everything that load
 * brought is in the DOM by then, and it will not replace the dock again.
 */
export const DOCK_LAYOUT_LOADED_SELECTOR = '.dock-layout[data-layout-loaded="true"]';

/**
 * Wait until a window's initial layout load has finished — see {@link DOCK_LAYOUT_LOADED_SELECTOR}.
 *
 * That load can take seconds (it asks the main process for the window's saved layout, with retries)
 * and replaces the whole dock when it lands, so a tab opened before it is lost or ends up in
 * another panel. It covers a load that stood down without writing, too: one that found content
 * already docked (a web view moved into a new window) leaves the dock as it is. It does NOT cover
 * tabs the main process routes into the window afterwards, such as the Home tab a window born empty
 * gets.
 */
export async function waitForDockLayoutLoaded(page: Page, timeout: number): Promise<void> {
  try {
    await page.waitForSelector(DOCK_LAYOUT_LOADED_SELECTOR, { state: 'attached', timeout });
  } catch (error) {
    throw new Error(
      `the dock's initial layout load did not finish within ${timeout} ms (no ` +
        `${DOCK_LAYOUT_LOADED_SELECTOR}). A load that fails never sets it: a failed initial load ` +
        'logs "Initial loadLayout failed", and a failed load that replaced it (an interface-mode ' +
        'switch) logs "Dock layout failed to reload after interface mode change"; look for ' +
        'either in the renderer log.',
      { cause: error },
    );
  }
}

/** What the gate is showing, once it is known to be showing something. */
interface StuckGateObservations {
  escapeHatchVisible: boolean;
  onErrorScreen: boolean;
}

/**
 * Decide what a stuck first-run gate needs, from what is on screen rather than from what was seen
 * first.
 *
 * The three states overlap in their signals: the error screen shows a heading, an alert AND an
 * escape hatch simultaneously. A single snapshot can therefore show both a hatch and a heading at
 * once for one app state — so the snapshot only establishes THAT the gate is stuck, and this
 * decides what it is, from what the snapshot holds together rather than from which field it
 * happened to check first.
 */
export function decideStuckGateAction({
  escapeHatchVisible,
  onErrorScreen,
}: StuckGateObservations): 'recoverable' | 'wizard' | 'inconclusive' {
  // A sample only reaches here already confirmed to be showing something: pollFirstRunGate returns
  // 'cleared' directly once gateVisible is false, so this never has to consider that case — only
  // which stuck state the snapshot holds.
  // A way out is a way out, whichever branch offered it.
  if (escapeHatchVisible) return 'recoverable';
  // A heading with no alert beside it is the wizard, which offers no way out by design.
  if (!onErrorScreen) return 'wizard';
  // The error screen before its hatch has rendered: there IS a way out, just not yet. Naming this
  // the wizard would report the wrong cause.
  return 'inconclusive';
}

/**
 * Matches the first-run gate's ERROR screen and nothing else.
 *
 * Both the error screen and a wizard step can show a `role="alert"`, so its mere presence says
 * nothing. The difference is where it sits: the error screen puts the role on the container that
 * WRAPS the dialog's heading, while a wizard step reporting its own problem renders the alert as a
 * SIBLING of the shell's heading. Keying on presence alone therefore reads a stuck wizard as the
 * error screen — which does offer a way out — and lets it pass as merely slow.
 */
export const TOP_LEVEL_ERROR_SELECTOR = '[role="alert"]:has(h1)';

/**
 * Whether {@link dismissStuckFirstRunGate} settled the gate one way or another, gave up within its
 * budget having recognised nothing, or never managed a reliable read of the gate at all — every one
 * of these cases `waitForAppReady` needs to know about, since its very next step
 * ({@link waitForOverlayGone}) matches a selector the gate's own loading spinner also matches.
 */
type FirstRunGateOutcome = 'settled' | 'inconclusive' | SampleReadFailure;

/**
 * One snapshot of everything {@link pollFirstRunGate} needs to decide what the first-run gate is
 * doing, read together so the fields describe a single instant rather than several separate reads
 * that could straddle a state change.
 */
interface FirstRunGateSample {
  gateVisible: boolean;
  escapeHatchVisible: boolean;
  headingVisible: boolean;
  onErrorScreen: boolean;
}

/**
 * {@link pollFirstRunGate} gave up because samples kept failing to read anything, not because the
 * gate stayed stuck within its budget — distinct from `'inconclusive'` so a caller can tell "the
 * gate may still be there, we just never got a clean look at it" apart from "we looked and it never
 * settled", and report the actual triggering error instead of a bare string.
 */
interface SampleReadFailure {
  sampleReadFailure: unknown;
}

/**
 * Rethrow a {@link FirstRunGateSample} read failure that means the page, its context, or the browser
 * closed out from under {@link pollFirstRunGate} — there is no gate left to recover, so reporting
 * `'inconclusive'` and letting the poll continue would hide that behind what looks like a merely
 * slow first run. Any other error is left alone: it just means this iteration's read caught nothing
 * usable, which is ordinary and quiet, so the poll tries again next iteration.
 *
 * Told apart by `error.constructor.name`, not `error.name` or the error message: Playwright's
 * `TargetClosedError` class (`playwright-core/lib/client/errors.js`) never sets `this.name` in its
 * constructor, unlike its sibling `TimeoutError`, so instances report the inherited `Error.name` of
 * `"Error"` — a check against `error.name` would silently never match. The class itself is not
 * exported from `@playwright/test`, so there is nothing to `instanceof` against; its constructor
 * name survives because Playwright ships this file unminified.
 */
export function rethrowIfTargetClosed(error: unknown): void {
  if (error instanceof Error && error.constructor.name === 'TargetClosedError')
    throw new Error(
      'e2e precondition: the page, its context, or the browser closed while waiting for the ' +
        'first-run gate to resolve — there is no gate left to recover.',
      { cause: error },
    );
}

/** Seams {@link pollFirstRunGate} calls through, so a test can drive its loop without real timers. */
export interface PollFirstRunGateDeps {
  sleep: (ms: number) => Promise<void>;
  now: () => number;
}

const defaultPollFirstRunGateDeps: PollFirstRunGateDeps = { sleep, now: () => Date.now() };

/** Consecutive sample failures {@link pollFirstRunGate} tolerates before giving up early. */
const MAX_CONSECUTIVE_SAMPLE_FAILURES = 3;

/**
 * Poll a first-run-gate sample until it clears, shows a recognisably stuck state, or the budget
 * runs out — one snapshot per iteration, deliberately not a race of several `waitFor` calls against
 * each other.
 *
 * `Promise.race` never cancels its losers. On the ordinary path — the gate clears within a poll or
 * two — every losing `waitFor` would keep polling for up to its own full timeout (the caller's
 * entire remaining readiness budget, up to ~90 s) after the function that raced them has already
 * returned. Playwright records each of those dangling waits as a failed step in the trace/HTML
 * report even though the test passes, and if the page closes before a losing wait times out — the
 * common case, since most tests finish in well under 90 s — it rejects with `TargetClosedError`
 * after the race has already settled and nobody is left to handle it: an unhandled rejection
 * Playwright attributes to whatever happens to be running at that moment. Reading every
 * discriminator together, once per iteration, leaves nothing outstanding once this returns.
 *
 * @param sample Takes one snapshot of the gate's current DOM state. Must not itself time out —
 *   `dismissStuckFirstRunGate` passes non-auto-waiting reads (`isVisible`/`count`), never a
 *   `waitFor`, so a slow read never leaves this loop blocked past `timeout`.
 * @param timeout Budget for the whole poll.
 * @param deps Sleep/clock seams, injected so tests can drive the loop without waiting in real time;
 *   defaults to real timers.
 * @returns `'cleared'` once the gate is gone; the sample itself once it shows a recognisable stuck
 *   state (an escape hatch or a heading) — the caller needs that exact snapshot, since it is
 *   already the single consistent observation {@link decideStuckGateAction} requires, not a cue to
 *   read again; `'inconclusive'` if neither happened within the budget; or a
 *   {@link SampleReadFailure} carrying the triggering error if 3 samples in a row fail to read
 *   anything at all (a non-retriable failure, e.g. a selector that will never match, should not
 *   burn the whole ~90s budget silently, nor be reported the same way as a budget that simply ran
 *   out with the gate still visible) — the streak resets on the next successful sample, and every
 *   logged line carries a stable `[e2e-first-run-gate]` prefix.
 */
export async function pollFirstRunGate(
  sample: () => Promise<FirstRunGateSample>,
  timeout: number,
  deps: PollFirstRunGateDeps = defaultPollFirstRunGateDeps,
): Promise<'cleared' | 'inconclusive' | FirstRunGateSample | SampleReadFailure> {
  const start = deps.now();
  let hasWarnedOnSampleFailure = false;
  let consecutiveSampleFailures = 0;
  for (;;) {
    let current: FirstRunGateSample | undefined;
    try {
      // Sequential polling: each sample must finish before the next is taken.
      // eslint-disable-next-line no-await-in-loop
      current = await sample();
    } catch (error) {
      rethrowIfTargetClosed(error);
      // Anything else means nothing recognisable came back this iteration. Keep polling — most
      // reads like this are ordinary and quiet — but log the first one (once, not every 100ms) and
      // give up after a short streak of them, so a failure that will never clear on its own does
      // not silently claim the whole remaining budget.
      if (!hasWarnedOnSampleFailure) {
        console.warn(`[e2e-first-run-gate] Sample read failed, will keep polling: ${error}`);
        hasWarnedOnSampleFailure = true;
      }
      consecutiveSampleFailures += 1;
      if (consecutiveSampleFailures >= MAX_CONSECUTIVE_SAMPLE_FAILURES) {
        // Logged unconditionally, independent of the notice above: that one only ever fires for the
        // very first failure of the whole poll, so a later, unrelated streak that actually triggers
        // this give-up would otherwise leave the console naming the wrong error.
        console.warn(
          `[e2e-first-run-gate] Giving up after ${MAX_CONSECUTIVE_SAMPLE_FAILURES} consecutive ` +
            `sample-read failures: ${error}`,
        );
        return { sampleReadFailure: error };
      }
    }
    if (current) {
      consecutiveSampleFailures = 0;
      if (!current.gateVisible) return 'cleared';
      if (current.escapeHatchVisible || current.headingVisible) return current;
    }
    if (deps.now() - start >= timeout) return 'inconclusive';
    // Sequential polling: each sample must finish before the next is taken.
    // eslint-disable-next-line no-await-in-loop
    await deps.sleep(100);
  }
}

/**
 * Matches the escape-hatch button's accessible name, whichever step renders it (`identify-step.
 * component.tsx`'s `%firstRun_button_continueWithoutRegistration%` or `first-run-overlay.component.
 * tsx`'s `%firstRun_button_continueWithoutFinishingSetup%`) and whether or not its own localized
 * strings have resolved yet.
 *
 * `useLocalizedStrings` returns the raw `%key%` placeholder until its own PAPI round trip resolves,
 * but the button is already mounted, visible, and clickable at that point — a freshly mounted step
 * shows the key literally for a beat, not blank or disabled. Matching only the resolved English
 * text misses that real, interactable button and reads an escape hatch as absent, so this matches
 * either the localized text or either raw key.
 */
export const ESCAPE_HATCH_NAME_PATTERN =
  /continue without (finishing setup|registration)|%firstRun_button_continueWithout(FinishingSetup|Registration)%/i;

/** Locator reads {@link buildFirstRunGateSample} joins into one snapshot. */
interface FirstRunGateLocators {
  gate: { isVisible: () => Promise<boolean> };
  escapeHatch: { isVisible: () => Promise<boolean> };
  heading: { isVisible: () => Promise<boolean> };
  errorScreen: { count: () => Promise<number> };
}

/**
 * Join the first-run gate's four DOM reads into one {@link FirstRunGateSample}, tolerating any ONE
 * of them individually rejecting rather than losing the whole snapshot to it.
 *
 * `Promise.allSettled` rather than `Promise.all`: with `.all`, a single rejected discriminator
 * (escape hatch, heading, or error screen) discards `gateVisible` along with it, so the whole read
 * counts as a sample failure even when the gate itself was cleanly read as gone or as still up. All
 * four reads stay concurrent either way — the point of one sample is a single-instant snapshot, not
 * sequential reads that could straddle a state change.
 *
 * `gateVisible` is the one read this cannot paper over: if ITS OWN promise rejected, this rethrows
 * rather than defaulting it, so {@link pollFirstRunGate}'s streak-counting still treats an
 * unreadable core signal as a failed sample, same as before this existed. A page/context/browser
 * closing out from under any of the four reads rethrows immediately, via the same check
 * {@link rethrowIfTargetClosed} uses, regardless of which one hit it. Once `gateVisible` itself
 * resolves `false`, its siblings are moot and this returns the all-false shape without looking at
 * them — an escape hatch or heading rejecting or resolving true means nothing once the gate is
 * gone.
 */
export async function buildFirstRunGateSample(
  locators: FirstRunGateLocators,
): Promise<FirstRunGateSample> {
  const [gateVisible, escapeHatchVisible, headingVisible, errorScreenCount] =
    await Promise.allSettled([
      locators.gate.isVisible(),
      locators.escapeHatch.isVisible(),
      locators.heading.isVisible(),
      locators.errorScreen.count(),
    ]);

  [gateVisible, escapeHatchVisible, headingVisible, errorScreenCount].forEach((settled) => {
    if (settled.status === 'rejected') rethrowIfTargetClosed(settled.reason);
  });
  if (gateVisible.status === 'rejected') throw gateVisible.reason;

  if (!gateVisible.value)
    return {
      gateVisible: false,
      escapeHatchVisible: false,
      headingVisible: false,
      onErrorScreen: false,
    };
  return {
    gateVisible: true,
    escapeHatchVisible:
      escapeHatchVisible.status === 'fulfilled' ? escapeHatchVisible.value : false,
    headingVisible: headingVisible.status === 'fulfilled' ? headingVisible.value : false,
    onErrorScreen: errorScreenCount.status === 'fulfilled' ? errorScreenCount.value > 0 : false,
  };
}

/**
 * WORKAROUND for an app-level race, not a fix for it. Click past the first-run gate (PT-4175) if it
 * is still showing despite `platform.firstRunComplete` being pinned before launch.
 *
 * The pin is a file write that lands before Electron starts, but the renderer's own read of it at
 * boot — `src/renderer/services/first-run-store.ts`'s `resolveInternal()` — is a separate, later
 * async round-trip, and on a slow/cold CI runner (observed on Windows, occasionally macOS) that
 * round-trip can resolve to `undefined` rather than `true` if it lands before the settings service
 * has finished loading the file. When that happens, the app falls back to treating first-run as
 * incomplete, probes local registration validity, and renders the gate — a full-screen modal that
 * aria-hides the rest of the app and intercepts pointer events. A test proceeding past it then
 * fails on whatever it clicks next with a generic timeout that gives no hint the gate is why: the
 * locator it clicked can even resolve to a real, visible, enabled element (the app underneath is
 * still there) while Playwright's actionability check keeps failing because the gate's overlay is
 * covering the click point.
 *
 * The gate — `data-testid="first-run-dialog"` — mounts in the SAME initial React commit as
 * `dock-layout` (both are siblings rendered by `Main()`), showing a `'loading'` spinner until
 * resolution settles, so waiting for it to become not-visible is meaningful from the very first
 * paint, not a check that can spuriously pass before React has rendered anything. `dock-layout`
 * being merely _attached_ is NOT that signal: it mounts regardless of the gate's status (confirmed
 * from a CI trace where dock-layout attached successfully while the gate was still blocking
 * clicks), which is why this checks the gate directly rather than piggy-backing on the earlier
 * dock-layout wait above.
 *
 * This tells three states apart. The gate clearing is the normal path — resolution settles and the
 * brief `'loading'` flash goes. An escape-hatch button appearing means the resolve is slow but
 * recoverable, and it can come from either of two places: the loading branch reveals its own once
 * its startup probe runs long (`REGISTRATION_SLOW_REVEAL_MS` in `first-run-overlay.component.tsx`,
 * 15 s, so a budget shorter than that can never see it), or `first-run-store.ts`'s
 * `startBackgroundRegistrationRecheck` swaps a fully-loaded, already-running app onto the wizard's
 * identify step at `allowContinueWithoutRegistration: true` once it resolves the machine's Paratext
 * registration as invalid — that step renders the same kind of button only when it has no `onBack`
 * handler AND `allowContinueWithoutRegistration` is true (both hold for this route), in the same
 * commit as its heading, before its own localized strings resolve (see `ESCAPE_HATCH_NAME_PATTERN`
 * for why a raw `%key%` label still counts). The setup wizard's stepper appearing with NO escape
 * hatch at all is the one state genuinely stuck: only `first-run.reducer.ts`'s `startWizard`
 * reaches it, and that branch renders no such button by design — so this fails immediately naming
 * the cause instead of waiting out a budget it cannot recover from.
 *
 * Anything else within the budget is inconclusive and returns quietly, because this is a recovery
 * step: the readiness waits after it will fail with their own message if something is genuinely
 * wrong, and treating "I could not tell" as failure turned a merely slow start into a hard error.
 * That is the app's own intended remedy for a slow/stuck resolve, so using it here is low-risk —
 * but it treats the SYMPTOM. The real fix is closing the read race in `resolveInternal()` itself,
 * which is app onboarding code used by real users on slow machines, not just CI, and belongs in its
 * own reviewed change, not a tooling branch. If the warning below starts firing often, that is the
 * signal to do that work.
 *
 * Deliberately loud when it fires, with a stable, greppable tag: this is called from
 * `waitForAppReady`, which is about POST-first-run behaviour, never first-run itself (the specs
 * under `tests/isolated/first-run/` cannot call `waitForAppReady` at all: the first-run overlay's
 * loading spinner matches the `role="status"` selector `waitForOverlayGone` waits on), so
 * recovering silently here would hide a real, if rare, product-level race behind a passing test.
 *
 * Takes and respects a caller-supplied budget rather than its own fixed timeout, matching every
 * other step in `waitForAppReady`: a stuck gate that never resolves must not be allowed to run out
 * the clock on its own, independent 120 s wait on top of whatever the overall readiness budget
 * already spent getting here.
 */
async function dismissStuckFirstRunGate(page: Page, timeout: number): Promise<FirstRunGateOutcome> {
  const start = Date.now();
  const firstRunDialog = page.getByTestId('first-run-dialog');
  // Scoped to the dialog, not the whole page: isVisible()/click() both hardcode Playwright's strict
  // mode, so a second matching button anywhere else on the page would throw a strict-mode violation
  // out of the sampler's concurrent read instead of resolving to the gate's own escape hatch.
  const escapeHatch = firstRunDialog.getByRole('button', {
    name: ESCAPE_HATCH_NAME_PATTERN,
  });
  // The wizard branch renders the setup shell and NO escape hatch, so it is the one stuck state
  // this cannot recover from — worth telling apart rather than waiting out.
  //
  // Told apart by what each branch always renders, never by a step control: the shell's
  // Next/Finish button is conditional on `canProceed !== undefined`
  // (first-run-shell.component.tsx), so any step that hides it would slip past a check looking for
  // it. The loading branch renders `role="status"` and no heading; the error branch renders a
  // heading AND `role="alert"`; the wizard renders a heading and neither.
  const dialogHeading = firstRunDialog.getByRole('heading', { level: 1 });
  const errorScreen = firstRunDialog.locator(TOP_LEVEL_ERROR_SELECTOR);

  // See pollFirstRunGate's own docblock for why this polls one snapshot per iteration rather than
  // racing the three `waitFor`s against each other. Local to this call: `isVisible`/`count` never
  // auto-wait or time out, so the sample itself needs no timeout of its own.
  const polled = await pollFirstRunGate(
    () =>
      buildFirstRunGateSample({
        gate: firstRunDialog,
        escapeHatch,
        heading: dialogHeading,
        errorScreen,
      }),
    timeout,
  );

  if (polled === 'cleared') return 'settled';
  if (polled === 'inconclusive') return 'inconclusive';
  if ('sampleReadFailure' in polled) return polled;

  // `polled` is already the single consistent observation decideStuckGateAction needs — reading the
  // DOM again here could land after the gate moved on and describe an instant this call never saw.
  const action = decideStuckGateAction({
    escapeHatchVisible: polled.escapeHatchVisible,
    onErrorScreen: polled.onErrorScreen,
  });

  if (action === 'wizard')
    throw new Error(
      'e2e precondition: the first-run gate is stuck on a step with no escape hatch at all, which ' +
        "is only reachable through first-run.reducer.ts's startWizard action — check that " +
        "platform.firstRunComplete is seeded before launch, through the fixture's seedSettings " +
        "option rather than a preConfigureSettings call in a hook. (The wizard's identify step can " +
        "also appear later, via first-run-store.ts's startBackgroundRegistrationRecheck, but that " +
        'route always renders an escape hatch and is caught by the "recoverable" branch above, not ' +
        'this one.)',
    );

  // Nothing recognisable within the budget, or an error screen that has not offered its way out
  // yet. Say nothing and let the readiness steps after this one fail with their own message: this
  // is a recovery, and guessing at an inconclusive state would turn a merely slow run into a
  // failure. Reported to the caller rather than swallowed here, because the very next readiness
  // step matches a selector the gate's own loading spinner also matches — see
  // describeInconclusiveOverlayTimeout.
  if (action === 'inconclusive') return 'inconclusive';

  // Stable "[e2e-first-run-gate-race]" tag: grep CI logs for it to count how often this actually
  // fires, independent of which test happened to hit it.
  console.warn(
    '[e2e-first-run-gate-race] The first-run gate was still showing despite ' +
      'platform.firstRunComplete being pinned before launch — clicking its "continue without ' +
      'finishing setup" escape hatch. This is a workaround for a slow-CI read race in ' +
      'first-run-store.ts, expected to be rare; if it recurs often, that race needs its own fix.',
  );
  const remainingForClick = Math.max(1000, timeout - (Date.now() - start));
  await escapeHatch.click({ timeout: remainingForClick });
  try {
    const remainingForDismiss = Math.max(1000, timeout - (Date.now() - start));
    await expect(firstRunDialog).not.toBeVisible({ timeout: remainingForDismiss });
  } catch (err) {
    // Rethrown with the assertion's own error attached as cause, matching assertInterfaceMode's
    // shape: a bare toBeVisible mismatch reports nothing about which recovery path led here.
    throw new Error(
      'e2e precondition: clicked the first-run gate\'s "continue without finishing setup" escape ' +
        'hatch, but the dialog never closed.',
      { cause: err },
    );
  }
  return 'settled';
}

/**
 * Build the error `waitForAppReady` should surface when the workspace overlay wait times out right
 * after `dismissStuckFirstRunGate` gave up inconclusive, or never got a reliable read of the gate
 * at all.
 *
 * `waitForOverlayGone`'s `.pr-twp [role="status"]` selector also matches the first-run gate's own
 * loading spinner (see its docblock), so a gate that is still showing at this point times out here
 * with a generic locator message that gives no hint the gate, not the workspace overlay, is what
 * never went away. Exported so the message this builds is checkable without a live Page.
 *
 * @param sampleReadFailure When set, the gate check gave up because samples kept failing to read
 *   anything (see {@link SampleReadFailure}), rather than because it saw the gate and it never
 *   settled — the message says so accurately instead of claiming the gate was seen showing
 *   something unrecognised.
 */
export function describeInconclusiveOverlayTimeout(
  originalError: unknown,
  sampleReadFailure?: unknown,
): Error {
  const reason = originalError instanceof Error ? originalError.message : String(originalError);
  if (sampleReadFailure !== undefined) {
    const sampleReason =
      sampleReadFailure instanceof Error ? sampleReadFailure.message : String(sampleReadFailure);
    return new Error(
      'e2e precondition: the workspace overlay never cleared, and the first-run gate check just ' +
        'before this wait never got a reliable read of the gate at all (repeated sample-read ' +
        `failures: ${sampleReason}). waitForOverlayGone's ".pr-twp [role="status"]" selector also ` +
        "matches the gate's own loading spinner, so this timeout may be the gate still showing, " +
        `not the workspace overlay. Original error: ${reason}`,
    );
  }
  return new Error(
    'e2e precondition: the workspace overlay never cleared, and the first-run gate check just ' +
      'before this wait was inconclusive (still showing something unrecognised, or an error ' +
      `screen with no escape hatch yet). waitForOverlayGone's ".pr-twp [role="status"]" ` +
      "selector also matches the gate's own loading spinner, so this timeout may be the gate " +
      `still showing, not the workspace overlay. Original error: ${reason}`,
  );
}

/** Options accepted by {@link waitForAppReady}. */
export interface WaitForAppReadyOptions {
  /**
   * Budget for the whole readiness sequence, shared across its waits.
   *
   * @default 90_000
   */
  timeout?: number;
  /**
   * Set true only in tests that are ABOUT the onboarding tour and need it to show. By default the
   * helper suppresses the tour (see {@link waitForAppReady}) because its full-screen overlay blocks
   * all pointer events for every other test.
   *
   * @default false
   */
  allowOnboardingTour?: boolean;
}

/**
 * Wait for the Platform.Bible UI to be fully ready beyond just React mounting. Waits for the
 * platform-dock layout to appear, then for a renderer to finish registering every window-scoped
 * shard the main process routes a command to (the dock can render before that async work
 * completes), then for the rare first-run-gate race to clear if it happened, then for the
 * full-screen initialization overlay to clear, and finally for the dock's initial layout load to
 * finish. The overlay lingers while async services (settings, theme) finish initializing — it must
 * be gone before tests interact with the UI. The layout load can outlast it, and replaces the whole
 * dock when it lands (see {@link waitForDockLayoutLoaded}). Tab titles may still show `%key%`
 * localization placeholders when this returns; `waitForFirstLayoutLoad` in `dock-tab-helpers.ts`
 * also waits for those.
 *
 * Unless `allowOnboardingTour` is set, also suppresses the onboarding tour — see
 * {@link suppressOnboardingTour} for why and how.
 */
export async function waitForAppReady(
  page: Page,
  { timeout = 90_000, allowOnboardingTour = false }: WaitForAppReadyOptions = {},
): Promise<void> {
  const start = Date.now();
  await page.waitForSelector('div[class*="dock-layout"]', {
    state: 'attached',
    timeout,
  });
  console.log(`${elapsedTag('ready', start)} dock layout attached`);
  // One discover fetch per poll serves every shard: the renderer starts them together, so they
  // arrive within a poll of one another and waiting one after another would spend the timeout
  // budget several times over
  const remainingForShards = Math.max(1000, timeout - (Date.now() - start));
  await waitForPapiMethodsRegistered(
    SCOPED_SHARD_METHODS,
    DEFAULT_WEBSOCKET_PORT,
    remainingForShards,
  );
  console.log(`${elapsedTag('ready', start)} scoped shard methods registered`);
  const remainingForFirstRunGate = Math.max(1000, timeout - (Date.now() - start));
  const gateOutcome = await dismissStuckFirstRunGate(page, remainingForFirstRunGate);
  console.log(`${elapsedTag('ready', start)} first-run gate settled`);
  const remainingForOverlay = Math.max(1000, timeout - (Date.now() - start));
  // Services like settings and theme finish async work after the dock layout mounts and the shards
  // register, so the overlay can outlast both earlier signals.
  try {
    await waitForOverlayGone(page, remainingForOverlay);
  } catch (error) {
    // An inconclusive gate, or one whose samples never gave a reliable read, are the prior states
    // that can make this timeout name the wrong cause — see describeInconclusiveOverlayTimeout. Any
    // other error is left exactly as waitForOverlayGone reported it.
    if (gateOutcome === 'inconclusive') throw describeInconclusiveOverlayTimeout(error);
    if (typeof gateOutcome === 'object' && 'sampleReadFailure' in gateOutcome)
      throw describeInconclusiveOverlayTimeout(error, gateOutcome.sampleReadFailure);
    throw error;
  }
  console.log(`${elapsedTag('ready', start)} initialization overlay gone`);
  // The overlay clears without waiting for the dock's initial layout load, which then replaces the
  // whole dock when it lands; a test acting on the dock before that loses what it opened
  const remainingForLayoutLoad = Math.max(1000, timeout - (Date.now() - start));
  await waitForDockLayoutLoaded(page, remainingForLayoutLoad);
  console.log(`${elapsedTag('ready', start)} dock layout loaded`);
  if (!allowOnboardingTour) await suppressOnboardingTour(page);
  console.log(`${elapsedTag('ready', start)} ready`);
}

/** The fields of an open web view definition these helpers read. */
export interface OpenWebViewSummary {
  id: string;
  webViewType: string;
  projectId?: string;
}

/**
 * Read the renderer's currently open web view definitions.
 *
 * Queries `papi.webViews.getAllOpenWebViewDefinitions()` rather than the DOM: a web view's type and
 * bound project are not exposed as DOM attributes — only the `data-web-view-id` it renders once its
 * id is known. Projected down to {@link OpenWebViewSummary} in the renderer so only these fields
 * cross the Playwright bridge.
 */
export async function getOpenWebViewDefinitions(page: Page): Promise<OpenWebViewSummary[]> {
  return page.evaluate(async () => {
    // `globalThis.papi` is set by the renderer and untyped in the Playwright context.
    // eslint-disable-next-line no-type-assertion/no-type-assertion -- Playwright page has no PAPI types
    const { papi } = window as unknown as {
      papi: {
        webViews: {
          getAllOpenWebViewDefinitions: () => Promise<OpenWebViewSummary[]>;
        };
      };
    };
    const definitions = await papi.webViews.getAllOpenWebViewDefinitions();
    return definitions.map(({ id, webViewType, projectId }) => ({ id, webViewType, projectId }));
  });
}

/**
 * A web view's iframe, resolved once to its live `Frame`.
 *
 * Prefer this to a `FrameLocator` for any web view a spec drives repeatedly. A `FrameLocator`
 * re-resolves its iframe on every call, and in Chromium that resolution is a CDP `DOM.describeNode`
 * on the iframe element, which serializes the element's attributes — `srcdoc` included, and
 * `srcdoc` holds the web view's whole inlined bundle (about 15 MB in a development build). Every
 * read and assertion through a `FrameLocator` then takes seconds before it starts: a `toBeVisible`
 * with a two-second budget can never pass, and a few steps overrun a five-second product debounce.
 * Resolving the iframe once pays that cost once.
 *
 * Clicks into the frame stay slow even so — Playwright's hit-target check for an element inside an
 * iframe adopts the iframe element, which is another `describeNode` — so budget seconds per click.
 *
 * The returned frame belongs to this iframe only. If the web view is reloaded or closed and
 * reopened, actions on it fail with "frame was detached" instead of reaching the replacement, so
 * call this again after anything that replaces the iframe.
 *
 * @param iframe The web view's `<iframe>` element in the main page
 * @param description What the iframe is, for the error when it has no content frame
 */
export async function resolveWebViewFrame(iframe: Locator, description: string): Promise<Frame> {
  await expect(iframe).toBeAttached({ timeout: 30_000 });
  const frame = await (await iframe.elementHandle())?.contentFrame();
  if (!frame) throw new Error(`${description} has no content frame`);
  return frame;
}

/**
 * Poll until a web view of `webViewType` is open, and return its id.
 *
 * Every materialization of a baked layout mints a fresh id for its web views (see
 * `mintFreshWebViewIds` in `src/renderer/components/docking/mint-web-view-ids.util.ts`), so a fixed
 * layout slot's id can never be known ahead of time from a baked constant — it can only be read
 * live from the app. Queries the renderer's `papi.webViews.getAllOpenWebViewDefinitions()` (the
 * same mechanism `enhanced-resources` specs use to locate icon-only tabs) rather than the DOM,
 * because the slot's id is not otherwise exposed by type — only by the `data-web-view-id` it
 * renders once known.
 */
export async function waitForOpenWebViewIdByType(
  page: Page,
  webViewType: string,
  timeoutMs = 120_000,
): Promise<string> {
  const start = Date.now();
  let lastSeenTypes: string[] = [];
  // Sequential polling: each attempt must finish (or time out) before the next; parallelizing would
  // defeat the retry/backoff.
  /* eslint-disable no-await-in-loop */
  while (Date.now() - start < timeoutMs) {
    const definitions = await getOpenWebViewDefinitions(page);
    const id = definitions.find((d) => d.webViewType === webViewType)?.id;
    if (id) return id;
    lastSeenTypes = definitions.map((d) => d.webViewType);
    const sleepMs = Math.min(RPC_DISCOVER_POLL_INTERVAL_MS, timeoutMs - (Date.now() - start));
    if (sleepMs <= 0) break;
    await sleep(sleepMs);
  }
  /* eslint-enable no-await-in-loop */
  // Lists what WAS open at the final poll: an empty list points at the layout never materializing,
  // while a non-empty list missing only this type points at the slot being lost after materialization
  // (e.g. a dock "Replacing tab failed" race during a concurrent auto-open) rather than a lookup bug.
  throw new Error(
    `No open web view of type "${webViewType}" within ${timeoutMs}ms (last seen open types: ${
      lastSeenTypes.length > 0 ? lastSeenTypes.join(', ') : '<none>'
    })`,
  );
}

/**
 * The slice of the renderer's `papi` that {@link sendCommandFromPage} uses. Type-only: it is erased
 * before the callback runs in the page.
 */
type PagePapiCommands<T> = {
  papi: { commands: { sendCommand: (commandName: string, ...args: unknown[]) => Promise<T> } };
};

/**
 * Sends a PAPI command from inside the app window and waits for its result, exactly as a menu entry
 * would (the renderer exposes `papi` on `window`, untyped in Playwright's page context). `T` is the
 * result type the caller expects, and must be JSON-like so Playwright can serialize it back from
 * the page; the command name and arguments are not checked against PAPI's command map. The
 * arguments must survive Playwright's `page.evaluate` serialization too. A command that opens a
 * dialog answers only once the dialog closes: use {@link sendCommandFromPageWithoutWaiting} for
 * those. For a client over the websocket instead of the page, see `sendCommand` on
 * `fixtures/papi.fixture.ts` and `fixtures/papi-live.fixture.ts`.
 */
export async function sendCommandFromPage<T = unknown>(
  page: Page,
  commandName: string,
  ...args: unknown[]
): Promise<T> {
  return page.evaluate(
    ([name, commandArgs]) => {
      // The renderer exposes `papi` on `window` without a declared type in the e2e project.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const { papi } = window as unknown as PagePapiCommands<T>;
      return papi.commands.sendCommand(name, ...commandArgs);
    },
    [commandName, args] as const,
  );
}

/**
 * Sends a PAPI command from inside the app window and resolves once it is sent, without waiting for
 * its result. A rejection is logged to the page's console as `<command> failed: <error>` so a
 * failure does not surface only as a later timeout. Same serialization limit as
 * {@link sendCommandFromPage}.
 */
export async function sendCommandFromPageWithoutWaiting(
  page: Page,
  commandName: string,
  ...args: unknown[]
): Promise<void> {
  await page.evaluate(
    ([name, commandArgs]) => {
      // The renderer exposes `papi` on `window` without a declared type in the e2e project.
      // eslint-disable-next-line no-type-assertion/no-type-assertion
      const { papi } = window as unknown as PagePapiCommands<unknown>;
      papi.commands
        .sendCommand(name, ...commandArgs)
        .catch((error) => console.error(`${name} failed: ${error}`));
    },
    [commandName, args] as const,
  );
}

/**
 * Open the Markers Checklist for the open scripture editor by sending
 * `platformScripture.openMarkersChecklist` with the editor's web view id; the handler resolves the
 * project from the web view definition. The editor menu hides the Markers Checklist item in both
 * interface modes, so the command is the only way in.
 */
export async function sendOpenMarkersChecklistCommand(page: Page): Promise<void> {
  const editorWebViewId = await waitForOpenWebViewIdByType(page, 'platformScriptureEditor.react');
  await sendCommandFromPage(page, 'platformScripture.openMarkersChecklist', editorWebViewId);
}

/**
 * The surfaces of a web view's tab menu (the Scripture editor's hamburger menu, for one) while it
 * is open. The menu does not render in the web view's iframe: the overlay service draws it in the
 * main window's document, and each submenu is a further surface of its own. Every surface carries
 * `data-overlay-tab-menu`, which the Platform menubar's menus and a web view's own menus do not, so
 * this never matches them.
 *
 * Items of the menu and of any open submenu are found with `.getByRole('menuitem', …)` on the
 * result; `expect(menu).toHaveCount(0)` means the menu, and every submenu, is closed. Use
 * `.first()` to assert that the menu itself is visible.
 */
export function getWebViewTabMenu(page: Page): Locator {
  return page.locator('[role="menu"][data-overlay-tab-menu]');
}

/**
 * Clicks a web view's tab menu trigger (a locator inside the web view's frame) and waits for the
 * menu to show in the main window's document.
 *
 * @returns The tab menu's surfaces, as {@link getWebViewTabMenu} describes
 */
export async function openWebViewTabMenu(page: Page, trigger: Locator): Promise<Locator> {
  await trigger.click();
  const menu = getWebViewTabMenu(page);
  await expect(menu.first()).toBeVisible();
  return menu;
}

/** Options accepted by {@link openFromEditorHamburger}. */
export interface OpenFromEditorHamburgerOptions {
  /**
   * Short name of the project whose scripture editor hosts the hamburger ("Project") menu entry
   * point. When its editor dock tab is not already open, the project is opened from the Home tab
   * first.
   */
  projectName: string;
  /** Accessible name of the menu item to click inside the editor hamburger menu. */
  menuItem: string | RegExp;
  /**
   * Dock-tab title (at MAIN-PAGE level) expected to appear after the menu item is clicked. Defaults
   * to {@link OpenFromEditorHamburgerOptions.menuItem}.
   */
  tabTitle?: string | RegExp;
  /**
   * Optional callback awaited while the hamburger menu is open, BEFORE the menu item is clicked
   * (e.g. to capture a mid-flow evidence screenshot of the open menu). Receives the editor iframe's
   * FrameLocator and the menu locator from {@link getWebViewTabMenu} — the menu renders in the main
   * window's document, not in the editor's iframe, so assertions on its items go through the menu
   * locator.
   */
  onMenuOpen?: (editorFrame: FrameLocator, menu: Locator) => Promise<void>;
}

/**
 * Click a dock tab's header, reaching it through its group's overflow list when the header is not
 * drawn in the bar. In Power mode a tab outside the bar's visible range is hidden there
 * (`dock-tab-outside-range`) and shown only in the overflow list, so a plain click would wait for a
 * header that never becomes visible.
 */
export async function clickDockTab(page: Page, tab: Locator): Promise<void> {
  await tab.waitFor({ state: 'attached' });
  if (await tab.isVisible()) {
    await tab.click();
    return;
  }
  const webViewId = await tab
    .locator('.platform-tab-title[data-web-view-id]')
    .first()
    .getAttribute('data-web-view-id');
  if (!webViewId) throw new Error('the hidden dock tab has no web view id to find in the list');
  await page.locator('.dock-bar').filter({ has: tab }).locator('.dock-nav-more').hover();
  await page
    .locator('.dock-dropdown:not(.dock-dropdown-hidden) .dock-dropdown-menu-item')
    .filter({ has: page.locator(`[data-web-view-id="${webViewId}"]`) })
    .click();
}

/**
 * Open a tool (e.g. "Manage books…") from the scripture editor's hamburger ("Project") menu.
 *
 * Tool entry points live in the scripture editor's hamburger menu rather than the application main
 * menu. The hamburger button (`button[aria-label='Project']`) renders inside the editor's iframe,
 * its menu renders in the main window's document (see {@link getWebViewTabMenu}), and the resulting
 * tool web view surfaces as a dock tab at MAIN-PAGE level.
 *
 * Steps:
 *
 * 1. Open `projectName`'s editor from the Home tab (skipped when its dock tab already exists). The
 *    relevant dock tab is activated first — in-iframe elements (Home's Open buttons, the editor's
 *    hamburger) are only clickable while their tab is the visible one in its dock panel.
 * 2. Enter the editor iframe and click the hamburger.
 * 3. Optionally await `onMenuOpen(editorFrame, menu)` while the menu is open.
 * 4. Click the menu item, then wait for the target dock tab to appear at main-page level.
 */
export async function openFromEditorHamburger(
  page: Page,
  options: OpenFromEditorHamburgerOptions,
): Promise<void> {
  const { projectName, menuItem, tabTitle = menuItem, onMenuOpen } = options;

  const existingEditor = page.locator('.dock-tab', { hasText: projectName });
  if ((await existingEditor.count()) === 0) {
    // The Home iframe's Open buttons are only clickable while the Home tab is
    // the visible tab in its dock panel — activate it first.
    await clickDockTab(page, page.locator('.dock-tab', { hasText: 'Home' }).first());
    const homeFrame = page.frameLocator('iframe[title="Home"]');
    await homeFrame.locator(`tr:has-text("${projectName}") button:has-text("Open")`).click();
    // Attached, not visible: in Power mode a tab outside the bar's visible range is not drawn
    await page
      .locator('.dock-tab', { hasText: projectName })
      .first()
      .waitFor({ state: 'attached', timeout: 15_000 });
  } else {
    // Same constraint for the editor's hamburger: the editor iframe must be
    // the visible tab before its in-iframe button can be clicked.
    await clickDockTab(page, existingEditor.first());
  }

  const editorFrame = page.frameLocator(`iframe[title*="${projectName}" i][title*="Editable" i]`);
  const menu = await openWebViewTabMenu(
    page,
    editorFrame.locator("button[aria-label='Project']").first(),
  );
  if (onMenuOpen) await onMenuOpen(editorFrame, menu);
  await menu.getByRole('menuitem', { name: menuItem }).first().click();

  // The tool's web view appears as a dock tab at MAIN-PAGE level (not inside the editor iframe).
  await expect(page.locator('.dock-tab', { hasText: tabTitle })).toBeVisible({ timeout: 15_000 });
}
