/**
 * The list of a highlight's matches beside the project text, such as a term's or a sense's
 * occurrences: a panel at the end of the editor's column, which narrows the text instead of
 * covering it.
 */
import { Button } from 'platform-bible-react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { type PointerEvent, type ReactNode, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useCombinedEditor } from './combined-editor.context';

const STRINGS = { resize: 'Drag to resize', close: 'Close' };

/** The panel's width when it opens, as a share of the editor's width. */
const DEFAULT_SHARE = 1 / 3;
/** The panel's least width, in pixels, and its greatest, as a share of the editor's width. */
const MIN_PX = 240;
const MAX_SHARE = 2 / 3;

/** The width of the element, kept as it was while it measures 0 (hidden). */
function useWidth(element: HTMLElement | undefined) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    if (!element) return undefined;
    const update = (next: number) => {
      if (next > 0) setWidth(next);
    };
    update(element.offsetWidth);
    const observer = new ResizeObserver(([entry]) => update(entry?.contentRect.width ?? 0));
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);
  return width;
}

/**
 * Renders into the editor's highlight panel slot, beside the project text, at 1/3 of the editor's
 * width; its start edge drags to resize it. The bet that owns the highlight renders it, so the
 * panel's content keeps the bet's own state even though it shows in the editor. Renders nothing
 * until the editor has mounted the slot.
 */
export function HighlightPanel({
  title,
  actions,
  onClose,
  expansion,
  children,
}: {
  /** The heading in the panel's own bar. */
  title: ReactNode;
  /** Controls for the panel's content, on a row under its bar. */
  actions?: ReactNode;
  /** Ends the highlight, as Close in the editor's bar does: Escape in the panel calls it. */
  onClose: () => void;
  /**
   * A button on the panel's start edge, centred, that expands the panel over the project text and
   * collapses it again; without it the panel only sits beside the text.
   */
  expansion?: {
    isExpanded: boolean;
    onToggle: () => void;
    expandLabel: string;
    collapseLabel: string;
  };
  children: ReactNode;
}) {
  const { highlightPanelSlot, isHighlightPanelClosed, setHighlightPanelClosed } =
    useCombinedEditor();
  // The slot sits in a row with the text; the row is the width the share is of.
  const editorWidth = useWidth(highlightPanelSlot?.parentElement ?? undefined);
  const [share, setShare] = useState(DEFAULT_SHARE);
  const width = editorWidth
    ? Math.min(Math.max(share * editorWidth, MIN_PX), MAX_SHARE * editorWidth)
    : MIN_PX;

  // Its ✕ closes only the panel; the highlight's bar title opens it again.
  if (!highlightPanelSlot || isHighlightPanelClosed) return undefined;

  const startResize = (event: PointerEvent<HTMLDivElement>) => {
    const row = highlightPanelSlot.parentElement;
    if (!row) return;
    event.preventDefault();
    const grip = event.currentTarget;
    grip.setPointerCapture(event.pointerId);
    const move = (moveEvent: globalThis.PointerEvent) => {
      const box = row.getBoundingClientRect();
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

  const isExpanded = !!expansion?.isExpanded;
  const expansionLabel = isExpanded ? expansion?.collapseLabel : expansion?.expandLabel;
  return createPortal(
    // Escape anywhere in the panel closes it; the panel itself takes no input.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <aside
      data-highlight-panel
      data-expanded={isExpanded || undefined}
      // Expanded, it covers the text's row (the editor makes the row its containing block).
      className={`tw:flex tw:animate-in tw:flex-col tw:border-l tw:bg-background tw:font-sans tw:text-sm tw:text-foreground tw:duration-200 tw:slide-in-from-right-8 ${isExpanded ? 'tw:absolute tw:inset-0 tw:z-20' : 'tw:relative'}`}
      style={isExpanded ? undefined : { width }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        event.preventDefault();
        onClose();
      }}
    >
      {!isExpanded && (
        // The panel's start edge: drag it to resize the panel. A pointer drag has no keyboard
        // equivalent here; the panel keeps a usable default width.
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions
        <div
          onPointerDown={startResize}
          title={STRINGS.resize}
          className="tw:absolute tw:inset-y-0 tw:left-0 tw:z-10 tw:w-2 tw:-translate-x-1 tw:cursor-col-resize tw:hover:bg-ring/30"
        />
      )}
      {expansion && (
        // Straddles the start edge beside the text; expanded, it sits just inside the edge.
        <Button
          variant="outline"
          size="icon"
          className={`tw:absolute tw:top-1/2 tw:left-0 tw:z-20 tw:size-6 tw:-translate-y-1/2 tw:rounded-full tw:bg-background tw:shadow-sm ${isExpanded ? 'tw:ms-1' : 'tw:-translate-x-1/2'}`}
          aria-label={expansionLabel}
          aria-expanded={isExpanded}
          title={expansionLabel}
          onClick={expansion.onToggle}
        >
          {isExpanded ? (
            <ChevronRight className="tw:size-4" />
          ) : (
            <ChevronLeft className="tw:size-4" />
          )}
        </Button>
      )}
      <div className="tw:flex tw:min-h-11 tw:shrink-0 tw:items-center tw:gap-2 tw:border-b tw:px-3 tw:py-1.5">
        <div className="tw:min-w-0 tw:flex-1 tw:text-sm tw:font-medium">{title}</div>
        <Button
          variant="ghost"
          size="icon"
          className="tw:size-7 tw:shrink-0"
          aria-label={STRINGS.close}
          title={STRINGS.close}
          onClick={() => setHighlightPanelClosed(true)}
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
    </aside>,
    highlightPanelSlot,
  );
}
