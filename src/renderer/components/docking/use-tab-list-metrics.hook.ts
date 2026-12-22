import { RefObject, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';

/** The widths the run is decided from, measured from the strip and its hidden measuring row. */
export type TabListMetrics = {
  roomPx: number;
  overflowButtonPx: number;
  closeButtonRoomPx: number;
  floors: number[];
};

/** The elements the tab list measures and reads. Each is set by its callback ref in `refs`. */
export type TabListElements = {
  nav?: HTMLDivElement;
  wrap?: HTMLDivElement;
  list?: HTMLDivElement;
  extra?: HTMLDivElement;
  probeRow?: HTMLDivElement;
};

type TabListElementRef = (element: HTMLDivElement | null) => void;

/** Class of the tab-bar drop zone, the one part of the extra content that only fills leftover room */
const DROP_ZONE_CLASS = 'platform-tab-bar-drop-zone';

function sumInlinePadding(style: CSSStyleDeclaration): number {
  return (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
}

function columnGap(element: Element): number {
  return parseFloat(getComputedStyle(element).columnGap) || 0;
}

function widthOf(element: Element | null | undefined): number {
  return element ? element.getBoundingClientRect().width : 0;
}

function areMetricsEqual(a: TabListMetrics | undefined, b: TabListMetrics): boolean {
  return (
    !!a &&
    a.roomPx === b.roomPx &&
    a.overflowButtonPx === b.overflowButtonPx &&
    a.closeButtonRoomPx === b.closeButtonRoomPx &&
    a.floors.length === b.floors.length &&
    a.floors.every((floor, index) => floor === b.floors[index])
  );
}

/**
 * Measures the Power tab list: the widths its run of tabs is decided from.
 *
 * Re-measures whenever the bar, the measuring row or the "+" area changes size (a window or group
 * resized, a title changed, or a font finished loading), and when the tabs or their titles change:
 * a reordered or retitled set can keep the measuring row's total width.
 *
 * @param tabKeys Keys of the group's tabs, in order
 * @param titles Title text of each tab, in the same order
 * @returns The latest `metrics` (`undefined` until measured); `refs`, stable callback refs to put
 *   on the elements measured; and `elements`, the elements those refs hold, for reading
 */
export function useTabListMetrics({ tabKeys, titles }: { tabKeys: string[]; titles: string[] }): {
  metrics: TabListMetrics | undefined;
  refs: Record<keyof TabListElements, TabListElementRef>;
  elements: RefObject<TabListElements>;
} {
  const elements = useRef<TabListElements>({});
  const [refs] = useState(() => {
    const makeRef =
      (name: keyof TabListElements): TabListElementRef =>
      (element) => {
        elements.current[name] = element ?? undefined;
      };
    return {
      nav: makeRef('nav'),
      wrap: makeRef('wrap'),
      list: makeRef('list'),
      extra: makeRef('extra'),
      probeRow: makeRef('probeRow'),
    };
  });
  const [metrics, setMetrics] = useState<TabListMetrics>();

  /** Reads the widths the run is decided from; sets state only when one changed */
  const measure = useEffectEvent(() => {
    const { nav, wrap, list, extra, probeRow } = elements.current;
    if (!nav || !wrap || !list || !extra || !probeRow) return;

    const navContentPx = nav.clientWidth - sumInlinePadding(getComputedStyle(nav));
    // The extra content's fixed part (the "+" button) always stays; the drop zone after it only
    // takes leftover room, but the gap before it is taken while it shows.
    const fixedExtra = Array.from(extra.children).filter(
      (child) => !child.classList.contains(DROP_ZONE_CLASS),
    );
    const extraGapPx = columnGap(extra);
    const fixedExtraPx =
      fixedExtra.reduce((sum, child) => sum + widthOf(child), 0) +
      Math.max(0, fixedExtra.length - 1) * extraGapPx;
    const listGapPx = columnGap(list);
    const wrapPaddingPx = sumInlinePadding(getComputedStyle(wrap));

    const next: TabListMetrics = {
      // The list's gap follows every tab but the last, so each floor counts one gap and the room
      // gets one back.
      roomPx: navContentPx - fixedExtraPx - extraGapPx - wrapPaddingPx + listGapPx,
      // While tabs overflow, the drop zone and the gap before it give way to the overflow button
      // (never below zero, so a not-yet-styled button cannot make a bar that fits look crowded)
      overflowButtonPx: Math.max(
        0,
        widthOf(probeRow.querySelector(':scope > .power-tab-floor-probe-more')) - extraGapPx,
      ),
      closeButtonRoomPx: widthOf(probeRow.querySelector(':scope > .power-tab-floor-probe-close')),
      floors: Array.from(probeRow.querySelectorAll(':scope > .power-tab-floor-probe-tab')).map(
        (probe) => widthOf(probe) + listGapPx,
      ),
    };
    setMetrics((previous) => (areMetricsEqual(previous, next) ? previous : next));
  });

  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => measure());
    const { nav, probeRow, extra } = elements.current;
    if (nav) observer.observe(nav);
    if (probeRow) observer.observe(probeRow);
    // The "+" area's fixed part counts against the room, so a change to it is a change of room
    if (extra) observer.observe(extra);
    return () => observer.disconnect();
    // `measure` is an effect event: it always reads the latest state and is not a dependency.
    // eslint-plugin-react-hooks 5.2.0 does not know `useEffectEvent` and would ask for it, but its
    // result must not be listed as a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Only a change sets state, so this settles at once.
  const measuredContent = `${tabKeys.join('\n')}\u0000${titles.join('\n')}`;
  useLayoutEffect(
    () => measure(),
    // Only the content is a dependency: `measure` is an effect event, which eslint-plugin-react-hooks
    // 5.2.0 does not know, and its result must not be listed
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [measuredContent],
  );

  return { metrics, refs, elements };
}
