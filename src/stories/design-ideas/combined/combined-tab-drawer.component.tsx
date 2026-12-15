/**
 * A drawer inside a dock tab, over the tab's own content: the occurrences of a term or a sense,
 * listed over the list they were opened from.
 */
import { Button } from 'platform-bible-react';
import { X } from 'lucide-react';
import { type PointerEvent, type ReactNode, useLayoutEffect, useState } from 'react';

const STRINGS = { close: 'Close', resize: 'Drag to resize' };

/** The drawer's width when it opens, as a share of the tab's width. */
const DEFAULT_SHARE = 2 / 3;
/** The drawer's least width, in pixels, and its greatest, as a share of the tab's width. */
const MIN_PX = 240;
const MAX_SHARE = 0.95;

/** The width of the element's parent, kept as it was while it measures 0 (a hidden dock tab). */
function useParentWidth(element: HTMLElement | null) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const parent = element?.parentElement;
    if (!parent) return undefined;
    const update = (next: number) => {
      if (next > 0) setWidth(next);
    };
    update(parent.offsetWidth);
    const observer = new ResizeObserver(([entry]) => update(entry?.contentRect.width ?? 0));
    observer.observe(parent);
    return () => observer.disconnect();
  }, [element]);
  return width;
}

/**
 * Slides in from the tab's end edge over 2/3 of it, so the list under it shows where the user came
 * from; its start edge drags to resize it. Styled as the platform-bible-react drawer
 * (`direction="right"`), but positioned in the tab instead of the window and not modal: the project
 * text and the uncovered list stay usable. Render it last in an element with `tw:relative`.
 */
export function TabDrawer({
  title,
  actions,
  onClose,
  children,
}: {
  /** The heading in the drawer's own bar, before its close button. */
  title: ReactNode;
  /** Controls for the drawer's content, on a row under its bar. */
  actions?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  // React refs start as null until the element mounts; the state re-measures once it has.
  // eslint-disable-next-line no-null/no-null
  const [element, setElement] = useState<HTMLElement | null>(null);
  const tabWidth = useParentWidth(element);
  const [share, setShare] = useState(DEFAULT_SHARE);
  const width = tabWidth
    ? Math.min(Math.max(share * tabWidth, MIN_PX), MAX_SHARE * tabWidth)
    : `${(DEFAULT_SHARE * 100).toFixed(2)}%`;

  const startResize = (event: PointerEvent<HTMLDivElement>) => {
    const parent = element?.parentElement;
    if (!parent) return;
    event.preventDefault();
    const grip = event.currentTarget;
    grip.setPointerCapture(event.pointerId);
    const move = (moveEvent: globalThis.PointerEvent) => {
      const box = parent.getBoundingClientRect();
      if (box.width > 0) setShare((box.right - moveEvent.clientX) / box.width);
    };
    const end = () => {
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', end);
      grip.removeEventListener('pointercancel', end);
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
  };

  return (
    // Escape anywhere in the drawer closes it; the drawer itself takes no input.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <aside
      ref={setElement}
      data-slot="drawer-content"
      className="tw:absolute tw:inset-y-0 tw:right-0 tw:flex tw:animate-in tw:flex-col tw:rounded-l-xl tw:border-l tw:bg-popover tw:text-sm tw:text-popover-foreground tw:shadow-lg tw:duration-200 tw:slide-in-from-right"
      style={{ width }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        onClose();
      }}
    >
      {/* The drawer's start edge: drag it to resize the drawer. */}
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <div
        onPointerDown={startResize}
        title={STRINGS.resize}
        className="tw:absolute tw:inset-y-0 tw:left-0 tw:z-10 tw:w-2 tw:-translate-x-1 tw:cursor-col-resize tw:hover:bg-ring/30"
      />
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
      {actions && (
        <div className="tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-2 tw:border-b tw:px-3 tw:py-1.5">
          {actions}
        </div>
      )}
      <div className="tw:min-h-0 tw:flex-1 tw:overflow-auto">{children}</div>
    </aside>
  );
}
