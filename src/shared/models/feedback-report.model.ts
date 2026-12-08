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
  /**
   * The newest part of the current log file, at most 1 MB. A cut log starts with a note saying so.
   * Absent when it could not be read in time.
   */
  log?: string;
  /**
   * The newest part of the previous log file, at most 1 MB. A cut log starts with a note saying so.
   * Absent when there is none or it could not be read in time.
   */
  previousLog?: string;
};

/**
 * Kind of feedback a user submits through Usersnap.
 *
 * @experimental
 */
export type FeedbackType = 'BugReport' | 'Idea';
