'use client';

import React from 'react';
import { Command as CommandPrimitive } from 'cmdk';

import { cn } from '@/utils/shadcn-ui/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/shadcn-ui/dialog';
import { InputGroup, InputGroupAddon } from '@/components/shadcn-ui/input-group';
import { IconSearch, IconCheck } from '@tabler/icons-react';
// CUSTOM: Added readDirection import for RTL support on CommandInput
import { Direction, readDirection } from '@/utils/dir-helper.util';

/**
 * Command menu for React. These components are built on cmdk and styled with Shadcn UI.
 *
 * @see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/command}
 * @see cmdk Documentation: {@link https://cmdk.paco.me/}
 */
function Command({ className, ...props }: React.ComponentProps<typeof CommandPrimitive>) {
  return (
    <CommandPrimitive
      data-slot="command"
      className={cn(
        // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation
        'pr-twp tw:flex tw:size-full tw:flex-col tw:overflow-hidden tw:rounded-xl! tw:bg-popover tw:p-1 tw:text-popover-foreground',
        className,
      )}
      {...props}
    />
  );
}

/**
 * Props for {@link CommandDialog}.
 *
 * @see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/command}
 * @see cmdk Documentation: {@link https://cmdk.paco.me/}
 */
// CUSTOM: Added CommandDialogProps interface to document the dialog-specific props
interface CommandDialogProps extends React.ComponentProps<typeof Dialog> {
  title?: string;
  description?: string;
  className?: string;
  showCloseButton?: boolean;
  // CUSTOM: Added closeButtonLabel, passed through to DialogContent, so a command dialog that shows
  // its close button can give that button a localized screen-reader name and tooltip
  /**
   * The close button's screen-reader name and tooltip text, used when `showCloseButton` is true.
   * Pass a localized string; the default is English.
   *
   * @default 'Close'
   * @experimental This prop is unstable and may change or disappear without notice
   */
  closeButtonLabel?: string;
}

/**
 * Dialog wrapper for the Command component, providing a modal command palette.
 *
 * @see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/command}
 * @see cmdk Documentation: {@link https://cmdk.paco.me/}
 */
function CommandDialog({
  title = 'Command Palette',
  description = 'Search for a command to run...',
  children,
  className,
  showCloseButton = false,
  // CUSTOM: Destructure closeButtonLabel so it reaches DialogContent instead of the Dialog root,
  // which keeps the close button's label localizable
  closeButtonLabel,
  ...props
}: CommandDialogProps) {
  return (
    <Dialog {...props}>
      <DialogHeader className="tw:sr-only">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <DialogContent
        className={cn(
          'tw:top-1/3 tw:translate-y-0 tw:overflow-hidden tw:rounded-xl! tw:p-0',
          className,
        )}
        showCloseButton={showCloseButton}
        // CUSTOM: Pass closeButtonLabel to DialogContent so callers can localize the close button
        closeButtonLabel={closeButtonLabel}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}

// CUSTOM: Added CommandInputProps — props added on top of cmdk's own Input props, so the
// Space-selects-highlighted-item opt-in below has a named home instead of an inline intersection
// type. Upstream references, matching CommandDialogProps above: shadcn/ui
// https://ui.shadcn.com/docs/components/command, cmdk https://cmdk.paco.me/
type CommandInputProps = React.ComponentProps<typeof CommandPrimitive.Input> & {
  /**
   * When true, pressing Space while the input is EMPTY selects the currently highlighted item
   * instead of typing a space (the Enter UX). **Opt-in — defaults to false.**
   *
   * Opt-in rather than unconditional because a surface that owns Space itself must not have the
   * highlighted item committed out from under it: in a palette whose owner claims Space to commit
   * what the user TYPED, an unconditional patch here would commit the HIGHLIGHTED item locally
   * instead, bypassing the owner's resolution entirely. Requiring the flag makes each consumer
   * state that Space is a selection key for it.
   *
   * Enable it on pickers where the list is the whole point and a leading space is meaningless.
   * Leave it off wherever the input's own text matters, or wherever something outside this
   * component owns Space.
   */
  spaceSelectsHighlightedItem?: boolean;
};

/** @inheritdoc Command */
function CommandInput({
  className,
  // CUSTOM: destructure `onKeyDown` from props so we can compose with our space-to-click handler below
  onKeyDown,
  // CUSTOM: opt-in flag for the space-to-click behavior; not a DOM attribute, so keep it out of
  // the spread below
  spaceSelectsHighlightedItem = false,
  ...props
}: CommandInputProps) {
  // CUSTOM: Added readDirection for RTL support — sets dir on the wrapper so icon placement is mirrored
  const dir: Direction = readDirection();
  /* #region CUSTOM Intercept Space-on-empty-input to click highlighted cmdk item (Enter-style UX) */
  // When the filter is empty, a leading space is almost never what the user wants — they're
  // looking at a highlighted item and expect Space to pick it (the Enter UX). Intercept Space
  // in that state, find cmdk's current `data-selected` item, and click it. cmdk auto-highlights
  // the first non-disabled item so the target always exists when the list is non-empty.
  // Only when the consumer opted in — see `spaceSelectsHighlightedItem`.
  const handleKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      onKeyDown?.(event);
      if (event.defaultPrevented) return;
      if (!spaceSelectsHighlightedItem) return;
      if (event.key !== ' ') return;
      if (event.currentTarget.value !== '') return;
      const commandRoot = event.currentTarget.closest('[cmdk-root]');
      const highlighted = commandRoot?.querySelector<HTMLElement>(
        '[cmdk-item][data-selected="true"]:not([data-disabled="true"])',
      );
      if (!highlighted) return;
      event.preventDefault();
      event.stopPropagation();
      highlighted.click();
    },
    [onKeyDown, spaceSelectsHighlightedItem],
  );
  /* #endregion CUSTOM */
  return (
    // CUSTOM: Added dir prop for RTL support
    <div data-slot="command-input-wrapper" className="tw:p-1 tw:pb-0" dir={dir}>
      <InputGroup className="tw:h-8! tw:rounded-lg! tw:border-input/30 tw:bg-input/30 tw:shadow-none! tw:*:data-[slot=input-group-addon]:ps-2!">
        <CommandPrimitive.Input
          data-slot="command-input"
          className={cn(
            'tw:w-full tw:text-sm tw:outline-hidden tw:disabled:cursor-not-allowed tw:disabled:opacity-50',
            className,
          )}
          // CUSTOM: space-to-click handler (composes with caller-supplied onKeyDown)
          onKeyDown={handleKeyDown}
          {...props}
        />
        <InputGroupAddon>
          <IconSearch className="tw:size-4 tw:shrink-0 tw:opacity-50" />
        </InputGroupAddon>
      </InputGroup>
    </div>
  );
}

/** @inheritdoc Command */
function CommandList({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.List>) {
  return (
    <CommandPrimitive.List
      data-slot="command-list"
      className={cn(
        // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation.
        // CUSTOM: Removed tw:no-scrollbar so the vertical scrollbar is visible when the
        // list overflows tw:max-h-72 (needed for long filter lists like language pickers).
        'pr-twp tw:max-h-72 tw:scroll-py-1 tw:overflow-x-hidden tw:overflow-y-auto tw:outline-none',
        className,
      )}
      {...props}
    />
  );
}

/** @inheritdoc Command */
function CommandEmpty({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Empty>) {
  return (
    <CommandPrimitive.Empty
      data-slot="command-empty"
      className={cn(
        // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation
        'pr-twp tw:py-6 tw:text-center tw:text-sm',
        className,
      )}
      {...props}
    />
  );
}

/** @inheritdoc Command */
function CommandGroup({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Group>) {
  return (
    <CommandPrimitive.Group
      data-slot="command-group"
      className={cn(
        // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation
        'pr-twp tw:overflow-hidden tw:p-1 tw:text-foreground tw:**:[[cmdk-group-heading]]:px-2 tw:**:[[cmdk-group-heading]]:py-1.5 tw:**:[[cmdk-group-heading]]:text-xs tw:**:[[cmdk-group-heading]]:font-medium tw:**:[[cmdk-group-heading]]:text-muted-foreground',
        className,
      )}
      {...props}
    />
  );
}

/** @inheritdoc Command */
function CommandSeparator({
  className,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Separator>) {
  return (
    <CommandPrimitive.Separator
      data-slot="command-separator"
      className={cn(
        // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation
        'pr-twp tw:-mx-1 tw:h-px tw:bg-border',
        className,
      )}
      {...props}
    />
  );
}

// CUSTOM: Added TSDoc describing the leading check and its `data-checked` contract (see the
// IconCheck change below), since consumers must set the attribute on every row of a checkable list
/**
 * An item in a {@link Command} list. It renders a check mark on its leading side, controlled by the
 * `data-checked` attribute:
 *
 * - In a list where rows can be checked, pass `data-checked={isSelected}` on **every** row, so
 *   unchecked rows (`false`) keep the check's space and all labels line up.
 * - On rows that are never checkable (command palettes, grids), omit `data-checked`: no check is
 *   rendered.
 *
 * `data-checked` also sets `aria-checked`, so screen readers announce each row as checked or not
 * checked. Pass your own `aria-checked` to override it (for example `'mixed'`). Do not draw a check
 * of your own alongside it.
 *
 * @see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/command}
 * @see cmdk Documentation: {@link https://cmdk.paco.me/}
 */
// CUSTOM: Added `data-checked` to the props type so CommandItem can read it and render its check
// only on items that pass it (see the IconCheck change below)
function CommandItem({
  className,
  children,
  'data-checked': dataChecked,
  ...props
}: React.ComponentProps<typeof CommandPrimitive.Item> & {
  'data-checked'?: boolean | 'true' | 'false';
}) {
  return (
    <CommandPrimitive.Item
      data-slot="command-item"
      className={cn(
        // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation
        'pr-twp tw:group/command-item tw:relative tw:flex tw:cursor-default tw:items-center tw:gap-2 tw:rounded-sm tw:px-2 tw:py-1.5 tw:text-sm tw:outline-hidden tw:select-none tw:in-data-[slot=dialog-content]:rounded-lg! tw:data-[disabled=true]:pointer-events-none tw:data-[disabled=true]:opacity-50 tw:data-selected:bg-muted tw:data-selected:text-foreground tw:[&_svg]:pointer-events-none tw:[&_svg]:shrink-0 tw:[&_svg:not([class*=size-])]:size-4 tw:data-selected:*:[svg]:text-foreground',
        className,
      )}
      // CUSTOM: Re-attach data-checked, which is destructured out of props above, so the item keeps
      // the attribute
      data-checked={dataChecked}
      // CUSTOM: Announce the check state to assistive technology, since the check itself is
      // aria-hidden. Placed before the spread so a caller's own aria-checked wins.
      aria-checked={dataChecked}
      {...props}
    >
      {/* CUSTOM: Moved the check from after the children (tw:ms-auto, at the trailing edge) to
          before them, so every checkable list puts its check mark on the leading side like the
          Radix menus and Select do. It renders only on items that pass `data-checked` (true or
          false), so a checkable list passes `data-checked={isSelected}` on every row to keep
          labels aligned, while items that are never checkable (command palettes, grids) render
          no check at all and keep their own first child. An unchecked item's check stays in
          place at opacity 0. Removed tw:group-has-data-[slot=command-shortcut]:hidden, needed
          only while the check and a shortcut competed for the trailing edge. Added aria-hidden
          because the check is decorative. */}
      {dataChecked !== undefined && (
        <IconCheck
          aria-hidden
          className={cn(dataChecked !== true && dataChecked !== 'true' && 'tw:opacity-0')}
        />
      )}
      {children}
    </CommandPrimitive.Item>
  );
}

/** @inheritdoc Command */
function CommandShortcut({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="command-shortcut"
      className={cn(
        // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation; tw:ms-auto uses logical margin for RTL support
        'pr-twp tw:ms-auto tw:text-xs tw:tracking-widest tw:text-muted-foreground tw:group-data-selected/command-item:text-foreground',
        className,
      )}
      {...props}
    />
  );
}

export {
  Command,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
  CommandSeparator,
};
// CUSTOM: Added CommandInputProps to the type exports so consumers can name the props type when
// they opt in to `spaceSelectsHighlightedItem` (CommandDialogProps was already exported here)
export type { CommandDialogProps, CommandInputProps };
