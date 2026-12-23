'use client';

import React from 'react';
import { Select as SelectPrimitive } from 'radix-ui';

import { cn } from '@/utils/shadcn-ui/utils';
import { IconSelector, IconCheck, IconChevronUp, IconChevronDown } from '@tabler/icons-react';
// CUSTOM: Added Direction and readDirection imports for RTL support in SelectTrigger and SelectContent
import { type Direction, readDirection } from '@/utils/dir-helper.util';
// CUSTOM: Added Z_INDEX_ABOVE_DOCK import so SelectContent can render above modal dialogs (see
// its usage below) — matches the fix already applied to PopoverContent for the same reason.
import { Z_INDEX_ABOVE_DOCK } from '@/components/z-index';
// CUSTOM: Added useGatedCloseAutoFocus import so SelectContent can skip Radix's trigger refocus
// when that focus would cross frames (see its usage below)
import { useGatedCloseAutoFocus } from '@/hooks/use-dismiss-on-window-blur.hook';
// CUSTOM: Hide the trigger's focus ring when a pointer close returns focus to it
import { useQuietFocusReturn } from '@/hooks/use-quiet-focus-return.hook';

/**
 * Select components display a list of options for the user to pick from—triggered by a button.
 * These components are built on Radix UI primitives and styled with Shadcn UI.
 *
 * @see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/select}
 * @see Radix UI Documentation: {@link https://www.radix-ui.com/primitives/docs/components/select}
 */
// CUSTOM: Added TSDoc with links to shadcn/ui and Radix UI documentation
function Select({ ...props }: React.ComponentProps<typeof SelectPrimitive.Root>) {
  return <SelectPrimitive.Root data-slot="select" {...props} />;
}

/** @inheritdoc Select */
function SelectGroup({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.Group>) {
  return (
    <SelectPrimitive.Group
      data-slot="select-group"
      className={cn('tw:scroll-my-1 tw:p-1', className)}
      {...props}
    />
  );
}

/** @inheritdoc Select */
function SelectValue({ ...props }: React.ComponentProps<typeof SelectPrimitive.Value>) {
  return <SelectPrimitive.Value data-slot="select-value" {...props} />;
}

// CUSTOM: Defined SelectTriggerProps as a named type alias so extensions composing their
// own select triggers have a public prop shape to import.
type SelectTriggerProps = React.ComponentProps<typeof SelectPrimitive.Trigger> & {
  size?: 'sm' | 'default';
};

/**
 * The button that opens a {@link Select}.
 *
 * To restyle its focus ring or border through `className`, write the class with the variant
 * `tw:not-[:where([data-quiet-focus])]:focus-visible:` (for example
 * `tw:not-[:where([data-quiet-focus])]:focus-visible:ring-0`), as the trigger's own focus classes
 * are. A plain `tw:focus-visible:` class can lose to them, since tailwind-merge treats the two
 * variants as different and keeps both.
 */
// CUSTOM: Replaced the inherited Select TSDoc with one that documents the focus-ring override
// variant, because the data-quiet-focus condition on the focus classes below means a plain
// focus-visible override can lose to them
// CUSTOM: Lifted the SelectTrigger prop shape out of the function signature into the named
// SelectTriggerProps type above so it can be exported for downstream composition.
function SelectTrigger({ className, size = 'default', children, ...props }: SelectTriggerProps) {
  // CUSTOM: Added readDirection() call and dir prop for RTL layout support
  const dir: Direction = readDirection();
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      data-size={size}
      // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation
      // CUSTOM: Removed tw:justify-between; added tw:gap-2, tw:*:data-[slot=select-value]:flex-1,
      // tw:*:data-[slot=select-value]:text-start to keep the chevron tight against text content
      // instead of drifting to the far edge on resize
      // CUSTOM: Added the tw:not-[:where([data-quiet-focus])]: condition to the focus-visible border
      // and ring-3, so neither shows while the trigger carries data-quiet-focus. That attribute marks
      // focus returned by a menu the user closed with the pointer (see hideFocusRing in focus.util.ts).
      // ':where' keeps the specificity of a plain focus-visible, so aria-invalid and dark styles still win.
      // CUSTOM: Put the focus-visible ring color 'ring-ring/50' behind the same data-quiet-focus
      // condition, so a quiet-focused trigger keeps the ring color a caller gave it instead of
      // switching to the focus color. The specificity and emission order are unchanged, so
      // aria-invalid's ring color still wins under keyboard focus.
      className={cn(
        'pr-twp tw:flex tw:w-fit tw:items-center tw:gap-2 tw:rounded-lg tw:border tw:border-input tw:bg-transparent tw:py-2 tw:pe-2 tw:ps-2.5 tw:text-sm tw:whitespace-nowrap tw:transition-colors tw:outline-none tw:select-none tw:not-[:where([data-quiet-focus])]:focus-visible:border-ring tw:not-[:where([data-quiet-focus])]:focus-visible:ring-3 tw:not-[:where([data-quiet-focus])]:focus-visible:ring-ring/50 tw:disabled:cursor-not-allowed tw:disabled:opacity-50 tw:aria-invalid:border-destructive tw:aria-invalid:ring-3 tw:aria-invalid:ring-destructive/20 tw:data-placeholder:text-muted-foreground tw:data-[size=default]:h-8 tw:data-[size=sm]:h-7 tw:data-[size=sm]:rounded-[min(var(--tw-radius-md),10px)] tw:*:data-[slot=select-value]:line-clamp-1 tw:*:data-[slot=select-value]:flex tw:*:data-[slot=select-value]:flex-1 tw:*:data-[slot=select-value]:items-center tw:*:data-[slot=select-value]:gap-1.5 tw:*:data-[slot=select-value]:text-start tw:dark:bg-input/30 tw:dark:hover:bg-input/50 tw:dark:aria-invalid:border-destructive/50 tw:dark:aria-invalid:ring-destructive/40 tw:[&_svg]:pointer-events-none tw:[&_svg]:shrink-0 tw:[&_svg:not([class*=size-])]:size-4',
        className,
      )}
      // CUSTOM: Added dir prop so Radix UI renders in the correct text direction for RTL layouts
      dir={dir}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <IconSelector className="tw:pointer-events-none tw:size-4 tw:text-muted-foreground" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

/** @inheritdoc Select */
// CUSTOM: Carries no content-zoom marker and reads no zoom area, so this pop-up keeps interface
// scale when opened from zoomed content; pop-ups never follow content zoom (see ContentZoomRoot).
function SelectContent({
  className,
  children,
  // CUSTOM: Restored 'popper' as the default position (was changed to 'item-aligned' by the shadcn
  // upgrade). In 'popper' mode Radix exposes --radix-select-trigger-width, which is required for
  // min-w-(--radix-select-trigger-width) to work. In 'item-aligned' mode that variable is not set,
  // making the popup width unconstrained. Existing callers all expected popper (dropdown) behavior.
  position = 'popper',
  align = 'center',
  // CUSTOM: Destructure style to merge with the shared z-index constant below
  style,
  // CUSTOM: Destructure onCloseAutoFocus so the caller's handler runs inside the quiet and gated
  // handlers below
  onCloseAutoFocus,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Content>) {
  // CUSTOM: Select closes itself on window blur and then focuses its trigger; a focus across frames
  // blurs the window the user moved to and closes the menu they opened there, so the
  // close-auto-focus follows the same rule as the wrappers that close on blur.
  // CUSTOM: Added useQuietFocusReturn so a select closed with the pointer returns focus to its trigger
  // without showing the focus ring there. It wraps the caller's onCloseAutoFocus, which still runs.
  const quietOnCloseAutoFocus = useQuietFocusReturn(onCloseAutoFocus);
  const handleCloseAutoFocus = useGatedCloseAutoFocus(quietOnCloseAutoFocus);
  // CUSTOM: Added readDirection() call; children wrapped in <div dir={dir}> for RTL text direction
  const dir: Direction = readDirection();
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        data-slot="select-content"
        data-align-trigger={position === 'item-aligned'}
        // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation
        // CUSTOM: Replaced tw:min-w-36 with position-aware min-widths: item-aligned uses trigger
        // width as minimum (prevents popup being much wider than a narrow w-fit trigger like
        // ScrollGroupSelector); popper keeps the 144px floor for comfortable list readability.
        // CUSTOM: Fixed tw: prefix not being on some classes and removed erroneous empty tw: tokens
        // CUSTOM: Removed tw:z-50 — z-index is set via the style prop using the shared
        // Z_INDEX_ABOVE_DOCK constant below instead
        // CUSTOM: Removed tw:bg-popover/70 and the tw:before:* backdrop-blur layer that shadcn's
        // translucent menu color adds, so the base tw:bg-popover paints this surface opaque: text
        // behind a menu must not show through it (adr-opaque-menu-surfaces).
        // A blur layer on a scrolling surface scrolls away with its items and never covers the
        // scrollbar gutter, so this scrolling surface in particular must be painted opaque.
        className={cn(
          'pr-twp tw:relative tw:max-h-(--radix-select-content-available-height) tw:data-[align-trigger=true]:min-w-(--radix-select-trigger-width) tw:data-[align-trigger=false]:min-w-36 tw:origin-(--radix-select-content-transform-origin) tw:overflow-x-hidden tw:overflow-y-auto tw:rounded-lg tw:bg-popover tw:text-popover-foreground tw:shadow-md tw:ring-1 tw:ring-foreground/10 tw:duration-100 tw:data-[align-trigger=true]:animate-none tw:data-[side=bottom]:slide-in-from-top-2 tw:data-[side=left]:slide-in-from-right-2 tw:data-[side=right]:slide-in-from-left-2 tw:data-[side=top]:slide-in-from-bottom-2 tw:data-open:animate-in tw:data-open:fade-in-0 tw:data-open:zoom-in-95 tw:data-closed:animate-out tw:data-closed:fade-out-0 tw:data-closed:zoom-out-95 tw:animate-none! tw:**:data-[slot$=-item]:focus:bg-foreground/10 tw:**:data-[slot$=-item]:data-highlighted:bg-foreground/10 tw:**:data-[slot$=-separator]:bg-foreground/5 tw:**:data-[slot$=-trigger]:focus:bg-foreground/10 tw:**:data-[slot$=-trigger]:aria-expanded:bg-foreground/10! tw:**:data-[variant=destructive]:focus:bg-foreground/10! tw:**:data-[variant=destructive]:text-accent-foreground! tw:**:data-[variant=destructive]:**:text-accent-foreground! tw:relative',
          position === 'popper' &&
            'tw:data-[side=bottom]:translate-y-1 tw:data-[side=left]:-translate-x-1 tw:rtl:data-[side=left]:translate-x-1 tw:data-[side=right]:translate-x-1 tw:rtl:data-[side=right]:-translate-x-1 tw:data-[side=top]:-translate-y-1',
          className,
        )}
        // CUSTOM: z-index uses shared constant instead of default tw:z-50, ensuring the dropdown
        // renders above modal dialogs (Z_INDEX_MODAL=500) — matches the fix already applied to
        // PopoverContent for the same reason (a Select rendered inside a modal dialog would
        // otherwise open its dropdown behind the modal, making it invisible and unclickable)
        style={{ zIndex: Z_INDEX_ABOVE_DOCK, ...style }}
        position={position}
        align={align}
        // CUSTOM: Gated close-auto-focus (see handleCloseAutoFocus above); placed before the spread
        // so the caller's onCloseAutoFocus, destructured above, cannot replace it
        onCloseAutoFocus={handleCloseAutoFocus}
        {...props}
      >
        <SelectScrollUpButton />
        <SelectPrimitive.Viewport
          data-position={position}
          className={cn(
            'tw:data-[position=popper]:h-(--radix-select-trigger-height) tw:data-[position=popper]:w-full tw:data-[position=popper]:min-w-(--radix-select-trigger-width)',
            position === 'popper' && 'tw:',
          )}
        >
          {/* CUSTOM: Wrapped children in <div dir={dir}> so item text renders in correct RTL/LTR direction */}
          <div dir={dir}>{children}</div>
        </SelectPrimitive.Viewport>
        <SelectScrollDownButton />
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

/** @inheritdoc Select */
// CUSTOM: Added TSDoc via @inheritdoc
function SelectLabel({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.Label>) {
  return (
    <SelectPrimitive.Label
      data-slot="select-label"
      // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation
      className={cn('pr-twp tw:px-1.5 tw:py-1 tw:text-xs tw:text-muted-foreground', className)}
      {...props}
    />
  );
}

/** @inheritdoc Select */
function SelectItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation
      // CUSTOM: Replaced tw:pe-8 tw:ps-1.5 with tw:pe-1.5 tw:ps-7 so the space kept for the check
      // indicator is on the leading side, matching the checkbox and radio items of the menu
      // components
      className={cn(
        'pr-twp tw:relative tw:flex tw:w-full tw:cursor-default tw:items-center tw:gap-1.5 tw:rounded-md tw:py-1 tw:pe-1.5 tw:ps-7 tw:text-sm tw:outline-hidden tw:select-none tw:focus:bg-accent tw:focus:text-accent-foreground tw:not-data-[variant=destructive]:focus:**:text-accent-foreground tw:data-disabled:pointer-events-none tw:data-disabled:opacity-50 tw:[&_svg]:pointer-events-none tw:[&_svg]:shrink-0 tw:[&_svg:not([class*=size-])]:size-4 tw:*:[span]:last:flex tw:*:[span]:last:items-center tw:*:[span]:last:gap-2',
        className,
      )}
      {...props}
    >
      {/* CUSTOM: Moved the check indicator from tw:end-2 to tw:start-1.5 so it sits on the
          leading side, like the checkbox and radio items of the menu components */}
      <span className="tw:pointer-events-none tw:absolute tw:start-1.5 tw:flex tw:size-4 tw:items-center tw:justify-center">
        <SelectPrimitive.ItemIndicator>
          <IconCheck className="tw:pointer-events-none" />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}

/** @inheritdoc Select */
function SelectSeparator({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Separator>) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation
      className={cn(
        'pr-twp tw:pointer-events-none tw:-mx-1 tw:my-1 tw:h-px tw:bg-border',
        className,
      )}
      {...props}
    />
  );
}

/** @inheritdoc Select */
function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpButton>) {
  return (
    <SelectPrimitive.ScrollUpButton
      data-slot="select-scroll-up-button"
      // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation
      className={cn(
        'pr-twp tw:z-10 tw:flex tw:cursor-default tw:items-center tw:justify-center tw:bg-popover tw:py-1 tw:[&_svg:not([class*=size-])]:size-4',
        className,
      )}
      {...props}
    >
      <IconChevronUp />
    </SelectPrimitive.ScrollUpButton>
  );
}

/** @inheritdoc Select */
function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownButton>) {
  return (
    <SelectPrimitive.ScrollDownButton
      data-slot="select-scroll-down-button"
      // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation
      className={cn(
        'pr-twp tw:z-10 tw:flex tw:cursor-default tw:items-center tw:justify-center tw:bg-popover tw:py-1 tw:[&_svg:not([class*=size-])]:size-4',
        className,
      )}
      {...props}
    >
      <IconChevronDown />
    </SelectPrimitive.ScrollDownButton>
  );
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
};
// CUSTOM: Exported SelectTriggerProps as a named type so extensions composing their own
// select triggers can share the prop shape.
export type { SelectTriggerProps };
