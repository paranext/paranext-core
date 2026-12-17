/**
 * The header and footer the combined window's step-by-step dialogs share (Export to PDF and New
 * project), so both read as one family: a bordered header with the title, an optional description
 * line, the dialog's own controls (such as its steps) and the close button at the end; and a
 * bordered, tinted footer with an optional note or link at the start and the buttons at the end,
 * secondary ones (Cancel, Back) as outline buttons before the primary one.
 *
 * Use them in a pbr `DialogContent` with `showCloseButton={false}`, `tw:p-0` and `tw:gap-0`, as a
 * flex column whose body takes the rest of the height.
 */
import { Button, cn, DialogDescription, DialogTitle } from 'platform-bible-react';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';

export function CombinedDialogHeader({
  title,
  description,
  isDescriptionShown = false,
  closeLabel,
  onClose,
  className,
  titleClassName,
  children,
}: {
  title: ReactNode;
  /** Read by screen readers always; shown as a line under the title when `isDescriptionShown`. */
  description: ReactNode;
  isDescriptionShown?: boolean;
  closeLabel: string;
  onClose: () => void;
  /** Extra classes for the header row, such as container-query layout changes. */
  className?: string;
  /** Extra classes for the title and its description, such as hiding them when narrow. */
  titleClassName?: string;
  /** The dialog's own controls between the title and the close button. */
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        'tw:flex tw:flex-wrap tw:items-center tw:gap-x-3 tw:gap-y-1.5 tw:border-b tw:px-4 tw:py-2.5',
        className,
      )}
    >
      <div className={cn('tw:flex tw:shrink-0 tw:flex-col', titleClassName)}>
        <DialogTitle className="tw:text-base tw:font-semibold tw:whitespace-nowrap">
          {title}
        </DialogTitle>
        <DialogDescription
          className={isDescriptionShown ? 'tw:text-xs tw:text-muted-foreground' : 'tw:sr-only'}
        >
          {description}
        </DialogDescription>
      </div>
      {children}
      <Button
        variant="ghost"
        size="icon-sm"
        className="tw:ms-auto tw:shrink-0"
        aria-label={closeLabel}
        onClick={onClose}
      >
        <X />
      </Button>
    </div>
  );
}

export function CombinedDialogFooter({
  start,
  children,
}: {
  /** A note or link at the footer's start, such as a problem to fix or Give feedback. */
  start?: ReactNode;
  /** The buttons: secondary ones first as outline buttons, the primary one last. */
  children: ReactNode;
}) {
  return (
    <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-end tw:gap-2 tw:rounded-b-xl tw:border-t tw:bg-muted/50 tw:px-4 tw:py-2.5">
      {start && <div className="tw:me-auto tw:flex tw:min-w-0 tw:items-center">{start}</div>}
      {children}
    </div>
  );
}
