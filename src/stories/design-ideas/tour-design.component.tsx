/*
 * Design idea: the onboarding tour as a set of post-it notes. A fork of the app's `Tour`
 * (`src/renderer/components/onboarding-tour/tour.component.tsx`) for the design stories, which
 * changes how it looks and what the user can do while it runs:
 *
 * - The step's text is a yellow post-it note with rough edges, which can be dragged aside.
 * - The rest of the window is dimmed more strongly than in the app's tour.
 * - Each step lets the user try a few controls in the lit part, marked with a dashed outline, and
 *   whatever they open (a menu, a popover, a dialog), which is lit as well. Nothing else can be
 *   clicked while the tour shows, and the pointer says so over it.
 * - A dialog a step knows about (Home, say) is lit, but only its marked controls can be used. The
 *   note moves beside it and explains it, with the step's own text folded into one line above.
 * - A step about a menu or picker opens it, and keeps room for it, so the note does not move when
 *   it opens or closes.
 * - A step can have no target (the welcome), which centers the note over the dimmed window.
 * - Skipping the tour ends on one more note, which says where to open it again.
 */
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Button, Z_INDEX_ONBOARDING_TOUR } from 'platform-bible-react';
import {
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

export type TourRect = { top: number; left: number; width: number; height: number };

/** One stop in the tour. */
export type TourDesignStep = {
  /** Stable key, so the note can tell steps apart when their text changes. */
  id: string;
  /** The element to spotlight; none centers the note over the dimmed window. */
  getTarget?: () => Element | null | undefined;
  title: string;
  description: ReactNode;
  /** Side of the target the note goes on. */
  side?: 'top' | 'bottom' | 'left' | 'right';
  /**
   * The controls in the lit part the user can try during this step, each marked with a dashed
   * outline. Everything else under the tour ignores the pointer, except what these open.
   */
  getAllowed?: () => Element[];
  /**
   * Controls in the lit part that show their tooltips on hover but cannot be used, unmarked (the
   * editor toolbar's other buttons, beside the ones the step lets the user try).
   */
  getHoverable?: () => Element[];
  /**
   * Opens what the step is about (a menu or picker), shortly after the step shows. It is closed
   * again when the step ends.
   */
  open?: () => void;
  /**
   * Where what this step opens will be, measured from the target. The note goes beside this room
   * from the start, on `side`, so it stays put when the menu opens and closes.
   */
  openedRoom?: (target: TourRect) => TourRect;
  /**
   * Which of the things the step's controls open are only shown: lit, but nothing in them can be
   * used (the user menu, whose settings would change the window the tour is showing; the editor's
   * Project menu). Given the opened surface's outermost element.
   */
  isShownOnly?: (surface: Element) => boolean;
  /** Dialogs the step's controls can open, which the note then explains. */
  dialogs?: TourDesignDialog[];
};

/**
 * A dialog a step's controls can open. While it is open the note goes beside it and says what it is
 * for, and only its marked controls can be used: the rest is lit, to look at.
 */
export type TourDesignDialog = {
  /** The dialog's accessible name, which tells it apart from the others. */
  name: string;
  title: string;
  description: ReactNode;
  /** The controls in it the user can try, each marked with a dashed outline. */
  getAllowed: (dialog: Element) => Element[];
};

const STRINGS = {
  back: 'Back',
  next: 'Next',
  done: 'Done',
  skip: 'Skip tour',
  gotIt: 'Got it',
  counter: 'Step {count} of {total}',
} as const;

/** Over what the tour keeps from the pointer: it says that nothing there can be used. */
const NOT_ALLOWED_STYLE =
  '[data-tour-not-allowed], [data-tour-not-allowed] * { cursor: not-allowed !important; }';

const NOTE_WIDTH_PX = 300;
const NOTE_GAP_PX = 16;
const VIEWPORT_MARGIN_PX = 12;
const SPOTLIGHT_PADDING_PX = 6;
/** Stronger than the app tour's 0.55, so the lit part stands out more. */
const SCRIM_OPACITY = 0.72;
/** How far the dashed outline of a control the user can try sits outside it. */
const ALLOWED_OUTLINE_OFFSET_PX = 3;

/**
 * What a lit control opens, which the tour lights as well: menus, popovers and tooltips, and the
 * dialogs a menu's entries open (Import from Paratext 9…, say). The tour's own note is a dialog
 * too, so it is left out.
 */
const OPENED_SURFACE_SELECTOR = [
  '[data-radix-popper-content-wrapper]',
  '[role="dialog"]:not([data-tour-note])',
  '[role="alertdialog"]',
].join(', ');

/** Menus, popovers and tooltips: what a press outside closes. */
const POPPER_SELECTOR = '[data-radix-popper-content-wrapper]';

/** How long a step shows its note before it opens its menu, so the eye lands on the note first. */
const OPEN_DELAY_MS = 350;

/** The post-it's paper and ink. Fixed colors: a post-it is yellow in a light and a dark theme. */
const NOTE_PAPER = '#fdf08a';
const NOTE_INK = '#3d3510';

/** The pointer events the tour lets through only to the note, a step's controls, and what opens. */
const GUARDED_POINTER_EVENTS = [
  'wheel',
  'pointerdown',
  'pointerup',
  'mousedown',
  'mouseup',
  'click',
  'dblclick',
  'contextmenu',
] as const;

/** The box an opened surface shows: a popper wrapper's content, or a dialog itself. */
function openedSurfaceElement(element: Element): Element {
  return element.hasAttribute('data-radix-popper-content-wrapper')
    ? (element.firstElementChild ?? element)
    : element;
}

/** The outermost opened surface an element is in, if any. */
function outermostSurface(element: Element): Element | undefined {
  let surface = element.closest(OPENED_SURFACE_SELECTOR) ?? undefined;
  while (surface?.parentElement?.closest(OPENED_SURFACE_SELECTOR))
    surface = surface.parentElement.closest(OPENED_SURFACE_SELECTOR) ?? undefined;
  return surface;
}

/** An element's accessible name: what its `aria-labelledby` points at, or its `aria-label`. */
function accessibleName(element: Element): string | undefined {
  const labelledBy = element.getAttribute('aria-labelledby');
  const label = labelledBy ? document.getElementById(labelledBy)?.textContent : undefined;
  return (label ?? element.getAttribute('aria-label') ?? undefined)?.trim();
}

/** Which of a step's dialogs `surface` is, if any. */
function tourDialogOf(
  surface: Element,
  dialogs: TourDesignDialog[] | undefined,
): TourDesignDialog | undefined {
  if (!dialogs?.length) return undefined;
  const name = accessibleName(surface);
  return name === undefined ? undefined : dialogs.find((dialog) => dialog.name === name);
}

/** The step's dialog opened last, which is the one on top, and its element. */
function topTourDialog(
  dialogs: TourDesignDialog[] | undefined,
): { dialog: TourDesignDialog; element: Element } | undefined {
  if (!dialogs?.length) return undefined;
  const surfaces = Array.from(document.querySelectorAll(OPENED_SURFACE_SELECTOR));
  for (let index = surfaces.length - 1; index >= 0; index -= 1) {
    const dialog = tourDialogOf(surfaces[index], dialogs);
    if (dialog) return { dialog, element: surfaces[index] };
  }
  return undefined;
}

/** Closes whatever menu or popover is open, the way Escape does. */
function closeOpenedSurfaces() {
  if (!document.querySelector(OPENED_SURFACE_SELECTOR)) return;
  document.activeElement?.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
  );
}

/**
 * An element's box in the tour's own coordinates. The tour fills its containing block, which is the
 * viewport, or a story's window frame when that sets one up; `origin` is that block's box.
 */
function rectOf(element: Element | null | undefined, origin: TourRect): TourRect | undefined {
  if (!element) return undefined;
  const r = element.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return undefined;
  return { top: r.top - origin.top, left: r.left - origin.left, width: r.width, height: r.height };
}

function sameRects(a: TourRect[], b: TourRect[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (r, i) =>
        r.top === b[i].top &&
        r.left === b[i].left &&
        r.width === b[i].width &&
        r.height === b[i].height,
    )
  );
}

/** A short, id-safe hash of a string. */
function hashString(value: string): string {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1)
    hash = (hash * 31 + value.charCodeAt(index)) % 2147483647;
  return hash.toString(36);
}

/** A rect's position and size as a key: two rects with the same key are the same box. */
function rectKey({ left, top, width, height }: TourRect): string {
  return `${left},${top},${width},${height}`;
}

/**
 * The rects with each box once. A key must be unique for React to drop the right element when a
 * menu closes; a duplicate key would leave a stale hole behind.
 */
function distinctRects(rects: TourRect[]): TourRect[] {
  return Array.from(new Map(rects.map((rect) => [rectKey(rect), rect])).values());
}

function union(rects: TourRect[]): TourRect | undefined {
  if (rects.length === 0) return undefined;
  const top = Math.min(...rects.map((r) => r.top));
  const left = Math.min(...rects.map((r) => r.left));
  const bottom = Math.max(...rects.map((r) => r.top + r.height));
  const right = Math.max(...rects.map((r) => r.left + r.width));
  return { top, left, width: right - left, height: bottom - top };
}

/**
 * A rough, torn-paper outline as a CSS `clip-path` polygon: points along each edge, each nudged in
 * or out by a little. Seeded, so a note keeps its shape from render to render.
 */
function roughEdgePolygon(seed: number): string {
  let state = seed;
  const random = () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  };
  const jitter = () => random() * 1.4;
  const points: string[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i += 1) points.push(`${(i / steps) * 100}% ${jitter()}%`);
  for (let i = 1; i <= steps; i += 1) points.push(`${100 - jitter() / 2}% ${(i / steps) * 100}%`);
  for (let i = steps - 1; i >= 0; i -= 1) points.push(`${(i / steps) * 100}% ${100 - jitter()}%`);
  for (let i = steps - 1; i > 0; i -= 1) points.push(`${jitter() / 2}% ${(i / steps) * 100}%`);
  return `polygon(${points.join(', ')})`;
}

/** Where the note goes: beside `beside`, on the requested side when it fits, else the opposite. */
function notePosition(
  beside: TourRect | undefined,
  side: NonNullable<TourDesignStep['side']>,
  noteHeight: number,
  area: { width: number; height: number },
): { top: number; left: number } {
  const maxLeft = area.width - NOTE_WIDTH_PX - VIEWPORT_MARGIN_PX;
  const maxTop = area.height - noteHeight - VIEWPORT_MARGIN_PX;
  const clamp = (value: number, max: number) => Math.max(VIEWPORT_MARGIN_PX, Math.min(value, max));
  if (!beside)
    return {
      top: clamp((area.height - noteHeight) / 2, maxTop),
      left: clamp((area.width - NOTE_WIDTH_PX) / 2, maxLeft),
    };
  const fits = {
    top: beside.top - NOTE_GAP_PX - noteHeight >= VIEWPORT_MARGIN_PX,
    bottom:
      beside.top + beside.height + NOTE_GAP_PX + noteHeight <= area.height - VIEWPORT_MARGIN_PX,
    left: beside.left - NOTE_GAP_PX - NOTE_WIDTH_PX >= VIEWPORT_MARGIN_PX,
    right:
      beside.left + beside.width + NOTE_GAP_PX + NOTE_WIDTH_PX <= area.width - VIEWPORT_MARGIN_PX,
  };
  const opposite = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' } as const;
  const placed = !fits[side] && fits[opposite[side]] ? opposite[side] : side;
  switch (placed) {
    case 'top':
      return {
        top: clamp(beside.top - NOTE_GAP_PX - noteHeight, maxTop),
        left: clamp(beside.left, maxLeft),
      };
    case 'left':
      return {
        top: clamp(beside.top, maxTop),
        left: clamp(beside.left - NOTE_GAP_PX - NOTE_WIDTH_PX, maxLeft),
      };
    case 'right':
      return {
        top: clamp(beside.top, maxTop),
        left: clamp(beside.left + beside.width + NOTE_GAP_PX, maxLeft),
      };
    default:
      return {
        top: clamp(beside.top + beside.height + NOTE_GAP_PX, maxTop),
        left: clamp(beside.left, maxLeft),
      };
  }
}

/**
 * Where the note goes beside a dialog: after it, before it, below it or above it, the first that
 * fits; otherwise in the window's bottom start corner, over the dialog's lower rows, clear of its
 * title, its close button and its buttons at the bottom end.
 */
function dialogNotePosition(
  dialog: TourRect,
  noteHeight: number,
  area: { width: number; height: number },
): { top: number; left: number } {
  const clamp = (value: number, max: number) => Math.max(VIEWPORT_MARGIN_PX, Math.min(value, max));
  const maxTop = area.height - noteHeight - VIEWPORT_MARGIN_PX;
  const maxLeft = area.width - NOTE_WIDTH_PX - VIEWPORT_MARGIN_PX;
  const besideTop = clamp(dialog.top, maxTop);
  const besideLeft = clamp(dialog.left, maxLeft);
  const sideRoom = NOTE_GAP_PX + NOTE_WIDTH_PX + VIEWPORT_MARGIN_PX;
  const verticalRoom = NOTE_GAP_PX + noteHeight + VIEWPORT_MARGIN_PX;
  if (area.width - (dialog.left + dialog.width) >= sideRoom)
    return { top: besideTop, left: dialog.left + dialog.width + NOTE_GAP_PX };
  if (dialog.left >= sideRoom)
    return { top: besideTop, left: dialog.left - NOTE_GAP_PX - NOTE_WIDTH_PX };
  if (area.height - (dialog.top + dialog.height) >= verticalRoom)
    return { top: dialog.top + dialog.height + NOTE_GAP_PX, left: besideLeft };
  if (dialog.top >= verticalRoom)
    return { top: dialog.top - NOTE_GAP_PX - noteHeight, left: besideLeft };
  return { top: maxTop, left: VIEWPORT_MARGIN_PX };
}

/**
 * The dimmed window, with a hole over each lit rect, and a dashed outline around each control the
 * user can try. A mask cuts the holes, so holes that overlap (a trigger and the menu under it) stay
 * one clear area. It takes no pointer: the tour's own listeners decide what can be clicked.
 */
function Scrim({
  holes,
  allowed,
  opened,
}: {
  holes: TourRect[];
  allowed: TourRect[];
  opened: TourRect[];
}) {
  // Chromium does not always repaint what a mask applies to when only the mask's shapes change:
  // a closed menu's cut-out would stay until something else repainted. A new id for each set of
  // shapes makes the dimmed layer take the new mask at once.
  const baseId = useId();
  const holesVersion = holes.map(rectKey).join('|');
  const openedVersion = opened.map(rectKey).join('|');
  const maskId = useMemo(
    () => `${baseId}-holes-${hashString(holesVersion)}`,
    [baseId, holesVersion],
  );
  const outlineMaskId = useMemo(
    () => `${baseId}-outlines-${hashString(openedVersion)}`,
    [baseId, openedVersion],
  );
  return (
    <svg
      aria-hidden="true"
      className="tw:fixed tw:inset-0 tw:h-full tw:w-full"
      style={{ pointerEvents: 'none' }}
    >
      <defs>
        <mask id={maskId}>
          <rect width="100%" height="100%" fill="white" />
          {holes.map((hole) => (
            <rect
              key={rectKey(hole)}
              x={hole.left - SPOTLIGHT_PADDING_PX}
              y={hole.top - SPOTLIGHT_PADDING_PX}
              width={hole.width + SPOTLIGHT_PADDING_PX * 2}
              height={hole.height + SPOTLIGHT_PADDING_PX * 2}
              rx="6"
              fill="black"
            />
          ))}
        </mask>
        {/* The outlines stay under what the controls open: a tooltip, menu or popover over one
            hides that part of its outline, as if the outline were drawn in the window below. */}
        <mask id={outlineMaskId}>
          <rect width="100%" height="100%" fill="white" />
          {opened.map((rect) => (
            <rect
              key={rectKey(rect)}
              x={rect.left}
              y={rect.top}
              width={rect.width}
              height={rect.height}
              fill="black"
            />
          ))}
        </mask>
      </defs>
      <rect
        width="100%"
        height="100%"
        className="tw:fill-foreground"
        fillOpacity={SCRIM_OPACITY}
        mask={`url(#${maskId})`}
      />
      <g mask={`url(#${outlineMaskId})`}>
        {allowed.map((rect) => (
          <rect
            key={`allowed-${rectKey(rect)}`}
            x={rect.left - ALLOWED_OUTLINE_OFFSET_PX}
            y={rect.top - ALLOWED_OUTLINE_OFFSET_PX}
            width={rect.width + ALLOWED_OUTLINE_OFFSET_PX * 2}
            height={rect.height + ALLOWED_OUTLINE_OFFSET_PX * 2}
            rx="7"
            fill="none"
            stroke={NOTE_PAPER}
            strokeWidth="2"
            strokeDasharray="5 4"
          />
        ))}
      </g>
    </svg>
  );
}

/** A rect as a closed SVG path. */
function rectPath({ left, top, width, height }: TourRect): string {
  return `M${left},${top} h${width} v${height} h${-width} z`;
}

/**
 * The area the rects cover, as cells that do not overlap: the rects' edges cut the plane into a
 * grid, and each grid cell inside any rect is kept. An even-odd path of overlapping rects would
 * fill their overlap back in; these cells never overlap.
 */
function unionCells(rects: TourRect[]): TourRect[] {
  const xs = [...new Set(rects.flatMap((r) => [r.left, r.left + r.width]))].sort((a, b) => a - b);
  const ys = [...new Set(rects.flatMap((r) => [r.top, r.top + r.height]))].sort((a, b) => a - b);
  const cells: TourRect[] = [];
  for (let i = 0; i < xs.length - 1; i += 1)
    for (let j = 0; j < ys.length - 1; j += 1) {
      const cx = (xs[i] + xs[i + 1]) / 2;
      const cy = (ys[j] + ys[j + 1]) / 2;
      const isCovered = rects.some(
        (r) => cx > r.left && cx < r.left + r.width && cy > r.top && cy < r.top + r.height,
      );
      if (isCovered)
        cells.push({
          left: xs[i],
          top: ys[j],
          width: xs[i + 1] - xs[i],
          height: ys[j + 1] - ys[j],
        });
    }
  return cells;
}

/**
 * A transparent layer over the whole window that takes the pointer everywhere except over the
 * step's marked controls and what they opened, and shows the not-allowed pointer. The window under
 * it gets no hover either, so nothing else lights up or shows a tooltip while the tour runs. The
 * openings are cut with an even-odd path from cells that never overlap, so a marked entry inside an
 * open menu stays open too.
 */
function PointerShield({ openings }: { openings: TourRect[] }) {
  const path = ['M0,0 H100000 V100000 H0 Z', ...unionCells(openings).map(rectPath)].join(' ');
  return (
    <div
      aria-hidden="true"
      className="tw:fixed tw:inset-0"
      style={{ pointerEvents: 'auto', cursor: 'not-allowed', clipPath: `path(evenodd, '${path}')` }}
    />
  );
}

export type TourDesignProps = {
  steps: TourDesignStep[];
  open: boolean;
  /** The note shown after "Skip tour": where to open the tour again. */
  afterSkipStep: TourDesignStep;
  /** The tour closed: finished, or the note after skipping was dismissed. */
  onClose: () => void;
};

/**
 * The tour: a dimmed window with the current step's control lit, and its post-it note beside it.
 * Back / Next / Done move through the steps; "Skip tour" (or Escape, when nothing is open) jumps to
 * the note that says where to find the tour again.
 */
export function TourDesign({ steps, open, afterSkipStep, onClose }: TourDesignProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [isSkipped, setIsSkipped] = useState(false);
  const [holes, setHoles] = useState<TourRect[]>([]);
  const [allowedRects, setAllowedRects] = useState<TourRect[]>([]);
  const [tooltipRects, setTooltipRects] = useState<TourRect[]>([]);
  const [usableOpenedRects, setUsableOpenedRects] = useState<TourRect[]>([]);
  const [hoverableRects, setHoverableRects] = useState<TourRect[]>([]);
  const [shownOnlyRects, setShownOnlyRects] = useState<TourRect[]>([]);
  const [targetRect, setTargetRect] = useState<TourRect | undefined>(undefined);
  // The step's dialog on top, while one is open, and where it is.
  const [openDialog, setOpenDialog] = useState<TourDesignDialog | undefined>(undefined);
  const [openDialogRect, setOpenDialogRect] = useState<TourRect | undefined>(undefined);
  // Whether the step's own text shows on the note while it explains a dialog.
  const [isStepTextOpen, setIsStepTextOpen] = useState(false);
  // The tour's box in the viewport: the viewport, or the window frame a story draws the app in.
  const [tourBox, setTourBox] = useState<TourRect | undefined>(undefined);
  const [hasOpenedSurface, setHasOpenedSurface] = useState(false);
  const [noteHeight, setNoteHeight] = useState(180);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef<{ x: number; y: number; offsetX: number; offsetY: number } | undefined>(
    undefined,
  );
  // React DOM refs require null as the initial value.
  // eslint-disable-next-line no-null/no-null
  const noteRef = useRef<HTMLDivElement>(null);
  // Measures the tour's box where the tour is rendered: the viewport, or the window frame a story
  // draws the app in, whose transform makes it the box of anything fixed inside it.
  // React DOM refs require null as the initial value.
  // eslint-disable-next-line no-null/no-null
  const anchorRef = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  const titleId = useId();

  useEffect(() => {
    if (open) return;
    setStepIndex(0);
    setIsSkipped(false);
  }, [open]);

  const step = isSkipped ? afterSkipStep : steps[stepIndex];
  const isLast = isSkipped || stepIndex === steps.length - 1;

  // A dragged note returns to its place on the next step, and when a dialog opens or closes.
  useEffect(() => setDragOffset({ x: 0, y: 0 }), [step?.id, openDialog]);
  // Each dialog starts with the step's own text folded.
  useEffect(() => setIsStepTextOpen(false), [openDialog]);

  // Whatever the user opened during a step (a picker, a menu) closes when the step ends, so the next
  // step starts on the window as it was.
  useEffect(() => () => closeOpenedSurfaces(), [step?.id]);

  // A step about a menu opens it, and closes it again when the step ends.
  const stepOpen = open ? step?.open : undefined;
  useEffect(() => {
    if (!stepOpen) return undefined;
    const timeout = setTimeout(stepOpen, OPEN_DELAY_MS);
    return () => {
      clearTimeout(timeout);
      closeOpenedSurfaces();
    };
  }, [stepOpen]);

  // Follows the target, its controls and anything they opened, frame by frame: menus open and
  // close, and panels reflow, with no event the tour could listen for.
  useEffect(() => {
    if (!open || !step) return undefined;
    let frame = 0;
    const tick = () => {
      const box = anchorRef.current?.getBoundingClientRect();
      const origin = box
        ? { top: box.top, left: box.left, width: box.width, height: box.height }
        : { top: 0, left: 0, width: window.innerWidth, height: window.innerHeight };
      setTourBox((previous) => (previous && sameRects([previous], [origin]) ? previous : origin));
      setArea((previous) =>
        previous.width === origin.width && previous.height === origin.height
          ? previous
          : { width: origin.width, height: origin.height },
      );
      const target = rectOf(step.getTarget?.(), origin);
      // A popover's content is itself a dialog inside its popper wrapper: count only the outermost.
      const opened = step.getTarget
        ? Array.from(document.querySelectorAll(OPENED_SURFACE_SELECTOR)).flatMap((element) => {
            if (element.parentElement?.closest(OPENED_SURFACE_SELECTOR)) return [];
            // A menu that is closing stays for its fade-out; it stops being lit at once.
            if (openedSurfaceElement(element).getAttribute('data-state') === 'closed') return [];
            const rect = rectOf(openedSurfaceElement(element), origin);
            return rect ? [rect] : [];
          })
        : [];
      const topDialog = topTourDialog(step.dialogs);
      setOpenDialog(topDialog?.dialog);
      const dialogRect = topDialog ? rectOf(topDialog.element, origin) : undefined;
      setOpenDialogRect((previous) =>
        previous && dialogRect && sameRects([previous], [dialogRect]) ? previous : dialogRect,
      );
      // A dialog the step explains covers the window: the step's own marks stay below it, unshown.
      const allowed = distinctRects(
        (topDialog
          ? topDialog.dialog.getAllowed(topDialog.element)
          : (step.getAllowed?.() ?? [])
        ).flatMap((element) => {
          const rect = rectOf(element, origin);
          return rect ? [rect] : [];
        }),
      );
      const nextHoles = distinctRects([...(target && !topDialog ? [target] : []), ...opened]);
      setHoles((previous) => (sameRects(previous, nextHoles) ? previous : nextHoles));
      setAllowedRects((previous) => (sameRects(previous, allowed) ? previous : allowed));
      // Tooltips cover the outlines; a menu or popover does not, so a marked entry in one shows.
      const tooltips = distinctRects(
        Array.from(document.querySelectorAll(POPPER_SELECTOR)).flatMap((element) => {
          if (!element.querySelector('[role="tooltip"], [data-slot="tooltip-content"]')) return [];
          const rect = rectOf(openedSurfaceElement(element), origin);
          return rect ? [rect] : [];
        }),
      );
      setTooltipRects((previous) => (sameRects(previous, tooltips) ? previous : tooltips));
      // What the shield lets the pointer through to: opened surfaces the step does not only show.
      // A dialog the step explains takes the pointer only on its marked controls.
      const usable = distinctRects(
        Array.from(document.querySelectorAll(OPENED_SURFACE_SELECTOR)).flatMap((element) => {
          if (element.parentElement?.closest(OPENED_SURFACE_SELECTOR)) return [];
          if (step.isShownOnly?.(element)) return [];
          if (tourDialogOf(element, step.dialogs)) return [];
          const rect = rectOf(openedSurfaceElement(element), origin);
          return rect ? [rect] : [];
        }),
      );
      setUsableOpenedRects((previous) => (sameRects(previous, usable) ? previous : usable));
      const shownOnly = distinctRects(
        Array.from(document.querySelectorAll(OPENED_SURFACE_SELECTOR)).flatMap((element) => {
          if (element.parentElement?.closest(OPENED_SURFACE_SELECTOR)) return [];
          if (!step.isShownOnly?.(element)) return [];
          const rect = rectOf(openedSurfaceElement(element), origin);
          return rect ? [rect] : [];
        }),
      );
      setShownOnlyRects((previous) => (sameRects(previous, shownOnly) ? previous : shownOnly));
      const hoverable = distinctRects(
        (topDialog ? [] : (step.getHoverable?.() ?? [])).flatMap((element) => {
          // A disabled one shows no tooltip: the shield covers it like the rest.
          if (element.matches(':disabled')) return [];
          // They take hover, for their tooltips, but not presses: the pointer says so.
          element.setAttribute('data-tour-not-allowed', '');
          const rect = rectOf(element, origin);
          return rect ? [rect] : [];
        }),
      );
      setHoverableRects((previous) => (sameRects(previous, hoverable) ? previous : hoverable));
      setTargetRect((previous) =>
        previous && target && sameRects([previous], [target]) ? previous : target,
      );
      setHasOpenedSurface(opened.length > 0);
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(frame);
      document
        .querySelectorAll('[data-tour-not-allowed]')
        .forEach((element) => element.removeAttribute('data-tour-not-allowed'));
    };
  }, [open, step]);

  // Only the note, the step's marked controls and what they open take the pointer; everywhere
  // else under the tour, presses and clicks are dropped before the window sees them.
  useEffect(() => {
    if (!open || !step) return undefined;
    const isAllowed = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false;
      if (target.closest('[data-tour-note]')) return true;
      // Chrome around the story that is not part of the window, such as an artifact's story picker.
      if (target.closest('[data-tour-passthrough]')) return true;
      if (
        !topTourDialog(step.dialogs) &&
        (step.getAllowed?.() ?? []).some((element) => element.contains(target))
      )
        return true;
      const surface = outermostSurface(target);
      if (!surface) return false;
      // In a dialog the step explains, its marked controls; and the dialog itself, which keeps
      // focus when a modal one takes it back.
      const dialog = tourDialogOf(surface, step.dialogs);
      if (dialog)
        return (
          target === surface ||
          dialog.getAllowed(surface).some((element) => element.contains(target))
        );
      return !step.isShownOnly?.(surface);
    };
    const guard = (event: Event) => {
      if (isAllowed(event.target)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      // A press outside an open menu or popover still closes it, as it would without the tour:
      // the window never sees the press, so the tour closes it the way Escape does. A dialog stays,
      // and so does a menu the step only shows, when the press is in it.
      // The press can land on the tour's layer over a menu the step only shows: it is still in it.
      const isInShownMenu =
        (event.target instanceof Element && !!event.target.closest(OPENED_SURFACE_SELECTOR)) ||
        (event instanceof MouseEvent &&
          Array.from(document.querySelectorAll(OPENED_SURFACE_SELECTOR)).some((surface) => {
            const box = openedSurfaceElement(surface).getBoundingClientRect();
            return (
              event.clientX >= box.left &&
              event.clientX <= box.right &&
              event.clientY >= box.top &&
              event.clientY <= box.bottom
            );
          }));
      if (event.type === 'pointerdown' && !isInShownMenu && document.querySelector(POPPER_SELECTOR))
        closeOpenedSurfaces();
    };
    // The keyboard, too: focus cannot rest on anything else, and keys pressed there do nothing.
    const guardFocus = (event: FocusEvent) => {
      if (isAllowed(event.target)) return;
      if (event.target instanceof HTMLElement) event.target.blur();
    };
    const guardKeys = (event: KeyboardEvent) => {
      if (event.key === 'Tab' || event.key === 'Escape') return;
      if (isAllowed(document.activeElement)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    GUARDED_POINTER_EVENTS.forEach((type) =>
      window.addEventListener(type, guard, { capture: true, passive: false }),
    );
    window.addEventListener('focusin', guardFocus, true);
    window.addEventListener('keydown', guardKeys, true);
    return () => {
      GUARDED_POINTER_EVENTS.forEach((type) => window.removeEventListener(type, guard, true));
      window.removeEventListener('focusin', guardFocus, true);
      window.removeEventListener('keydown', guardKeys, true);
    };
  }, [open, step]);

  useLayoutEffect(() => {
    const height = noteRef.current?.offsetHeight;
    if (height) setNoteHeight((previous) => (previous === height ? previous : height));
  }, [step, isSkipped, targetRect, openDialog, isStepTextOpen]);

  const close = useCallback(() => onClose(), [onClose]);
  const skip = useCallback(() => setIsSkipped(true), []);

  // Escape skips, unless something the tour lit is open: then Escape is that menu's, to close it.
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || hasOpenedSurface) return;
      event.stopPropagation();
      if (isSkipped) close();
      else skip();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, hasOpenedSurface, isSkipped, close, skip]);

  const clipPath = useMemo(() => roughEdgePolygon(17 + stepIndex * 31), [stepIndex]);

  if (!open || !step) return undefined;
  // Where the tour is rendered, to measure its box from. The tour itself goes to the document's
  // body, over menus and dialogs portalled there, which a story's window frame would otherwise keep
  // above it.
  const anchor = (
    <div
      ref={anchorRef}
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, visibility: 'hidden', pointerEvents: 'none' }}
    />
  );
  // A step whose target is not on screen waits for it, except the welcome, which has none.
  if ((step.getTarget && !targetRect) || !tourBox) return anchor;

  // The note goes beside the target, and beside the room what the step opens will take, from the
  // start. It never follows what opens: a menu opening or closing, or a tooltip showing while the
  // pointer moves over the lit part, leaves it where it is. A dialog the step explains is the
  // exception: the note goes beside it, to talk about it.
  const besideRect =
    targetRect && step.openedRoom ? union([targetRect, step.openedRoom(targetRect)]) : targetRect;
  const position =
    openDialog && openDialogRect
      ? dialogNotePosition(openDialogRect, noteHeight, area)
      : notePosition(besideRect, step.side ?? 'bottom', noteHeight, area);

  // The note can be dragged by any part that is not a button. Nothing advertises it: it is there
  // for whoever reaches for it when the note is in the way.
  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    // A press on the note is not a press outside an open menu: the menu stays open while the user
    // reads, goes Back, or goes on to the next step.
    event.stopPropagation();
    if (event.target instanceof Element && event.target.closest('button')) return;
    dragStart.current = {
      x: event.clientX,
      y: event.clientY,
      offsetX: dragOffset.x,
      offsetY: dragOffset.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsDragging(true);
  };
  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = dragStart.current;
    if (!start) return;
    setDragOffset({
      x: start.offsetX + event.clientX - start.x,
      y: start.offsetY + event.clientY - start.y,
    });
  };
  const handlePointerUp = () => {
    dragStart.current = undefined;
    setIsDragging(false);
  };

  const stepText = <div className="tw:text-sm tw:leading-relaxed">{step.description}</div>;

  return (
    <>
      {anchor}
      {createPortal(
        <div
          className="pr-twp"
          // The transform makes this box the one its fixed layers are placed in, as the frame was.
          style={{
            position: 'fixed',
            ...tourBox,
            transform: 'translateZ(0)',
            zIndex: Z_INDEX_ONBOARDING_TOUR,
            pointerEvents: 'none',
          }}
          data-testid="tour-design"
          // A modal dialog opened during a step hides the rest of the page from assistive
          // technology, except live regions: this keeps the note reachable, and announces nothing.
          aria-live="off"
        >
          <style>{NOT_ALLOWED_STYLE}</style>
          <p className="tw:sr-only" aria-live="polite" aria-atomic="true">
            {step.title}
          </p>
          <Scrim holes={holes} allowed={allowedRects} opened={tooltipRects} />
          {/* Hover reaches the hover-only controls too; the guard still drops presses on them. */}
          <PointerShield openings={[...allowedRects, ...usableOpenedRects, ...hoverableRects]} />
          {/* Over a menu the step only shows, the pointer says that nothing in it can be used. */}
          {shownOnlyRects.map((rect) => (
            <div
              key={rectKey(rect)}
              aria-hidden="true"
              data-tour-shown-only
              style={{ ...rect, position: 'fixed', cursor: 'not-allowed', pointerEvents: 'auto' }}
            />
          ))}
          {/* The shadow sits on a wrapper: `clip-path` would cut a shadow on the note itself. */}
          <div
            className="tw:fixed"
            role="presentation"
            // Keeps focus where it is, as in an open menu, which would close on losing it.
            onMouseDown={(event) => event.preventDefault()}
            style={{
              top: position.top + dragOffset.y,
              left: position.left + dragOffset.x,
              width: NOTE_WIDTH_PX,
              pointerEvents: 'auto',
              filter: 'drop-shadow(0 6px 10px rgb(0 0 0 / 0.28))',
              transition: isDragging ? undefined : 'top 200ms ease, left 200ms ease',
            }}
          >
            <div
              ref={noteRef}
              role="dialog"
              data-tour-note
              aria-labelledby={titleId}
              className="tw:flex tw:flex-col tw:gap-2 tw:px-5 tw:pt-5 tw:pb-4 tw:select-none"
              style={{
                background: NOTE_PAPER,
                color: NOTE_INK,
                clipPath,
                cursor: isDragging ? 'grabbing' : undefined,
              }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              {!isSkipped && (
                <p className="tw:text-xs tw:opacity-70">
                  {STRINGS.counter
                    .replace('{count}', String(stepIndex + 1))
                    .replace('{total}', String(steps.length))}
                </p>
              )}
              {openDialog ? (
                <>
                  {/* The step's own text, folded to its title while the note explains the dialog. */}
                  <button
                    type="button"
                    aria-expanded={isStepTextOpen}
                    className="tw:flex tw:items-center tw:gap-1 tw:text-start tw:text-sm tw:font-semibold tw:hover:underline"
                    onClick={() => setIsStepTextOpen((isOpen) => !isOpen)}
                  >
                    {isStepTextOpen ? (
                      <ChevronDown className="tw:size-4 tw:shrink-0" aria-hidden />
                    ) : (
                      <ChevronRight className="tw:size-4 tw:shrink-0" aria-hidden />
                    )}
                    <span id={titleId}>{step.title}</span>
                  </button>
                  {isStepTextOpen && stepText}
                  <div className="tw:flex tw:flex-col tw:gap-2 tw:border-t tw:border-black/15 tw:pt-2">
                    <h3 className="tw:text-base tw:font-semibold">{openDialog.title}</h3>
                    <div className="tw:text-sm tw:leading-relaxed">{openDialog.description}</div>
                  </div>
                </>
              ) : (
                <>
                  <h3 id={titleId} className="tw:text-base tw:font-semibold">
                    {step.title}
                  </h3>
                  {stepText}
                </>
              )}
              <div className="tw:flex tw:items-center tw:justify-between tw:pt-2">
                {isSkipped ? (
                  <span />
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="tw:text-inherit tw:hover:bg-black/10"
                    onClick={skip}
                  >
                    {STRINGS.skip}
                  </Button>
                )}
                <div className="tw:flex tw:gap-2">
                  {!isSkipped && stepIndex > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="tw:text-inherit tw:hover:bg-black/10"
                      onClick={() => setStepIndex((index) => index - 1)}
                    >
                      {STRINGS.back}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    className="tw:bg-[#3d3510] tw:text-[#fdf08a] tw:hover:bg-[#3d3510]/90"
                    onClick={() => {
                      if (isLast) close();
                      else setStepIndex((index) => index + 1);
                    }}
                  >
                    {isSkipped && STRINGS.gotIt}
                    {!isSkipped && (isLast ? STRINGS.done : STRINGS.next)}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
