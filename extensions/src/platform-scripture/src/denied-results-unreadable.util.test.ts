import { describe, it, expect, vi, beforeEach } from 'vitest';
import { notifyDeniedResultsUnreadable } from './denied-results-unreadable.util';
import {
  DENIED_RESULTS_UNREADABLE_SENTINEL,
  isDeniedResultsUnreadableError,
} from './checks/denied-results-unreadable';

const mockSend = vi.fn<(notification: unknown) => Promise<number | undefined>>();
const mockLoggerWarn = vi.fn<(message: string) => void>();

vi.mock('@papi/frontend', () => ({
  default: {
    notifications: {
      send: (notification: unknown) => mockSend(notification),
    },
  },
  logger: {
    warn: (message: string) => mockLoggerWarn(message),
  },
}));

describe('isDeniedResultsUnreadableError', () => {
  it('detects the sentinel in a relayed error message', () => {
    expect(
      isDeniedResultsUnreadableError(
        new Error(`Denied check results cannot be read ${DENIED_RESULTS_UNREADABLE_SENTINEL}`),
      ),
    ).toBe(true);
  });

  it('returns false for an unrelated error', () => {
    expect(isDeniedResultsUnreadableError(new Error('Something else went wrong'))).toBe(false);
  });
});

describe('notifyDeniedResultsUnreadable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends the warning notification', async () => {
    mockSend.mockResolvedValue(undefined);

    await notifyDeniedResultsUnreadable();

    expect(mockSend).toHaveBeenCalledWith({
      message: '%webView_platformScripture_error_deniedResultsUnreadable%',
      severity: 'warning',
    });
    expect(mockLoggerWarn).not.toHaveBeenCalled();
  });

  it('swallows and logs a rejected send so fire-and-forget callers cannot leak a rejection', async () => {
    mockSend.mockRejectedValue(new Error('notification service unavailable'));

    await expect(notifyDeniedResultsUnreadable()).resolves.toBeUndefined();

    expect(mockLoggerWarn).toHaveBeenCalledWith(
      expect.stringContaining('notification service unavailable'),
    );
  });
});
