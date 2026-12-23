import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import * as commandService from '@shared/services/command.service';
import { SyncConsentStep } from './sync-consent-step.component';

vi.mock('@renderer/services/first-run-store', () => ({
  isDemoMode: vi.fn(() => false),
}));

vi.mock('@shared/services/command.service', () => ({
  sendCommand: vi.fn(() => Promise.resolve()),
}));

vi.mock('@renderer/hooks/papi-hooks', () => ({
  useLocalizedStrings: vi.fn((keys: string[]) => {
    const strings: Record<string, string> = {
      '%firstRun_step_syncConsent_heading%': 'Sync your projects',
      '%firstRun_step_syncConsent_body%':
        'When working on shared projects, syncing updates your local copy and shares your changes with others.',
      '%firstRun_button_sync%': 'Sync',
      '%firstRun_button_dontSyncYet%': "Don't sync yet",
      '%firstRun_button_back%': 'Back',
      '%firstRun_step_syncProgress_heading%': 'Syncing your projects.',
      '%firstRun_step_syncConsent_internetBlocked%': 'Internet access is disabled, translated',
      '%firstRun_step_syncConsent_syncFailed%': 'Sync didn’t finish, translated',
      '%firstRun_step_syncConsent_untilFirstSync%':
        'This step will show when you start the app until a sync succeeds.',
    };
    const result: Record<string, string> = {};
    keys.forEach((k) => {
      result[k] = strings[k] ?? k;
    });
    return [result, false];
  }),
}));

function makeOnSync(impl: () => Promise<void> = () => Promise.resolve()) {
  return vi.fn(impl);
}

const mockSendCommand = vi.mocked(commandService.sendCommand);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('SyncConsentStep', () => {
  it('renders the sync consent heading', () => {
    render(<SyncConsentStep onNext={vi.fn()} onSync={makeOnSync()} />);
    expect(screen.getByRole('heading')).toHaveTextContent('Sync your projects');
  });

  it('renders the sync consent body', () => {
    render(<SyncConsentStep onNext={vi.fn()} onSync={makeOnSync()} />);
    expect(screen.getByText(/shared projects/i)).toBeInTheDocument();
  });

  it('tells the user the step returns on startup while a first sync is required', () => {
    render(<SyncConsentStep onNext={vi.fn()} onSync={makeOnSync()} firstSyncRequired />);
    expect(screen.getByText(/until a sync succeeds/i)).toBeInTheDocument();
  });

  it('omits the startup line when no first sync is required', () => {
    render(<SyncConsentStep onNext={vi.fn()} onSync={makeOnSync()} />);
    expect(screen.queryByText(/until a sync succeeds/i)).not.toBeInTheDocument();
  });

  it('calls setCanDeclineSync(true) on mount so the shell supplies the decline action', async () => {
    const setCanDeclineSync = vi.fn();
    render(
      <SyncConsentStep
        onNext={vi.fn()}
        setCanDeclineSync={setCanDeclineSync}
        onSync={makeOnSync()}
      />,
    );
    await waitFor(() => expect(setCanDeclineSync).toHaveBeenCalledWith(true));
  });

  it('calls setCanProceed(undefined) on mount to hide the shell Next button', async () => {
    const setCanProceed = vi.fn();
    render(
      <SyncConsentStep onNext={vi.fn()} setCanProceed={setCanProceed} onSync={makeOnSync()} />,
    );
    await waitFor(() => expect(setCanProceed).toHaveBeenCalledWith(undefined));
  });

  it('calls setManagesOwnFooter(true) on mount so the shell does not render a second footer', () => {
    const setManagesOwnFooter = vi.fn();
    render(
      <SyncConsentStep
        onNext={vi.fn()}
        setManagesOwnFooter={setManagesOwnFooter}
        onSync={makeOnSync()}
      />,
    );
    expect(setManagesOwnFooter).toHaveBeenCalledWith(true);
  });

  it('offers "Don\'t sync yet" beside "Sync" once the shell supplies the decline action', async () => {
    const onDeclineSync = vi.fn();
    render(
      <SyncConsentStep onNext={vi.fn()} onDeclineSync={onDeclineSync} onSync={makeOnSync()} />,
    );

    expect(screen.getByRole('button', { name: /^sync$/i })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /don't sync yet/i }));

    expect(onDeclineSync).toHaveBeenCalledOnce();
  });

  it('renders no decline or Back button until the shell supplies those actions', () => {
    render(<SyncConsentStep onNext={vi.fn()} onSync={makeOnSync()} />);
    expect(screen.getByRole('button', { name: /^sync$/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /don't sync yet/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /back/i })).not.toBeInTheDocument();
  });

  it('disables every footer action while the shell is busy finishing the wizard', () => {
    render(
      <SyncConsentStep
        onNext={vi.fn()}
        onBack={vi.fn()}
        onDeclineSync={vi.fn()}
        isBusy
        onSync={makeOnSync()}
      />,
    );
    expect(screen.getByRole('button', { name: /back/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /don't sync yet/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^sync$/i })).toBeDisabled();
  });

  it('withdraws "Don\'t sync yet" and announces the sync while it is in flight', async () => {
    render(
      <SyncConsentStep
        onNext={vi.fn()}
        onDeclineSync={vi.fn()}
        onSync={makeOnSync(() => new Promise(() => {}))}
      />,
    );
    expect(screen.queryByText('Syncing your projects.')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^sync$/i }));

    expect(screen.queryByRole('button', { name: /don't sync yet/i })).not.toBeInTheDocument();
    expect(await screen.findByText('Syncing your projects.')).toHaveAttribute(
      'aria-live',
      'polite',
    );
  });

  it('calls setCanDeclineSync(false) when sync starts to withdraw the decline while in flight', async () => {
    const setCanDeclineSync = vi.fn();
    render(
      <SyncConsentStep
        onNext={vi.fn()}
        setCanDeclineSync={setCanDeclineSync}
        onSync={makeOnSync(() => new Promise(() => {}))}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /^sync$/i }));
    expect(setCanDeclineSync).toHaveBeenCalledWith(false);
  });

  it('calls setCanDeclineSync(true) when sync throws so the user can still decline after a failed sync', async () => {
    const setCanDeclineSync = vi.fn();
    render(
      <SyncConsentStep
        onNext={vi.fn()}
        setCanDeclineSync={setCanDeclineSync}
        onSync={makeOnSync(() => Promise.reject(new Error('network error')))}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /^sync$/i }));
    await screen.findByText(/network error/i);
    expect(setCanDeclineSync).toHaveBeenLastCalledWith(true);
  });

  it('"Sync" button calls onSync then onNext', async () => {
    const onSync = makeOnSync();
    const onNext = vi.fn();
    render(<SyncConsentStep onNext={onNext} onSync={onSync} />);
    await userEvent.click(screen.getByRole('button', { name: /^sync$/i }));
    expect(onSync).toHaveBeenCalledOnce();
    expect(onNext).toHaveBeenCalledOnce();
  });

  it('shows a spinner and disables "Sync" while syncing', async () => {
    const onSync = makeOnSync(() => new Promise(() => {}));
    render(<SyncConsentStep onNext={vi.fn()} onSync={onSync} />);
    await userEvent.click(screen.getByRole('button', { name: /^sync$/i }));
    await waitFor(() => expect(screen.getByRole('button', { name: /^sync$/i })).toBeDisabled());
  });

  it('shows an error and re-enables "Sync" when onSync throws', async () => {
    const onSync = makeOnSync(() => Promise.reject(new Error('network error')));
    render(<SyncConsentStep onNext={vi.fn()} onSync={onSync} />);
    await userEvent.click(screen.getByRole('button', { name: /^sync$/i }));
    expect(await screen.findByText(/network error/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^sync$/i })).not.toBeDisabled();
  });

  it('shows the sync-failed guidance as the alert title with the raw error beneath it', async () => {
    const onSync = makeOnSync(() => Promise.reject(new Error('network error')));
    render(<SyncConsentStep onNext={vi.fn()} onSync={onSync} />);
    await userEvent.click(screen.getByRole('button', { name: /^sync$/i }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Sync didn’t finish, translated');
    expect(alert).toHaveTextContent('network error');
  });

  it('shows the sync-failed guidance for a rejection that is not an Error', async () => {
    const onSync = vi.fn().mockRejectedValueOnce('boom');
    render(<SyncConsentStep onNext={vi.fn()} onSync={onSync} />);
    await userEvent.click(screen.getByRole('button', { name: /^sync$/i }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Sync didn’t finish, translated');
    expect(alert).toHaveTextContent('boom');
  });

  it('clears the guidance and advances when a retry succeeds', async () => {
    const onNext = vi.fn();
    const onSync = vi
      .fn()
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValueOnce(undefined);
    render(<SyncConsentStep onNext={onNext} onSync={onSync} />);
    await userEvent.click(screen.getByRole('button', { name: /^sync$/i }));
    await screen.findByRole('alert');
    await userEvent.click(screen.getByRole('button', { name: /^sync$/i }));
    await waitFor(() => expect(onNext).toHaveBeenCalledOnce());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  // Positive control for the first-run sync consent gate: the sync the user explicitly clicks here
  // is the ONE sync allowed before consent is recorded, so exercise the component's real default
  // sync path (no injected `onSync`). Without this, an over-correction that stopped the wizard's own
  // sync from firing would leave every other test in this file green.
  it('"Sync" button sends the real sync command when onSync is not injected', async () => {
    const onNext = vi.fn();
    render(<SyncConsentStep onNext={onNext} />);

    await userEvent.click(screen.getByRole('button', { name: /^sync$/i }));

    expect(mockSendCommand).toHaveBeenCalledWith(
      'paratextBibleSendReceive.syncProjects',
      undefined,
    );
    await waitFor(() => expect(onNext).toHaveBeenCalledOnce());
  });

  // The internet setting's refusal ends in a machine-readable sentinel that is not for the user.
  it('shows the localized internet-disabled message, not the raw error, when the internet setting refuses sync', async () => {
    const onSync = makeOnSync(() =>
      Promise.reject(
        new Error('Internet access is disabled, from the backend (INTERNET_SERVICES_BLOCKED)'),
      ),
    );
    const setCanDeclineSync = vi.fn();
    render(
      <SyncConsentStep onNext={vi.fn()} setCanDeclineSync={setCanDeclineSync} onSync={onSync} />,
    );
    await userEvent.click(screen.getByRole('button', { name: /^sync$/i }));

    expect(await screen.findByText('Internet access is disabled, translated')).toBeInTheDocument();
    expect(screen.queryByText(/INTERNET_SERVICES_BLOCKED/)).not.toBeInTheDocument();
    expect(screen.queryByText('Sync didn’t finish, translated')).not.toBeInTheDocument();
    // "Don't sync yet" stays available so the user can finish setup and change the setting afterward.
    expect(setCanDeclineSync).toHaveBeenLastCalledWith(true);
  });

  it('does not call onNext when onSync throws', async () => {
    const onNext = vi.fn();
    render(
      <SyncConsentStep
        onNext={onNext}
        onSync={makeOnSync(() => Promise.reject(new Error('fail')))}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /^sync$/i }));
    await screen.findByText(/fail/i);
    expect(onNext).not.toHaveBeenCalled();
  });

  it('syncs through the backend with the progress toast kept when no onSync is injected', async () => {
    // The first-run wizard covers the toolbar sync indicator for this whole sync, so the dotnet
    // progress toast is its visible progress and must not be suppressed.
    const onNext = vi.fn();
    render(<SyncConsentStep onNext={onNext} />);

    await userEvent.click(screen.getByRole('button', { name: 'Sync' }));

    await waitFor(() => expect(onNext).toHaveBeenCalled());
    expect(mockSendCommand).toHaveBeenCalledWith(
      'paratextBibleSendReceive.syncProjects',
      undefined,
    );
  });
});
