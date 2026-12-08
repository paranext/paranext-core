import { app, screen } from 'electron';
import { readFile } from 'fs/promises';
import os from 'os';
import { FEEDBACK_SOURCE_TIME_LIMIT_MS } from '@shared/data/feedback-report.data';
import type { FeedbackLogs, FeedbackSystemDetails } from '@shared/models/feedback-report.model';
import { getArchivedLogFilePath } from '@node/utils/log-file-path.util';
import { getValueWithinTimeLimit } from '@shared/utils/race-with-timeout.util';
import { isString } from 'platform-bible-utils';

const BYTES_PER_MEGABYTE = 1048576;
const KILOBYTES_PER_MEGABYTE = 1024;

/**
 * Runs `read` and returns its result, or `undefined` if it throws, rejects, or takes longer than
 * the time limit. Failures are logged at `debug`.
 */
async function readWithTimeLimit<T>(
  sourceName: string,
  read: () => T | Promise<T>,
): Promise<T | undefined> {
  return getValueWithinTimeLimit(
    `Feedback report: could not read ${sourceName}`,
    read,
    FEEDBACK_SOURCE_TIME_LIMIT_MS,
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && !!value;
}

function toHex(value: unknown): string | undefined {
  return typeof value === 'number' ? value.toString(16).padStart(4, '0') : undefined;
}

/** Picks the active GPU (or the first one) out of Electron's untyped GPU info */
function getGraphics(gpuInfo: unknown): { graphicsDevice?: string; graphicsDriver?: string } {
  if (!isRecord(gpuInfo) || !Array.isArray(gpuInfo.gpuDevice)) return {};
  const devices: unknown[] = gpuInfo.gpuDevice;
  const gpu = devices.find((device) => isRecord(device) && device.active === true) ?? devices[0];
  if (!isRecord(gpu)) return {};

  let graphicsDevice: string | undefined;
  if (isString(gpu.deviceString) && gpu.deviceString) graphicsDevice = gpu.deviceString;
  else {
    const vendor = toHex(gpu.vendorId);
    const device = toHex(gpu.deviceId);
    if (vendor && device) graphicsDevice = `${vendor}:${device}`;
  }
  const graphicsDriver =
    isString(gpu.driverVersion) && gpu.driverVersion ? gpu.driverVersion : undefined;
  return { graphicsDevice, graphicsDriver };
}

/**
 * Gathers the computer details sent with every feedback report. Never reads the computer name or a
 * log file. A source that fails or takes longer than {@link FEEDBACK_SOURCE_TIME_LIMIT_MS} drops
 * only its own fields.
 */
export async function getFeedbackSystemDetails(): Promise<FeedbackSystemDetails> {
  const [gpuInfo, displayScale, appMemoryMb] = await Promise.all([
    readWithTimeLimit('graphics info', () => app.getGPUInfo('complete')),
    readWithTimeLimit('display scale', () => screen.getPrimaryDisplay().scaleFactor),
    readWithTimeLimit('app memory', () =>
      Math.round(
        app.getAppMetrics().reduce((sum, metric) => sum + metric.memory.workingSetSize, 0) /
          KILOBYTES_PER_MEGABYTE,
      ),
    ),
  ]);

  return {
    osPlatform: process.platform,
    osVersion: process.getSystemVersion() || os.release(),
    osArch: os.arch(),
    ...getGraphics(gpuInfo),
    displayScale,
    totalMemoryMb: Math.round(os.totalmem() / BYTES_PER_MEGABYTE),
    appMemoryMb,
  };
}

/**
 * The computer's name, for the feedback report consent dialog. Personal: it may be sent only with
 * the user's consent, so it is kept apart from {@link getFeedbackSystemDetails}.
 */
export function getFeedbackComputerName(): string {
  return os.hostname();
}

/**
 * Reads the current log file and the most recent archive beside it (`main.log` -> `main.old-1.log`,
 * as the log archiver names it). A file that is missing, unreadable, or slower than
 * {@link FEEDBACK_SOURCE_TIME_LIMIT_MS} is left out.
 */
export async function getFeedbackLogs(logFilePath: string): Promise<FeedbackLogs> {
  const previousLogFilePath = getArchivedLogFilePath(logFilePath, 1);
  const [log, previousLog] = await Promise.all([
    readWithTimeLimit('log file', () => readFile(logFilePath, 'utf8')),
    readWithTimeLimit('previous log file', () => readFile(previousLogFilePath, 'utf8')),
  ]);
  return { log, previousLog };
}
