import { getNavigationTargetWebView } from '@renderer/services/window.service-shard';
import { FEEDBACK_AREA_OTHER, isFeedbackArea } from '@shared/data/feedback-areas.data';
import {
  FEEDBACK_COMMAND_TIME_LIMIT_MS,
  FEEDBACK_SOURCE_TIME_LIMIT_MS,
} from '@shared/data/feedback-report.data';
import {
  FeedbackLogs,
  FeedbackType,
  ReportDetailsChoice,
  ReportDetailsForConsent,
} from '@shared/models/feedback-report.model';
import { appService } from '@shared/services/app.service';
import { sendCommand } from '@shared/services/command.service';
import { dataProviderService } from '@shared/services/data-provider.service';
import { projectLookupService } from '@shared/services/project-lookup.service';
import { scrollGroupService } from '@shared/services/scroll-group.service';
import { settingsService } from '@shared/services/settings.service';
import { getValueWithinTimeLimit } from '@shared/utils/race-with-timeout.util';
import { formatScrRef, isString } from 'platform-bible-utils';

/** Details gathered for one report, split by whether they need the user's consent */
export type ReportDetails = {
  /** Sent with every report; keys are already the Usersnap labels */
  alwaysSent: Record<string, string>;
  /** Sent only when the user consents */
  personal: ReportDetailsForConsent & FeedbackLogs;
};

/**
 * Personal fields sent with consent, with their labels in the hidden data. The registration email
 * is deliberately absent: it reaches a report only through the form's email field, and only when
 * the user chose it as the reply address.
 */
const PERSONAL_LABELS: ReadonlyArray<[keyof ReportDetails['personal'], string]> = [
  ['registeredUser', 'Registered user'],
  ['supporter', 'Supporter'],
  ['computerName', 'Computer name'],
  ['component', 'Component'],
  ['log', 'Log'],
  ['previousLog', 'Previous log'],
];

/**
 * Builds the hidden `custom` data for a Usersnap form. Personal fields are included only when the
 * choice consents; `Area` is included whenever a choice exists and names a real area other than
 * `Other`.
 */
export function buildCustomData(
  details: ReportDetails,
  choice: ReportDetailsChoice | undefined,
): Record<string, string> {
  const custom: Record<string, string> = { ...details.alwaysSent };
  if (!choice) return custom;

  if (choice.includePersonalDetails) {
    PERSONAL_LABELS.forEach(([key, label]) => {
      const value = details.personal[key];
      if (value && value.trim()) custom[label] = value;
    });
  }

  if (isFeedbackArea(choice.area) && choice.area !== FEEDBACK_AREA_OTHER) custom.Area = choice.area;

  return custom;
}

function normalizeEmail(email: string | undefined): string {
  return email?.trim().toLowerCase() ?? '';
}

/**
 * Chooses the email to preset in the Usersnap form, returning a trimmed address or `''`.
 *
 * - When the consent dialog was answered (`choice`), the reply address the user chose there, or `''`
 *   when they chose not to be replied to, whether or not they included their details.
 * - Otherwise (the idea form, or a report whose dialog could not be shown) the address the user last
 *   typed themselves, unless it matches the registration email: the registration email is filled
 *   only when the user picks it in the dialog.
 */
export function chooseVisitorValue({
  choice,
  registrationEmail,
  lastTypedEmail,
}: {
  choice: ReportDetailsChoice | undefined;
  registrationEmail?: string;
  lastTypedEmail?: string;
}): string {
  if (choice) return isString(choice.replyEmail) ? choice.replyEmail.trim() : '';
  const typed = lastTypedEmail?.trim() ?? '';
  if (normalizeEmail(typed) === normalizeEmail(registrationEmail)) return '';
  return typed;
}

/**
 * Returns the address to remember as the user's own typed email after a submit: the trimmed
 * submitted address, unless it is empty or equals the registration email.
 */
export function emailToRecordAfterSubmit(
  submitted: string | undefined,
  registrationEmail: string | undefined,
): string | undefined {
  const typed = submitted?.trim() ?? '';
  if (!typed) return undefined;
  if (normalizeEmail(typed) === normalizeEmail(registrationEmail)) return undefined;
  return typed;
}

/**
 * Runs one source of report details, limited to `timeLimitMs` (by default
 * {@link FEEDBACK_SOURCE_TIME_LIMIT_MS}); a failure or timeout is logged at `debug` and yields
 * `undefined`. Never rejects.
 *
 * Pass {@link FEEDBACK_COMMAND_TIME_LIMIT_MS} for a main-process feedback command, whose own sources
 * each have the default limit, so the command can answer without its slow source.
 */
export async function runSource<T>(
  name: string,
  getValue: () => Promise<T>,
  timeLimitMs: number = FEEDBACK_SOURCE_TIME_LIMIT_MS,
): Promise<T | undefined> {
  return getValueWithinTimeLimit(`Report details: could not get ${name}`, getValue, timeLimitMs);
}

/** Sets `value` under `label` when it is a non-empty string; `undefined` or blank is left out */
function addIfPresent(target: Record<string, string>, label: string, value: string | undefined) {
  if (value !== undefined && value.trim()) target[label] = value;
}

/**
 * Non-personal details sent with every report. Each source is time-limited; one that fails or times
 * out only drops its own fields. Never reads the computer name or the logs.
 */
export async function gatherAlwaysSentDetails(
  feedbackType: FeedbackType,
): Promise<Record<string, string>> {
  const [appInfo, systemDetails, languages, internetSettings] = await Promise.all([
    runSource('app info', () => appService.getAppInfo()),
    runSource(
      'system details',
      () => sendCommand('platform.getFeedbackSystemDetails'),
      FEEDBACK_COMMAND_TIME_LIMIT_MS,
    ),
    runSource('UI language', async () => {
      const value = await settingsService.get('platform.interfaceLanguage');
      return Array.isArray(value) ? value.join(', ') : undefined;
    }),
    runSource('internet settings', async () => {
      const provider = await dataProviderService.get(
        'paratextRegistration.internetSettingsDataProvider',
      );
      if (!provider) return undefined;
      const { selectedServer, permittedInternetUse } =
        await provider.getInternetSettings(undefined);
      return { selectedServer, permittedInternetUse };
    }),
  ]);

  const details: Record<string, string> = {};
  addIfPresent(details, 'App', appInfo?.name);
  addIfPresent(details, 'Version', appInfo?.version);
  details.Environment = globalThis.isPackaged ? 'Production' : 'Development';
  if (systemDetails) {
    addIfPresent(details, 'OS', systemDetails.osPlatform);
    addIfPresent(details, 'OS version', systemDetails.osVersion);
    addIfPresent(details, 'Architecture', systemDetails.osArch);
    addIfPresent(details, 'Graphics device', systemDetails.graphicsDevice);
    addIfPresent(details, 'Graphics driver', systemDetails.graphicsDriver);
    if (systemDetails.displayScale !== undefined)
      details['Display scale'] = String(systemDetails.displayScale);
    if (systemDetails.totalMemoryMb !== undefined)
      details['Total memory'] = `${systemDetails.totalMemoryMb} MB`;
    if (systemDetails.appMemoryMb !== undefined)
      details['App memory'] = `${systemDetails.appMemoryMb} MB`;
  }
  addIfPresent(details, 'UI language', languages);
  addIfPresent(details, 'Paratext servers', internetSettings?.selectedServer);
  addIfPresent(details, 'Internet access', internetSettings?.permittedInternetUse);
  details['Feedback type'] = feedbackType;
  details.Date = new Date().toISOString();
  return details;
}

/** `"<project name> <reference>"` for the web view navigation drives, or `undefined` */
async function getComponent(): Promise<string | undefined> {
  const definition = getNavigationTargetWebView()?.definition;
  const projectId = definition?.projectId;
  const scrRefOrGroup = definition?.scrollGroupScrRef;
  if (!projectId || scrRefOrGroup === undefined) return undefined;
  const scrRef =
    typeof scrRefOrGroup === 'number'
      ? await scrollGroupService.getScrRef(scrRefOrGroup)
      : scrRefOrGroup;
  const metadata = await projectLookupService.getMetadataForProject(projectId);
  return `${metadata.name ?? projectId} ${formatScrRef(scrRef)}`;
}

/**
 * The personal details the consent dialog lists. Each source is time-limited; one that fails or
 * times out only drops its own field. Takes only the name, email and supporter from the
 * registration, never its code, and does not read the logs.
 */
export async function gatherDetailsForConsent(): Promise<ReportDetailsForConsent> {
  const [registration, computerName, component] = await Promise.all([
    runSource('registration', () =>
      sendCommand('paratextRegistration.getParatextRegistrationData'),
    ),
    runSource(
      'computer name',
      () => sendCommand('platform.getFeedbackComputerName'),
      FEEDBACK_COMMAND_TIME_LIMIT_MS,
    ),
    runSource('component', getComponent),
  ]);

  const details: ReportDetailsForConsent = {};
  if (registration?.name?.trim()) details.registeredUser = registration.name;
  if (registration?.email?.trim()) details.email = registration.email;
  if (registration?.supporterName?.trim()) details.supporter = registration.supporterName;
  if (computerName?.trim()) details.computerName = computerName;
  if (component) details.component = component;
  return details;
}
