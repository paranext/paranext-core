import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from 'radix-ui';

import { cn } from '@/utils/shadcn-ui/utils';

/**
 * Style variants for the Button component.
 *
 * @see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/button}
 */
// CUSTOM: Added TSDoc comment with link to upstream shadcn/ui documentation.
const buttonVariants = cva(
  // CUSTOM: Added 'pr-twp' at the front of the base class string to apply Platform.Bible's
  // Tailwind CSS scope isolation. All Button instances inherit this via buttonVariants.
  // CUSTOM: Moved the pressed-state nudge off 'tw:active:not-aria-[haspopup]:translate-y-px' onto
  // 'transform'. Every Tailwind translate utility writes the same '--tw-translate-y', so the nudge
  // replaced a caller's centering translate rather than adding to it. The browser applies
  // 'translate', 'rotate' and 'scale' before 'transform', so those compose (a caller 'rotate-*' or
  // 'scale-*' does rotate or scale the 1px); caller 'skew-*', 'rotate-x/y/z-*', 'transform*'
  // utilities and inline style transforms still override it.
  // CUSTOM: Added the tw:not-[:where([data-quiet-focus])]: condition to the focus-visible border
  // and ring-3, so neither shows while the button carries data-quiet-focus. That attribute marks
  // focus returned by a menu the user closed with the pointer (see hideFocusRing in focus.util.ts).
  // ':where' keeps the specificity of a plain focus-visible, so aria-invalid and dark styles still win.
  // CUSTOM: Put the focus-visible ring color 'ring-ring/50' behind the same data-quiet-focus
  // condition, so a quiet-focused button keeps the ring color a caller gave it (for example
  // 'tw:ring-blue-500') instead of switching to the focus color. The specificity and emission order
  // are unchanged, so aria-invalid's ring color still wins under keyboard focus.
  'pr-twp tw:group/button tw:inline-flex tw:shrink-0 tw:items-center tw:justify-center tw:rounded-lg tw:border tw:border-transparent tw:bg-clip-padding tw:text-sm tw:font-medium tw:whitespace-nowrap tw:transition-all tw:outline-none tw:select-none tw:not-[:where([data-quiet-focus])]:focus-visible:border-ring tw:not-[:where([data-quiet-focus])]:focus-visible:ring-3 tw:not-[:where([data-quiet-focus])]:focus-visible:ring-ring/50 tw:active:not-aria-[haspopup]:transform-[translateY(1px)] tw:disabled:pointer-events-none tw:disabled:opacity-50 tw:aria-invalid:border-destructive tw:aria-invalid:ring-3 tw:aria-invalid:ring-destructive/20 tw:dark:aria-invalid:border-destructive/50 tw:dark:aria-invalid:ring-destructive/40 tw:[&_svg]:pointer-events-none tw:[&_svg]:shrink-0 tw:[&_svg:not([class*=size-])]:size-4',
  {
    variants: {
      variant: {
        default: 'tw:bg-primary tw:text-primary-foreground tw:[a]:hover:bg-primary/80',
        // CUSTOM: Added 'tw:dark:not-[:where([data-quiet-focus])]:focus-visible:border-ring'. The
        // variant's own 'tw:dark:border-input' is as specific as the base focus border and comes
        // later, so in the dark theme keyboard focus never drew the ring-colored border. The 'dark:'
        // copy is one class more specific than 'tw:dark:border-input', so it wins even where the app
        // emits that utility again later; it keeps the data-quiet-focus condition, and
        // 'tw:dark:aria-invalid:border-destructive/50' (as specific, emitted after it) still wins.
        outline:
          'tw:border-border tw:bg-background tw:hover:bg-muted tw:hover:text-foreground tw:aria-expanded:bg-muted tw:aria-expanded:text-foreground tw:dark:border-input tw:dark:not-[:where([data-quiet-focus])]:focus-visible:border-ring tw:dark:bg-input/30 tw:dark:hover:bg-input/50',
        secondary:
          'tw:bg-secondary tw:text-secondary-foreground tw:hover:bg-secondary/80 tw:aria-expanded:bg-secondary tw:aria-expanded:text-secondary-foreground',
        ghost:
          'tw:hover:bg-muted tw:hover:text-foreground tw:aria-expanded:bg-muted tw:aria-expanded:text-foreground tw:dark:hover:bg-muted/50',
        // CUSTOM: Added the same data-quiet-focus condition to the focus-visible border and ring
        // colors as the base classes above have, so they replace the base ones in tailwind-merge and
        // leave a caller's ring color alone while the button is quiet-focused
        destructive:
          'tw:bg-destructive/10 tw:text-destructive tw:hover:bg-destructive/20 tw:not-[:where([data-quiet-focus])]:focus-visible:border-destructive/40 tw:not-[:where([data-quiet-focus])]:focus-visible:ring-destructive/20 tw:dark:bg-destructive/20 tw:dark:hover:bg-destructive/30 tw:dark:not-[:where([data-quiet-focus])]:focus-visible:ring-destructive/40',
        link: 'tw:text-primary tw:underline-offset-4 tw:hover:underline',
        // CUSTOM: Added 'subtle' variant — no background, muted color at rest, foreground on hover.
        // Use when a button should visually recede into the layout by default.
        subtle: 'tw:text-muted-foreground tw:hover:text-foreground',
      },
      size: {
        default:
          'tw:h-8 tw:gap-1.5 tw:px-2.5 tw:has-data-[icon=inline-end]:pe-2 tw:has-data-[icon=inline-start]:ps-2',
        // CUSTOM: Renamed 'var(--radius-md)' to 'var(--tw-radius-md)' in the rounding utilities for
        // the sizes that clamp their radius. 'src/index.css' imports Tailwind with 'prefix(tw)',
        // which emits every '@theme' variable under a 'tw' prefix, so the boilerplate's unprefixed
        // name resolves to nothing. That invalidates the whole 'min()' and leaves those sizes with
        // square corners.
        xs: 'tw:h-6 tw:gap-1 tw:rounded-[min(var(--tw-radius-md),10px)] tw:px-2 tw:text-xs tw:in-data-[slot=button-group]:rounded-lg tw:has-data-[icon=inline-end]:pe-1.5 tw:has-data-[icon=inline-start]:ps-1.5 tw:[&_svg:not([class*=size-])]:size-3',
        sm: 'tw:h-7 tw:gap-1 tw:rounded-[min(var(--tw-radius-md),12px)] tw:px-2.5 tw:text-[0.8rem] tw:in-data-[slot=button-group]:rounded-lg tw:has-data-[icon=inline-end]:pe-1.5 tw:has-data-[icon=inline-start]:ps-1.5 tw:[&_svg:not([class*=size-])]:size-3.5',
        lg: 'tw:h-9 tw:gap-1.5 tw:px-2.5 tw:has-data-[icon=inline-end]:pe-2 tw:has-data-[icon=inline-start]:ps-2',
        icon: 'tw:size-8',
        'icon-xs':
          'tw:size-6 tw:rounded-[min(var(--tw-radius-md),10px)] tw:in-data-[slot=button-group]:rounded-lg tw:[&_svg:not([class*=size-])]:size-3',
        'icon-sm':
          'tw:size-7 tw:rounded-[min(var(--tw-radius-md),12px)] tw:in-data-[slot=button-group]:rounded-lg',
        'icon-lg': 'tw:size-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

/**
 * Props for the Button component.
 *
 * @see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/button}
 */
// CUSTOM: Added ButtonProps interface exporting the combined props type so callers can type
// button-related props without importing VariantProps directly.
export interface ButtonProps
  extends React.ComponentProps<'button'>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

/**
 * The Button component displays a button or a component that looks like a button. The component is
 * built and styled by Shadcn UI.
 *
 * To restyle its focus ring or border through `className`, write the class with the variant
 * `tw:not-[:where([data-quiet-focus])]:focus-visible:` (for example
 * `tw:not-[:where([data-quiet-focus])]:focus-visible:ring-0`), as the Button's own focus classes
 * are. A plain `tw:focus-visible:` class can lose to them, since tailwind-merge treats the two
 * variants as different and keeps both.
 *
 * @see Shadcn UI Documentation: {@link https://ui.shadcn.com/docs/components/button}
 */
// CUSTOM: Added TSDoc comment with link to upstream shadcn/ui documentation.
// CUSTOM: Documented the focus-ring override variant, because the data-quiet-focus condition on
// the focus classes below means a plain focus-visible override can lose to them
function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : 'button';

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
