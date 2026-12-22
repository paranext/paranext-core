import type { Meta, StoryObj } from '@storybook/react-webpack5';
import { fn } from 'storybook/test';
import { SyncProgressStep } from './sync-progress.component';

const meta: Meta<typeof SyncProgressStep> = {
  title: 'First run/SyncProgressStep',
  component: SyncProgressStep,
  tags: ['autodocs'],
  args: {
    onNext: fn(),
    setCanProceed: fn(),
  },
};
export default meta;

type Story = StoryObj<typeof SyncProgressStep>;

/** The wizard's sync succeeded: the step says so and Finish is enabled at once. */
export const Complete: Story = {};
