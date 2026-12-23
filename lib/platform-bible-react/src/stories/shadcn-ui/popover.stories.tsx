import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Button } from '@/components/shadcn-ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/shadcn-ui/popover';

const meta: Meta<typeof Popover> = {
  title: 'Shadcn/Popover',
  component: Popover,
  tags: ['autodocs'],
};

export default meta;

type Story = StoryObj<typeof Popover>;

const LONG_CONTENT = Array.from({ length: 30 }, (_, index) => `Line ${index + 1}`);

export const Default: Story = {
  render: () => (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">Open popover</Button>
      </PopoverTrigger>
      <PopoverContent>
        <p className="tw:font-medium">Popover</p>
        <p>Short content fits without scrolling.</p>
      </PopoverContent>
    </Popover>
  ),
  parameters: {
    docs: {
      description: {
        story: 'A basic popover whose content fits in the space available.',
      },
    },
  },
};

export const CappedHeightInAShortPane: Story = {
  render: () => (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">Open long popover</Button>
      </PopoverTrigger>
      <PopoverContent collisionPadding={8}>
        {LONG_CONTENT.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </PopoverContent>
    </Popover>
  ),
  // The popover portals to `document.body`, so Radix measures collisions against the viewport;
  // only a short viewport makes it flip above a trigger pinned to the bottom.
  globals: { viewport: { value: 'shortWebView' } },
  decorators: [
    (Story) => (
      <div className="tw:flex tw:h-screen tw:w-full tw:flex-col tw:justify-end tw:p-2">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement, userEvent, step }) => {
    const body = within(canvasElement.ownerDocument.body);

    await step(
      'Open the popover from a trigger pinned to the bottom of a short viewport',
      async () => {
        await userEvent.click(body.getByRole('button', { name: 'Open long popover' }));
      },
    );

    await step('The content stays on screen and scrolls what does not fit', async () => {
      const firstLine = await body.findByText('Line 1');
      const content = firstLine.closest('[data-slot="popover-content"]');
      if (!(content instanceof HTMLElement)) throw new Error('Popover content did not render');

      await expect(content.getBoundingClientRect().top).toBeGreaterThanOrEqual(0);
      await expect(content.scrollHeight).toBeGreaterThan(content.clientHeight);
      await expect(content.scrollWidth).toBe(content.clientWidth);
    });
  },
  parameters: {
    docs: {
      description: {
        story:
          '`PopoverContent` caps its height to the space Radix has on whichever side it lands and ' +
          'scrolls whatever does not fit, so content taller than a short pane stays reachable ' +
          'instead of running off the top of the window or web view.',
      },
    },
  },
};

export const OptingOutOfTheCap: Story = {
  render: () => (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">Open uncapped popover</Button>
      </PopoverTrigger>
      <PopoverContent className="tw:max-h-[none] tw:overflow-visible tw:p-0">
        <div className="tw:max-h-48 tw:overflow-y-auto tw:p-2.5">
          {LONG_CONTENT.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  ),
  parameters: {
    docs: {
      description: {
        story:
          'A popover that draws outside its box (for example a `Popover.Arrow`) opts out with ' +
          '`tw:max-h-[none] tw:overflow-visible` and scrolls an inner wrapper instead. Use the ' +
          'bracketed `max-h-[none]`: `cn` does not treat the unbracketed `max-h-none` as ' +
          'replacing the default cap, so both classes would remain.',
      },
    },
  },
};
