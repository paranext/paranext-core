import type { FeedbackArea } from '@shared/data/feedback-areas.data';
import type { DialogOptions } from '@shared/models/dialog-options.model';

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
  /** Content of the current log file. Absent when it could not be read in time. */
  log?: string;
  /** Content of the previous log file. Absent when there is none or it could not be read in time. */
  previousLog?: string;
};

/**
 * Kind of feedback a user submits through Usersnap.
 *
 * @experimental
 */
export type FeedbackType = 'BugReport' | 'Idea';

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
