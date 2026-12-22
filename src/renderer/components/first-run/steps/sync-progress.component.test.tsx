import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getNetworkEvent } from '@shared/services/network.service';
import { SyncProgressStep } from './sync-progress.component';

vi.mock('@shared/services/network.service', () => ({
  getNetworkEvent: vi.fn(() => () => () => {}),
}));

vi.mock('@renderer/hooks/papi-hooks', () => ({
  useLocalizedStrings: vi.fn((keys: string[]) => {
    const strings: Record<string, string> = {
      '%firstRun_step_syncProgress_complete_heading%': 'Sync complete',
      '%firstRun_step_syncProgress_complete_body%': 'Your projects are ready.',
    };
    const result: Record<string, string> = {};
    keys.forEach((k) => {
      result[k] = strings[k] ?? k;
    });
    return [result, false];
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('SyncProgressStep', () => {
  it('enables Finish on mount without waiting', () => {
    vi.useFakeTimers();
    const setCanProceed = vi.fn();
    render(<SyncProgressStep onNext={vi.fn()} setCanProceed={setCanProceed} />);
    expect(setCanProceed).toHaveBeenCalledWith(true);
    expect(setCanProceed).not.toHaveBeenCalledWith(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('announces "Sync complete" and "Your projects are ready" in a status region', () => {
    render(<SyncProgressStep onNext={vi.fn()} />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Sync complete');
    expect(status).toHaveTextContent('Your projects are ready.');
  });

  // Screen readers announce changes to a live region, not the content it is inserted with.
  it('fills the status region after it is in the document, so the completion is announced', async () => {
    const records: MutationRecord[] = [];
    const observer = new MutationObserver((batch) => records.push(...batch));
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    render(<SyncProgressStep onNext={vi.fn()} />);
    await Promise.resolve();
    records.push(...observer.takeRecords());
    observer.disconnect();

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Sync complete');
    const changedInsideStatus = records.some(
      (record) => record.target !== status.parentNode && status.contains(record.target),
    );
    expect(changedInsideStatus).toBe(true);
  });

  it('shows no progress indicator', () => {
    render(<SyncProgressStep onNext={vi.fn()} />);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('does not subscribe to Send/Receive events', () => {
    render(<SyncProgressStep onNext={vi.fn()} />);
    expect(vi.mocked(getNetworkEvent)).not.toHaveBeenCalled();
  });
});
