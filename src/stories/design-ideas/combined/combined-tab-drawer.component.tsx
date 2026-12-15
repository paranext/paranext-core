/**
 * A drawer inside a dock tab, over the tab's own content: the occurrences of a term or a sense,
 * listed over the list they were opened from.
 */
import { Button } from 'platform-bible-react';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';

const STRINGS = { close: 'Close' };

/**
 * Slides in from the tab's end edge and covers all of it but a strip at its start, so the list
 * under it shows where the user came from. Styled as the platform-bible-react drawer
 * (`direction="right"`), but positioned in the tab instead of the window and not modal: the project
 * text and the strip stay usable. Render it last in an element with `tw:relative`.
 */
export function TabDrawer({
  title,
  onClose,
  children,
}: {
  /** The heading in the drawer's own bar, before its close button. */
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    // Escape anywhere in the drawer closes it; the drawer itself takes no input.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <aside
      data-slot="drawer-content"
      className="tw:absolute tw:inset-y-0 tw:right-0 tw:flex tw:w-[calc(100%-2.5rem)] tw:animate-in tw:flex-col tw:rounded-l-xl tw:border-l tw:bg-popover tw:text-sm tw:text-popover-foreground tw:shadow-lg tw:duration-200 tw:slide-in-from-right"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        onClose();
      }}
    >
      <div className="tw:flex tw:min-h-11 tw:shrink-0 tw:items-center tw:gap-2 tw:border-b tw:px-3 tw:py-1.5">
        <div className="tw:min-w-0 tw:flex-1 tw:text-sm tw:font-medium">{title}</div>
        <Button
          variant="ghost"
          size="icon"
          className="tw:size-7 tw:shrink-0"
          aria-label={STRINGS.close}
          title={STRINGS.close}
          onClick={onClose}
        >
          <X className="tw:size-4" />
        </Button>
      </div>
      <div className="tw:min-h-0 tw:flex-1 tw:overflow-auto">{children}</div>
    </aside>
  );
}
