/** Helpers for the library watcher that `npm start` runs (`watch-libraries.ts`). */

/**
 * Whether `npm start` should start the library watcher. E2E and CI never do: they must test the
 * committed `dist/`, and a fresh build would hide a stale one.
 */
export function shouldStartLibraryWatcher(env: Record<string, string | undefined>): boolean {
  if (env.SKIP_START_MAIN || env.CI) return false;
  return env.PT_NO_LIBRARY_WATCH !== 'true';
}

export type SerialDebouncedRunner = { request: () => void };

/**
 * Runs `run` `delayMs` after the last request, never two at once. A request made while a run is in
 * progress schedules one more run after it. A failed run is logged and does not stop later ones.
 */
export function createSerialDebouncedRunner(
  run: () => Promise<void>,
  delayMs: number,
): SerialDebouncedRunner {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isRunning = false;
  let isRequestedDuringRun = false;

  function request(): void {
    if (timer) clearTimeout(timer);
    timer = setTimeout(start, delayMs);
  }

  function start(): void {
    timer = undefined;
    if (isRunning) {
      isRequestedDuringRun = true;
      return;
    }
    isRunning = true;
    run()
      .finally(() => {
        isRunning = false;
        if (isRequestedDuringRun) {
          isRequestedDuringRun = false;
          request();
        }
      })
      .catch((error) => console.error(error));
  }

  return { request };
}
