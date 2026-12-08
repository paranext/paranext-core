import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { readFile } from 'fs/promises';
import os from 'os';
import path from 'path';
import { app, screen } from 'electron';
import {
  getFeedbackComputerName,
  getFeedbackLogs,
  getFeedbackSystemDetails,
} from '@main/services/feedback-system-details.util';

vi.mock('@shared/services/logger.service', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('electron', () => ({
  app: { getGPUInfo: vi.fn(), getAppMetrics: vi.fn() },
  screen: { getPrimaryDisplay: vi.fn() },
}));
vi.mock('fs/promises', () => {
  const mock = { readFile: vi.fn() };
  return { default: mock, ...mock };
});
vi.mock('os', () => {
  const mock = {
    hostname: vi.fn(() => 'MY-PC'),
    totalmem: vi.fn(() => 8 * 1073741824 + 300000),
    release: vi.fn(() => '10.0.release'),
    arch: vi.fn(() => 'x64'),
    platform: vi.fn(() => 'win32'),
  };
  return { default: mock, ...mock };
});

const getGPUInfo = vi.mocked(app.getGPUInfo);
const getAppMetrics = vi.mocked(app.getAppMetrics);
const getPrimaryDisplay = vi.mocked(screen.getPrimaryDisplay);
const readFileMock = vi.mocked(readFile);

describe('getFeedbackLogs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test('logs: reads main.log and the newest archive main.old-1.log', async () => {
    // The archive path is built with `path.join`, which uses the platform's separator
    const archivePath = path.join('C:/logs', 'main.old-1.log');
    readFileMock.mockImplementation(async (file: unknown) => `content of ${String(file)}`);
    const logs = await getFeedbackLogs('C:/logs/main.log');
    expect(readFileMock).toHaveBeenCalledWith('C:/logs/main.log', 'utf8');
    expect(readFileMock).toHaveBeenCalledWith(archivePath, 'utf8');
    expect(readFileMock).toHaveBeenCalledTimes(2);
    expect(logs).toEqual({
      log: 'content of C:/logs/main.log',
      previousLog: `content of ${archivePath}`,
    });
  });

  test('logs: no main.old-1.log yet -> previousLog undefined, log intact', async () => {
    readFileMock.mockImplementation(async (file: unknown) => {
      if (String(file).endsWith('.old-1.log'))
        throw Object.assign(new Error('missing'), { code: 'ENOENT' });
      return 'current';
    });
    const logs = await getFeedbackLogs('C:/logs/main.log');
    expect(logs.log).toBe('current');
    expect(logs.previousLog).toBeUndefined();
  });

  test('logs: current log fails -> log undefined, previousLog survives', async () => {
    readFileMock.mockImplementation(async (file: unknown) => {
      if (String(file).endsWith('main.log'))
        throw Object.assign(new Error('locked'), { code: 'EBUSY' });
      return 'archived';
    });
    const logs = await getFeedbackLogs('C:/logs/main.log');
    expect(logs.log).toBeUndefined();
    expect(logs.previousLog).toBe('archived');
  });
});

describe('getFeedbackSystemDetails', () => {
  const originalGetSystemVersion = process.getSystemVersion;

  beforeEach(() => {
    vi.clearAllMocks();
    getGPUInfo.mockResolvedValue({});
    getAppMetrics.mockReturnValue([]);
    // The mock needs only the field the code reads, not a full Electron display.
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    const display = { scaleFactor: 1.25 } as ReturnType<typeof screen.getPrimaryDisplay>;
    getPrimaryDisplay.mockReturnValue(display);
    process.getSystemVersion = () => '11.0.26000';
  });

  afterEach(() => {
    process.getSystemVersion = originalGetSystemVersion;
    vi.useRealTimers();
  });

  test('system: maps OS fields', async () => {
    const details = await getFeedbackSystemDetails();
    expect(details.osVersion).toBe('11.0.26000');
    expect(details.osArch).toBe('x64');
    expect(details.osPlatform).toBe('win32');
    expect(details.totalMemoryMb).toBe(Math.round(os.totalmem() / 1048576));
    expect(details.displayScale).toBe(1.25);
  });

  test('system: osVersion falls back to os.release()', async () => {
    process.getSystemVersion = () => '';
    expect((await getFeedbackSystemDetails()).osVersion).toBe('10.0.release');
  });

  test('system: graphics from the active GPU', async () => {
    getGPUInfo.mockResolvedValue({
      gpuDevice: [
        { active: false, deviceString: 'Other', driverVersion: '0' },
        { active: true, deviceString: 'X', driverVersion: '1.2' },
      ],
    });
    const details = await getFeedbackSystemDetails();
    expect(details.graphicsDevice).toBe('X');
    expect(details.graphicsDriver).toBe('1.2');
  });

  test('system: no active GPU -> first device', async () => {
    getGPUInfo.mockResolvedValue({
      gpuDevice: [{ deviceString: 'First', driverVersion: '3' }, { deviceString: 'Second' }],
    });
    expect((await getFeedbackSystemDetails()).graphicsDevice).toBe('First');
  });

  test('system: no deviceString -> vendorId:deviceId in hex', async () => {
    getGPUInfo.mockResolvedValue({ gpuDevice: [{ active: true, vendorId: 4318, deviceId: 7430 }] });
    expect((await getFeedbackSystemDetails()).graphicsDevice).toBe('10de:1d06');
  });

  test('system: GPU info rejects -> graphics fields undefined, rest intact', async () => {
    getGPUInfo.mockRejectedValue(new Error('no gpu'));
    const details = await getFeedbackSystemDetails();
    expect(details.graphicsDevice).toBeUndefined();
    expect(details.graphicsDriver).toBeUndefined();
    expect(details.osArch).toBe('x64');
  });

  test('system: GPU info never settles -> resolves within 3 s without graphics', async () => {
    vi.useFakeTimers();
    getGPUInfo.mockReturnValue(new Promise(() => {}));
    const promise = getFeedbackSystemDetails();
    await vi.advanceTimersByTimeAsync(3000);
    const details = await promise;
    expect(details.graphicsDevice).toBeUndefined();
    expect(details.totalMemoryMb).toBeGreaterThan(0);
  });

  test('system: appMemoryMb sums workingSetSize over getAppMetrics()', async () => {
    // The mock needs only the fields the code reads, not full Electron process metrics.
    // eslint-disable-next-line no-type-assertion/no-type-assertion
    const metrics = [
      { memory: { workingSetSize: 1536 } },
      { memory: { workingSetSize: 1024 } },
    ] as ReturnType<typeof app.getAppMetrics>;
    getAppMetrics.mockReturnValue(metrics);
    expect((await getFeedbackSystemDetails()).appMemoryMb).toBe(Math.round(2560 / 1024));
  });

  test('system: never reads a log file', async () => {
    await getFeedbackSystemDetails();
    expect(readFileMock).not.toHaveBeenCalled();
  });

  test('system: never includes the computer name', async () => {
    const details = await getFeedbackSystemDetails();
    expect(details).not.toHaveProperty('computerName');
    expect(JSON.stringify(details)).not.toContain('MY-PC');
    expect(os.hostname).not.toHaveBeenCalled();
  });
});

describe('getFeedbackComputerName', () => {
  test('returns the host name', () => {
    expect(getFeedbackComputerName()).toBe('MY-PC');
  });
});
