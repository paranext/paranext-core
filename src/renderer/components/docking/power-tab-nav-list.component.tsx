import {
  Fragment,
  isValidElement,
  KeyboardEvent,
  ReactNode,
  SyntheticEvent,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { addDragStateListener, DockContextType, removeDragStateListener } from 'rc-dock';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from 'platform-bible-react';
import { formatReplacementString, isLocalizeKey, LocalizeKey } from 'platform-bible-utils';
import { useLocalizedStrings } from '@renderer/hooks/papi-hooks';
import { computeTabRun, TabRunAnchor, TabRunResult } from './tab-run.util';
import './power-tab-nav-list.component.scss';

/**
 * The props rc-tabs passes to its own tab list, of which this component uses these. rc-dock hands
 * them over unchanged through `TabGroup.tabNavList`.
 */
export type PowerTabNavListProps = {
  /** Id rc-tabs gives the tab set; its tab and panel ids are built from it. */
  id?: string;
  /** Key of the active tab. */
  activeKey?: string;
  /** Activates a tab; ends in rc-dock's `onTabChange`. */
  onTabClick: (key: string, event: SyntheticEvent | Event) => void;
  /** Rc-dock's panel extra content: the "+" button and the tab-bar drop zone. */
  extra?: ReactNode;
  /** The tab panes. Each pane's key is its tab id and its `tab` prop is rc-dock's tab header. */
  panes?: ReactNode;
  /** Icon of the overflow button. */
  moreIcon?: ReactNode;
  /** The tab group's classes, put on the overflow list so group-scoped styles reach it. */
  popupClassName?: string;
  /** Whether the layout runs right to left. */
  rtl?: boolean;
};

type PaneTab = { key: string; header: ReactNode };

/** The widths the run is decided from, measured from the strip and its hidden measuring row. */
type TabListMetrics = {
  roomPx: number;
  overflowButtonPx: number;
  closeButtonRoomPx: number;
  floors: number[];
};

const OVERFLOW_BUTTON_LABEL_KEY: LocalizeKey = '%tab_overflowList_button_ariaLabel%';

/**
 * Frames a keyboard-activated tab's focus request keeps trying after the first, while rc-dock has
 * not drawn the tab in the bar yet; it gives up after that rather than take focus much later
 */
const FOCUS_RETRY_FRAMES = 10;

/** Reads the tabs from rc-tabs' panes, as rc-tabs' own `parseTabList` does. */
function parsePanes(panes: ReactNode): PaneTab[] {
  const list: PaneTab[] = [];
  const visit = (node: ReactNode) => {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!isValidElement<{ tab?: ReactNode }>(node) || typeof node.key !== 'string') return;
    list.push({ key: node.key, header: node.props.tab });
  };
  visit(panes);
  return list;
}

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

/** The title text rc-dock's tab data carries for a tab: `tabTitle` from our `TabInfo` */
function getTabTitle(tabData: unknown): string {
  if (typeof tabData !== 'object' || !tabData || !('tabTitle' in tabData)) return '';
  return typeof tabData.tabTitle === 'string' ? tabData.tabTitle : '';
}

/**
 * Keeps an arrow key from bubbling on. Menus this list renders in a portal (the overflow list, a
 * tab header's right-click menu) still bubble their key events through React to rc-dock's tab bar,
 * whose handler takes every arrow key as a move to another tab or tab group. Their own handlers sit
 * deeper and have already run, so only the bubbling stops.
 */
function stopArrowKeys(event: KeyboardEvent) {
  if (event.key.startsWith('Arrow')) event.stopPropagation();
}

/** Class of the tab-bar drop zone, the one part of the extra content that only fills leftover room */
const DROP_ZONE_CLASS = 'platform-tab-bar-drop-zone';

/**
 * Power mode's tab list: a tab bar that never scrolls. It shows a contiguous run of whole tabs that
 * always includes the active one (see {@link computeTabRun}), and every other tab only in the
 * overflow list. rc-dock renders it in place of rc-tabs' scrolling tab list through
 * `TabGroup.tabNavList`, inside the same `.dock-bar`.
 *
 * It keeps the DOM rc-tabs builds, which our styles, rc-dock and the tab-bar drop zone query:
 * `.dock-nav > .dock-nav-wrap > .dock-nav-list > .dock-tab(.dock-tab-active) > .dock-tab-btn >
 * header`, the overflow button in `.dock-nav-operations` and the extra content in
 * `.dock-extra-content`. Each tab's rc-dock header is drawn once, in the bar or in the overflow
 * list, because rc-dock keeps one ref per header. The list's rows are `<li>` elements, which is how
 * rc-dock's patched `TabCache` tells a header in the list from one in the bar.
 *
 * Which tabs fit is decided from each tab's floor, the narrowest it can be drawn at, measured from
 * a hidden row that renders only what sets it. Room is the bar's width less the "+" button, so a
 * tab comes back as soon as it fits.
 */
export function PowerTabNavList({
  id,
  activeKey,
  onTabClick,
  extra,
  panes,
  moreIcon,
  popupClassName,
  rtl = false,
}: PowerTabNavListProps) {
  const dockContext = useContext(DockContextType);
  const tabs = useMemo(() => parsePanes(panes), [panes]);

  const titleTexts = tabs.map(({ key }) => getTabTitle(dockContext.find(key)));
  const joinedTitleTexts = titleTexts.join('\n');
  const localizeKeys = useMemo(
    () => [OVERFLOW_BUTTON_LABEL_KEY, ...joinedTitleTexts.split('\n').filter(isLocalizeKey)],
    [joinedTitleTexts],
  );
  const [localizedStrings] = useLocalizedStrings(localizeKeys);
  const titles = titleTexts.map((text) =>
    isLocalizeKey(text) ? (localizedStrings[text] ?? '') : text,
  );

  const elementsRef = useRef<{
    nav?: HTMLDivElement;
    wrap?: HTMLDivElement;
    list?: HTMLDivElement;
    extra?: HTMLDivElement;
    probeRow?: HTMLDivElement;
  }>({});
  const setElement =
    (name: keyof typeof elementsRef.current) => (element: HTMLDivElement | null) => {
      elementsRef.current[name] = element ?? undefined;
    };
  const [metrics, setMetrics] = useState<TabListMetrics>();

  /**
   * Reads the widths the run is decided from; sets state only when one changed. Kept in a ref that
   * each render refreshes, so the resize observer and the layout effects below always call the
   * current one; it only reads the DOM and sets state, so replacing it during render is safe.
   */
  const measureRef = useRef<() => void>(() => {});
  measureRef.current = () => {
    const { nav, wrap, list, extra: extraElement, probeRow } = elementsRef.current;
    if (!nav || !wrap || !list || !extraElement || !probeRow) return;

    const navContentPx = nav.clientWidth - sumInlinePadding(getComputedStyle(nav));
    // The extra content's fixed part (the "+" button) always stays; the drop zone after it only
    // takes leftover room, but the gap before it is taken while it shows.
    const fixedExtra = Array.from(extraElement.children).filter(
      (child) => !child.classList.contains(DROP_ZONE_CLASS),
    );
    const extraGapPx = columnGap(extraElement);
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
  };

  // Re-measure whenever the bar, the measuring row or the "+" area changes size: a window or group
  // resized, a title changed, or a font finished loading.
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => measureRef.current());
    const { nav, probeRow, extra: extraElement } = elementsRef.current;
    if (nav) observer.observe(nav);
    if (probeRow) observer.observe(probeRow);
    // The "+" area's fixed part counts against the room, so a change to it is a change of room
    if (extraElement) observer.observe(extraElement);
    return () => observer.disconnect();
  }, []);

  // And when the tabs or their titles change: a reordered or retitled set can keep the measuring
  // row's total width. Only a change sets state, so this settles at once.
  const measuredContent = `${tabs.map((tab) => tab.key).join('\n')}\u0000${titles.join('\n')}`;
  useLayoutEffect(() => measureRef.current(), [measuredContent]);

  const foundActiveIndex = tabs.findIndex((tab) => tab.key === activeKey);
  // With no active tab among them (briefly, while tabs change), the run is decided from the first
  // tab, without room for a close button no tab shows
  const activeIndex = Math.max(0, foundActiveIndex);

  const previousRunRef = useRef<TabRunAnchor | undefined>(undefined);
  // The last measured run, while it overflowed: how many tabs it showed from which first tab
  const lastOverflowingRunRef = useRef<
    { firstKey: string; startIndex: number; shownCount: number } | undefined
  >(undefined);
  // Until the measuring row has measured the current tabs (one render after tabs are added or
  // removed, re-measured before paint), the last run is kept for the next. Meanwhile a bar that
  // overflowed shows as many tabs as it did from the same first tab, so the overflow button and the
  // list's rows (and a row's focus) are not removed and added again; any other bar draws every tab.
  const isMeasured = !!metrics && metrics.floors.length === tabs.length;
  let run: TabRunResult = { start: 0, end: tabs.length, isOverflowing: false };
  if (!isMeasured && lastOverflowingRunRef.current && tabs.length > 0) {
    const { firstKey, startIndex, shownCount } = lastOverflowingRunRef.current;
    const firstIndex = tabs.findIndex((tab) => tab.key === firstKey);
    const start = Math.min(firstIndex >= 0 ? firstIndex : startIndex, tabs.length - 1);
    const end = Math.min(tabs.length, start + shownCount);
    run = { start, end, isOverflowing: end - start < tabs.length };
  }
  if (metrics && isMeasured) {
    run = computeTabRun({
      tabs: tabs.map((tab, index) => ({ key: tab.key, floor: metrics.floors[index] })),
      activeKey: tabs[activeIndex]?.key,
      activeFloor:
        (metrics.floors[activeIndex] ?? 0) +
        (foundActiveIndex >= 0 ? metrics.closeButtonRoomPx : 0),
      roomPx: metrics.roomPx,
      overflowButtonPx: metrics.overflowButtonPx,
      previous: previousRunRef.current,
    });
  }
  const { isOverflowing } = run;
  useLayoutEffect(() => {
    if (!isMeasured) return;
    const first = tabs[run.start];
    previousRunRef.current = first ? { firstKey: first.key, startIndex: run.start } : undefined;
    lastOverflowingRunRef.current =
      first && run.isOverflowing
        ? { firstKey: first.key, startIndex: run.start, shownCount: run.end - run.start }
        : undefined;
  });

  const [isOverflowListOpen, setIsOverflowListOpen] = useState(false);
  const [isOverflowTooltipOpen, setIsOverflowTooltipOpen] = useState(false);
  // The list goes away with its button when every tab fits again; neither it nor the button's
  // tooltip may come back open the next time tabs overflow. A tab count change alone, measured
  // before paint, does not close them.
  if (!isOverflowing && (isOverflowListOpen || isOverflowTooltipOpen)) {
    setIsOverflowListOpen(false);
    setIsOverflowTooltipOpen(false);
  }

  // Set only while the closing list hands focus back to the overflow button. The tooltip reads any
  // focus as a reason to open, but the pointer is wherever the list was used, so no pointer leave
  // would ever close that tooltip again; its request to open is ignored meanwhile.
  const isFocusReturningFromListRef = useRef(false);
  // Runs just before Radix moves focus back to the button, if it does (it does not after a press
  // outside the list), and in the same task: the flag is cleared once that task's synchronous work
  // is done, so a later focus or hover always shows the tooltip
  const onOverflowListCloseAutoFocus = () => {
    isFocusReturningFromListRef.current = true;
    queueMicrotask(() => {
      isFocusReturningFromListRef.current = false;
    });
  };
  const setOverflowListOpen = (open: boolean) => {
    // A request to open the tooltip while the list was open must not take effect once it closes
    if (!open) setIsOverflowTooltipOpen(false);
    setIsOverflowListOpen(open);
  };
  const onOverflowTooltipOpenChange = (open: boolean) => {
    if (!open || !isFocusReturningFromListRef.current) setIsOverflowTooltipOpen(open);
  };
  // A tab can be dragged out of the overflow list by its row. The list stays mounted while the drag
  // runs, because unmounting the row's header would cancel the drag; it is hidden meanwhile (see
  // the stylesheet) and closes when the drag ends, however it ends.
  useEffect(() => {
    if (!isOverflowListOpen) return undefined;
    // rc-dock reports a press anywhere in the bar, the overflow button included, as a drag state
    // change with a scope of `null` when it is released, even when no drag started; so only an end
    // that follows a start closes the list
    let hasDragStarted = false;
    const onDragStateChange = (scope: unknown) => {
      if (scope) hasDragStarted = true;
      else if (hasDragStarted) {
        // As any close of the list does (see `setOverflowListOpen`)
        setIsOverflowTooltipOpen(false);
        setIsOverflowListOpen(false);
      }
    };
    addDragStateListener(onDragStateChange);
    return () => removeDragStateListener(onDragStateChange);
  }, [isOverflowListOpen]);

  const shownTabs = tabs.slice(run.start, run.end);
  const listedTabs = [...tabs.slice(0, run.start), ...tabs.slice(run.end)];

  // A tab activated by keyboard gets focus once it is drawn in the bar. Focus moves after a frame,
  // so it lands after the app's own focus handling for the activation, and tries up to
  // `FOCUS_RETRY_FRAMES` more frames while rc-dock's layout update has not drawn the tab yet. Only
  // the latest activation's request is kept: a newer one, or unmounting, cancels it.
  const focusFrameRef = useRef<number | undefined>(undefined);
  const cancelPendingFocus = () => {
    if (focusFrameRef.current !== undefined) cancelAnimationFrame(focusFrameRef.current);
    focusFrameRef.current = undefined;
  };
  useEffect(() => cancelPendingFocus, []);
  const focusTabButton = (key: string) => {
    cancelPendingFocus();
    let framesLeft = FOCUS_RETRY_FRAMES;
    const tryFocus = () => {
      focusFrameRef.current = undefined;
      const tab = Array.from(elementsRef.current.list?.children ?? []).find(
        (child) => child.getAttribute('data-tab-key') === key,
      );
      const button = tab?.querySelector<HTMLElement>(':scope > .dock-tab-btn');
      if (button) button.focus();
      else if (framesLeft > 0) {
        framesLeft -= 1;
        focusFrameRef.current = requestAnimationFrame(tryFocus);
      }
    };
    focusFrameRef.current = requestAnimationFrame(tryFocus);
  };

  /** Activates the tab at `index` in the group's order and moves focus to it */
  const activateTabAt = (event: KeyboardEvent, index: number) => {
    const tab = tabs[index];
    if (!tab) return;
    onTabClick(tab.key, event);
    focusTabButton(tab.key);
  };

  /**
   * Arrow keys walk all tabs of the group in order from the focused tab; Home and End go to its
   * first and last tab. Simple mode keeps rc-dock's own handling, which steps from the active tab.
   */
  const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>, focusedKey: string) => {
    // rc-dock creates rc-tabs' tabs without a direction, so `rtl` is always false in the app; the
    // arrows mirror only once rc-dock passes one
    const forwardKey = rtl ? 'ArrowLeft' : 'ArrowRight';
    const backKey = rtl ? 'ArrowRight' : 'ArrowLeft';
    // Arrows step from the tab that has focus, which need not be the active one
    const focusedIndex = tabs.findIndex((tab) => tab.key === focusedKey);
    let targetIndex: number | undefined;
    if (event.key === forwardKey) targetIndex = focusedIndex + 1;
    else if (event.key === backKey) targetIndex = focusedIndex - 1;
    else if (event.key === 'Home') targetIndex = 0;
    else if (event.key === 'End') targetIndex = tabs.length - 1;
    else return;

    if (targetIndex >= 0 && targetIndex < tabs.length) {
      // Nothing to do only when the target is the focused tab and already active (Home or End on it)
      if (targetIndex !== focusedIndex || targetIndex !== activeIndex)
        activateTabAt(event, targetIndex);
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    // At the group's first or last tab, an arrow key moves to the neighbouring group, as rc-dock's
    // own handling does. rc-dock's handler on `.dock-bar` would read the drawn tabs only, and in a
    // right-to-left layout would step back a tab, so the move is made here.
    const bar = elementsRef.current.nav?.closest<HTMLElement>('.dock-bar');
    if (bar) dockContext.navigateToPanel(bar, event.key);
    event.preventDefault();
    event.stopPropagation();
  };

  const renderTab = (tab: PaneTab) => {
    const isActive = tab.key === activeKey;
    const activate = (event: SyntheticEvent) => onTabClick(tab.key, event);
    return (
      <div
        key={tab.key}
        className={isActive ? 'dock-tab dock-tab-active' : 'dock-tab'}
        data-tab-key={tab.key}
        // A click on the tab's own padding around its button activates it too, as in rc-tabs. The
        // button inside is the tab for keyboard and assistive technology.
        role="presentation"
        onClick={activate}
      >
        <div
          role="tab"
          aria-selected={isActive}
          id={id ? `${id}-tab-${tab.key}` : undefined}
          className="dock-tab-btn"
          aria-controls={id ? `${id}-panel-${tab.key}` : undefined}
          tabIndex={0}
          onClick={(event) => {
            event.stopPropagation();
            activate(event);
          }}
          onKeyDown={(event) => {
            // A menu the header opens (its right-click menu) renders in a portal, and React still
            // bubbles its key events here; they are the menu's own, also past here (see
            // `stopArrowKeys`)
            if (!(event.target instanceof Node && event.currentTarget.contains(event.target))) {
              stopArrowKeys(event);
              return;
            }
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              activate(event);
              return;
            }
            onTabKeyDown(event, tab.key);
          }}
        >
          {tab.header}
        </div>
      </div>
    );
  };

  const listedCount = listedTabs.length;
  const overflowButtonLabelFormat = localizedStrings[OVERFLOW_BUTTON_LABEL_KEY];
  // Until the localized label arrives, the count alone still names the button
  const overflowButtonLabel = overflowButtonLabelFormat
    ? formatReplacementString(overflowButtonLabelFormat, { count: listedCount })
    : String(listedCount);
  // The count's room is the widest it can get with these tabs (every tab but the active one listed),
  // so the button's width, and with it the run, does not change as tabs move in and out of the list
  const countDigits = String(Math.max(1, tabs.length - 1)).length;
  const countStyle = { minWidth: `${countDigits}ch` };
  // Where the bar's tabs sit among the listed ones: rows for tabs before the run come first
  const listedBeforeRunCount = run.start;
  // Marks that place in the group's order. Not a menu item, so the list's keyboard navigation passes
  // over it.
  const overflowDivider = <li className="power-tab-overflow-divider" aria-hidden="true" />;

  return (
    <div
      ref={setElement('nav')}
      className="dock-nav power-tab-nav"
      data-overflowing={isOverflowing ? '' : undefined}
    >
      <div ref={setElement('wrap')} className="dock-nav-wrap">
        <div ref={setElement('list')} className="dock-nav-list">
          {shownTabs.map(renderTab)}
        </div>
      </div>
      {isOverflowing && (
        <div className="dock-nav-operations">
          {/* Not modal: a modal menu would stop pointer events on the rest of the window, where a
              tab dragged from a row has to be dropped */}
          <DropdownMenu open={isOverflowListOpen} onOpenChange={setOverflowListOpen} modal={false}>
            <TooltipProvider>
              {/* Never shown while the list is open, so it cannot cover the list */}
              <Tooltip
                open={isOverflowTooltipOpen && !isOverflowListOpen}
                onOpenChange={onOverflowTooltipOpenChange}
              >
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="dock-nav-more power-tab-overflow-button"
                      aria-label={overflowButtonLabel}
                      // The list opens on the press and takes focus. rc-dock's panel moves focus to
                      // its tab bar on a click inside the panel while focus is outside it, which
                      // would close the list again as the click lands, so the click stops here.
                      onClick={(event) => event.stopPropagation()}
                    >
                      {moreIcon}
                      <span
                        className="power-tab-overflow-count"
                        style={countStyle}
                        aria-hidden="true"
                      >
                        {listedCount}
                      </span>
                    </button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent className="power-tab-overflow-tooltip" side="bottom">
                  {overflowButtonLabel}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <DropdownMenuContent
              className={`dock-dropdown dock-dropdown-menu power-tab-overflow-list ${popupClassName ?? ''}`.trim()}
              align="end"
              // The list's keys are its own, though React bubbles them to rc-dock's tab bar
              onKeyDown={stopArrowKeys}
              onCloseAutoFocus={onOverflowListCloseAutoFocus}
            >
              <ul role="none">
                {listedTabs.map((tab, index) => (
                  <Fragment key={tab.key}>
                    {index === listedBeforeRunCount && overflowDivider}
                    <DropdownMenuItem asChild onSelect={(event) => onTabClick(tab.key, event)}>
                      <li className="dock-dropdown-menu-item" data-tab-key={tab.key}>
                        {tab.header}
                      </li>
                    </DropdownMenuItem>
                  </Fragment>
                ))}
                {listedBeforeRunCount === listedCount && overflowDivider}
              </ul>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
      <div ref={setElement('extra')} className="dock-extra-content">
        {extra}
      </div>
      {/* What sets each tab's floor, for tabs drawn or not: the icon's box, the title capped at
          the floor's length, and the header's padding. Also the active tab's close button room and
          the overflow button. Not painted and not in the layout. */}
      <div ref={setElement('probeRow')} className="power-tab-floor-probes" aria-hidden="true">
        {tabs.map((tab, index) => (
          <span key={tab.key} className="power-tab-floor-probe-tab">
            <span className="power-tab-floor-probe-icon" />
            {/* The title is drawn by a pseudo-element from this attribute, so it is not a second
                copy of the title's text for anything that finds a tab by its text */}
            <span className="power-tab-floor-probe-title" data-title={titles[index]} />
          </span>
        ))}
        <span className="power-tab-floor-probe-close" />
        <span className="power-tab-floor-probe-more power-tab-overflow-button-layout">
          <span className="power-tab-floor-probe-more-icon" />
          <span className="power-tab-overflow-count" style={countStyle} />
        </span>
      </div>
    </div>
  );
}

export default PowerTabNavList;
