import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  notifyCommitBeforeReplaceFailed,
  notifyFindReplaceError,
} from './commit-before-replace.util';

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

describe('notifyFindReplaceError', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends the message as an error', async () => {
    mockSend.mockResolvedValue(undefined);

    await notifyFindReplaceError('Something failed');

    expect(mockSend).toHaveBeenCalledWith({ message: 'Something failed', severity: 'error' });
    expect(mockLoggerWarn).not.toHaveBeenCalled();
  });

  it('swallows and logs a rejected send so fire-and-forget callers cannot leak a rejection', async () => {
    mockSend.mockRejectedValue(new Error('notification service unavailable'));

    await expect(notifyFindReplaceError('Something failed')).resolves.toBeUndefined();

    expect(mockLoggerWarn).toHaveBeenCalledWith(
      expect.stringContaining('notification service unavailable'),
    );
  });
});

describe('notifyCommitBeforeReplaceFailed', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('swallows and logs a rejected send of the failure message', async () => {
    mockSend.mockRejectedValue(new Error('notification service unavailable'));

    await expect(
      notifyCommitBeforeReplaceFailed('failed', 'Commit failed'),
    ).resolves.toBeUndefined();

    expect(mockSend).toHaveBeenCalledWith({ message: 'Commit failed', severity: 'error' });
    expect(mockLoggerWarn).toHaveBeenCalledWith(
      expect.stringContaining('notification service unavailable'),
    );
  });

  it('shows the editing-paused notice for a refusal during a sync', async () => {
    mockSend.mockResolvedValue(undefined);

    await notifyCommitBeforeReplaceFailed('refusedForSync', 'Commit failed');

    expect(mockSend).toHaveBeenCalledWith({
      message: '%webView_platformScripture_error_syncEditBlocked_2%',
      severity: 'warning',
    });
    expect(mockSend).not.toHaveBeenCalledWith({ message: 'Commit failed', severity: 'error' });
  });
});
