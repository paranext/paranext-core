/**
 * The parts a tool's occurrences share wherever they show, so Biblical terms and the Dictionary
 * look and work alike under each choice of the Occurrences design option: the occurrences over the
 * tool's list (Drill down in the list) or in a drawer over it (Drawer over the list), and the
 * collapsible chapter headings of a list that groups its occurrences.
 */
import { Button } from 'platform-bible-react';
import { ArrowLeft, ChevronDown, ChevronRight, X } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';

const STRINGS = {
  closeList: 'Close the occurrences list',
  closeListTooltip: 'Close the occurrences list (Esc)',
  closeDrawer: 'Close the occurrences drawer',
  closeDrawerTooltip: 'Close the occurrences drawer (Esc)',
  resizeDrawer: 'Resize the occurrences drawer',
  groupCount: '{count} results',
};

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));

/** The drawer's narrowest width, and how far an arrow key on its handle resizes it. */
const DRAWER_MIN_WIDTH = 260;
const DRAWER_KEY_STEP = 24;
/**
 * Below this width the drawer's found occurrences show their found words alone, with no verse
 * around them; those with nothing found keep their whole verse, to decide on.
 */
const WORD_ONLY_BELOW = 320;
/** The drawer's width as last resized, kept for the session; unset, it leaves the strip showing. */
let drawerWidthForSession: number | undefined;

/**
 * How much of the list stays showing to the left of the drawer: up to the end of its rows' leading
 * strip, the element marked `data-found-end` (a term's found mark and count, a sense's count),
 * measured in the list's area.
 */
function stripEnd(area: HTMLElement): number {
  const end = area.querySelector('[data-found-end]');
  if (!end) return 72;
  return Math.ceil(end.getBoundingClientRect().right - area.getBoundingClientRect().left) + 4;
}

/**
 * A tool's occurrences over its list, in the list's area (its parent, positioned): covering it, as
 * Drill down in the list shows them, with Back and ✕ (or Esc) to return to the list; or with
 * `isDrawer` sliding in from the right as a drawer, resizable from its start edge, that leaves the
 * list's leading strip (`data-found-end`) showing and clickable beside it, closed with ✕ or Esc.
 * The list stays mounted underneath, so going back finds it as it was left.
 *
 * The header has the `title`, a `subtitle` line and the summary, which the occurrences portal into
 * the element `children` is given; the `toolbar` (scope and actions) is a row under it. A narrow
 * drawer tells `children` to show found occurrences by their words alone (`isWordOnly`), measured
 * live as it is resized.
 */
export function OccurrencesOverList({
  label,
  title,
  subtitle,
  toolbar,
  backLabel,
  isDrawer = false,
  onBack,
  children,
}: {
  /** The region's accessible name. */
  label: string;
  title: ReactNode;
  subtitle?: ReactNode;
  toolbar?: ReactNode;
  /** The Back button's label, naming the list it returns to. */
  backLabel: string;
  isDrawer?: boolean;
  onBack: () => void;
  /**
   * The occurrences, given the header's element to show their summary in, and whether found ones
   * show their words alone.
   */
  children: (slots: {
    summaryContainer: HTMLElement | undefined;
    isWordOnly: boolean;
  }) => ReactNode;
}) {
  const [summarySlot, setSummarySlot] = useState<HTMLElement | undefined>(undefined);
  // React refs start as null until the element mounts.
  // eslint-disable-next-line no-null/no-null
  const sectionRef = useRef<HTMLElement>(null);
  // Esc from the occurrences, or from the list they cover, goes back to the list. Caught before the
  // occurrences' own Esc (which ends the highlight) and the list's.
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      const area = sectionRef.current?.parentElement;
      if (
        event.key !== 'Escape' ||
        !(event.target instanceof Node) ||
        !area?.contains(event.target)
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      onBackRef.current();
    };
    document.addEventListener('keydown', handleEscape, true);
    return () => document.removeEventListener('keydown', handleEscape, true);
  }, []);
  // The drawer's room: the list's area, less the strip it leaves showing.
  const [room, setRoom] = useState({ areaWidth: 0, stripEnd: 0 });
  useEffect(() => {
    const area = sectionRef.current?.parentElement;
    if (!isDrawer || !area) return undefined;
    const measure = () => setRoom({ areaWidth: area.clientWidth, stripEnd: stripEnd(area) });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    return () => observer.disconnect();
  }, [isDrawer]);
  // The drawer's own width as it shows, for its found occurrences' words alone while narrow.
  const [shownWidth, setShownWidth] = useState(0);
  useEffect(() => {
    const section = sectionRef.current;
    if (!isDrawer || !section) return undefined;
    const observer = new ResizeObserver(() => setShownWidth(section.offsetWidth));
    observer.observe(section);
    return () => observer.disconnect();
  }, [isDrawer]);
  const isWordOnly = isDrawer && shownWidth > 0 && shownWidth < WORD_ONLY_BELOW;
  const [chosenWidth, setChosenWidth] = useState(drawerWidthForSession);
  const maxWidth = Math.max(room.areaWidth - room.stripEnd, 0);
  const minWidth = Math.min(DRAWER_MIN_WIDTH, maxWidth);
  const width = Math.round(Math.min(Math.max(chosenWidth ?? maxWidth, minWidth), maxWidth));
  const resizeTo = (next: number) => {
    const clamped = Math.round(Math.min(Math.max(next, minWidth), maxWidth));
    drawerWidthForSession = clamped;
    setChosenWidth(clamped);
  };
  return (
    <section
      ref={sectionRef}
      aria-label={label}
      className={`tw:absolute tw:inset-y-0 tw:end-0 tw:z-20 tw:flex tw:flex-col tw:bg-background ${
        isDrawer
          ? 'tw:animate-in tw:border-s tw:shadow-[-6px_0_16px_-8px_rgb(0_0_0/0.25)] tw:duration-200 tw:slide-in-from-right'
          : 'tw:start-0'
      }`}
      // Until the area is measured, the drawer takes all but the strip's usual width.
      style={isDrawer ? { width: room.areaWidth ? width : 'calc(100% - 72px)' } : undefined}
    >
      {isDrawer && (
        // A drag handle on the drawer's start edge; the arrow keys resize it too. It follows the
        // WAI-ARIA window splitter pattern, a focusable separator, which jsx-a11y counts as
        // non-interactive.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={STRINGS.resizeDrawer}
          aria-valuemin={minWidth}
          aria-valuemax={maxWidth}
          aria-valuenow={width}
          // A window splitter is focusable, for its keyboard resize.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          onPointerDown={(event) => {
            event.preventDefault();
            const handle = event.currentTarget;
            handle.setPointerCapture(event.pointerId);
            const startX = event.clientX;
            const startWidth = width;
            const move = (moved: PointerEvent) => resizeTo(startWidth + startX - moved.clientX);
            const end = () => {
              handle.removeEventListener('pointermove', move);
              handle.removeEventListener('pointerup', end);
              handle.removeEventListener('pointercancel', end);
            };
            handle.addEventListener('pointermove', move);
            handle.addEventListener('pointerup', end);
            handle.addEventListener('pointercancel', end);
          }}
          onKeyDown={(event) => {
            let next: number | undefined;
            if (event.key === 'ArrowLeft') next = width + DRAWER_KEY_STEP;
            else if (event.key === 'ArrowRight') next = width - DRAWER_KEY_STEP;
            else if (event.key === 'Home') next = maxWidth;
            else if (event.key === 'End') next = minWidth;
            if (next === undefined) return;
            event.preventDefault();
            resizeTo(next);
          }}
          className="tw:group/handle tw:absolute tw:inset-y-0 tw:-start-1.5 tw:z-10 tw:flex tw:w-3 tw:cursor-col-resize tw:touch-none tw:items-center tw:justify-center tw:outline-none"
        >
          <span className="tw:h-10 tw:w-1 tw:rounded-full tw:bg-border tw:group-hover/handle:bg-ring tw:group-focus-visible/handle:bg-ring tw:group-focus-visible/handle:ring-2 tw:group-focus-visible/handle:ring-ring" />
        </div>
      )}
      {/* Narrow, Back shows its arrow only. */}
      <div className="tw:@container tw:flex tw:shrink-0 tw:items-start tw:gap-1.5 tw:border-b tw:bg-muted/40 tw:px-3 tw:py-2">
        <div className="tw:min-w-0 tw:flex-1">
          {title}
          {subtitle && <p className="tw:m-0 tw:text-xs tw:text-muted-foreground">{subtitle}</p>}
          <div ref={(element) => setSummarySlot(element ?? undefined)} />
        </div>
        {/* The drawer leaves the list showing beside it, so it needs no way back but ✕. */}
        {!isDrawer && (
          <Button
            variant="outline"
            size="sm"
            className="tw:shrink-0 tw:px-2 tw:@min-[20rem]:px-2.5"
            aria-label={backLabel}
            title={backLabel}
            onClick={onBack}
          >
            <ArrowLeft />
            <span className="tw:hidden tw:@min-[20rem]:inline">{backLabel}</span>
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="tw:size-7 tw:shrink-0"
          aria-label={isDrawer ? STRINGS.closeDrawer : STRINGS.closeList}
          title={isDrawer ? STRINGS.closeDrawerTooltip : STRINGS.closeListTooltip}
          onClick={onBack}
        >
          <X />
        </Button>
      </div>
      {toolbar && (
        <div className="tw:flex tw:shrink-0 tw:flex-wrap tw:items-center tw:gap-2 tw:border-b tw:px-3 tw:py-1">
          {toolbar}
        </div>
      )}
      <div className="tw:flex tw:min-h-0 tw:flex-1 tw:flex-col">
        {children({ summaryContainer: summarySlot, isWordOnly })}
      </div>
    </section>
  );
}

/**
 * Which of a list's chapter groups are collapsed; all start expanded. The group of the selected
 * occurrence (see `setSelectedGroup`, called while rendering) always shows, and reaching it (a
 * change of `selectionKey`: a step, a click or the arrow keys) expands it for good.
 */
export function useCollapsibleGroups(selectionKey: unknown) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const selectedGroupRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    const reached = selectedGroupRef.current;
    if (reached && collapsed.has(reached))
      setCollapsed(new Set([...collapsed].filter((key) => key !== reached)));
  }, [collapsed, selectionKey]);
  return {
    setSelectedGroup: (key: string | undefined) => {
      selectedGroupRef.current = key;
    },
    isExpanded: (key: string) => !collapsed.has(key) || key === selectedGroupRef.current,
    toggle: (key: string) =>
      setCollapsed((was) =>
        was.has(key) ? new Set([...was].filter((each) => each !== key)) : new Set([...was, key]),
      ),
  };
}

/** A chapter group's heading: a chevron to collapse or expand it, its name and its count. */
export function CollapsibleGroupHeading({
  label,
  count,
  isExpanded,
  onToggle,
}: {
  label: string;
  count: number;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  return (
    <h3 className="tw:m-0 tw:border-b tw:pt-2 tw:text-sm tw:font-semibold">
      <button
        type="button"
        aria-expanded={isExpanded}
        onClick={onToggle}
        className="tw:flex tw:w-full tw:items-center tw:gap-1 tw:rounded-sm tw:px-1 tw:py-1 tw:text-start tw:hover:bg-muted/50 tw:focus-visible:outline-2 tw:focus-visible:outline-ring"
      >
        {isExpanded ? (
          <ChevronDown className="tw:size-4 tw:shrink-0 tw:text-muted-foreground" />
        ) : (
          <ChevronRight className="tw:size-4 tw:shrink-0 tw:text-muted-foreground tw:rtl:rotate-180" />
        )}
        <span className="tw:min-w-0 tw:flex-1 tw:truncate">{label}</span>
        <span
          className="tw:shrink-0 tw:text-xs tw:font-normal tw:text-muted-foreground tw:tabular-nums"
          title={fill(STRINGS.groupCount, { count })}
        >
          {count}
        </span>
      </button>
    </h3>
  );
}
