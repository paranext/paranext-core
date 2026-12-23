// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from '@/components/shadcn-ui/dialog';
import {
  Z_INDEX_MODAL,
  Z_INDEX_MODAL_BACKDROP,
  Z_INDEX_NESTED_MODAL,
  Z_INDEX_NESTED_MODAL_BACKDROP,
} from '@/components/z-index';
import { queryVisibleTooltips } from '@/components/shadcn-ui/tooltip.test-utils';

/**
 * `DialogOverlay` sets its `zIndex` inline, and inline styles beat classes — so `overlayClassName`
 * cannot restack the backdrop and `overlayStyle` is the only way a nested modal can lift its
 * backdrop above the dialog hosting it. Without the forwarding these pin, the backdrop silently
 * falls back to the flat modal tier and the host dialog it should dim stays bright.
 *
 * Compared as declared strings rather than through `Number(...)`: `Number('')` is `0`, which would
 * make a missing z-index read as a deliberate one.
 */
describe('DialogContent overlay styling', () => {
  const renderDialog = (props: ComponentProps<typeof DialogContent> = {}) =>
    render(
      <Dialog open>
        <DialogContent {...props}>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Description</DialogDescription>
        </DialogContent>
      </Dialog>,
    );

  // Through the nested-modal constants rather than their literal values: this asserts that what a
  // caller passes is what arrives, so pinning the numbers would leave it passing against stale ones
  // if either tier is ever re-valued.
  it('forwards overlayStyle to the backdrop', () => {
    renderDialog({
      overlayStyle: { zIndex: Z_INDEX_NESTED_MODAL_BACKDROP },
      style: { zIndex: Z_INDEX_NESTED_MODAL },
    });

    expect(document.querySelector<HTMLElement>('[data-slot="dialog-overlay"]')?.style.zIndex).toBe(
      String(Z_INDEX_NESTED_MODAL_BACKDROP),
    );
    expect(document.querySelector<HTMLElement>('[data-slot="dialog-content"]')?.style.zIndex).toBe(
      String(Z_INDEX_NESTED_MODAL),
    );
  });

  it('leaves both layers on the shared modal tiers when no override is given', () => {
    renderDialog();

    expect(document.querySelector<HTMLElement>('[data-slot="dialog-overlay"]')?.style.zIndex).toBe(
      String(Z_INDEX_MODAL_BACKDROP),
    );
    expect(document.querySelector<HTMLElement>('[data-slot="dialog-content"]')?.style.zIndex).toBe(
      String(Z_INDEX_MODAL),
    );
  });
});

/**
 * Both close buttons fall back to a hardcoded English "Close". A dialog that leaves
 * `closeButtonLabel` unset therefore ships an untranslated label, so the default is a real part of
 * the contract rather than a placeholder — it is what every consumer that forgets the prop gets.
 */
/** Radix's popper positioning needs a ResizeObserver, which jsdom does not ship. */
function stubResizeObserver() {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      // jsdom stub: intentionally no `this` usage
      // eslint-disable-next-line @typescript-eslint/class-methods-use-this
      observe() {}
      // jsdom stub: intentionally no `this` usage
      // eslint-disable-next-line @typescript-eslint/class-methods-use-this
      unobserve() {}
      // jsdom stub: intentionally no `this` usage
      // eslint-disable-next-line @typescript-eslint/class-methods-use-this
      disconnect() {}
    },
  );
}

describe('dialog close button labelling', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('names DialogContent close button with the caller supplied label', () => {
    render(
      <Dialog open>
        <DialogContent closeButtonLabel="Cerrar">
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Description</DialogDescription>
        </DialogContent>
      </Dialog>,
    );

    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeInTheDocument();
    // The point of the prop: the English default must be gone, not merely joined by a translation.
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
  });

  it('falls back to "Close" when DialogContent is given no label', () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Description</DialogDescription>
        </DialogContent>
      </Dialog>,
    );

    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });

  // The close button is icon-only, so for a sighted pointer user the tooltip is its only label.
  it('shows the DialogContent close label as a tooltip on hover', async () => {
    stubResizeObserver();
    render(
      <Dialog open>
        <DialogContent closeButtonLabel="Cerrar">
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Description</DialogDescription>
        </DialogContent>
      </Dialog>,
    );

    await userEvent.hover(screen.getByRole('button', { name: 'Cerrar' }));

    await waitFor(() => {
      const tooltips = queryVisibleTooltips();
      expect(tooltips).toHaveLength(1);
      expect(tooltips[0]).toHaveTextContent('Cerrar');
    });
  });

  // The dialog focuses this button as it opens when nothing else is focusable, and a tooltip opened
  // by that focus would show "Close" on every such dialog before the user has done anything.
  it('does not open the close tooltip from the focus the dialog gives it on opening', async () => {
    stubResizeObserver();
    render(
      <Dialog open>
        <DialogContent closeButtonLabel="Cerrar">
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Description</DialogDescription>
        </DialogContent>
      </Dialog>,
    );

    // The control: the button really did take the opening focus, so the guard is what is tested.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cerrar' })).toHaveFocus());
    // Long enough for a focus-opened tooltip (delay 0) to have rendered.
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
    expect(queryVisibleTooltips()).toHaveLength(0);
  });

  // `DialogFooter`'s close button carries the same string as visible text rather than as
  // screen-reader-only text, so it is the same defect on a different surface.
  it('labels the DialogFooter close button, defaulting to "Close"', () => {
    const { rerender } = render(
      <Dialog open>
        <DialogContent showCloseButton={false}>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Description</DialogDescription>
          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>,
    );

    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();

    rerender(
      <Dialog open>
        <DialogContent showCloseButton={false}>
          <DialogTitle>Title</DialogTitle>
          <DialogDescription>Description</DialogDescription>
          <DialogFooter showCloseButton closeButtonLabel="Cerrar" />
        </DialogContent>
      </Dialog>,
    );

    expect(screen.getByRole('button', { name: 'Cerrar' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
  });
});
