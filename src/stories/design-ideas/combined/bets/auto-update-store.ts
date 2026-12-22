/**
 * The automatic-updates bet's simulated updater: one store for the whole window, driven by timers.
 * Nothing is downloaded or installed; each phase only lasts a few seconds so the flow can be walked
 * through in the story.
 *
 * Phases follow the design sketch: `idle` → `checking` → `downloading` → `ready` (an update is
 * waiting) → `restarting` → `installing` → `updated`. `installPrompt` is the "Update Paratext now?"
 * question when Paratext starts with an update waiting.
 */
import { useSyncExternalStore } from 'react';

export type UpdatePhase =
  | 'idle'
  | 'checking'
  | 'downloading'
  | 'ready'
  | 'restarting'
  | 'installPrompt'
  | 'installing'
  | 'updated';

/** The install-failure messages, kept in Paratext 9's words. */
export type UpdateAlert =
  | 'fail'
  | 'in-use'
  | 'permission'
  | 'permissionFollowUp'
  | 'admin'
  | 'manager';

/** Whether Paratext is running, or closed and showing the desktop. */
export type AppState = 'running' | 'closed';

/** Where a download was started: by the automatic check, or from Check for updates. */
export type DownloadSource = 'auto' | 'check';

export type AutoUpdateState = {
  isAutoOn: boolean;
  phase: UpdatePhase;
  version: string;
  downloadSource: DownloadSource;
  /** When the current download started, for its progress. */
  downloadStartedAt: number;
  isWhatsNewOpen: boolean;
  alert: UpdateAlert | undefined;
  isBadgeOpen: boolean;
  isCheckOpen: boolean;
  /** Check for updates shows "Current Download was canceled" and Start download. */
  isCheckCanceled: boolean;
  app: AppState;
};

export const CURRENT_VERSION = '0.5.0';
export const NEW_VERSION = '0.6.0';
/** The new version's size in the download messages, in MB. */
export const DOWNLOAD_SIZE_MB = 180;

/** How long each simulated step takes. */
export const TIMING_MS = {
  /** From the window opening (or Start again) to the check starting. */
  firstCheckDelay: 1500,
  checking: 3000,
  downloading: 4000,
  restarting: 1500,
  installing: 2500,
};

const FRESH_STATE: AutoUpdateState = {
  isAutoOn: true,
  phase: 'idle',
  version: CURRENT_VERSION,
  downloadSource: 'auto',
  downloadStartedAt: 0,
  isWhatsNewOpen: false,
  alert: undefined,
  isBadgeOpen: false,
  isCheckOpen: false,
  isCheckCanceled: false,
  app: 'running',
};

let state: AutoUpdateState = FRESH_STATE;
const listeners = new Set<() => void>();

function setState(patch: Partial<AutoUpdateState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

export function getAutoUpdateState(): AutoUpdateState {
  return state;
}

export function useAutoUpdateState(): AutoUpdateState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => state,
  );
}

/** An update has downloaded and waits for a restart. */
export function isUpdateWaiting(current: AutoUpdateState): boolean {
  return current.phase === 'ready';
}

/** The window shows no workspace: Paratext is restarting, installing, or asking at start. */
export function isWorkspaceHidden(current: AutoUpdateState): boolean {
  return (
    current.phase === 'restarting' ||
    current.phase === 'installing' ||
    current.phase === 'installPrompt'
  );
}

// ---- Events the window reacts to (toasts), so the store stays free of UI ----

export type AutoUpdateEvent =
  | 'downloadStarted'
  | 'downloadFinished'
  | 'downloadStopped'
  | 'turnedOn'
  | 'turnedOff'
  | 'appClosed';

const eventListeners = new Set<(event: AutoUpdateEvent) => void>();

/** Listens for the updater's events. Returns the unsubscriber; use it from an effect. */
export function onAutoUpdateEvent(listener: (event: AutoUpdateEvent) => void): () => void {
  eventListeners.add(listener);
  return () => {
    eventListeners.delete(listener);
  };
}

function emit(event: AutoUpdateEvent) {
  eventListeners.forEach((listener) => listener(event));
}

// ---- Timers ----

let timers: number[] = [];

function later(ms: number, run: () => void) {
  timers.push(window.setTimeout(run, ms));
}

function clearTimers() {
  timers.forEach((timer) => window.clearTimeout(timer));
  timers = [];
}

// ---- Actions ----

function beginDownload(source: DownloadSource) {
  clearTimers();
  setState({ phase: 'downloading', downloadSource: source, downloadStartedAt: Date.now() });
  if (source === 'auto') emit('downloadStarted');
  later(TIMING_MS.downloading, () => {
    setState({ phase: 'ready' });
    emit('downloadFinished');
  });
}

/** Checks for an update; with automatic updates on, an available one downloads without asking. */
function startCheck() {
  clearTimers();
  if (state.version !== CURRENT_VERSION) return;
  setState({ phase: 'checking' });
  later(TIMING_MS.checking, () => {
    if (state.isAutoOn) beginDownload('auto');
    else setState({ phase: 'idle' });
  });
}

/** Cancels the download in progress, from its progress message or from Check for updates. */
export function cancelDownload(source: DownloadSource) {
  if (state.phase !== 'downloading') return;
  clearTimers();
  setState({ phase: 'idle', isCheckCanceled: source === 'check' });
  emit('downloadStopped');
}

/** Help › Automatically update Paratext. Turning it off keeps an update that already downloaded. */
export function setAutomaticUpdates(isOn: boolean) {
  if (isOn === state.isAutoOn) return;
  if (isOn) {
    setState({ isAutoOn: true });
    emit('turnedOn');
    if (state.phase === 'idle') later(TIMING_MS.firstCheckDelay, startCheck);
    return;
  }
  const wasDownloading = state.phase === 'downloading';
  if (state.phase === 'checking' || wasDownloading) clearTimers();
  setState({
    isAutoOn: false,
    phase: state.phase === 'checking' || wasDownloading ? 'idle' : state.phase,
  });
  if (wasDownloading) emit('downloadStopped');
  emit('turnedOff');
}

function install() {
  clearTimers();
  setState({ phase: 'installing' });
  later(TIMING_MS.installing, () => {
    setState({ phase: 'updated', version: NEW_VERSION, isWhatsNewOpen: true });
  });
}

/** Restart to install update: installs at once, with no second question. */
export function restartToInstall() {
  if (!isUpdateWaiting(state)) return;
  clearTimers();
  setState({ phase: 'restarting', isBadgeOpen: false, isCheckOpen: false });
  later(TIMING_MS.restarting, install);
}

/** "Update Paratext now?" › Install now. */
export function installNow() {
  if (state.phase === 'installPrompt') install();
}

/** "Update Paratext now?" › Not now: Paratext opens, and the update keeps waiting. */
export function postponeInstall() {
  if (state.phase === 'installPrompt') setState({ phase: 'ready' });
}

/** Closes Paratext. Closing never asks about an update; a check or download in progress stops. */
export function closeApp() {
  clearTimers();
  const isBusy = state.phase === 'checking' || state.phase === 'downloading';
  setState({
    app: 'closed',
    phase: isBusy ? 'idle' : state.phase,
    isBadgeOpen: false,
    isWhatsNewOpen: false,
    isCheckOpen: false,
    alert: undefined,
  });
  emit('appClosed');
}

/** Starts Paratext again: with an update waiting, it first asks "Update Paratext now?". */
export function startApp() {
  if (state.app === 'running') return;
  setState({ app: 'running' });
  if (isUpdateWaiting(state)) setState({ phase: 'installPrompt' });
  else if (state.phase === 'idle' && state.isAutoOn) later(TIMING_MS.firstCheckDelay, startCheck);
}

export function setBadgeOpen(isOpen: boolean) {
  setState({ isBadgeOpen: isOpen });
}

/** Help › Check for updates…: starts downloading an available update at once. */
export function openCheckForUpdates() {
  setState({ isCheckOpen: true });
  if (state.version === CURRENT_VERSION && (state.phase === 'idle' || state.phase === 'checking'))
    checkStartDownload();
}

export function closeCheckForUpdates() {
  setState({ isCheckOpen: false });
}

/** Check for updates › Start download, shown only after a download was canceled. */
export function checkStartDownload() {
  setState({ isCheckCanceled: false });
  beginDownload('check');
}

export function closeWhatsNew() {
  setState({ isWhatsNewOpen: false });
}

export function setAlert(alert: UpdateAlert | undefined) {
  setState({ alert });
}

/**
 * Back to the start: Paratext 0.5.0 just opened, by default with automatic updates on. With them
 * off nothing is checked until Help › Automatically update Paratext turns them on.
 */
export function startAgain(isAutoOn = true) {
  clearTimers();
  setState({ ...FRESH_STATE, isAutoOn });
  emit('downloadStopped');
  if (isAutoOn) later(TIMING_MS.firstCheckDelay, startCheck);
}

/** Stops every timer, as when the window closes. */
export function stopAutoUpdate() {
  clearTimers();
}

/** The states the sketch's "Look at" control jumps to. */
export type AutoUpdateView =
  | 'whole'
  | 'helpMenu'
  | 'ready'
  | 'install'
  | 'indicator'
  | 'badge'
  | 'check'
  | 'whatsNew'
  | UpdateAlert;

/**
 * Jumps to one state of the design. Returns whether the Help menu should open, which the window
 * does itself.
 */
export function showView(view: AutoUpdateView): { isHelpMenuOpen: boolean } {
  if (view === 'whole') {
    startAgain();
    return { isHelpMenuOpen: false };
  }
  clearTimers();
  setState(FRESH_STATE);
  emit('downloadStopped');
  switch (view) {
    case 'helpMenu':
      return { isHelpMenuOpen: true };
    case 'ready':
      setState({ phase: 'ready' });
      emit('downloadFinished');
      return { isHelpMenuOpen: false };
    case 'install':
      setState({ phase: 'installPrompt' });
      return { isHelpMenuOpen: false };
    case 'indicator':
      setState({ phase: 'ready' });
      return { isHelpMenuOpen: true };
    case 'badge':
      setState({ phase: 'ready', isBadgeOpen: true });
      return { isHelpMenuOpen: false };
    case 'check':
      openCheckForUpdates();
      return { isHelpMenuOpen: false };
    case 'whatsNew':
      setState({ phase: 'updated', version: NEW_VERSION, isWhatsNewOpen: true });
      return { isHelpMenuOpen: false };
    default:
      setState({ alert: view });
      return { isHelpMenuOpen: false };
  }
}
