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
  title: 'Shadcn/Quiet Focus Return',
  tags: ['!autodocs', 'test'],
};

export default meta;

function OutlineButtonMenu({ className }: { className?: string }): ReactNode {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className={className}>
          {TRIGGER_LABEL}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>{ITEM_LABEL}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SelectMenu({
  isInvalid = false,
  className,
}: {
  isInvalid?: boolean;
  className?: string;
}): ReactNode {
  return (
    <Select>
      <SelectTrigger aria-label={TRIGGER_LABEL} aria-invalid={isInvalid} className={className}>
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

const PLAIN_LABEL = 'Plain';
const OVERRIDDEN_LABEL = 'Overridden';

/**
 * A caller restyles the focus ring and border with the same quiet variant `Button` uses, as its
 * TSDoc says to
 */
export const CallerFocusOverride: StoryObj = {
  render: () => (
    <>
      <Button variant="outline">{PLAIN_LABEL}</Button>
      <Button
        variant="outline"
        className="tw:not-[:where([data-quiet-focus])]:focus-visible:ring-0 tw:not-[:where([data-quiet-focus])]:focus-visible:border-transparent"
      >
        {OVERRIDDEN_LABEL}
      </Button>
    </>
  ),
  play: async () => {
    const settledStyles = async (label: string) => {
      const button = screen.getByRole('button', { name: label });
      await new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      });
      await Promise.all(button.getAnimations().map((animation) => animation.finished));
      return getComputedStyle(button);
    };

    await userEvent.tab();
    await expect(screen.getByRole('button', { name: PLAIN_LABEL })).toHaveFocus();
    // Control: without an override, keyboard focus draws the library's 3px ring
    await expect((await settledStyles(PLAIN_LABEL)).boxShadow).toContain('0px 0px 0px 3px');

    await userEvent.tab();
    const overridden = screen.getByRole('button', { name: OVERRIDDEN_LABEL });
    await expect(overridden).toHaveFocus();
    await expect(overridden.matches(':focus-visible')).toBe(true);
    const { boxShadow, borderTopColor } = await settledStyles(OVERRIDDEN_LABEL);
    await expect(boxShadow).not.toContain('0px 0px 0px 3px');
    await expect(borderTopColor).toBe('rgba(0, 0, 0, 0)');
  },
};

/** An invalid control keeps its red border and ring, which are not focus styles */
export const InvalidSelectAfterPointerClose: StoryObj = {
  render: () => <SelectMenu isInvalid />,
  play: expectUnfocusedLookAfterPointerClose,
};

/** Paints its children in the dark theme, which the `tw:dark:` variant reads from an ancestor */
function Dark({ children }: { children: ReactNode }): ReactNode {
  return (
    <div className="dark">
      {children}
      <RingProbe />
    </div>
  );
}

const RING_PROBE_ID = 'ring-probe';

/** An element whose border is `--ring`, to read the color the focus border should resolve to */
function RingProbe(): ReactNode {
  return <span data-testid={RING_PROBE_ID} style={{ borderColor: 'var(--ring)' }} />;
}

/** The `--ring` color as the browser computes it where the trigger is drawn */
const getRingColor = () => getComputedStyle(screen.getByTestId(RING_PROBE_ID)).borderColor;

async function expectRingColoredBorderAfterKeyboardClose() {
  await expectRingAfterKeyboardClose();
  await expect((await getSettledFocusStyles()).borderColor).toBe(getRingColor());
}

/** Keyboard focus on an invalid control changes nothing: its red border and ring stay on top */
async function expectInvalidLookUnderKeyboardFocus() {
  const unfocusedStyles = await getSettledFocusStyles();

  await userEvent.tab();

  await expect(getTrigger()).toHaveFocus();
  await expect(getTrigger().matches(':focus-visible')).toBe(true);
  await expect(await getSettledFocusStyles()).toEqual(unfocusedStyles);
}

/**
 * The plain border utilities as a stylesheet loaded after this library's emits them again. The
 * renderer and extensions build their own Tailwind CSS, which repeats any utility their code uses
 * in a later `@layer utilities`, so a focus style that beats these only by coming later in the
 * source loses in the app.
 */
const HOST_UTILITIES_CSS = `@layer utilities {
  .tw\\:border-border { border-color: var(--border); }
  .tw\\:border-input { border-color: var(--input); }
  .tw\\:border-transparent { border-color: transparent; }
  .tw\\:dark\\:border-input { &:is(.dark *) { border-color: var(--input); } }
}`;

/** Runs a play function with {@link HOST_UTILITIES_CSS} loaded after the library's stylesheet */
function withHostUtilities(play: () => Promise<void>) {
  return async () => {
    const style = document.createElement('style');
    style.textContent = HOST_UTILITIES_CSS;
    document.head.append(style);
    try {
      // Control: the browser parsed the injected rules
      await expect(style.sheet?.cssRules.length).toBe(1);
      await play();
    } finally {
      style.remove();
    }
  };
}

export const DarkButtonAfterPointerClose: StoryObj = {
  render: () => (
    <Dark>
      <OutlineButtonMenu />
    </Dark>
  ),
  play: expectUnfocusedLookAfterPointerClose,
};

/** In the dark theme the outline variant's own border must not hide the focus border */
export const DarkButtonAfterKeyboardClose: StoryObj = {
  render: () => (
    <Dark>
      <OutlineButtonMenu />
    </Dark>
  ),
  play: expectRingColoredBorderAfterKeyboardClose,
};

export const DarkSelectAfterPointerClose: StoryObj = {
  render: () => (
    <Dark>
      <SelectMenu />
    </Dark>
  ),
  play: expectUnfocusedLookAfterPointerClose,
};

export const DarkSelectAfterKeyboardClose: StoryObj = {
  render: () => (
    <Dark>
      <SelectMenu />
    </Dark>
  ),
  play: expectRingColoredBorderAfterKeyboardClose,
};

export const ButtonAfterKeyboardCloseWithHostUtilities: StoryObj = {
  render: () => (
    <>
      <OutlineButtonMenu />
      <RingProbe />
    </>
  ),
  play: withHostUtilities(expectRingColoredBorderAfterKeyboardClose),
};

export const DarkButtonAfterKeyboardCloseWithHostUtilities: StoryObj = {
  render: () => (
    <Dark>
      <OutlineButtonMenu />
    </Dark>
  ),
  play: withHostUtilities(expectRingColoredBorderAfterKeyboardClose),
};

export const DarkButtonAfterPointerCloseWithHostUtilities: StoryObj = {
  render: () => (
    <Dark>
      <OutlineButtonMenu />
    </Dark>
  ),
  play: withHostUtilities(expectUnfocusedLookAfterPointerClose),
};

export const DarkSelectAfterKeyboardCloseWithHostUtilities: StoryObj = {
  render: () => (
    <Dark>
      <SelectMenu />
    </Dark>
  ),
  play: withHostUtilities(expectRingColoredBorderAfterKeyboardClose),
};

/** A caller's own ring keeps its color while the trigger holds focus a pointer close returned */
export const CallerRingAfterPointerClose: StoryObj = {
  render: () => <OutlineButtonMenu className="tw:ring-2 tw:ring-blue-500" />,
  play: expectUnfocusedLookAfterPointerClose,
};

export const DarkCallerRingAfterPointerClose: StoryObj = {
  render: () => (
    <Dark>
      <OutlineButtonMenu className="tw:ring-2 tw:ring-blue-500" />
    </Dark>
  ),
  play: expectUnfocusedLookAfterPointerClose,
};

export const CallerRingSelectAfterPointerClose: StoryObj = {
  render: () => <SelectMenu className="tw:ring-2 tw:ring-blue-500" />,
  play: expectUnfocusedLookAfterPointerClose,
};

export const InvalidButtonUnderKeyboardFocus: StoryObj = {
  render: () => (
    <Button variant="outline" aria-invalid>
      {TRIGGER_LABEL}
    </Button>
  ),
  play: expectInvalidLookUnderKeyboardFocus,
};

export const DarkInvalidButtonUnderKeyboardFocus: StoryObj = {
  render: () => (
    <Dark>
      <Button variant="outline" aria-invalid>
        {TRIGGER_LABEL}
      </Button>
    </Dark>
  ),
  play: withHostUtilities(expectInvalidLookUnderKeyboardFocus),
};

export const InvalidDestructiveButtonUnderKeyboardFocus: StoryObj = {
  render: () => (
    <Button variant="destructive" aria-invalid>
      {TRIGGER_LABEL}
    </Button>
  ),
  play: expectInvalidLookUnderKeyboardFocus,
};

export const DarkInvalidDestructiveButtonUnderKeyboardFocus: StoryObj = {
  render: () => (
    <Dark>
      <Button variant="destructive" aria-invalid>
        {TRIGGER_LABEL}
      </Button>
    </Dark>
  ),
  play: expectInvalidLookUnderKeyboardFocus,
};

export const InvalidSelectUnderKeyboardFocus: StoryObj = {
  render: () => <SelectMenu isInvalid />,
  play: withHostUtilities(expectInvalidLookUnderKeyboardFocus),
};

export const DarkInvalidSelectUnderKeyboardFocus: StoryObj = {
  render: () => (
    <Dark>
      <SelectMenu isInvalid />
    </Dark>
  ),
  play: withHostUtilities(expectInvalidLookUnderKeyboardFocus),
};
