import type { Meta, StoryObj } from '@storybook/react-webpack5';
import { Dialog } from 'platform-bible-react';
import { getLocalizedStrings } from '../../../../.storybook/localization.utils';
import {
  REPORT_DETAILS_CONSENT_STRING_KEYS,
  ReportDetailsConsentDialogContent,
} from './report-details-consent.component';

// Read from the shipped localization files rather than restated here, so a key the dialog adds can
// never show up in Storybook as a raw `%key%`.
const STRINGS = getLocalizedStrings([...REPORT_DETAILS_CONSENT_STRING_KEYS]);

const meta: Meta<typeof ReportDetailsConsentDialogContent> = {
  title: 'Advanced/ReportDetailsConsentDialogContent',
  component: ReportDetailsConsentDialogContent,
  tags: ['autodocs', 'test'],
  decorators: [
    (Story) => (
      <Dialog open modal={false}>
        <div className="tw:flex tw:w-[480px] tw:max-w-full tw:flex-col tw:gap-4 tw:rounded-xl tw:border tw:bg-popover tw:p-4 tw:shadow-xl">
          <Story />
        </div>
      </Dialog>
    ),
  ],
  args: {
    details: {
      registeredUser: 'Tim Example',
      email: 'tim@example.org',
      supporter: 'Example Supporter',
      computerName: 'TIM-LAPTOP',
      component: 'TPTS 1KI 1:11',
    },
    strings: STRINGS,
    // Storybook story — console.log is the intended demo handler
    // eslint-disable-next-line no-console
    onSubmit: (choice) => console.log('Submitted:', choice),
    // Storybook story — console.log is the intended demo handler
    // eslint-disable-next-line no-console
    onCancel: () => console.log('Cancelled'),
  },
};

export default meta;
type Story = StoryObj<typeof ReportDetailsConsentDialogContent>;

/**
 * A registered user with a project open. The reply choice offers the registration email, which an
 * address typed on an earlier form does not replace.
 */
export const RegisteredWithProject: Story = { args: { lastTypedEmail: 'tim.other@example.org' } };

/**
 * No registration: only the computer name, project and log files are listed, and the reply address
 * starts empty
 */
export const Unregistered: Story = {
  args: {
    details: { computerName: 'TIM-LAPTOP', component: 'TPTS 1KI 1:11' },
  },
};

/** No registration, but the user typed an address on an earlier form: it pre-fills the reply address */
export const UnregisteredWithRememberedAddress: Story = {
  args: {
    details: { computerName: 'TIM-LAPTOP', component: 'TPTS 1KI 1:11' },
    lastTypedEmail: 'tim@example.org',
  },
};

/** The area the user picked last time is pre-selected */
export const RememberedArea: Story = { args: { initialArea: 'SIL Africa' } };

/** A narrow, short window, as when zoomed in: the body scrolls and the buttons stay in view */
export const ZoomedNarrow: Story = {
  decorators: [
    // A flex column, as the app's modal dialog host is, so the body can shrink and scroll
    (Story) => (
      <div className="tw:flex tw:h-[320px] tw:min-h-0 tw:w-[300px] tw:flex-col tw:gap-4 tw:overflow-hidden">
        <Story />
      </div>
    ),
  ],
};
