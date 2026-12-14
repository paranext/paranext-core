/**
 * Everything the automatic-updates bet draws over the window: the "Restart to update" badge in the
 * title bar, the toasts, the dialogs (Update Paratext now?, Check for updates, What's new, the
 * install-failure messages), the blank window while Paratext restarts or installs, the desktop
 * while Paratext is closed, and a small panel for walking through the design's states.
 */
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Progress,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SHRINK_STEP,
  sonner,
  Spinner,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  useShrinkStep,
  Z_INDEX_OVERLAY,
} from 'platform-bible-react';
import { ChevronDown, ChevronUp, CircleArrowUp } from 'lucide-react';
import { type CSSProperties, type ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useCombinedEditor } from '../combined-editor.context';
import {
  AUTO_UPDATE_COMMANDS,
  AUTO_UPDATE_STRINGS as S,
  getAutoUpdateMenuItems,
} from './auto-update-menu';
import {
  type AutoUpdateView,
  cancelDownload,
  checkStartDownload,
  closeApp,
  closeCheckForUpdates,
  closeWhatsNew,
  DOWNLOAD_SIZE_MB,
  getAutoUpdateState,
  installNow,
  isUpdateWaiting,
  isWorkspaceHidden,
  NEW_VERSION,
  onAutoUpdateEvent,
  openCheckForUpdates,
  postponeInstall,
  restartToInstall,
  setAlert,
  setAutomaticUpdates,
  setBadgeOpen,
  showView,
  startAgain,
  startApp,
  stopAutoUpdate,
  TIMING_MS,
  useAutoUpdateState,
} from './auto-update-store';

const RELEASE_NOTES = {
  heading: `Version ${NEW_VERSION}`,
  bullets: [
    'Find now searches the Text Collection.',
    'Footnotes pane can move to the bottom.',
    'Fixed: the editor sometimes lost the cursor after a sync.',
  ],
};

const TOAST_IDS = {
  download: 'auto-update-download',
  ready: 'auto-update-ready',
  toggle: 'auto-update-toggle',
};

/** How long the "Software updates" message stays after a download finishes. */
const READY_TOAST_MS = 10_000;

/**
 * The title bar's shrink thresholds, widest first, as the app's toolbar uses them
 * (`APP_TOOLBAR_SHRINK_THRESHOLDS_PX` in platform-bible-react, which the package does not export).
 */
const TITLE_BAR_SHRINK_THRESHOLDS_PX = [950, 800, 700];

/** The states the walkthrough panel's "Look at" offers, in the design sketch's order. */
const VIEWS: readonly { view: AutoUpdateView; label: string }[] = [
  { view: 'whole', label: 'The whole solution' },
  { view: 'helpMenu', label: 'Help menu' },
  { view: 'ready', label: 'Software updates message' },
  { view: 'install', label: 'Update Paratext now?' },
  { view: 'indicator', label: 'Update waiting' },
  { view: 'badge', label: 'Restart to update' },
  { view: 'check', label: 'Check for updates' },
  { view: 'whatsNew', label: "What's new" },
  { view: 'fail', label: 'Download did not succeed' },
  { view: 'in-use', label: 'File in use' },
  { view: 'permission', label: 'Give permission' },
  { view: 'admin', label: 'Administrator needed' },
  { view: 'manager', label: 'Update manager not found' },
];

function fill(template: string, values: readonly (string | number)[]): string {
  return values.reduce<string>(
    (text, value, index) => text.replace(`{${index}}`, String(value)),
    template,
  );
}

/** The download's progress in percent, from when it started; never 100 until it is done. */
function useDownloadPercent(): number {
  const { phase, downloadStartedAt } = useAutoUpdateState();
  const isDownloading = phase === 'downloading';
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!isDownloading) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [isDownloading]);
  if (!isDownloading) return 0;
  return Math.min(
    99,
    Math.max(0, Math.floor(((now - downloadStartedAt) / TIMING_MS.downloading) * 100)),
  );
}

function DownloadToastBody() {
  const percent = useDownloadPercent();
  return (
    <div className="tw:flex tw:flex-col tw:gap-2">
      <span className="tw:whitespace-pre-line">
        {fill(S.checkDownloading, [NEW_VERSION, percent, DOWNLOAD_SIZE_MB])}
      </span>
      <Progress value={percent} aria-label={S.readyTitle} />
      <div className="tw:flex tw:justify-end">
        <Button size="sm" variant="secondary" onClick={() => cancelDownload('auto')}>
          {S.downloadCancel}
        </Button>
      </div>
    </div>
  );
}

function showReadyToast(duration: number) {
  sonner(S.readyTitle, {
    id: TOAST_IDS.ready,
    description: (
      <span>
        {S.readyText1}
        <br />
        {S.readyText2}
      </span>
    ),
    duration,
  });
}

/** Clicks the title bar's Help menu open, as the "Look at" choices that show the menu do. */
function openHelpMenu() {
  const trigger = Array.from(document.querySelectorAll('[role="menubar"] [role="menuitem"]')).find(
    (element) => element.textContent?.trim() === S.helpMenuLabel,
  );
  trigger?.dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }),
  );
}

/** Toasts for the updater's events, and the main menu entries' commands. */
function useAutoUpdateWiring() {
  const { onMainMenuCommand } = useCombinedEditor();
  useEffect(() => {
    // Each window opening is Paratext starting: 0.5.0, automatic updates on, a check soon.
    startAgain();
    return () => {
      stopAutoUpdate();
      sonner.dismiss(TOAST_IDS.download);
      sonner.dismiss(TOAST_IDS.ready);
    };
  }, []);
  useEffect(
    () =>
      onAutoUpdateEvent((event) => {
        switch (event) {
          case 'downloadStarted':
            sonner(S.readyTitle, {
              id: TOAST_IDS.download,
              description: <DownloadToastBody />,
              duration: Infinity,
            });
            break;
          case 'downloadFinished':
            sonner.dismiss(TOAST_IDS.download);
            // Check for updates shows its own progress and result, so the message is not needed.
            if (getAutoUpdateState().downloadSource === 'auto') showReadyToast(READY_TOAST_MS);
            break;
          case 'downloadStopped':
          case 'appClosed':
            sonner.dismiss(TOAST_IDS.download);
            sonner.dismiss(TOAST_IDS.ready);
            break;
          case 'turnedOn':
            sonner(S.toggleOnBanner, { id: TOAST_IDS.toggle });
            break;
          case 'turnedOff':
            sonner(S.toggleOffBanner, { id: TOAST_IDS.toggle });
            break;
          default:
            break;
        }
      }),
    [],
  );
  useEffect(() => {
    // The menu closes first, so what the entry opens takes the focus.
    const afterMenuCloses = (run: () => void) => () => window.setTimeout(run, 150);
    const unsubscribers = [
      onMainMenuCommand(
        AUTO_UPDATE_COMMANDS.toggle,
        afterMenuCloses(() => setAutomaticUpdates(!getAutoUpdateState().isAutoOn)),
      ),
      onMainMenuCommand(AUTO_UPDATE_COMMANDS.check, afterMenuCloses(openCheckForUpdates)),
      onMainMenuCommand(AUTO_UPDATE_COMMANDS.restart, afterMenuCloses(restartToInstall)),
    ];
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [onMainMenuCommand]);
}

/** Keeps the bet's Help entries in step with the updater: the tick, and the restart entry. */
function useAutoUpdateMenuItems() {
  const { setMainMenuItems } = useCombinedEditor();
  const state = useAutoUpdateState();
  const { isAutoOn } = state;
  const isWaiting = isUpdateWaiting(state);
  useEffect(() => {
    setMainMenuItems(
      'autoUpdate',
      getAutoUpdateMenuItems({ isAutoOn, isUpdateWaiting: isWaiting }),
    );
  }, [setMainMenuItems, isAutoOn, isWaiting]);
  useEffect(() => () => setMainMenuItems('autoUpdate', undefined), [setMainMenuItems]);
}

/** A host for the badge just before the title bar's sync area, kept there if the bar redraws. */
function useBadgeHost(): HTMLElement | undefined {
  const [host, setHost] = useState<HTMLElement>();
  useEffect(() => {
    let current: HTMLElement | undefined;
    const ensure = () => {
      const syncArea = document.querySelector('[data-testid="toolbar-sync-area"]');
      if (!syncArea?.parentElement) return;
      if (current?.isConnected && current.nextElementSibling === syncArea) return;
      const element = document.createElement('span');
      element.setAttribute('data-auto-update-badge-host', '');
      element.style.display = 'contents';
      syncArea.parentElement.insertBefore(element, syncArea);
      current?.remove();
      current = element;
      setHost(element);
    };
    ensure();
    const observer = new MutationObserver(ensure);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      current?.remove();
    };
  }, []);
  return host;
}

/** The title bar row whose width decides how far the bar's controls shorten. */
function useTitleBarRow(): HTMLElement | undefined {
  const [row, setRow] = useState<HTMLElement>();
  useEffect(() => {
    const find = () => {
      const element = document.querySelector('[data-testid="toolbar-content-row"]');
      setRow(element instanceof HTMLElement ? element : undefined);
    };
    find();
    const observer = new MutationObserver(find);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return row;
}

/**
 * "Restart to update": shows while an update waits. It never restarts by itself; it opens an
 * explanation with the restart. In a tight title bar it shortens to "Update", then to its icon.
 */
function UpdateReadyBadge() {
  const { isBadgeOpen } = useAutoUpdateState();
  const shrinkStep = useShrinkStep(useTitleBarRow(), TITLE_BAR_SHRINK_THRESHOLDS_PX);
  const isShortened = shrinkStep >= SHRINK_STEP.TIGHT;
  const isIconOnly = shrinkStep >= SHRINK_STEP.TIGHTER;
  return (
    <Popover open={isBadgeOpen} onOpenChange={setBadgeOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger
            aria-label={S.indicatorBadge}
            className="tw:shrink-0 tw:cursor-pointer tw:rounded-md"
          >
            <Badge variant="secondary" className="tw:gap-1 tw:whitespace-nowrap">
              {isShortened && <CircleArrowUp aria-hidden="true" className="tw:h-3.5 tw:w-3.5" />}
              {!isIconOnly && (isShortened ? S.indicatorBadgeShort : S.indicatorBadge)}
            </Badge>
          </PopoverTrigger>
        </TooltipTrigger>
        {isShortened && !isBadgeOpen && <TooltipContent>{S.indicatorBadge}</TooltipContent>}
      </Tooltip>
      <PopoverContent align="end" className="tw:w-72 tw:space-y-3">
        <p className="tw:text-sm">
          {S.readyText1} {S.readyText2}
        </p>
        <div className="tw:flex tw:justify-end">
          <Button
            size="sm"
            onClick={() => {
              setBadgeOpen(false);
              window.setTimeout(restartToInstall, 150);
            }}
          >
            {S.indicatorMenu}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** A progress bar filling while the update installs. */
function InstallProgress() {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const id = window.setInterval(
      () => setValue(Math.min(100, ((Date.now() - started) / TIMING_MS.installing) * 100)),
      100,
    );
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="tw:w-80">
      <Progress value={value} aria-label={S.installingLabel} />
    </div>
  );
}

// The overlay tier: above the window's own content, below the modal dialogs that open over it.
const COVER_STYLE: CSSProperties = { zIndex: Z_INDEX_OVERLAY };
/** The desktop behind a closed Paratext, as Windows draws it. */
const DESKTOP_STYLE: CSSProperties = {
  ...COVER_STYLE,
  background: 'linear-gradient(160deg, #1c4f8a, #0e2747)',
};

/**
 * What covers the window while there is no workspace: a blank window while Paratext restarts,
 * installs or asks at start, and the desktop while it is closed.
 */
function WindowCover() {
  const state = useAutoUpdateState();
  if (state.app === 'closed')
    return (
      <div style={DESKTOP_STYLE} className="tw:fixed tw:inset-0 tw:flex tw:flex-col tw:text-white">
        <div className="tw:grid tw:flex-1 tw:place-items-center tw:p-6 tw:text-center">
          <div role="status">
            <p className="tw:mb-1.5 tw:text-lg">{S.closedMessage}</p>
            <p className="tw:text-sm tw:opacity-85">{S.closedHint}</p>
          </div>
        </div>
        <div className="tw:flex tw:w-full tw:justify-center tw:bg-[rgba(20,20,28,.85)] tw:px-2.5 tw:py-1">
          <Button
            variant="ghost"
            className="tw:h-auto tw:text-white tw:hover:bg-white/15 tw:hover:text-white"
            aria-label={S.startParatext}
            title={S.startParatext}
            onClick={startApp}
          >
            <span className="tw:grid tw:size-9 tw:place-items-center tw:rounded-lg tw:bg-[#bdd349] tw:font-bold tw:text-[#3f511f]">
              P
            </span>
          </Button>
        </div>
      </div>
    );
  if (!isWorkspaceHidden(state)) return undefined;
  let label = S.startingLabel;
  if (state.phase === 'installing') label = S.installingLabel;
  else if (state.phase === 'restarting') label = S.restartingLabel;
  return (
    <div
      style={COVER_STYLE}
      role="status"
      aria-label={label}
      className="tw:fixed tw:inset-0 tw:flex tw:items-center tw:justify-center tw:bg-background tw:text-muted-foreground"
    >
      {state.phase === 'installing' && <InstallProgress />}
      {state.phase === 'restarting' && <Spinner />}
    </div>
  );
}

/** "Update Paratext now?" at start, only when the update was put off. */
function InstallDialog() {
  const { phase } = useAutoUpdateState();
  return (
    <Dialog
      open={phase === 'installPrompt'}
      onOpenChange={(isOpen) => !isOpen && postponeInstall()}
    >
      <DialogContent showCloseButton={false} className="tw:sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{S.installTitle}</DialogTitle>
          <DialogDescription className="tw:whitespace-pre-line">{S.installText}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={postponeInstall}>
            {S.installNo}
          </Button>
          <Button onClick={installNow}>{S.installYes}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Help › Check for updates…, in Paratext 9's words, as a dialog in both modes. */
function CheckForUpdatesDialog() {
  const state = useAutoUpdateState();
  const percent = useDownloadPercent();
  const isUpToDate = state.version === NEW_VERSION;
  const isDownloading = state.phase === 'downloading';
  const isReady = !isUpToDate && state.phase === 'ready';
  const available = fill(S.checkAvailable, [NEW_VERSION.split('.').slice(0, 2).join('.')]);
  let text = state.isCheckCanceled ? fill(S.checkCanceled, [available]) : available;
  let progress = 0;
  if (isUpToDate) text = S.checkUpToDate;
  else if (isDownloading) {
    text = fill(S.checkDownloading, [NEW_VERSION, percent, DOWNLOAD_SIZE_MB]);
    progress = percent;
  } else if (isReady) {
    text = fill(S.checkRestart, [NEW_VERSION]);
    progress = 100;
  }
  const isStartShown = !isUpToDate && !isDownloading && !isReady && state.isCheckCanceled;
  return (
    <Dialog
      open={state.isCheckOpen && !isWorkspaceHidden(state)}
      onOpenChange={(isOpen) => !isOpen && closeCheckForUpdates()}
    >
      <DialogContent className="tw:sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{S.checkTitle}</DialogTitle>
          <DialogDescription className="tw:whitespace-pre-line">{text}</DialogDescription>
        </DialogHeader>
        <Progress value={progress} aria-label={S.checkTitle} />
        <DialogFooter>
          {isDownloading && (
            <Button variant="outline" onClick={() => cancelDownload('check')}>
              {S.checkCancel}
            </Button>
          )}
          {isStartShown && (
            <Button variant="outline" onClick={checkStartDownload}>
              {S.checkStart}
            </Button>
          )}
          {isReady ? (
            <>
              <Button variant="outline" onClick={closeCheckForUpdates}>
                {S.checkPostpone}
              </Button>
              <Button onClick={restartToInstall}>{S.checkRestartNow}</Button>
            </>
          ) : (
            <Button onClick={closeCheckForUpdates}>{S.checkOk}</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** What's new, opened after an update: a dialog, as Simple mode opens it. */
function WhatsNewDialog() {
  const state = useAutoUpdateState();
  return (
    <Dialog
      open={state.isWhatsNewOpen && !isWorkspaceHidden(state)}
      onOpenChange={(isOpen) => !isOpen && closeWhatsNew()}
    >
      <DialogContent className="tw:sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{S.whatsNewTitle}</DialogTitle>
          <DialogDescription>{RELEASE_NOTES.heading}</DialogDescription>
        </DialogHeader>
        <ul className="tw:list-disc tw:space-y-1 tw:ps-5 tw:text-sm">
          {RELEASE_NOTES.bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

function AlertMessage({
  isOpen,
  title,
  text,
  buttons,
}: {
  isOpen: boolean;
  title?: string;
  text: string;
  buttons?: ReactNode;
}) {
  const close = () => setAlert(undefined);
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && close()}>
      <DialogContent showCloseButton={false} className="tw:sm:max-w-md">
        <DialogHeader>
          {title ? (
            <>
              <DialogTitle>{title}</DialogTitle>
              <DialogDescription className="tw:whitespace-pre-line">{text}</DialogDescription>
            </>
          ) : (
            <DialogTitle className="tw:text-sm tw:font-normal tw:text-muted-foreground">
              {text}
            </DialogTitle>
          )}
        </DialogHeader>
        <DialogFooter>{buttons ?? <Button onClick={close}>{S.alertButton}</Button>}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The messages for a failed download or install, in Paratext 9's words. */
function AlertMessages() {
  const { alert } = useAutoUpdateState();
  return (
    <>
      <AlertMessage isOpen={alert === 'fail'} title={S.failTitle} text={S.failText} />
      <AlertMessage isOpen={alert === 'in-use'} title={S.inUseTitle} text={S.inUseText} />
      <AlertMessage
        isOpen={alert === 'permission'}
        title={S.permissionTitle}
        text={S.permissionText}
        buttons={
          <>
            <Button variant="outline" onClick={() => setAlert('permissionFollowUp')}>
              {S.permissionNo}
            </Button>
            <Button onClick={() => setAlert(undefined)}>{S.permissionYes}</Button>
          </>
        }
      />
      <AlertMessage isOpen={alert === 'permissionFollowUp'} text={S.permissionFollowUp} />
      <AlertMessage isOpen={alert === 'admin'} title={S.adminTitle} text={S.adminText} />
      <AlertMessage isOpen={alert === 'manager'} text={fill(S.managerText, ['ProcRunner4.exe'])} />
    </>
  );
}

/**
 * The sketch's own controls, not part of the design: jump to a state, start again, or close
 * Paratext (the window has no window buttons in Storybook).
 */
function WalkthroughPanel() {
  const state = useAutoUpdateState();
  const [isExpanded, setIsExpanded] = useState(true);
  const [view, setView] = useState<AutoUpdateView>('whole');
  const look = (next: AutoUpdateView) => {
    setView(next);
    sonner.dismiss(TOAST_IDS.ready);
    const { isHelpMenuOpen } = showView(next);
    if (next === 'ready') showReadyToast(Infinity);
    if (isHelpMenuOpen) window.setTimeout(openHelpMenu, 100);
  };
  return (
    <div
      style={COVER_STYLE}
      className="tw:fixed tw:right-3 tw:bottom-3 tw:w-64 tw:rounded-lg tw:border tw:bg-popover tw:p-2 tw:text-popover-foreground tw:shadow-md"
    >
      <button
        type="button"
        className="tw:flex tw:w-full tw:items-center tw:justify-between tw:gap-2 tw:text-start tw:text-xs tw:font-semibold"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded((expanded) => !expanded)}
      >
        <span>
          {S.panelTitle} · {fill(S.panelVersion, [state.version])}
        </span>
        {isExpanded ? (
          <ChevronDown className="tw:size-3.5" />
        ) : (
          <ChevronUp className="tw:size-3.5" />
        )}
      </button>
      {isExpanded && (
        <div className="tw:mt-2 tw:flex tw:flex-col tw:gap-2">
          <Label htmlFor="auto-update-look-at" className="tw:text-xs tw:text-muted-foreground">
            {S.lookAt}
          </Label>
          <Select value={view} onValueChange={(next: AutoUpdateView) => look(next)}>
            <SelectTrigger id="auto-update-look-at" className="tw:h-8 tw:text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {VIEWS.map((entry) => (
                <SelectItem key={entry.view} value={entry.view}>
                  {entry.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="tw:flex tw:gap-2">
            <Button size="sm" variant="outline" onClick={() => look('whole')}>
              {S.startAgain}
            </Button>
            <span
              className="tw:inline-flex"
              title={state.app === 'closed' ? S.closeParatextDisabled : undefined}
            >
              <Button
                size="sm"
                variant="outline"
                disabled={state.app === 'closed'}
                onClick={closeApp}
              >
                {S.closeParatext}
              </Button>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

/** The bet's overlay: rendered once in the window. */
/**
 * `hasWalkthroughPanel` shows the sketch's state switcher, which only belongs in the bet's own
 * story.
 */
export function AutoUpdateOverlay({ hasWalkthroughPanel }: { hasWalkthroughPanel: boolean }) {
  useAutoUpdateWiring();
  useAutoUpdateMenuItems();
  const state = useAutoUpdateState();
  const badgeHost = useBadgeHost();
  const isBadgeShown =
    state.app === 'running' && !isWorkspaceHidden(state) && isUpdateWaiting(state);
  return (
    <>
      {isBadgeShown && badgeHost && createPortal(<UpdateReadyBadge />, badgeHost)}
      <WindowCover />
      <InstallDialog />
      <CheckForUpdatesDialog />
      <WhatsNewDialog />
      <AlertMessages />
      {hasWalkthroughPanel && <WalkthroughPanel />}
    </>
  );
}
