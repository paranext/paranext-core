import { Check } from 'lucide-react';
import { cn } from 'platform-bible-react';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

const CHECK_SIZE = 14;

/** `element`'s left edge from the page's, adding up offsets through its offset parents. */
function offsetLeftOnPage(element: HTMLElement) {
  let left = 0;
  let current: Element | null = element;
  while (current instanceof HTMLElement) {
    left += current.offsetLeft;
    current = current.offsetParent;
  }
  return left;
}

/**
 * "{label} ✓ {count}", or just the label while `count` is 0, for a row that is `position:
 * relative`, with its checkmark in line with the checkboxes of the column `columnHead` heads; at
 * the row's end while there is no such column.
 */
export function ColumnCheckCount({
  label,
  count,
  columnHead,
}: {
  /** Ends just before the checkmark. */
  label?: ReactNode;
  count: number;
  columnHead: HTMLElement | undefined;
}) {
  // React refs passed to DOM elements must be initialized with null, not undefined.
  // eslint-disable-next-line no-null/no-null
  const ref = useRef<HTMLSpanElement>(null);
  const [checkX, setCheckX] = useState<number>();
  useLayoutEffect(() => {
    const row = ref.current?.parentElement;
    if (!columnHead || !row) {
      setCheckX(undefined);
      return undefined;
    }
    // Layout offsets, not client rects: a dialog opens with a zoom, which scales client rects
    // and resizes nothing, so nothing would measure again once it settles.
    const measure = () => {
      // A row's checkbox, as heading and body cells pad differently; the heading while a search
      // leaves no row.
      const checkbox = columnHead.closest('table')?.querySelector('tbody button[role=checkbox]');
      const anchor = checkbox instanceof HTMLElement ? checkbox : columnHead;
      // Both from the page: the row need not be on the checkbox's chain of offset parents.
      setCheckX(offsetLeftOnPage(anchor) + anchor.offsetWidth / 2 - offsetLeftOnPage(row));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(columnHead);
    observer.observe(row);
    return () => observer.disconnect();
  }, [columnHead]);

  return (
    <span
      ref={ref}
      className="tw:pointer-events-none tw:absolute tw:top-1/2 tw:flex tw:-translate-y-1/2 tw:items-center tw:gap-1.5 tw:text-xs tw:text-muted-foreground"
      style={
        checkX === undefined ? { insetInlineEnd: '1.5rem' } : { left: checkX - CHECK_SIZE / 2 }
      }
    >
      {label && (
        <span className="tw:absolute tw:end-full tw:me-2 tw:whitespace-nowrap">{label}</span>
      )}
      {/* Nothing counted: only the label shows, in its usual place. */}
      <span className={cn('tw:flex tw:items-center tw:gap-1.5', count === 0 && 'tw:invisible')}>
        <Check size={CHECK_SIZE} aria-hidden />
        {count}
      </span>
    </span>
  );
}
