import React from 'react';
import { Menubar as MenubarPrimitive } from 'radix-ui';

import { cn } from '@/utils/shadcn-ui/utils';
import { IconCheck, IconChevronRight } from '@tabler/icons-react';
// CUSTOM: Import menu context and variants to support variant prop propagation down the menu tree
import {
  MenuContext,
  MenuContextProps,
  menuVariants,
  useMenuContext,
} from '@/context/menu.context';
// CUSTOM: Dismiss the menu when the window blurs (a click into another iframe)
import { useDismissOnWindowBlur } from '@/hooks/use-dismiss-on-window-blur.hook';
// CUSTOM: Hide the trigger's focus ring when a pointer close returns focus to it
import { useQuietFocusReturn } from '@/hooks/use-quiet-focus-return.hook';
// CUSTOM: Import the shared z-index constant so the menubar joins the same overlay tier as popover,
// select, dropdown-menu and context-menu instead of falling back to Tailwind's tw:z-50. The tooltip
// tier is documented as sitting above "the menubar", which is only true once the menubar is
// actually on this tier.
import { Z_INDEX_ABOVE_DOCK } from '@/components/z-index';

/**
 * The Menubar component provides a visually persistent menu that is commonly triggered by a menu
 * bar. This component is built on Radix UI primitives and styled with Shadcn UI.
 *
 * @see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/menubar}
 * @see Radix UI Documentation: {@link https://www.radix-ui.com/primitives/docs/components/menubar}
 */
function Menubar({
  className,
  // CUSTOM: Added variant prop to allow callers to apply visual style variants to all menu items
  variant = 'default',
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.Root> & {
  // CUSTOM: variant prop that propagates down the menu tree via context
  variant?: MenuContextProps['variant'];
}) {
  /* #region CUSTOM provide context to propagate variant to all menu children */
  const contextValue = React.useMemo<MenuContextProps>(
    () => ({
      variant,
    }),
    [variant],
  );
  return (
    <MenuContext.Provider value={contextValue}>
      {/* #endregion CUSTOM */}
      <MenubarPrimitive.Root
        data-slot="menubar"
        className={cn(
          'tw:flex tw:h-8 tw:items-center tw:gap-0.5 tw:rounded-lg tw:border tw:p-[3px]',
          className,
        )}
        {...props}
      />
    </MenuContext.Provider>
  );
}

/** @inheritdoc Menubar */
function MenubarMenu({ ...props }: React.ComponentProps<typeof MenubarPrimitive.Menu>) {
  return <MenubarPrimitive.Menu data-slot="menubar-menu" {...props} />;
}

/** @inheritdoc Menubar */
function MenubarGroup({ ...props }: React.ComponentProps<typeof MenubarPrimitive.Group>) {
  return <MenubarPrimitive.Group data-slot="menubar-group" {...props} />;
}

/** @inheritdoc Menubar */
function MenubarPortal({ ...props }: React.ComponentProps<typeof MenubarPrimitive.Portal>) {
  return <MenubarPrimitive.Portal data-slot="menubar-portal" {...props} />;
}

/** @inheritdoc Menubar */
function MenubarRadioGroup({ ...props }: React.ComponentProps<typeof MenubarPrimitive.RadioGroup>) {
  return <MenubarPrimitive.RadioGroup data-slot="menubar-radio-group" {...props} />;
}

/** @inheritdoc Menubar */
function MenubarTrigger({
  className,
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.Trigger>) {
  // CUSTOM: Read menu context to apply variant-driven styles to the trigger
  const context = useMenuContext();
  return (
    <MenubarPrimitive.Trigger
      data-slot="menubar-trigger"
      className={cn(
        'tw:flex tw:items-center tw:rounded-sm tw:px-1.5 tw:py-[2px] tw:text-sm tw:font-medium tw:outline-hidden tw:select-none tw:hover:bg-muted tw:aria-expanded:bg-muted',
        // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation (portal-rendered content needs this)
        'pr-twp',
        // CUSTOM: Apply variant-driven styles from menu context
        menuVariants({ variant: context.variant, className }),
      )}
      {...props}
    />
  );
}

/** @inheritdoc Menubar */
// CUSTOM: Carries no content-zoom marker and reads no zoom area, so this pop-up keeps interface
// scale when opened from zoomed content; pop-ups never follow content zoom (see ContentZoomRoot).
function MenubarContent({
  className,
  align = 'start',
  alignOffset = -4,
  sideOffset = 8,
  // CUSTOM: Pull `style` out so the shared z-index can be applied under any caller-supplied style
  style,
  // CUSTOM: Destructure ref (a regular prop in React 19) and onCloseAutoFocus so
  // useQuietFocusReturn and useDismissOnWindowBlur can compose them with their own
  ref,
  onCloseAutoFocus,
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.Content>) {
  // CUSTOM: Added useDismissOnWindowBlur so the menu closes when the window loses focus. A click
  // into another iframe never reaches this document, so the window's blur stands in for the outside
  // press; see the hook's TSDoc. MenubarSubContent is not wired: a sub-menu closes with its root
  // menu. The returned ref callback also forwards the caller's ref, and the returned
  // onCloseAutoFocus also keeps focus out of another frame on close and, after the OS window was
  // deactivated, returns focus to the trigger itself, while still calling the caller's handler.
  // CUSTOM: Added useQuietFocusReturn so a menu closed with the pointer returns focus to its trigger
  // without showing the focus ring there. It wraps the caller's onCloseAutoFocus, which still runs.
  const quietOnCloseAutoFocus = useQuietFocusReturn(onCloseAutoFocus);
  // CUSTOM: shouldRestoreLostFocus returns focus to the trigger after a click on empty space, which
  // Radix skips for a menubar
  const blurDismissProps = useDismissOnWindowBlur(
    { ref, onCloseAutoFocus: quietOnCloseAutoFocus },
    { shouldRestoreLostFocus: true },
  );
  return (
    <MenubarPortal>
      <MenubarPrimitive.Content
        data-slot="menubar-content"
        // CUSTOM: ref and onCloseAutoFocus from useDismissOnWindowBlur (it finds the content's
        // parent, keeps focus out of another frame on close and restores the trigger after the OS
        // window was deactivated)
        {...blurDismissProps}
        align={align}
        alignOffset={alignOffset}
        sideOffset={sideOffset}
        className={cn(
          // CUSTOM: Fixed tw: prefix not being on some classes and removed erroneous empty tw: tokens
          // CUSTOM: Removed tw:z-50 to use the shared z-index constant below (see style prop)
          // CUSTOM: Removed tw:bg-popover/70 and the tw:before:* backdrop-blur layer that shadcn's
          // translucent menu color adds, so the base tw:bg-popover paints this surface opaque: text
          // behind a menu must not show through it (adr-opaque-menu-surfaces).
          // The muted variant needs no background override here: the base class already paints
          // tw:bg-popover at full opacity.
          'tw:min-w-36 tw:origin-(--radix-menubar-content-transform-origin) tw:overflow-hidden tw:rounded-lg tw:bg-popover tw:p-1 tw:text-popover-foreground tw:shadow-md tw:ring-1 tw:ring-foreground/10 tw:duration-100 tw:data-[side=bottom]:slide-in-from-top-2 tw:data-[side=left]:slide-in-from-right-2 tw:data-[side=right]:slide-in-from-left-2 tw:data-[side=top]:slide-in-from-bottom-2 tw:data-open:animate-in tw:data-open:fade-in-0 tw:data-open:zoom-in-95 tw:animate-none! tw:**:data-[slot$=-item]:focus:bg-foreground/10 tw:**:data-[slot$=-item]:data-highlighted:bg-foreground/10 tw:**:data-[slot$=-separator]:bg-foreground/5 tw:**:data-[slot$=-trigger]:focus:bg-foreground/10 tw:**:data-[slot$=-trigger]:aria-expanded:bg-foreground/10! tw:**:data-[variant=destructive]:focus:bg-foreground/10! tw:**:data-[variant=destructive]:text-accent-foreground! tw:**:data-[variant=destructive]:**:text-accent-foreground! tw:relative',
          // CUSTOM: Added pr-twp to reset styles so that only shadcn styles are applied (portal-rendered content needs this)
          'pr-twp',
          className,
        )}
        // CUSTOM: Set the shared overlay z-index instead of a stock z-class, matching the other
        // shadcn overlays on this tier (popover, select, dropdown-menu, context-menu). At tw:z-50
        // the menubar's dropdown rendered under any popover, and under the dock's floating tabs.
        style={{ zIndex: Z_INDEX_ABOVE_DOCK, ...style }}
        {...props}
      />
    </MenubarPortal>
  );
}

/** @inheritdoc Menubar */
function MenubarItem({
  className,
  inset,
  variant = 'default',
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.Item> & {
  inset?: boolean;
  variant?: 'default' | 'destructive';
}) {
  // CUSTOM: Read menu context to apply variant-driven styles to each menu item
  const context = useMenuContext();
  return (
    <MenubarPrimitive.Item
      data-slot="menubar-item"
      data-inset={inset}
      data-variant={variant}
      className={cn(
        'tw:group/menubar-item tw:relative tw:flex tw:cursor-default tw:items-center tw:gap-1.5 tw:rounded-md tw:px-1.5 tw:py-1 tw:text-sm tw:outline-hidden tw:select-none tw:focus:bg-accent tw:focus:text-accent-foreground tw:not-data-[variant=destructive]:focus:**:text-accent-foreground tw:data-inset:ps-7 tw:data-[variant=destructive]:text-destructive tw:data-[variant=destructive]:focus:bg-destructive/10 tw:data-[variant=destructive]:focus:text-destructive tw:dark:data-[variant=destructive]:focus:bg-destructive/20 tw:data-disabled:pointer-events-none tw:data-disabled:opacity-50 tw:[&_svg]:pointer-events-none tw:[&_svg]:shrink-0 tw:[&_svg:not([class*=size-])]:size-4 tw:data-[variant=destructive]:*:[svg]:text-destructive!',
        // CUSTOM: Apply variant-driven styles from menu context
        menuVariants({ variant: context.variant, className }),
      )}
      {...props}
    />
  );
}

/** @inheritdoc Menubar */
function MenubarCheckboxItem({
  className,
  children,
  checked,
  inset,
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.CheckboxItem> & {
  inset?: boolean;
}) {
  // CUSTOM: Read menu context to apply variant-driven styles to each checkbox item
  const context = useMenuContext();
  return (
    <MenubarPrimitive.CheckboxItem
      data-slot="menubar-checkbox-item"
      data-inset={inset}
      className={cn(
        // CUSTOM: Added `tw:data-disabled:opacity-50` so a disabled checkbox item dims like every other
        // disabled menu item, and `tw:[&_svg:not([class*=size-])]:size-4` so icons inside it get the same
        // 16px size as in MenubarItem. Both were missing from the checkbox item's class list.
        'tw:relative tw:flex tw:cursor-default tw:items-center tw:gap-1.5 tw:rounded-md tw:py-1 tw:pe-1.5 tw:ps-7 tw:text-sm tw:outline-hidden tw:select-none tw:focus:bg-accent tw:focus:text-accent-foreground tw:focus:**:text-accent-foreground tw:data-inset:ps-7 tw:data-disabled:pointer-events-none tw:data-disabled:opacity-50 tw:[&_svg]:pointer-events-none tw:[&_svg]:shrink-0 tw:[&_svg:not([class*=size-])]:size-4',
        // CUSTOM: Apply variant-driven styles from menu context
        menuVariants({ variant: context.variant, className }),
      )}
      checked={checked}
      {...props}
    >
      <span
        className="tw:pointer-events-none tw:absolute tw:start-1.5 tw:flex tw:size-4 tw:items-center tw:justify-center tw:[&_svg:not([class*=size-])]:size-4"
        // CUSTOM: Added data-slot (as DropdownMenuCheckboxItem's indicator has) so a consumer that
        // draws its own check, like PlatformMenubar, can hide this indicator with a selector
        data-slot="menubar-checkbox-item-indicator"
      >
        <MenubarPrimitive.ItemIndicator>
          <IconCheck />
        </MenubarPrimitive.ItemIndicator>
      </span>
      {children}
    </MenubarPrimitive.CheckboxItem>
  );
}

/** @inheritdoc Menubar */
function MenubarRadioItem({
  className,
  children,
  inset,
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.RadioItem> & {
  inset?: boolean;
}) {
  // CUSTOM: Read menu context to apply variant-driven styles to each radio item
  const context = useMenuContext();
  return (
    <MenubarPrimitive.RadioItem
      data-slot="menubar-radio-item"
      data-inset={inset}
      className={cn(
        'tw:relative tw:flex tw:cursor-default tw:items-center tw:gap-1.5 tw:rounded-md tw:py-1 tw:pe-1.5 tw:ps-7 tw:text-sm tw:outline-hidden tw:select-none tw:focus:bg-accent tw:focus:text-accent-foreground tw:focus:**:text-accent-foreground tw:data-inset:ps-7 tw:data-disabled:pointer-events-none tw:data-disabled:opacity-50 tw:[&_svg]:pointer-events-none tw:[&_svg]:shrink-0 tw:[&_svg:not([class*=size-])]:size-4',
        // CUSTOM: Apply variant-driven styles from menu context
        menuVariants({ variant: context.variant, className }),
      )}
      {...props}
    >
      <span className="tw:pointer-events-none tw:absolute tw:start-1.5 tw:flex tw:size-4 tw:items-center tw:justify-center tw:[&_svg:not([class*=size-])]:size-4">
        <MenubarPrimitive.ItemIndicator>
          <IconCheck />
        </MenubarPrimitive.ItemIndicator>
      </span>
      {children}
    </MenubarPrimitive.RadioItem>
  );
}

/** @inheritdoc Menubar */
function MenubarLabel({
  className,
  inset,
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.Label> & {
  inset?: boolean;
}) {
  return (
    <MenubarPrimitive.Label
      data-slot="menubar-label"
      data-inset={inset}
      className={cn('tw:px-1.5 tw:py-1 tw:text-sm tw:font-medium tw:data-inset:ps-7', className)}
      {...props}
    />
  );
}

/** @inheritdoc Menubar */
function MenubarSeparator({
  className,
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.Separator>) {
  return (
    <MenubarPrimitive.Separator
      data-slot="menubar-separator"
      className={cn('tw:-mx-1 tw:my-1 tw:h-px tw:bg-border', className)}
      {...props}
    />
  );
}

/** @inheritdoc Menubar */
function MenubarShortcut({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      data-slot="menubar-shortcut"
      className={cn(
        // CUSTOM: Added tw:[unicode-bidi:plaintext] so the hint takes its direction from its first
        // letter, keeping macOS symbols in order (⌃F, not F⌃) in RTL menus. Unlike dir="ltr", it
        // keeps the span's direction, so tw:ms-auto still puts the hint at the inline end
        'tw:[unicode-bidi:plaintext] tw:ms-auto tw:text-xs tw:tracking-widest tw:text-muted-foreground tw:group-focus/menubar-item:text-accent-foreground',
        className,
      )}
      {...props}
    />
  );
}

/** @inheritdoc Menubar */
function MenubarSub({ ...props }: React.ComponentProps<typeof MenubarPrimitive.Sub>) {
  return <MenubarPrimitive.Sub data-slot="menubar-sub" {...props} />;
}

/** @inheritdoc Menubar */
function MenubarSubTrigger({
  className,
  inset,
  children,
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.SubTrigger> & {
  inset?: boolean;
}) {
  // CUSTOM: Read menu context to apply variant-driven styles to the sub-trigger
  const context = useMenuContext();
  return (
    <MenubarPrimitive.SubTrigger
      data-slot="menubar-sub-trigger"
      data-inset={inset}
      className={cn(
        'tw:flex tw:cursor-default tw:items-center tw:gap-1.5 tw:rounded-md tw:px-1.5 tw:py-1 tw:text-sm tw:outline-none tw:select-none tw:focus:bg-accent tw:focus:text-accent-foreground tw:data-inset:ps-7 tw:data-open:bg-accent tw:data-open:text-accent-foreground tw:[&_svg:not([class*=size-])]:size-4',
        // CUSTOM: Apply variant-driven styles from menu context
        menuVariants({ variant: context.variant, className }),
      )}
      {...props}
    >
      {children}
      <IconChevronRight className="tw:ms-auto tw:size-4" />
    </MenubarPrimitive.SubTrigger>
  );
}

/** @inheritdoc Menubar */
function MenubarSubContent({
  className,
  // CUSTOM: Pull `style` out so the shared z-index can be applied under any caller-supplied style
  style,
  ...props
}: React.ComponentProps<typeof MenubarPrimitive.SubContent>) {
  return (
    <MenubarPrimitive.SubContent
      data-slot="menubar-sub-content"
      className={cn(
        // CUSTOM: Fixed tw: prefix not being on some classes and removed erroneous empty tw: tokens
        // CUSTOM: Removed tw:z-50 to use the shared z-index constant below (see style prop), keeping
        // submenus on the same overlay tier as their parent MenubarContent
        // CUSTOM: Removed tw:bg-popover/70 and the tw:before:* backdrop-blur layer that shadcn's
        // translucent menu color adds, so the base tw:bg-popover paints this surface opaque: text
        // behind a menu must not show through it (adr-opaque-menu-surfaces).
        // The muted variant needs no background override here: the base class already paints
        // tw:bg-popover at full opacity.
        'tw:min-w-32 tw:origin-(--radix-menubar-content-transform-origin) tw:overflow-hidden tw:rounded-lg tw:bg-popover tw:p-1 tw:text-popover-foreground tw:shadow-lg tw:ring-1 tw:ring-foreground/10 tw:duration-100 tw:data-[side=bottom]:slide-in-from-top-2 tw:data-[side=left]:slide-in-from-right-2 tw:data-[side=right]:slide-in-from-left-2 tw:data-[side=top]:slide-in-from-bottom-2 tw:data-open:animate-in tw:data-open:fade-in-0 tw:data-open:zoom-in-95 tw:data-closed:animate-out tw:data-closed:fade-out-0 tw:data-closed:zoom-out-95 tw:animate-none! tw:**:data-[slot$=-item]:focus:bg-foreground/10 tw:**:data-[slot$=-item]:data-highlighted:bg-foreground/10 tw:**:data-[slot$=-separator]:bg-foreground/5 tw:**:data-[slot$=-trigger]:focus:bg-foreground/10 tw:**:data-[slot$=-trigger]:aria-expanded:bg-foreground/10! tw:**:data-[variant=destructive]:focus:bg-foreground/10! tw:**:data-[variant=destructive]:text-accent-foreground! tw:**:data-[variant=destructive]:**:text-accent-foreground! tw:relative',
        className,
      )}
      // CUSTOM: z-index uses the shared constant instead of the default tw:z-50 so submenus stay on
      // the same overlay tier as their parent MenubarContent
      style={{ zIndex: Z_INDEX_ABOVE_DOCK, ...style }}
      {...props}
    />
  );
}

export {
  Menubar,
  MenubarPortal,
  MenubarMenu,
  MenubarTrigger,
  MenubarContent,
  MenubarGroup,
  MenubarSeparator,
  MenubarLabel,
  MenubarItem,
  MenubarShortcut,
  MenubarCheckboxItem,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSub,
  MenubarSubTrigger,
  MenubarSubContent,
};
