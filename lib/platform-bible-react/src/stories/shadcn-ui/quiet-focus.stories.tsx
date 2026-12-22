import type { Meta, StoryObj } from '@storybook/react-vite';
import { ReactNode } from 'react';
import { expect, screen, userEvent, waitFor } from 'storybook/test';
import { Button } from '@/components/shadcn-ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/shadcn-ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/shadcn-ui/select';
import { QUIET_FOCUS_ATTRIBUTE } from '@/utils/focus.util';

const TRIGGER_LABEL = 'Trigger';
const ITEM_LABEL = 'Item';

/**
 * How the trigger of a closed menu is drawn: with its focus ring after a keyboard close, and
 * exactly as it is without focus after a pointer close.
 *
 * These stories cover the half jsdom cannot judge, `:focus-visible` and the styles the browser
 * computes. They catch the class strings on `Button` and `SelectTrigger` drifting from
 * `QUIET_FOCUS_ATTRIBUTE`.
 */
const meta: Meta = {
  title: 'Shadcn/Menu Close Focus',
  tags: ['!autodocs', 'test'],
};

export default meta;

function OutlineButtonMenu(): ReactNode {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">{TRIGGER_LABEL}</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>{ITEM_LABEL}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SelectMenu({ isInvalid = false }: { isInvalid?: boolean }): ReactNode {
  return (
    <Select>
      <SelectTrigger aria-label={TRIGGER_LABEL} aria-invalid={isInvalid}>
        <SelectValue placeholder="Pick one" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="item">{ITEM_LABEL}</SelectItem>
      </SelectContent>
    </Select>
  );
}

const getTrigger = () =>
  screen.queryByRole('combobox', { name: TRIGGER_LABEL }) ??
  screen.getByRole('button', { name: TRIGGER_LABEL });

/** The styles that draw focus, as the browser computes them once the trigger's transitions end */
async function getSettledFocusStyles() {
  const trigger = getTrigger();
  // A style change starts its transition when the next frame is drawn
  await new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  });
  await Promise.all(trigger.getAnimations().map((animation) => animation.finished));
  const { borderColor, boxShadow, outlineStyle } = getComputedStyle(trigger);
  return { borderColor, boxShadow, outlineStyle };
}

async function openAndClose(closeWith: 'pointer' | 'Escape') {
  await userEvent.click(getTrigger());
  const item = await waitFor(
    () =>
      screen.queryByRole('menuitem', { name: ITEM_LABEL }) ??
      screen.getByRole('option', { name: ITEM_LABEL }),
  );
  if (closeWith === 'pointer') await userEvent.click(item);
  else await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(getTrigger()).toHaveFocus());
}

async function expectUnfocusedLookAfterPointerClose() {
  const unfocusedStyles = await getSettledFocusStyles();

  await openAndClose('pointer');

  await expect(getTrigger()).toHaveAttribute(QUIET_FOCUS_ATTRIBUTE);
  await expect(await getSettledFocusStyles()).toEqual(unfocusedStyles);
}

async function expectRingAfterKeyboardClose() {
  const unfocusedStyles = await getSettledFocusStyles();

  await openAndClose('Escape');

  await expect(getTrigger().matches(':focus-visible')).toBe(true);
  const { borderColor, boxShadow } = await getSettledFocusStyles();
  await expect(boxShadow).toContain('0px 0px 0px 3px');
  await expect(borderColor).not.toBe(unfocusedStyles.borderColor);
}

export const ButtonAfterPointerClose: StoryObj = {
  render: () => <OutlineButtonMenu />,
  play: expectUnfocusedLookAfterPointerClose,
};

export const ButtonAfterKeyboardClose: StoryObj = {
  render: () => <OutlineButtonMenu />,
  play: expectRingAfterKeyboardClose,
};

export const SelectAfterPointerClose: StoryObj = {
  render: () => <SelectMenu />,
  play: expectUnfocusedLookAfterPointerClose,
};

export const SelectAfterKeyboardClose: StoryObj = {
  render: () => <SelectMenu />,
  play: expectRingAfterKeyboardClose,
};

/** An invalid control keeps its red border and ring, which are not focus styles */
export const InvalidSelectAfterPointerClose: StoryObj = {
  render: () => <SelectMenu isInvalid />,
  play: expectUnfocusedLookAfterPointerClose,
};
