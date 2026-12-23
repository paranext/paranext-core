'use client';

import React from 'react';
import { Popover as PopoverPrimitive } from 'radix-ui';

import { cn } from '@/utils/shadcn-ui/utils';
// CUSTOM: Dismiss the popover when the window blurs (a click into another iframe)
import { useDismissOnWindowBlur } from '@/hooks/use-dismiss-on-window-blur.hook';
// CUSTOM: Shared portal-container factory (also used by tooltip.tsx) so this workaround is defined once
import { createPortalContainerContext } from '@/context/portal-container.context';
// CUSTOM: Import direction helper for RTL support
import { Direction, readDirection } from '@/utils/dir-helper.util';
// CUSTOM: Import shared z-index constant to ensure popovers stack above the dock
import { Z_INDEX_ABOVE_DOCK } from '@/components/z-index';

/**
 * The Popover component displays rich content in a portal, triggered by a button. This component is
 * built on Radix UI's Popover component and styled by Shadcn UI.
 *
 * @see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/popover}
 * @see Radix UI Documentation: {@link https://www.radix-ui.com/primitives/docs/components/popover}
 */
function Popover({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />;
}

/** @inheritdoc Popover */
function PopoverTrigger({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Trigger>) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
}

/* #region CUSTOM PopoverPortalContainerProvider — let descendant PopoverContent portal into a custom container instead of document.body */
const { PortalContainerProvider, usePortalContainer: usePopoverPortalContainer } =
  createPortalContainerContext();

// CUSTOM: expand JSDoc — state the provider's contract and give a usage example. The shared factory
// carries the general rationale, so this keeps only what a popover caller needs.
/**
 * Keeps descendant {@link PopoverContent} inside `container` instead of `document.body`. Use it
 * whenever a popover's trigger sits inside an ancestor that owns a focus trap or a
 * dismiss-on-outside-click layer (`DialogContent`, `DropdownMenuContent`, …), which would otherwise
 * pull focus out of the popover or treat a click inside it as an outside click.
 *
 * Contract:
 *
 * - Pass `null` for `container` until the ancestor element exists (the initial state of a
 *   ref-callback `useState`) to keep Radix's `document.body` default; once it exists, later opens
 *   portal into it.
 * - The ancestor must wrap this provider, not the other way round, so only its own descendants are
 *   redirected.
 * - Only affects popovers mounted as React descendants; already-open popovers are not re-portalled.
 *
 * `TooltipPortalContainerProvider` in `tooltip.tsx` does the same for tooltips.
 *
 * @example
 *
 * ```tsx
 * const [dialogEl, setDialogEl] = useState<HTMLDivElement | null>(null);
 *
 * <Dialog open={isOpen} onOpenChange={setIsOpen}>
 *   <DialogContent ref={setDialogEl}>
 *     <PopoverPortalContainerProvider container={dialogEl}>
 *       <BookChapterControl ... />
 *     </PopoverPortalContainerProvider>
 *   </DialogContent>
 * </Dialog>;
 * ```
 */
const PopoverPortalContainerProvider = PortalContainerProvider;
/* #endregion CUSTOM */

// CUSTOM: expand JSDoc — document the default height cap and scroller, what they clip, and how to
// opt out, so call sites know the content is a scroll container.
/**
 * @inheritdoc Popover
 *
 * By default the content is capped to the height Radix has available on whichever side it lands
 * (`max-h-(--radix-popover-content-available-height)`) and scrolls whatever does not fit
 * (`overflow-y-auto`, plus `overflow-x-hidden` so the y-axis scroller cannot promote the x-axis to
 * `auto`). Three consequences to know about:
 *
 * - The content is a scroll container, so a floating child that is not portaled out gets clipped
 *   rather than overflowing. Floating children must portal out to escape the scroller; Radix
 *   content does by default, so don't render one inline.
 * - A child whose own `overflow` is not `visible` shrinks inside the capped flex column on its
 *   own, because that gives it an automatic minimum size of 0 — a `Command`/`CommandList` pair
 *   keeps its search input in place and scrolls the list with no extra classes. A child that does
 *   NOT manage its own overflow is sized by its content instead, so it holds the column open and
 *   the outer scroller here is what makes the overspill reachable.
 * - A `Popover.Arrow` sits outside the content's box, so the scroller clips it. A popover with an
 *   arrow opts out (`tw:max-h-[none] tw:overflow-visible`; the brackets matter: `cn` doesn't treat
 *   the unbracketed `max-h-none` as replacing the default cap, so both classes would remain) and
 *   scrolls an inner wrapper instead.
 *
 * Pass `className` to override any of these.
 */
// CUSTOM: Carries no content-zoom marker and reads no zoom area, so this pop-up keeps interface
// scale when opened from zoomed content; pop-ups never follow content zoom (see ContentZoomRoot).
function PopoverContent({
  className,
  align = 'center',
  sideOffset = 4,
  // CUSTOM: Destructure style so we can merge the shared z-index constant into it
  style,
  // CUSTOM: Destructure ref (a regular prop in React 19) and onCloseAutoFocus so
  // useDismissOnWindowBlur can compose them with its own
  ref,
  onCloseAutoFocus,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Content>) {
  // CUSTOM: Read document direction to support RTL layouts
  const dir: Direction = readDirection();
  // CUSTOM: Read portal container override (see PopoverPortalContainerProvider above) so nested
  // popovers stay inside modal dialogs. The hook already resolves "no provider in scope" to
  // undefined, which is what Radix's Portal wants for its document.body default, so nothing here
  // has to coalesce it.
  const portalContainer = usePopoverPortalContainer();
  // CUSTOM: Added useDismissOnWindowBlur so the popover closes when the window loses focus. A click
  // into another iframe never reaches this document, so the window's blur stands in for the outside
  // press; see the hook's TSDoc. The press targets the content's parent, so a dialog hosting this
  // popover (via PopoverPortalContainerProvider) sees an inside press and stays open. The returned
  // ref callback also forwards the caller's ref, and the returned onCloseAutoFocus also keeps focus
  // out of another frame on close and, after the OS window was deactivated, returns focus to the
  // trigger itself, while still calling the caller's handler.
  const blurDismissProps = useDismissOnWindowBlur({ ref, onCloseAutoFocus });
  return (
    // CUSTOM: When a PopoverPortalContainerProvider is in scope, portal into its container
    // instead of the default document.body so nested popovers stay inside modal dialogs.
    <PopoverPrimitive.Portal container={portalContainer}>
      <PopoverPrimitive.Content
        data-slot="popover-content"
        // CUSTOM: ref and onCloseAutoFocus from useDismissOnWindowBlur (it finds the content's
        // parent, keeps focus out of another frame on close and restores the trigger after the OS
        // window was deactivated)
        {...blurDismissProps}
        align={align}
        sideOffset={sideOffset}
        className={cn(
          // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation; removed tw:z-50 to use shared constant below
          // CUSTOM: Added tw:max-h-(--radix-popover-content-available-height), tw:overflow-y-auto,
          // and tw:overflow-x-hidden to cap the popover at the space Radix actually has on
          // whichever side it lands and to scroll whatever does not fit. A trigger sitting low in
          // its container makes Radix flip the popover upward, and uncapped content then overruns
          // the top of the web view's iframe, which clips it away with no way to scroll to it.
          // Defaulting the cap and the y-axis scroller together keeps every call site capped
          // without each one having to remember the pair, and keeps the cap from silently clipping
          // content that has no scroller of its own. overflow-x-hidden belongs to the same set
          // because CSS promotes a `visible` axis to `auto` when the other axis is not `visible`,
          // so a y-axis scroller on its own would grow a horizontal scrollbar on every popover.
          // Call sites can still override any of the three.
          'pr-twp tw:flex tw:max-h-(--radix-popover-content-available-height) tw:w-72 tw:overflow-x-hidden tw:overflow-y-auto tw:origin-(--radix-popover-content-transform-origin) tw:flex-col tw:gap-2.5 tw:rounded-lg tw:bg-popover tw:p-2.5 tw:text-sm tw:text-popover-foreground tw:shadow-md tw:ring-1 tw:ring-foreground/10 tw:outline-hidden tw:duration-100 tw:data-[side=bottom]:slide-in-from-top-2 tw:data-[side=left]:slide-in-from-right-2 tw:data-[side=right]:slide-in-from-left-2 tw:data-[side=top]:slide-in-from-bottom-2 tw:data-open:animate-in tw:data-open:fade-in-0 tw:data-open:zoom-in-95 tw:data-closed:animate-out tw:data-closed:fade-out-0 tw:data-closed:zoom-out-95',
          className,
        )}
        // CUSTOM: z-index uses shared constant instead of default tw:z-50, ensuring popover renders above the dock
        style={{ zIndex: Z_INDEX_ABOVE_DOCK, ...style }}
        // CUSTOM: Apply document direction for RTL layout support
        dir={dir}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}

/** @inheritdoc Popover */
function PopoverAnchor({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Anchor>) {
  return <PopoverPrimitive.Anchor data-slot="popover-anchor" {...props} />;
}

/** @inheritdoc Popover */
function PopoverHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="popover-header"
      // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation
      className={cn('pr-twp tw:flex tw:flex-col tw:gap-0.5 tw:text-sm', className)}
      {...props}
    />
  );
}

/** @inheritdoc Popover */
function PopoverTitle({ className, ...props }: React.ComponentProps<'h2'>) {
  return (
    <div
      data-slot="popover-title"
      // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation
      className={cn('pr-twp tw:font-medium', className)}
      {...props}
    />
  );
}

/** @inheritdoc Popover */
function PopoverDescription({ className, ...props }: React.ComponentProps<'p'>) {
  return (
    <p
      data-slot="popover-description"
      // CUSTOM: Added pr-twp to apply Platform.Bible's Tailwind CSS scope isolation
      className={cn('pr-twp tw:text-muted-foreground', className)}
      {...props}
    />
  );
}

export {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  // CUSTOM: export `PopoverPortalContainerProvider` alongside the standard shadcn exports
  PopoverPortalContainerProvider,
  PopoverTitle,
  PopoverTrigger,
};
