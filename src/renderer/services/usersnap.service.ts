import { REPORT_DETAILS_CONSENT_DIALOG_TYPE } from '@renderer/components/dialogs/dialog-definition.model';
import { showDialogInThisWindow } from '@renderer/services/dialog.service-shard';
import {
  buildCustomData,
  chooseVisitorValue,
  emailToRecordAfterSubmit,
  gatherAlwaysSentDetails,
  gatherDetailsForConsent,
  runSource,
} from '@renderer/services/usersnap-report-details.util';
import {
  USERSNAP_PROJECT_REPORT_ISSUE_API_KEY,
  USERSNAP_PROJECT_SUBMIT_IDEA_API_KEY,
  USERSNAP_SPACE_API_KEY,
} from '@shared/data/platform.data';
import { FEEDBACK_COMMAND_TIME_LIMIT_MS } from '@shared/data/feedback-report.data';
import type { ReportDetailsChoice } from '@renderer/components/dialogs/dialog-definition.model';
import { sendCommand } from '@shared/services/command.service';
import { logger } from '@shared/services/logger.service';
import { notificationService } from '@shared/services/notification.service';
import { settingsService } from '@shared/services/settings.service';
import { loadSpace, type InitOptions, type SpaceApi } from '@usersnap/browser';
import {
  ABORTED,
  AsyncVariable,
  getErrorMessage,
  isPlatformError,
  RESOURCE_EXHAUSTED,
  type LocalizeKey,
} from 'platform-bible-utils';

/**
 * Milliseconds to wait for Usersnap's `loadSpace` + `init` to finish before giving up.
 *
 * Exported so the test can advance fake timers by exactly this amount.
 */
export const USERSNAP_INIT_TIMEOUT_MS = 5 * 1000;

/** Shown when a configured feedback form cannot be reached, e.g. because Usersnap failed to load */
const FEEDBACK_UNAVAILABLE_MESSAGE_KEY = '%mainMenu_feedback_unavailable_2%' satisfies LocalizeKey;
/** Shown when this build has no Usersnap keys, so there are no feedback forms to open */
const FEEDBACK_NOT_CONFIGURED_MESSAGE_KEY =
  '%mainMenu_feedback_notConfigured%' satisfies LocalizeKey;
/** Shown when the Usersnap widget throws while opening a configured form */
const FEEDBACK_FAILED_TO_OPEN_MESSAGE_KEY =
  '%mainMenu_feedback_failed_to_open%' satisfies LocalizeKey;

/** Global UserSnap API instance service */

let globalUsersnapApi: SpaceApi | undefined;
let isUsersnapFormOpen = false;
let apiKeyOfOpenForm: string | undefined;
let shadowRootWaitInterval: ReturnType<typeof setInterval> | undefined;
let shadowRootObserver: MutationObserver | undefined;

/** What to put on one form when Usersnap opens and submits it */
type PendingFormData = {
  /** Hidden data set on the form before it is submitted */
  customData: Record<string, string>;
  /** Value set on the form's email field when it opens */
  visitor: string;
  /** The user's registration email, so a submitted email that matches it is not recorded */
  registrationEmail?: string;
};

/**
 * Data for each form, keyed by its Usersnap project key (the `apiKey` the space's events carry).
 * Kept per form so an idea and a report can never pick up each other's data; an entry is removed
 * only when its own form closes.
 */
const pendingByApiKey = new Map<string, PendingFormData>();

/** Whether a "Report a problem" flow is between its start and the form opening */
let isReportFlowPending = false;

/**
 * The last registration email any flow read. A form's pending entry is removed when it closes, and
 * Usersnap may fire `close` before `submit`, so the submit handler falls back to this to keep the
 * registration email from being recorded as one the user typed. Never logged.
 */
let lastKnownRegistrationEmail: string | undefined;

function rememberRegistrationEmail(email: string | undefined): void {
  if (email) lastKnownRegistrationEmail = email;
}

/**
 * `localStorage` key holding the last email the user typed on a form themselves. Never holds the
 * registration email, because this value fills the idea form and pre-fills the reply address of a
 * user with no registration email, and the registration email is filled only when the user picks
 * it.
 */
const LAST_TYPED_EMAIL_STORAGE_KEY = 'platform-bible.usersnapLastTypedEmail';

function readLastTypedEmail(): string | undefined {
  try {
    return localStorage.getItem(LAST_TYPED_EMAIL_STORAGE_KEY) ?? undefined;
  } catch (error) {
    logger.warn(`Could not read the last typed feedback email: ${getErrorMessage(error)}`);
    return undefined;
  }
}

function recordLastTypedEmail(email: string | undefined): void {
  try {
    if (email) localStorage.setItem(LAST_TYPED_EMAIL_STORAGE_KEY, email);
    else localStorage.removeItem(LAST_TYPED_EMAIL_STORAGE_KEY);
  } catch (error) {
    logger.warn(`Could not record the last typed feedback email: ${getErrorMessage(error)}`);
  }
}

/**
 * Applies custom styles to the open form's buttons in the Usersnap widget's shadow root. Runs on
 * every change to the shadow root, so it must be idempotent: the changes it makes itself trigger it
 * again and must then find nothing left to do.
 *
 * The selectors match the widget's English button labels. The Usersnap space is configured with
 * English as its only locale; if another locale is ever enabled there, these selectors must
 * follow.
 */
function findAndStyleUsersnapShadowRoots(): void {
  try {
    const shadowRoot = document.querySelector('us-widget')?.shadowRoot;
    if (!shadowRoot) return;

    const closeButton = shadowRoot.querySelector<HTMLButtonElement>(
      'button[title="Close annotation"]',
    );

    if (apiKeyOfOpenForm === USERSNAP_PROJECT_SUBMIT_IDEA_API_KEY) {
      // The idea form renders this button only once the user starts taking a screenshot.
      if (!closeButton) return;
      closeButton.style.top = 'unset';
      closeButton.style.right = '22ch';
      closeButton.style.height = '54px';
      closeButton.style.bottom = '0';
    } else if (apiKeyOfOpenForm === USERSNAP_PROJECT_REPORT_ISSUE_API_KEY) {
      closeButton?.remove();

      if (shadowRoot.querySelector('button[aria-label="Close feedback form"]')) return;

      const collapseButton = shadowRoot.querySelector<HTMLButtonElement>(
        'button[aria-label="Collapse form"]',
      );

      if (!(collapseButton instanceof HTMLButtonElement)) return;

      const newCloseButton = collapseButton.cloneNode(true);

      if (!(newCloseButton instanceof HTMLButtonElement)) return;

      collapseButton.style.right = '36px';

      newCloseButton.setAttribute('aria-label', 'Close feedback form');
      newCloseButton.innerHTML = '✕';
      newCloseButton.style.display = 'flex';
      newCloseButton.style.alignItems = 'center';
      newCloseButton.style.justifyContent = 'center';
      // The glyph must read against whichever header colour the widget uses, so take the colour
      // from the collapse button's own icon rather than hard-coding one.
      const collapseIcon = collapseButton.querySelector('svg *');
      newCloseButton.style.color = collapseIcon
        ? getComputedStyle(collapseIcon).stroke
        : getComputedStyle(collapseButton).color;
      newCloseButton.style.fontSize = '.8rem';
      newCloseButton.addEventListener('click', async () => {
        await closeOpenUsersnapForm();
      });

      collapseButton.parentNode?.insertBefore(newCloseButton, collapseButton.nextSibling);
    }
  } catch (error) {
    logger.warn('Failed to style Usersnap close buttons in the shadow root:', error);
  }
}

/** How often to look for the Usersnap widget's shadow root */
const SHADOW_ROOT_WAIT_INTERVAL_MS = 100;
/** How long to keep looking for the Usersnap widget's shadow root before giving up */
const SHADOW_ROOT_WAIT_TIMEOUT_MS = 10 * 1000;

/** Stops restyling the Usersnap widget's shadow root, and stops waiting for it to appear */
function stopShadowRootStyling(): void {
  if (shadowRootWaitInterval) {
    clearInterval(shadowRootWaitInterval);
    shadowRootWaitInterval = undefined;
  }
  shadowRootObserver?.disconnect();
  shadowRootObserver = undefined;
}

/** Styles the open form's buttons now, and again whenever the widget's shadow root changes */
function observeShadowRoot(shadowRoot: ShadowRoot): void {
  findAndStyleUsersnapShadowRoots();
  shadowRootObserver = new MutationObserver(findAndStyleUsersnapShadowRoots);
  shadowRootObserver.observe(shadowRoot, { childList: true, subtree: true });
}

/**
 * Keeps the open form's buttons styled for as long as the form is open. The form renders some of
 * them only later, in response to the user (the idea form's annotation close button appears when
 * the user starts a screenshot), so the shadow root is observed rather than checked once. The
 * `<us-widget>` element and its shadow root normally exist from load time; if they do not exist
 * yet, poll briefly for them.
 */
function startShadowRootStyling(): void {
  stopShadowRootStyling();

  const getShadowRoot = () => document.querySelector('us-widget')?.shadowRoot ?? undefined;

  const shadowRoot = getShadowRoot();
  if (shadowRoot) {
    observeShadowRoot(shadowRoot);
    return;
  }

  const startTime = Date.now();
  shadowRootWaitInterval = setInterval(() => {
    const foundShadowRoot = getShadowRoot();
    if (!foundShadowRoot && Date.now() - startTime < SHADOW_ROOT_WAIT_TIMEOUT_MS) return;

    clearInterval(shadowRootWaitInterval);
    shadowRootWaitInterval = undefined;
    if (foundShadowRoot) observeShadowRoot(foundShadowRoot);
    else logger.warn('Timeout reached while waiting for the Usersnap widget to appear');
  }, SHADOW_ROOT_WAIT_INTERVAL_MS);
}

/** Initializes the global UserSnap API instance */
export async function initializeUsersnapApi() {
  if (!USERSNAP_SPACE_API_KEY) {
    logger.info('Usersnap is not configured (no space API key); feedback forms are unavailable');
    return;
  }

  try {
    const defaultInitParams: InitOptions = {
      enableScreenshot: true,
      // The DOM-capture screenshot serializes every web view iframe together with its bundle and
      // exceeds Usersnap's 20 MB payload limit, so the widget takes a real screenshot instead,
      // served by the display-media request handler in the main process.
      nativeScreenshot: true,
      collectGeoLocation: 'none',
      useSystemFonts: true,
      useLocalStorage: true,
    };

    const startTime = performance.now();
    // Bound the whole load + init: both reach an external server that can hang indefinitely, and
    // both run on the awaited renderer startup path.
    const initVar = new AsyncVariable<SpaceApi>('usersnapInit', USERSNAP_INIT_TIMEOUT_MS);
    // Fire-and-forget: startup awaits `initVar.promise`, so the timeout can win even if this hangs.
    (async () => {
      try {
        const spaceApi = await loadSpace(USERSNAP_SPACE_API_KEY);
        await spaceApi.init(defaultInitParams);
        // If load + init finish after the timeout fired, destroy the space to avoid an orphan.
        if (initVar.hasTimedOut) await spaceApi.destroy();
        else initVar.resolveToValue(spaceApi);
      } catch (error) {
        if (initVar.hasTimedOut)
          logger.debug('Usersnap load/init failed (or cleanup failed) after timeout:', error);
        else {
          // `rejectWithReason` only takes a string, so log the real error here to keep its stack.
          // Usersnap reports any failed script load as "Wrong API key or paused project", whatever
          // the cause; the main process logs the request's real network error or HTTP status.
          logger.warn(
            'Usersnap load/init failed (the main process log names the network error or HTTP status, if there was one):',
            error,
          );
          initVar.rejectWithReason(getErrorMessage(error));
        }
      }
    })();
    const api = await initVar.promise;
    const endTime = performance.now();
    logger.info(`UserSnap initialized successfully in ${endTime - startTime}ms`);

    api.on('open', (event) => {
      // Usersnap remembers the email field between forms; set it every time so the registration
      // email appears only on a report where the user chose it as the reply address.
      event.api.setValue('visitor', pendingByApiKey.get(event.apiKey)?.visitor ?? '');

      isUsersnapFormOpen = true;
      apiKeyOfOpenForm = event.apiKey;

      startShadowRootStyling();
    });
    api.on('beforeSubmit', (event) => {
      // Always set, so a form opened without a flow never sends another form's data
      event.api.setValue('custom', pendingByApiKey.get(event.apiKey)?.customData ?? {});
    });
    api.on('submit', (event) => {
      recordLastTypedEmail(
        emailToRecordAfterSubmit(
          event.values.visitor,
          pendingByApiKey.get(event.apiKey)?.registrationEmail ?? lastKnownRegistrationEmail,
        ),
      );
    });
    api.on('close', (event) => {
      pendingByApiKey.delete(event.apiKey);

      isUsersnapFormOpen = false;
      apiKeyOfOpenForm = undefined;

      stopShadowRootStyling();
    });

    globalUsersnapApi = api;
  } catch (error) {
    logger.warn('Failed to initialize UserSnap API; feedback forms will be unavailable:', error);
    globalUsersnapApi = undefined;
  }
}

/**
 * Checks that the form for `apiKey` can be opened, telling the user why not if it cannot.
 *
 * @returns The loaded space when the form can be opened, otherwise `undefined`
 */
async function getSpaceApiOrWarn(apiKey: string): Promise<SpaceApi | undefined> {
  if (!USERSNAP_SPACE_API_KEY || !apiKey) {
    logger.info(
      `Cannot open Usersnap form: this build has no Usersnap ${USERSNAP_SPACE_API_KEY ? 'project' : 'space'} key`,
    );
    await notificationService.send({
      message: FEEDBACK_NOT_CONFIGURED_MESSAGE_KEY,
      severity: 'warning',
    });
    return undefined;
  }

  if (!globalUsersnapApi) {
    logger.warn('Cannot open Usersnap form: UserSnap API is not initialized.');
    await notificationService.send({
      message: FEEDBACK_UNAVAILABLE_MESSAGE_KEY,
      severity: 'warning',
    });
    return undefined;
  }

  return globalUsersnapApi;
}

export async function openUsersnapForm(apiKey: string) {
  const spaceApi = await getSpaceApiOrWarn(apiKey);
  if (!spaceApi) return;

  try {
    const widgetApi = await spaceApi.show(apiKey);
    await widgetApi.open();
  } catch (error) {
    // The form never opened, so no `close` event will clear what was set for it
    pendingByApiKey.delete(apiKey);
    logger.warn(`Failed to open Usersnap widget: ${error}`);
    await notificationService.send({
      message: FEEDBACK_FAILED_TO_OPEN_MESSAGE_KEY,
      severity: 'warning',
    });
  }
}

/** Whether the overlay refused or replaced a modal dialog, which counts as the user canceling */
function isDialogRefusedByOverlay(error: unknown): boolean {
  return isPlatformError(error) && (error.code === ABORTED || error.code === RESOURCE_EXHAUSTED);
}

/**
 * Opens the "Report a problem" form after asking the user, in this window, whether to send their
 * personal details with the report and how to reply to them. Personal details and logs are put on
 * the form only when the user consents, and the logs are not even read before then. The form's
 * email field holds the reply address the user chose, whether or not they consented. Canceling the
 * dialog opens nothing.
 *
 * Only one report flow runs at a time; a request while one is pending is ignored.
 */
export async function openReportIssueFlow(): Promise<void> {
  const apiKey = USERSNAP_PROJECT_REPORT_ISSUE_API_KEY;
  if (!(await getSpaceApiOrWarn(apiKey))) return;

  if (isReportFlowPending) {
    logger.info('Ignoring "Report a problem": a report is already being prepared');
    return;
  }
  isReportFlowPending = true;

  try {
    if (isUsersnapFormOpen && !(await closeOpenUsersnapForm())) {
      logger.warn('Not opening "Report a problem": the open feedback form could not be closed');
      return;
    }
    // A report form whose `close` never fired leaves its entry behind. Nothing from an earlier
    // report may reach this report's form, even when this flow is canceled.
    pendingByApiKey.delete(apiKey);

    // Never rejects, so it can wait unawaited while the user reads the dialog
    const alwaysSentPromise = gatherAlwaysSentDetails('BugReport');
    const details = await gatherDetailsForConsent();
    rememberRegistrationEmail(details.email);
    const savedArea = await runSource('saved Area', () =>
      settingsService.get('platform.feedbackArea'),
    );

    const lastTypedEmail = readLastTypedEmail();
    let choice: ReportDetailsChoice | undefined;
    try {
      choice = await showDialogInThisWindow(REPORT_DETAILS_CONSENT_DIALOG_TYPE, {
        isModal: true,
        details,
        initialArea: savedArea || undefined,
        lastTypedEmail,
      });
      if (!choice) return;
    } catch (error) {
      if (isDialogRefusedByOverlay(error)) {
        logger.info(
          `Report details dialog was not shown; treating it as canceled: ${getErrorMessage(error)}`,
        );
        return;
      }
      logger.warn(
        `Could not show the report details dialog; opening the form with technical details only: ${getErrorMessage(error)}`,
      );
    }

    if (choice)
      settingsService.set('platform.feedbackArea', choice.area ?? '').catch((error) => {
        logger.warn(`Could not save the feedback Area: ${getErrorMessage(error)}`);
      });

    const consented = !!choice?.includePersonalDetails;
    // Read only after consent: the logs never leave the machine without it
    const logs = consented
      ? await runSource(
          'logs',
          () => sendCommand('platform.getFeedbackLogs'),
          FEEDBACK_COMMAND_TIME_LIMIT_MS,
        )
      : undefined;

    pendingByApiKey.set(apiKey, {
      customData: buildCustomData(
        { alwaysSent: await alwaysSentPromise, personal: { ...details, ...logs } },
        choice,
      ),
      visitor: chooseVisitorValue({ choice, registrationEmail: details.email, lastTypedEmail }),
      registrationEmail: details.email,
    });
    await openUsersnapForm(apiKey);
  } finally {
    isReportFlowPending = false;
  }
}

/**
 * Opens the "Submit an idea" form with the always-sent details only. The registration email is read
 * only so that it is kept out of the form's email field.
 */
export async function openSubmitIdeaFlow(): Promise<void> {
  const apiKey = USERSNAP_PROJECT_SUBMIT_IDEA_API_KEY;
  if (!(await getSpaceApiOrWarn(apiKey))) return;

  const [alwaysSent, registration] = await Promise.all([
    gatherAlwaysSentDetails('Idea'),
    runSource('registration email', () =>
      sendCommand('paratextRegistration.getParatextRegistrationData'),
    ),
  ]);
  const registrationEmail = registration?.email;
  rememberRegistrationEmail(registrationEmail);

  pendingByApiKey.set(apiKey, {
    customData: buildCustomData({ alwaysSent, personal: {} }, undefined),
    visitor: chooseVisitorValue({
      choice: undefined,
      registrationEmail,
      lastTypedEmail: readLastTypedEmail(),
    }),
    registrationEmail,
  });
  await openUsersnapForm(apiKey);
}

/**
 * Closes the open UserSnap form, if there is one
 *
 * @returns `false` if a form was open and could not be closed, otherwise `true`
 */
export async function closeOpenUsersnapForm(): Promise<boolean> {
  if (!globalUsersnapApi) {
    logger.debug('Cannot close Usersnap form: UserSnap API is not initialized');
    return true;
  }

  if (!apiKeyOfOpenForm) {
    logger.debug('No Usersnap form is currently open');
    return true;
  }

  try {
    // We need to call the 'show' function to get the widgetApi
    const widgetApi = await globalUsersnapApi.show(apiKeyOfOpenForm);
    await widgetApi.close();
    return true;
  } catch (error) {
    logger.warn(`Failed to close Usersnap forms: ${error}`);
    return false;
  }
}

/**
 * Checks if a UserSnap form is currently open
 *
 * @returns True if a UserSnap form is currently open, false otherwise
 */
export function isUsersnapFormCurrentlyOpen(): boolean {
  return isUsersnapFormOpen;
}
