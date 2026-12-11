import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Dialog } from 'platform-bible-react';
import { REPORT_DETAILS_CONSENT_DIALOG } from '@renderer/components/dialogs/report-details-consent.dialog';
import { ReportDetailsConsentDialogContent } from '@renderer/components/dialogs/report-details-consent.component';
import type { ReportDetailsForConsent } from '@renderer/components/dialogs/dialog-definition.model';
import englishStrings from '../../../../assets/localization/en.json';

// Real English strings, so assertions read what the user reads and a missing key fails.
const ENGLISH: { [key: string]: string } = englishStrings;

vi.mock('@renderer/hooks/papi-hooks', () => ({
  useLocalizedStrings: vi.fn((keys: string[]) => [
    Object.fromEntries(keys.map((key) => [key, ENGLISH[key] ?? key])),
    false,
  ]),
}));

// jsdom lacks these; the Select's popper and item focus need them.
const originalScrollIntoView = Element.prototype.scrollIntoView;
beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    vi.fn(() => ({ observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() })),
  );
  Element.prototype.scrollIntoView = vi.fn();
});
afterAll(() => {
  vi.unstubAllGlobals();
  Element.prototype.scrollIntoView = originalScrollIntoView;
});

const { Component: ReportDetailsConsentDialog } = REPORT_DETAILS_CONSENT_DIALOG;

const FULL_DETAILS: ReportDetailsForConsent = {
  registeredUser: 'Tim',
  email: 'tim@x.org',
  supporter: 'Acme Supporter',
  computerName: 'PC1',
  component: 'TPTS 1KI 1:11',
};
const UNREGISTERED_DETAILS: ReportDetailsForConsent = {
  computerName: 'PC1',
  component: 'TPTS 1KI 1:11',
};

const REPLY_REQUIRED = 'Choose how we can reply to you.';
const INVALID_EMAIL = 'Enter an email address like name@example.org.';

function renderDialog(
  initialArea?: string,
  details?: ReportDetailsForConsent,
  lastTypedEmail?: string,
) {
  const props = {
    isDialog: true as const,
    details: details ?? FULL_DETAILS,
    initialArea,
    lastTypedEmail,
    submitDialog: vi.fn(),
    cancelDialog: vi.fn(),
    rejectDialog: vi.fn(),
  };
  render(
    <Dialog open modal={false}>
      <ReportDetailsConsentDialog {...props} />
    </Dialog>,
  );
  return props;
}

function replyGroup() {
  return screen.getByRole('radiogroup', { name: 'How can we reply to you?' });
}

function emailInput() {
  return screen.getByRole('textbox', { name: 'Email address' });
}

function chooseNoReply() {
  fireEvent.click(screen.getByRole('radio', { name: "Don't reply to me" }));
}

describe('ReportDetailsConsentDialog', () => {
  it('lists each provided value except the email', () => {
    renderDialog();
    expect(screen.getByText('Tim')).toBeInTheDocument();
    expect(screen.getByText('Acme Supporter')).toBeInTheDocument();
    expect(screen.getByText('PC1')).toBeInTheDocument();
    expect(screen.getByText('TPTS 1KI 1:11')).toBeInTheDocument();
    expect(screen.getByText('Log files (main.log, main.old-1.log)')).toBeInTheDocument();
  });

  it('has no Email row: the registration email is only in the reply choice', () => {
    renderDialog();
    expect(screen.queryByText('Email')).not.toBeInTheDocument();
    expect(screen.queryByText('tim@x.org')).not.toBeInTheDocument();
    expect(emailInput()).toHaveValue('tim@x.org');
  });

  it('unregistered: hides name and supporter rows', () => {
    renderDialog(undefined, UNREGISTERED_DETAILS);
    expect(screen.queryByText('Name')).not.toBeInTheDocument();
    expect(screen.queryByText('Supporter')).not.toBeInTheDocument();
    expect(screen.getByText('PC1')).toBeInTheDocument();
    expect(screen.getByText('TPTS 1KI 1:11')).toBeInTheDocument();
    expect(screen.getByText('Log files (main.log, main.old-1.log)')).toBeInTheDocument();
  });

  it('shows the always-sent, typed-email and privacy lines', () => {
    renderDialog();
    expect(screen.getByText(ENGLISH['%reportDetailsDialog_alwaysSent%'])).toBeInTheDocument();
    expect(screen.getByText(ENGLISH['%reportDetailsDialog_typedEmail%'])).toBeInTheDocument();
    expect(screen.getByText(ENGLISH['%reportDetailsDialog_privacy%'])).toBeInTheDocument();
  });

  it('has exactly one dialog title and description', () => {
    renderDialog();
    expect(screen.getAllByRole('heading')).toHaveLength(1);
    expect(screen.getByRole('heading')).toHaveTextContent('Add your details to this report?');
    const ids = Array.from(document.querySelectorAll('[id]')).map((el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(document.querySelectorAll('[data-slot="dialog-description"]')).toHaveLength(1);
  });

  it('is declared with its own title and description', () => {
    expect(REPORT_DETAILS_CONSENT_DIALOG.providesOwnTitle).toBe(true);
    expect(REPORT_DETAILS_CONSENT_DIALOG.providesOwnDescription).toBe(true);
    expect(REPORT_DETAILS_CONSENT_DIALOG.dialogRole).toBe('dialog');
    expect(REPORT_DETAILS_CONSENT_DIALOG.tabType).toBe('platform.reportDetailsConsent');
  });

  it('orders buttons Cancel, Continue without, Include', () => {
    renderDialog();
    const names = screen.getAllByRole('button').map((button) => button.textContent);
    expect(names.slice(-3)).toEqual(['Cancel', 'Continue without details', 'Include details']);
  });

  it('Include submits { includePersonalDetails: true, area }', () => {
    const props = renderDialog('SIL Africa');
    chooseNoReply();
    fireEvent.click(screen.getByRole('button', { name: 'Include details' }));
    expect(props.submitDialog).toHaveBeenCalledWith({
      includePersonalDetails: true,
      area: 'SIL Africa',
    });
    expect(props.cancelDialog).not.toHaveBeenCalled();
  });

  it('Continue without submits { includePersonalDetails: false, area }', () => {
    const props = renderDialog('UBS Africa');
    chooseNoReply();
    fireEvent.click(screen.getByRole('button', { name: 'Continue without details' }));
    expect(props.submitDialog).toHaveBeenCalledWith({
      includePersonalDetails: false,
      area: 'UBS Africa',
    });
  });

  it('Cancel calls cancelDialog only, with no reply chosen', () => {
    const props = renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(props.cancelDialog).toHaveBeenCalledTimes(1);
    expect(props.submitDialog).not.toHaveBeenCalled();
    expect(screen.queryByText(REPLY_REQUIRED)).not.toBeInTheDocument();
  });

  it('pre-selects initialArea', () => {
    renderDialog('SIL Pacific');
    expect(screen.getByRole('combobox')).toHaveTextContent('SIL Pacific');
  });

  it('no initialArea → area undefined', () => {
    const props = renderDialog();
    expect(screen.getByRole('combobox')).toHaveTextContent('Choose an area…');
    chooseNoReply();
    fireEvent.click(screen.getByRole('button', { name: 'Include details' }));
    expect(props.submitDialog).toHaveBeenCalledWith({
      includePersonalDetails: true,
      area: undefined,
    });
  });

  it('shows Other in the user language but submits the fixed value Other', () => {
    const onSubmit = vi.fn();
    render(
      <Dialog open modal={false}>
        <ReportDetailsConsentDialogContent
          details={FULL_DETAILS}
          initialArea="Other"
          strings={{
            '%reportDetailsDialog_area_other%': 'Otro',
            '%reportDetailsDialog_reply_none%': 'No me respondan',
            '%reportDetailsDialog_include%': 'Incluir datos',
          }}
          onSubmit={onSubmit}
          onCancel={vi.fn()}
        />
      </Dialog>,
    );
    expect(screen.getByRole('combobox')).toHaveTextContent('Otro');
    fireEvent.click(screen.getByRole('radio', { name: 'No me respondan' }));
    fireEvent.click(screen.getByRole('button', { name: 'Incluir datos' }));
    expect(onSubmit).toHaveBeenCalledWith({ includePersonalDetails: true, area: 'Other' });
  });

  it('shows every area in the user language but submits its fixed English value', () => {
    const onSubmit = vi.fn();
    render(
      <Dialog open modal={false}>
        <ReportDetailsConsentDialogContent
          details={FULL_DETAILS}
          initialArea="UBS Europe Middle-East"
          strings={{
            '%reportDetailsDialog_area_ubsEuropeMiddleEast%': 'UBS Europa y Oriente Medio',
            '%reportDetailsDialog_reply_none%': 'No me respondan',
            '%reportDetailsDialog_include%': 'Incluir datos',
          }}
          onSubmit={onSubmit}
          onCancel={vi.fn()}
        />
      </Dialog>,
    );
    expect(screen.getByRole('combobox')).toHaveTextContent('UBS Europa y Oriente Medio');
    fireEvent.click(screen.getByRole('radio', { name: 'No me respondan' }));
    fireEvent.click(screen.getByRole('button', { name: 'Incluir datos' }));
    expect(onSubmit).toHaveBeenCalledWith({
      includePersonalDetails: true,
      area: 'UBS Europe Middle-East',
    });
  });

  it('ignores an initialArea that is not a known area', () => {
    const props = renderDialog('Bogus');
    chooseNoReply();
    fireEvent.click(screen.getByRole('button', { name: 'Include details' }));
    expect(props.submitDialog).toHaveBeenCalledWith({
      includePersonalDetails: true,
      area: undefined,
    });
  });

  describe('reply choice', () => {
    it('nothing is pre-selected', () => {
      renderDialog();
      const radios = screen.getAllByRole('radio');
      expect(radios).toHaveLength(2);
      radios.forEach((radio) => expect(radio).not.toBeChecked());
      expect(replyGroup()).not.toHaveAttribute('aria-invalid', 'true');
      expect(screen.queryByText(REPLY_REQUIRED)).not.toBeInTheDocument();
    });

    it.each(['Include details', 'Continue without details'])(
      '%s with no choice: does not submit, shows and announces the error, focuses the group',
      (buttonName) => {
        const props = renderDialog();
        const button = screen.getByRole('button', { name: buttonName });
        expect(button).toBeEnabled();

        fireEvent.click(button);

        expect(props.submitDialog).not.toHaveBeenCalled();
        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent(REPLY_REQUIRED);
        const group = replyGroup();
        expect(group).toHaveAttribute('aria-invalid', 'true');
        expect(group.getAttribute('aria-describedby')?.split(' ')).toContain(alert.id);
        expect(group.contains(document.activeElement)).toBe(true);
      },
    );

    it('the error clears once a choice is made', () => {
      renderDialog();
      fireEvent.click(screen.getByRole('button', { name: 'Include details' }));
      expect(screen.getByText(REPLY_REQUIRED)).toBeInTheDocument();

      chooseNoReply();

      expect(screen.queryByText(REPLY_REQUIRED)).not.toBeInTheDocument();
      expect(replyGroup()).not.toHaveAttribute('aria-invalid', 'true');
    });

    it('registered: "Your registration email", pre-filled with the registration email', () => {
      renderDialog(undefined, FULL_DETAILS, 'typed@example.org');
      expect(screen.getByRole('radio', { name: 'Your registration email' })).toBeInTheDocument();
      expect(screen.queryByRole('radio', { name: 'Reply to this email' })).not.toBeInTheDocument();
      expect(emailInput()).toHaveValue('tim@x.org');
    });

    it('unregistered: "Reply to this email", pre-filled with the last typed address', () => {
      renderDialog(undefined, UNREGISTERED_DETAILS, 'typed@example.org');
      expect(screen.getByRole('radio', { name: 'Reply to this email' })).toBeInTheDocument();
      expect(
        screen.queryByRole('radio', { name: 'Your registration email' }),
      ).not.toBeInTheDocument();
      expect(emailInput()).toHaveValue('typed@example.org');
    });

    it('registered: the option names the registration email only while the input holds it', () => {
      renderDialog();
      const emailOption = screen.getByRole('radio', { name: 'Your registration email' });

      fireEvent.change(emailInput(), { target: { value: 'tim@y.org' } });
      expect(emailOption).toHaveAccessibleName('Reply to this email');

      fireEvent.change(emailInput(), { target: { value: ' tim@x.org ' } });
      expect(emailOption).toHaveAccessibleName('Your registration email');
    });

    it('unregistered with no remembered address: the input is empty', () => {
      renderDialog(undefined, UNREGISTERED_DETAILS);
      expect(emailInput()).toHaveValue('');
    });

    it('typing in the address selects the email option', () => {
      renderDialog();
      const emailOption = screen.getByRole('radio', { name: 'Your registration email' });
      expect(emailOption).not.toBeChecked();

      fireEvent.change(emailInput(), { target: { value: 'tim@y.org' } });

      expect(emailOption).toBeChecked();
    });

    it('clicking into the address selects the email option', () => {
      renderDialog(undefined, UNREGISTERED_DETAILS);
      const emailOption = screen.getByRole('radio', { name: 'Reply to this email' });

      fireEvent.pointerDown(emailInput());

      expect(emailOption).toBeChecked();
    });

    it('tabbing through the address does not choose it', () => {
      const props = renderDialog();
      const emailOption = screen.getByRole('radio', { name: 'Your registration email' });

      fireEvent.focus(emailInput());
      fireEvent.click(screen.getByRole('button', { name: 'Include details' }));

      expect(emailOption).not.toBeChecked();
      expect(props.submitDialog).not.toHaveBeenCalled();
    });

    it('the chosen registration email is submitted as replyEmail, with or without details', () => {
      const props = renderDialog('SIL Asia');
      fireEvent.click(screen.getByRole('radio', { name: 'Your registration email' }));
      fireEvent.click(screen.getByRole('button', { name: 'Continue without details' }));
      expect(props.submitDialog).toHaveBeenCalledWith({
        includePersonalDetails: false,
        area: 'SIL Asia',
        replyEmail: 'tim@x.org',
      });
    });

    it('an edited address is submitted trimmed', () => {
      const props = renderDialog();
      fireEvent.change(emailInput(), { target: { value: '  new@example.org ' } });
      fireEvent.click(screen.getByRole('button', { name: 'Include details' }));
      expect(props.submitDialog).toHaveBeenCalledWith({
        includePersonalDetails: true,
        area: undefined,
        replyEmail: 'new@example.org',
      });
    });

    it('an invalid address blocks submitting and says why on the input', () => {
      const props = renderDialog();
      fireEvent.change(emailInput(), { target: { value: 'tim at x.org' } });
      fireEvent.click(screen.getByRole('button', { name: 'Include details' }));

      expect(props.submitDialog).not.toHaveBeenCalled();
      const message = screen.getByText(INVALID_EMAIL);
      expect(emailInput()).toHaveAttribute('aria-invalid', 'true');
      expect(emailInput().getAttribute('aria-describedby')?.split(' ')).toContain(message.id);
      expect(emailInput()).toHaveFocus();

      fireEvent.change(emailInput(), { target: { value: 'tim@x.org' } });
      expect(screen.queryByText(INVALID_EMAIL)).not.toBeInTheDocument();
      expect(emailInput()).not.toHaveAttribute('aria-invalid', 'true');
      fireEvent.click(screen.getByRole('button', { name: 'Include details' }));
      expect(props.submitDialog).toHaveBeenCalledWith({
        includePersonalDetails: true,
        area: undefined,
        replyEmail: 'tim@x.org',
      });
    });

    it('an empty address with the email option chosen is invalid', () => {
      const props = renderDialog(undefined, UNREGISTERED_DETAILS);
      fireEvent.click(screen.getByRole('radio', { name: 'Reply to this email' }));
      fireEvent.click(screen.getByRole('button', { name: 'Continue without details' }));
      expect(props.submitDialog).not.toHaveBeenCalled();
      expect(screen.getByText(INVALID_EMAIL)).toBeInTheDocument();
    });

    it('"Don\'t reply to me" submits no replyEmail, whatever the input holds', () => {
      const props = renderDialog();
      fireEvent.change(emailInput(), { target: { value: 'not an address' } });
      chooseNoReply();
      fireEvent.click(screen.getByRole('button', { name: 'Include details' }));
      expect(props.submitDialog).toHaveBeenCalledTimes(1);
      expect(props.submitDialog.mock.calls[0][0]).not.toHaveProperty('replyEmail');
    });
  });
});
