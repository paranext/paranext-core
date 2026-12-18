/**
 * The header of a full view's dialog (Version history's full history, Biblical terms expanded): its
 * title at the start, Close in the centre, and an ✕ at the end. Both close the view.
 */
import { Button, DialogDescription, DialogHeader, DialogTitle } from 'platform-bible-react';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';

const STRINGS = { close: 'Close' };

export function FullViewHeader({
  title,
  titleAside,
  description,
  onClose,
}: {
  title: ReactNode;
  /** A compact control beside the title, such as which list the view shows. */
  titleAside?: ReactNode;
  /** For screen readers: what the view shows. */
  description: string;
  onClose: () => void;
}) {
  return (
    <DialogHeader className="tw:relative tw:flex tw:min-h-12 tw:flex-row tw:items-center tw:border-b tw:px-4 tw:py-2">
      <DialogTitle className="tw:flex tw:items-center tw:gap-2">{title}</DialogTitle>
      {titleAside && (
        <div className="tw:ms-2 tw:flex tw:items-center tw:text-xs tw:font-medium tw:text-muted-foreground">
          {titleAside}
        </div>
      )}
      <DialogDescription className="tw:sr-only">{description}</DialogDescription>
      <Button
        size="sm"
        className="tw:absolute tw:start-1/2 tw:h-7 tw:-translate-x-1/2 tw:px-3 tw:rtl:translate-x-1/2"
        onClick={onClose}
      >
        {STRINGS.close}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="tw:ms-auto tw:size-7"
        aria-label={STRINGS.close}
        title={STRINGS.close}
        onClick={onClose}
      >
        <X className="tw:size-4" />
      </Button>
    </DialogHeader>
  );
}
