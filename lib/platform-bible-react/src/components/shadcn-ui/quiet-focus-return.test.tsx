// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReactNode, useRef } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/components/shadcn-ui/context-menu';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/shadcn-ui/dropdown-menu';
import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarTrigger,
} from '@/components/shadcn-ui/menubar';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/shadcn-ui/select';
import { installNoopResizeObserver } from '@/test-utils/resize-observer.util';
import { QUIET_FOCUS_ATTRIBUTE } from '@/utils/focus.util';

beforeAll(installNoopResizeObserver);

// userEvent-driven Radix menus can take seconds per click on a contended Windows CI worker
vi.setConfig({ testTimeout: 20_000 });

afterEach(() => {
  vi.restoreAllMocks();
});

type User = ReturnType<typeof userEvent.setup>;

const TRIGGER_LABEL = 'trigger';
const ITEM_LABEL = 'item';

const MENUS: Record<string, ReactNode> = {
  DropdownMenu: (
    <DropdownMenu>
      <DropdownMenuTrigger>{TRIGGER_LABEL}</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>{ITEM_LABEL}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
  'non-modal DropdownMenu': (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger>{TRIGGER_LABEL}</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>{ITEM_LABEL}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
  Menubar: (
    <Menubar>
      <MenubarMenu>
        <MenubarTrigger>{TRIGGER_LABEL}</MenubarTrigger>
        <MenubarContent>
          <MenubarItem>{ITEM_LABEL}</MenubarItem>
        </MenubarContent>
      </MenubarMenu>
    </Menubar>
  ),
  Select: (
    <Select>
      <SelectTrigger aria-label={TRIGGER_LABEL}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="one">{ITEM_LABEL}</SelectItem>
      </SelectContent>
    </Select>
  ),
};

const getTrigger = () =>
  screen.queryByRole('combobox', { name: TRIGGER_LABEL, hidden: true }) ??
  screen.getByText(TRIGGER_LABEL);

const getPopup = () => screen.queryByRole('menu') ?? screen.queryByRole('listbox');

const openWith = {
  pointer: async (user: User) => user.click(getTrigger()),
  keyboard: async (user: User) => {
    act(() => getTrigger().focus());
    await user.keyboard('{Enter}');
  },
};

const closeWith = {
  'pointer selection': async (user: User) => user.click(await screen.findByText(ITEM_LABEL)),
  'click outside': async (user: User) => user.click(document.body),
  Escape: async (user: User) => user.keyboard('{Escape}'),
  'keyboard selection': async (user: User) => user.keyboard('{ArrowDown}{Enter}'),
};

async function waitForClose() {
  await waitFor(() => expect(getPopup()).not.toBeInTheDocument());
  // Radix returns focus from a zero-delay timer after the content unmounts
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });
}

async function openAndClose(
  user: User,
  open: keyof typeof openWith,
  close: keyof typeof closeWith,
) {
  await openWith[open](user);
  await waitFor(() => expect(getPopup()).toBeInTheDocument());
  await closeWith[close](user);
  await waitForClose();
}

// A modal Radix menu sets `pointer-events: none` on <body>, which user-event would otherwise refuse
// to click through when closing by clicking outside
const setupUser = () => userEvent.setup({ pointerEventsCheck: 0 });

describe.each(Object.entries(MENUS))('%s focus after it closes', (_name, menu) => {
  it.each([
    { open: 'pointer', close: 'pointer selection', isRingHidden: true },
    { open: 'pointer', close: 'click outside', isRingHidden: true },
    { open: 'keyboard', close: 'pointer selection', isRingHidden: true },
    { open: 'keyboard', close: 'click outside', isRingHidden: true },
    { open: 'pointer', close: 'Escape', isRingHidden: false },
    { open: 'keyboard', close: 'Escape', isRingHidden: false },
    { open: 'keyboard', close: 'keyboard selection', isRingHidden: false },
  ] as const)(
    'opened by $open, closed by $close: focus returns, ring hidden = $isRingHidden',
    async ({ open, close, isRingHidden }) => {
      render(menu);

      await openAndClose(setupUser(), open, close);

      expect(getTrigger()).toHaveFocus();
      expect(getTrigger().hasAttribute(QUIET_FOCUS_ATTRIBUTE)).toBe(isRingHidden);
    },
  );

  it('shows the ring again on the next keydown', async () => {
    const user = setupUser();
    render(menu);
    await openAndClose(user, 'pointer', 'pointer selection');
    expect(getTrigger()).toHaveAttribute(QUIET_FOCUS_ATTRIBUTE);

    await user.keyboard('{Shift}');

    expect(getTrigger()).not.toHaveAttribute(QUIET_FOCUS_ATTRIBUTE);
    expect(getTrigger().style.outline).toBe('');
  });

  it('stops hiding the ring once focus leaves the trigger', async () => {
    render(menu);
    await openAndClose(setupUser(), 'pointer', 'pointer selection');
    expect(getTrigger()).toHaveAttribute(QUIET_FOCUS_ATTRIBUTE);

    act(() => getTrigger().blur());

    expect(getTrigger()).not.toHaveAttribute(QUIET_FOCUS_ATTRIBUTE);
    expect(getTrigger().style.outline).toBe('');
  });

  // Forced colors drops every box-shadow, so the outline is the only focus indicator left there
  it('hides nothing when forced colors are active', async () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query === '(forced-colors: active)',
      media: query,
      // MediaQueryList types `onchange` as nullable, so a stub of it has to use null.
      // eslint-disable-next-line no-null/no-null
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    }));
    render(menu);

    await openAndClose(setupUser(), 'pointer', 'pointer selection');

    expect(getTrigger()).toHaveFocus();
    expect(getTrigger()).not.toHaveAttribute(QUIET_FOCUS_ATTRIBUTE);
    expect(getTrigger().style.outline).toBe('');
  });
});

describe.each(['non-modal DropdownMenu', 'Menubar'])('%s closed by a click elsewhere', (name) => {
  it('leaves focus on the control the user clicked', async () => {
    render(
      <>
        {MENUS[name]}
        <button type="button">other</button>
      </>,
    );
    const user = setupUser();
    await openWith.pointer(user);
    await waitFor(() => expect(getPopup()).toBeInTheDocument());

    await user.click(screen.getByText('other'));
    await waitForClose();

    expect(screen.getByText('other')).toHaveFocus();
    expect(screen.getByText('other')).not.toHaveAttribute(QUIET_FOCUS_ATTRIBUTE);
  });
});

describe('ContextMenu focus after it closes', () => {
  async function openAndCloseContextMenu(close: 'pointer selection' | 'Escape') {
    const user = setupUser();
    render(
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <button type="button">{TRIGGER_LABEL}</button>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem>{ITEM_LABEL}</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    act(() => getTrigger().focus());
    fireEvent.contextMenu(getTrigger());
    await waitFor(() => expect(getPopup()).toBeInTheDocument());
    await closeWith[close](user);
    await waitForClose();
  }

  it('hides the ring on the element that gets focus back after a pointer pick', async () => {
    await openAndCloseContextMenu('pointer selection');

    expect(getTrigger()).toHaveFocus();
    expect(getTrigger()).toHaveAttribute(QUIET_FOCUS_ATTRIBUTE);
  });

  it('keeps the ring after Escape', async () => {
    await openAndCloseContextMenu('Escape');

    expect(getTrigger()).toHaveFocus();
    expect(getTrigger()).not.toHaveAttribute(QUIET_FOCUS_ATTRIBUTE);
  });
});

describe('a close handler that sends focus somewhere itself', () => {
  function MenuReturningFocusToField({ isTextField }: { isTextField: boolean }) {
    // `null` is React's canonical "not yet attached" ref value
    // eslint-disable-next-line no-null/no-null
    const inputRef = useRef<HTMLInputElement>(null);
    return (
      <>
        <input ref={inputRef} type={isTextField ? 'text' : 'button'} aria-label="field" />
        <DropdownMenu>
          <DropdownMenuTrigger>{TRIGGER_LABEL}</DropdownMenuTrigger>
          <DropdownMenuContent
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              inputRef.current?.focus();
            }}
          >
            <DropdownMenuItem>{ITEM_LABEL}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </>
    );
  }

  it('hides the ring on the control it focused', async () => {
    render(<MenuReturningFocusToField isTextField={false} />);
    await openAndClose(setupUser(), 'pointer', 'pointer selection');

    expect(screen.getByLabelText('field')).toHaveFocus();
    expect(screen.getByLabelText('field')).toHaveAttribute(QUIET_FOCUS_ATTRIBUTE);
  });

  // Browsers show a text field's focus indicator after a mouse click too, since it takes typing
  it('leaves a text field its focus indicator', async () => {
    render(<MenuReturningFocusToField isTextField />);
    await openAndClose(setupUser(), 'pointer', 'pointer selection');

    expect(screen.getByLabelText('field')).toHaveFocus();
    expect(screen.getByLabelText('field')).not.toHaveAttribute(QUIET_FOCUS_ATTRIBUTE);
  });

  it('does not move focus to the trigger when the handler declined the focus return', async () => {
    render(
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger>{TRIGGER_LABEL}</DropdownMenuTrigger>
        <DropdownMenuContent onCloseAutoFocus={(event) => event.preventDefault()}>
          <DropdownMenuItem>{ITEM_LABEL}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    await openAndClose(setupUser(), 'pointer', 'click outside');

    expect(document.body).toHaveFocus();
  });
});
